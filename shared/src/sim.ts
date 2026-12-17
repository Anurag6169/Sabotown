import type * as RapierNS from '@dimforge/rapier3d-compat';
import { COVER } from './arena';
import { ARENA_SIZE, EYE_HEIGHT, GRAVITY, HEAD_ZONE, MUZZLE_OFFSET, PLAYER_HEIGHT, PLAYER_RADIUS } from './constants';
import { BOUNCE_PAD, SPINNING_BLADE } from './items';
import { CollisionGroup } from './physics';
import { footprint, type PlacedItem } from './placement';

// The physics world shared by server and client (docs/features/netcode/design.md).
// The movement step that runs in it is in movement.ts.
// The server runs it for every player and is the authority; the client runs the same step to
// predict its own player and to replay unacknowledged inputs after a correction. Both sides
// must build identical worlds (arena + cover + trap colliders) for prediction to match.
//
// The Rapier module is passed in, never imported, so this file loads in Node and the browser
// without caring how each one initialises the WASM.

export type Rapier = typeof RapierNS.default;
type World = RapierNS.World;
type Collider = RapierNS.Collider;
type Ray = RapierNS.Ray;

export interface SimWorld {
  rapier: Rapier;
  world: World;
  controller: RapierNS.KinematicCharacterController;
  /** The one capsule every player's step moves: placed at the player, moved, read back. */
  mover: Collider;
  traps: Map<number, Collider[]>;
  ray: Ray;
}

const bits = (groups: readonly number[]) => groups.reduce((m, g) => m | (1 << g), 0);
/** Rapier interaction groups: membership in the high 16 bits, filter in the low 16. */
export const interactionGroups = (members: readonly number[], filter: readonly number[]): number =>
  ((bits(members) << 16) | bits(filter)) >>> 0;

const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
const ARENA_GROUPS = interactionGroups([CollisionGroup.ARENA], ALL);
const TRAP_GROUPS = interactionGroups([CollisionGroup.TRAP], ALL);
const PLAYER_GROUPS = interactionGroups([CollisionGroup.PLAYER], ALL);
/** Players walk into arena and traps, never into each other. */
export const MOVE_FILTER = interactionGroups([CollisionGroup.PLAYER], [CollisionGroup.ARENA, CollisionGroup.TRAP]);
/** Shots, the camera and aim rays stop at arena and traps. */
export const SOLID_FILTER = interactionGroups([CollisionGroup.PROJECTILE], [CollisionGroup.ARENA, CollisionGroup.TRAP]);

export const CAPSULE_HALF_HEIGHT = PLAYER_HEIGHT / 2 - PLAYER_RADIUS;

/** Builds the arena, cover and the mover capsule. The caller owns `world` and frees it. */
export function createSimWorld(rapier: Rapier): SimWorld {
  const world = new rapier.World({ x: 0, y: -GRAVITY, z: 0 });
  const half = ARENA_SIZE / 2;
  world.createCollider(rapier.ColliderDesc.cuboid(half, 0.5, half).setTranslation(0, -0.5, 0).setCollisionGroups(ARENA_GROUPS));
  for (const c of COVER) {
    world.createCollider(
      rapier.ColliderDesc.cuboid(c.size[0] / 2, c.size[1] / 2, c.size[2] / 2)
        .setTranslation(c.pos[0], c.pos[1], c.pos[2])
        .setCollisionGroups(ARENA_GROUPS),
    );
  }
  const mover = world.createCollider(
    rapier.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, PLAYER_RADIUS).setTranslation(0, -100, 0).setCollisionGroups(PLAYER_GROUPS),
  );

  // Set up per the rapier-physics skill: autostep, snap to ground, 45° slopes.
  const controller = world.createCharacterController(0.02);
  controller.enableAutostep(0.4, 0.2, false);
  controller.enableSnapToGround(0.3);
  controller.setMaxSlopeClimbAngle((45 * Math.PI) / 180);

  const sim: SimWorld = { rapier, world, controller, mover, traps: new Map(), ray: new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }) };
  refreshQueries(sim);
  return sim;
}

