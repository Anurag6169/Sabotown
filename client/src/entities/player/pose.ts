import * as THREE from 'three';
import { MoveMode, weaponOf } from '@sabotown/shared';
import type { Rig } from './parts';
import { animateExtras } from './extras';
import { holdOf, type ArmPose, type HoldSpec, type V3 } from './holds';

// Procedural posing for every avatar (docs/features/characters/design.md rule 6), shared by the
// in-game avatars (Avatars.tsx) and the dev pose lab (debug/Lab.tsx): both feed `poseAvatar` a
// plain PoseInput every frame.
//
// How the hand finds the weapon: once per model (and whenever the look changes) `calibrate`
// measures the rig as built: each arm's shoulder and hand (rig.handR, or the bottom of the arm's
// bounding box), its length and thickness, the nose (the front of the head) and simple shapes
// (ellipsoids and boxes) for the body and head. Every frame the right arm is pointed by an
// elevation and splay (holds.ts), stretched cartoon-style if short, and splayed further out until
// the arm and the item clear those shapes. The item is then put exactly at the hand, pointing
// where the player aims. Nothing here knows any one character's geometry.
//
// Fire, reload and aim motions are damped springs: each throw or shot kicks them (release first:
// the shot has already left), they overshoot into a follow-through and settle, and rapid fire
// just adds kicks.

// ------------------------------------------------------------------ input and state

export interface PoseInput {
  /** Clock, s (now() in game, the lab's own clock in the lab). */
  t: number;
  dt: number;
  speed: number;
  /** Speed along facing, m/s: negative when backpedalling. */
  forward: number;
  mode: number;
  grounded: boolean;
  /** Which side a wall-run wall is on (-1 left … 1 right), 0 off walls. */
  wallSide: number;
  /** Aim pitch, rad (+ up). */
  pitch: number;
  weapon: string;
  reloading: boolean;
  /** lastFired(id).count and .at: a new count starts a throw or shot. */
  fireCount: number;
  fireAt: number;
  /** Scoped in (local player only). */
  aiming: boolean;
  hits: number;
  zapped: boolean;
  hat: string;
}

export const createPoseInput = (): PoseInput => ({
  t: 0,
  dt: 0,
  speed: 0,
  forward: 0,
  mode: MoveMode.GROUND,
  grounded: true,
  wallSide: 0,
  pitch: 0,
  weapon: 'blaster',
  reloading: false,
  fireCount: 0,
  fireAt: -10,
  aiming: false,
  hits: 0,
  zapped: false,
  hat: 'none',
});

/** The scene objects posed: the rig inside `body`, the held item and its flash outside it. */
export interface PoseParts {
  rig: Rig;
  /** The avatar's root: capsule centre, turned to the yaw. */
  root: THREE.Group;
  /** The posed body (leans, squashes, twists): the character model's parent. */
  body: THREE.Group;
  /** The item in the right hand: a child of root, its origin the grip. */
  holder: THREE.Group | null;
  /** Inside holder: refills pop and the bajra heap sits on the palm. */
  inner: THREE.Group | null;
  /** The Clucker's chicken, squeezed when it lays. */
  squash: THREE.Group | null;
  /** A glow at the tip: muzzle flash, phone flash, zap glow. */
  flash: THREE.Mesh | null;
}

interface Spring {
  x: number;
  v: number;
  /** Rest target. */
  to: number;
  /** Angular frequency (rad/s) and damping ratio. */
  w: number;
  z: number;
}
const spring = (w = 22, z = 0.55): Spring => ({ x: 0, v: 0, to: 0, w, z });

function stepSpring(s: Spring, dt: number): void {
  // Exact solution of a damped spring over dt (stable for any step).
  const y0 = s.x - s.to;
  const a = s.z * s.w;
  const b = s.w * Math.sqrt(Math.max(1e-4, 1 - s.z * s.z));
  const B = (s.v + a * y0) / b;
  const e = Math.exp(-a * dt);
  const c = Math.cos(b * dt);
  const sn = Math.sin(b * dt);
  s.x = s.to + e * (y0 * c + B * sn);
  s.v = e * ((-a * y0 + b * B) * c + (-a * B - b * y0) * sn);
}

const CHANNELS = [
  'elev',
  'splay',
  'reach',
  'iPitch',
  'iRoll',
  'iYaw',
  'twist',
  'lean',
  'stretch',
  'hPitch',
  'hYaw',
  'iSquash',
  'lElev',
  'lRoll',
] as const;
type Channel = (typeof CHANNELS)[number];

export interface PoseState {
  stride: number;
  lean: number;
  roll: number;
  drop: number;
  tuck: number;
  squash: number;
  wasGrounded: boolean;
  hits: number;
  flashUntil: number;
  hitAt: number;
  /** What the body's emissive shows: 0 its own, 1 white (hit), 2 zap violet. */
  glow: number;
  /** Fire count seen so far (-1: none yet, don't play a throw on mount). */
  fireSeen: number;
  /** When the latest throw or shot started, and whether one happened since mount. */
  firedAt: number;
  fired: boolean;
  /** Weapon of the latest throw. */
  firedWeapon: string;
  wasReloading: boolean;
  reloadStart: number;
  reloadEnd: number;
  /** 0 → 1 while scoping in. */
  aimBlend: number;
  ch: Record<Channel, Spring>;
  calib: Calib | null;
  /** Tip of the held weapon this frame: root space and world space. */
  tipLocal: THREE.Vector3;
  tipWorld: THREE.Vector3;
}

export function createPoseState(): PoseState {
  const ch = Object.fromEntries(CHANNELS.map((c) => [c, spring()])) as Record<Channel, Spring>;
  ch.reach.x = ch.reach.to = 1;
  ch.elev.w = 20;
  ch.splay.w = 20;
  ch.iPitch.w = 26;
  ch.iSquash.w = 30;
  ch.iSquash.z = 0.35;
  ch.twist.w = 16;
  ch.twist.z = 0.6;
  ch.lean.w = 18;
  ch.stretch.w = 24;
  ch.stretch.z = 0.4;
  ch.hPitch.w = 20;
  ch.lElev.w = 18;
  return {
    stride: 0,
    lean: 0,
    roll: 0,
    drop: 0,
    tuck: 0,
    squash: 1,
    wasGrounded: true,
    hits: -1,
    flashUntil: 0,
    hitAt: -10,
    glow: 0,
    fireSeen: -1,
    firedAt: -10,
    fired: false,
    firedWeapon: '',
    wasReloading: false,
    reloadStart: -10,
    reloadEnd: -10,
    aimBlend: 0,
    ch,
    calib: null,
    tipLocal: new THREE.Vector3(),
    tipWorld: new THREE.Vector3(),
  };
}

