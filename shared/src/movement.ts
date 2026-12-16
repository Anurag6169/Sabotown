import {
  AIR_ACCEL,
  COYOTE_S,
  CROUCH_SPEED,
  DOUBLE_JUMP_VELOCITY,
  GRAVITY,
  GROUND_ACCEL,
  GROUND_FRICTION,
  JUMP_VELOCITY,
  KNOCKBACK_DECAY,
  MANTLE_VELOCITY,
  MAX_SPEED,
  PLAYER_RADIUS,
  RUN_SPEED,
  SLIDE_BOOST,
  SLIDE_BOOST_COOLDOWN_S,
  SLIDE_END_SPEED,
  SLIDE_FRICTION,
  SLIDE_MIN_SPEED,
  SPRINT_SPEED,
  STOP_SPEED,
  WALLRUN_ACCEL,
  WALLRUN_GRAVITY,
  WALLRUN_MAX_S,
  WALLRUN_MIN_SPEED,
  WALLRUN_REACH,
  WALLRUN_SPEED,
  WALL_JUMP_OUT,
  WALL_JUMP_UP,
  WALL_REGRAB_S,
} from './constants';
import { CAPSULE_HALF_HEIGHT, MOVE_FILTER, castSolidHit, type SimWorld } from './sim';

// Titanfall-style movement (docs/features/movement/design.md): auto-sprint, slides with a
// speed boost, slide-hops that keep momentum, wall-runs, wall-jumps, one double jump, and
// pulling up over ledges. Momentum is real: velocity carries between steps, the ground
// slows you with friction, the air barely does.
//
// Runs on the server for every player and on each client for its own player (prediction),
// so it must stay a pure function of (state, command): no clocks, no randomness, nothing
// read from other players. Outputs are rounded to float32, the wire precision.

/** What a player is doing; decides which physics applies this step. */
export const MoveMode = {
  GROUND: 0,
  AIR: 1,
  SLIDE: 2,
  WALLRUN: 3,
} as const;
export type MoveModeId = (typeof MoveMode)[keyof typeof MoveMode];

/** Everything one player's movement step reads and writes. Mirrors the server's Player schema. */
export interface MoveState {
  x: number;
  y: number;
  z: number;
  /** The player's own velocity, m/s. */
  vx: number;
  vy: number;
  vz: number;
  /** Horizontal knockback velocity, m/s, added by hits; decays on its own. */
  kx: number;
  kz: number;
  grounded: boolean;
  /** False while dead or outside fights: the step does nothing. Set by the server. */
  active: boolean;
  /** A MoveMode value. */
  mode: number;
  /** Seconds in the current mode. */
  modeTime: number;
  /** Seconds since last on the ground (coyote time). */
  airTime: number;
  /** Double jumps left before touching ground or wall. */
  airJumps: number;
  /** Normal of the wall being run on (horizontal, unit). */
  wallNx: number;
  wallNz: number;
  /** Seconds until a wall can be grabbed again. */
  wallCooldown: number;
  /** Seconds until a slide gives a boost again. */
  slideCooldown: number;
}

/** One input, sent by the client every step. Mirrors the server's MoveInput schema. */
export interface MoveCommand {
  /** Forward (+1) / back (-1). */
  f: number;
  /** Right (+1) / left (-1). */
  r: number;
  /** Facing, radians; forward is -Z at yaw 0. */
  yaw: number;
  /** Jump was pressed since the last step (one step only). */
  jump: boolean;
  /** Crouch is held (slide when fast). */
  crouch: boolean;
}

/** A fresh, standing state at a position. */
export function createMoveState(x = 0, y = 0, z = 0): MoveState {
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    kx: 0,
    kz: 0,
    grounded: false,
    active: true,
    mode: MoveMode.AIR,
    modeTime: 0,
    airTime: 0,
    airJumps: 1,
    wallNx: 0,
    wallNz: 0,
    wallCooldown: 0,
    slideCooldown: 0,
  };
}

/** The fields a client reconciler mirrors from the server (all of MoveState). */
export const MOVE_STATE_FIELDS = [
  'x',
  'y',
  'z',
  'vx',
  'vy',
  'vz',
  'kx',
  'kz',
  'grounded',
  'active',
  'mode',
  'modeTime',
  'airTime',
  'airJumps',
  'wallNx',
  'wallNz',
  'wallCooldown',
  'slideCooldown',
] as const satisfies readonly (keyof MoveState)[];

