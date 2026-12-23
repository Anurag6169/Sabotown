import * as THREE from 'three';
import {
  blend,
  gradient,
  inflate,
  carve,
  cone,
  ellipsoid,
  geo,
  hit,
  intersect,
  lin,
  loft,
  merge,
  mirrorX,
  mixRGB,
  placed,
  rotated,
  sculpt,
  snap,
  sphere,
  sstep,
  union,
  type RGB,
  type Sdf,
  type V3,
} from './stableSculpt';

// Sculpted horse parts for Hoss and Gerald (stable.tsx). Body points are in the character's
// frame (capsule centre at the origin, feet at y = -0.9, facing -Z); head points in the head
// group at HEAD_AT; limb points in their joint groups.

export const HEAD_AT: V3 = [0, 0.58, -0.07];
export const SHOULDER: V3 = [0.37, 0.12, 0.01];
export const HIP: V3 = [0.17, -0.5, 0.02];
/** Where the fist's grip centre sits below the shoulder (rig.handR). */
export const HAND_Y = -0.4;

// ------------------------------------------------------------------ body

export interface BodyShape {
  /** Belly: centre y, radius across, radius front-back, how far it pushes forward. */
  belly: [y: number, rx: number, rz: number, fwd: number];
}

/** The torso with neck, shoulders and hips as one smooth form. */
export function horseTorso(b: BodyShape): Sdf {
  const [by, brx, brz, fwd] = b.belly;
  return blend(
    0.13,
    ellipsoid([0, by, -fwd], [brx, brx * 0.98, brz]),
    ellipsoid([0, 0.08, 0.01], [0.29, 0.25, 0.26]),
    ellipsoid([0, -0.47, 0.03], [0.35, 0.2, 0.32]),
    mirrorX(sphere([SHOULDER[0] - 0.05, SHOULDER[1] + 0.01, SHOULDER[2]], 0.1)),
    cone([0, 0.16, 0.04], [0, 0.52, -0.03], 0.17, 0.115),
  );
}

export const BODY_BOX = { min: [-0.48, -0.72, -0.5] as V3, max: [0.48, 0.66, 0.44] as V3 };

/** Body vertex colours: a darker back, lighter belly and creases darkened. */
export function coatPaint(coat: string, belly: string, back: string) {
  const c = lin(coat);
  const lo = lin(belly);
  const hi = lin(back);
  return (p: V3, n: V3): RGB => {
    let k = mixRGB(c, lo, sstep(-0.1, -0.6, n[1]) * 0.8 + sstep(-0.2, -0.5, -n[2]) * sstep(0.1, -0.35, p[1]) * 0.4);
    k = mixRGB(k, hi, sstep(0.2, 0.7, n[2]) * sstep(-0.2, 0.4, p[1]) * 0.5);
    return k;
  };
}

// ------------------------------------------------------------------ head

export interface HeadOpts {
  human: boolean;
}

/** The horse head's shape (head group frame): cranium, flat cheeks, long face and soft muzzle. */
export function horseHeadSdf({ human }: HeadOpts): Sdf {
  const base = blend(
    0.06,
    ellipsoid([0, 0.06, 0.02], [0.13, 0.13, 0.14]),
    mirrorX(sphere([0.075, -0.035, 0.05], 0.085)),
    cone([0, 0.04, -0.07], [0, -0.2, -0.17], 0.095, 0.078),
    ellipsoid([0, -0.245, -0.17], [0.1, 0.086, 0.095]),
    ellipsoid([0, -0.315, -0.12], [0.066, 0.042, 0.062]),
    // Brow ridges over the eyes.
    mirrorX(ellipsoid(human ? [0.05, 0.075, -0.115] : [0.075, 0.08, -0.095], [0.05, 0.03, 0.04])),
    // Nostril wings.
    mirrorX(ellipsoid([0.05, -0.25, -0.245], [0.026, 0.034, 0.024])),
    // Under-eye bags on the human face.
    ...(human ? [mirrorX(ellipsoid([0.052, 0.005, -0.142], [0.034, 0.02, 0.02]))] : []),
  );
  // Nostrils, and the eye sockets the eyeballs sit in.
  const nostrils = mirrorX(rotated(ellipsoid([0.05, -0.255, -0.265], [0.013, 0.022, 0.02]), [0, 0, 0.35], [0.05, -0.255, -0.265]));
  return carve(base, nostrils, 0.012);
}

export const HEAD_BOX = { min: [-0.18, -0.38, -0.32] as V3, max: [0.18, 0.23, 0.2] as V3 };

