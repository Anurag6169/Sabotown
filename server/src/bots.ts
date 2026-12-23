import {
  ARENA_SIZE,
  CHARACTERS,
  HATS,
  LANDMINE,
  PLACEMENT_GRID,
  SPINNING_BLADE,
  castSolid,
  checkPlacement,
  eyeOf,
  weaponOf,
  weaponsFor,
  type BotLevel,
  type CharacterId,
  type HatId,
  type ItemId,
  type MoveCommand,
  type Rotation,
  type SimWorld,
  type Vec3Like,
  type Weapon,
} from '@sabotown/shared';
import type { Match } from './match';
import type { Player } from './schema';

// Practice bots (docs/features/bots/design.md). A bot is an ordinary player in the match: it
// moves through applyInput and fires through shoot, so the server checks it like a human. The
// brain only decides what a player would press: which crate item to grab, where to place it,
// where to walk, whom to aim at and when to pull the trigger.

/** How good a bot is. Angles in radians, times in seconds. */
export interface BotSkill {
  /** Delay between first seeing someone and the first shot. */
  reactS: number;
  /** Holds fire this long after a fight starts, so nobody is shot leaving spawn. */
  holdFireS: number;
  /** Typical aim error per shot (half of shots land inside it). */
  aimError: number;
  /** A slow wobble added to every shot, so poor aim misses for a while, not at random. */
  aimDrift: number;
  /** How far ahead of a moving target it aims (0 none, 1 perfect lead). */
  lead: number;
  /** Turn speed, rad/s. */
  turnRate: number;
  /** Holds the trigger this long, then pauses. */
  burstS: number;
  pauseS: number;
  /** Chance per second to jump in a fight. */
  jumpRate: number;
  /** Chance per shot to aim at the head. */
  headChance: number;
  /** Seconds before grabbing from the crate / placing the item. */
  thinkS: number;
  /** Prefers human targets by this factor on distance (below 1 = more likely to pick you). */
  humanBias: number;
}

export const BOT_SKILL: Record<BotLevel, BotSkill> = {
  easy: { reactS: 0.9, holdFireS: 4, aimError: 0.11, aimDrift: 0.08, lead: 0, turnRate: 3.5, burstS: 0.7, pauseS: 1.1, jumpRate: 0.1, headChance: 0, thinkS: 4, humanBias: 0.9 },
  normal: { reactS: 0.5, holdFireS: 3, aimError: 0.055, aimDrift: 0.04, lead: 0.5, turnRate: 7, burstS: 1.1, pauseS: 0.55, jumpRate: 0.25, headChance: 0.1, thinkS: 2.5, humanBias: 0.8 },
  hard: { reactS: 0.25, holdFireS: 2, aimError: 0.025, aimDrift: 0.015, lead: 0.9, turnRate: 14, burstS: 1.8, pauseS: 0.25, jumpRate: 0.45, headChance: 0.3, thinkS: 1.2, humanBias: 0.75 },
};

export const BOT_NAMES = ['Bonkers', 'Wobble', 'Sir Clank', 'Muffin', 'Turbo', 'Pickles', 'Gizmo', 'Dizzy'] as const;

/** How far a bot looks for someone to fight, m. */
const VIEW_RANGE = 45;
/** Keeps this far inside the arena's edge, m. */
const EDGE_MARGIN = 4;
/** Probe length for walls ahead, m. */
const PROBE = 1.6;

