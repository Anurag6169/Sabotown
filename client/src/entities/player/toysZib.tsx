import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BodyGear, HeadGear, type Fit } from './gear';
import type { ModelProps } from './parts';
import { G, Shine, ToyEye, Wobble, gripOf, handGeo } from './toysParts';
import { CYL, SPHERE, SPHERE_LO, SPHERE_MID, blob, bump, extrude, front, geo, merge, revolve, roundRect, tube, type Piece, type V2, type V3 } from './toysGeo';
import { clothTex, shirtTex, zibSkinTex } from './toysTex';

// Zib: a one-eyed green alien on holiday. A light-bulb head with darker spots, one huge eye with a
// lid and a unibrow, a wide delighted grin, two bobbing antennae with glowing tips; a loud
// flowered shirt in the player's colour with a collar, buttons and a pocket pen; khaki shorts,
// socks pulled up under sandals, and a camera on a strap, ready for snaps.

const SKIN = '#ffffff';
const GREEN = '#7ee081';
const KHAKI = '#cdb98a';

export const ZIB_FIT: Fit = {
  hatY: 0.33,
  hatS: 1.25,
  eye: [0.07, -0.41, 0, 0.16],
  nose: [-0.07, -0.33],
  mouth: [-0.12, -0.3],
  neck: [0.13, 0, 0.12],
  waist: [-0.36, 0, 0.34],
};

const HEAD: V2[] = [
  [0, -0.22],
  [0.11, -0.21],
  [0.21, -0.14],
  [0.29, 0.0],
  [0.325, 0.12],
  [0.3, 0.24],
  [0.2, 0.32],
  [0, 0.345],
];
const head = () => geo('zib:head', () => revolve(HEAD, { segs: 44, n: 36, sx: 1.06 }));
const BODY: V2[] = [
  [0, -0.6],
  [0.2, -0.58],
  [0.3, -0.45],
  [0.31, -0.3],
  [0.26, -0.08],
  [0.17, 0.05],
  [0.09, 0.14],
  [0, 0.16],
];
const body = () => geo('zib:body', () => revolve(BODY, { segs: 36, n: 30, sz: 0.92 }));
/** The shirt: a loose shell over the chest, flaring at the hem. */
const shirt = () =>
  geo('zib:shirt', () =>
    revolve(
      [
        [0.322, -0.36],
        [0.325, -0.28],
        [0.285, -0.1],
        [0.2, 0.03],
        [0.12, 0.1],
      ],
      { segs: 36, n: 16, sz: 0.95, mod: (u, y, r) => r * (1 - 0.35 * front(u) ** 6 * bump(y, 0.1, 0.12)) },
    ),
  );
const shorts = () =>
  geo('zib:shorts', () => revolve([[0.29, -0.6], [0.325, -0.52], [0.33, -0.42], [0.322, -0.35]], { segs: 32, n: 10, sz: 0.95 }));
const shortLeg = () => geo('zib:shortLeg', () => revolve([[0.1, -0.17], [0.11, -0.12], [0.11, 0]], { segs: 18, n: 6 }));
/** Collar, buttons, pocket and pen, the camera strap's buckles. */
const shirtBits = () =>
  geo('zib:shirtBits', () => {
    const P: Piece[] = [];
    for (let i = 0; i < 4; i++) {
      const y = -0.04 - i * 0.09;
      P.push({ g: new THREE.CylinderGeometry(0.014, 0.014, 0.008, 10), p: [0.015, y, -0.3 + Math.max(0, -y - 0.1) * 0.12 + (y > -0.1 ? 0.05 : 0)], r: [Math.PI / 2 - 0.2, 0, 0], c: '#fff8e8' });
    }
    // Pen in the pocket.
    P.push({ g: CYL(), p: [-0.13, -0.05, -0.255], r: [0.25, 0, 0.1], s: [0.008, 0.1, 0.008], c: '#2b5fd9' });
    P.push({ g: SPHERE_LO(), p: [-0.135, -0.002, -0.243], s: 0.01, c: '#c9ccd1' });
    return merge(P);
  });
const pocket = () => geo('zib:pocket', () => extrude(roundRect(0.11, 0.1, 0.015), 0.008, 0.003, { cyl: 0.28 }));
const collar = (side: number) =>
  geo(`zib:collar:${side}`, () => {
    const s = blob([[0, 0.05], [side * 0.11, 0.02], [side * 0.12, -0.06], [side * 0.02, -0.07]], 20);
    return extrude(s, 0.01, 0.004, { sphere: 0.22 });
  });