// ------------------------------------------------------------------ calibration

/** A body shape the arms keep clear of: an ellipsoid (unit sphere in local space) or a box. */
interface Proxy {
  ellipsoid: boolean;
  /** From pose (or head) space into the shape's local space. */
  inv: THREE.Matrix4;
  /** Local direction of pose +X (unit in pose space, so lengths come out in pose metres). */
  dx: THREE.Vector3;
  /** Radius (ellipsoid) or half-size box (min/max). */
  r: number;
  min: THREE.Vector3;
  max: THREE.Vector3;
  /** Local units per pose metre (to inflate by the arm's thickness). */
  perM: number;
}

interface ArmCal {
  obj: THREE.Object3D;
  /** Arm's parent → pose space, and its rotation. */
  parentRel: THREE.Matrix4;
  parentQ: THREE.Quaternion;
  restQ: THREE.Quaternion;
  restScale: THREE.Vector3;
  /** Shoulder in pose space. */
  shoulder: THREE.Vector3;
  /** Hand centre in the arm's local space. */
  hand: THREE.Vector3;
  len: number;
  /** Arm thickness (radius), m. */
  w: number;
  /** Turns the rest arm (restQ applied) to hang straight down. */
  base: THREE.Quaternion;
  /** The share of the arm (from the shoulder) that sits inside the body at rest: not a clash. */
  embed: number;
  /** How far each arm sample (ARM_SAMPLES) sits inside the body at rest, m: only more is a clash. */
  restPush: number[];
  /** The hand group (rig.handR), counter-scaled when the arm stretches. */
  handObj: THREE.Object3D | null;
}

interface Calib {
  key: string;
  armR: ArmCal | null;
  armL: ArmCal | null;
  /** armL holds rig.held (Hoss's phone, Purrcival's sword): posed, not a free arm. */
  posedL: boolean;
  torso: Proxy[];
  head: Proxy[];
  headObj: THREE.Object3D | null;
  headParentRel: THREE.Matrix4;
  /** Front of the head (the nose), head space. */
  nose: THREE.Vector3;
  heldObj: THREE.Object3D | null;
  heldCentre: THREE.Vector3;
  heldScale: THREE.Vector3;
  popObj: THREE.Object3D | null;
  popScale: THREE.Vector3;
  handRadius: number;
}

/** Rest transforms of joints, captured the first time they're seen (before any posing). */
const rests = new WeakMap<THREE.Object3D, { q: THREE.Quaternion; s: THREE.Vector3; r: THREE.Euler }>();
function restOf(o: THREE.Object3D) {
  let r = rests.get(o);
  if (!r) {
    r = { q: o.quaternion.clone(), s: o.scale.clone(), r: o.rotation.clone() };
    rests.set(o, r);
  }
  return r;
}

/** Matrix taking `node`'s local space into `ancestor`'s (ancestor excluded). */
function rel(node: THREE.Object3D, ancestor: THREE.Object3D, out: THREE.Matrix4): THREE.Matrix4 {
  out.identity();
  let o: THREE.Object3D | null = node;
  while (o && o !== ancestor) {
    o.updateMatrix();
    out.premultiply(o.matrix);
    o = o.parent;
  }
  return out;
}

const isUnder = (o: THREE.Object3D, a: THREE.Object3D | null, stop: THREE.Object3D): boolean => {
  if (!a) return false;
  for (let p: THREE.Object3D | null = o; p && p !== stop; p = p.parent) if (p === a) return true;
  return false;
};

const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _box = new THREE.Box3();
const _q = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0);
/** Where along the arm (share of its length from the shoulder) clearance is checked. */
const ARM_SAMPLES = [0.5, 0.75, 1];
/** Which side of the body an arm is on (+1 right, -1 left). */
const side = (arm: THREE.Object3D, parentRel: THREE.Matrix4) => (_v.copy(arm.position).applyMatrix4(parentRel).x >= 0 ? 1 : -1);

function makeProxy(mesh: THREE.Mesh, toSpace: THREE.Matrix4): Proxy | null {
  const g = mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  if (!g.boundingSphere) g.computeBoundingSphere();
  const scale = _v.setFromMatrixScale(toSpace);
  const maxS = Math.max(scale.x, scale.y, scale.z);
  const minS = Math.min(scale.x, scale.y, scale.z);
  if (!g.boundingSphere || g.boundingSphere.radius * maxS < 0.035 || minS < 1e-4) return null;
  const inv = toSpace.clone().invert();
  const o = _v2.set(0, 0, 0).applyMatrix4(inv);
  const dx = new THREE.Vector3(1, 0, 0).applyMatrix4(inv).sub(o);
  const p = (g as THREE.SphereGeometry).parameters as { radius?: number; phiLength?: number; thetaLength?: number } | undefined;
  const fullSphere = g.type === 'SphereGeometry' && p && (p.phiLength ?? 7) >= Math.PI * 1.99 && (p.thetaLength ?? 4) >= Math.PI * 0.99;
  const avgS = (scale.x + scale.y + scale.z) / 3;
  if (fullSphere) {
    return { ellipsoid: true, inv, dx, r: p.radius ?? 1, min: new THREE.Vector3(), max: new THREE.Vector3(), perM: 1 / avgS };
  }
  const bb = g.boundingBox!;
  if (g.type === 'BoxGeometry' || g.type === 'PlaneGeometry' || g.type === 'CircleGeometry') {
    return { ellipsoid: false, inv, dx, r: 0, min: bb.min.clone(), max: bb.max.clone(), perM: 1 / avgS };
  }
  // Anything rounded (lathed and sculpted bodies, cylinders, partial spheres): the ellipsoid that
  // fills its bounding box hugs it far better than the box does.
  const c = bb.getCenter(new THREE.Vector3());
  const h = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  h.set(Math.max(h.x, 1e-3), Math.max(h.y, 1e-3), Math.max(h.z, 1e-3));
  const fit = new THREE.Matrix4().makeScale(1 / h.x, 1 / h.y, 1 / h.z).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)).multiply(inv);
  const o2 = _v2.set(0, 0, 0).applyMatrix4(fit);
  const dx2 = new THREE.Vector3(1, 0, 0).applyMatrix4(fit).sub(o2);
  return { ellipsoid: true, inv: fit, dx: dx2, r: 1, min: new THREE.Vector3(), max: new THREE.Vector3(), perM: 1 / (avgS * (h.x + h.y + h.z) / 3) };
}

