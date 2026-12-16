import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  COVER,
  JUMP_VELOCITY,
  PHYSICS_STEP,
  WALK_SPEED,
  createSimWorld,
  rayCapsule,
  resolveShot,
  stepMove,
  syncTraps,
  type MoveCommand,
  type MoveState,
  type SimWorld,
} from './index';

let sim: SimWorld;
beforeAll(async () => {
  await RAPIER.init();
  sim = createSimWorld(RAPIER);
});

const standing = (x = 10, z = 10): MoveState => ({ x, y: 1, z, vy: 0, kx: 0, kz: 0, grounded: false, active: true });
const idle: MoveCommand = { f: 0, r: 0, yaw: 0, jump: false };

function run(state: MoveState, cmd: MoveCommand, steps: number): MoveState {
  for (let i = 0; i < steps; i++) stepMove(sim, state, cmd, PHYSICS_STEP);
  return state;
}

describe('stepMove', () => {
  it('lands on the floor and stays grounded', () => {
    const s = run(standing(), idle, 60);
    expect(s.grounded).toBe(true);
    expect(s.y).toBeCloseTo(0.9, 1);
    expect(s.vy).toBe(0);
  });

  it('walks forward (-Z at yaw 0) at walk speed', () => {
    const s = run(standing(), idle, 30);
    const z0 = s.z;
    run(s, { ...idle, f: 1 }, 60);
    expect(z0 - s.z).toBeCloseTo(WALK_SPEED, 0);
    expect(s.x).toBeCloseTo(10, 3);
  });

  it('is deterministic: the same inputs give bit-identical states', () => {
    const cmds: MoveCommand[] = Array.from({ length: 120 }, (_, i) => ({ f: i % 3 === 0 ? 1 : 0, r: i % 5 === 0 ? -1 : 1, yaw: i * 0.05, jump: i % 40 === 0 }));
    const a = standing();
    const b = standing();
    a.kx = 3;
    b.kx = 3;
    for (const c of cmds) stepMove(sim, a, c, PHYSICS_STEP);
    for (const c of cmds) stepMove(sim, b, c, PHYSICS_STEP);
    expect(a).toEqual(b);
  });

  it('jumps only when grounded', () => {
    const s = run(standing(), idle, 30);
    run(s, { ...idle, jump: true }, 1);
    expect(s.vy).toBeGreaterThan(JUMP_VELOCITY - 0.5);
    const vy = s.vy;
    run(s, { ...idle, jump: true }, 1);
    expect(s.vy).toBeLessThan(vy);
  });

  it('is blocked by the centre wall', () => {
    const wall = COVER[0]!; // 2 m wall at the origin, 0.5 m thick along z
    const s = run(standing(0, 3), idle, 30);
    run(s, { ...idle, f: 1 }, 120); // walk toward -Z into the wall
    expect(s.z).toBeGreaterThan(wall.pos[2] + wall.size[2] / 2);
  });

  it('does nothing while inactive', () => {
    const s = { ...standing(), active: false };
    run(s, { ...idle, f: 1 }, 10);
    expect(s).toEqual({ ...standing(), active: false });
  });

  it('trap colliders block once synced and stop once removed', () => {
    const item = { uid: 99, itemId: 'bouncePad' as const, ownerId: 'a', x: -10, z: 0, rot: 0 as const, round: 1 };
    syncTraps(sim, [item]);
    const s = run(standing(-10, 0), idle, 60);
    expect(s.y).toBeGreaterThan(1); // standing on the 0.2 m pad
    syncTraps(sim, []);
    run(s, idle, 60);
    expect(s.y).toBeCloseTo(0.9, 1);
  });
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
