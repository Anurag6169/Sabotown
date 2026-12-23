import type { ReactNode } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { FaceId, HatId, OutfitId } from '@sabotown/shared';
import { Toon } from '../../scene/toon';
import { FurZone, type Rig, type V3 } from './parts';
import { G, Shine } from './toysParts';
import { BOX, CONE, CYL, OCTA, SPHERE, SPHERE_LO, SPHERE_MID, blob, bump, extrude, geo, merge, revolve, roundRect, scaleUV, surface, tube, type Piece } from './toysGeo';
import { clothTex, dotsTex, ermineTex, feltTex, knitTex, partyTex, ringStripeTex } from './toysTex';

// What players wear on top of their character (docs/features/characters/design.md rule 2):
// a hat, something on the face and an outfit. Every character says where these go with a Fit,
// so one set of pieces dresses eighteen very different bodies. The pieces are sculpted like the
// characters (revolved shapes, bevelled flat parts, painted felt, knit, fur and gold) from the
// shared kit in toysGeo.ts / toysTex.ts, built once and shared.

/** Where gear sits on a character. Head points are in its head group; body points in its body. */
export interface Fit {
  /** Top of the head, and how big hats are drawn there. */
  hatY: number;
  hatS?: number;
  /** Eyes: height, the z just in front of them, half their spacing, and their radius. */
  eye: [y: number, z: number, x: number, r: number];
  /** Tip of the nose (or where one would be). */
  nose: [y: number, z: number];
  /** Under the nose, where a moustache goes. */
  mouth: [y: number, z: number];
  /** Neck: height, centre z and radius of a ring that fits around it. */
  neck: [y: number, z: number, r: number];
  /** Waist: the same, around the hips. */
  waist: [y: number, z: number, r: number];
  /** Outfits the character already has built in; picking one changes nothing. */
  own?: readonly OutfitId[];
  /** Optional: moves hats forward (-) or back (+) on the head, m. */
  hatZ?: number;
}

const DOUBLE = THREE.DoubleSide;
const GOLD = '#ffc93b';

// ------------------------------------------------------------------ hats

const partyCone = () => geo('hat:party', () => revolve([[0.125, 0], [0.11, 0.08], [0.06, 0.2], [0.008, 0.3], [0, 0.302]], { segs: 32, n: 12 }));
const partyTrim = () =>
  geo('hat:partyTrim', () => {
    const P: Piece[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      P.push({ g: SPHERE_LO(), p: [Math.sin(a) * 0.125, 0.005, Math.cos(a) * 0.125], s: [0.028, 0.02, 0.028], c: i % 2 ? '#ffffff' : '#ffe066' });
    }
    const colors = ['#ff5a8a', '#ffe066', '#5ad1ff', '#ffffff', '#7ee081'];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      P.push({ g: SPHERE_LO(), p: [Math.sin(a) * 0.025, 0.31 + (i % 3) * 0.015, Math.cos(a) * 0.025], s: [0.03, 0.04, 0.03], r: [a, 0, a * 0.5], c: colors[i % colors.length]! });
    }
    return merge(P);
  });

const capDome = () => geo('hat:capDome', () => new THREE.SphereGeometry(0.205, 30, 10, 0, Math.PI * 2, 0, Math.PI / 2));
const capPeak = () =>
  geo('hat:capPeak', () => {
    const s = blob([[-0.11, 0], [0, 0.0], [0.11, 0], [0.08, -0.1], [0, -0.13], [-0.08, -0.1]], 24);
    const g = extrude(s, 0.012, 0.005);
    g.rotateX(Math.PI / 2);
    return g;
  });
const propHub = () =>
  geo('hat:propHub', () =>
    merge([
      { g: CYL(), p: [0, 0.25, 0], s: [0.012, 0.1, 0.012], c: '#3a3a44' },
      { g: SPHERE_MID(), p: [0, 0.2, 0], s: [0.03, 0.02, 0.03], c: '#ffe066' },
    ]),
  );
const propBlades = () =>
  geo('hat:propBlades', () => {
    const blade = extrude(blob([[0, -0.02], [0.08, -0.035], [0.2, -0.03], [0.22, 0], [0.2, 0.03], [0.08, 0.035], [0, 0.02]], 24), 0.012, 0.004);
    blade.rotateX(Math.PI / 2);
    return merge([
      { g: blade, r: [0, 0, 0.25], c: '#ff4d4d' },
      { g: blade, r: [0, Math.PI, 0.25], c: '#4da3ff' },
      { g: SPHERE_MID(), s: 0.03, c: '#ffe066' },
    ]);
  });

