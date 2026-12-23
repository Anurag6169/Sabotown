import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BodyGear, HeadGear, type Fit } from './gear';
import type { ModelProps } from './parts';
import { G, Shine, ToyEye, Wobble, gripOf, handGeo } from './toysParts';
import { CONE, CYL, SPHERE, SPHERE_LO, SPHERE_MID, extrude, featherShape, geo, merge, profileAt, revolve, roundRect, smooth2, tube, type Piece, type V2, type V3 } from './toysGeo';
import { cactusTex, knitTex, leatherTex } from './toysTex';

// Spike: a cool cactus. A ribbed column with fuzzy areoles and clusters of spines along every rib,
// saguaro arms ending in stubby cactus mitts, cowboy boots with tooled leather, heels and spurs;
// chunky sunglasses, one raised brow and a smirk; a pink flower on top and a knitted scarf in the
// player's colour hiding where the head turns.

const RIBS = 8;
const GREEN = '#ffffff';

export const SPIKE_FIT: Fit = {
  hatY: 0.29,
  hatS: 1.1,
  eye: [0.09, -0.3, 0.1, 0.065],
  nose: [0.0, -0.31],
  mouth: [-0.06, -0.29],
  neck: [0.3, 0, 0.3],
  waist: [-0.4, 0, 0.32],
};

const rib = (u: number, _y: number, r: number) => r * (1 - 0.085 * (0.5 + 0.5 * Math.cos(u * Math.PI * 2 * RIBS)));

const BODY: V2[] = [
  [0, -0.6],
  [0.18, -0.59],
  [0.27, -0.52],
  [0.3, -0.36],
  [0.305, -0.05],
  [0.29, 0.18],
  [0.27, 0.32],
  [0.18, 0.4],
  [0, 0.42],
];
const HEAD: V2[] = [
  [0, -0.1],
  [0.2, -0.09],
  [0.272, 0.0],
  [0.282, 0.09],
  [0.25, 0.2],
  [0.16, 0.285],
  [0, 0.31],
];
const BODY_PTS = smooth2(BODY, 36);
const HEAD_PTS = smooth2(HEAD, 28);
const body = () => geo('spike:body', () => revolve(BODY, { segs: 64, n: 36, mod: rib }));
const head = () => geo('spike:head', () => revolve(HEAD, { segs: 64, n: 28, mod: rib }));

/** Spines: two or three at each areole along the crests, between y0 and y1. */
const spines = (key: string, pts: V2[], y0: number, y1: number, step: number) =>
  geo(`spike:spines:${key}`, () => {
    const P: Piece[] = [];
    for (let k = 0; k < RIBS; k++) {
      const a = ((k + 0.5) / RIBS) * Math.PI * 2;
      for (let y = y0 + (k % 2) * step * 0.5; y < y1; y += step) {
        const r = profileAt(pts, y);
        if (r < 0.05) continue;
        const base: V3 = [Math.sin(a) * r, y, Math.cos(a) * r];
        for (const [da, dy] of [[-0.5, 0.35], [0.5, 0.35], [0, -0.45]] as const) {
          const dir = new THREE.Vector3(Math.sin(a + da * 0.6), dy, Math.cos(a + da * 0.6)).normalize();
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          const e = new THREE.Euler().setFromQuaternion(q);
          P.push({ g: CONE(), p: [base[0] + dir.x * 0.03, base[1] + dir.y * 0.03, base[2] + dir.z * 0.03], r: [e.x, e.y, e.z], s: [0.006, 0.06, 0.006], c: '#f6f2d8' });
        }
      }
    }
    return merge(P);
  });

const scarfRing = () => geo('spike:scarf', () => new THREE.TorusGeometry(0.29, 0.065, 10, 36));
const scarfTail = () =>
  geo('spike:scarfTail', () => {
    const P: Piece[] = [{ g: tube([[0, 0, 0], [0.02, -0.12, -0.03], [0.05, -0.27, -0.02]], [0.055, 0.052, 0.05], { seg: 12, radial: 10, flat: 0.35 }) }];
    for (const x of [-0.03, -0.01, 0.01, 0.03]) P.push({ g: CYL(), p: [0.05 + x, -0.33, -0.02], s: [0.009, 0.07, 0.009] });
    P.push({ g: SPHERE(), p: [0, 0.01, -0.01], s: [0.065, 0.06, 0.05] });
    return merge(P);
  });

const arm = (side: number) =>
  geo(`spike:arm:${side}`, () => tube([[-side * 0.04, 0, 0], [side * 0.06, -0.03, 0], [side * 0.09, -0.12, 0], [side * 0.07, -0.29, 0]], [0.08, 0.078, 0.072, 0.066], { seg: 16, radial: 16 }));
