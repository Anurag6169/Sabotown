import RAPIER from '@dimforge/rapier3d-compat';
import { Room, matchMaker, type Client } from '@colyseus/core';
import {
  LAG_COMP_CAP_MS,
  MAX_BOTS,
  isBotLevel,
  type BotLevel,
  MAX_PLAYERS,
  NAME_MAX_LENGTH,
  PATCH_RATE,
  ROOM_CODE_LENGTH,
  TICK_RATE,
  createSimWorld,
  type SimWorld,
  type Vec3Like,
} from '@sabotown/shared';
import { BotDriver } from './bots';
import { Match, type ShotRequest } from './match';
import { ArenaState, MoveInput, type Player } from './schema';

// One online match (docs/features/lobby + netcode design notes). The room code is the room id,
// so friends join with client.joinById(code); the host starts the match. A practice room
// (create option `practice`) holds one human and 1-3 server-played bots.

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O: they read as 1 and 0

function randomCode(): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)];
  return code;
}

async function uniqueCode(): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const code = randomCode();
    const taken = await matchMaker.query({ roomId: code });
    if (taken.length === 0) return code;
  }
  throw new Error('Could not find a free room code');
}

export const cleanName = (raw: unknown): string => {
  const name = typeof raw === 'string' ? raw.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, NAME_MAX_LENGTH) : '';
  return name || 'Player';
};

/** Lag compensation needs a recent input stamp (inputs are sent every step). */
const FRESH_INPUT_S = 0.25;

/**
 * Rapier's init() only skips work once an earlier call has finished: two rooms created at the
 * same moment on a fresh server would both load the WASM, and the second load corrupts every
 * object the first room made. One shared promise for the whole process.
 */
let rapierReady: Promise<void> | null = null;
const initRapier = () => (rapierReady ??= RAPIER.init());

const num = (v: unknown): number => (typeof v === 'number' ? v : Number.NaN);

/** 1 to MAX_BOTS bots; all of them when not given. */
const clampBots = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(1, Math.min(MAX_BOTS, Math.round(v))) : MAX_BOTS;

/** Dev-only messages (test hook) are accepted only when the server runs with SABOTOWN_DEV=1. */
const isDev = () => process.env.SABOTOWN_DEV === '1';

export class ArenaRoom extends Room<{ state: ArenaState; input: MoveInput }> {
  maxClients = MAX_PLAYERS;
  inputs = this.defineInput(MoveInput, {
    bufferMaxSize: 64,
    sanitize: { f: [-1, 1], r: [-1, 1] },
  });

  private sim!: SimWorld;
  /** Match time of each player's latest consumed input. */
  private readonly lastInputAt = new Map<string, number>();
  match!: Match;
  bots!: BotDriver;
  private botCount = 3;
  private nextBotId = 1;

