import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BodyGear, HeadGear, type Fit } from './gear';
import type { ModelProps } from './parts';
import { G, Shine, Wobble, gripOf, handGeo } from './toysParts';
import { BOX, CONE, CYL, SPHERE, SPHERE_LO, SPHERE_MID, bump, dent, extrude, geo, merge, revolve, roundRect, scaleUV, tube, type Piece, type V2, type V3 } from './toysGeo';
import { clothTex, galvTex, mailTex, steelTex } from './toysTex';

// Sir Dent: a knight whose helmet is a dented, slightly crooked galvanised bucket, its handle
// swinging under his chin like a chin strap and two worried eyes glinting in the visor slot.
// Plate breastplate with a keel, layered pauldrons, mail skirt, articulated gauntlets and pointed
// sabatons; the tabard (with a hand-sewn wonky cross) and the plume are the player's colour.

const STEEL = '#b3bcc7';
const DARK_STEEL = '#8d96a2';
const LEATHER = '#6b4a2b';
const GOLD = '#e0b440';
const SLOT = '#14171f';

export const SIRDENT_FIT: Fit = {
  hatY: 0.24,
  hatS: 1.12,
  eye: [0.03, -0.29, 0.085, 0.05],
  nose: [-0.04, -0.29],
  mouth: [-0.1, -0.29],
  neck: [0.27, 0, 0.21],
  waist: [-0.31, 0, 0.36],
};

const torso = () =>
  geo('dent:torso', () =>
    revolve(
      [
        [0, -0.42],
        [0.3, -0.41],
        [0.33, -0.3],
        [0.338, -0.1],
        [0.33, 0.05],
        [0.3, 0.16],
        [0.22, 0.25],
        [0.12, 0.29],
        [0, 0.3],
      ],
      { segs: 40, n: 30, mod: (u, y, r) => r + 0.022 * bump(u, 0.5, 0.05) * bump(y, 0, 0.3) + 0.015 * bump(y, 0.02, 0.2) },
    ),
  );
const mailSkirt = () =>
  geo('dent:skirt', () =>
    scaleUV(revolve([[0.33, -0.28], [0.345, -0.4], [0.37, -0.52]], { segs: 36, n: 6 }), 10, 1.8),
  );
/** The tabard, front or back: a cloth panel curving round the body, notched at the hem. */
const tabard = () =>
  geo('dent:tabard', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.17, 0.32);
    s.lineTo(0.17, 0.32);
    s.lineTo(0.2, -0.28);
    s.lineTo(0.1, -0.33);
    s.lineTo(0.0, -0.27);
    s.lineTo(-0.1, -0.33);
    s.lineTo(-0.2, -0.28);
    s.lineTo(-0.17, 0.32);
    return extrude(s, 0.012, 0.005, { cyl: 0.39 });
  });
