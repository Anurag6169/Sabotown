import { MoveMode } from '@sabotown/shared';

// Locomotion for the procedural avatars (docs/features/characters/design.md rule 6): the body,
// legs and head react to how the player moves. pose.ts reads the result and adds arms and items.
//
// - Gait: a phase advanced by distance travelled (stride grows with speed, so feet don't skate),
//   blended from idle → walk → run. Legs swing and lift (the leg slides up into the body: no
//   knees), the body bobs twice a stride, sways over the standing leg and the chest counter-twists.
// - Legs turn toward the direction of travel, so strafing steps sideways and backpedalling steps
//   back instead of the whole avatar moonwalking.
// - The body leans with acceleration and banks into turns on springs, so starts, stops and turns
//   overshoot and settle.
// - Air: a stretch at takeoff, knees up while rising, legs reaching down and arms up while
//   falling, a bicycle kick on the double jump, and a squash on landing scaled by the fall.
// - Slide: dropped and leaning back, the lead leg out front, the other folded, the free hand
//   dragging the ground, the head held level; dust from the heels.

interface Spring {
  x: number;
  v: number;
  w: number;
  z: number;
}
const spring = (w: number, z: number): Spring => ({ x: 0, v: 0, w, z });
/** Semi-implicit damped spring toward `to`. */
function stepSpring(s: Spring, to: number, dt: number): void {
  const h = Math.min(dt, 1 / 30);
  let left = dt;
  while (left > 1e-6) {
    const k = Math.min(h, left);
    s.v += (-s.w * s.w * (s.x - to) - 2 * s.z * s.w * s.v) * k;
    s.x += s.v * k;
    left -= k;
  }
}

const approach = (current: number, target: number, rate: number, dt: number) => target + (current - target) * Math.exp(-rate * dt);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Stride: metres per full cycle (two steps), growing with speed. */
const CYCLE_BASE = 1.4;
const CYCLE_PER_MS = 0.2;
/** Leg swing (rad) walking and at a full run. */
const SWING_WALK = 0.45;
const SWING_RUN = 1.0;
/** How far a swinging leg lifts into the body (m) walking and running. */
const LIFT_WALK = 0.05;
const LIFT_RUN = 0.13;
/** Body bob (m) walking and running: low on each footfall, high passing. */
const BOB_WALK = 0.02;
const BOB_RUN = 0.05;
/** Lean forward at a full run, and per m/s² of acceleration (rad). */
const LEAN_RUN = 0.14;
const LEAN_ACCEL = 0.018;
/** Bank into turns: rad per (rad/s × m/s). */
const BANK = 0.012;
/** Legs turn toward travel up to this much (rad). Beyond ~110° off facing they step backwards. */
const LEG_TURN_MAX = 1.25;
const BACKWARD_FROM = 1.9;
/** Slide: lean back (rad), drop (m). */
const SLIDE_LEAN = 0.5;
const SLIDE_DROP = 0.3;
/** Landing squash per m/s of fall speed, and its cap. */
const LAND_SQUASH = 0.018;
const LAND_SQUASH_MAX = 0.3;

export interface LocoInput {
  t: number;
  dt: number;
  speed: number;
  forward: number;
  right: number;
  vy: number;
  yaw: number;
  mode: number;
  grounded: boolean;
  wallSide: number;
}

export interface Leg {
  /** Swing, rad (+ forward). */
  swing: number;
  /** Out to the side, rad (+ away from the body). */
  spread: number;
  /** Turned toward travel, rad (about Y). */
  yaw: number;
  /** Pulled up into the body, m. */
  lift: number;
}