interface Brain {
  id: string;
  level: BotLevel;
  /** Phase + round the timers below belong to. */
  phaseKey: string;
  grabAt: number;
  placeAt: number;
  targetId: string | null;
  /** When the current target came into view (-1 = not in view). */
  seenAt: number;
  lastSeen: Vec3Like | null;
  strafe: number;
  strafeUntil: number;
  avoidSide: number;
  wander: Vec3Like | null;
  wanderUntil: number;
  burstUntil: number;
  nextFireAt: number;
  driftX: number;
  driftY: number;
  /** Stuck check: where it was a second ago. */
  checkAt: number;
  checkX: number;
  checkZ: number;
  jumpNext: boolean;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Yaw that faces a world direction (forward is -Z at yaw 0). */
const yawToward = (dx: number, dz: number) => Math.atan2(-dx, -dz);

/** A gaussian-ish sample in about [-2, 2] (sum of uniforms). */
const noise = (random: () => number) => random() + random() + random() - 1.5;

/** The distance a weapon likes to fight at, m. */
export function preferredRange(w: Weapon): number {
  if (w.kind === 'hitscan') return 14;
  if (w.kind === 'beam') return Math.min(9, w.range * 0.5);
  if ((w.pellets ?? 1) > 2) return 6; // a shotgun handful
  return Math.min(11, w.aimRange * 0.4);
}

/** How far it can usefully shoot, m. */
const effectiveRange = (w: Weapon) => (w.kind === 'projectile' ? Math.min(w.aimRange, 30) : w.kind === 'beam' ? w.range * 0.95 : Math.min(w.range, 40));

export class BotDriver {
  private readonly brains = new Map<string, Brain>();
  private readonly _eye = { x: 0, y: 0, z: 0 };
  private readonly _dir = { x: 0, y: 0, z: 0 };

  constructor(
    private readonly match: Match,
    private readonly sim: SimWorld,
    private readonly random: () => number = Math.random,
  ) {}

  get ids(): string[] {
    return [...this.brains.keys()];
  }

  has(id: string): boolean {
    return this.brains.has(id);
  }

  /** Adds a bot player with a random look and loadout. */
  add(id: string, level: BotLevel): Player {
    const players = this.match.state.players;
    const usedNames = new Set([...players.values()].map((p) => p.name));
    const name = BOT_NAMES.find((n) => !usedNames.has(n)) ?? 'Bot';
    const p = this.match.addPlayer(id, name);
    p.bot = true;
    const usedChars = new Set([...players.values()].map((q) => q.character));
    const free = CHARACTERS.filter((c) => !usedChars.has(c.id));
    const pool = free.length ? free : CHARACTERS;
    const character = pool[Math.floor(this.random() * pool.length)]!.id as CharacterId;
    const hat = this.random() < 0.5 ? (HATS[Math.floor(this.random() * HATS.length)]!.id as HatId) : 'none';
    this.match.customize(id, { character, hat });
    // Signature weapon half the time (customize equips it), else any gun this character may use.
    if (this.random() < 0.5) {
      const guns = weaponsFor(character);
      this.match.setWeapon(id, guns[Math.floor(this.random() * guns.length)]!.id);
    }
    this.brains.set(id, this.fresh(id, level));
    return p;
  }

  remove(id: string): void {
    if (!this.brains.delete(id)) return;
    this.match.removePlayer(id);
  }

  setLevel(level: BotLevel): void {
    for (const b of this.brains.values()) b.level = level;
  }

  private fresh(id: string, level: BotLevel): Brain {
    return {
      id,
      level,
      phaseKey: '',
      grabAt: 0,
      placeAt: 0,
      targetId: null,
      seenAt: -1,
      lastSeen: null,
      strafe: 1,
      strafeUntil: 0,
      avoidSide: 1,
      wander: null,
      wanderUntil: 0,
      burstUntil: 0,
      nextFireAt: 0,
      driftX: 0,
      driftY: 0,
      checkAt: 0,
      checkX: 0,
      checkZ: 0,
      jumpNext: false,
    };
  }