/** Head colours: coat, a softer darker muzzle, a white blaze down the face (Hoss), creases. */
export function headPaint(coat: string, muzzle: string, blaze: boolean, human: boolean) {
  const c = lin(coat);
  const m = lin(muzzle);
  const w = lin('#fbf6ee');
  const pink = lin('#b07a6c');
  return (p: V3, n: V3): RGB => {
    let k = mixRGB(c, m, sstep(-0.15, -0.25, p[1]) * 0.9);
    if (blaze && n[2] < -0.15) {
      // A star on the forehead running into a thin stripe down the nose.
      const star = 0.046 - Math.abs(p[1] - 0.065) * 0.8;
      const strip = p[1] < 0.06 ? 0.017 + Math.max(0, -p[1] - 0.1) * 0.16 : -1;
      const halfW = Math.max(star, strip);
      const inside = sstep(halfW + 0.005, halfW - 0.003, Math.abs(p[0])) * sstep(-0.27, -0.24, p[1]);
      k = mixRGB(k, w, inside);
      // Pink skin showing through the white around the nostrils.
      k = mixRGB(k, pink, inside * sstep(-0.2, -0.25, p[1]) * 0.6);
    }
    if (human) {
      // Tired: darker sockets and bags.
      const ex = Math.abs(p[0]) - 0.052;
      const bag = Math.exp(-(ex * ex) / 0.0012 - ((p[1] - 0.0) ** 2) / 0.0006);
      k = mixRGB(k, lin('#2a1c1c'), bag * 0.5 * sstep(-0.1, -0.2, p[2]));
    }
    return k;
  };
}

/** Where an eye sits: cast along `dir` onto the head, then sunk in by `sink` of its radius. */
export function eyeSpot(s: Sdf, from: V3, dir: V3, r: number, sink: number): V3 {
  const h = hit(s, from, dir) ?? from;
  const n = norm(dir);
  return [h[0] + n[0] * r * sink, h[1] + n[1] * r * sink, h[2] + n[2] * r * sink];
}

const norm = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** A thin tube laid along a surface (mouth lines, wrinkles, brows), lifted off it slightly. */
export function surfaceLine(s: Sdf, pts: V3[], r: number | ((t: number) => number), lift: number, sides = 5): THREE.BufferGeometry {
  return loft({ pts: pts.map((p) => snap(s, p, lift)), r, sides, rings: 12, caps: [1, 1] });
}

/**
 * A flat piece (its face towards -Z) stuck onto a surface: cast from `from` along `dir`, then
 * turned to the surface and lifted off it. For tapes, collar points, buttons and badges.
 */
export function stick(s: Sdf, g: THREE.BufferGeometry, from: V3, dir: V3, lift: number, spin = 0): THREE.BufferGeometry {
  const p = hit(s, from, dir) ?? from;
  const n = gradient(s, ...p);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(...n));
  q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin));
  const e = new THREE.Euler().setFromQuaternion(q);
  return placed(g, [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift], [e.x, e.y, e.z]);
}

/** A closed band around a body at height y (waistbands, hems, collars), following its surface. */
export function bandAround(s: Sdf, y: number, r: [number, number], out: number, ruffle = 0, n = 32): THREE.BufferGeometry {
  const pts: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const d: V3 = [Math.sin(a), 0, -Math.cos(a)];
    const h = hit(s, [d[0] * 0.8, y, d[2] * 0.8], [-d[0], 0, -d[2]]) ?? [d[0] * 0.3, y, d[2] * 0.3];
    pts.push([h[0] + d[0] * out, y, h[2] + d[2] * out]);
  }
  return loft({ pts, closed: true, r: () => r, side: [0, 1, 0], rings: n * 2, sides: 6, uv: true, shape: ruffle ? (t) => 1 + ruffle * Math.sin(t * Math.PI * 2 * 40) : undefined });
}

// ------------------------------------------------------------------ ears, mane, tail

/** A horse ear: a pointed cup, opening forward. Built standing up from its base. */
export function earGeo(inner: boolean): THREE.BufferGeometry {
  return geo(`ear${inner}`, () =>
    loft({
      pts: [
        [0, 0, 0],
        [0, 0.07, -0.005],
        [0, 0.15, 0.01],
      ],
      r: (t) => {
        const w = (inner ? 0.032 : 0.048) * Math.sin(Math.PI * (0.15 + t * 0.85)) ** 0.8 + 0.002;
        return [w, w * (inner ? 0.35 : 0.55)];
      },
      // Cupped: the front is pressed in.
      shape: (_t, a) => (Math.sin(a) < 0 ? 1 - 0.45 * Math.sin(a) ** 2 : 1),
      sides: 10,
      rings: 9,
      caps: [1, 0.3],
    }),
  );
}

