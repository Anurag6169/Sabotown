import * as THREE from 'three';
import { BodyGear, HeadGear, type Fit } from './gear';
import type { ModelProps } from './parts';
import { G, Shine, ToyEye, Wobble, gripOf, handGeo } from './toysParts';
import { CONE, CYL, SPHERE, SPHERE_LO, SPHERE_MID, bump, extrude, featherShape, front, geo, merge, revolve, roundRect, smooth2, tube, type Piece, type V2, type V3 } from './toysGeo';
import { featherTex, knitTex, plushTex, scalyTex } from './toysTex';

// Clucky: a grown adult in a mascot chicken suit, and very serious about it. A plush body sewn
// from panels with a zip up the front, feathered wing sleeves with orange three-fingered costume
// gloves, scaly tights and chicken-foot slippers, a wagging tail fan, and a big mascot head
// whose open beak shows the wearer's eyes peering out. Scarf in the player's colour.

const WHITE = '#f7f3e8';
const ORANGE = '#f59a2c';
const RED = '#e5413a';
const CLAW = '#7a4a26';

export const CLUCKY_FIT: Fit = {
  hatY: 0.3,
  hatS: 1.08,
  eye: [0.08, -0.29, 0.11, 0.075],
  nose: [-0.01, -0.42],
  mouth: [-0.11, -0.33],
  neck: [0.33, 0, 0.22],
  waist: [-0.38, 0, 0.42],
};

const BODY: V2[] = [
  [0, -0.64],
  [0.17, -0.61],
  [0.31, -0.53],
  [0.4, -0.39],
  [0.445, -0.2],
  [0.435, -0.02],
  [0.38, 0.13],
  [0.29, 0.26],
  [0.2, 0.34],
  [0.0, 0.4],
];
const BODY_PTS = smooth2(BODY, 40);
/** The body's radius at a height, plus the breast's forward bulge at the front. */
const bodyR = (y: number) => {
  for (let i = 1; i < BODY_PTS.length; i++) {
    const [r1, y1] = BODY_PTS[i]!;
    const [r0, y0] = BODY_PTS[i - 1]!;
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0 || 1);
  }
  return 0;
};
const BULGE = (y: number) => 0.05 * bump(y, -0.08, 0.32);

const body = () => geo('clucky:body', () => revolve(BODY, { segs: 44, n: 40, mod: (u, y, r) => r + BULGE(y) * front(u) }));

/** Zip up the front: a track with teeth and a pull tab. */
const zip = () =>
  geo('clucky:zip', () => {
    const P: Piece[] = [];
    const pts: V3[] = [];
    for (let y = -0.5; y <= 0.26; y += 0.04) pts.push([0, y, -(bodyR(y) + BULGE(y)) - 0.004]);
    P.push({ g: tube(pts, 0.012, { seg: 30, radial: 6, flat: 0.4 }), c: '#d9d3c4' });
    for (let i = 1; i < pts.length - 1; i++) {
      const [, y, z] = pts[i]!;
      P.push({ g: SPHERE_LO(), p: [0, y, z - 0.004], s: [0.016, 0.007, 0.006], c: '#a9a497' });
    }
    const top = pts[pts.length - 2]!;
    P.push({ g: extrude(roundRect(0.03, 0.055, 0.01), 0.006, 0.003), p: [0, top[1] - 0.035, top[2] - 0.012], r: [0.25, 0, 0], c: '#b8b3a6' });
    P.push({ g: SPHERE_LO(), p: [0, top[1] - 0.005, top[2] - 0.008], s: [0.015, 0.012, 0.01], c: '#8d887c' });
    return merge(P);
  });

/** Two rows of fluffy breast feathers under the scarf. */
const ruff = () =>
  geo('clucky:ruff', () => {
    const P: Piece[] = [];
    for (let row = 0; row < 2; row++) {
      const y = 0.2 - row * 0.07;
      const n = 7 - row;
      for (let i = 0; i < n; i++) {
        const a = Math.PI + (i - (n - 1) / 2) * 0.3;
        const r = bodyR(y) + BULGE(y) * Math.max(0, -Math.cos(a)) + 0.01;
        P.push({
          g: extrude(featherShape(0.13, 0.08), 0.012, 0.006, { sphere: 0.4 }),
          p: [Math.sin(a) * r, y + 0.04, Math.cos(a) * r],
          r: [0, a + Math.PI, Math.PI],
          c: row ? '#f6f0e2' : '#ffffff',
        });
      }
    }
    return merge(P);
  });