const topBrim = () =>
  geo('hat:topBrim', () =>
    revolve(
      [
        [0.14, 0.008],
        [0.2, 0.0],
        [0.245, 0.006],
        [0.262, 0.02],
        [0.25, 0.03],
        [0.2, 0.022],
        [0.14, 0.03],
      ],
      { segs: 40, n: 14, lift: (u, r) => Math.max(0, r - 0.17) * 0.6 * Math.sin(u * Math.PI * 2) ** 2 },
    ),
  );
const topCrown = () =>
  geo('hat:topCrown', () =>
    revolve(
      [
        [0.148, 0.0],
        [0.15, 0.12],
        [0.143, 0.22],
        [0.152, 0.33],
        [0.148, 0.345],
        [0.1, 0.35],
        [0, 0.352],
      ],
      { segs: 36, n: 16, mod: (u, y, r) => r - 0.012 * bump(u, 0.5, 0.08) * bump(y, 0.28, 0.1) },
    ),
  );
const topBand = () => geo('hat:topBand', () => revolve([[0.154, 0.02], [0.156, 0.05], [0.153, 0.085]], { segs: 36, n: 4 }));
const topBits = () =>
  geo('hat:topBits', () =>
    merge([
      { g: new RoundedBoxGeometry(0.065, 0.09, 0.006, 1, 0.006), p: [0.09, 0.09, -0.135], r: [0, 0.55, 0.25], c: '#ffffff' },
      { g: SPHERE_LO(), p: [0.088, 0.1, -0.142], s: [0.012, 0.014, 0.004], r: [0, 0.55, 0], c: '#e0303f' },
      { g: new RoundedBoxGeometry(0.035, 0.04, 0.012, 1, 0.004), p: [-0.135, 0.055, -0.08], r: [0, -1, 0], c: '#d8b45a' },
    ]),
  );

const trafficCone = () => geo('hat:cone', () => revolve([[0.16, 0.03], [0.14, 0.12], [0.1, 0.26], [0.06, 0.4], [0.04, 0.44], [0, 0.445]], { segs: 28, n: 12 }));
const coneBands = () =>
  geo('hat:coneBands', () =>
    merge([
      { g: revolve([[0.123, 0.18], [0.106, 0.24]], { segs: 28, n: 2 }), c: '#ffffff' },
      { g: revolve([[0.086, 0.31], [0.072, 0.36]], { segs: 28, n: 2 }), c: '#ffffff' },
      { g: new RoundedBoxGeometry(0.36, 0.045, 0.36, 2, 0.015), p: [0, 0.015, 0], c: '#ff7a1a' },
      { g: SPHERE_LO(), p: [0.09, 0.1, -0.1], s: [0.03, 0.015, 0.01], r: [0, 0.7, 0.3], c: '#9a5a2a' },
    ]),
  );

/** The crown's band: six rounded points, wrapped all the way round. */
const crownBand = () =>
  geo('hat:crown', () => {
    const R = 0.17;
    const W = Math.PI * 2 * R;
    const s = new THREE.Shape();
    s.moveTo(-W / 2, 0);
    s.lineTo(W / 2, 0);
    s.lineTo(W / 2, 0.08);
    for (let i = 6; i > 0; i--) {
      const x1 = -W / 2 + (i / 6) * W;
      const xm = x1 - W / 12;
      s.lineTo(x1, 0.08);
      s.quadraticCurveTo(xm + W / 24, 0.12, xm, 0.17);
      s.quadraticCurveTo(xm - W / 24, 0.12, x1 - W / 6, 0.08);
    }
    s.lineTo(-W / 2, 0);
    return extrude(s, 0.012, 0.004, { cyl: R, curve: 4 });
  });
const crownJewels = () =>
  geo('hat:jewels', () => {
    const P: Piece[] = [];
    const gem = new THREE.IcosahedronGeometry(1, 0);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + (i / 6) * Math.PI * 2 + Math.PI / 6;
      P.push({ g: SPHERE_LO(), p: [Math.sin(a) * 0.17, 0.235, Math.cos(a) * 0.17 + 0.17], s: 0.02, c: '#fff1b0' });
    }
    const gems: [number, string][] = [[0, '#ff2f55'], [-0.75, '#2f7bff'], [0.75, '#22c46a'], [Math.PI, '#b04ad6']];
    for (const [a, c] of gems) P.push({ g: gem, p: [Math.sin(a) * 0.183, 0.1, -Math.cos(a) * 0.183 + 0.17], s: a === 0 ? 0.03 : 0.022, c });
    return merge(P);
  });
const crownFur = () => geo('hat:crownFur', () => new THREE.TorusGeometry(0.175, 0.035, 10, 36));
const crownCap = () => geo('hat:crownCap', () => new THREE.SphereGeometry(0.158, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2));