const armSpines = (side: number) =>
  geo(`spike:armSpines:${side}`, () => {
    const P: Piece[] = [];
    for (const [y, a] of [[-0.06, 0.2], [-0.12, 1.6], [-0.18, 3.0], [-0.24, 4.4], [-0.15, 5.6], [-0.08, 2.4]] as const) {
      const dir = new THREE.Vector3(Math.sin(a), 0.3, Math.cos(a)).normalize();
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      P.push({ g: CONE(), p: [side * 0.08 + dir.x * 0.08, y, dir.z * 0.08], r: [e.x, e.y, e.z], s: [0.006, 0.055, 0.006], c: '#f6f2d8' });
    }
    return merge(P);
  });

/** Cowboy boots: shaft, pointed toe, heel, sole, pull tabs and a spur. */
const bootShaft = () => geo('spike:shaft', () => revolve([[0.074, -0.34], [0.078, -0.25], [0.088, -0.16], [0.095, -0.13]], { segs: 20, n: 8 }));
const bootFoot = () =>
  geo('spike:foot', () => {
    const P: Piece[] = [
      { g: SPHERE(), p: [0, -0.37, -0.03], s: [0.08, 0.055, 0.14], c: '#b07444' },
      { g: SPHERE(), p: [0, -0.375, -0.13], s: [0.06, 0.042, 0.1], c: '#b07444' },
      { g: CONE(), p: [0, -0.38, -0.235], r: [-Math.PI / 2, 0, 0], s: [0.035, 0.06, 0.028], c: '#b07444' },
      { g: new RoundedBoxGeometry(0.08, 0.06, 0.07, 2, 0.015), p: [0, -0.37, 0.07], c: '#4a2c18' },
      { g: new RoundedBoxGeometry(0.15, 0.018, 0.33, 2, 0.008), p: [0, -0.414, -0.08], c: '#3a2214' },
    ];
    for (const s of [-1, 1]) P.push({ g: new THREE.TorusGeometry(0.022, 0.008, 5, 12, Math.PI), p: [s * 0.065, -0.12, 0], r: [0, Math.PI / 2, 0], c: '#8a5530' });
    // Spur: a little star on a strap.
    P.push({ g: new THREE.TorusGeometry(0.075, 0.008, 5, 18, Math.PI), p: [0, -0.34, 0.0], r: [Math.PI / 2 + 0.2, 0, Math.PI], c: '#3a2214' });
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = i % 2 ? 0.012 : 0.028;
      if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    P.push({ g: extrude(star, 0.006, 0.002), p: [0, -0.35, 0.125], r: [0, Math.PI / 2, 0], c: '#e0c060' });
    return merge(P);
  });

/** Chunky sunglasses: thick frames, dark lenses, a bridge and arms back over the ribs. */
const shades = () =>
  geo('spike:shades', () => {
    const P: Piece[] = [];
    for (const s of [-1, 1]) {
      const rim = roundRect(0.16, 0.1, 0.035);
      rim.holes.push(new THREE.Path(roundRect(0.13, 0.072, 0.025).getPoints(6)));
      P.push({ g: extrude(rim, 0.022, 0.006, { cyl: 0.32 }), p: [s * 0.095, 0, 0], r: [0, s * 0.12, s * 0.04], c: '#15161a' });
      P.push({ g: extrude(roundRect(0.135, 0.076, 0.026), 0.008, 0.002, { cyl: 0.32 }), p: [s * 0.095, 0, 0.004], r: [0, s * 0.12, s * 0.04], c: '#20283a' });
      P.push({ g: new THREE.BoxGeometry(0.016, 0.02, 0.27), p: [s * 0.185, 0.02, 0.13], r: [0, -s * 0.12, 0], c: '#15161a' });
    }
    P.push({ g: tube([[-0.03, 0.02, 0.0], [0, 0.03, -0.01], [0.03, 0.02, 0.0]], 0.012, { seg: 6, radial: 6 }), c: '#15161a' });
    return merge(P);
  });
const shadeShine = () =>
  geo('spike:shadeShine', () =>
    merge([
      { g: new THREE.BoxGeometry(0.012, 0.06, 0.002), p: [0.07, 0.0, -0.016], r: [0, 0, -0.6] },
      { g: new THREE.BoxGeometry(0.006, 0.04, 0.002), p: [0.095, -0.006, -0.016], r: [0, 0, -0.6] },
      { g: new THREE.BoxGeometry(0.012, 0.06, 0.002), p: [-0.12, 0.0, -0.012], r: [0, 0, -0.6] },
    ]),
  );