/** Scarf: a knitted ring, with the knot at the front-right. */
const scarfRing = () => geo('clucky:scarf', () => new THREE.TorusGeometry(0.215, 0.06, 10, 32));
const scarfTail = () =>
  geo('clucky:scarfTail', () => {
    const P: Piece[] = [{ g: tube([[0, 0, 0], [0.01, -0.12, -0.04], [0.03, -0.26, -0.03]], [0.05, 0.048, 0.046], { seg: 12, radial: 10, flat: 0.35 }) }];
    for (const x of [-0.03, -0.01, 0.01, 0.03]) P.push({ g: CYL(), p: [0.03 + x, -0.32, -0.03], s: [0.008, 0.06, 0.008] });
    P.push({ g: SPHERE(), p: [0, 0.01, -0.01], s: [0.06, 0.055, 0.045] });
    return merge(P);
  });

/** The tail fan: long feathers splayed up and back. */
const tailFan = () =>
  geo('clucky:tail', () => {
    const P: Piece[] = [];
    [-0.8, -0.4, 0, 0.4, 0.8].forEach((a, i) => {
      const len = 0.44 - Math.abs(a) * 0.1;
      P.push({ g: extrude(featherShape(len, 0.14), 0.016, 0.006, { bendX: -0.6 }), r: [0.75 + Math.abs(a) * 0.2, 0, -a * 0.8], p: [0, 0, i % 2 ? 0.015 : 0], c: i % 2 ? '#ece3cf' : '#ffffff' });
    });
    return merge(P);
  });

/** Wing sleeve feathers along the back of the arm. */
const wingFeathers = (side: number) =>
  geo(`clucky:wing:${side}`, () => {
    const P: Piece[] = [];
    [0.04, -0.06, -0.16, -0.26].forEach((y, i) => {
      P.push({ g: extrude(featherShape(0.3 + i * 0.03, 0.15), 0.018, 0.006, { bendX: 0.9 }), p: [side * (0.06 + i * 0.006), y, 0.06], r: [Math.PI - 0.6 - i * 0.14, side * (Math.PI / 2 - 0.25), 0], c: i % 2 ? '#efe7d6' : '#ffffff' });
    });
    return merge(P);
  });
const sleeve = () => geo('clucky:sleeve', () => tube([[0, 0.02, 0], [0, -0.18, 0.005], [0, -0.36, 0]], [0.095, 0.085, 0.07], { seg: 12, radial: 14 }));
const cuffFluff = () => geo('clucky:cuff', () => merge([0, 1, 2, 3, 4, 5].map((i) => ({ g: SPHERE_MID(), p: [Math.sin(i * 1.05) * 0.06, 0, Math.cos(i * 1.05) * 0.06] as V3, s: [0.04, 0.035, 0.04] as V3 }))));

const leg = () => geo('clucky:leg', () => tube([[0, -0.02, 0], [0, -0.2, -0.01], [0, -0.36, 0]], [0.052, 0.045, 0.043], { seg: 10, radial: 12 }));
/** A chicken-foot slipper: a padded sole, three toes forward with claws, one behind. */
const foot = () =>
  geo('clucky:foot', () => {
    const P: Piece[] = [{ g: SPHERE(), p: [0, -0.37, -0.02], s: [0.085, 0.05, 0.1], c: ORANGE }];
    [-0.45, 0, 0.45].forEach((a) => {
      const d: V3 = [Math.sin(a), 0, -Math.cos(a)];
      const pts: V3[] = [
        [d[0] * 0.04, -0.37, -0.02 + d[2] * 0.04],
        [d[0] * 0.12, -0.39, -0.02 + d[2] * 0.12],
        [d[0] * 0.18, -0.41, -0.02 + d[2] * 0.18],
      ];
      P.push({ g: tube(pts, [0.04, 0.034, 0.028], { seg: 8, radial: 10 }), c: ORANGE });
      P.push({ g: CONE(), p: [d[0] * 0.215, -0.415, -0.02 + d[2] * 0.215], r: [-Math.PI / 2 - 0.3, -a, 0], s: [0.018, 0.05, 0.018], c: CLAW });
    });
    P.push({ g: tube([[0, -0.37, 0.02], [0, -0.4, 0.1]], [0.03, 0.022], { seg: 4, radial: 8 }), c: ORANGE });
    P.push({ g: CONE(), p: [0, -0.405, 0.125], r: [Math.PI / 2 + 0.3, 0, 0], s: [0.014, 0.035, 0.014], c: CLAW });
    // Elastic cuff at the ankle.
    P.push({ g: new THREE.TorusGeometry(0.055, 0.016, 6, 18), p: [0, -0.3, 0], r: [Math.PI / 2, 0, 0], c: '#f2e9d8' });
    return merge(P);
  });

