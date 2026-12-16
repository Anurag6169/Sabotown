import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  COVER,
  DOUBLE_JUMP_VELOCITY,
  JUMP_VELOCITY,
  MoveMode,
  PHYSICS_STEP,
  RUN_SPEED,
  SLIDE_BOOST,
  SPRINT_SPEED,
  WALL_JUMP_UP,
  createMoveState,
  createSimWorld,
  horizontalSpeed,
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

const idle: MoveCommand = { f: 0, r: 0, yaw: 0, jump: false, crouch: false };
/** Yaw that faces +X / +Z (forward is -Z at yaw 0). */
const FACE_PX = -Math.PI / 2;
const FACE_PZ = Math.PI;

function run(s: MoveState, cmd: MoveCommand, steps: number): MoveState {
  for (let i = 0; i < steps; i++) stepMove(sim, s, cmd, PHYSICS_STEP);
  return s;
}

/** Standing still on the floor at (x, z). */
const standing = (x = 16, z = 0) => run(createMoveState(x, 1, z), idle, 30);

/** Sprinting toward -Z at full speed from (x, z). */
const sprinting = (x = 16, z = 6) => run(standing(x, z), { ...idle, f: 1 }, 60);

describe('ground movement', () => {
  it('lands on the floor and stays grounded', () => {
    const s = standing();
    expect(s.grounded).toBe(true);
    expect(s.y).toBeCloseTo(0.9, 1);
    expect(s.vy).toBe(0);
    expect(s.mode).toBe(MoveMode.GROUND);
  });

  it('holding forward sprints (toward -Z at yaw 0); strafing runs', () => {
    const s = sprinting();
    expect(horizontalSpeed(s)).toBeCloseTo(SPRINT_SPEED, 0);
    expect(s.vz).toBeLessThan(0);
    expect(s.x).toBeCloseTo(16, 3);
    const strafe = run(standing(0, 8), { ...idle, r: -1 }, 60);
    expect(horizontalSpeed(strafe)).toBeCloseTo(RUN_SPEED, 0);
    expect(strafe.vx).toBeLessThan(0);
  });

  it('stops quickly on release', () => {
    const s = sprinting();
    run(s, idle, 30);
    expect(horizontalSpeed(s)).toBeLessThan(0.1);
  });

  it('is blocked by the centre wall and loses the speed that went into it', () => {
    const wall = COVER[0]!; // 2 m wall at the origin, 0.5 m thick along z
    const s = run(standing(0, 3), { ...idle, f: 1 }, 120);
    expect(s.z).toBeGreaterThan(wall.pos[2] + wall.size[2] / 2);
    expect(Math.abs(s.vz)).toBeLessThan(1);
  });

  it('knockback pushes and fades', () => {
    const s = standing();
    s.kx = 8;
    run(s, idle, 60);
    expect(s.x).toBeGreaterThan(17);
    expect(Math.abs(s.kx)).toBeLessThan(0.5);
  });

  it('does nothing while inactive', () => {
    const s = { ...createMoveState(10, 1, 10), active: false };
    run(s, { ...idle, f: 1, jump: true }, 10);
    expect(s).toEqual({ ...createMoveState(10, 1, 10), active: false });
  });
});

describe('slides', () => {
  it('crouching from a sprint slides with a speed boost, then slows', () => {
    const s = sprinting();
    run(s, { ...idle, f: 1, crouch: true }, 1);
    expect(s.mode).toBe(MoveMode.SLIDE);
    expect(horizontalSpeed(s)).toBeGreaterThan(SPRINT_SPEED + SLIDE_BOOST - 0.5);
    // Low friction: still faster than a sprint a third of a second later.
    run(s, { ...idle, f: 1, crouch: true }, 20);
    expect(horizontalSpeed(s)).toBeGreaterThan(SPRINT_SPEED);
    // Eventually too slow to slide.
    run(s, { ...idle, crouch: true }, 150);
    expect(s.mode).toBe(MoveMode.GROUND);
  });

  it('a second slide straight away gets no boost', () => {
    const s = sprinting();
    run(s, { ...idle, f: 1, crouch: true }, 5);
    run(s, { ...idle, f: 1 }, 5); // stand up
    const before = horizontalSpeed(s);
    run(s, { ...idle, f: 1, crouch: true }, 1);
    expect(s.mode).toBe(MoveMode.SLIDE);
    expect(horizontalSpeed(s)).toBeLessThan(before + 0.5);
  });

  it('crouching from a standstill walks slowly instead of sliding', () => {
    const s = run(standing(), { ...idle, f: 1, crouch: true }, 60);
    expect(s.mode).toBe(MoveMode.GROUND);
    expect(horizontalSpeed(s)).toBeLessThan(RUN_SPEED);
  });

  it('slide-hop: jumping out of a slide keeps the speed in the air', () => {
    const s = sprinting();
    run(s, { ...idle, f: 1, crouch: true }, 1);
    const slideSpeed = horizontalSpeed(s);
    run(s, { ...idle, f: 1, crouch: true, jump: true }, 1);
    expect(s.mode).toBe(MoveMode.AIR);
    run(s, { ...idle, f: 1, crouch: true }, 20);
    expect(horizontalSpeed(s)).toBeGreaterThan(slideSpeed - 1);
  });
});

