import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  CHICKEN_GUN,
  PHYSICS_STEP,
  createSimWorld,
  isWeaponId,
  lobVelocity,
  splashDamage,
  stepProjectile,
  weaponOf,
  type Projectile,
  type ProjectileHit,
  type ShotTarget,
  type SimWorld,
} from './index';

let sim: SimWorld;
beforeAll(async () => {
  await RAPIER.init();
  sim = createSimWorld(RAPIER);
});

const W = CHICKEN_GUN;

function egg(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, ownerId = 'a'): Projectile {
  const v = lobVelocity(from, to, W.speed, W.gravity, { x: 0, y: 0, z: 0 });
  return { id: 1, ownerId, weaponId: 'chickenGun', ...from, vx: v.x, vy: v.y, vz: v.z, age: 0 };
}

/** Flies until it hits something (or 5 s pass). */
function fly(p: Projectile, targets: ShotTarget[] = []): ProjectileHit | null {
  for (let i = 0; i < 300; i++) {
    const hit = stepProjectile(sim, p, W, PHYSICS_STEP, targets);
    if (hit) return hit;
  }
  return null;
}

describe('weapons', () => {
  it('knows its ids; unknown ids fall back to the blaster', () => {
    expect(isWeaponId('chickenGun')).toBe(true);
    expect(isWeaponId('bfg')).toBe(false);
    expect(weaponOf('bfg').id).toBe('blaster');
  });

  it('splash is strongest at the centre and zero outside the radius', () => {
    expect(splashDamage(W, 0)).toBe(W.splashCentre);
    expect(splashDamage(W, W.splashRadius)).toBe(W.splashEdge);
    expect(splashDamage(W, W.splashRadius + 0.01)).toBe(0);
  });
});

describe('eggs', () => {
  it('lob so the arc lands on the aim point', () => {
    const target = { x: 10, y: 0, z: -14 }; // open floor
    const hit = fly(egg({ x: 10, y: 1.3, z: 4 }, target));
    expect(hit).not.toBeNull();
    expect(hit!.playerId).toBeNull();
    expect(Math.hypot(hit!.x - target.x, hit!.z - target.z)).toBeLessThan(0.4);
    expect(hit!.ny).toBeGreaterThan(0.9); // landed on the floor
  });

  it('arc upward: the egg rises above the straight line on the way', () => {
    const p = egg({ x: 10, y: 1.3, z: 4 }, { x: 10, y: 0, z: -14 });
    let top = p.y;
    for (let i = 0; i < 20; i++) {
      stepProjectile(sim, p, W, PHYSICS_STEP, []);
      top = Math.max(top, p.y);
    }
    expect(top).toBeGreaterThan(1.3);
  });

  it('strike a player in the way, but never their owner', () => {
    const victim = { id: 'b', x: 10, y: 0.9, z: -4 };
    const owner = { id: 'a', x: 10, y: 0.9, z: 4.2 };
    const hit = fly(egg({ x: 10, y: 1.3, z: 4 }, { x: 10, y: 1, z: -4 }), [owner, victim]);
    expect(hit?.playerId).toBe('b');
    expect(hit!.z).toBeGreaterThan(-4); // stopped at the capsule's front
  });

  it('stop at walls', () => {
    // The centre wall at the origin is 0.5 m thick along z.
    const hit = fly(egg({ x: 0, y: 1, z: 6 }, { x: 0, y: 1, z: -6 }), [{ id: 'b', x: 0, y: 0.9, z: -6 }]);
    expect(hit?.playerId).toBeNull();
    expect(hit!.z).toBeGreaterThan(0.2);
    expect(hit!.nz).toBeGreaterThan(0.9);
  });

  it('pop after their lifetime', () => {
    const p: Projectile = { id: 1, ownerId: 'a', weaponId: 'chickenGun', x: 0, y: 500, z: 0, vx: 0, vy: 0, vz: 0, age: 0 };
    let hit: ProjectileHit | null = null;
    let steps = 0;
    while (!hit && steps++ < 400) hit = stepProjectile(sim, p, W, PHYSICS_STEP, []);
    expect(steps).toBeCloseTo(W.lifeS / PHYSICS_STEP, -1);
    expect(hit!.playerId).toBeNull();
  });
});
