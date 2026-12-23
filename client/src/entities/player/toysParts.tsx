import { useRef, type ReactNode, type Ref } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Toon } from '../../scene/toon';
import { CONE, CYL, SPHERE, SPHERE_LO, geo, merge, revolve, tube, type Piece, type V3 } from './toysGeo';
import { eyeTex } from './toysTex';

// Parts for the toybox characters (models.tsx): a mesh with a shared geometry, glossy painted
// eyes with lids, springy secondary motion and cartoon hands that can grip.

/** A painterly mesh with a shared geometry. `vc` uses the geometry's vertex colours. */
export function G({
  g,
  c = '#ffffff',
  map,
  vc,
  f,
  e,
  ei,
  p,
  r,
  s,
  shadow = true,
  side,
  mref,
}: {
  g: THREE.BufferGeometry;
  mref?: Ref<THREE.Mesh>;
  c?: string;
  map?: THREE.Texture | null;
  vc?: boolean;
  f?: boolean;
  e?: string;
  ei?: number;
  p?: V3;
  r?: V3;
  s?: V3 | number;
  shadow?: boolean;
  side?: THREE.Side;
}) {
  return (
    <mesh ref={mref} geometry={g} position={p} rotation={r} scale={s} castShadow={shadow}>
      <Toon color={c} map={map} vertexColors={vc} fur={f} emissive={e} emissiveIntensity={ei} side={side} />
    </mesh>
  );
}

/** Unlit white highlights on something glossy (a merged geometry). */
export function Shine({ g, p, r, s }: { g: THREE.BufferGeometry; p?: V3; r?: V3; s?: V3 | number }) {
  return (
    <mesh geometry={g} position={p} rotation={r} scale={s}>
      <meshBasicMaterial color="#ffffff" />
    </mesh>
  );
}

const glints = () =>
  geo('eyeGlints', () =>
    merge([
      { g: SPHERE_LO(), p: [0.3, 0.34, -0.9], s: 0.2 },
      { g: SPHERE_LO(), p: [-0.25, -0.28, -0.93], s: 0.09 },
    ]),
  );
const eyeball = () => geo('eyeball', () => new THREE.SphereGeometry(1, 24, 16));

/** An upper lid in skin colour with a dark lash line along its edge (and lash flicks). */
function lidGeo(skin: string, lash: string, flicks: number) {
  return geo(`lid:${skin}:${lash}:${flicks}`, () => {
    const pieces: Piece[] = [
      { g: new THREE.SphereGeometry(1.07, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2), c: skin },
      { g: new THREE.TorusGeometry(1.07, 0.07, 5, 18, Math.PI), r: [-Math.PI / 2, 0, 0], c: lash },
    ];
    for (let i = 0; i < flicks; i++) {
      const a = 0.25 + i * 0.28;
      // Out at the outer corner (+X here; mirrored for the other eye), curling up.
      pieces.push({ g: CONE(), p: [Math.cos(a) * 1.1, 0.12 + i * 0.05, -Math.sin(a) * 1.1], r: [0, a, -1.1 + i * 0.15], s: [0.07, 0.42, 0.07], c: lash });
    }
    return merge(pieces);
  });
}
/**
 * A glossy cartoon eye looking along -Z: a painted eyeball (iris, pupil), two highlights, an
 * upper lid with a lash line (`open`: height of the lid's edge as a share of the eye, 1 wide
 * open, 0 half closed; `tilt` slants it: positive raises the outer corner). `mirror` for the character's left eye.
 */
export function ToyEye({
  p,
  r,
  iris,
  ir = 0.62,
  pr = 0.5,
  s = [1, 1, 0.8],
  open = 0.8,
  tilt = 0,
  skin,
  lash = '#2a1d1c',
  flicks = 0,
  mirror = false,
  look = [0, 0],
  slit,
}: {
  p: V3;
  r: number;
  iris: string;
  ir?: number;
  pr?: number;
  s?: V3;
  open?: number;
  tilt?: number;
  skin: string;
  lash?: string;
  flicks?: number;
  mirror?: boolean;
  look?: [number, number];
  slit?: boolean;
}) {
  const m = mirror ? -1 : 1;
  const a = Math.asin(Math.max(-0.95, Math.min(0.99, open)));
  return (
    <group position={p} scale={[r * s[0] * m, r * s[1], r * s[2]]}>
      <mesh geometry={eyeball()} rotation={[look[1], look[0] * m, 0]}>
        <Toon color="#ffffff" map={eyeTex(iris, ir, pr, slit)} />
      </mesh>
      <Shine g={glints()} />
      <group rotation={[a, 0, tilt]}>
        <G g={lidGeo(skin, lash, flicks)} vc shadow={false} />
      </group>
    </group>
  );
}

