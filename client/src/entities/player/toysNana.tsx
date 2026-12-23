import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BodyGear, HeadGear, type Fit } from './gear';
import type { ModelProps } from './parts';
import { G, ToyEye, Wobble, gripOf, handGeo } from './toysParts';
import { CYL, SPHERE, SPHERE_MID, blob, extrude, geo, merge, surface, tube, type Piece, type V3 } from './toysGeo';
import { peelTex } from './toysTex';

// Nana: one long, ridged banana bowing forward, with a happy face on the upper part, rubber-hose
// arms in white cartoon gloves, crew socks and chunky sneakers in the player's colour.
// The banana is split at the neck: the top rides on the head joint and a filler ball hides the
// seam when it nods.

const PEEL = '#ffffff';
const HOSE = '#4a3020';


// Centreline (y, z) and radius along the banana, v = 0 at the bottom tip and 1 at the stem.
const cy = (v: number) => -0.72 + 1.5 * v;
const cz = (v: number) => 0.16 - Math.sin(v * Math.PI) * 0.24 - v * 0.05;
const rad = (v: number) => {
  const body = Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.5) ** 0.7 * 0.27;
  const taper = v > 0.8 ? 1 - ((v - 0.8) / 0.2) ** 1.6 * 0.8 : 1;
  return Math.max(0.035, body * taper);
};
const tangent = (v: number): [number, number] => {
  const e = 0.001;
  const ty = cy(v + e) - cy(v - e);
  const tz = cz(v + e) - cz(v - e);
  const l = Math.hypot(ty, tz);
  return [ty / l, tz / l];
};
/** A point on the peel: u around (0 back, 0.5 front), v along, `out` pushes it off the surface. */
export const peelAt = (u: number, v: number, out = 0): V3 => {
  const [ty, tz] = tangent(v);
  // A = (0, -tz, ty) points back at u = 0, B = +X at u = 0.25.
  const a = u * Math.PI * 2;
  const r = rad(v) * (1 + 0.035 * Math.cos(a * 5)) + out;
  return [Math.sin(a) * r, cy(v) + Math.cos(a) * r * -tz, cz(v) + Math.cos(a) * r * ty];
};
const NECK_V = 0.62;
const PIVOT: V3 = [0, cy(NECK_V), cz(NECK_V)];
/** A point in the head joint's frame. */
const inHead = (p: V3): V3 => [p[0], p[1] - PIVOT[1], p[2] - PIVOT[2]];

const peelPart = (v0: number, v1: number, origin: V3, n: number) => {
  const g = surface(40, n, (u, v, out) => {
    const p = peelAt(u, v0 + (v1 - v0) * v);
    out.set(p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]);
  });
  const uv = g.attributes.uv!;
  for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + (v1 - v0) * uv.getY(i));
  return g;
};
const lower = () => geo('nana:lower', () => peelPart(0, NECK_V, [0, 0, 0], 40));
const upper = () => geo('nana:upper', () => peelPart(NECK_V, 1, PIVOT, 26));

const stem = () =>
  geo('nana:stem', () =>
    merge([
      { g: tube([[0, -0.04, 0], [0, 0.07, 0.02], [0, 0.15, 0.07]], [0.04, 0.034, 0.036], { seg: 10, radial: 10 }), c: '#7a8a3a' },
      { g: new THREE.CylinderGeometry(0.038, 0.034, 0.02, 10), p: [0, 0.155, 0.075], r: [0.6, 0, 0], c: '#3a2414' },
    ]),
  );

const EYE_V = 0.79;
const eyeAt = (side: number): V3 => inHead(peelAt(0.5 - side * 0.08, EYE_V, -0.035));