export interface LocoState {
  phase: number;
  move: number;
  run: number;
  dir: number;
  legYaw: number;
  air: number;
  slide: number;
  prevYaw: number;
  prevForward: number;
  turn: number;
  accel: number;
  lastVy: number;
  wasGrounded: boolean;
  wasSlide: boolean;
  kickAt: number;
  kickPhase: number;
  landAt: number;
  impact: number;
  started: boolean;
  lean: Spring;
  roll: Spring;
  squash: Spring;
  drop: Spring;
  // ---- outputs (read by pose.ts)
  bodyY: number;
  bodyLean: number;
  bodyRoll: number;
  bodyTwist: number;
  scaleY: number;
  legL: Leg;
  legR: Leg;
  /** Arm swing with the stride (+: left arm forward), and how far arms lift (air, flail). */
  armSwing: number;
  armPump: number;
  armUp: number;
  headPitch: number;
  headYaw: number;
  /** A burst of dust this frame: 0 none, else how big (hard landing, slide start, sprint step). */
  dust: number;
  /** Dust trail behind a slide, puffs per second. */
  trail: number;
  footstep: boolean;
}

const leg = (): Leg => ({ swing: 0, spread: 0, yaw: 0, lift: 0 });

export function createLocoState(): LocoState {
  return {
    phase: 0,
    move: 0,
    run: 0,
    dir: 1,
    legYaw: 0,
    air: 0,
    slide: 0,
    prevYaw: 0,
    prevForward: 0,
    turn: 0,
    accel: 0,
    lastVy: 0,
    wasGrounded: true,
    wasSlide: false,
    kickAt: -10,
    kickPhase: 0,
    landAt: -10,
    impact: 0,
    started: false,
    lean: spring(11, 0.55),
    roll: spring(10, 0.5),
    squash: spring(17, 0.32),
    drop: spring(16, 0.6),
    bodyY: 0,
    bodyLean: 0,
    bodyRoll: 0,
    bodyTwist: 0,
    scaleY: 1,
    legL: leg(),
    legR: leg(),
    armSwing: 0,
    armPump: 0,
    armUp: 0,
    headPitch: 0,
    headYaw: 0,
    dust: 0,
    trail: 0,
    footstep: false,
  };
}