function calibrateArm(arm: THREE.Object3D | null, hand: THREE.Object3D | null, body: THREE.Group, torso: Proxy[]): ArmCal | null {
  if (!arm || !arm.parent) return null;
  const rest = restOf(arm);
  arm.quaternion.copy(rest.q);
  arm.scale.copy(rest.s);
  arm.updateMatrix();
  const parentRel = rel(arm.parent, body, new THREE.Matrix4());
  const parentQ = new THREE.Quaternion();
  parentRel.decompose(_v, parentQ, _v2);
  const shoulder = arm.position.clone().applyMatrix4(parentRel);
  // The arm's meshes in its own space.
  const armBox = new THREE.Box3();
  arm.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    _box.copy(mesh.geometry.boundingBox!).applyMatrix4(rel(mesh, arm, _m));
    armBox.union(_box);
  });
  if (armBox.isEmpty()) armBox.set(new THREE.Vector3(-0.05, -0.4, -0.05), new THREE.Vector3(0.05, 0, 0.05));
  const size = armBox.getSize(new THREE.Vector3());
  const w = THREE.MathUtils.clamp(0.4 * Math.min(size.x, size.z), 0.03, 0.11);
  let handPoint: THREE.Vector3;
  let handObj: THREE.Object3D | null = null;
  if (hand && isUnder(hand, arm, body)) {
    if (hand !== arm) handObj = hand;
    handPoint = new THREE.Vector3().applyMatrix4(rel(hand, arm, _m));
    if (hand === arm) handPoint.set(0, 0, 0);
  } else {
    // No hand marked: the bottom of the arm, one hand-radius up.
    const hr = THREE.MathUtils.clamp(0.5 * Math.min(size.x, size.z), 0.03, 0.12);
    handPoint = new THREE.Vector3((armBox.min.x + armBox.max.x) / 2, armBox.min.y + hr, (armBox.min.z + armBox.max.z) / 2);
  }
  const len = Math.max(0.08, handPoint.length());
  const restDir = _v.copy(handPoint).applyQuaternion(rest.q).normalize();
  const base = new THREE.Quaternion().setFromUnitVectors(restDir, DOWN).multiply(rest.q);
  // How much of the hanging arm is buried in the body by design (round characters).
  let embed = 0;
  for (let k = 1; k <= 10; k++) {
    const t = k / 10;
    _v2.copy(handPoint).multiplyScalar(t).applyQuaternion(rest.q).add(arm.position).applyMatrix4(parentRel);
    if (pushOut(torso, _v2, 0, 1) > 0) embed = t;
  }
  // Round toys' arms grow out of their bodies: what's buried at rest is fine, only more isn't.
  const restPush = ARM_SAMPLES.map((t) => {
    _v2.copy(handPoint).multiplyScalar(t).applyQuaternion(rest.q).add(arm.position).applyMatrix4(parentRel);
    return pushOut(torso, _v2, w, side(arm, parentRel));
  });
  return {
    restPush,
    obj: arm,
    parentRel,
    parentQ,
    restQ: rest.q,
    restScale: rest.s,
    shoulder,
    hand: handPoint,
    len,
    w,
    base,
    embed,
    handObj,
  };
}

function calibrate(parts: PoseParts, key: string): Calib {
  const { rig, body } = parts;
  // Measure the model at rest: joints back to how the model built them.
  const resetJoint = (o: THREE.Object3D | null) => {
    if (!o) return;
    const r = restOf(o);
    o.quaternion.copy(r.q);
    o.scale.copy(r.s);
  };
  for (const j of [rig.armR, rig.armL, rig.head, rig.legL, rig.legR, rig.held, rig.pop, rig.handR]) resetJoint(j.current);
  const head = rig.head.current;
  const skip = [rig.armR.current, rig.armL.current, rig.legL.current, rig.legR.current, rig.tail.current, rig.held.current, rig.pop.current, rig.handR.current];
  const torso: Proxy[] = [];
  const headProxies: Proxy[] = [];
  let noseZ = Infinity;
  const nose = new THREE.Vector3(0, 0, -0.2);
  body.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (skip.some((s) => isUnder(mesh, s, body))) return;
    if (head && isUnder(mesh, head, body)) {
      const m = rel(mesh, head, new THREE.Matrix4());
      const p = makeProxy(mesh, m);
      if (p) headProxies.push(p);
      // The frontmost point of the head is the nose (Noodle's sneeze leaves from it).
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      _box.copy(mesh.geometry.boundingBox!).applyMatrix4(m);
      if (_box.min.z < noseZ && mesh.geometry.boundingSphere && mesh.geometry.boundingSphere.radius > 0.012) {
        noseZ = _box.min.z;
        nose.set((_box.min.x + _box.max.x) / 2, (_box.min.y + _box.max.y) / 2, _box.min.z);
      }
      return;
    }
    const p = makeProxy(mesh, rel(mesh, body, _m2));
    if (p) torso.push(p);
  });
  const armR = calibrateArm(rig.armR.current, rig.handR.current, body, torso);
  const armL = calibrateArm(rig.armL.current, null, body, torso);
  const held = rig.held.current;
  const heldCentre = new THREE.Vector3();
  if (held) {
    const b = new THREE.Box3();
    held.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      b.union(_box.copy(mesh.geometry.boundingBox!).applyMatrix4(rel(mesh, held, _m)));
    });
    if (!b.isEmpty()) b.getCenter(heldCentre);
  }
  let handRadius = armR ? armR.w * 1.3 : 0.07;
  const hr = rig.handR.current;
  if (hr && armR) {
    // The ball nearest the hand point is the hand.
    hr.parent?.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.geometry?.type !== 'SphereGeometry') return;
      const c = _v.set(0, 0, 0).applyMatrix4(rel(mesh, armR.obj, _m));
      if (c.distanceTo(armR.hand) < 0.03) {
        const r = ((mesh.geometry as THREE.SphereGeometry).parameters.radius ?? 0.07) * _v2.setFromMatrixScale(_m).x;
        handRadius = Math.max(0.03, Math.min(0.14, r));
      }
    });
  }
  const posedL = !!(armL && held && isUnder(held, armL.obj, body));
  return {
    key,
    armR,
    armL,
    posedL,
    torso,
    head: headProxies,
    headObj: head,
    headParentRel: head?.parent ? rel(head.parent, body, new THREE.Matrix4()) : new THREE.Matrix4(),
    nose,
    heldObj: held,
    heldCentre,
    heldScale: held ? restOf(held).s.clone() : new THREE.Vector3(1, 1, 1),
    popObj: rig.pop.current,
    popScale: rig.pop.current ? restOf(rig.pop.current).s.clone() : new THREE.Vector3(1, 1, 1),
    handRadius,
  };
}