/** Locks of hair: each a flattened tapered ribbon along its own curve. */
export function locks(key: string, list: { pts: V3[]; r: number; side?: V3; twist?: number }[]): THREE.BufferGeometry {
  return geo(key, () =>
    merge(
      list.map((l) =>
        loft({
          pts: l.pts,
          r: (t) => {
            const w = l.r * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.6))) * (1 - t) ** 0.6 + 0.002;
            return [w, w * 0.5];
          },
          side: l.side,
          twist: l.twist,
          sides: 7,
          rings: 10,
          caps: [1, 0.2],
        }),
      ),
    ),
  );
}

/** The mane down the back of the neck, falling to his right, from the poll to the withers. */
export function maneList(torso: Sdf, messy: boolean): { pts: V3[]; r: number; side?: V3; twist?: number }[] {
  const out: { pts: V3[]; r: number; side?: V3; twist?: number }[] = [];
  const n = messy ? 7 : 8;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const y = 0.6 - t * 0.38;
    const root = hit(torso, [0, y, 0.6], [0, 0, -1]) ?? [0, y, 0.15];
    root[2] -= 0.02;
    const fall = messy ? (i % 2 ? -0.6 : 1) : 1;
    const len = 0.15 + Math.sin(t * Math.PI) * 0.06;
    const lean = 0.05 + t * 0.04;
    out.push({
      pts: [
        [root[0] - fall * 0.02, root[1] + 0.015, root[2] - 0.01],
        [root[0] + fall * 0.03, root[1] + 0.02, root[2] + 0.04],
        [root[0] + fall * 0.08, root[1] - len * 0.45, root[2] + lean],
        [root[0] + fall * (0.1 + Math.sin(i * 1.9) * 0.015), root[1] - len, root[2] + lean * 0.6],
      ],
      r: 0.075 + Math.sin(t * Math.PI) * 0.015,
      side: [0, 1, -0.6],
      twist: messy ? Math.sin(i * 2.1) * 0.5 : 0.2,
    });
  }
  return out;
}

/** A flowing horse tail: a short dock and a fan of locks swinging back and down. */
export function tailGeo(key: string, length: number): { dock: THREE.BufferGeometry; hair: THREE.BufferGeometry } {
  const dock = geo(`${key}-dock`, () =>
    loft({
      pts: [
        [0, 0.02, -0.04],
        [0, -0.02, 0.04],
        [0, -0.07, 0.08],
      ],
      r: (t) => 0.052 - t * 0.016,
      caps: [1, 1],
    }),
  );
  const list: { pts: V3[]; r: number; side?: V3; twist?: number }[] = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * 1.6;
    const l = length * (0.8 + 0.2 * Math.cos(a * 2));
    const sx = Math.sin(a) * 0.07;
    list.push({
      pts: [
        [sx * 0.2, -0.03, 0.06],
        [sx * 0.6, -0.08, 0.14],
        [sx * 1.1, -0.08 - l * 0.4, 0.17 + Math.cos(i) * 0.02],
        [sx * 1.3 + Math.sin(i * 2.3) * 0.02, -0.08 - l * 0.8, 0.13],
        [sx * 1.2, -0.08 - l, 0.16],
      ],
      r: 0.05,
      side: [1, 0, 0],
      twist: Math.sin(i * 1.7) * 0.6,
    });
  }
  return { dock, hair: locks(`${key}-hair`, list) };
}

// ------------------------------------------------------------------ limbs

/** A leg from the hip joint down to the hoof; `sock` paints the pastern white. */
export function legGeo(key: string, coat: string, sock: boolean, thick = 1): { leg: THREE.BufferGeometry; hoof: THREE.BufferGeometry } {
  const leg = geo(`${key}-leg`, () => {
    const c = lin(coat);
    const w = lin('#f8f2e6');
    return loft({
      pts: [
        [0, 0.05, 0],
        [0, -0.12, -0.015],
        [0, -0.24, 0.0],
        [0, -0.31, -0.01],
      ],
      r: (t) => (0.12 - t * 0.055 + Math.exp(-((t - 0.78) ** 2) / 0.006) * 0.012) * thick,
      rings: 22,
      sides: 16,
      color: (t) => (sock ? mixRGB(c, w, sstep(0.6, 0.68, t)) : c),
      caps: [1, 0.2],
    });
  });
  const hoof = geo(`hoof`, () =>
    loft({
      pts: [
        [0, -0.3, -0.008],
        [0, -0.36, -0.02],
        [0, -0.4, -0.032],
      ],
      r: (t) => [0.075 + t * 0.025, 0.08 + t * 0.03],
      side: [1, 0, 0],
      sides: 18,
      rings: 6,
      caps: [0.6, 0],
      color: (t) => mixRGB(lin('#3a2c26'), lin('#1e1714'), t),
    }),
  );
  return { leg, hoof };
}

