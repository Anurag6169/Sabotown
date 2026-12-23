import * as THREE from 'three';
import {
  PHYSICS_STEP,
  RAINBOW,
  pelletVelocity,
  type ProjectileWeapon,
  type ShotTarget,
  type SimWorld,
  type Vec3Like,
} from '@sabotown/shared';
import {
  AIM_ARC_COLOURS,
  AIM_ARC_DOT_ANGLE,
  AIM_ARC_DOT_RADIUS,
  AIM_ARC_FLOW,
  AIM_ARC_SPACING,
  AIM_ARC_SPACING_GROWTH,
} from '../config';
import { ARC_POINTS, createArcEnd, layDots, pathLength, sampleArc, type ArcEnd } from '../systems/aim';

// The throw arc the local player sees while scoped in with a thrown weapon: soft painted dots
// flowing from the hand to where the throw will land, and a ring on that spot (the splash
// size for weapons that splash). Multi-pellet throws also show each pellet's faint path and
// landing dot. Predicted with the shared projectile step (systems/aim.ts sampleArc), so it lands
// where the real throw does. FightControls calls drawAimArc / hideAimArc every frame.
// Two draw calls, everything preallocated: nothing is created per frame (r3f-conventions).

/** Dot instances: the main arc, every pellet's faint arc and the pellets' landing dots. */
const DOTS = 720;
const MAIN_DOTS = 200;
const PELLET_DOTS = 48;

const dotVertex = /* glsl */ `
attribute vec2 aDot; // alpha, seed
uniform float uRadius;
uniform float uAngle;
varying vec2 vUv;
varying float vAlpha;
varying float vSeed;
varying vec3 vColor;
void main() {
  vUv = uv * 2.0 - 1.0;
  vAlpha = aDot.x;
  vSeed = aDot.y;
#ifdef USE_INSTANCING_COLOR
  vColor = instanceColor;
#else
  vColor = vec3(1.0);
#endif
  vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float scale = length(instanceMatrix[0].xyz);
  // Never smaller than uAngle on screen, so far dots stay readable.
  float r = scale * max(uRadius, uAngle * max(-centre.z, 0.0));
  centre.xy += position.xy * r;
  gl_Position = projectionMatrix * centre;
}`;