/** Scene queries see collider changes only after a step; there are no bodies, so it is cheap. */
function refreshQueries(sim: SimWorld): void {
  sim.world.step();
}

/** The blocking colliders of one placed item (landmines have none). */
function trapColliders(sim: SimWorld, item: PlacedItem): Collider[] {
  const { rapier, world } = sim;
  if (item.itemId === 'spinningBlade') {
    const postHalf = (SPINNING_BLADE.height + 0.2) / 2;
    const desc = rapier.ColliderDesc.cylinder(postHalf, SPINNING_BLADE.postRadius)
      .setTranslation(item.x, postHalf, item.z)
      .setCollisionGroups(TRAP_GROUPS);
    return [world.createCollider(desc)];
  }
  if (item.itemId === 'bouncePad') {
    const [w, d] = footprint(item.itemId, item.rot);
    const desc = rapier.ColliderDesc.cuboid(w / 2, BOUNCE_PAD.height / 2, d / 2)
      .setTranslation(item.x, BOUNCE_PAD.height / 2, item.z)
      .setCollisionGroups(TRAP_GROUPS);
    return [world.createCollider(desc)];
  }
  return [];
}

/** Makes the world's trap colliders match `items`: adds new ones, removes gone ones. */
export function syncTraps(sim: SimWorld, items: readonly PlacedItem[]): void {
  let changed = false;
  const live = new Set<number>();
  for (const item of items) {
    live.add(item.uid);
    if (sim.traps.has(item.uid)) continue;
    sim.traps.set(item.uid, trapColliders(sim, item));
    changed = true;
  }
  for (const [uid, colliders] of sim.traps) {
    if (live.has(uid)) continue;
    for (const c of colliders) sim.world.removeCollider(c, false);
    sim.traps.delete(uid);
    changed = true;
  }
  if (changed) refreshQueries(sim);
}

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/** Distance along a unit ray to the first arena or trap surface, or `max` if none. */
export function castSolid(sim: SimWorld, origin: Vec3Like, dir: Vec3Like, max: number): number {
  const hit = castSolidHit(sim, origin, dir, max);
  return hit ? hit.distance : max;
}

/** First arena or trap surface along a unit ray, with its normal. Reuses one result object. */
export interface SolidHit {
  distance: number;
  nx: number;
  ny: number;
  nz: number;
}
const _hit: SolidHit = { distance: 0, nx: 0, ny: 0, nz: 0 };

export function castSolidHit(sim: SimWorld, origin: Vec3Like, dir: Vec3Like, max: number): SolidHit | null {
  const { ray } = sim;
  ray.origin.x = origin.x;
  ray.origin.y = origin.y;
  ray.origin.z = origin.z;
  ray.dir.x = dir.x;
  ray.dir.y = dir.y;
  ray.dir.z = dir.z;
  const hit = sim.world.castRayAndGetNormal(ray, max, true, undefined, SOLID_FILTER);
  if (!hit) return null;
  _hit.distance = hit.timeOfImpact;
  _hit.nx = hit.normal.x;
  _hit.ny = hit.normal.y;
  _hit.nz = hit.normal.z;
  return _hit;
}

/**
 * Distance along a unit ray to a vertical player capsule centred at `c`, or null if it misses.
 * Exact ray-vs-capsule: the infinite cylinder, clipped to the segment, plus the two end caps.
 */