/** Belt, buckle, pouch, and the hand-sewn wonky cross with its stitches. */
const trim = () =>
  geo('dent:trim', () => {
    const P: Piece[] = [];
    P.push({ g: new THREE.TorusGeometry(0.365, 0.026, 6, 40), p: [0, -0.3, 0], r: [Math.PI / 2, 0, 0], s: [1.02, 1.08, 1.5], c: LEATHER });
    const frame = roundRect(0.08, 0.07, 0.015);
    frame.holes.push(new THREE.Path(roundRect(0.05, 0.04, 0.008).getPoints(8)));
    P.push({ g: extrude(frame, 0.012, 0.004), p: [0, -0.3, -0.4], c: GOLD });
    P.push({ g: CYL(), p: [0, -0.3, -0.405], r: [0, 0, Math.PI / 2], s: [0.006, 0.05, 0.006], c: '#b08a2a' });
    P.push({ g: new RoundedBoxGeometry(0.1, 0.11, 0.06, 2, 0.02), p: [0.3, -0.36, -0.14], r: [0, -0.6, 0], c: '#7a5634' });
    P.push({ g: new RoundedBoxGeometry(0.105, 0.04, 0.065, 2, 0.015), p: [0.3, -0.31, -0.14], r: [0, -0.6, 0], c: '#5a3c22' });
    // The cross.
    const cross = new THREE.Shape();
    ([[-0.03, 0.12], [0.03, 0.12], [0.03, 0.04], [0.1, 0.04], [0.1, -0.02], [0.03, -0.02], [0.03, -0.16], [-0.03, -0.16], [-0.03, -0.02], [-0.1, -0.02], [-0.1, 0.04], [-0.03, 0.04]] as V2[]).forEach(([x, y], i) => (i ? cross.lineTo(x, y) : cross.moveTo(x, y)));
    P.push({ g: extrude(cross, 0.006, 0.003, { cyl: 0.4 }), p: [0, -0.05, -0.398], r: [0, 0, 0.09], c: '#fff1cf' });
    // Stitches round it.
    const pts: V2[] = [[-0.04, 0.13], [0.04, 0.13], [0.04, 0.05], [0.11, 0.05], [0.11, -0.03], [0.04, -0.03], [0.04, -0.17], [-0.04, -0.17], [-0.04, -0.03], [-0.11, -0.03], [-0.11, 0.05], [-0.04, 0.05], [-0.04, 0.13]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i]!;
      const [x1, y1] = pts[i + 1]!;
      const len = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.max(1, Math.round(len / 0.025));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t;
        const c = Math.cos(0.09);
        const sn = Math.sin(0.09);
        const rx = x * c - y * sn;
        const ry = x * sn + y * c;
        P.push({ g: BOX(), p: [rx, -0.05 + ry, -0.402 + (rx * rx) / 0.8], r: [0, 0, Math.atan2(y1 - y0, x1 - x0) + 0.09 + Math.PI / 2], s: [0.004, 0.012, 0.004], c: '#7a5a30' });
      }
    }
    return merge(P);
  });
/** Pauldrons: three overlapping lames over each shoulder. */
const pauldrons = () =>
  geo('dent:pauldrons', () => {
    const P: Piece[] = [];
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        P.push({ g: new THREE.SphereGeometry(0.16 - k * 0.012, 22, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), p: [s * (0.33 + k * 0.025), 0.2 - k * 0.055, 0], r: [0, 0, -s * (0.55 + k * 0.2)], s: [1, 0.8, 1.05], c: k % 2 ? '#c9d0d8' : '#ffffff' });
      }
      P.push({ g: SPHERE_LO(), p: [s * 0.4, 0.24, -0.12], s: 0.014, c: GOLD });
      P.push({ g: SPHERE_LO(), p: [s * 0.4, 0.24, 0.12], s: 0.014, c: GOLD });
    }
    return merge(P);
  });

const BUCKET: V2[] = [
  [0.0, -0.2],
  [0.262, -0.2],
  [0.262, -0.17],
  [0.25, -0.1],
  [0.255, -0.08],
  [0.24, -0.04],
  [0.228, 0.06],
  [0.234, 0.08],
  [0.222, 0.1],
  [0.21, 0.19],
  [0.2, 0.205],
  [0.0, 0.215],
];
const bucket = () =>
  geo('dent:bucket', () => {
    const g = revolve(BUCKET, { segs: 44, n: 40 });
    dent(g, [0.17, 0.1, -0.15], 0.09, 0.03);
    dent(g, [-0.2, -0.05, 0.12], 0.1, 0.025);
    dent(g, [0.0, 0.205, 0.08], 0.08, 0.02);
    return g;
  });