// ------------------------------------------------------------------ clearance

const _pl = new THREE.Vector3();

/**
 * How far point `p` (in the proxies' space) must move along `side`·X to clear every proxy,
 * inflated by `w` metres. 0 when it's clear.
 */
function pushOut(proxies: Proxy[], p: THREE.Vector3, w: number, side: number): number {
  let push = 0;
  for (const s of proxies) {
    _pl.copy(p).applyMatrix4(s.inv);
    const dx = s.dx.x * side;
    const dy = s.dx.y * side;
    const dz = s.dx.z * side;
    const infl = w * s.perM;
    if (s.ellipsoid) {
      const R = s.r + infl;
      const c = _pl.lengthSq() - R * R;
      if (c >= 0) continue;
      const a = dx * dx + dy * dy + dz * dz;
      const b = 2 * (_pl.x * dx + _pl.y * dy + _pl.z * dz);
      const t = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
      if (t > push) push = t;
    } else {
      const x0 = s.min.x - infl, x1 = s.max.x + infl;
      const y0 = s.min.y - infl, y1 = s.max.y + infl;
      const z0 = s.min.z - infl, z1 = s.max.z + infl;
      if (_pl.x <= x0 || _pl.x >= x1 || _pl.y <= y0 || _pl.y >= y1 || _pl.z <= z0 || _pl.z >= z1) continue;
      let t = Infinity;
      if (Math.abs(dx) > 1e-6) t = Math.min(t, ((dx > 0 ? x1 : x0) - _pl.x) / dx);
      if (Math.abs(dy) > 1e-6) t = Math.min(t, ((dy > 0 ? y1 : y0) - _pl.y) / dy);
      if (Math.abs(dz) > 1e-6) t = Math.min(t, ((dz > 0 ? z1 : z0) - _pl.z) / dz);
      if (Number.isFinite(t) && t > push) push = t;
    }
  }
  return push;
}

// ------------------------------------------------------------------ arms

const _bodyQ = new THREE.Quaternion();
const _bodyQi = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _dir = new THREE.Vector3();
const _sag = new THREE.Vector3();
const _pt = new THREE.Vector3();
const _headInv = new THREE.Matrix4();
const _itemQ = new THREE.Quaternion();
const _itemPose = new THREE.Quaternion();
const _hand = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

/** Arm direction in root space from elevation, splay and twist. Writes _dir and _sag. */
function armDirection(elev: number, splay: number, twist: number, side: number) {
  _sag.set(0, Math.sin(elev), -Math.cos(elev));
  _dir.copy(_sag).multiplyScalar(Math.cos(splay)).addScaledVector(X, Math.sin(splay) * side);
  _qa.setFromAxisAngle(Y, twist);
  _dir.applyQuaternion(_qa);
}

interface ItemProbe {
  samples: readonly V3[];
  r: number;
  q: THREE.Quaternion;
}

/**
 * Points an arm (rest data `a`) along elevation/splay with a stretch, splaying it out until it
 * and the held item clear the body and head. Writes the hand's root-space position to `outHand`.
 */
function solveArm(c: Calib, a: ArmCal, body: THREE.Group, elev: number, splayIn: number, stretch: number, twist: number, side: number, item: ItemProbe | null, outHand: THREE.Vector3): void {
  _bodyQ.copy(body.quaternion);
  _bodyQi.copy(_bodyQ).invert();
  const s = THREE.MathUtils.clamp(stretch, 0.7, 1.7);
  const reach = a.len * s;
  if (c.headObj) {
    _headInv.copy(c.headParentRel).multiply(c.headObj.matrix).invert();
  }
  let splay = splayIn;
  for (let iter = 0; iter < 4; iter++) {
    armDirection(elev, splay, twist, side);
    // Into pose space.
    _v.copy(_dir).applyQuaternion(_bodyQi);
    let need = 0;
    const test = (p: THREE.Vector3, w: number, dist: number, allowance: number) => {
      let push = Math.max(0, pushOut(c.torso, p, w, side) - allowance);
      if (c.headObj && c.head.length) {
        _pt.copy(p).applyMatrix4(_headInv);
        push = Math.max(push, pushOut(c.head, _pt, w, side));
      }
      // Lateral push → extra splay, seen from the shoulder.
      const ang = push > 0 ? Math.atan2(push, Math.max(0.05, dist)) : 0;
      if (ang > need) need = ang;
    };
    for (let k = 0; k < ARM_SAMPLES.length; k++) {
      const t = ARM_SAMPLES[k]!;
      _pt.copy(a.shoulder).addScaledVector(_v, reach * t);
      test(_pt, a.w, reach * t, (a.restPush[k] ?? 0) + 0.02);
    }
    if (item) {
      _hand.copy(a.shoulder).addScaledVector(_v, reach);
      _qb.copy(_bodyQi).multiply(item.q);
      for (const sp of item.samples) {
        _pt.set(sp[0], sp[1], sp[2]).applyQuaternion(_qb).add(_hand);
        test(_pt, item.r, Math.max(reach, _pt.distanceTo(a.shoulder)), 0);
      }
    }
    if (need < 0.01) break;
    splay = Math.min(1.3, splay + need + 0.02);
  }
  armDirection(elev, splay, twist, side);
  // Orientation: hang straight down (base), swing up to the elevation, out by the splay, then twist.
  _qa.setFromAxisAngle(X, elev + Math.PI / 2);
  _pt.copy(_sag).multiplyScalar(Math.cos(splay)).addScaledVector(X, Math.sin(splay) * side);
  _qb.setFromUnitVectors(_sag, _pt);
  const arm = a.obj;
  _q.setFromAxisAngle(Y, twist).multiply(_qb).multiply(_qa).multiply(a.base);
  // root → arm parent: undo the body and the parent chain's rotations.
  arm.quaternion.copy(_bodyQi).premultiply(_qbInv(a.parentQ)).multiply(_q);
  arm.scale.set(a.restScale.x, a.restScale.y * s, a.restScale.z);
  if (a.handObj) {
    const hr = restOf(a.handObj);
    a.handObj.scale.set(hr.s.x, hr.s.y / s, hr.s.z);
  }
  arm.updateMatrix();
  outHand.copy(a.hand).applyMatrix4(arm.matrix).applyMatrix4(a.parentRel).applyMatrix4(body.matrix);
}

