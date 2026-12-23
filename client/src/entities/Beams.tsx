import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MAX_PLAYERS, muzzleOf, type Vec3Like } from '@sabotown/shared';
import { net } from '../net/connection';
import { isHighQuality } from '../systems/graphics';
import { now } from '../systems/time';
import { markZapped } from '../systems/zap';
import { renderedPosition } from './player/Avatars';
import { heldTip, noteAim } from './player/heldTips';

// Ray gun beams (docs/features/weapons/design.md, Zap-O-Matic). One wobbly glowing noodle per
// shooter: it leaves the gun along the crosshair and bends (a quadratic curve) to where the last
// tick ended: a player it clings to, a wall, or the end of its range. The local shooter's beam is
// set every frame from their own aim; other players' beams come from the server's tick messages
// (about 12 a second) and are held between them. Purely visual: the server decides every hit.

/** The beam starts this far along the aim from the muzzle point: the ray gun's emitter tip, m. */
const GUN_TIP = 0.62;
/** A remote beam stays this long after its last tick: a little over the tick interval, s. */
const REMOTE_HOLD_S = 0.14;
/** Then it fades out over this long, s. */
const FADE_S = 0.08;

const BEAM_COLOR = new THREE.Color('#b45cff');
const CORE_COLOR = new THREE.Color('#f6e8ff');
/** High: above 1 so bloom catches the beam. Low has no bloom and would clamp it towards white. */
const GLOW_GAIN = isHighQuality() ? 2.2 : 1;
const CORE_GAIN = isHighQuality() ? 3 : 1;

interface Beam {
  /** The muzzle point (shared muzzleOf), before the push out to the gun's tip. */
  from: THREE.Vector3;
  /** Unit crosshair direction: the beam leaves the gun along it. */
  aim: THREE.Vector3;
  to: THREE.Vector3;
  until: number;
  /** Ours: `from` comes straight from FightControls; others: from their drawn body. */
  local: boolean;
  /**
   * Ours: drawing passes it stays on without a refresh. Counted in frames, not seconds: it is
   * refreshed once a frame, and a slow frame must not expire it before the next refresh.
   */
  held: number;
}

const beams = new Map<string, Beam>();

function beamFor(by: string): Beam {
  let b = beams.get(by);
  if (!b) {
    b = { from: new THREE.Vector3(), aim: new THREE.Vector3(0, 0, -1), to: new THREE.Vector3(), until: 0, local: false, held: 0 };
    beams.set(by, b);
  }
  return b;
}

/** Our own beam this frame (FightControls, while the trigger is held). */
export function showLocalBeam(by: string, from: Vec3Like, aim: Vec3Like, to: Vec3Like, hitId: string | null): void {
  const b = beamFor(by);
  b.from.set(from.x, from.y, from.z);
  b.aim.set(aim.x, aim.y, aim.z);
  b.to.set(to.x, to.y, to.z);
  b.until = now();
  b.local = true;
  b.held = 2; // this frame's drawing pass and the next, whichever order they run in
  if (hitId) markZapped(hitId);
}

/** A beam tick the server resolved for another player (the `shot` message of a beam weapon). */
export function onBeamTick(
  m: { by: string; from: readonly number[]; to: readonly number[]; hit: string; d: readonly number[] },
  myId: string,
): void {
  // Our own ticks are already drawn from our aim; the victim's flicker comes from the server.
  if (m.hit) markZapped(m.hit);
  if (m.by === myId) return;
  const b = beamFor(m.by);
  b.from.set(m.from[0] ?? 0, m.from[1] ?? 0, m.from[2] ?? 0);
  b.aim.set(m.d[0] ?? 0, m.d[1] ?? 0, m.d[2] ?? -1);
  b.to.set(m.to[0] ?? 0, m.to[1] ?? 0, m.to[2] ?? 0);
  b.until = now() + REMOTE_HOLD_S;
  b.local = false;
  noteAim(m.by, b.aim.x, b.aim.y, b.aim.z);
}

export function clearBeams(): void {
  beams.clear();
}

// ------------------------------------------------------------------ drawing

// The tube: unit radius around the z axis, z from 0 (gun) to 1 (end). The vertex shader bends it
// along the curve, swells it in rings and wiggles it like a noodle (zero wiggle at both ends).
const tube = new THREE.CylinderGeometry(1, 1, 1, 10, 48, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);