const earBand = () => geo('hat:earBand', () => new THREE.TorusGeometry(0.21, 0.016, 6, 24, Math.PI));
const ears = () =>
  geo('hat:ears', () => {
    const outer = extrude(blob([[-0.08, 0], [0.08, 0], [0.02, 0.14], [0, 0.16], [-0.02, 0.14]], 24), 0.03, 0.01);
    const inner = extrude(blob([[-0.045, 0.015], [0.045, 0.015], [0.01, 0.1], [-0.01, 0.1]], 20), 0.01, 0.004);
    const P: Piece[] = [];
    for (const s of [-1, 1]) {
      P.push({ g: outer, p: [s * 0.13, 0.03, 0], r: [0, 0, -s * 0.3], c: '#2b2b33' });
      P.push({ g: inner, p: [s * 0.13 + s * 0.004, 0.035, -0.018], r: [0, 0, -s * 0.3], c: '#ff9ec7' });
    }
    return merge(P);
  });

const beanie = () => geo('hat:beanie', () => scaleUV(revolve([[0.212, 0], [0.214, 0.08], [0.19, 0.18], [0.12, 0.255], [0, 0.275]], { segs: 32, n: 14 }), 3, 1.4));
const beanieCuff = () => geo('hat:beanieCuff', () => scaleUV(revolve([[0.214, -0.02], [0.232, 0.0], [0.236, 0.04], [0.228, 0.075], [0.21, 0.08]], { segs: 32, n: 8 }), 3, 0.5));
const pompom = () =>
  geo('hat:pompom', () => merge(Array.from({ length: 7 }, (_, i) => ({ g: SPHERE_MID(), p: [Math.sin(i * 2.4) * 0.03, Math.cos(i * 1.7) * 0.025, Math.cos(i * 2.4) * 0.03] as V3, s: 0.045 }))));

const cowBrim = () =>
  geo('hat:cowBrim', () =>
    revolve(
      [
        [0.13, 0.01],
        [0.2, 0.0],
        [0.27, 0.01],
        [0.29, 0.03],
        [0.275, 0.04],
        [0.2, 0.022],
        [0.13, 0.03],
      ],
      { segs: 44, n: 14, sz: 0.88, lift: (u, r) => Math.max(0, r - 0.17) * 1.3 * Math.sin(u * Math.PI * 2) ** 2 - Math.max(0, r - 0.2) * 0.25 * Math.cos(u * Math.PI * 2) ** 2 },
    ),
  );
const cowCrown = () =>
  geo('hat:cowCrown', () =>
    revolve(
      [
        [0.14, 0.0],
        [0.148, 0.1],
        [0.13, 0.18],
        [0.09, 0.205],
        [0, 0.19],
      ],
      { segs: 36, n: 14, sz: 0.86, mod: (u, y, r) => r * (1 - 0.18 * Math.max(0, -Math.cos(u * Math.PI * 2)) ** 3 * bump(y, 0.17, 0.09)) },
    ),
  );
const cowBand = () =>
  geo('hat:cowBand', () => {
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 ? 0.011 : 0.024;
      if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    return merge([
      { g: revolve([[0.15, 0.02], [0.151, 0.045]], { segs: 36, n: 2, sz: 0.86 }), c: '#ffffff' },
      { g: extrude(star, 0.006, 0.002), p: [0.05, 0.035, -0.128], r: [0, 0.35, 0], c: '#e8ecf1' },
    ]);
  });
const cowStitch = () =>
  geo('hat:cowStitch', () => {
    const P: Piece[] = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = 0.255;
      const lift = (r - 0.17) * 1.3 * Math.sin(a) ** 2 - (r - 0.2) * 0.25 * Math.cos(a) ** 2;
      P.push({ g: BOX(), p: [Math.sin(a) * r, 0.033 + lift, Math.cos(a) * r * 0.88], r: [0, a, 0], s: [0.012, 0.004, 0.004], c: '#e8d2a8' });
    }
    return merge(P);
  });

const halo = () => geo('hat:halo', () => new THREE.TorusGeometry(0.17, 0.026, 10, 40));
const sparkles = () =>
  geo('hat:sparkles', () => {
    const o = new THREE.OctahedronGeometry(1, 0);
    return merge([0, 2.1, 4.2].map((a) => ({ g: o, p: [Math.sin(a) * 0.2, 0.03, Math.cos(a) * 0.2] as V3, s: [0.012, 0.03, 0.012] as V3 })));
  });

