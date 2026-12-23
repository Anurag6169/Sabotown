import { create } from 'zustand';
import {
  PHYSICS_STEP,
  WEAPONS,
  stepProjectile,
  type Projectile,
  type ProjectileWeapon,
  type ShotTarget,
  type SimWorld,
  type Vec3Like,
  type Weapon,
  type WeaponId,
} from '@sabotown/shared';
import { AIM_CAMERA_OFFSET, AIM_ZOOM, AIM_ZOOM_BY_KIND, KICK, KICK_RECOVERY } from '../config';

// Scope-in (aiming) helpers, all pure: how far each weapon zooms, the camera kick spring, and
// the throw arc predicted with the very step the server flies projectiles with (stepProjectile
// at PHYSICS_STEP). FightControls drives the camera with them; entities/AimArc.tsx draws the arc.

export type WeaponKind = Weapon['kind'];

export interface AimProfile {
  /** Magnification when fully scoped: the view narrows by this, mouse look slows by it. */
  zoom: number;
  /** Camera offset from the eye when fully scoped (right, up, back), m. */
  offset: readonly [number, number, number];
}

const PROFILES = new Map<string, AimProfile>(
  WEAPONS.map((w) => [w.id, { zoom: AIM_ZOOM[w.id] ?? AIM_ZOOM_BY_KIND[w.kind], offset: AIM_CAMERA_OFFSET[w.kind] }]),
);

/** How a weapon scopes in (one shared object per weapon: read it, don't change it). */
export const aimProfile = (w: Weapon): AimProfile => PROFILES.get(w.id)!;

/** Vertical field of view, degrees, of `fov` magnified `mag` times. */
export const zoomedFov = (fov: number, mag: number): number => (Math.atan(Math.tan((fov * Math.PI) / 360) / mag) * 360) / Math.PI;

/** Smoothstep: the scope eases in and out instead of sliding at a constant rate. */
export const easeAim = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

// ------------------------------------------------------------------ camera kick

/** A visual camera offset that springs back to rest: pitch and roll in rad, push forward in m. */
export interface Kick {
  pitch: number;
  pitchV: number;
  push: number;
  pushV: number;
  roll: number;
  rollV: number;
  /** Shots so far, to alternate the beam's hum. */
  shots: number;
}

export const createKick = (): Kick => ({ pitch: 0, pitchV: 0, push: 0, pushV: 0, roll: 0, rollV: 0, shots: 0 });

/** Velocity that makes a resting critically damped spring peak at `peak`. */
const impulseFor = (peak: number) => peak * KICK_RECOVERY * Math.E;

/** Adds `shots` shots of a weapon kind; angles are scaled by `angleScale` (1 / zoom while scoped). */
export function kickFire(k: Kick, kind: WeaponKind, shots: number, angleScale = 1): void {
  const c = KICK[kind];
  for (let i = 0; i < shots; i++) {
    k.shots++;
    const side = kind === 'beam' && k.shots % 2 ? -1 : 1;
    k.pitchV += impulseFor(c.pitch) * angleScale;
    k.rollV += impulseFor(c.roll) * angleScale * side;
    k.pushV += impulseFor(c.push);
  }
}

function spring(k: Kick, x: 'pitch' | 'push' | 'roll', v: 'pitchV' | 'pushV' | 'rollV', dt: number) {
  // Exact critically damped step: stable at any frame time.
  const w = KICK_RECOVERY;
  const e = Math.exp(-w * dt);
  const j = k[v] + w * k[x];
  k[x] = (k[x] + j * dt) * e;
  k[v] = (k[v] - w * j * dt) * e;
}

/** Springs the kick back toward rest. */
export function stepKick(k: Kick, dt: number): void {
  spring(k, 'pitch', 'pitchV', dt);
  spring(k, 'push', 'pushV', dt);
  spring(k, 'roll', 'rollV', dt);
}

export function resetKick(k: Kick): void {
  k.pitch = k.pitchV = k.push = k.pushV = k.roll = k.rollV = 0;
}

// ------------------------------------------------------------------ throw arc

export interface ArcEnd {
  x: number;
  y: number;
  z: number;
  /** Surface normal where it lands; zero on a player or in mid-air. */
  nx: number;
  ny: number;
  nz: number;
  /** The player it would strike directly, or null. */
  playerId: string | null;
  /** True when it strikes something; false when it pops in mid-air at the end of its life. */
  struck: boolean;
  /** Flight time to the end, s. */
  time: number;
  /** Points written to the path (x, y, z each). */
  count: number;
}

export const createArcEnd = (): ArcEnd => ({ x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, playerId: null, struck: false, time: 0, count: 0 });

/** Path points needed for the longest-lived throw at PHYSICS_STEP, plus a margin. */
export const ARC_POINTS =
  Math.ceil(Math.max(...WEAPONS.map((w) => (w.kind === 'projectile' ? w.lifeS : 0))) / PHYSICS_STEP) + 4;