  /** One tick for every bot: its movement input, plus any grab, place, shot or reload. */
  step(dt: number): void {
    const { state, time } = this.match;
    for (const b of this.brains.values()) {
      const p = state.players.get(b.id);
      if (!p) continue;
      const skill = BOT_SKILL[b.level];
      const key = `${state.phase}:${state.round}`;
      if (key !== b.phaseKey) {
        b.phaseKey = key;
        b.grabAt = time + skill.thinkS * (0.4 + this.random());
        b.placeAt = time + skill.thinkS * (0.6 + this.random());
        b.targetId = null;
        b.seenAt = -1;
        b.wander = null;
        b.checkAt = time + 1;
      }
      let cmd: MoveCommand = { f: 0, r: 0, yaw: p.yaw, jump: false, crouch: false };
      if (state.phase === 'pick' && !p.holding && time >= b.grabAt) this.grab(b);
      else if (state.phase === 'place' && p.holding && time >= b.placeAt) this.place(b, p);
      else if (state.phase === 'fight' && p.alive && p.active) cmd = this.fight(b, p, skill, dt);
      this.match.applyInput(b.id, cmd, dt);
    }
  }

  // ------------------------------------------------------------ pick and place

  private grab(b: Brain): void {
    const free = this.match.state.crate.filter((c) => !c.takenBy);
    const slot = free[Math.floor(this.random() * free.length)];
    if (slot) this.match.grab(b.id, slot.uid);
  }

  /** Somewhere in the middle of the action: a valid spot near a random point inside the arena. */
  private place(b: Brain, p: Player): void {
    const items = this.match.items();
    const reach = ARENA_SIZE / 2 - 5;
    for (let i = 0; i < 40; i++) {
      const x = Math.round(((this.random() * 2 - 1) * reach) / PLACEMENT_GRID) * PLACEMENT_GRID;
      const z = Math.round(((this.random() * 2 - 1) * reach) / PLACEMENT_GRID) * PLACEMENT_GRID;
      const rot = Math.floor(this.random() * 4) as Rotation;
      if (!checkPlacement(p.holding as ItemId, x, z, rot, items).ok) continue;
      if (this.match.place(b.id, x, z, rot)) return;
    }
    b.placeAt = this.match.time + 0.5; // try again shortly
  }

  // ------------------------------------------------------------ fighting

  private visible(from: Vec3Like, to: Vec3Like): boolean {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-3) return true;
    this._dir.x = dx / d;
    this._dir.y = dy / d;
    this._dir.z = dz / d;
    return castSolid(this.sim, from, this._dir, d) >= d - 0.3;
  }