/** Puts a player somewhere with no velocity (spawns, respawns, tests). */
export function resetMovement(s: MoveState, x: number, y: number, z: number): void {
  s.x = Math.fround(x);
  s.y = Math.fround(y);
  s.z = Math.fround(z);
  s.vx = 0;
  s.vy = 0;
  s.vz = 0;
  s.kx = 0;
  s.kz = 0;
  s.grounded = false;
  s.mode = MoveMode.AIR;
  s.modeTime = 0;
  s.airTime = 0;
  s.airJumps = 1;
  s.wallNx = 0;
  s.wallNz = 0;
  s.wallCooldown = 0;
  s.slideCooldown = 0;
}

const f32 = Math.fround;
const _delta = { x: 0, y: 0, z: 0 };
const _origin = { x: 0, y: 0, z: 0 };
const _dir = { x: 0, y: 0, z: 0 };

function setMode(s: MoveState, mode: number): void {
  if (s.mode === mode) return;
  s.mode = mode;
  s.modeTime = 0;
}

/** Quake-style acceleration: add speed toward `wish` without ever slowing other motion. */
function accelerate(s: MoveState, wx: number, wz: number, wishSpeed: number, accel: number, dt: number): void {
  if (wishSpeed <= 0) return;
  const current = s.vx * wx + s.vz * wz;
  const add = wishSpeed - current;
  if (add <= 0) return;
  const gain = Math.min(accel * wishSpeed * dt, add);
  s.vx += wx * gain;
  s.vz += wz * gain;
}

/** Slows horizontal velocity; `stop` keeps slow movement from creeping forever. */
function friction(s: MoveState, amount: number, stop: number, dt: number): void {
  const speed = Math.hypot(s.vx, s.vz);
  if (speed < 1e-4) {
    s.vx = 0;
    s.vz = 0;
    return;
  }
  const drop = Math.max(speed, stop) * amount * dt;
  const k = Math.max(0, speed - drop) / speed;
  s.vx *= k;
  s.vz *= k;
}

function clampSpeed(s: MoveState): void {
  const speed = Math.hypot(s.vx, s.vz);
  if (speed > MAX_SPEED) {
    s.vx *= MAX_SPEED / speed;
    s.vz *= MAX_SPEED / speed;
  }
}

/** A near-vertical wall beside the player along horizontal direction (dx, dz), or null. */
function wallToward(sim: SimWorld, s: MoveState, dx: number, dz: number) {
  _origin.x = s.x;
  _origin.y = s.y;
  _origin.z = s.z;
  _dir.x = dx;
  _dir.y = 0;
  _dir.z = dz;
  const hit = castSolidHit(sim, _origin, _dir, PLAYER_RADIUS + WALLRUN_REACH);
  if (!hit || hit.distance <= 0 || Math.abs(hit.ny) > 0.3) return null;
  const len = Math.hypot(hit.nx, hit.nz) || 1;
  return { nx: hit.nx / len, nz: hit.nz / len };
}

/**
 * True when there is a ledge to pull up onto just ahead: something blocks the chest but
 * nothing blocks a little above the head.
 */
function ledgeAhead(sim: SimWorld, s: MoveState, fx: number, fz: number): boolean {
  const reach = PLAYER_RADIUS + 0.45;
  _dir.x = fx;
  _dir.y = 0;
  _dir.z = fz;
  _origin.x = s.x;
  _origin.z = s.z;
  _origin.y = s.y;
  const chest = castSolidHit(sim, _origin, _dir, reach);
  if (!chest || Math.abs(chest.ny) > 0.3) return false;
  _origin.y = s.y + CAPSULE_HALF_HEIGHT + PLAYER_RADIUS + 0.5;
  return castSolidHit(sim, _origin, _dir, reach) === null;
}

/**
 * One fixed step of one player. Pure apart from `state`: the same state and command always
 * give the same result.
 */