/** Smirk, a dimple and one raised brow. */
const faceBits = (shaded: boolean) =>
  geo(`spike:face:${shaded}`, () => {
    const P: Piece[] = [];
    P.push({ g: tube([[-0.07, -0.045, -0.272], [0.0, -0.058, -0.283], [0.06, -0.04, -0.276], [0.085, -0.02, -0.266]], [0.009, 0.011, 0.01, 0.007], { seg: 14, radial: 6 }), c: '#173f1d' });
    P.push({ g: SPHERE_LO(), p: [0.098, -0.014, -0.262], s: [0.008, 0.012, 0.006], c: '#173f1d' });
    const by = shaded ? 0.17 : 0.17;
    P.push({ g: tube([[0.04, by - 0.005, -0.27], [0.095, by + 0.025, -0.27], [0.15, by + 0.015, -0.25]], [0.012, 0.015, 0.01], { seg: 10, radial: 6 }), c: '#173f1d' });
    if (!shaded) P.push({ g: tube([[-0.15, by - 0.025, -0.25], [-0.095, by - 0.015, -0.27], [-0.04, by - 0.02, -0.27]], [0.01, 0.015, 0.012], { seg: 10, radial: 6 }), c: '#173f1d' });
    return merge(P);
  });
/** The flower on top: two rings of pink petals, a yellow heart and stamens. */
const flower = () =>
  geo('spike:flower', () => {
    const P: Piece[] = [];
    const petal = extrude(featherShape(0.11, 0.07), 0.01, 0.004, { bendX: -0.12 });
    for (let i = 0; i < 7; i++) P.push({ g: petal, r: [-1.15, (i / 7) * Math.PI * 2, 0], c: '#ff6f9f' });
    const small = extrude(featherShape(0.08, 0.06), 0.01, 0.004, { bendX: -0.1 });
    for (let i = 0; i < 6; i++) P.push({ g: small, p: [0, 0.01, 0], r: [-0.7, (i / 6) * Math.PI * 2 + 0.3, 0], c: '#ffa3c2' });
    P.push({ g: SPHERE_MID(), p: [0, 0.03, 0], s: [0.035, 0.025, 0.035], c: '#ffd34d' });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      P.push({ g: CYL(), p: [Math.sin(a) * 0.018, 0.055, Math.cos(a) * 0.018], r: [Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4], s: [0.003, 0.04, 0.003], c: '#f4b400' });
    }
    return merge(P);
  });
export function Spike({ rig, accent, hat, face, outfit }: ModelProps) {
  // Picked shades or heart specs replace the built-in sunglasses, and then you see its eyes.
  const ownShades = face !== 'shades' && face !== 'hearts';
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.13, -0.5, 0]}>
          <G g={SPHERE_MID()} c="#4aa852" s={[0.08, 0.2, 0.08]} p={[0, -0.08, 0]} />
          <G g={bootShaft()} c="#b07444" map={leatherTex()} />
          <G g={bootFoot()} vc map={leatherTex()} />
        </group>
      ))}
      <G g={body()} c={GREEN} map={cactusTex(RIBS)} />
      <G g={spines('body', BODY_PTS, -0.5, 0.26, 0.1)} vc shadow={false} />
      <group position={[0, 0.3, 0]}>
        <G g={scarfRing()} c={accent} map={knitTex()} r={[Math.PI / 2, 0, 0]} s={[1, 1, 0.9]} />
        <Wobble p={[-0.15, -0.03, -0.24]} hang gain={0.025}>
          <G g={scarfTail()} c={accent} map={knitTex()} r={[0.2, 0, -0.1]} />
        </Wobble>
      </group>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.33, 0.02, 0]}>
          <G g={arm(side)} c={GREEN} map={cactusTex(RIBS)} />
          <G g={armSpines(side)} vc shadow={false} />
          <group position={[side * 0.07, -0.33, 0]}>
            <G g={handGeo({ w: 0.085, fingers: 3, side: side as 1 | -1, fist: side > 0, color: '#5cb864', tips: '#f6f2d8', thick: 0.42, len: 0.6 })} vc />
            {side > 0 && <group ref={rig.handR} position={gripOf(0.085)} />}
          </group>
        </group>
      ))}
      <group ref={rig.head} position={[0, 0.39, 0]}>
        <G g={head()} c={GREEN} map={cactusTex(RIBS)} />
        <G g={spines('head', HEAD_PTS, 0.02, 0.26, 0.09)} vc shadow={false} />
        {ownShades ? (
          <group position={[0, 0.09, -0.285]}>
            <G g={shades()} vc />
            <Shine g={shadeShine()} />
          </group>
        ) : (
          [-1, 1].map((s) => (
            <ToyEye key={s} p={[s * 0.1, 0.09, -0.22]} r={0.065} iris="#3a2a1a" ir={0.66} open={0.2} tilt={0.1} skin="#4aa852" lash="#173f1d" mirror={s < 0} look={[-0.15, 0]} />
          ))
        )}
        <G g={faceBits(ownShades)} vc shadow={false} />
        {hat === 'none' && (
          <Wobble p={[0.04, 0.295, 0.02]} r={[0.1, 0, -0.15]} gain={0.02}>
            <G g={flower()} vc s={1.6} />
          </Wobble>
        )}
        <HeadGear hat={hat} face={face} fit={SPIKE_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={SPIKE_FIT} accent={accent} />
    </>
  );
}