const _qpi = new THREE.Quaternion();
const _qbInv = (q: THREE.Quaternion) => _qpi.copy(q).invert();

// ------------------------------------------------------------------ per-weapon motion

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** A little pop: 0 → overshoot → 1 over `d` seconds. */
const popIn = (x: number, d: number) => {
  if (x <= 0) return 0;
  if (x >= d) return 1;
  const k = x / d;
  return 1 + Math.sin(k * Math.PI) * 0.35 - (1 - k) * (1 - k) * 1;
};

/** A new throw or shot: kick the springs (the shot has already left: release first). */
function kick(st: PoseState, weapon: string, posedL: boolean, builtIn: boolean): void {
  const c = st.ch;
  const r = () => Math.random() - 0.5;
  switch (weapon) {
    case 'blaster':
      c.iPitch.v += 9;
      c.elev.v += 4;
      c.reach.x -= 0.1;
      c.twist.v -= 0.6;
      break;
    case 'chickenGun':
      c.iSquash.x = -0.45;
      c.iPitch.v += 8;
      c.elev.v += 5;
      c.reach.x -= 0.14;
      c.lean.v += 1.2;
      break;
    case 'rayGun':
      c.reach.v -= 0.6;
      break;
    case 'lollipop':
      // Flicked forward like flinging water off it.
      c.iPitch.x += 0.8;
      c.iPitch.v -= 24;
      c.elev.x += 0.35;
      c.elev.v -= 9;
      c.twist.v -= 3.5;
      c.hPitch.v -= 1.5;
      c.stretch.v += 0.8;
      break;
    case 'bajra':
      // A side-arm scatter: from out wide, sweeping across the front, the palm tipping out.
      c.splay.x += 0.55;
      c.splay.v -= 13;
      c.elev.x += 0.25;
      c.twist.x += 0.3;
      c.twist.v -= 7;
      c.iPitch.v -= 12;
      c.iYaw.v += 8;
      break;
    case 'sword':
      // Overhand: wound up over the head, whipped forward and down.
      if (posedL && builtIn) {
        c.lElev.x = 2.4;
        c.lElev.v = -30;
        c.twist.x = -0.3;
        c.twist.v = 7;
      } else {
        c.elev.x += 2.2;
        c.elev.v -= 28;
        c.twist.x = 0.3;
        c.twist.v = -7;
      }
      c.lean.v -= 2.5;
      c.stretch.v += 1;
      break;
    case 'snot':
      // A sneeze: head reared back, snapping forward, the whole body jolting.
      c.hPitch.x += 0.5;
      c.hPitch.v -= 16;
      c.lean.x += 0.12;
      c.lean.v -= 4.5;
      c.stretch.x += 0.1;
      c.twist.v += r() * 3;
      c.elev.v += 3;
      break;
    case 'ears':
      // The paw yanks the ears off the top of the head and hurls them.
      c.elev.x = 2.3;
      c.splay.x = -0.15;
      c.elev.v = -30;
      c.reach.x = 0.9;
      c.twist.x = 0.35;
      c.twist.v = -8;
      c.hPitch.v -= 4;
      c.stretch.v += 0.6;
      break;
    case 'syringe':
      // A quick dart flick from the wrist.
      c.iPitch.x += 0.7;
      c.iPitch.v -= 22;
      c.elev.v -= 4;
      c.reach.x -= 0.08;
      c.reach.v += 2.5;
      break;
    case 'phone':
      if (posedL && builtIn) c.lElev.v += 7;
      else c.elev.v += 7;
      c.hPitch.v += 2;
      c.stretch.v += 0.4;
      break;
    case 'cigarette':
      // A cool finger flick.
      c.iPitch.x += 0.6;
      c.iPitch.v -= 20;
      c.iYaw.v += 6;
      c.elev.v += 2.5;
      c.hYaw.v -= 1.5;
      break;
    default:
      c.elev.v += 4;
  }
}

/** Flash at the tip after a shot: colour, size (m) and how long (s); size 0 for none. */
const FLASH: Record<string, [string, number, number]> = {
  blaster: ['#ffd34d', 0.12, 0.06],
  chickenGun: ['#fff8e6', 0.1, 0.08],
  phone: ['#ffffff', 0.13, 0.12],
  lollipop: ['#bfe8ff', 0.08, 0.06],
};

// ------------------------------------------------------------------ the pose

const approach = (current: number, target: number, rate: number, dt: number) => target + (current - target) * Math.exp(-rate * dt);

const ZAP_JITTER = 0.05;
const ZAP_TWITCH = 0.18;
const _hR = new THREE.Vector3();
const _hL = new THREE.Vector3();
const _sup = new THREE.Vector3();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _flashColor = new THREE.Color();
const NO_SAMPLES: V3[] = [];
const _probe: ItemProbe = { samples: NO_SAMPLES, r: 0, q: _itemQ };

function lerpPose(a: ArmPose, b: ArmPose, k: number, out: ArmPose): ArmPose {
  out.elev = a.elev + (b.elev - a.elev) * k;
  out.splay = a.splay + (b.splay - a.splay) * k;
  out.reach = a.reach + (b.reach - a.reach) * k;
  out.itemPitch = a.itemPitch + (b.itemPitch - a.itemPitch) * k;
  out.itemFollow = a.itemFollow + (b.itemFollow - a.itemFollow) * k;
  out.armFollow = a.armFollow + (b.armFollow - a.armFollow) * k;
  out.twist = a.twist + (b.twist - a.twist) * k;
  return out;
}
const _pose: ArmPose = { elev: 0, splay: 0, reach: 1, itemPitch: 0, itemFollow: 0, armFollow: 0, twist: 0 };

/** Puts a rest-relative rotation on a joint (models may give joints a rotation of their own). */
function setJoint(o: THREE.Object3D | null, x: number, y: number, z: number) {
  if (!o) return;
  const r = restOf(o).r;
  o.rotation.set(r.x + x, r.y + y, r.z + z);
}

/**
 * Poses one avatar for this frame. `lookKey` changes when the model or its gear changes (the
 * rig is measured again).
 */