export function Hat({ hat, fit, accent, rig }: { hat: HatId; fit: Fit; accent: string; rig: Rig }): ReactNode {
  const y = fit.hatY;
  const s = fit.hatS ?? 1;
  const at = (children: ReactNode, r?: V3) => (
    <group position={[0, y, fit.hatZ ?? 0]} rotation={r} scale={s}>
      {children}
    </group>
  );
  switch (hat) {
    case 'party':
      return at(
        <>
          <G g={partyCone()} c="#ffffff" map={partyTex(accent)} />
          <G g={partyTrim()} vc f shadow={false} />
        </>,
        [0, 0, 0.2],
      );
    case 'propeller':
      return at(
        <group position={[0, -0.04, 0]}>
          <G g={capDome()} c="#ffffff" map={ringStripeTex(accent, '#ffe066', 6)} />
          <G g={capPeak()} c={accent} map={clothTex()} p={[0, 0.005, -0.19]} r={[-0.12, 0, 0]} />
          <G g={propHub()} vc />
          <group ref={rig.spin} position={[0, 0.3, 0]}>
            <G g={propBlades()} vc />
          </group>
        </group>,
      );
    case 'tophat':
      return at(
        <>
          <G g={topBrim()} c="#2a2a33" map={feltTex()} />
          <G g={topCrown()} c="#2a2a33" map={feltTex()} />
          <G g={topBand()} c={accent} map={clothTex()} />
          <G g={topBits()} vc shadow={false} />
        </>,
        [0.1, 0, -0.1],
      );
    case 'cone':
      return at(
        <>
          <G g={trafficCone()} c="#ff7a1a" />
          <G g={coneBands()} vc />
        </>,
        [0, 0, -0.12],
      );
    case 'crown':
      return at(
        <>
          <G g={crownCap()} c={accent} p={[0, 0.02, 0]} s={[1, 0.7, 1]} f />
          <G g={crownBand()} c={GOLD} p={[0, 0.03, -0.17]} />
          <G g={crownJewels()} vc p={[0, 0, -0.17]} e="#331a00" ei={0.4} shadow={false} />
          <G g={crownFur()} c="#ffffff" map={ermineTex()} p={[0, 0.03, 0]} r={[Math.PI / 2, 0, 0]} f />
        </>,
      );
    case 'catears':
      return at(
        <>
          <G g={earBand()} c={accent} p={[0, -0.12, 0]} />
          <G g={ears()} vc />
        </>,
      );
    case 'beanie':
      return at(
        <group position={[0, -0.06, 0]}>
          <G g={beanie()} c={accent} map={knitTex()} s={[1, 1.1, 1]} />
          <G g={beanieCuff()} c={accent} map={knitTex()} />
          <G g={pompom()} c="#f4efe6" p={[0, 0.31, 0]} f />
        </group>,
        [0.05, 0, 0.12],
      );
    case 'cowboy':
      return at(
        <>
          <G g={cowBrim()} c="#9a6634" map={feltTex()} />
          <G g={cowCrown()} c="#a8703a" map={feltTex()} />
          <G g={cowBand()} vc c={accent} />
          <G g={cowStitch()} vc shadow={false} />
        </>,
        [-0.05, 0, 0.06],
      );
    case 'halo':
      return at(
        <group position={[0, 0.16, 0]} rotation={[Math.PI / 2 - 0.4, 0, 0]}>
          <G g={halo()} c="#ffe27a" e="#ffb800" ei={1.4} shadow={false} />
          <G g={sparkles()} c="#fff6c8" e="#fff0a0" ei={2} r={[-Math.PI / 2, 0, 0]} shadow={false} />
        </group>,
      );
    default:
      return null;
  }
}

// ------------------------------------------------------------------ face

const q = (x: number) => Math.round(x * 200) / 200;