describe('jumps', () => {
  it('jumps from the ground, double-jumps once in the air, then no more', () => {
    const s = standing();
    run(s, { ...idle, jump: true }, 1);
    expect(s.vy).toBeGreaterThan(JUMP_VELOCITY - 1);
    run(s, idle, 25); // near the top
    run(s, { ...idle, jump: true }, 1);
    expect(s.vy).toBeGreaterThan(DOUBLE_JUMP_VELOCITY - 1);
    expect(s.airJumps).toBe(0);
    run(s, idle, 20);
    const vy = s.vy;
    run(s, { ...idle, jump: true }, 1);
    expect(s.vy).toBeLessThan(vy);
  });

  it('a double jump turns momentum toward where you steer', () => {
    const s = sprinting(); // moving -Z
    run(s, { ...idle, f: 1, jump: true }, 1);
    run(s, { ...idle, f: 1 }, 10);
    run(s, { ...idle, r: 1, jump: true }, 1); // steer right (+X)
    expect(s.vx).toBeGreaterThan(RUN_SPEED - 0.5);
    expect(Math.abs(s.vz)).toBeLessThan(1);
  });

  it('coyote time: jumping just after running off a ledge is a full jump', () => {
    // Off the 1 m box at (-6, 4): stand on it, then run off its +X side.
    const s = run(createMoveState(-6, 2.5, 4), idle, 40);
    expect(s.y).toBeGreaterThan(1.5);
    let steps = 0;
    while (s.grounded && steps++ < 120) run(s, { ...idle, f: 1, yaw: FACE_PX }, 1);
    run(s, { ...idle, f: 1, yaw: FACE_PX, jump: true }, 1);
    expect(s.vy).toBeGreaterThan(JUMP_VELOCITY - 1);
    expect(s.airJumps).toBe(1); // the double jump is still there
  });
});

describe('walls', () => {
  // The wall-run wall at x = -13 (0.6 thick, z from -2.5 to 6.5); its +X face is at x = -12.7.
  const beside = (): MoveState => {
    const s = createMoveState(-12.1, 2, -3.5);
    s.vz = SPRINT_SPEED;
    return s;
  };
  const alongWall: MoveCommand = { ...idle, f: 1, yaw: FACE_PZ };

  it('wall-runs along a wall beside you, barely falling', () => {
    const s = run(beside(), alongWall, 20);
    expect(s.mode).toBe(MoveMode.WALLRUN);
    expect(s.wallNx).toBeGreaterThan(0.9);
    run(s, alongWall, 20);
    expect(s.mode).toBe(MoveMode.WALLRUN);
    expect(s.y).toBeGreaterThan(1.8); // free fall would have dropped ~1.1 m by now
    expect(s.vz).toBeGreaterThan(SPRINT_SPEED);
  });

  it('falls off the wall when forward is released', () => {
    const s = run(beside(), alongWall, 20);
    run(s, { ...idle, yaw: FACE_PZ }, 2);
    expect(s.mode).toBe(MoveMode.AIR);
  });

  it('wall-jumps away from the wall and gets the double jump back', () => {
    const s = run(beside(), alongWall, 20);
    s.airJumps = 0;
    run(s, { ...alongWall, jump: true }, 1);
    expect(s.mode).toBe(MoveMode.AIR);
    expect(s.vx).toBeGreaterThan(5);
    expect(s.vy).toBeGreaterThan(WALL_JUMP_UP - 1);
    expect(s.airJumps).toBe(1);
  });

  it('pulls up onto a ledge it can just reach', () => {
    // The 2.5 m tower at (0, -17): its +Z face is at z = -15.5. Face it from z = -14.4.
    const s = standing(0, -14.4);
    const toward: MoveCommand = { ...idle, f: 1, yaw: 0 };
    run(s, { ...toward, jump: true }, 1);
    run(s, toward, 28);
    run(s, { ...idle, yaw: toward.yaw }, 60);
    expect(s.y).toBeGreaterThan(2.5 + 0.8); // standing on top
    expect(s.grounded).toBe(true);
  });
});

describe('determinism and traps', () => {
  it('the same inputs give bit-identical states', () => {
    const cmds: MoveCommand[] = Array.from({ length: 240 }, (_, i) => ({
      f: i % 7 === 0 ? 0 : 1,
      r: i % 5 === 0 ? -1 : i % 9 === 0 ? 1 : 0,
      yaw: Math.sin(i * 0.03) * 2,
      jump: i % 37 === 0,
      crouch: i % 50 > 30,
    }));
    const a = createMoveState(-10, 1, 0);
    const b = createMoveState(-10, 1, 0);
    a.kx = 3;
    b.kx = 3;
    for (const c of cmds) stepMove(sim, a, c, PHYSICS_STEP);
    for (const c of cmds) stepMove(sim, b, c, PHYSICS_STEP);
    expect(a).toEqual(b);
  });

  it('trap colliders block once synced and stop once removed', () => {
    const item = { uid: 99, itemId: 'bouncePad' as const, ownerId: 'a', x: -10, z: 0, rot: 0 as const, round: 1 };
    syncTraps(sim, [item]);
    const s = standing(-10, 0);
    expect(s.y).toBeGreaterThan(1); // standing on the 0.2 m pad
    syncTraps(sim, []);
    run(s, idle, 60);
    expect(s.y).toBeCloseTo(0.9, 1);
  });
});
