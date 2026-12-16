// Trap hit tests (docs/features/traps/design.md). Pure geometry on capsule positions, so the
// same code can run on the server in M2. Positions are capsule centres; the capsule is
// PLAYER_HEIGHT tall with radius PLAYER_RADIUS, standing on the floor at y = 0.
import { PLAYER_HEIGHT, PLAYER_RADIUS } from './constants';
import { BOUNCE_PAD, LANDMINE, SPINNING_BLADE } from './items';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const feetY = (p: Vec3) => p.y - PLAYER_HEIGHT / 2;
const horizontalDistance = (ax: number, az: number, p: Vec3) => Math.hypot(p.x - ax, p.z - az);

/** Linear falloff from `centre` at distance 0 to `edge` at `radius`; 0 beyond the radius. */
export function falloffDamage(distance: number, radius: number, centre: number, edge: number): number {
  if (distance > radius) return 0;
  return Math.round(centre + (edge - centre) * (distance / radius));
}

/** A landmine at (x, z) is set off by a capsule whose feet are near the floor inside the trigger radius. */
export function landmineTriggered(x: number, z: number, p: Vec3): boolean {
  return feetY(p) < 0.5 && horizontalDistance(x, z, p) <= LANDMINE.triggerRadius;
}

/** Landmine blast damage to a capsule: falloff on horizontal distance, nothing if far above. */
export function landmineDamage(x: number, z: number, p: Vec3): number {
  if (feetY(p) > LANDMINE.blastRadius) return 0;
  return falloffDamage(horizontalDistance(x, z, p), LANDMINE.blastRadius, LANDMINE.damageCentre, LANDMINE.damageEdge);
}

/**
 * The spinning blade is a bar through (x, z) at SPINNING_BLADE.height, rotated `angle` about Y
 * (three.js convention: the bar's axis is (cos a, 0, -sin a)). It hits a capsule that the bar
 * passes through: within reach, at the bar's height, and close to the bar's line.
 */
export function bladeContact(x: number, z: number, angle: number, p: Vec3): boolean {
  const dx = p.x - x;
  const dz = p.z - z;
  if (Math.hypot(dx, dz) > SPINNING_BLADE.radius + PLAYER_RADIUS) return false;
  const bottom = feetY(p);
  if (SPINNING_BLADE.height < bottom || SPINNING_BLADE.height > bottom + PLAYER_HEIGHT) return false;
  const ux = Math.cos(angle);
  const uz = -Math.sin(angle);
  const distanceToBar = Math.abs(dx * uz - dz * ux);
  return distanceToBar <= PLAYER_RADIUS + SPINNING_BLADE.halfThickness;
}

/** A bounce pad launches a capsule standing on it (feet on the pad top, centre over the pad). */
export function onBouncePad(x: number, z: number, size: readonly [number, number], p: Vec3): boolean {
  const bottom = feetY(p);
  return (
    Math.abs(p.x - x) <= size[0] / 2 &&
    Math.abs(p.z - z) <= size[1] / 2 &&
    bottom <= BOUNCE_PAD.height + 0.15 &&
    bottom >= -0.2
  );
}

/** Blade angle `fightTime` seconds into a fight. Server hits and client drawing both use it. */
export const bladeAngle = (fightTime: number): number =>
  (Math.PI * 2 * SPINNING_BLADE.revPerS * Math.max(0, fightTime)) % (Math.PI * 2);