const HEAD: V2[] = [
  [0, -0.26],
  [0.17, -0.24],
  [0.26, -0.13],
  [0.285, 0.02],
  [0.265, 0.15],
  [0.17, 0.255],
  [0.0, 0.285],
];
const head = () => geo('clucky:head', () => revolve(HEAD, { segs: 40, n: 32, mod: (u, y, r) => r + 0.02 * front(u) * bump(y, -0.05, 0.15) }));
/** Comb on top and wattle under the beak, one red piece. */
const combWattle = () =>
  geo('clucky:comb', () =>
    merge([
      { g: SPHERE_MID(), p: [0, 0.27, -0.13], s: [0.035, 0.06, 0.055] },
      { g: SPHERE_MID(), p: [0, 0.32, -0.05], s: [0.04, 0.08, 0.065] },
      { g: SPHERE_MID(), p: [0, 0.33, 0.05], s: [0.04, 0.085, 0.065] },
      { g: SPHERE_MID(), p: [0, 0.3, 0.14], s: [0.036, 0.065, 0.055] },
      { g: SPHERE_MID(), p: [0, 0.27, 0.0], s: [0.05, 0.05, 0.16] },
      { g: SPHERE_MID(), p: [-0.028, -0.16, -0.24], s: [0.04, 0.065, 0.035] },
      { g: SPHERE_MID(), p: [0.028, -0.155, -0.24], s: [0.04, 0.07, 0.035] },
    ]),
  );
const BEAK: V2[] = [
  [0.0, -0.01],
  [0.085, 0.0],
  [0.08, 0.05],
  [0.05, 0.12],
  [0.015, 0.17],
  [0, 0.175],
];
const beakUpper = () => geo('clucky:beakU', () => revolve(BEAK, { segs: 22, n: 14, mod: (u, y, r) => r * (1 + 0.15 * Math.cos(u * Math.PI * 4)) }));
const beakLower = () => geo('clucky:beakL', () => revolve([[0, -0.01], [0.065, 0], [0.055, 0.06], [0.02, 0.11], [0, 0.115]], { segs: 18, n: 10 }));
/** The dark mouth of the mascot head, and the wearer's tired eyes peering out of it. */
const peek = () =>
  geo('clucky:peek', () =>
    merge([
      { g: SPHERE(), s: [0.07, 0.045, 0.03], c: '#1d1416' },
      { g: SPHERE_LO(), p: [-0.024, 0.004, -0.024], s: [0.012, 0.009, 0.006], c: '#f3efe8' },
      { g: SPHERE_LO(), p: [0.024, 0.004, -0.024], s: [0.012, 0.009, 0.006], c: '#f3efe8' },
      { g: SPHERE_LO(), p: [-0.022, 0.003, -0.029], s: [0.005, 0.005, 0.003], c: '#2a1d16' },
      { g: SPHERE_LO(), p: [0.026, 0.003, -0.029], s: [0.005, 0.005, 0.003], c: '#2a1d16' },
      { g: CYL(), p: [-0.024, 0.016, -0.026], r: [0, 0, Math.PI / 2 + 0.25], s: [0.003, 0.02, 0.003], c: '#3a2a20' },
      { g: CYL(), p: [0.024, 0.016, -0.026], r: [0, 0, Math.PI / 2 - 0.25], s: [0.003, 0.02, 0.003], c: '#3a2a20' },
    ]),
  );