export function stepMove(sim: SimWorld, s: MoveState, cmd: MoveCommand, dt: number): void {
  if (!s.active) return;

  // Timers
  s.modeTime += dt;
  s.airTime = s.grounded ? 0 : s.airTime + dt;
  s.wallCooldown = Math.max(0, s.wallCooldown - dt);
  s.slideCooldown = Math.max(0, s.slideCooldown - dt);

  // Wish direction from the input, in world space.
  const f = Math.max(-1, Math.min(1, Math.trunc(cmd.f)));
  const r = Math.max(-1, Math.min(1, Math.trunc(cmd.r)));
  const yaw = Number.isFinite(cmd.yaw) ? cmd.yaw : 0; // NaN must never reach Rapier
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const fx = -sin; // facing
  const fz = -cos;
  let wx = fx * f + cos * r;
  let wz = fz * f - sin * r;
  const wlen = Math.hypot(wx, wz);
  if (wlen > 0) {
    wx /= wlen;
    wz /= wlen;
  }
  const moving = wlen > 0;
  const speed = Math.hypot(s.vx, s.vz);
  /** One jump per press: a wall-jump must not also spend the double jump. */
  let jumped = false;

  if (s.grounded) {
    s.airJumps = 1;
    if (s.vy > 0) s.vy = Math.max(0, s.vy - GRAVITY * dt); // finishing a pull-up over a ledge
    // Slides start from a fast run (or a fast landing) while crouch is held.
    if (s.mode === MoveMode.SLIDE) {
      if (!cmd.crouch || speed < SLIDE_END_SPEED) setMode(s, MoveMode.GROUND);
    } else if (cmd.crouch && speed >= SLIDE_MIN_SPEED) {
      setMode(s, MoveMode.SLIDE);
      if (s.slideCooldown <= 0) {
        s.vx += (s.vx / speed) * SLIDE_BOOST;
        s.vz += (s.vz / speed) * SLIDE_BOOST;
        s.slideCooldown = SLIDE_BOOST_COOLDOWN_S;
      }
    } else {
      setMode(s, MoveMode.GROUND);
    }

    if (s.mode === MoveMode.SLIDE) {
      friction(s, SLIDE_FRICTION, 0, dt);
      accelerate(s, wx, wz, moving ? 1 : 0, AIR_ACCEL, dt); // a little steering
    } else {
      friction(s, GROUND_FRICTION, STOP_SPEED, dt);
      const wishSpeed = !moving ? 0 : cmd.crouch ? CROUCH_SPEED : f > 0 ? SPRINT_SPEED : RUN_SPEED;
      accelerate(s, wx, wz, wishSpeed, GROUND_ACCEL, dt);
    }

    if (cmd.jump) {
      // Jumping out of a slide keeps all its speed: that's the slide-hop.
      s.vy = JUMP_VELOCITY;
      s.grounded = false;
      setMode(s, MoveMode.AIR);
    }
  } else {
    if (s.mode === MoveMode.GROUND || s.mode === MoveMode.SLIDE) setMode(s, MoveMode.AIR);

    if (s.mode === MoveMode.WALLRUN) {
      const wall = wallToward(sim, s, -s.wallNx, -s.wallNz);
      const along = Math.hypot(s.vx, s.vz);
      const keep = wall !== null && f > 0 && s.modeTime < WALLRUN_MAX_S && along >= WALLRUN_MIN_SPEED * 0.6;
      if (cmd.jump && wall !== null) {
        jumped = true;
        // Wall-jump: off the wall and up, keeping the speed along it.
        s.vx += s.wallNx * WALL_JUMP_OUT;
        s.vz += s.wallNz * WALL_JUMP_OUT;
        s.vy = WALL_JUMP_UP;
        s.airJumps = 1;
        s.wallCooldown = WALL_REGRAB_S;
        setMode(s, MoveMode.AIR);
      } else if (!keep) {
        s.wallCooldown = WALL_REGRAB_S;
        setMode(s, MoveMode.AIR);
      } else {
        if (wall) {
          s.wallNx = wall.nx;
          s.wallNz = wall.nz;
        }
        // Run along the wall in the direction you face; gravity barely pulls.
        const into = s.vx * s.wallNx + s.vz * s.wallNz;
        s.vx -= s.wallNx * into;
        s.vz -= s.wallNz * into;
        let ax = fx - s.wallNx * (fx * s.wallNx + fz * s.wallNz);
        let az = fz - s.wallNz * (fx * s.wallNx + fz * s.wallNz);
        const alen = Math.hypot(ax, az);
        if (alen > 1e-3) {
          ax /= alen;
          az /= alen;
          const cur = s.vx * ax + s.vz * az;
          if (cur < WALLRUN_SPEED) {
            const gain = Math.min(WALLRUN_ACCEL * dt, WALLRUN_SPEED - cur);
            s.vx += ax * gain;
            s.vz += az * gain;
          }
        }
        s.vy -= GRAVITY * WALLRUN_GRAVITY * dt;
        s.airJumps = 1;
      }
    }

    if (s.mode === MoveMode.AIR) {
      // Start a wall-run: airborne, holding forward, fast enough, a wall at your side.
      if (s.wallCooldown <= 0 && f > 0 && speed >= WALLRUN_MIN_SPEED && s.vy < JUMP_VELOCITY) {
        const dx = s.vx / speed;
        const dz = s.vz / speed;
        const wall = wallToward(sim, s, -dz, dx) ?? wallToward(sim, s, dz, -dx);
        // Run along walls you meet at a glancing angle, not ones you hit head-on.
        if (wall && Math.abs(dx * wall.nx + dz * wall.nz) < 0.75) {
          setMode(s, MoveMode.WALLRUN);
          s.wallNx = wall.nx;
          s.wallNz = wall.nz;
          const into = s.vx * wall.nx + s.vz * wall.nz;
          s.vx -= wall.nx * into;
          s.vz -= wall.nz * into;
          s.vy = Math.min(Math.max(s.vy * 0.5, 1.5), 4);
          s.airJumps = 1;
        }
      }
    }

    if (s.mode === MoveMode.AIR) {
      if (cmd.jump && !jumped) {
        if (s.airTime <= COYOTE_S && s.vy <= 0) {
          s.vy = JUMP_VELOCITY; // just ran off a ledge
        } else if (s.airJumps > 0) {
          // Double jump: up, and turn the momentum toward where you're steering.
          s.airJumps -= 1;
          s.vy = Math.max(s.vy, DOUBLE_JUMP_VELOCITY);
          if (moving) {
            const keepSpeed = Math.max(Math.hypot(s.vx, s.vz), RUN_SPEED);
            s.vx = wx * keepSpeed;
            s.vz = wz * keepSpeed;
          }
        }
      }
      if (f > 0 && s.vy < 2 && ledgeAhead(sim, s, fx, fz)) s.vy = MANTLE_VELOCITY;
      accelerate(s, wx, wz, moving ? SPRINT_SPEED : 0, AIR_ACCEL, dt);
      s.vy -= GRAVITY * dt;
    }
  }

  clampSpeed(s);

  // Move: own velocity plus knockback, slid along whatever is hit.
  _delta.x = (s.vx + s.kx) * dt;
  _delta.y = s.vy * dt;
  _delta.z = (s.vz + s.kz) * dt;
  const decay = Math.exp(-KNOCKBACK_DECAY * dt);
  s.kx *= decay;
  s.kz *= decay;

  sim.mover.setTranslation({ x: s.x, y: s.y, z: s.z });
  sim.controller.computeColliderMovement(sim.mover, _delta, undefined, MOVE_FILTER);
  const move = sim.controller.computedMovement();
  const wasGrounded = s.grounded;
  s.grounded = sim.controller.computedGrounded();

  // Walls and ceilings eat the velocity that went into them.
  const want = Math.hypot(_delta.x, _delta.z);
  const got = Math.hypot(move.x, move.z);
  if (want > 1e-6 && got < want * 0.98 && s.mode !== MoveMode.WALLRUN) {
    // Keep only the part of the velocity that actually moved (the slide along the wall),
    // never more speed than before.
    const before = Math.hypot(s.vx, s.vz);
    let vx = move.x / dt;
    let vz = move.z / dt;
    const after = Math.hypot(vx, vz);
    if (after > before && after > 0) {
      vx *= before / after;
      vz *= before / after;
    }
    s.vx = vx;
    s.vz = vz;
    s.kx = 0;
    s.kz = 0;
  }
  if (_delta.y > 0 && move.y < _delta.y * 0.5) s.vy = 0; // bumped a ceiling
  if (s.grounded && s.vy < 0) s.vy = 0;
  if (s.grounded && !wasGrounded) {
    s.airJumps = 1;
    if (s.mode === MoveMode.WALLRUN || s.mode === MoveMode.AIR) setMode(s, MoveMode.GROUND);
  }

  s.x = f32(s.x + move.x);
  s.y = f32(s.y + move.y);
  s.z = f32(s.z + move.z);
  s.vx = f32(s.vx);
  s.vy = f32(s.vy);
  s.vz = f32(s.vz);
  s.kx = f32(s.kx);
  s.kz = f32(s.kz);
  s.modeTime = f32(s.modeTime);
  s.airTime = f32(s.airTime);
  s.wallNx = f32(s.wallNx);
  s.wallNz = f32(s.wallNz);
  s.wallCooldown = f32(s.wallCooldown);
  s.slideCooldown = f32(s.slideCooldown);
}

/** Horizontal speed, m/s (for HUD, camera FOV and animation). */
export const horizontalSpeed = (s: Pick<MoveState, 'vx' | 'vz'>): number => Math.hypot(s.vx, s.vz);