const sleeve = () => geo('zib:sleeve', () => revolve([[0.088, -0.2], [0.095, -0.15], [0.085, -0.02], [0.05, 0.04]], { segs: 18, n: 8 }));
const limb = (len: number, r: number) => geo(`zib:limb:${len}:${r}`, () => tube([[0, 0, 0], [0, -len * 0.5, -0.01], [0, -len, 0]], [r, r * 0.92, r * 0.9], { seg: 10, radial: 10 }));
/** Socks with two stripes and sandals with straps. */
const sockSandal = () =>
  geo('zib:sandal', () => {
    const P: Piece[] = [
      { g: tube([[0, -0.14, 0], [0, -0.38, 0]], 0.048, { seg: 4, radial: 14 }), c: '#fbf8f2' },
      { g: new THREE.TorusGeometry(0.049, 0.008, 5, 18), p: [0, -0.17, 0], r: [Math.PI / 2, 0, 0], c: '#e0303f' },
      { g: new THREE.TorusGeometry(0.049, 0.008, 5, 18), p: [0, -0.195, 0], r: [Math.PI / 2, 0, 0], c: '#2b5fd9' },
      { g: SPHERE(), p: [0, -0.4, -0.05], s: [0.075, 0.05, 0.13], c: '#fbf8f2' },
      { g: new RoundedBoxGeometry(0.16, 0.035, 0.3, 2, 0.015), p: [0, -0.445, -0.04], c: '#8a5a30' },
      { g: new THREE.BoxGeometry(0.165, 0.01, 0.305), p: [0, -0.46, -0.04], c: '#3a2a1c' },
    ];
    for (const z of [-0.12, -0.02]) P.push({ g: new THREE.TorusGeometry(0.08, 0.014, 5, 16, Math.PI), p: [0, -0.43, z], s: [0.95, 0.75, 1], c: '#6b4022' });
    P.push({ g: new THREE.TorusGeometry(0.052, 0.012, 5, 16), p: [0, -0.36, 0.0], r: [Math.PI / 2, 0, 0], c: '#6b4022' });
    P.push({ g: SPHERE_LO(), p: [0.05, -0.37, -0.02], s: 0.012, c: '#d8b45a' });
    return merge(P);
  });
/** The holiday camera and its strap over the shoulder. */
const camera = () =>
  geo('zib:camera', () => {
    const P: Piece[] = [];
    const strap: V3[] = [[-0.12, 0.07, -0.1], [-0.2, -0.06, -0.26], [-0.08, -0.17, -0.33], [0.1, -0.15, -0.33], [0.2, -0.02, -0.26], [0.13, 0.08, -0.05], [0, 0.1, 0.15], [-0.12, 0.07, -0.1]];
    P.push({ g: tube(strap, 0.008, { seg: 50, radial: 5, flat: 0.5 }), c: '#3a2a20' });
    P.push({ g: new RoundedBoxGeometry(0.17, 0.1, 0.06, 2, 0.015), p: [0, -0.2, -0.355], c: '#2a2a30' });
    P.push({ g: new RoundedBoxGeometry(0.17, 0.035, 0.062, 2, 0.01), p: [0, -0.145, -0.355], c: '#c9ccd1' });
    P.push({ g: new THREE.CylinderGeometry(0.035, 0.04, 0.05, 18), p: [0.01, -0.205, -0.4], r: [Math.PI / 2, 0, 0], c: '#15161c' });
    P.push({ g: new THREE.TorusGeometry(0.035, 0.007, 6, 18), p: [0.01, -0.205, -0.425], c: '#c9ccd1' });
    P.push({ g: new THREE.CylinderGeometry(0.028, 0.028, 0.004, 18), p: [0.01, -0.205, -0.424], r: [Math.PI / 2, 0, 0], c: '#3a5a8a' });
    P.push({ g: new RoundedBoxGeometry(0.04, 0.025, 0.02, 1, 0.006), p: [-0.055, -0.115, -0.355], c: '#f4f2ea' });
    P.push({ g: new THREE.CylinderGeometry(0.01, 0.01, 0.012, 10), p: [0.05, -0.122, -0.355], c: '#e0303f' });
    return merge(P);
  });