/** How far the face leans back (the banana's slope there). */
const LEAN = Math.atan2(tangent(0.72)[1], tangent(0.72)[0]);
const E = eyeAt(1);
const N = inHead(peelAt(0.5, 0.74));
const NK = peelAt(0.5, 0.6);
const W = peelAt(0.5, 0.2);
export const NANA_FIT: Fit = {
  hatY: cy(0.88) - PIVOT[1],
  hatS: 0.95,
  eye: [E[1], E[2] - 0.07, E[0], 0.068],
  nose: [N[1], N[2]],
  mouth: [N[1] - 0.04, N[2] + 0.01],
  neck: [NK[1], cz(0.6), rad(0.6) + 0.01],
  waist: [W[1], cz(0.2), rad(0.2) + 0.01],
};

/** The open smile (dark mouth, teeth, tongue) and blushing cheeks. */
const mouth = () =>
  geo('nana:mouth', () => {
    const P: Piece[] = [];
    const center = inHead(peelAt(0.5, 0.71, 0.004));
    const R = rad(0.71) * 1.2;
    const smile = blob([[-0.1, 0.02], [0, 0.012], [0.1, 0.02], [0.07, -0.045], [0, -0.07], [-0.07, -0.045]], 32);
    P.push({ g: extrude(smile, 0.01, 0.004, { cyl: R }), p: center, r: [LEAN, 0, 0], c: '#5a1a1e' });
    P.push({ g: extrude(blob([[-0.07, 0.008], [0.07, 0.008], [0.055, -0.012], [-0.055, -0.012]], 16), 0.006, 0.003, { cyl: R }), p: [center[0], center[1] + 0.003, center[2] - 0.006], r: [LEAN, 0, 0], c: '#ffffff' });
    P.push({ g: extrude(blob([[-0.045, -0.03], [0.045, -0.03], [0.03, -0.06], [-0.03, -0.06]], 16), 0.006, 0.004, { cyl: R }), p: [center[0], center[1] - 0.002, center[2] - 0.006], r: [LEAN, 0, 0], c: '#ff7f8a' });
    for (const s of [-1, 1]) {
      const c = inHead(peelAt(0.5 - s * 0.14, 0.73, -0.004));
      P.push({ g: extrude(blob([[-0.035, 0], [0, 0.02], [0.035, 0], [0, -0.02]], 16), 0.004, 0.002, { cyl: R }), p: c, r: [LEAN, -s * 0.85, 0], c: '#ff9a7a' });
    }
    // Happy raised brows.
    for (const s of [-1, 1]) {
      const e = eyeAt(s);
      P.push({ g: tube([[e[0] - s * 0.045, e[1] + 0.075, e[2] - 0.02], [e[0], e[1] + 0.098, e[2] - 0.025], [e[0] + s * 0.045, e[1] + 0.085, e[2] - 0.012]], 0.009, { seg: 8, radial: 6 }), c: '#5a3a1e' });
    }
    return merge(P);
  });

const arm = () => geo('nana:arm', () => tube([[0, 0.01, 0], [0.0, -0.17, -0.02], [0, -0.33, 0]], [0.034, 0.03, 0.032], { seg: 12, radial: 8 }));
const legGeo = () => geo('nana:leg', () => tube([[0, 0, 0], [0, -0.2, -0.01], [0, -0.3, 0]], 0.03, { seg: 8, radial: 8 }));
const sock = () => geo('nana:sock', () => tube([[0, -0.26, 0], [0, -0.38, 0]], 0.045, { seg: 4, radial: 14 }));
const sockStripe = () => geo('nana:sockStripe', () => new THREE.TorusGeometry(0.046, 0.011, 6, 18));
/** The sneaker's upper, in the player's colour. */
const upperShoe = () =>
  geo('nana:shoe', () =>
    merge([
      { g: SPHERE(), p: [0, -0.39, -0.05], s: [0.09, 0.07, 0.15] },
      { g: SPHERE(), p: [0, -0.37, 0.03], s: [0.085, 0.08, 0.09] },
      { g: tube([[-0.045, -0.36, 0.08], [0, -0.33, 0.1], [0.045, -0.36, 0.08]], 0.025, { seg: 8, radial: 8 }) },
    ]),
  );