const peekGlints = () => geo('clucky:peekGlints', () => merge([{ g: SPHERE_LO(), p: [-0.02, 0.007, -0.03], s: 0.0025 }, { g: SPHERE_LO(), p: [0.028, 0.007, -0.03], s: 0.0025 }]));
/** Stern felt eyebrows, glued on at an angle. */
const brows = () =>
  geo('clucky:brows', () => {
    const brow = (m: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(-0.06 * m, -0.012);
      shape.quadraticCurveTo(0, 0.02, 0.065 * m, 0.016);
      shape.lineTo(0.06 * m, -0.012);
      shape.quadraticCurveTo(0, 0.0, -0.06 * m, -0.012);
      // Mirrored shapes wind the other way: keep them counter-clockwise for outward faces.
      return extrude(m < 0 ? new THREE.Shape(shape.getPoints(16).reverse()) : shape, 0.02, 0.006, { sphere: 0.3 });
    };
    return merge([
      { g: brow(1), p: [0.105, 0.185, -0.255], r: [0.15, -0.35, 0.32], c: '#4a3426' },
      { g: brow(-1), p: [-0.105, 0.185, -0.255], r: [0.15, 0.35, -0.32], c: '#4a3426' },
    ]);
  });

export function Clucky({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      {/* Legs: scaly orange tights, fluffy tops and chicken-foot slippers. */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.15, -0.5, 0]}>
          <G g={leg()} c={ORANGE} map={scalyTex()} />
          <G g={foot()} vc />
          <G g={SPHERE()} c={WHITE} s={[0.12, 0.1, 0.12]} p={[0, -0.03, 0]} f />
        </group>
      ))}
      <G g={body()} c="#ffffff" map={plushTex()} f />
      <G g={ruff()} vc map={featherTex()} f />
      <G g={zip()} vc shadow={false} />
      {/* Scarf in the player's colour, its loose end swinging. */}
      <group position={[0, 0.33, 0]}>
        <G g={scarfRing()} c={accent} map={knitTex()} r={[Math.PI / 2, 0, 0]} s={[1, 1, 0.9]} />
        <Wobble p={[0.11, -0.03, -0.27]} hang gain={0.025}>
          <G g={scarfTail()} c={accent} map={knitTex()} r={[0.15, 0, 0.15]} />
        </Wobble>
      </group>
      {/* Wings: feathered sleeves ending in orange three-fingered costume gloves. */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.47, 0.12, 0]}>
          <G g={sleeve()} c={WHITE} map={plushTex()} f />
          <G g={wingFeathers(side)} vc map={featherTex()} f />
          <G g={cuffFluff()} c="#ffffff" p={[0, -0.37, 0]} f />
          <group position={[0, -0.39, 0]}>
            <G g={handGeo({ w: 0.085, fingers: 3, side: side as 1 | -1, fist: side > 0, color: ORANGE, tips: '#e07e18', thick: 0.33 })} vc />
            {side > 0 && <group ref={rig.handR} position={gripOf(0.085)} />}
          </group>
        </group>
      ))}
      <group ref={rig.tail} position={[0, -0.28, 0.37]}>
        <Wobble gain={0.02}>
          <G g={tailFan()} vc map={featherTex()} f />
        </Wobble>
      </group>
      {/* The mascot head. */}
      <group ref={rig.head} position={[0, 0.6, 0]}>
        <G g={head()} c="#ffffff" map={plushTex()} f />
        <Wobble gain={0.012} k={220}>
          <G g={combWattle()} c={RED} f />
        </Wobble>
        <group position={[0, -0.02, -0.235]}>
          <G g={beakUpper()} c="#ffab33" r={[-Math.PI / 2 + 0.18, 0, 0]} s={[1.3, 1.3, 0.75]} />
          <G g={beakLower()} c="#f08d1e" p={[0, -0.085, 0.0]} r={[-Math.PI / 2 - 0.5, 0, 0]} s={[1.15, 1.2, 0.55]} />
          <group position={[0, -0.06, -0.035]} scale={1.3}>
            <G g={peek()} vc shadow={false} />
            <Shine g={peekGlints()} />
          </group>
        </group>
        <ToyEye p={[0.11, 0.08, -0.2]} r={0.08} iris="#5a3a1a" ir={0.55} pr={0.55} open={0.45} tilt={0.3} skin={WHITE} />
        <ToyEye p={[-0.11, 0.08, -0.2]} r={0.08} iris="#5a3a1a" ir={0.55} pr={0.55} open={0.45} tilt={0.3} skin={WHITE} mirror />
        <G g={brows()} vc shadow={false} />
        <HeadGear hat={hat} face={face} fit={CLUCKY_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={CLUCKY_FIT} accent={accent} />
    </>
  );
}