export function stepLocomotion(lo: LocoState, inp: LocoInput): void {
  const dt = inp.dt;
  const t = inp.t;
  if (!lo.started) {
    lo.started = true;
    lo.prevYaw = inp.yaw;
    lo.prevForward = inp.forward;
    lo.wasGrounded = inp.grounded;
  }
  const sliding = inp.mode === MoveMode.SLIDE;
  const wall = inp.mode === MoveMode.WALLRUN;
  const inAir = !sliding && !wall && (inp.mode === MoveMode.AIR || !inp.grounded);
  const onFeet = !inAir && !sliding;
  lo.dust = 0;
  lo.trail = 0;
  lo.footstep = false;

  // ---- events: takeoff, landing, double jump, slide start
  if (inAir && lo.wasGrounded && inp.vy > 2.5) {
    lo.squash.x = 0.16; // stretch on takeoff
    lo.squash.v = 0;
  }
  if (!inAir && !lo.wasGrounded) {
    const fall = Math.max(0, -lo.lastVy);
    lo.impact = fall;
    lo.landAt = t;
    lo.squash.x = -Math.min(LAND_SQUASH_MAX, 0.04 + fall * LAND_SQUASH);
    lo.squash.v = 0;
    lo.drop.v += Math.min(4, fall * 0.25);
    if (fall > 4) lo.dust = Math.min(1, fall / 14);
  }
  if (inAir && !lo.wasGrounded && inp.vy - lo.lastVy > 3 && inp.vy > 2) {
    lo.kickAt = t; // double jump
    lo.squash.x = 0.12;
  }
  if (sliding && !lo.wasSlide) {
    lo.drop.v += 3; // dip into the slide
    lo.dust = 0.8;
  }
  lo.wasGrounded = !inAir;
  lo.wasSlide = sliding;
  lo.lastVy = inp.vy;

  // ---- what we're doing, blended
  const gaitSpeed = onFeet || wall ? inp.speed : 0;
  lo.move = approach(lo.move, smooth(0.3, 2.2, gaitSpeed), 8, dt);
  lo.run = approach(lo.run, smooth(2.5, 8, gaitSpeed), 5, dt);
  lo.air = approach(lo.air, inAir ? 1 : 0, inAir ? 14 : 20, dt);
  lo.slide = approach(lo.slide, sliding ? 1 : 0, sliding ? 14 : 8, dt);

  // Turning and acceleration, filtered.
  const yawRate = dt > 0 ? wrapAngle(inp.yaw - lo.prevYaw) / dt : 0;
  lo.prevYaw = inp.yaw;
  lo.turn = approach(lo.turn, clamp(yawRate, -8, 8), 10, dt);
  const acc = dt > 0 ? (inp.forward - lo.prevForward) / dt : 0;
  lo.prevForward = inp.forward;
  lo.accel = approach(lo.accel, clamp(acc, -40, 40), 8, dt);

  // Direction of travel relative to facing: legs turn to it, or step backwards.
  let legYawT = 0;
  let dirT = 1;
  if (inp.speed > 0.6 && (onFeet || sliding)) {
    const ang = Math.atan2(inp.right, inp.forward); // 0 ahead, + to the right
    if (Math.abs(ang) > BACKWARD_FROM) {
      dirT = -1;
      legYawT = -clamp(wrapAngle(ang - Math.PI), -LEG_TURN_MAX, LEG_TURN_MAX);
    } else {
      legYawT = -clamp(ang, -LEG_TURN_MAX, LEG_TURN_MAX);
    }
    if (sliding) legYawT *= 0.5;
  }
  lo.legYaw = approach(lo.legYaw, legYawT, 9, dt);
  lo.dir = approach(lo.dir, dirT, 10, dt);

  // ---- gait
  const cycle = CYCLE_BASE + CYCLE_PER_MS * Math.min(gaitSpeed, 12);
  const prevStep = Math.floor(lo.phase / Math.PI);
  lo.phase += Math.sign(lo.dir || 1) * ((2 * Math.PI * gaitSpeed) / cycle) * dt;
  if (Math.floor(lo.phase / Math.PI) !== prevStep && lo.move > 0.5 && onFeet) {
    lo.footstep = true;
    if (inp.speed > 8.5) lo.dust = Math.max(lo.dust, 0.1); // a scuff on sprint steps
  }
  if (lo.move < 0.05) {
    // Settle toward a standing phase so the next start begins from feet together.
    lo.phase = approach(lo.phase, Math.round(lo.phase / Math.PI) * Math.PI, 6, dt);
  }
  const sn = Math.sin(lo.phase);
  const cs = Math.cos(lo.phase) * Math.sign(lo.dir || 1);
  const amp = lo.move * (SWING_WALK + (SWING_RUN - SWING_WALK) * lo.run) * (1 - lo.air) * (1 - lo.slide);
  const lift = lo.move * (LIFT_WALK + (LIFT_RUN - LIFT_WALK) * lo.run) * (1 - lo.air) * (1 - lo.slide);
  const bob = lo.move * (BOB_WALK + (BOB_RUN - BOB_WALK) * lo.run) * (1 - lo.air) * (1 - lo.slide);
  // Swinging leg (moving forward) lifts; a little extra knee-up at a run.
  const L = lo.legL;
  const R = lo.legR;
  L.swing = amp * sn + lo.run * 0.18 * Math.max(0, cs) * lo.move;
  R.swing = -amp * sn + lo.run * 0.18 * Math.max(0, -cs) * lo.move;
  L.lift = lift * Math.max(0, cs) ** 1.5;
  R.lift = lift * Math.max(0, -cs) ** 1.5;
  L.spread = R.spread = 0;
  L.yaw = R.yaw = lo.legYaw;

  // ---- air: knees up rising, legs reaching down falling, bicycle on the double jump
  const rise = clamp(inp.vy / 7, -1, 1);
  const kick = t - lo.kickAt < 0.42 ? 1 - (t - lo.kickAt) / 0.42 : 0;
  if (lo.air > 0.01) {
    const a = lo.air;
    const up = Math.max(0, rise);
    const down = Math.max(0, -rise);
    let aL = 0.75 * up + 0.35 * down - 0.1;
    let aR = -0.25 * up + 0.1 * down;
    let lL = 0.12 * up;
    let lR = 0.02;
    if (kick > 0) {
      lo.kickPhase += dt * 26;
      aL = 0.5 + 0.8 * Math.sin(lo.kickPhase);
      aR = 0.5 - 0.8 * Math.sin(lo.kickPhase);
      lL = 0.08 * Math.max(0, Math.cos(lo.kickPhase));
      lR = 0.08 * Math.max(0, -Math.cos(lo.kickPhase));
    }
    L.swing += aL * a;
    R.swing += aR * a;
    L.lift += lL * a;
    R.lift += lR * a;
    L.spread += 0.12 * down * a;
    R.spread += 0.12 * down * a;
  }

  // ---- slide: lead leg out front, the other folded under
  if (lo.slide > 0.01) {
    const s = lo.slide;
    L.swing += 1.0 * s;
    R.swing += 0.2 * s;
    R.lift += 0.1 * s;
    L.spread += 0.05 * s;
    R.spread += 0.15 * s;
    if (sliding && inp.speed > 3) lo.trail = 14 * smooth(3, 12, inp.speed);
  }

  // ---- body
  const leanT =
    -(LEAN_RUN * lo.run * lo.move * Math.sign(lo.dir || 1)) -
    clamp(lo.accel * LEAN_ACCEL, -0.18, 0.2) * (onFeet ? 1 : 0.3) +
    lo.air * (0.12 * Math.max(0, -rise) - 0.1 * Math.max(0, rise)) +
    SLIDE_LEAN * lo.slide;
  stepSpring(lo.lean, leanT, dt);
  const strafe = inp.speed > 0.5 ? clamp(inp.right / 10, -1, 1) : 0;
  const rollT = clamp(lo.turn * inp.speed * BANK, -0.3, 0.3) * (onFeet || sliding ? 1 : 0.4) - strafe * 0.08 * lo.move;
  stepSpring(lo.roll, rollT, dt);
  stepSpring(lo.squash, 0, dt);
  stepSpring(lo.drop, SLIDE_DROP * lo.slide, dt);

  const idle = (1 - lo.move) * (1 - lo.air) * (1 - lo.slide);
  const breathe = Math.sin(t * 2.3);
  lo.bodyY = bob * Math.cos(2 * lo.phase) - lo.drop.x + idle * 0.006 * breathe;
  lo.bodyLean = lo.lean.x + idle * 0.015 * Math.sin(t * 0.8);
  lo.bodyRoll = lo.roll.x + lo.move * (0.05 - 0.025 * lo.run) * sn * (1 - lo.slide) + idle * 0.02 * Math.sin(t * 0.55);
  lo.bodyTwist = lo.move * (0.05 + 0.07 * lo.run) * sn * (1 - lo.air) * (1 - lo.slide);
  lo.scaleY = 1 + lo.squash.x + idle * 0.012 * breathe;

  // ---- arms (free ones) and head
  lo.armSwing = amp * sn * 0.95;
  lo.armPump = lo.run * lo.move * 0.45 * (1 - lo.slide);
  lo.armUp = lo.air * (0.35 + 0.9 * Math.max(0, -rise) + 0.6 * kick);
  // The head holds the view steady: against the lean, the twist and half the bob.
  lo.headPitch = -lo.bodyLean * 0.75 - bob * Math.cos(2 * lo.phase) * 1.5;
  lo.headYaw = -lo.bodyTwist * 0.85 + clamp(lo.turn * 0.04, -0.25, 0.25);
}