  private chooseTarget(b: Brain, p: Player, skill: BotSkill): { id: string; t: Player; seen: boolean } | null {
    const eye = eyeOf(p, this._eye);
    let best: { id: string; t: Player; seen: boolean } | null = null;
    let bestScore = Infinity;
    for (const [id, t] of this.match.state.players) {
      if (id === b.id || !t.alive || !t.active) continue;
      const d = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z);
      if (d > VIEW_RANGE) continue;
      const seen = this.visible(eye, { x: t.x, y: t.y + 0.5, z: t.z });
      let score = d * (seen ? 1 : 1.8);
      if (!t.bot) score *= skill.humanBias;
      if (id === b.targetId) score *= 0.7; // stick with a fight
      if (score < bestScore) {
        bestScore = score;
        best = { id, t, seen };
      }
    }
    return best;
  }

  private fight(b: Brain, p: Player, skill: BotSkill, dt: number): MoveCommand {
    const time = this.match.time;
    const weapon = weaponOf(p.weapon);
    const target = this.chooseTarget(b, p, skill);
    if (!target || target.id !== b.targetId) {
      b.targetId = target?.id ?? null;
      b.seenAt = -1;
    }
    if (target?.seen) {
      if (b.seenAt < 0) b.seenAt = time;
      b.lastSeen = { x: target.t.x, y: target.t.y, z: target.t.z };
    } else b.seenAt = -1;

    // ---- where to go (world xz)
    let mx = 0;
    let mz = 0;
    if (target) {
      const dx = target.t.x - p.x;
      const dz = target.t.z - p.z;
      const d = Math.hypot(dx, dz) || 1;
      const nx = dx / d;
      const nz = dz / d;
      if (target.seen) {
        const want = preferredRange(weapon);
        const radial = d > want + 2 ? 1 : d < want - 2 ? -1 : 0;
        if (time >= b.strafeUntil) {
          b.strafe = this.random() < 0.5 ? -1 : 1;
          b.strafeUntil = time + 0.8 + this.random() * 1.8;
        }
        mx = radial * nx + b.strafe * -nz * 0.9;
        mz = radial * nz + b.strafe * nx * 0.9;
      } else {
        mx = nx;
        mz = nz;
      }
    } else {
      if (!b.wander || time >= b.wanderUntil || Math.hypot(b.wander.x - p.x, b.wander.z - p.z) < 2) {
        const reach = ARENA_SIZE / 2 - EDGE_MARGIN - 2;
        b.wander = { x: (this.random() * 2 - 1) * reach, y: 0, z: (this.random() * 2 - 1) * reach };
        b.wanderUntil = time + 6;
      }
      mx = b.wander.x - p.x;
      mz = b.wander.z - p.z;
    }
    let len = Math.hypot(mx, mz);
    if (len > 1e-6) {
      mx /= len;
      mz /= len;
    }

    // Keep away from live traps and the arena's edge.
    for (const item of this.match.state.items) {
      const radius = item.itemId === 'landmine' && !item.exploded ? LANDMINE.triggerRadius + 1.5 : item.itemId === 'spinningBlade' ? SPINNING_BLADE.radius + 1.2 : 0;
      if (!radius) continue;
      const ax = p.x - item.x;
      const az = p.z - item.z;
      const d = Math.hypot(ax, az);
      if (d >= radius || d < 1e-3) continue;
      const push = 2 * (1 - d / radius);
      mx += (ax / d) * push;
      mz += (az / d) * push;
    }
    const edge = ARENA_SIZE / 2 - EDGE_MARGIN;
    if (Math.abs(p.x) > edge) mx -= Math.sign(p.x) * 2 * (Math.abs(p.x) - edge);
    if (Math.abs(p.z) > edge) mz -= Math.sign(p.z) * 2 * (Math.abs(p.z) - edge);

    // Walls ahead: hop low cover, steer round the rest.
    let jump = false;
    len = Math.hypot(mx, mz);
    if (len > 1e-6) {
      mx /= len;
      mz /= len;
      const feet = { x: p.x, y: p.y - 0.5, z: p.z };
      if (castSolid(this.sim, feet, { x: mx, y: 0, z: mz }, PROBE) < PROBE) {
        const chest = { x: p.x, y: p.y + 0.9, z: p.z };
        if (castSolid(this.sim, chest, { x: mx, y: 0, z: mz }, PROBE) >= PROBE) jump = p.grounded;
        else {
          let turned = false;
          for (const a of [0.9, 1.6, 2.3]) {
            for (const side of [b.avoidSide, -b.avoidSide]) {
              const c = Math.cos(a * side);
              const s = Math.sin(a * side);
              const tx = mx * c - mz * s;
              const tz = mx * s + mz * c;
              if (castSolid(this.sim, feet, { x: tx, y: 0, z: tz }, PROBE) >= PROBE) {
                mx = tx;
                mz = tz;
                b.avoidSide = side;
                turned = true;
                break;
              }
            }
            if (turned) break;
          }
        }
      }
    }

    // Stuck for a second: jump and try the other way round.
    if (time >= b.checkAt) {
      if (len > 1e-6 && Math.hypot(p.x - b.checkX, p.z - b.checkZ) < 0.6) {
        jump = p.grounded;
        b.avoidSide = -b.avoidSide;
        b.wander = null;
      }
      b.checkAt = time + 1;
      b.checkX = p.x;
      b.checkZ = p.z;
    }
    if (target?.seen && p.grounded && this.random() < skill.jumpRate * dt) jump = true;
    // Double jump at the top of a hop now and then.
    if (b.jumpNext && !p.grounded && p.vy < 1) {
      jump = true;
      b.jumpNext = false;
    } else if (jump && p.grounded && this.random() < 0.3) b.jumpNext = true;

    // ---- where to look: at the target when in sight, else where it's going.
    let wantYaw = p.yaw;
    if (target?.seen) wantYaw = yawToward(target.t.x - p.x, target.t.z - p.z);
    else if (len > 1e-6) wantYaw = yawToward(mx, mz);
    const turn = wrap(wantYaw - p.yaw);
    const maxTurn = skill.turnRate * dt;
    const yaw = wrap(p.yaw + Math.max(-maxTurn, Math.min(maxTurn, turn)));

    // ---- shooting
    if (target?.seen) this.shoot(b, p, target.t, weapon, skill, yaw);
    else if (!target && !p.reloading && p.ammo < weapon.magazine / 2) this.match.reload(b.id);

    // World move direction → forward/right keys relative to the facing, 8 directions.
    let f = 0;
    let r = 0;
    if (len > 1e-6) {
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      const fwd = mx * -sin + mz * -cos;
      const right = mx * cos + mz * -sin;
      const a = Math.atan2(right, fwd);
      const step = Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
      f = Math.round(Math.cos(step));
      r = Math.round(Math.sin(step));
    }
    return { f, r, yaw, jump, crouch: false };
  }

  private shoot(b: Brain, p: Player, t: Player, weapon: Weapon, skill: BotSkill, yaw: number): void {
    const time = this.match.time;
    if (b.seenAt < 0 || time - b.seenAt < skill.reactS) return;
    if (time - this.match.fightStartedAt < skill.holdFireS) return;
    if (p.reloading || p.ammo <= 0) return;
    // Only fire roughly where it's facing.
    const facing = yawToward(t.x - p.x, t.z - p.z);
    if (Math.abs(wrap(facing - yaw)) > 0.35) return;
    const eye = eyeOf(p, this._eye);
    const dist = Math.hypot(t.x - eye.x, t.y - eye.y, t.z - eye.z);
    if (dist > effectiveRange(weapon)) return;
    // Bursts: hold, then let go for a moment (beams too, so a bot isn't a laser).
    if (time >= b.burstUntil) {
      if (time < b.burstUntil + skill.pauseS) return;
      b.burstUntil = time + skill.burstS * (0.6 + this.random() * 0.8);
    }
    if (time < b.nextFireAt) return;

    // Aim: chest (or head), led by the target's speed for slow shots, plus error and drift.
    const head = this.random() < skill.headChance;
    let ax = t.x;
    let ay = t.y + (head ? 0.68 : 0.25);
    let az = t.z;
    const flight = weapon.kind === 'projectile' ? dist / weapon.speed : 0;
    ax += (t.vx + t.kx) * flight * skill.lead;
    az += (t.vz + t.kz) * flight * skill.lead;
    const dx = ax - eye.x;
    const dy = ay - eye.y;
    const dz = az - eye.z;
    const h = Math.hypot(dx, dz) || 1;
    b.driftX += (noise(this.random) * skill.aimDrift - b.driftX) * 0.05;
    b.driftY += (noise(this.random) * skill.aimDrift * 0.5 - b.driftY) * 0.05;
    const aimYaw = Math.atan2(dx, dz) + b.driftX + noise(this.random) * skill.aimError;
    const aimPitch = Math.atan2(dy, h) + b.driftY + noise(this.random) * skill.aimError * 0.6;
    const cp = Math.cos(aimPitch);
    const fired = this.match.shoot(b.id, {
      cx: eye.x,
      cy: eye.y,
      cz: eye.z,
      dx: Math.sin(aimYaw) * cp,
      dy: Math.sin(aimPitch),
      dz: Math.cos(aimYaw) * cp,
    });
    if (fired) b.nextFireAt = time + 1 / weapon.fireRate;
  }
}