// ------------------------------------------------------------------ springy bits

const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _a = new THREE.Vector3();

/**
 * Secondary motion: its children lag behind when the body speeds up, stops, jumps or lands, then
 * spring back (antennae, plumes, combs, handles). `hang` for parts that hang down. Settles in
 * about half a second.
 */
export function Wobble({
  children,
  p,
  r,
  k = 160,
  d = 10,
  gain = 0.03,
  max = 0.6,
  hang = false,
  sway = 0,
}: {
  children: ReactNode;
  p?: V3;
  r?: V3;
  k?: number;
  d?: number;
  gain?: number;
  max?: number;
  hang?: boolean;
  sway?: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const st = useRef({ init: false, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, x: 0, z: 0, wx: 0, wz: 0, t: Math.random() * 10 });
  useFrame((_, delta) => {
    const g = ref.current;
    const par = g?.parent;
    if (!g || !par) return;
    const s = st.current;
    const dt = Math.min(Math.max(delta, 1e-3), 1 / 30);
    s.t += dt;
    par.getWorldPosition(_w);
    const jump = Math.hypot(_w.x - s.px, _w.y - s.py, _w.z - s.pz);
    if (!s.init || jump > 0.6) {
      s.init = true;
      s.px = _w.x;
      s.py = _w.y;
      s.pz = _w.z;
      s.vx = s.vy = s.vz = 0;
      return;
    }
    const vx = (_w.x - s.px) / dt;
    const vy = (_w.y - s.py) / dt;
    const vz = (_w.z - s.pz) / dt;
    _a.set((vx - s.vx) / dt, (vy - s.vy) / dt, (vz - s.vz) / dt);
    if (_a.length() > 40) _a.setLength(40);
    s.px = _w.x;
    s.py = _w.y;
    s.pz = _w.z;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    par.getWorldQuaternion(_q).invert();
    _a.applyQuaternion(_q);
    const h = hang ? -1 : 1;
    // Vertical jolts (landing) bend it forward a little too.
    const tx = Math.max(-max, Math.min(max, (-_a.z - _a.y * 0.3) * gain * h + Math.sin(s.t * 1.7) * sway));
    const tz = Math.max(-max, Math.min(max, _a.x * gain * h + Math.sin(s.t * 1.3 + 1) * sway));
    s.wx += (-k * (s.x - tx) - d * s.wx) * dt;
    s.wz += (-k * (s.z - tz) - d * s.wz) * dt;
    s.x += s.wx * dt;
    s.z += s.wz * dt;
    g.rotation.x = (r?.[0] ?? 0) + s.x;
    g.rotation.z = (r?.[2] ?? 0) + s.z;
  });
  return (
    <group ref={ref} position={p} rotation={r}>
      {children}
    </group>
  );
}

// ------------------------------------------------------------------ hands

export interface HandOpts {
  /** Palm size (m). */
  w: number;
  fingers: 3 | 4;
  /** +1 for the right hand (on +X), -1 for the left. */
  side: 1 | -1;
  fist: boolean;
  color: string;
  /** Fingertip pads, claws or nails in another colour. */
  tips?: string;
  /** A glove's rolled cuff, and the stitching on its back. */
  cuff?: string;
  stitch?: string;
  /** Finger thickness as a share of the palm. */
  thick?: number;
  /** Finger length as a share of the palm. */
  len?: number;
}

/** Where the grip centre of a fist built by handGeo sits, relative to the wrist. */
export const gripOf = (w: number): V3 => [0, -w * 1.15, 0];

/**
 * A cartoon hand hanging from the wrist (origin) along -Y, thumb to the front (-Z). Relaxed with
 * fingers gently curled, or a fist wrapped around a grip that runs front to back at gripOf(w).
 */
export function handGeo(o: HandOpts): THREE.BufferGeometry {
  const key = `hand:${JSON.stringify(o)}`;
  return geo(key, () => {
    const { w, fingers, side, fist, color, tips, cuff, stitch, thick = 0.27, len = 1 } = o;
    const P: Piece[] = [];
    const ft = w * thick;
    // Inward: the palm faces the body.
    const inX = -side;
    if (cuff) {
      P.push({ g: revolve([[w * 0.62, 0.0], [w * 0.75, w * 0.12], [w * 0.8, w * 0.3], [w * 0.7, w * 0.4]], { segs: 18, n: 8 }), p: [0, -w * 0.05, 0], c: cuff });
    }
    const zs = fingers === 4 ? [-0.62, -0.2, 0.22, 0.62] : [-0.5, 0, 0.5];
    if (!fist) {
      P.push({ g: SPHERE(), p: [0, -w * 0.75, 0], s: [w * 0.5, w * 0.8, w * 0.78], c: color });
      zs.forEach((z, i) => {
        const L = w * len * (fingers === 4 ? [0.85, 1, 0.95, 0.75][i]! : [0.9, 1, 0.85][i]!);
        const pts: V3[] = [
          [0, -w * 1.2, z * w * 0.82],
          [inX * L * 0.12, -w * 1.2 - L * 0.55, z * w * 0.95],
          [inX * L * 0.42, -w * 1.2 - L * 0.95, z * w * 0.9],
        ];
        P.push({ g: tube(pts, [ft, ft * 1.02, ft * 0.9], { seg: 8, radial: 9 }), c: color });
        if (tips) P.push({ g: SPHERE_LO(), p: pts[2]!, s: ft * 0.95, c: tips });
      });
      // Thumb, forward and in.
      const th: V3[] = [
        [inX * w * 0.25, -w * 0.6, -w * 0.55],
        [inX * w * 0.45, -w * 0.95, -w * 0.95],
        [inX * w * 0.55, -w * 1.3, -w * 1.0],
      ];
      P.push({ g: tube(th, [ft * 1.1, ft * 1.05, ft * 0.95], { seg: 8, radial: 9 }), c: color });
      if (tips) P.push({ g: SPHERE_LO(), p: th[2]!, s: ft, c: tips });
    } else {
      const [gx, gy, gz] = gripOf(w);
      // Back of the hand, outside the grip, and the heel of the palm.
      P.push({ g: SPHERE(), p: [gx + side * w * 0.2, gy + w * 0.3, gz], s: [w * 0.55, w * 0.72, w * 0.82], c: color });
      const rho = w * 0.48;
      zs.forEach((z) => {
        const pts: V3[] = [];
        // Around the grip: outside, under, inside, tucked back up.
        for (const deg of [35, -20, -80, -140, -195]) {
          const a = (deg * Math.PI) / 180;
          pts.push([gx + side * Math.cos(a) * rho, gy + Math.sin(a) * rho, gz + z * w * 0.78]);
        }
        P.push({ g: tube(pts, [ft * 1.1, ft * 1.15, ft * 1.12, ft * 1.05, ft * 0.95], { seg: 12, radial: 9 }), c: color });
        if (tips) P.push({ g: SPHERE_LO(), p: pts[4]!, s: ft * 0.92, c: tips });
      });
      // Thumb across the front, over the first finger.
      const th: V3[] = [
        [gx + side * w * 0.35, gy + w * 0.3, gz - w * 0.62],
        [gx + side * w * 0.05, gy + w * 0.05, gz - w * 0.95],
        [gx - side * w * 0.45, gy - w * 0.15, gz - w * 0.82],
      ];
      P.push({ g: tube(th, [ft * 1.15, ft * 1.1, ft * 0.95], { seg: 8, radial: 9 }), c: color });
      if (tips) P.push({ g: SPHERE_LO(), p: th[2]!, s: ft * 0.95, c: tips });
    }
    if (stitch) {
      // Three stitched lines on the back of the hand.
      for (const z of [-0.3, 0, 0.3]) {
        const x = side * (fist ? w * 0.72 : -inX * w * 0.47);
        const y0 = fist ? gripOf(w)[1] + w * 0.75 : -w * 0.45;
        P.push({ g: CYL(), p: [x, y0 - w * 0.22, z * w], s: [w * 0.025, w * 0.42, w * 0.025], r: [0, 0, side * (fist ? 0.25 : 0.1)], c: stitch });
      }
    }
    return merge(P);
  });
}