/** Sunglasses or heart specs sized to the eyes: frames, lenses, bridge and arms. */
const specs = (hearts: boolean, L: number, ex: number) =>
  geo(`face:specs:${hearts}:${q(L)}:${q(ex)}`, () => {
    const P: Piece[] = [];
    const frame = hearts ? '#ff4f8b' : '#121419';
    const lensC = hearts ? '#ff8fb5' : '#1c2433';
    const sides = ex > 0 ? [-1, 1] : [0];
    const wide = ex > 0 ? 1 : hearts ? 0.8 : 1.3;
    for (const side of sides) {
      const x = side * ex;
      if (hearts) {
        const heart = (k: number) => {
          const sh = new THREE.Shape();
          sh.moveTo(0, -0.42 * k);
          sh.bezierCurveTo(0.5 * k, -0.05 * k, 0.55 * k, 0.4 * k, 0.25 * k, 0.42 * k);
          sh.bezierCurveTo(0.08 * k, 0.43 * k, 0, 0.3 * k, 0, 0.22 * k);
          sh.bezierCurveTo(0, 0.3 * k, -0.08 * k, 0.43 * k, -0.25 * k, 0.42 * k);
          sh.bezierCurveTo(-0.55 * k, 0.4 * k, -0.5 * k, -0.05 * k, 0, -0.42 * k);
          return sh;
        };
        const outer = heart(L * wide * 1.05);
        outer.holes.push(new THREE.Path(heart(L * wide * 0.8).getPoints(10).reverse()));
        P.push({ g: extrude(outer, 0.02, 0.006, { curve: 8 }), p: [x, 0, 0], c: frame });
        P.push({ g: extrude(heart(L * wide * 0.82), 0.006, 0.002, { curve: 8 }), p: [x, 0, 0.004], c: lensC });
      } else {
        const rim = roundRect(L * wide * 1.05, L * 0.78, L * 0.28);
        rim.holes.push(new THREE.Path(roundRect(L * wide * 0.86, L * 0.6, L * 0.2).getPoints(6).reverse()));
        P.push({ g: extrude(rim, 0.02, 0.006), p: [x, 0, 0], c: frame });
        P.push({ g: extrude(roundRect(L * wide * 0.88, L * 0.62, L * 0.2), 0.006, 0.002), p: [x, 0, 0.004], c: lensC });
      }
    }
    const bridge = 2 * ex - L * 1.05;
    if (ex > 0 && bridge > 0) P.push({ g: tube([[-bridge / 2 - 0.01, L * 0.12, 0], [0, L * 0.2, -0.005], [bridge / 2 + 0.01, L * 0.12, 0]], 0.01, { seg: 6, radial: 6 }), c: frame });
    for (const side of [-1, 1]) {
      const x = side * (ex + L * wide * 0.52);
      P.push({ g: new THREE.BoxGeometry(0.014, 0.02, 0.24), p: [x, L * 0.15, 0.12], c: frame });
    }
    return merge(P);
  });
const specShine = (L: number, ex: number) =>
  geo(`face:specShine:${q(L)}:${q(ex)}`, () =>
    merge(
      (ex > 0 ? [-1, 1] : [0]).flatMap((side) => [
        { g: new THREE.BoxGeometry(L * 0.1, L * 0.42, 0.002), p: [side * ex - L * 0.22, L * 0.05, -0.014] as V3, r: [0, 0, -0.55] as V3 },
        { g: new THREE.BoxGeometry(L * 0.05, L * 0.26, 0.002), p: [side * ex - L * 0.08, L * 0.02, -0.014] as V3, r: [0, 0, -0.55] as V3 },
      ]),
    ),
  );
const monocle = (r: number) =>
  geo(`face:monocle:${q(r)}`, () => {
    const pts: V3[] = [];
    for (let i = 0; i <= 8; i++) pts.push([r * 1.15 + i * 0.012, -r * 1.1 - i * 0.04 - Math.sin(i * 0.5) * 0.01, 0.01 + i * 0.016]);
    return merge([
      { g: new THREE.TorusGeometry(r * 1.2, 0.011, 8, 28), c: '#e0b440' },
      { g: tube(pts, 0.004, { seg: 24, radial: 4 }), c: '#e0b440' },
      { g: SPHERE_LO(), p: [r * 1.2, -r * 0.0, 0], s: 0.012, c: '#c99a2a' },
    ]);
  });
const moustache = () =>
  geo('face:moustache', () => {
    const P: Piece[] = [];
    for (const s of [-1, 1]) {
      P.push({
        g: tube([[s * 0.008, 0.005, 0], [s * 0.05, -0.008, -0.004], [s * 0.1, -0.005, 0.0], [s * 0.135, 0.025, 0.005], [s * 0.12, 0.05, 0.008], [s * 0.1, 0.035, 0.008]], [0.03, 0.034, 0.024, 0.014, 0.009, 0.006], { seg: 24, radial: 10 }),
        c: '#3b2416',
      });
    }
    return merge(P);
  });