export function rayCapsule(o: Vec3Like, d: Vec3Like, c: Vec3Like, halfHeight = CAPSULE_HALF_HEIGHT, radius = PLAYER_RADIUS): number | null {
  let best: number | null = null;
  const take = (t: number) => {
    if (t >= 0 && (best === null || t < best)) best = t;
  };
  // Cylinder around the vertical axis through c (only x and z matter).
  const ox = o.x - c.x;
  const oz = o.z - c.z;
  const a = d.x * d.x + d.z * d.z;
  if (a > 1e-12) {
    const b = 2 * (ox * d.x + oz * d.z);
    const cc = ox * ox + oz * oz - radius * radius;
    const disc = b * b - 4 * a * cc;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      for (const t of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
        const y = o.y + d.y * t - c.y;
        if (y >= -halfHeight && y <= halfHeight) take(t);
      }
    }
  }
  // Spheres at both ends.
  for (const cy of [c.y - halfHeight, c.y + halfHeight]) {
    const px = o.x - c.x;
    const py = o.y - cy;
    const pz = o.z - c.z;
    const b = px * d.x + py * d.y + pz * d.z;
    const cc = px * px + py * py + pz * pz - radius * radius;
    const disc = b * b - cc;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      take(-b - sq);
      if (cc < 0) take(-b + sq);
    }
  }
  return best;
}

/** Where a player's shots leave from: the muzzle, beside and above the capsule centre. */
export function muzzleOf(p: Vec3Like, yaw: number, out: Vec3Like, offset?: readonly [number, number, number]): Vec3Like {
  const right = offset ? offset[0] : MUZZLE_OFFSET[0];
  const up = offset ? offset[1] : MUZZLE_OFFSET[1];
  const forward = offset ? offset[2] : 0;
  // Facing -Z at yaw 0: right is (cos, 0, -sin), forward is (-sin, 0, -cos).
  out.x = p.x + Math.cos(yaw) * right - Math.sin(yaw) * forward;
  out.y = p.y + up;
  out.z = p.z - Math.sin(yaw) * right - Math.cos(yaw) * forward;
  return out;
}

export const eyeOf = (p: Vec3Like, out: Vec3Like): Vec3Like => {
  out.x = p.x;
  out.y = p.y + EYE_HEIGHT;
  out.z = p.z;
  return out;
};

export interface ShotTarget extends Vec3Like {
  id: string;
}

export interface ShotResult {
  /** Where the tracer ends. */
  end: Vec3Like;
  /** The player hit, if any. */
  hitId: string | null;
  headshot: boolean;
  /** Unit shot direction (muzzle to aim point). */
  dir: Vec3Like;
}

function firstHit(sim: SimWorld, o: Vec3Like, d: Vec3Like, max: number, targets: readonly ShotTarget[], skip: string) {
  let dist = castSolid(sim, o, d, max);
  let hit: ShotTarget | null = null;
  for (const t of targets) {
    if (t.id === skip) continue;
    const td = rayCapsule(o, d, t);
    if (td !== null && td < dist) {
      dist = td;
      hit = t;
    }
  }
  return { dist, hit };
}

/**
 * One hitscan shot, third-person model (fps-shooter skill):
 * 1. a ray from the camera finds what the crosshair points at;
 * 2. a ray from the muzzle to that point decides the hit, so cover in front of the gun blocks it.
 * `targets` are the other players' capsule centres as the shooter saw them (lag compensation).
 */
export function resolveShot(
  sim: SimWorld,
  shooterId: string,
  camera: Vec3Like,
  camDir: Vec3Like,
  muzzle: Vec3Like,
  range: number,
  targets: readonly ShotTarget[],
): ShotResult | null {
  const aimHit = firstHit(sim, camera, camDir, range, targets, shooterId);
  const ax = camera.x + camDir.x * aimHit.dist;
  const ay = camera.y + camDir.y * aimHit.dist;
  const az = camera.z + camDir.z * aimHit.dist;
  let dx = ax - muzzle.x;
  let dy = ay - muzzle.y;
  let dz = az - muzzle.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance < 1e-4) return null;
  dx /= distance;
  dy /= distance;
  dz /= distance;
  const dir = { x: dx, y: dy, z: dz };
  const shot = firstHit(sim, muzzle, dir, distance + 0.5, targets, shooterId);
  const end = { x: muzzle.x + dx * shot.dist, y: muzzle.y + dy * shot.dist, z: muzzle.z + dz * shot.dist };
  return { end, dir, hitId: shot.hit?.id ?? null, headshot: shot.hit ? end.y > shot.hit.y + HEAD_ZONE : false };
}