const cameraGlint = () => geo('zib:camGlint', () => merge([{ g: SPHERE_LO(), p: [0.0, -0.195, -0.428], s: [0.008, 0.008, 0.002] }, { g: SPHERE_LO(), p: [0.022, -0.215, -0.428], s: 0.0035 }]));
/** A wide grin with a tongue, and a unibrow over the eye. */
const faceBits = () =>
  geo('zib:face', () => {
    const P: Piece[] = [];
    const grin = blob([[-0.12, 0.03], [0, 0.0], [0.12, 0.03], [0.07, -0.04], [0, -0.06], [-0.07, -0.04]], 32);
    P.push({ g: extrude(grin, 0.01, 0.004, { sphere: 0.27 }), p: [0, -0.13, -0.252], r: [0.35, 0, 0], c: '#2a3a24' });
    P.push({ g: extrude(blob([[-0.045, -0.02], [0.045, -0.02], [0.03, -0.05], [-0.03, -0.05]], 16), 0.008, 0.004, { sphere: 0.27 }), p: [0, -0.131, -0.258], r: [0.35, 0, 0], c: '#e86d8a' });
    P.push({ g: tube([[-0.13, 0.25, -0.24], [0, 0.29, -0.28], [0.13, 0.25, -0.24]], [0.016, 0.022, 0.016], { seg: 12, radial: 8 }), c: '#3e8a44' });
    // Little nostril slits.
    for (const s of [-1, 1]) P.push({ g: SPHERE_LO(), p: [s * 0.03, -0.06, -0.295], s: [0.01, 0.005, 0.006], c: '#3e8a44' });
    return merge(P);
  });
const antenna = (side: number) =>
  geo(`zib:antenna:${side}`, () => tube([[0, 0, 0], [side * 0.03, 0.12, 0.02], [side * 0.09, 0.22, -0.02], [side * 0.11, 0.28, -0.04]], [0.022, 0.016, 0.013, 0.012], { seg: 14, radial: 8 }));

export function Zib({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.14, -0.48, 0]}>
          <G g={shortLeg()} c={KHAKI} map={clothTex()} />
          <G g={limb(0.4, 0.045)} c={GREEN} map={zibSkinTex()} />
          <G g={sockSandal()} vc />
        </group>
      ))}
      <G g={body()} c={SKIN} map={zibSkinTex()} />
      <G g={shirt()} c="#ffffff" map={shirtTex(accent)} side={THREE.DoubleSide} />
      <G g={shorts()} c={KHAKI} map={clothTex()} />
      <G g={pocket()} c={accent} map={clothTex()} p={[-0.12, -0.1, -0.262]} r={[0.2, 0.35, 0]} />
      <G g={collar(1)} c={accent} map={clothTex()} p={[0.0, 0.06, -0.16]} r={[0.7, 0, -0.1]} />
      <G g={collar(-1)} c={accent} map={clothTex()} p={[0.0, 0.06, -0.16]} r={[0.7, 0, 0.1]} />
      <G g={shirtBits()} vc shadow={false} />
      <G g={camera()} vc />
      <Shine g={cameraGlint()} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.34, -0.02, 0]}>
          <G g={sleeve()} c="#ffffff" map={shirtTex(accent)} />
          <G g={limb(0.36, 0.04)} c={GREEN} map={zibSkinTex()} />
          <group position={[0, -0.37, 0]}>
            <G g={handGeo({ w: 0.075, fingers: 3, side: side as 1 | -1, fist: side > 0, color: GREEN, tips: '#b6f0a8', thick: 0.3, len: 1.25 })} vc />
            {side > 0 && <group ref={rig.handR} position={gripOf(0.075)} />}
          </group>
        </group>
      ))}
      <G g={limb(0.14, 0.075)} c={GREEN} p={[0, 0.25, 0]} />
      <group ref={rig.head} position={[0, 0.46, 0]}>
        <G g={head()} c={SKIN} map={zibSkinTex()} />
        <ToyEye p={[0, 0.07, -0.25]} r={0.16} iris="#a34ad0" ir={0.6} pr={0.45} s={[1, 1, 0.75]} open={0.6} tilt={0} skin="#76d87a" lash="#2f5c33" />
        <G g={faceBits()} vc shadow={false} />
        <group ref={rig.spin}>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.12, 0.3, 0.02]}>
              <Wobble gain={0.05} k={70} d={4} max={0.9} sway={0.05}>
                <G g={antenna(side)} c={GREEN} />
                <G g={SPHERE_MID()} c="#ff9ae8" e="#ff40c0" ei={1.4} p={[side * 0.11, 0.3, -0.04]} s={0.05} />
                <Shine g={SPHERE_LO()} p={[side * 0.11 + 0.015, 0.32, -0.08]} s={0.012} />
              </Wobble>
            </group>
          ))}
        </group>
        <HeadGear hat={hat} face={face} fit={ZIB_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={ZIB_FIT} accent={accent} />
    </>
  );
}