export function Face({ face, fit }: { face: FaceId; fit: Fit }): ReactNode {
  const [ey, ez, ex, er] = fit.eye;
  const L = Math.max(er * 2.5, 0.12);
  switch (face) {
    case 'shades':
    case 'hearts':
      return (
        <group position={[0, ey, ez]}>
          <G g={specs(face === 'hearts', L, ex)} vc shadow={false} />
          <Shine g={specShine(L, ex)} />
        </group>
      );
    case 'monocle':
      return (
        <group position={[ex, ey, ez - 0.005]}>
          <G g={monocle(er)} vc shadow={false} />
          <mesh>
            <circleGeometry args={[er * 1.2, 24]} />
            <meshBasicMaterial color="#cfefff" transparent opacity={0.28} />
          </mesh>
          <Shine g={SPHERE_LO()} p={[er * 0.5, er * 0.5, -0.01]} s={[er * 0.22, er * 0.12, 0.002]} r={[0, 0, 0.7]} />
        </group>
      );
    case 'moustache': {
      const [my, mz] = fit.mouth;
      return <G g={moustache()} vc f p={[0, my, mz - 0.02]} shadow={false} />;
    }
    case 'clown': {
      const [ny, nz] = fit.nose;
      return (
        <group position={[0, ny, nz - 0.03]}>
          <G g={SPHERE()} c="#ff2a2a" e="#ff1010" ei={0.25} s={0.062} shadow={false} />
          <Shine g={SPHERE_LO()} p={[0.022, 0.024, -0.05]} s={[0.016, 0.011, 0.006]} />
          <Shine g={SPHERE_LO()} p={[-0.02, -0.022, -0.054]} s={0.005} />
        </group>
      );
    }
    default:
      return null;
  }
}

/** Hat and face gear, inside a character's head group. */
export function HeadGear({ hat, face, fit, accent, rig }: { hat: HatId; face: FaceId; fit: Fit; accent: string; rig: Rig }) {
  return (
    <FurZone.Provider value={false}>
      <Hat hat={hat} fit={fit} accent={accent} rig={rig} />
      <Face face={face} fit={fit} />
    </FurZone.Provider>
  );
}

// ------------------------------------------------------------------ outfits

/** An open cylinder band: skirts, capes, briefs. `arc` around the back when less than a full turn. */
export function Band({ rt, rb, h, c, p, arc = Math.PI * 2, f }: { rt: number; rb: number; h: number; c: string; p: V3; arc?: number; f?: boolean }) {
  return (
    <mesh position={p} castShadow>
      <cylinderGeometry args={[rt, rb, h, 28, 1, true, -arc / 2, arc]} />
      <Toon color={c} side={DOUBLE} fur={f} />
    </mesh>
  );
}

const bowtie = () =>
  geo('out:bowtie', () => {
    const wing = extrude(blob([[0, 0.02], [0.05, 0.05], [0.1, 0.045], [0.11, 0], [0.1, -0.045], [0.05, -0.05], [0, -0.02]], 28), 0.04, 0.012, { curve: 8 });
    const wingL = extrude(blob([[0, -0.02], [-0.05, -0.05], [-0.1, -0.045], [-0.11, 0], [-0.1, 0.045], [-0.05, 0.05], [0, 0.02]], 28), 0.04, 0.012, { curve: 8 });
    return merge([
      { g: wing, r: [0, 0.15, 0.06] },
      { g: wingL, r: [0, -0.15, -0.06] },
      { g: new RoundedBoxGeometry(0.04, 0.05, 0.05, 2, 0.015), p: [0, 0, -0.008] },
    ]);
  });
const tag = () =>
  geo('out:tag', () => {
    const bone = blob([[-0.025, 0.006], [0.025, 0.006], [0.032, 0.014], [0.036, 0], [0.032, -0.014], [0.025, -0.006], [-0.025, -0.006], [-0.032, -0.014], [-0.036, 0], [-0.032, 0.014]], 30);
    return merge([
      { g: extrude(roundRect(0.075, 0.1, 0.03), 0.008, 0.003), c: '#d8b45a' },
      { g: extrude(bone, 0.004, 0.0015), p: [0, -0.005, -0.006], c: '#a8832a' },
      { g: new THREE.TorusGeometry(0.014, 0.004, 5, 12), p: [0, 0.06, 0], r: [0, Math.PI / 2, 0], c: '#c9ccd1' },
    ]);
  });
const chain = (r: number) =>
  geo(`out:chain:${q(r)}`, () => {
    const P: Piece[] = [];
    const n = Math.round((Math.PI * 2 * r) / 0.018);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      P.push({ g: OCTA(), p: [Math.sin(a) * r, 0, Math.cos(a) * r], r: [0, a, i % 2 ? 0 : Math.PI / 2], s: [0.004, 0.009, 0.006], c: '#c9ccd1' });
    }
    return merge(P);
  });