/** An upper arm and forearm hanging from the shoulder to the wrist. */
export function armGeo(key: string, coat: string, sock: boolean, pts?: V3[]): THREE.BufferGeometry {
  return geo(`${key}-arm`, () => {
    const c = lin(coat);
    const w = lin('#f8f2e6');
    return loft({
      pts: pts ?? [
        [0, 0.02, 0],
        [0, -0.17, 0.012],
        [0, -0.33, -0.008],
      ],
      r: (t) => 0.082 - t * 0.022 + Math.exp(-((t - 0.25) ** 2) / 0.02) * 0.01 + Math.exp(-((t - 0.5) ** 2) / 0.003) * 0.006,
      rings: 22,
      sides: 14,
      color: (t) => (sock ? mixRGB(c, w, sstep(0.86, 0.92, t)) : c),
      caps: [1, 1],
    });
  });
}

/**
 * A hoof-hand closed in a fist (centre at the origin = the grip): a dark glossy hoof with the
 * fingers curled round towards +Z and a thumb over the front. `open` relaxes it to hold a phone.
 */
export function hoofFist(open = false): THREE.BufferGeometry {
  return geo(`hoofFist${open}`, () => {
    const palm = ellipsoid([0, 0.018, 0], [0.056, 0.06, 0.055]);
    const roll = cone([-0.044, -0.03, 0.02], [0.044, -0.03, 0.02], 0.036);
    const knuckles = cone([-0.04, 0.012, 0.042], [0.04, 0.012, 0.042], 0.03);
    const thumb = cone([-0.05, 0.02, -0.02], open ? [-0.035, -0.05, -0.05] : [-0.01, -0.03, -0.055], 0.024, 0.02);
    let s: Sdf = blend(0.025, palm, roll, knuckles, thumb);
    // Grooves between the curled fingers.
    const grooves = union(...[-0.016, 0.016].map((x) => ellipsoid([x, -0.02, 0.045], [0.004, 0.06, 0.03])));
    s = carve(s, grooves, 0.008);
    return sculpt(s, {
      min: [-0.085, -0.085, -0.09],
      max: [0.085, 0.085, 0.085],
      cell: 0.012,
      color: (p) => mixRGB(lin('#3c2e28'), lin('#211915'), sstep(0.02, -0.06, p[1])),
    });
  });
}

/** The fluffy fetlock at the wrist above a hoof-hand. */
export function cuffGeo(): THREE.BufferGeometry {
  return geo('hoofCuff', () => sculpt(ellipsoid([0, 0, 0], [0.066, 0.034, 0.066]), { min: [-0.08, -0.05, -0.08], max: [0.08, 0.05, 0.08], cell: 0.008 }));
}

// ------------------------------------------------------------------ the phone

/** A phone with rounded corners, its back (camera side) facing -Z, centred at the origin. */
export function phoneGeo(): { body: THREE.BufferGeometry; screen: THREE.BufferGeometry; bump: THREE.BufferGeometry; lens: THREE.BufferGeometry } {
  const body = geo('phoneBody', () => {
    const w = 0.105;
    const h = 0.2;
    const r = 0.018;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 + r, -h / 2);
    shape.lineTo(w / 2 - r, -h / 2);
    shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    shape.lineTo(w / 2, h / 2 - r);
    shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    shape.lineTo(-w / 2 + r, h / 2);
    shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    shape.lineTo(-w / 2, -h / 2 + r);
    shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -0.004);
    g.deleteAttribute('uv');
    return g;
  });
  const screen = geo('phoneScreen', () => new THREE.PlaneGeometry(0.094, 0.188).translate(0, 0, 0.0085));
  const bump = geo('phoneBump', () => {
    const g = new THREE.BoxGeometry(0.046, 0.046, 0.006, 1, 1, 1);
    return g.translate(-0.022, 0.065, -0.0105);
  });
  const lens = geo('phoneLens', () =>
    merge([
      placed(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 14), [-0.032, 0.076, -0.014], [Math.PI / 2, 0, 0]),
      placed(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 14), [-0.032, 0.054, -0.014], [Math.PI / 2, 0, 0]),
    ]),
  );
  return { body, screen, bump, lens };
}

export { inflate, union };
