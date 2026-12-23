import RAPIER from '@dimforge/rapier3d-compat';
import { Callbacks, Client, Predict, type InputHandle, type Reconciler, type Room } from '@colyseus/sdk';
import {
  MOVE_STATE_FIELDS,
  PHYSICS_STEP,
  createSimWorld,
  stepMove,
  syncTraps,
  weaponOf,
  type BotLevel,
  type MoveCommand,
  type MoveState,
  type SimWorld,
} from '@sabotown/shared';
import { initialMatch, useGame } from '../stores/game';
import { spawnRemoteTracer } from '../entities/Tracers';
import { clearProjectiles, onLaunchMessage, onSplatMessage } from '../entities/Projectiles';
import { clearFired, markFired } from '../systems/fireEvents';
import { clearBeams, onBeamTick } from '../entities/Beams';
import { clearZaps } from '../systems/zap';
import { mirrorState, resetMirror } from './mirror';
import type { NetPlayer, NetState } from './types';

// The connection to the game server (docs/features/netcode/design.md). Mutable, read every
// frame by the driver and the renderers; React only sees what net/mirror.ts copies out.

/** A resolved hitscan shot or beam tick (server/src/match.ts ShotEvent). */
interface ShotMessage {
  by: string;
  /** Weapon id. */
  w: string;
  from: [number, number, number];
  to: [number, number, number];
  /** Player hit, or ''. */
  hit: string;
  /** Unit crosshair direction. */
  d: [number, number, number];
}

/** Server URL: VITE_SERVER_URL, else the page's host on port 2567. */
const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? `ws://${location.hostname}:2567`;

/** Delay for drawing other players between server snapshots, ms. */
const REMOTE_DELAY_MS = 80;
/** Position jumps bigger than this snap instead of sliding (respawns, teleports), m. */
const SNAP_M = 3;

export const net = {
  client: new Client(SERVER_URL),
  room: null as Room | null,
  predict: null as Predict | null,
  input: null as InputHandle<MoveCommand> | null,
  /** The reconciler predicting the local player. */
  me: null as Reconciler<MoveState, MoveCommand> | null,
  myPlayer: null as NetPlayer | null,
  /** Decoded player instances by session id (remote and local). */
  players: new Map<string, NetPlayer>(),
  /** The local copy of the server's movement world, for prediction, camera and aim rays. */
  sim: null as SimWorld | null,
  cleanups: [] as (() => void)[],
};

let simLoading: Promise<void> | null = null;

/**
 * Loads Rapier and builds the local sim world, once. The promise is shared: React Strict Mode
 * runs effects twice, and a second RAPIER.init() re-instantiates the WASM module, which
 * corrupts every object made by the first ("memory access out of bounds").
 */
export function initSim(): Promise<void> {
  simLoading ??= RAPIER.init().then(() => {
    net.sim = createSimWorld(RAPIER);
    useGame.getState().set({ ready: true });
  });
  return simLoading;
}


function attach(room: Room): void {
  net.room = room;
  const state = room.state as NetState;
  const $ = Callbacks.get(room) as unknown as {
    onAdd: (prop: string, cb: (p: NetPlayer, id: string) => void, immediate?: boolean) => () => void;
    onRemove: (prop: string, cb: (p: NetPlayer, id: string) => void) => () => void;
  };
  const predict = Predict.get(room, { mode: 'lerp', delay: REMOTE_DELAY_MS });
  net.predict = predict;
  net.input = room.input<MoveCommand>({ mode: 'reliable' });

  net.cleanups.push(
    $.onAdd('players', (player, id) => {
      net.players.set(id, player);
      if (id === room.sessionId) {
        net.myPlayer = player;
        const sim = net.sim;
        net.me = predict.reconciler(player as unknown as MoveState, {
          input: net.input!,
          fields: MOVE_STATE_FIELDS,
          smoothMs: 65,
          snap: SNAP_M,
          step: (ctx, s, cmd) => {
            if (sim) stepMove(sim, s, cmd, ctx.dt || PHYSICS_STEP);
          },
        }) as Reconciler<MoveState, MoveCommand>;
      } else {
        predict.attach(player, { mode: 'lerp', fields: ['x', 'y', 'z', 'yaw', 'vx', 'vz'], snap: SNAP_M });
      }
    }),
    $.onRemove('players', (player, id) => {
      net.players.delete(id);
      predict.detach(player);
    }),
  );

  room.onStateChange(() => {
    mirrorState(state, room.sessionId);
    if (net.sim) syncTraps(net.sim, useGame.getState().items);
  });
  room.onMessage('feed', (m: { text: string }) => useGame.getState().pushFeed(m.text));
  room.onMessage('error', (m: { text: string }) => useGame.getState().pushFeed(m.text));
  room.onMessage('egg', (m: Parameters<typeof onLaunchMessage>[0]) => {
    if (m.by !== room.sessionId) markFired(m.by, m.w); // our own throws are marked as we fire
    onLaunchMessage(m, room.sessionId);
  });
  room.onMessage('splat', (m: Parameters<typeof onSplatMessage>[0]) => onSplatMessage(m, room.sessionId));
  room.onMessage('shot', (m: ShotMessage) => {
    if (m.by !== room.sessionId) markFired(m.by, m.w);
    // Beam ticks keep a ray gun's beam alive and zap whoever it touches; other shots are tracers.
    if (weaponOf(m.w).kind === 'beam') onBeamTick(m, room.sessionId);
    else if (m.by !== room.sessionId) spawnRemoteTracer(m.from, m.to);
  });
  room.onLeave(() => {
    detach();
    useGame.getState().set({ ...initialMatch, conn: 'idle', error: 'Disconnected from the room' });
  });

  useGame.getState().set({ conn: 'connected', error: null, code: room.roomId, myId: room.sessionId });
}

function detach(): void {
  for (const c of net.cleanups) c();
  net.cleanups = [];
  net.predict?.dispose();
  clearProjectiles();
  clearFired();
  clearBeams();
  clearZaps();
  net.room = null;
  net.predict = null;
  net.input = null;
  net.me = null;
  net.myPlayer = null;
  net.players.clear();
  resetMirror();
  if (net.sim) syncTraps(net.sim, []);
}

async function connect(open: () => Promise<Room>): Promise<void> {
  const game = useGame.getState();
  if (game.conn === 'connecting' || net.room) return;
  game.set({ conn: 'connecting', error: null });
  try {
    attach(await open());
  } catch (e) {
    useGame.getState().set({ conn: 'error', error: friendlyError(e) });
  }
}

function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/not found|no rooms found|invalid/i.test(msg)) return 'No room with that code';
  if (/locked|full|maxClients/i.test(msg)) return 'That room is full or already playing';
  if (/fetch|network|ECONNREFUSED|websocket/i.test(msg)) return 'Can’t reach the game server';
  return msg;
}

export const createRoom = (name: string) => connect(() => net.client.create('arena', { name }));
/** A practice room: just you and the server's bots. */
export const createPractice = (name: string, bots: number, level: BotLevel) =>
  connect(() => net.client.create('arena', { name, practice: true, bots, level }));
export const joinRoom = (code: string, name: string) =>
  connect(() => net.client.joinById(code.trim().toUpperCase(), { name }));

export async function leaveRoom(): Promise<void> {
  await net.room?.leave();
}

export const send = (type: string, message?: unknown): void => net.room?.send(type, message);
