import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { createSimWorld, rayCapsule, resolveShot, type SimWorld } from './index';

let sim: SimWorld;
beforeAll(async () => {
  await RAPIER.init();
  sim = createSimWorld(RAPIER);
});

describe('rayCapsule', () => {
  const c = { x: 0, y: 1, z: 0 };
  it('hits the side of the cylinder', () => {
    expect(rayCapsule({ x: -5, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, c)).toBeCloseTo(5 - 0.35, 5);
  });
  it('hits the top cap from above', () => {
    expect(rayCapsule({ x: 0, y: 5, z: 0 }, { x: 0, y: -1, z: 0 }, c)).toBeCloseTo(5 - 1.9, 5);
  });
  it('misses beside the capsule and behind the origin', () => {
    expect(rayCapsule({ x: -5, y: 1, z: 1 }, { x: 1, y: 0, z: 0 }, c)).toBeNull();
    expect(rayCapsule({ x: 5, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, c)).toBeNull();
  });
});

describe('resolveShot', () => {
  it('hits a player in the open and reports headshots', () => {
    const target = { id: 'b', x: 10, y: 0.9, z: -10 };
    const body = resolveShot(sim, 'a', { x: 10, y: 1.7, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 10, y: 1.25, z: -0.5 }, 100, [target]);
    expect(body?.hitId).toBe('b');
    expect(body?.headshot).toBe(true);
    const low = resolveShot(sim, 'a', { x: 10, y: 0.9, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 10, y: 0.9, z: -0.5 }, 100, [target]);
    expect(low?.hitId).toBe('b');
    expect(low?.headshot).toBe(false);
  });
  it('is blocked by cover between the gun and the target', () => {
    const target = { id: 'b', x: 0, y: 0.9, z: -5 };
    const shot = resolveShot(sim, 'a', { x: 0, y: 1, z: 5 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: 4 }, 100, [target]);
    expect(shot?.hitId).toBeNull();
    expect(shot?.end.z).toBeCloseTo(0.25, 1);
  });
  it('never hits the shooter', () => {
    const me = { id: 'a', x: 10, y: 0.9, z: 0 };
    const shot = resolveShot(sim, 'a', { x: 10, y: 1.5, z: 3 }, { x: 0, y: 0, z: -1 }, { x: 10, y: 1.25, z: 0 }, 100, [me]);
    expect(shot?.hitId).toBeNull();
  });
});