/** A cape hanging from the neck round the back, with soft folds widening towards the hem. */
const cape = (ny: number, nr: number, bottom: number, wr: number) =>
  geo(`out:cape:${q(ny)}:${q(nr)}:${q(bottom)}:${q(wr)}`, () => {
    const arc = Math.PI * 1.05;
    const g = surface(
      48,
      14,
      (u, v, out) => {
        const a = (u - 0.5) * arc;
        const y = ny - (ny - bottom) * (1 - v);
        const t = 1 - v;
        const r = nr + 0.04 + (wr + 0.16 - nr - 0.04) * Math.sqrt(t) + Math.sin(u * Math.PI * 9) * 0.025 * t;
        out.set(Math.sin(a) * r, y, Math.cos(a) * r);
      },
      false,
    );
    return g;
  });
const capeCollar = (nr: number) => geo(`out:capeCollar:${q(nr)}`, () => revolve([[nr + 0.04, -0.02], [nr + 0.06, 0.04], [nr + 0.075, 0.07]], { segs: 32, n: 4, mod: (u, _y, r) => r * (1 - 0.05 * Math.max(0, -Math.cos(u * Math.PI * 2))) }));
const clasp = () =>
  geo('out:clasp', () =>
    merge([
      { g: new THREE.CylinderGeometry(0.03, 0.03, 0.014, 18), r: [Math.PI / 2, 0, 0], c: GOLD },
      { g: SPHERE_MID(), p: [0, 0, -0.01], s: [0.016, 0.016, 0.008], c: '#e0303f' },
      { g: tube([[-0.03, 0.005, 0], [0, -0.02, -0.005], [0.03, 0.005, 0]], 0.004, { seg: 8, radial: 4 }), c: GOLD },
    ]),
  );

const tulle = (wr: number, layer: number) =>
  geo(`out:tulle:${q(wr)}:${layer}`, () =>
    surface(64, 4, (u, v, out) => {
      const a = u * Math.PI * 2;
      const flare = 0.22 + layer * 0.06;
      const t = 1 - v;
      const r = wr + 0.01 + flare * t + Math.sin(a * (14 + layer * 3) + layer) * 0.018 * t;
      out.set(Math.sin(a) * r, -t * (0.1 + layer * 0.03) + Math.sin(a * 7) * 0.012 * t, Math.cos(a) * r);
    }),
  );

const briefs = (wr: number) => geo(`out:briefs:${q(wr)}`, () => revolve([[wr * 0.72, -0.22], [wr * 0.85, -0.17], [wr + 0.01, -0.06], [wr + 0.016, 0]], { segs: 32, n: 8 }));
const briefHearts = (wr: number) =>
  geo(`out:briefHearts:${q(wr)}`, () => {
    const heart = new THREE.Shape();
    heart.moveTo(0, -0.02);
    heart.bezierCurveTo(0.025, 0, 0.025, 0.022, 0.012, 0.022);
    heart.bezierCurveTo(0.004, 0.022, 0, 0.015, 0, 0.01);
    heart.bezierCurveTo(0, 0.015, -0.004, 0.022, -0.012, 0.022);
    heart.bezierCurveTo(-0.025, 0.022, -0.025, 0, 0, -0.02);
    return merge(
      [-0.09, 0.07, -0.01].map((x, i) => ({ g: extrude(heart, 0.004, 0.002, { cyl: wr }), p: [x, -0.07 - (i % 2) * 0.05, -wr - 0.008] as V3, r: [0, -x / wr, 0] as V3, c: '#ff4f6e' })),
    );
  });

const floatRing = (wr: number) => geo(`out:float:${q(wr)}`, () => new THREE.TorusGeometry(wr + 0.11, 0.1, 14, 40));
/** A rubber duck with a face: body, head, beak, eyes and a little wing. */
const duck = () =>
  geo('out:duck', () => {
    const P: Piece[] = [
      { g: SPHERE(), p: [0, 0, 0.02], s: [0.09, 0.07, 0.11], c: '#ffd93b' },
      { g: SPHERE(), p: [0, 0.09, -0.03], s: 0.065, c: '#ffd93b' },
      { g: CONE(), p: [0, 0.08, 0.13], r: [-Math.PI / 2 - 0.6, 0, 0], s: [0.025, 0.05, 0.02], c: '#ffd93b' },
      { g: SPHERE(), p: [0, 0.075, -0.098], s: [0.04, 0.015, 0.03], c: '#ff8c1a' },
      { g: SPHERE(), p: [0, 0.06, -0.093], s: [0.032, 0.01, 0.025], c: '#e06a10' },
    ];
    for (const s of [-1, 1]) {
      P.push({ g: SPHERE_MID(), p: [s * 0.03, 0.11, -0.075], s: [0.016, 0.02, 0.012], c: '#ffffff' });
      P.push({ g: SPHERE_LO(), p: [s * 0.03, 0.108, -0.086], s: [0.009, 0.012, 0.005], c: '#15161c' });
      P.push({ g: SPHERE(), p: [s * 0.082, 0.01, 0.03], r: [0, 0, s * 0.3], s: [0.015, 0.04, 0.06], c: '#f5c41f' });
      P.push({ g: SPHERE_LO(), p: [s * 0.045, 0.085, -0.07], s: [0.014, 0.008, 0.004], c: '#ff9a7a' });
    }
    return merge(P);
  });