/** Sole, toe cap, laces, a banana logo on the outside, a heel tab. */
const shoeBits = (side: number) =>
  geo(`nana:shoeBits:${side}`, () => {
    const P: Piece[] = [
      { g: new RoundedBoxGeometry(0.19, 0.05, 0.33, 2, 0.022), p: [0, -0.435, -0.03], c: '#fbf7ee' },
      { g: new THREE.BoxGeometry(0.2, 0.012, 0.34), p: [0, -0.455, -0.03], c: '#c9c2b4' },
      { g: SPHERE(), p: [0, -0.405, -0.155], s: [0.08, 0.045, 0.06], c: '#fbf7ee' },
      { g: CYL(), p: [0, -0.33, 0.1], s: [0.02, 0.05, 0.012], r: [0.3, 0, 0], c: '#fbf7ee' },
    ];
    for (let i = 0; i < 3; i++) {
      for (const s of [-1, 1]) P.push({ g: CYL(), p: [0, -0.33 - i * 0.012, -0.05 - i * 0.035], r: [0.5, 0, Math.PI / 2 + s * 0.35], s: [0.006, 0.1, 0.006], c: '#ffffff' });
    }
    const logo = new THREE.Shape();
    logo.absarc(0, 0.04, 0.05, Math.PI * 1.15, Math.PI * 1.85, false);
    logo.absarc(0, 0.06, 0.055, Math.PI * 1.82, Math.PI * 1.18, true);
    P.push({ g: extrude(logo, 0.004, 0.002), p: [side * 0.088, -0.42, -0.03], r: [0, side * Math.PI / 2, 0], c: '#ffd93b' });
    return merge(P);
  });

export function Nana({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.11, -0.47, 0.03]}>
          <G g={legGeo()} c={HOSE} />
          <G g={sock()} c="#fbf8f2" />
          <G g={sockStripe()} c={accent} p={[0, -0.29, 0]} r={[Math.PI / 2, 0, 0]} shadow={false} />
          <G g={upperShoe()} c={accent} />
          <G g={shoeBits(side)} vc />
        </group>
      ))}
      <G g={lower()} c={PEEL} map={peelTex()} />
      <G g={SPHERE_MID()} c="#ffe04a" p={PIVOT} s={rad(NECK_V) * 0.96} shadow={false} />
      <G g={SPHERE_MID()} c="#4a2e18" p={[0, cy(0.005), cz(0.005)]} s={0.04} />
      {/* Rubber-hose arms in white cartoon gloves. */}
      {[-1, 1].map((side) => {
        const sh = peelAt(0.5 - side * 0.25, 0.5, 0.03);
        return (
          <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[sh[0], sh[1], sh[2]]}>
            <G g={arm()} c={HOSE} />
            <group position={[0, -0.33, 0]}>
              <G g={handGeo({ w: 0.09, fingers: 4, side: side as 1 | -1, fist: side > 0, color: '#ffffff', cuff: '#f4f1ea', stitch: '#4a4040', thick: 0.3 })} vc />
              {side > 0 && <group ref={rig.handR} position={gripOf(0.09)} />}
            </group>
          </group>
        );
      })}
      <group ref={rig.head} position={PIVOT}>
        <G g={upper()} c={PEEL} map={peelTex()} />
        <Wobble p={inHead([0, cy(1) - 0.02, cz(1)])} gain={0.02}>
          <G g={stem()} vc />
        </Wobble>
        {[-1, 1].map((s) => (
          <ToyEye key={s} p={eyeAt(s)} r={0.08} iris="#3b6fd1" ir={0.64} s={[0.9, 1.1, 0.8]} open={0.85} tilt={-0.12} skin="#ffdc45" flicks={3} mirror={s < 0} look={[0, -0.05]} />
        ))}
        <G g={mouth()} vc shadow={false} />
        <HeadGear hat={hat} face={face} fit={NANA_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={NANA_FIT} accent={accent} />
    </>
  );
}
