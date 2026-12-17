import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  CHICKEN_GUN,
  SWORD,
  WEAPONS,
  canUseWeapon,
  muzzleOf,
  pelletVelocity,
  signatureOf,
  weaponsFor,
  PHYSICS_STEP,
  RAY_GUN,
  createSimWorld,
  isWeaponId,
  lobVelocity,
  resolveBeam,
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
    expect(isWeaponId('rayGun')).toBe(true);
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

describe('beams', () => {
  const cam = { x: 10, y: 1.5, z: 2 };
  const muzzle = { x: 10.35, y: 1.25, z: 0 };
  const bob = { id: 'b', x: 10, y: 0.9, z: -8 };
  /** Unit direction from `from` (default: the camera) to `p`. */
  const toward = (p: { x: number; y: number; z: number }, from = cam) => {
    const d = Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z);
    return { x: (p.x - from.x) / d, y: (p.y - from.y) / d, z: (p.z - from.z) / d };
  };

  it('hit straight like a hitscan gun, headshots included', () => {
    const shot = resolveBeam(sim, 'a', cam, toward({ x: 10, y: 1.7, z: -8 }), muzzle, RAY_GUN, [bob]);
    expect(shot?.hitId).toBe('b');
    expect(shot!.headshot).toBe(true);
  });

  it('bend to cling to the player nearest the crosshair inside the cone', () => {
    // 0.8 m beside Bob at 10 m: a straight miss, about 5° off. Cid is in the cone too, but further off.
    const cid = { id: 'c', x: 11.9, y: 0.9, z: -8 };
    const shot = resolveBeam(sim, 'a', cam, toward({ x: 10.8, y: 1.2, z: -8 }), muzzle, RAY_GUN, [cid, bob]);
    expect(shot?.hitId).toBe('b');
    expect(shot!.headshot).toBe(false); // clinging is a body hit
    expect(Math.hypot(shot!.end.x - bob.x, shot!.end.z - bob.z)).toBeLessThan(0.4); // ends on Bob
  });

  it('never cling outside the cone, out of range or through cover', () => {
    // About 15° off the crosshair.
    expect(resolveBeam(sim, 'a', cam, toward({ x: 12.7, y: 1.2, z: -8 }), muzzle, RAY_GUN, [bob])?.hitId ?? null).toBeNull();
    // Dead centre, but 24 m away: past the beam's range.
    const far = { id: 'b', x: 10, y: 0.9, z: -24 };
    expect(resolveBeam(sim, 'a', cam, toward(far), muzzle, RAY_GUN, [far])?.hitId ?? null).toBeNull();
    // Behind the centre wall (0.5 m thick along z at the origin): the beam stops at the wall.
    const cam2 = { x: 0, y: 1.5, z: 6 };
    const hidden = { id: 'b', x: 0, y: 0.9, z: -4 };
    const shot = resolveBeam(sim, 'a', cam2, toward({ x: 0.5, y: 1.2, z: -4 }, cam2), { x: 0.35, y: 1.25, z: 4 }, RAY_GUN, [hidden]);
    expect(shot?.hitId ?? null).toBeNull();
    expect(shot!.end.z).toBeGreaterThan(0.2);
  });
});

describe('signature weapons', () => {
  it('each belongs to one character, who gets it after the shared guns', () => {
    const owned = WEAPONS.filter((w) => w.character);
    expect(owned.map((w) => w.id).sort()).toEqual(
      ['bajra', 'cigarette', 'ears', 'lollipop', 'phone', 'snot', 'sword', 'syringe'].sort(),
    );
    expect(new Set(owned.map((w) => w.character)).size).toBe(owned.length);
    expect(signatureOf('dumpling')?.id).toBe('lollipop');
    expect(signatureOf('clucky')).toBeUndefined();
    expect(weaponsFor('pidge').map((w) => w.id)).toEqual(['blaster', 'chickenGun', 'rayGun', 'bajra']);
    expect(weaponsFor('clucky').map((w) => w.id)).toEqual(['blaster', 'chickenGun', 'rayGun']);
    expect(canUseWeapon('sword', 'purrcival')).toBe(true);
    expect(canUseWeapon('sword', 'mitts')).toBe(false);
    expect(canUseWeapon('blaster', 'mitts')).toBe(true);
  });

  it('pellets fan out inside the spread at the same speed, the same way every time', () => {
    const base = { x: 0, y: 3, z: -20 };
    const speed = Math.hypot(base.x, base.y, base.z);
    const spread = (6 * Math.PI) / 180;
    const dirs = Array.from({ length: 9 }, (_, i) => pelletVelocity(base, i, 9, spread, { x: 0, y: 0, z: 0 }));
    for (const v of dirs) {
      expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(speed, 6);
      const cos = (v.x * base.x + v.y * base.y + v.z * base.z) / (speed * speed);
      expect(Math.acos(Math.min(1, cos))).toBeLessThanOrEqual(spread * 1.05);
    }
    // No two pellets share a direction.
    const keys = new Set(dirs.map((v) => `${v.x.toFixed(3)},${v.y.toFixed(3)}`));
    expect(keys.size).toBe(9);
    expect(pelletVelocity(base, 4, 9, spread, { x: 0, y: 0, z: 0 })).toEqual(dirs[4]);
    expect(pelletVelocity(base, 0, 1, spread, { x: 0, y: 0, z: 0 })).toEqual(base);
  });

  it('a weapon with no splash radius does no splash damage', () => {
    expect(splashDamage(SWORD, 0.1)).toBe(0);
    expect(splashDamage(CHICKEN_GUN, 0)).toBe(CHICKEN_GUN.splashCentre);
  });

  it('a muzzle offset is turned with the player', () => {
    const at = { x: 0, y: 1, z: 0 };
    const nose = muzzleOf(at, 0, { x: 0, y: 0, z: 0 }, [0, 0.46, 0.72]);
    expect(nose.x).toBeCloseTo(0);
    expect(nose.y).toBeCloseTo(1.46);
    expect(nose.z).toBeCloseTo(-0.72); // forward is -Z at yaw 0
    const turned = muzzleOf(at, Math.PI / 2, { x: 0, y: 0, z: 0 }, [0, 0.46, 0.72]);
    expect(turned.x).toBeCloseTo(-0.72);
    expect(turned.z).toBeCloseTo(0);
  });
});