const vertexShader = /* glsl */ `
  uniform vec3 uP0;
  uniform vec3 uP1;
  uniform vec3 uP2;
  uniform float uRadius;
  uniform float uWobble;
  uniform float uLength;
  uniform float uTime;
  varying float vT;
  varying float vAlong;
  varying float vFacing;
  void main() {
    float t = position.z;
    vec3 a = mix(uP0, uP1, t);
    vec3 b = mix(uP1, uP2, t);
    vec3 c = mix(a, b, t);
    vec3 tang = b - a;
    tang = length(tang) > 1e-5 ? normalize(tang) : vec3(0.0, 0.0, -1.0);
    vec3 up = abs(tang.y) > 0.98 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 n = normalize(cross(tang, up));
    vec3 bn = cross(tang, n);
    float along = t * uLength;
    float envelope = sin(3.14159265 * t);
    vec3 wiggle = (n * sin(along * 2.1 - uTime * 11.0) + bn * cos(along * 1.6 - uTime * 8.0)) * uWobble * envelope;
    float swell = 1.0 + 0.45 * sin(along * 5.0 - uTime * 40.0);
    vec3 radial = n * position.x + bn * position.y;
    vec4 mv = viewMatrix * vec4(c + wiggle + radial * uRadius * swell, 1.0);
    // Soft edges: how squarely this side of the tube faces the camera, ignoring the view's
    // component along the beam, so a beam seen almost end-on (the shooter's own) still shows.
    vec3 viewTang = normalize((viewMatrix * vec4(tang, 0.0)).xyz);
    vec3 toCamera = normalize(-mv.xyz);
    vec3 across = toCamera - viewTang * dot(toCamera, viewTang);
    float acrossLength = length(across);
    // No division by zero on either side of the select: Direct3D may evaluate both and let the
    // NaN through, and one NaN pixel turns the whole screen black once bloom blurs it.
    float facing = abs(dot(normalize((viewMatrix * vec4(radial, 0.0)).xyz), across / max(acrossLength, 1e-4)));
    vFacing = acrossLength > 1e-4 ? facing : 1.0;
    vT = t;
    vAlong = along;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uAlpha;
  uniform float uRings;
  varying float vT;
  varying float vAlong;
  varying float vFacing;
  void main() {
    // Rings ripple out from the gun; edges fade so the tube reads as a soft glow.
    float ring = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(vAlong * 5.0 - uTime * 40.0));
    // Belt and braces against NaN (see the vertex shader): a safe pow base and a clamped alpha.
    float soft = pow(clamp(vFacing, 1e-4, 1.0), 1.6);
    float start = smoothstep(0.0, 0.05, vT);
    float a = clamp(mix(1.0, 0.25 + 0.75 * ring, uRings) * soft * start * uAlpha, 0.0, 1.0);
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }
`;

function beamMaterial(color: THREE.Color, gain: number, radius: number, wobble: number, rings: number, blending: THREE.Blending) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uP0: { value: new THREE.Vector3() },
      uP1: { value: new THREE.Vector3() },
      uP2: { value: new THREE.Vector3() },
      uRadius: { value: radius },
      uWobble: { value: wobble },
      uLength: { value: 1 },
      uTime: { value: 0 },
      uColor: { value: color.clone().multiplyScalar(gain) },
      uAlpha: { value: 1 },
      uRings: { value: rings },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending,
    fog: false,
  });
}

/** A soft round glow for the spot the beam ends on. */
function glowTexture(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

interface Slot {
  glow: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  core: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  spark: THREE.Sprite;
}

function makeSlot(sparkMap: THREE.Texture): Slot {
  // The violet glow blends normally so it stays violet against a bright sky; the white-hot core adds.
  const glow = new THREE.Mesh(tube, beamMaterial(BEAM_COLOR, GLOW_GAIN, 0.09, 0.07, 1, THREE.NormalBlending));
  const core = new THREE.Mesh(tube, beamMaterial(CORE_COLOR, CORE_GAIN, 0.025, 0.07, 0.3, THREE.AdditiveBlending));
  const spark = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sparkMap,
      color: BEAM_COLOR.clone().multiplyScalar(GLOW_GAIN),
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
  for (const o of [glow, core, spark]) {
    o.visible = false;
    o.frustumCulled = false; // the vertex shader moves the tube far from its bounding box
  }
  return { glow, core, spark };
}

const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _body = new THREE.Vector3();
const _muzzle = { x: 0, y: 0, z: 0 };
const _tipXYZ = { x: 0, y: 0, z: 0 };

function hide(s: Slot) {
  s.glow.visible = false;
  s.core.visible = false;
  s.spark.visible = false;
}

export function Beams() {
  const slots = useMemo(() => {
    const map = glowTexture();
    return Array.from({ length: MAX_PLAYERS }, () => makeSlot(map));
  }, []);

  useFrame(() => {
    const t = now();
    let i = 0;
    for (const [by, b] of beams) {
      // Our beam is fully on while it keeps being refreshed, then fades like the others.
      if (b.local && b.held > 0) {
        b.held--;
        b.until = t;
      }
      if (t > b.until + FADE_S) {
        beams.delete(by);
        continue;
      }
      const slot = slots[i++];
      if (!slot) break;
      // Other players' beams start at their gun as drawn now, so the beam follows them smoothly.
      const p = net.players.get(by);
      if (!b.local && p && net.predict && renderedPosition(by, _body)) {
        muzzleOf(_body, net.predict.value(p, 'yaw'), _muzzle);
        b.from.set(_muzzle.x, _muzzle.y, _muzzle.z);
      }
      // The beam leaves the ray gun's emitter as drawn in the shooter's hand.
      if (heldTip(by, _tipXYZ)) _p0.set(_tipXYZ.x, _tipXYZ.y, _tipXYZ.z);
      else _p0.copy(b.from).addScaledVector(b.aim, GUN_TIP);
      const length = Math.max(0.05, _p0.distanceTo(b.to));
      _p1.copy(_p0).addScaledVector(b.aim, length * 0.5);
      const alpha = t <= b.until ? 1 : 1 - (t - b.until) / FADE_S;
      for (const mesh of [slot.glow, slot.core]) {
        const u = mesh.material.uniforms;
        u.uP0!.value.copy(_p0);
        u.uP1!.value.copy(_p1);
        u.uP2!.value.copy(b.to);
        u.uLength!.value = length;
        u.uTime!.value = t;
        u.uAlpha!.value = alpha;
        mesh.visible = true;
      }
      slot.spark.position.copy(b.to);
      slot.spark.scale.setScalar((0.45 + 0.15 * Math.sin(t * 40)) * alpha);
      slot.spark.visible = true;
    }
    for (; i < slots.length; i++) hide(slots[i]!);
  });

  return (
    <>
      {slots.map((s, i) => (
        <group key={i}>
          <primitive object={s.glow} />
          <primitive object={s.core} />
          <primitive object={s.spark} />
        </group>
      ))}
    </>
  );
}