export function poseAvatar(parts: PoseParts, st: PoseState, inp: PoseInput, lookKey: string): void {
  const { rig, body, root, holder, inner, flash } = parts;
  const dt = inp.dt;
  const t = inp.t;
  if (!st.calib || st.calib.key !== lookKey || st.calib.armR?.obj !== (rig.armR.current ?? undefined) || st.calib.headObj !== rig.head.current) {
    st.calib = calibrate(parts, lookKey);
  }
  const c = st.calib;
  const ch = st.ch;
  const weapon = weaponOf(inp.weapon);
  // A weapon built into the body (Purrcival's sword, Hoss's phone) isn't drawn again in the hand:
  // the right arm is free (the throw belongs to the arm that holds it).
  const builtIn = (inp.weapon === 'sword' || inp.weapon === 'phone') && !!c.heldObj;
  const spec: HoldSpec = builtIn ? holdOf('snot') : holdOf(inp.weapon);
  const inHand = spec.item && !builtIn;

  // ---- events
  if (st.fireSeen < 0) st.fireSeen = inp.fireCount;
  if (inp.fireCount !== st.fireSeen) {
    st.fireSeen = inp.fireCount;
    st.firedAt = inp.fireAt;
    st.fired = true;
    st.firedWeapon = inp.weapon;
    kick(st, inp.weapon, c.posedL, builtIn);
  }
  if (inp.reloading && !st.wasReloading) st.reloadStart = t;
  if (!inp.reloading && st.wasReloading) st.reloadEnd = t;
  st.wasReloading = inp.reloading;
  const since = st.fired ? t - st.firedAt : 99;
  const reloadU = inp.reloading ? Math.min(1, (t - st.reloadStart) / Math.max(0.3, weapon.reloadS)) : 0;
  const reloadEnv = inp.reloading ? smooth(0, 0.15, reloadU) * (1 - smooth(0.85, 1, reloadU)) : 0;
  st.aimBlend = approach(st.aimBlend, inp.aiming ? 1 : 0, 14, dt);

  // ---- movement
  if (inp.grounded && !st.wasGrounded) st.squash = 0.78;
  st.wasGrounded = inp.grounded;
  st.squash = approach(st.squash, 1, 12, dt);
  const sliding = inp.mode === MoveMode.SLIDE;
  const wallrun = inp.mode === MoveMode.WALLRUN;
  const air = inp.mode === MoveMode.AIR;
  const running = (inp.grounded && !sliding) || wallrun;
  st.stride += dt * (running ? Math.min(inp.speed, 12) * 1.5 * (inp.forward < -0.5 ? -1 : 1) : 0);
  const swing = running ? Math.min(1, inp.speed / 7) : 0;
  st.roll = approach(st.roll, -inp.wallSide * 0.55, 12, dt);
  st.lean = approach(st.lean, sliding ? 0.95 : running ? Math.min(0.25, inp.speed * 0.02) * Math.sign(inp.forward || 1) * -1 : 0, 10, dt);
  st.drop = approach(st.drop, sliding ? 0.38 : 0, 14, dt);
  st.tuck = approach(st.tuck, air ? 1 : 0, 10, dt);
  const bob = running ? Math.abs(Math.sin(st.stride)) * 0.06 * swing : 0;
  const s = Math.sin(st.stride);
  const legSwing = s * 0.9 * swing;

  // ---- targets for the springs: hold ↔ aim, plus reload motions
  const pose = lerpPose(spec.hold, spec.aim, st.aimBlend, _pose);
  let elevT = pose.elev + inp.pitch * pose.armFollow;
  let splayT = pose.splay;
  let reachT = pose.reach;
  let iPitchT = pose.itemPitch;
  let hPitchT = 0;
  let hYawT = 0;
  let lElevT = st.aimBlend * (inp.weapon === 'sword' ? 2.1 : inp.weapon === 'phone' ? 0.45 : 0);
  let stretchT = 0;
  let twistT = pose.twist;
  // Extra motion added straight on (twirls, shakes): no spring.
  let twirl = 0;
  let iRollAdd = 0;
  let squashAdd = 0;
  let hYawAdd = 0;
  let hPitchAdd = 0;
  let glowPulse = 0;
  if (inp.reloading) {
    const e = reloadEnv;
    switch (inp.weapon) {
      case 'blaster':
        // A cartoon revolver twirl round the trigger finger.
        twirl = Math.PI * 4 * smooth(0.15, 0.8, reloadU);
        elevT += 0.35 * e;
        break;
      case 'chickenGun':
        // Stuffing the chicken: pointed up, squeezed and shaken.
        iPitchT += 0.9 * e;
        elevT += 0.3 * e;
        squashAdd = Math.sin(reloadU * Math.PI * 10) * 0.18 * e;
        break;
      case 'rayGun':
        iPitchT += 0.8 * e;
        elevT += 0.25 * e;
        glowPulse = (0.5 + 0.5 * Math.sin(reloadU * 40)) * e;
        break;
      case 'lollipop':
        // A lick: up to the mouth, head tilting in.
        elevT = elevT * (1 - e) + 0.35 * e;
        splayT = splayT * (1 - e) + 0.05 * e;
        iPitchT -= 0.35 * e;
        hPitchT += 0.15 * e;
        hYawT -= 0.25 * e;
        break;
      case 'bajra': {
        // Down to the pocket for another handful, then back up.
        const down = smooth(0, 0.2, reloadU) * (1 - smooth(0.5, 0.75, reloadU));
        elevT = elevT * (1 - down) - 1.35 * down;
        splayT += 0.15 * down;
        hPitchT -= 0.2 * down;
        break;
      }
      case 'sword':
        // Reaching over the shoulder for another sword.
        if (c.posedL && builtIn) lElevT += 2.6 * e;
        else elevT += 1.6 * e;
        hYawT += 0.2 * e;
        break;
      case 'snot':
        // Sniffing it all back up.
        hPitchT += 0.3 * e;
        hPitchAdd = Math.sin(reloadU * 45) * 0.06 * e;
        stretchT += 0.06 * e;
        break;
      case 'ears':
        // Wiggling the ears back into existence.
        hYawAdd = Math.sin(reloadU * 32) * 0.14 * e;
        break;
      case 'syringe': {
        const down = smooth(0, 0.2, reloadU) * (1 - smooth(0.55, 0.8, reloadU));
        elevT = elevT * (1 - down) - 1.2 * down;
        iRollAdd = Math.PI * 2 * smooth(0.6, 0.95, reloadU);
        break;
      }
      case 'phone':
        // Checking the likes: phone close, head down.
        if (c.posedL && builtIn) lElevT += 0.4 * e;
        else elevT += 0.4 * e;
        hPitchT -= 0.3 * e;
        break;
      case 'cigarette':
        // A fresh one, up to the lips.
        elevT = elevT * (1 - e) + 1.0 * e;
        splayT = splayT * (1 - e) - 0.1 * e;
        hPitchT += 0.2 * e;
        break;
    }
  }
  // Air: the gun arm lifts a little; the free arm flails (below).
  elevT += st.tuck * (inHand ? 0.25 : 0);
  ch.elev.to = elevT;
  ch.splay.to = splayT;
  ch.reach.to = reachT;
  ch.iPitch.to = iPitchT;
  ch.iRoll.to = 0;
  ch.iYaw.to = 0;
  ch.twist.to = twistT;
  ch.lean.to = 0;
  ch.stretch.to = stretchT;
  ch.hPitch.to = hPitchT;
  ch.hYaw.to = hYawT;
  ch.iSquash.to = 0;
  ch.lElev.to = lElevT;
  ch.lRoll.to = 0;
  // The ray gun buzzes while its beam keeps ticking.
  const beaming = inp.weapon === 'rayGun' && since < 0.15;
  if (beaming) ch.reach.to -= 0.06;
  for (const k of CHANNELS) stepSpring(ch[k], dt);

  // ---- body
  const jitterOn = inp.zapped;
  const jit = (amount: number) => (jitterOn ? (Math.random() - 0.5) * 2 * amount : 0);
  const buzz = (amount: number) => (beaming ? (Math.random() - 0.5) * 2 * amount : 0);
  const twist = ch.twist.x;
  body.position.set(jit(ZAP_JITTER), bob - st.drop + jit(ZAP_JITTER), jit(ZAP_JITTER));
  body.rotation.set(st.lean + ch.lean.x + jit(ZAP_TWITCH), twist + jit(ZAP_TWITCH), st.roll + jit(ZAP_TWITCH));
  const sy = st.squash * (1 + ch.stretch.x);
  const sxz = 1 + (1 - sy) * 0.6;
  body.scale.set(sxz, sy, sxz);
  body.updateMatrix();

  // ---- legs and head
  setJoint(rig.legL.current, legSwing - st.tuck * 0.9, 0, 0);
  setJoint(rig.legR.current, -legSwing + st.tuck * 0.4, 0, 0);
  setJoint(
    rig.head.current,
    -(st.lean + ch.lean.x) * 0.5 + (running ? Math.sin(st.stride * 2) * 0.04 * swing : 0) + inp.pitch * 0.3 + ch.hPitch.x + hPitchAdd,
    -twist * 0.6 + ch.hYaw.x + hYawAdd,
    0,
  );
  rig.head.current?.updateMatrix();
  if (rig.spin.current) {
    if (inp.hat === 'propeller') rig.spin.current.rotation.y += dt * (6 + inp.speed * 2 + (air ? 25 : 0));
    else rig.spin.current.rotation.z = Math.sin(t * 7 + inp.speed) * (0.1 + Math.min(0.3, inp.speed * 0.03));
  }

  // ---- the item's orientation (root space): along the aim, plus the wrist's motion
  const itemPitch = inp.pitch * pose.itemFollow + ch.iPitch.x + twirl + buzz(0.06);
  _e.set(itemPitch, ch.iYaw.x + twist * 0.5 + buzz(0.05), st.roll * 0.5 + ch.iRoll.x + iRollAdd + (spec.roll ?? 0) + buzz(0.08), 'YXZ');
  _itemQ.setFromEuler(_e);

  // ---- right arm
  const ar = c.armR;
  if (ar) {
    let elev = ch.elev.x + buzz(0.04);
    let splay = ch.splay.x;
    if (!inHand) {
      // A free arm swings opposite the left one and flails in the air; throws take it over.
      const free = 1 - Math.min(1, Math.max(st.aimBlend * 2, since < 0.45 ? 1 - since / 0.45 : 0, reloadEnv));
      elev += (legSwing * 0.8 + st.tuck * 1.6) * free;
      splay += (st.tuck * 0.5 + (sliding ? 0.6 : 0)) * free;
    }
    const minStretch = inHand ? spec.minReach / ar.len : 0;
    const stretch = Math.max(ch.reach.x, Math.min(1.6, minStretch * ch.reach.x));
    _probe.samples = inHand ? spec.samples : NO_SAMPLES;
    _probe.r = spec.sampleR;
    solveArm(c, ar, body, elev, splay, stretch, twist, 1, inHand ? _probe : null, _hR);
  } else {
    // No right arm: the item floats where a hand would be.
    _hR.set(0.48, -0.12 + bob - st.drop, -0.3);
  }

  // ---- the item at the hand
  const refill = spec.refillS;
  let itemScale = 1;
  if (inHand && refill > 0 && st.fired && st.firedWeapon === inp.weapon) {
    // Thrown things vanish on release and a fresh one pops into the hand.
    itemScale = popIn(since - refill * 0.45, refill * 0.55);
  }
  if (inHand && inp.weapon === 'bajra' && inp.reloading) itemScale = Math.min(itemScale, popIn(reloadU - 0.62, 0.2));
  if (inHand && inp.weapon === 'cigarette' && inp.reloading) itemScale = Math.min(itemScale, popIn(reloadU - 0.2, 0.15));
  const thrownAway = (inp.weapon === 'sword' || inp.weapon === 'ears') && (inp.reloading || (st.fired && since < 0.45));
  if (inp.weapon === 'sword' && inHand && thrownAway) itemScale = 0;
  if (holder) {
    holder.visible = inHand && itemScale > 0.01;
    holder.position.copy(_hR);
    holder.quaternion.copy(_itemQ);
    holder.updateMatrix();
  }
  if (inner) {
    inner.scale.setScalar(Math.max(0.001, itemScale));
    // Grains sit on top of the palm.
    inner.position.set(0, inp.weapon === 'bajra' ? c.handRadius * 0.85 : 0, 0);
  }
  if (parts.squash) {
    const k = ch.iSquash.x + squashAdd;
    parts.squash.scale.set(1 - k * 0.6, 1 + k, 1 - k * 0.6);
  }

  // ---- built-in items: hidden once thrown, popping back when the reload brings a new one
  const sinceBack = t - st.reloadEnd;
  if (c.heldObj) {
    const gone = inp.weapon === 'sword' && thrownAway;
    c.heldObj.visible = !gone;
    const k = inp.weapon === 'sword' && sinceBack < 0.3 ? popIn(sinceBack, 0.3) : 1;
    c.heldObj.scale.copy(c.heldScale).multiplyScalar(Math.max(0.001, k));
  }
  if (c.popObj) {
    const gone = inp.weapon === 'ears' && thrownAway;
    c.popObj.visible = !gone;
    const k = inp.weapon === 'ears' && sinceBack < 0.3 ? popIn(sinceBack, 0.3) : 1;
    c.popObj.scale.copy(c.popScale).multiplyScalar(Math.max(0.001, k));
  }

  // ---- left arm
  const al = c.armL;
  if (al) {
    if (c.posedL) {
      // Holding the phone or sword in place: a small sway, plus throws and flashes.
      const sway = Math.sin(st.stride) * 0.06 * swing;
      setJoint(al.obj, ch.lElev.x + sway - st.tuck * 0.2, 0, ch.lRoll.x);
    } else {
      // Free: swings with the stride, flails in the air; while aiming it points at the target or
      // holds the gun's front.
      let elev = -Math.PI / 2 + 0.05 - legSwing * 0.8 + st.tuck * 1.9;
      let splay = 0.1 + st.tuck * 0.5 + (sliding ? 0.8 : 0);
      let stretch = 1;
      const aimK = st.aimBlend;
      if (aimK > 0.01 && spec.aimOff !== 'free') {
        let ae = inp.pitch + 0.1;
        let as = -0.05;
        let astr = 1;
        if (spec.aimOff === 'support' && spec.support && inHand) {
          _sup.set(spec.support[0], spec.support[1], spec.support[2]).applyMatrix4(holder ? holder.matrix : _m.identity());
          const sh = _v.copy(al.shoulder).applyMatrix4(body.matrix);
          _sup.sub(sh);
          // Undo the twist so elevation/splay are in the body's frame.
          _sup.applyAxisAngle(Y, -twist);
          const d = _sup.length();
          _sup.divideScalar(Math.max(1e-4, d));
          as = Math.asin(THREE.MathUtils.clamp(-_sup.x, -1, 1));
          ae = Math.atan2(_sup.y, -_sup.z);
          astr = THREE.MathUtils.clamp(d / al.len, 0.8, 1.5);
        }
        elev = elev + (ae - elev) * aimK;
        splay = splay + (as - splay) * aimK;
        stretch = 1 + (astr - 1) * aimK;
      }
      // Throws: the off arm swings back for balance.
      if (since < 0.4 && spec.aimOff === 'point') elev -= Math.sin((since / 0.4) * Math.PI) * 0.6;
      solveArm(c, al, body, elev, splay, stretch, twist, -1, null, _hL);
    }
  }

  // ---- where shots leave from
  const tip = st.tipLocal;
  if (inp.weapon === 'snot' && c.headObj) {
    tip.copy(c.nose).applyMatrix4(c.headObj.matrix).applyMatrix4(c.headParentRel).applyMatrix4(body.matrix);
  } else if (builtIn && c.heldObj) {
    tip.copy(c.heldCentre).applyMatrix4(rel(c.heldObj, body, _m)).applyMatrix4(body.matrix);
  } else if (inHand && holder) {
    tip.set(spec.tip[0], spec.tip[1], spec.tip[2]);
    if (inner) tip.y += inner.position.y;
    tip.applyMatrix4(holder.matrix);
  } else {
    tip.copy(_hR);
  }
  root.updateMatrix();
  st.tipWorld.copy(tip).applyMatrix4(root.matrix);

  // ---- tip flash
  if (flash) {
    const f = FLASH[inp.weapon];
    let size = 0;
    let colour = '#ffffff';
    let opacity = 1;
    if (f && since < f[2]) {
      const k = since / f[2];
      size = f[1] * (0.6 + 0.8 * k);
      opacity = 1 - k * k;
      colour = f[0];
    } else if (inp.weapon === 'rayGun' && (beaming || glowPulse > 0)) {
      size = beaming ? 0.07 + Math.random() * 0.05 : 0.05 * glowPulse;
      opacity = beaming ? 0.9 : glowPulse;
      colour = '#d9a6ff';
    }
    flash.visible = size > 0.005;
    if (flash.visible) {
      flash.position.copy(tip);
      flash.scale.setScalar(size);
      // A new angle every frame: the star's spikes flicker.
      flash.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      const m = flash.material as THREE.MeshBasicMaterial;
      m.color.copy(_flashColor.set(colour));
      m.opacity = opacity;
    }
  }

  // ---- extras and hit flash
  if (st.hits !== inp.hits) {
    if (st.hits >= 0) {
      st.flashUntil = t + 0.1;
      st.hitAt = t;
    }
    st.hits = inp.hits;
  }
  animateExtras(rig, t, t - st.hitAt, inp.speed);
}

