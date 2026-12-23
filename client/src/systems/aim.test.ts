import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BAJRA,
  BLASTER,
  CHICKEN_GUN,
  CIGARETTE,
  LOLLIPOP,
  PHYSICS_STEP,
  RAY_GUN,
  SWORD,
  createSimWorld,
  lobVelocity,
  pelletVelocity,
  stepProjectile,
  type Projectile,
  type ProjectileHit,
  type ProjectileWeapon,
  type ShotTarget,
  type SimWorld,
} from '@sabotown/shared';
import { KICK } from '../config';
import { ARC_POINTS, aimProfile, createArcEnd, createKick, easeAim, kickFire, layDots, pathLength, sampleArc, stepKick, zoomedFov } from './aim';

let sim: SimWorld;
beforeAll(async () => {
  await RAPIER.init();
  sim = createSimWorld(RAPIER);
});

const v3 = (x: number, y: number, z: number) => ({ x, y, z });

/** The server's way: stepProjectile at PHYSICS_STEP until it strikes or pops. */
function serverFlight(w: ProjectileWeapon, from: { x: number; y: number; z: number }, vel: { x: number; y: number; z: number }, targets: ShotTarget[] = []): ProjectileHit {
  const p: Projectile = { id: 1, ownerId: 'a', weaponId: w.id as never, ...from, vx: vel.x, vy: vel.y, vz: vel.z, age: 0 };
  for (let i = 0; i < 1000; i++) {
    const hit = stepProjectile(sim, p, w, PHYSICS_STEP, targets);
    if (hit) return hit;
  }
  throw new Error('never landed');
}

describe('sampleArc', () => {
  const from = v3(10.35, 1.25, 4);
  it.each([
    [CHICKEN_GUN, v3(10, 0, -12)],
    [LOLLIPOP, v3(12, 0, -8)],
    [SWORD, v3(12, 0, -15)],
    [CIGARETTE, v3(9, 0, -6)],
  ])('ends exactly where the server flight of %s lands', (w, to) => {
    const vel = lobVelocity(from, to, w.speed, w.gravity, v3(0, 0, 0));
    const hit = serverFlight(w, from, vel);
    const path = new Float32Array(ARC_POINTS * 3);
    const end = sampleArc(sim, w, 'a', from, vel, [], path, createArcEnd());
    expect(end.struck).toBe(true);
    expect(Math.hypot(end.x - hit.x, end.y - hit.y, end.z - hit.z)).toBeLessThan(1e-9);
    expect(end.ny).toBeCloseTo(hit.ny);
    // The path starts at the hand and ends on the landing point.
    expect([path[0], path[1], path[2]]).toEqual([Math.fround(from.x), Math.fround(from.y), Math.fround(from.z)]);
    const last = (end.count - 1) * 3;
    expect(Math.hypot(path[last]! - hit.x, path[last + 1]! - hit.y, path[last + 2]! - hit.z)).toBeLessThan(1e-5);
    expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeLessThan(0.5); // and that's the aim point
  });

  it('stops on another player in the way, never on the thrower', () => {
    const vel = lobVelocity(from, v3(10, 1, -4), CHICKEN_GUN.speed, CHICKEN_GUN.gravity, v3(0, 0, 0));
    const targets = [
      { id: 'a', x: 10, y: 0.9, z: 4.2 },
      { id: 'b', x: 10, y: 0.9, z: -4 },
    ];
    const end = sampleArc(sim, CHICKEN_GUN, 'a', from, vel, targets, new Float32Array(ARC_POINTS * 3), createArcEnd());
    expect(end.playerId).toBe('b');
    expect(end.struck).toBe(true);
    expect(end.z).toBeGreaterThan(-4);
  });

  it('pops in mid-air at the end of its life when thrown at the sky', () => {
    const end = sampleArc(sim, BAJRA, 'a', v3(0, 30, 0), v3(0, 30, 0), [], new Float32Array(ARC_POINTS * 3), createArcEnd());
    expect(end.struck).toBe(false);
    expect(end.time).toBeGreaterThanOrEqual(BAJRA.lifeS - 1e-9);
    expect(end.time).toBeLessThan(BAJRA.lifeS + PHYSICS_STEP + 1e-9);
  });

  it('every pellet of a fan lands where its own server flight does, even at two ticks a point', () => {
    const base = lobVelocity(from, v3(10, 0, -8), BAJRA.speed, BAJRA.gravity, v3(0, 0, 0));
    const pv = v3(0, 0, 0);
    for (let i = 0; i < BAJRA.pellets!; i++) {
      pelletVelocity(base, i, BAJRA.pellets!, BAJRA.spread!, pv);
      const hit = serverFlight(BAJRA, from, pv);
      const end = sampleArc(sim, BAJRA, 'a', from, pv, [], new Float32Array(ARC_POINTS * 3), createArcEnd(), PHYSICS_STEP * 2);
      expect(Math.hypot(end.x - hit.x, end.y - hit.y, end.z - hit.z)).toBeLessThan(0.02);
    }
  });

  it('has room for the longest-lived throw', () => {
    const end = sampleArc(sim, CHICKEN_GUN, 'a', v3(0, 200, 0), v3(0, 0, 0), [], new Float32Array(ARC_POINTS * 3), createArcEnd());
    expect(end.time).toBeGreaterThanOrEqual(CHICKEN_GUN.lifeS - 1e-9);
  });
});