const duckGlints = () => geo('out:duckGlints', () => merge([-1, 1].map((s) => ({ g: SPHERE_LO(), p: [s * 0.03 + 0.004, 0.114, -0.091] as V3, s: 0.0035 }))));
const valve = () => geo('out:valve', () => merge([{ g: new THREE.CylinderGeometry(0.018, 0.022, 0.03, 10), c: '#ffffff' }, { g: SPHERE_LO(), p: [0, 0.018, 0], s: 0.016, c: '#e9e9e9' }]));

export function BodyGear({ outfit, fit, accent }: { outfit: OutfitId; fit: Fit; accent: string }): ReactNode {
  if (fit.own?.includes(outfit)) return null;
  const [ny, nz, nr] = fit.neck;
  const [wy, wz, wr] = fit.waist;
  let piece: ReactNode = null;
  switch (outfit) {
    case 'bowtie':
      piece = <G g={bowtie()} c="#ffffff" map={dotsTex('#e0303f')} p={[0, ny - 0.03, nz - nr - 0.035]} />;
      break;
    case 'dogtag':
      piece = (
        <group position={[0, ny, nz]}>
          <group rotation={[0.3, 0, 0]}>
            <G g={chain(nr + 0.012)} vc shadow={false} />
          </group>
          <group position={[0, -0.1, -nr - 0.035]} rotation={[0.25, 0, 0.05]}>
            <G g={tag()} vc shadow={false} />
            <Shine g={SPHERE_LO()} p={[0.022, 0.03, -0.008]} s={[0.008, 0.012, 0.002]} r={[0, 0, 0.6]} />
          </group>
        </group>
      );
      break;
    case 'cape': {
      const bottom = Math.max(wy - 0.3, -0.78);
      piece = (
        <group position={[0, 0, nz + 0.02]}>
          <G g={cape(ny, nr, bottom, wr)} c={accent} map={clothTex()} side={DOUBLE} />
          <G g={capeCollar(nr)} c={accent} map={clothTex()} p={[0, ny - 0.01, 0]} side={DOUBLE} />
          <G g={clasp()} vc p={[0, ny - 0.02, -nr - 0.04]} shadow={false} />
        </group>
      );
      break;
    }
    case 'tutu':
      piece = (
        <group position={[0, wy, wz]}>
          {['#ff9ec7', '#ffb8d6', '#ffd0e4'].map((c, i) => (
            <mesh key={c} geometry={tulle(wr, i)} position={[0, -i * 0.02, 0]} castShadow={i === 0}>
              <Toon color={c} side={DOUBLE} transparent opacity={0.88} depthWrite={i === 0} />
            </mesh>
          ))}
          <G g={SPHERE_MID()} c="#ff6fae" p={[0, 0.01, -wr - 0.03]} s={[0.04, 0.025, 0.025]} shadow={false} />
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            <torusGeometry args={[wr + 0.005, 0.025, 8, 36]} />
            <Toon color="#ff6fae" />
          </mesh>
        </group>
      );
      break;
    case 'briefs':
      piece = (
        <group position={[0, wy, wz]}>
          <G g={briefs(wr)} c="#f6f4ee" map={clothTex()} side={DOUBLE} />
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[wr + 0.016, 0.028, 8, 36]} />
            <Toon color={accent} map={knitTex()} />
          </mesh>
          <G g={briefHearts(wr)} vc shadow={false} />
        </group>
      );
      break;
    case 'floatie':
      piece = (
        <group position={[0, wy, wz]}>
          <G g={floatRing(wr)} c="#ffffff" map={ringStripeTex('#ff5a6e', '#ffffff', 8)} r={[Math.PI / 2, 0, 0]} />
          <Shine g={SPHERE_LO()} p={[-(wr + 0.06), 0.085, -(wr + 0.03) * 0.6]} s={[0.04, 0.008, 0.012]} r={[0, 0.6, 0]} />
          <G g={valve()} vc p={[wr + 0.15, 0.09, 0.06]} shadow={false} />
          <group position={[0, 0.12, -wr - 0.12]}>
            <G g={duck()} vc />
            <Shine g={duckGlints()} />
          </group>
        </group>
      );
      break;
    default:
      return null;
  }
  return <FurZone.Provider value={false}>{piece}</FurZone.Provider>;
}