const rim = () => geo('dent:rim', () => new THREE.TorusGeometry(0.265, 0.018, 8, 44));
/** The visor's T slot and breathing holes, and the eyes glinting inside. */
const visor = () =>
  geo('dent:visor', () => {
    const P: Piece[] = [];
    P.push({ g: extrude(roundRect(0.3, 0.05, 0.02), 0.016, 0.004, { cyl: 0.225 }), p: [0, 0.03, -0.238], c: SLOT });
    P.push({ g: extrude(roundRect(0.05, 0.17, 0.02), 0.016, 0.004, { cyl: 0.225 }), p: [0, -0.04, -0.242], c: SLOT });
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        P.push({ g: new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10), p: [s * (0.075 + k * 0.03), -0.09 + k * 0.012, -0.246 + (0.075 + k * 0.03) ** 2 * 1.4], r: [Math.PI / 2, s * (0.3 + k * 0.12), 0], c: SLOT });
      }
      P.push({ g: SPHERE_LO(), p: [s * 0.07, 0.03, -0.248], s: [0.017, 0.012, 0.006], c: '#f4f2ea' });
      P.push({ g: SPHERE_LO(), p: [s * 0.065, 0.03, -0.253], s: [0.007, 0.007, 0.003], c: '#2a1d16' });
    }
    // Lugs for the handle.
    for (const s of [-1, 1]) P.push({ g: new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), p: [s * 0.248, -0.06, 0], r: [0, 0, Math.PI / 2], c: DARK_STEEL });
    return merge(P);
  });
const handle = () =>
  geo('dent:handle', () => {
    const pts: V3[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      pts.push([Math.cos(a) * 0.255, -Math.sin(a) * 0.2, -Math.sin(a) * 0.07]);
    }
    return merge([
      { g: tube(pts, 0.008, { seg: 24, radial: 6 }), c: '#9aa3ae' },
      { g: CYL(), p: [0, -0.2, -0.07], r: [0, 0, Math.PI / 2], s: [0.016, 0.12, 0.016], c: '#3a3a40' },
    ]);
  });
const plume = () =>
  geo('dent:plume', () => {
    const P: Piece[] = [];
    [-0.12, -0.06, 0, 0.06, 0.12].forEach((x, i) => {
      const h = 0.22 - Math.abs(x) * 0.6;
      P.push({ g: tube([[x * 0.3, 0, 0], [x * 0.8, h, 0.04], [x, h + 0.05, 0.18], [x * 1.1, h - 0.06, 0.33]], [0.035, 0.05, 0.04, 0.012], { seg: 16, radial: 8 }), c: i % 2 ? '#e8e8e8' : '#ffffff' });
    });
    return merge(P);
  });
const plumeHolder = () => geo('dent:holder', () => merge([{ g: new THREE.CylinderGeometry(0.03, 0.04, 0.05, 12), c: GOLD }, { g: SPHERE_MID(), p: [0, 0.03, 0], s: 0.032, c: GOLD }]));

const upperArm = () => geo('dent:upperArm', () => tube([[0, 0, 0], [0, -0.1, 0.005], [0, -0.19, 0]], [0.062, 0.06, 0.056], { seg: 8, radial: 14 }));
const foreArm = () => geo('dent:foreArm', () => revolve([[0.05, -0.2], [0.058, -0.12], [0.072, -0.02], [0.075, 0]], { segs: 16, n: 8 }));
const elbow = () =>
  geo('dent:elbow', () =>
    merge([
      { g: SPHERE_MID(), s: 0.07 },
      { g: new THREE.CylinderGeometry(0.06, 0.06, 0.012, 16), p: [0, 0, 0.055], r: [Math.PI / 2, 0, 0], c: '#e6eaef' },
    ]),
  );
const thigh = () => geo('dent:thigh', () => scaleUV(tube([[0, 0.02, 0], [0, -0.12, 0]], 0.075, { seg: 4, radial: 14 }), 3, 2));
const shin = () => geo('dent:shin', () => revolve([[0.055, -0.38], [0.062, -0.3], [0.07, -0.2], [0.066, -0.16]], { segs: 16, n: 8 }));
const sabaton = () =>
  geo('dent:sabaton', () =>
    merge([
      { g: new RoundedBoxGeometry(0.15, 0.08, 0.18, 2, 0.035), p: [0, -0.43, 0.0], c: '#ffffff' },
      { g: new RoundedBoxGeometry(0.14, 0.07, 0.08, 2, 0.03), p: [0, -0.445, -0.1], r: [0.15, 0, 0], c: '#eef1f5' },
      { g: new RoundedBoxGeometry(0.12, 0.06, 0.07, 2, 0.025), p: [0, -0.455, -0.16], r: [0.25, 0, 0], c: '#ffffff' },
      { g: CONE(), p: [0, -0.465, -0.215], r: [-Math.PI / 2, 0, 0], s: [0.045, 0.07, 0.03], c: '#eef1f5' },
      { g: new THREE.BoxGeometry(0.16, 0.012, 0.3), p: [0, -0.485, -0.06], c: '#5d6672' },
    ]),
  );