const _p: Projectile = { id: 0, ownerId: '', weaponId: 'chickenGun', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0 };

/**
 * Flies a throw the way the server will (shared stepProjectile: the weapon's gravity, walls,
 * floors, traps and `targets`, never `ownerId`) from `from` at `vel`, and records its path as
 * x, y, z triples in `out`, starting at `from`. Stops where it strikes or pops at the end of its
 * life; writes that into `end` and returns it. `step` defaults to the server's tick.
 */
export function sampleArc(
  sim: SimWorld,
  w: ProjectileWeapon,
  ownerId: string,
  from: Vec3Like,
  vel: Vec3Like,
  targets: readonly ShotTarget[],
  out: Float32Array,
  end: ArcEnd,
  step = PHYSICS_STEP,
): ArcEnd {
  _p.ownerId = ownerId;
  _p.weaponId = w.id as WeaponId;
  _p.x = from.x;
  _p.y = from.y;
  _p.z = from.z;
  _p.vx = vel.x;
  _p.vy = vel.y;
  _p.vz = vel.z;
  _p.age = 0;
  const cap = Math.floor(out.length / 3);
  out[0] = from.x;
  out[1] = from.y;
  out[2] = from.z;
  let n = 1;
  end.struck = false;
  end.playerId = null;
  end.nx = end.ny = end.nz = 0;
  while (n < cap) {
    const hit = stepProjectile(sim, _p, w, step, targets);
    out[n * 3] = _p.x;
    out[n * 3 + 1] = _p.y;
    out[n * 3 + 2] = _p.z;
    n++;
    if (hit) {
      end.nx = hit.nx;
      end.ny = hit.ny;
      end.nz = hit.nz;
      end.playerId = hit.playerId;
      end.struck = hit.playerId !== null || hit.nx !== 0 || hit.ny !== 0 || hit.nz !== 0;
      break;
    }
  }
  end.x = _p.x;
  end.y = _p.y;
  end.z = _p.z;
  end.time = _p.age;
  end.count = n;
  return end;
}

/**
 * Lays dots along a path (x, y, z triples, `count` points) for a dotted arc that flows toward
 * its end: one every `spacing` m near `camera`, further apart by `growth` × the distance from
 * it so far dots don't merge, all shifted along by `phase` (0–1 of a gap). Writes each dot's
 * position to `outPos` and its distance along the path to `outAt`; returns how many fit in `max`.
 */
export function layDots(
  path: Float32Array,
  count: number,
  camera: Vec3Like,
  spacing: number,
  growth: number,
  phase: number,
  outPos: Float32Array,
  outAt: Float32Array,
  max: number,
): number {
  let dots = 0;
  let u = 0; // gaps walked so far
  let s = 0; // metres walked so far
  let next = phase; // the next dot, in gaps
  for (let i = 0; i + 1 < count && dots < max; i++) {
    const ax = path[i * 3]!;
    const ay = path[i * 3 + 1]!;
    const az = path[i * 3 + 2]!;
    const dx = path[i * 3 + 3]! - ax;
    const dy = path[i * 3 + 4]! - ay;
    const dz = path[i * 3 + 5]! - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) continue;
    const far = Math.hypot(ax + dx / 2 - camera.x, ay + dy / 2 - camera.y, az + dz / 2 - camera.z);
    const du = len / Math.max(spacing, far * growth);
    while (next <= u + du && dots < max) {
      const f = (next - u) / du;
      outPos[dots * 3] = ax + dx * f;
      outPos[dots * 3 + 1] = ay + dy * f;
      outPos[dots * 3 + 2] = az + dz * f;
      outAt[dots] = s + len * f;
      dots++;
      next += 1;
    }
    u += du;
    s += len;
  }
  return dots;
}

/** Length of a path (x, y, z triples), m. */
export function pathLength(path: Float32Array, count: number): number {
  let s = 0;
  for (let i = 0; i + 1 < count; i++) {
    s += Math.hypot(path[i * 3 + 3]! - path[i * 3]!, path[i * 3 + 4]! - path[i * 3 + 1]!, path[i * 3 + 5]! - path[i * 3 + 2]!);
  }
  return s;
}

/** The local camera as FightControls left it this frame (read by the test hook). */
export const aimView = {
  /** Scope blend, 0 (hip) to 1 (fully scoped), eased. */
  blend: 0,
  /** Camera offset from the eye in use (right, up, back), m, before the wall check. */
  offset: [0, 0, 0] as [number, number, number],
  fov: 0,
};

// ------------------------------------------------------------------ HUD

/** What the HUD shows of the scope; FightControls sets it only when it changes. */
export const useAimHud = create<{ aiming: boolean; onTarget: boolean }>()(() => ({ aiming: false, onTarget: false }));

export function setAimHud(aiming: boolean, onTarget: boolean): void {
  const s = useAimHud.getState();
  if (s.aiming !== aiming || s.onTarget !== onTarget) useAimHud.setState({ aiming, onTarget });
}