// ------------------------------------------------------------------ hit flash

type FlashMaterial = THREE.MeshToonMaterial | THREE.MeshStandardMaterial;
const WHITE = new THREE.Color('#ffffff');
const ZAP = new THREE.Color('#b45cff');
const ZAP_FLICKER_HZ = 25;

export interface GlowSet {
  list: FlashMaterial[];
  bases: Map<FlashMaterial, THREE.Color>;
}

/** The body's materials, for the hit flash (gear and all; not the held item, outside `body`). */
export function collectGlow(body: THREE.Object3D, out: GlowSet): void {
  out.list.length = 0;
  out.bases.clear();
  body.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (m instanceof THREE.MeshToonMaterial || m instanceof THREE.MeshStandardMaterial) {
      out.list.push(m);
      out.bases.set(m, m.emissive.clone());
    }
  });
}

/** White briefly when hit; flickering violet and white while zapped. */
export function applyGlow(st: PoseState, glowSet: GlowSet, t: number, zapped: boolean): void {
  const glow = zapped ? (Math.floor(t * ZAP_FLICKER_HZ) % 2 === 0 ? 2 : 1) : t < st.flashUntil ? 1 : 0;
  if (glow === st.glow) return;
  st.glow = glow;
  for (const m of glowSet.list) m.emissive.copy(glow === 2 ? ZAP : glow === 1 ? WHITE : (glowSet.bases.get(m) ?? WHITE));
}