const dotFragment = /* glsl */ `
uniform float uOpacity;
varying vec2 vUv;
varying float vAlpha;
varying float vSeed;
varying vec3 vColor;
void main() {
  float r = length(vUv);
  float a = atan(vUv.y, vUv.x);
  // A dab of paint: a slightly lumpy edge, different on every dot, a wet light core, a deeper rim.
  float edge = 0.84 + 0.07 * sin(a * 3.0 + vSeed * 2.3) + 0.04 * sin(a * 5.0 - vSeed * 1.7);
  float alpha = 1.0 - smoothstep(edge - 0.2, edge, r);
  vec3 col = mix(vColor, vec3(1.0), 0.4 * (1.0 - smoothstep(0.0, 0.55, r)));
  col *= mix(1.0, 0.74, smoothstep(0.4, edge, r));
  gl_FragColor = vec4(col, alpha * vAlpha * uOpacity);
  if (gl_FragColor.a < 0.01) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const ringVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ringFragment = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uRainbow[6];
uniform float uIsRainbow;
uniform float uTime;
uniform float uOpacity;
uniform float uBand;  // ring width, share of the radius
uniform float uDot;   // centre dot radius, share of the radius
varying vec2 vUv;
void main() {
  float r = length(vUv);
  float a = atan(vUv.y, vUv.x);
  float turn = a / 6.2831853 + 0.5;
  // A soft painted band, dashed, turning slowly.
  float band = smoothstep(1.0 - uBand - 0.05, 1.0 - uBand, r) * (1.0 - smoothstep(0.93, 1.0, r));
  float d = fract(turn * 14.0 + uTime * 0.35);
  float dash = smoothstep(0.0, 0.1, d) * (1.0 - smoothstep(0.6, 0.72, d));
  float ring = band * mix(0.45, 1.0, dash);
  float fill = 0.16 * (1.0 - smoothstep(0.2, 1.0 - uBand, r)) + 0.08;
  fill *= 1.0 - smoothstep(1.0 - uBand, 1.0, r);
  float centre = 1.0 - smoothstep(uDot * 0.7, uDot, r);
  vec3 col = uColor;
  if (uIsRainbow > 0.5) {
    int k = int(mod(floor(turn * 6.0 + uTime * 0.5), 6.0));
    for (int i = 0; i < 6; i++) if (i == k) col = uRainbow[i];
  }
  col = mix(col, vec3(1.0), 0.35 * centre);
  float alpha = max(max(ring, fill), centre) * uOpacity;
  gl_FragColor = vec4(col, alpha);
  if (gl_FragColor.a < 0.01) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const dotGeometry = new THREE.PlaneGeometry(2, 2);
const dotAttr = new THREE.InstancedBufferAttribute(new Float32Array(DOTS * 2), 2);
dotAttr.setUsage(THREE.DynamicDrawUsage);
dotGeometry.setAttribute('aDot', dotAttr);
const dotMaterial = new THREE.ShaderMaterial({
  vertexShader: dotVertex,
  fragmentShader: dotFragment,
  uniforms: { uRadius: { value: AIM_ARC_DOT_RADIUS }, uAngle: { value: AIM_ARC_DOT_ANGLE }, uOpacity: { value: 1 } },
  transparent: true,
  depthWrite: false,
  // Over everything, the thrower's own held weapon included: the arc ends at the first thing it
  // strikes, so it never shows through a wall it would hit.
  depthTest: false,
});
const dots = new THREE.InstancedMesh(dotGeometry, dotMaterial, DOTS);
dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
dots.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DOTS * 3), 3);
dots.instanceColor.setUsage(THREE.DynamicDrawUsage);
dots.frustumCulled = false;
dots.renderOrder = 10;
dots.count = 0;
dots.visible = false;
dots.name = 'aim-arc';

const ringMaterial = new THREE.ShaderMaterial({
  vertexShader: ringVertex,
  fragmentShader: ringFragment,
  uniforms: {
    uColor: { value: new THREE.Color() },
    uRainbow: { value: RAINBOW.map((c) => new THREE.Color(c)) },
    uIsRainbow: { value: 0 },
    uTime: { value: 0 },
    uOpacity: { value: 1 },
    uBand: { value: 0.1 },
    uDot: { value: 0.1 },
  },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -4,
});
const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ringMaterial);
ring.frustumCulled = false;
ring.renderOrder = 11;
ring.visible = false;
ring.name = 'aim-marker';

const rainbowColours = RAINBOW.map((c) => new THREE.Color(c));
const fallback = new THREE.Color('#ffffff');
const colours = new Map(Object.entries(AIM_ARC_COLOURS).map(([k, v]) => [k, new THREE.Color(v)]));

const path = new Float32Array(ARC_POINTS * 3);
const dotPos = new Float32Array(MAIN_DOTS * 3);
const dotAt = new Float32Array(MAIN_DOTS);
const pellet = createArcEnd();
const _vel = { x: 0, y: 0, z: 0 };
const _n = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _z = new THREE.Vector3(0, 0, 1);
const _c = new THREE.Color();

/** The latest predicted landing of the main arc (also read by the test hook). */
export const lastArc: ArcEnd & { visible: boolean } = { ...createArcEnd(), visible: false };

export interface AimArcInput {
  sim: SimWorld;
  weapon: ProjectileWeapon;
  ownerId: string;
  muzzle: Vec3Like;
  /** Launch velocity toward the crosshair (lobVelocity), before any pellet fan. */
  velocity: Vec3Like;
  targets: readonly ShotTarget[];
  /** Where the camera is, for spacing the dots and facing the marker. */
  camera: Vec3Like;
  /** now() seconds, for the flow. */
  time: number;
  /** Scope blend 0–1: the arc grows out of the hand as you scope in. */
  blend: number;
  /** Dimmer while reloading. */
  dim: boolean;
}

let used = 0;

function putDot(x: number, y: number, z: number, scale: number, alpha: number, colour: THREE.Color, seed: number) {
  if (used >= DOTS) return;
  const m = dots.instanceMatrix.array as Float32Array;
  const o = used * 16;
  m[o] = scale;
  m[o + 1] = 0;
  m[o + 2] = 0;
  m[o + 3] = 0;
  m[o + 4] = 0;
  m[o + 5] = scale;
  m[o + 6] = 0;
  m[o + 7] = 0;
  m[o + 8] = 0;
  m[o + 9] = 0;
  m[o + 10] = scale;
  m[o + 11] = 0;
  m[o + 12] = x;
  m[o + 13] = y;
  m[o + 14] = z;
  m[o + 15] = 1;
  const c = dots.instanceColor!.array as Float32Array;
  c[used * 3] = colour.r;
  c[used * 3 + 1] = colour.g;
  c[used * 3 + 2] = colour.b;
  const a = dotAttr.array as Float32Array;
  a[used * 2] = alpha;
  a[used * 2 + 1] = seed;
  used++;
}

/** Lays one path's dots: fading in near the hand, cut off past `reveal` metres. */
function dotsAlong(count: number, inp: AimArcInput, spacing: number, phase: number, flow: number, scale: number, alpha: number, max: number, reveal: number, colour: THREE.Color | null) {
  const n = layDots(path, count, inp.camera, spacing, AIM_ARC_SPACING_GROWTH, phase, dotPos, dotAt, Math.min(max, MAIN_DOTS));
  for (let k = 0; k < n; k++) {
    const s = dotAt[k]!;
    if (s > reveal) break;
    const fadeIn = Math.min(1, Math.max(0, (s - 0.25) / 1.1));
    const c = colour ?? rainbowColours[(((k - flow) % 6) + 6) % 6]!;
    putDot(dotPos[k * 3]!, dotPos[k * 3 + 1]!, dotPos[k * 3 + 2]!, scale, alpha * fadeIn, c, k - flow);
  }
}

/** Predicts the throw and draws it this frame. */
export function drawAimArc(inp: AimArcInput): void {
  const w = inp.weapon;
  const rainbow = w.id === 'lollipop';
  const colour = rainbow ? null : (colours.get(w.id) ?? fallback);
  const f = inp.time * AIM_ARC_FLOW;
  const flow = Math.floor(f);
  const phase = f - flow;
  const dim = inp.dim ? 0.4 : 1;
  used = 0;

  // The main arc: where the crosshair throw goes (the centre of a pellet fan).
  const end = sampleArc(inp.sim, w, inp.ownerId, inp.muzzle, inp.velocity, inp.targets, path, lastArc);
  lastArc.visible = true;
  const length = pathLength(path, end.count);
  const reveal = length * inp.blend + 0.01;
  const pellets = w.pellets ?? 1;
  const fan = pellets > 1 && (w.spread ?? 0) > 0;
  dotsAlong(end.count, inp, AIM_ARC_SPACING, phase, flow, 1, (fan ? 0.55 : 0.9) * dim, MAIN_DOTS, reveal, colour);
  // A bright dot on the landing spot, facing the camera: reads even when the ring is seen edge-on.
  if (inp.blend > 0.95) {
    putDot(end.x + end.nx * 0.06, end.y + end.ny * 0.06, end.z + end.nz * 0.06, 1.9, (end.struck ? 1 : 0.5) * dim, colour ?? rainbowColours[flow % 6]!, 3.1);
  }

  // A fan: every pellet's faint path and where it lands.
  if (fan) {
    for (let i = 0; i < pellets; i++) {
      pelletVelocity(inp.velocity, i, pellets, w.spread ?? 0, _vel);
      // Two server ticks per point: the path is exact, only the chords between points are longer.
      const e = sampleArc(inp.sim, w, inp.ownerId, inp.muzzle, _vel, inp.targets, path, pellet, PHYSICS_STEP * 2);
      const pl = pathLength(path, e.count);
      dotsAlong(e.count, inp, AIM_ARC_SPACING * 1.7, phase, flow, 0.55, 0.32 * dim, PELLET_DOTS, pl * inp.blend + 0.01, colour);
      if (inp.blend > 0.95) {
        putDot(e.x + e.nx * 0.05, e.y + e.ny * 0.05, e.z + e.nz * 0.05, 1.25, (e.struck ? 0.95 : 0.45) * dim, colour ?? rainbowColours[i % 6]!, i * 7.3);
      }
    }
  }

  dots.count = used;
  dots.visible = used > 0;
  dots.instanceMatrix.clearUpdateRanges();
  dots.instanceMatrix.addUpdateRange(0, used * 16);
  dots.instanceMatrix.needsUpdate = true;
  dots.instanceColor!.clearUpdateRanges();
  dots.instanceColor!.addUpdateRange(0, used * 3);
  dots.instanceColor!.needsUpdate = true;
  dotAttr.clearUpdateRanges();
  dotAttr.addUpdateRange(0, used * 2);
  dotAttr.needsUpdate = true;

  // The marker where it lands: the splash ring on a surface, a target on a player, a small
  // puff where it would pop in mid-air.
  const u = ringMaterial.uniforms;
  const onPlayer = end.playerId !== null;
  const surface = end.struck && !onPlayer;
  let radius = w.splashRadius > 0 ? w.splashRadius : 0.3;
  if (onPlayer) radius = 0.5 + Math.sin(inp.time * 10) * 0.04;
  else if (!end.struck) radius = 0.25;
  ring.visible = inp.blend > 0.6;
  ring.scale.setScalar(radius * (0.6 + 0.4 * Math.min(1, (inp.blend - 0.6) / 0.4)));
  if (surface) {
    _n.set(end.nx, end.ny, end.nz);
    ring.position.set(end.x, end.y, end.z).addScaledVector(_n, 0.03);
    ring.quaternion.setFromUnitVectors(_z, _n);
  } else {
    // Face the camera.
    _n.set(inp.camera.x - end.x, inp.camera.y - end.y, inp.camera.z - end.z).normalize();
    ring.position.set(end.x, end.y, end.z);
    ring.quaternion.copy(_q.setFromUnitVectors(_z, _n));
  }
  ringMaterial.depthTest = !onPlayer;
  u.uColor!.value.copy(colour ?? _c.set('#ffffff'));
  u.uIsRainbow!.value = rainbow ? 1 : 0;
  u.uTime!.value = inp.time;
  u.uOpacity!.value = (end.struck ? 0.95 : 0.5) * dim;
  u.uBand!.value = Math.min(0.35, Math.max(0.07, 0.11 / radius));
  u.uDot!.value = Math.min(0.4, 0.09 / radius);
}

export function hideAimArc(): void {
  if (!dots.visible && !ring.visible && !lastArc.visible) return;
  dots.visible = false;
  dots.count = 0;
  ring.visible = false;
  lastArc.visible = false;
}

/** Mounts the arc's two meshes (they live for the whole app; nothing to dispose). */
export function AimArc() {
  return (
    <>
      <primitive object={dots} />
      <primitive object={ring} />
    </>
  );
}