describe('layDots', () => {
  const line = new Float32Array([0, 0, 0, 0, 0, -10]);
  const cam = v3(0, 0, 0);
  const pos = new Float32Array(300);
  const at = new Float32Array(100);

  it('spaces dots evenly near the camera and moves them along with the phase', () => {
    const n = layDots(line, 2, cam, 0.5, 0, 0, pos, at, 100);
    expect(n).toBe(21);
    expect(at[1]! - at[0]!).toBeCloseTo(0.5);
    layDots(line, 2, cam, 0.5, 0, 0.5, pos, at, 100);
    expect(at[0]).toBeCloseTo(0.25);
    expect(pos[2]).toBeCloseTo(-0.25);
  });

  it('spreads dots further apart far from the camera, and never writes more than asked', () => {
    // 50 m straight ahead, in 0.5 m steps like a sampled throw.
    const long = new Float32Array(101 * 3).map((_, i) => (i % 3 === 2 ? -(i - 2) / 6 : 0));
    const n = layDots(long, 101, cam, 0.5, 0.05, 0, pos, at, 100);
    expect(n).toBeLessThan(60); // evenly spaced would be 100: 20 in the first 10 m, then about 20·ln 5
    expect(at[n - 1]! - at[n - 2]!).toBeGreaterThan(1);
    expect(layDots(long, 101, cam, 0.5, 0, 0, pos, at, 7)).toBe(7);
  });

  it('measures paths', () => {
    expect(pathLength(new Float32Array([0, 0, 0, 3, 4, 0, 3, 4, 2]), 3)).toBeCloseTo(7);
  });
});

describe('scope', () => {
  it('zooms the Blaster most, the Zap-O-Matic less, throws least', () => {
    expect(aimProfile(BLASTER).zoom).toBeGreaterThan(aimProfile(RAY_GUN).zoom);
    expect(aimProfile(RAY_GUN).zoom).toBeGreaterThan(aimProfile(CHICKEN_GUN).zoom);
    expect(aimProfile(CHICKEN_GUN).zoom).toBeGreaterThan(1);
  });

  it('slows mouse look by the zoom: tan(fov / 2) shrinks by exactly the magnification', () => {
    const hip = 70;
    const scoped = zoomedFov(hip, 1.8);
    expect(scoped).toBeLessThan(hip);
    const ratio = Math.tan((scoped * Math.PI) / 360) / Math.tan((hip * Math.PI) / 360);
    expect(ratio).toBeCloseTo(1 / 1.8, 10);
    expect(zoomedFov(hip, 1)).toBeCloseTo(hip, 10);
  });

  it('eases in and out', () => {
    expect(easeAim(0)).toBe(0);
    expect(easeAim(1)).toBe(1);
    expect(easeAim(0.5)).toBeCloseTo(0.5);
    expect(easeAim(0.1)).toBeLessThan(0.1);
  });
});

describe('camera kick', () => {
  it('peaks at the configured kick and springs back to rest', () => {
    const k = createKick();
    kickFire(k, 'hitscan', 1);
    let peak = 0;
    for (let i = 0; i < 60; i++) {
      stepKick(k, 1 / 120);
      peak = Math.max(peak, k.pitch);
    }
    expect(peak).toBeCloseTo(KICK.hitscan.pitch, 3);
    for (let i = 0; i < 60; i++) stepKick(k, 1 / 60);
    expect(Math.abs(k.pitch)).toBeLessThan(KICK.hitscan.pitch * 0.01);
  });

  it('throws punch forward, and a long frame stays stable', () => {
    const k = createKick();
    kickFire(k, 'projectile', 1);
    stepKick(k, 0.05);
    expect(k.push).toBeGreaterThan(0);
    stepKick(k, 0.1);
    stepKick(k, 0.1);
    expect(Math.abs(k.push)).toBeLessThan(KICK.projectile.push);
    for (let i = 0; i < 20; i++) stepKick(k, 0.1);
    expect(Math.abs(k.push)).toBeLessThan(1e-4);
  });
});