  async onCreate(options?: { practice?: unknown; bots?: unknown; level?: unknown }): Promise<void> {
    this.roomId = await uniqueCode();
    await initRapier();
    this.sim = createSimWorld(RAPIER);
    this.state = new ArenaState();
    this.patchRate = 1000 / PATCH_RATE;

    const rewind = this.allowRewindState({ maxRewindMs: LAG_COMP_CAP_MS });
    rewind.attachAll(this.state.players, { fields: ['x', 'y', 'z'] });

    this.match = new Match(this.state, this.sim, {
      feed: (text) => this.broadcast('feed', { text }),
      shot: ({ by, weaponId, from, to, hitId, aim }) =>
        this.broadcast('shot', {
          by,
          w: weaponId,
          from: [from.x, from.y, from.z],
          to: [to.x, to.y, to.z],
          hit: hitId ?? '',
          d: [aim.x, aim.y, aim.z],
        }),
      projectile: (p) =>
        this.broadcast('egg', { id: p.id, by: p.ownerId, w: p.weaponId, p: [p.x, p.y, p.z], v: [p.vx, p.vy, p.vz] }),
      splat: (p, hit) =>
        this.broadcast('splat', { id: p.id, by: p.ownerId, w: p.weaponId, p: [hit.x, hit.y, hit.z], n: [hit.nx, hit.ny, hit.nz], hit: hit.playerId ?? '' }),
      seenPosition: (shooter: string, target: Player, out: Vec3Like) => {
        // Rewind only on a fresh stamp: a client that stopped sending inputs has a stale view.
        const last = this.lastInputAt.get(shooter) ?? -1;
        if (this.match.time - last > FRESH_INPUT_S) {
          out.x = target.x;
          out.y = target.y;
          out.z = target.z;
          return out;
        }
        const seen = rewind.lastSeenBy(shooter);
        out.x = seen.value(target, 'x');
        out.y = seen.value(target, 'y');
        out.z = seen.value(target, 'z');
        return out;
      },
    });

    this.bots = new BotDriver(this.match, this.sim);
    if (options?.practice === true) {
      this.maxClients = 1;
      this.state.practice = true;
      this.state.botLevel = isBotLevel(options.level) ? options.level : 'normal';
      this.botCount = clampBots(options.bots);
      void this.setPrivate(true);
    }

    this.onMessage('bots', (client, msg: { count?: unknown; level?: unknown }) => {
      const s = this.state;
      if (!s.practice || client.sessionId !== s.hostId) return;
      if (s.phase !== 'lobby' && s.phase !== 'matchOver') return client.send('error', { text: 'Change bots between matches' });
      if (msg?.count !== undefined) this.botCount = clampBots(msg.count);
      if (isBotLevel(msg?.level)) {
        s.botLevel = msg.level;
        this.bots.setLevel(msg.level);
      }
      this.fillBots();
    });

    this.onMessage('start', (client) => {
      const why = this.match.start(client.sessionId);
      if (why) client.send('error', { text: why });
      else this.lock();
    });
    this.onMessage('grab', (client, msg: { slot?: unknown }) => this.match.grab(client.sessionId, num(msg?.slot)));
    this.onMessage('place', (client, msg: { x?: unknown; z?: unknown; rot?: unknown }) =>
      this.match.place(client.sessionId, num(msg?.x), num(msg?.z), num(msg?.rot)),
    );
    this.onMessage('shoot', (client, msg: Partial<Record<keyof ShotRequest, unknown>>) =>
      this.match.shoot(client.sessionId, {
        cx: num(msg?.cx),
        cy: num(msg?.cy),
        cz: num(msg?.cz),
        dx: num(msg?.dx),
        dy: num(msg?.dy),
        dz: num(msg?.dz),
      }),
    );
    this.onMessage('reload', (client) => this.match.reload(client.sessionId));
    this.onMessage('loadout', (client, msg: { weapon?: unknown }) => {
      const why = this.match.setWeapon(client.sessionId, msg?.weapon);
      if (why) client.send('error', { text: why });
    });
    this.onMessage('customize', (client, msg: { character?: unknown; hat?: unknown; face?: unknown; outfit?: unknown }) => {
      const why = this.match.customize(client.sessionId, {
        character: msg?.character,
        hat: msg?.hat,
        face: msg?.face,
        outfit: msg?.outfit,
      });
      if (why) client.send('error', { text: why });
    });

    this.onMessage('dev', (client, msg: { op?: string; [k: string]: unknown }) => {
      if (!isDev()) return;
      const m = this.match;
      switch (msg?.op) {
        case 'skip':
          m.advance();
          break;
        case 'teleport':
          m.debugTeleport(client.sessionId, num(msg.x), num(msg.y), num(msg.z));
          break;
        case 'spawnItem':
          m.placeItem(msg.itemId as never, String(msg.ownerId ?? client.sessionId), num(msg.x), num(msg.z), 0);
          break;
        case 'unprotect':
          for (const id of this.state.players.keys()) m.debugUnprotect(id);
          break;
        default:
          break;
      }
    });

    this.setFixedTimestep((ctx) => {
      for (const id of this.state.players.keys()) {
        for (const cmd of this.inputs.get(id)) {
          this.match.applyInput(id, cmd, ctx.dt);
          this.lastInputAt.set(id, this.match.time);
        }
      }
      this.bots.step(ctx.dt);
      this.match.step(ctx.dt);
    }, TICK_RATE);
  }

  onJoin(client: Client, options?: { name?: unknown }): void {
    this.match.addPlayer(client.sessionId, cleanName(options?.name));
    if (this.state.practice) {
      this.state.hostId = client.sessionId;
      this.fillBots();
    }
  }

  /** Adds or removes bots until there are `botCount` of them. */
  private fillBots(): void {
    const ids = this.bots.ids;
    for (let i = ids.length; i > this.botCount; i--) this.bots.remove(ids[i - 1]!);
    for (let i = ids.length; i < this.botCount; i++) this.bots.add(`bot-${this.nextBotId++}`, this.state.botLevel as BotLevel);
  }

  onLeave(client: Client): void {
    this.match.removePlayer(client.sessionId);
    this.lastInputAt.delete(client.sessionId);
    const phase = this.state.phase;
    if (phase !== 'lobby' && phase !== 'matchOver' && this.state.players.size < 2) {
      this.match.backToLobby();
      this.broadcast('feed', { text: 'Not enough players left: back to the lobby' });
    }
    if (this.state.phase === 'lobby' || this.state.phase === 'matchOver') void this.unlock();
  }

  onDispose(): void {
    this.sim?.world.free();
  }
}