const knee = () => geo('dent:knee', () => merge([{ g: SPHERE_MID(), s: [0.08, 0.075, 0.07] }, { g: SPHERE_MID(), p: [0, 0, -0.06], s: [0.05, 0.05, 0.02], c: '#e6eaef' }]));

export function SirDent({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.14, -0.42, 0]}>
          <G g={thigh()} c="#c3cad3" map={mailTex()} />
          <G g={knee()} vc map={steelTex()} p={[0, -0.18, -0.01]} c={STEEL} />
          <G g={shin()} c={STEEL} map={steelTex()} />
          <G g={sabaton()} vc map={steelTex()} c={STEEL} />
        </group>
      ))}
      <G g={mailSkirt()} c="#c3cad3" map={mailTex()} side={THREE.DoubleSide} />
      <G g={torso()} c={STEEL} map={steelTex()} />
      <G g={tabard()} c={accent} map={clothTex()} p={[0, -0.04, -0.388]} />
      <G g={tabard()} c={accent} map={clothTex()} p={[0, -0.04, 0.388]} r={[0, Math.PI, 0]} />
      <G g={trim()} vc shadow={false} />
      <G g={pauldrons()} vc c={STEEL} map={steelTex()} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.43, 0.14, 0]}>
          <G g={SPHERE_MID()} c="#ffffff" map={mailTex()} s={0.075} />
          <G g={upperArm()} c={STEEL} map={steelTex()} />
          <group position={[0, -0.2, 0]}>
            <G g={elbow()} vc c={STEEL} map={steelTex()} />
            <G g={foreArm()} c={STEEL} map={steelTex()} />
          </group>
          <group position={[0, -0.39, 0]}>
            <G g={handGeo({ w: 0.08, fingers: 4, side: side as 1 | -1, fist: side > 0, color: '#aab3be', tips: '#d5dbe2', cuff: '#c3cad3', thick: 0.28 })} vc map={steelTex()} />
            {side > 0 && <group ref={rig.handR} position={gripOf(0.08)} />}
          </group>
        </group>
      ))}
      <group ref={rig.head} position={[0, 0.52, 0]}>
        {/* The bucket, slightly crooked. */}
        <group rotation={[0, 0, 0.08]}>
          <G g={bucket()} c="#dfe4ea" map={galvTex()} />
          <G g={rim()} c="#c9d0d8" p={[0, -0.2, 0]} r={[Math.PI / 2, 0, 0]} />
          <G g={visor()} vc shadow={false} />
          <Shine g={SPHERE_LO()} p={[-0.12, 0.12, -0.215]} s={[0.012, 0.05, 0.004]} r={[0, 0, 0.05]} />
          <Wobble p={[0, -0.06, 0]} hang gain={0.05} k={60} d={4} max={0.8}>
            <G g={handle()} vc />
          </Wobble>
          {hat === 'none' && (
            <group position={[0, 0.215, 0.02]}>
              <G g={plumeHolder()} vc />
              <Wobble p={[0, 0.03, 0]} gain={0.035} k={90} d={6}>
                <G g={plume()} vc c={accent} f />
              </Wobble>
            </group>
          )}
          <HeadGear hat={hat} face={face} fit={SIRDENT_FIT} accent={accent} rig={rig} />
        </group>
      </group>
      <BodyGear outfit={outfit} fit={SIRDENT_FIT} accent={accent} />
    </>
  );
}
