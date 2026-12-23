import * as THREE from 'three';
import { ball, blob, bump, cyl, lerp, merge, once, paintBy, place, revolve, revolvePoint, ring, smooth, surface, table, tube, vAtY, type P3 } from './oddGeo';
import { fistSpec, handGeo } from './oddParts';

// Geometry for Purrcival (oddballs.tsx): a fluffy kitten's head with tufted cheeks and big ears,
// plate armour (ridged breastplate, faulds, layered pauldrons, gauntlets, greaves and sabatons),
// a chainmail skirt, a split cape and Excalipurr, the sword. Cached; each in its group's space.

const C = (hex: string) => new THREE.Color(hex);
export const FLUFF = '#d6c8b4';
const CREAM = C('#f3ece1');
const FUR = C(FLUFF);
const STRIPE = C('#b8a58c');
const GOLD = '#d9b45a';

// ------------------------------------------------------------------ head

/** Tufts: soft points all over, bigger on the cheek ruff and crown. */
function tuftiness(d: THREE.Vector3): number {
  const a = Math.atan2(d.y, d.x * 1.0);
  const b = Math.atan2(d.z, Math.hypot(d.x, d.y));
  // Clumps pointing down and out, only where a kitten is really fluffy: the cheek ruff and crown.
  const pts = Math.pow(Math.abs(Math.sin(a * 7 + b * 2)), 5);
  const cheek = smooth(0.6, 0.92, Math.abs(d.x)) * smooth(0.35, -0.3, d.y);
  const crown = smooth(0.8, 0.97, d.y);
  return pts * (0.13 * cheek + 0.05 * crown) + cheek * 0.06;
}

/** The kitten's head (centre of the head group): wide, fluffy, with a pale muzzle and faint forehead stripes. */
export const kittenHead = () =>
  once('kittenHead', () =>
    blob([0.3, 0.265, 0.27], {
      nu: 52,
      nv: 32,
      shape: tuftiness,
      paint: (_u, _v, p, out) => {
        const x = p.x / 0.3;
        const y = p.y / 0.265;
        const z = p.z / 0.27;
        out.copy(FUR);
        // Faint tabby lines on the forehead.
        const fore = smooth(0.25, 0.6, y) * smooth(-0.2, -0.7, z);
        out.lerp(STRIPE, fore * Math.pow(Math.abs(Math.cos(x * 9)), 6) * 0.8);
        // Pale muzzle, chin and cheeks.
        const muzzle = smooth(-0.55, -0.9, z) * smooth(0.15, -0.3, y);
        out.lerp(CREAM, Math.min(1, muzzle + smooth(-0.5, -0.9, y) * 0.8 + smooth(0.8, 1, Math.abs(x)) * 0.3));
      },
    }),
  );

/** Whisker pads, chin, nose, mouth and whiskers (front of the head, facing -Z). */
export const kittenFace = () =>
  once('kittenFace', () => {
    const parts: (readonly [THREE.BufferGeometry, string])[] = [];
    for (const s of [-1, 1]) {
      parts.push([ball(0.068, [s * 0.052, -0.1, -0.235], [1, 0.82, 0.75], 16), '#f6f0e6']);
      for (const [dx, dy] of [
        [0.03, 0.01],
        [0.05, -0.012],
        [0.032, -0.03],
        [0.055, 0.012],
      ] as const)
        parts.push([ball(0.0045, [s * (0.035 + dx * 0.7), -0.088 + dy, -0.287 + dx * 0.25], 1, 5), '#8a7462']);
      // Whiskers fanning from the pads.
      for (const a of [-0.16, 0.0, 0.15])
        parts.push([tube([[s * 0.09, -0.09 + a * 0.1, -0.27], [s * 0.2, -0.085 + a * 0.45, -0.25], [s * 0.3, -0.09 + a * 0.9, -0.21]], (t) => 0.0028 * (1 - t) + 0.0008, { around: 4, along: 6, caps: false }), '#fbf8f2']);
    }
    parts.push([ball(0.05, [0, -0.165, -0.225], [1, 0.7, 0.8], 12), '#f6f0e6']);
    // A small pink nose, wider at the top.
    const nose = new THREE.Shape();
    nose.moveTo(-0.03, 0.012);
    nose.quadraticCurveTo(0, 0.022, 0.03, 0.012);
    nose.quadraticCurveTo(0.012, -0.018, 0, -0.022);
    nose.quadraticCurveTo(-0.012, -0.018, -0.03, 0.012);
    parts.push([place(new THREE.ExtrudeGeometry(nose, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 6 }), [0, -0.05, -0.298], [0.35, Math.PI, 0]), '#ef8f9d']);
    // Philtrum and the little "w" mouth.
    parts.push([tube([[0, -0.07, -0.293], [0, -0.1, -0.3]], 0.0035, { around: 5, along: 3 }), '#6b4a3c']);
    for (const s of [-1, 1])
      parts.push([tube([[0, -0.1, -0.3], [s * 0.018, -0.115, -0.297], [s * 0.035, -0.105, -0.29]], 0.0035, { around: 5, along: 8 }), '#6b4a3c']);
    return merge(parts);
  });

/** One ear (left side; mirror for the right): a cupped triangle with a pink inside and pale tufts. */
export const kittenEar = () =>
  once('kittenEar', () => {
    const shell = (w: number, h: number, depth: number, grow: number) =>
      surface(
        (u, v, out) => {
          // u across the ear (-1..1 after mapping), v up to the tip.
          const x = (u * 2 - 1) * w * (1 - v) * (1 - 0.15 * v);
          const cup = depth * (1 - Math.pow(u * 2 - 1, 2)) * (1 - v * 0.7);
          out.set(x, v * h, -cup + grow);
        },
        10,
        10,
      );
    const tufts: THREE.BufferGeometry[] = [];
    for (const k of [-1, 0, 1])
      tufts.push(tube([[k * 0.025, 0.02, -0.04], [k * 0.03, 0.07, -0.05], [k * 0.04 + 0.01, 0.12, -0.055]], (t) => 0.008 * (1 - t) + 0.001, { around: 5, along: 6 }));
    const back = shell(0.105, 0.2, 0.05, 0.004);
    // Close the back: a slightly bulged copy facing away.
    const backSkin = surface(
      (u, v, out) => {
        const x = (u * 2 - 1) * 0.105 * (1 - v) * (1 - 0.15 * v);
        out.set(-x, v * 0.2, 0.02 * (1 - Math.pow(u * 2 - 1, 2)) * (1 - v) + 0.004);
      },
      10,
      10,
    );
    return merge([
      [backSkin, FLUFF],
      [back, FLUFF],
      [place(shell(0.072, 0.15, 0.04, -0.004), [0, 0.015, 0]), '#eea3a6'],
      ...tufts.map((t) => [t, '#f6f0e6'] as const),
    ]);
  });

/** The pink bow: two loops, a knot and two notched tails. */
export const pinkBow = () =>
  once('pinkBow', () => {
    const parts: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      parts.push(place(new THREE.TorusGeometry(0.038, 0.014, 8, 18), [s * 0.04, 0, 0], [0, 0, 0], [1.15, 0.75, 0.55]));
      parts.push(tube([[s * 0.008, -0.005, 0], [s * 0.025, -0.045, 0.004], [s * 0.035, -0.075, 0.008]], (t) => 0.014 - 0.004 * t, { around: 6, along: 6, flat: 0.35, up: [0, 0, -1] }));
    }
    parts.push(ball(0.02, [0, 0, -0.004], [1, 1, 0.8], 10));
    return merge(parts.map((g) => [g, '#f7a2c2'] as const));
  });

// ------------------------------------------------------------------ armour

/** The breastplate: belly prow, central ridge, rolled neck and a waist that meets the faulds. */
export const CUIRASS = table([
  [0, -0.42, 0.26, 0.22, 0.205, 0],
  [0.22, -0.3, 0.265, 0.245, 0.205, 0],
  [0.5, -0.14, 0.27, 0.255, 0.21, 0],
  [0.72, -0.02, 0.265, 0.23, 0.205, 0],
  [0.86, 0.05, 0.215, 0.18, 0.175, 0],
  [1, 0.1, 0.14, 0.13, 0.13, 0],
]);
const ridge = (th: number, v: number) => 0.06 * bump(th, Math.PI, 0.14) * smooth(0.05, 0.5, v) * smooth(1, 0.8, v);

export const cuirass = () => once('cuirass', () => revolve(CUIRASS, { nu: 48, nv: 28, uv: [3, 2], shape: ridge }));

/** Gold trim: the rolled neck edge, the lower edge, and a paw-print emblem on the chest. */
export const cuirassTrim = () =>
  once('cuirassTrim', () => {
    const p = new THREE.Vector3();
    const parts: THREE.BufferGeometry[] = [];
    const loop = (y: number, grow: number, r: number) => {
      const pts: P3[] = [];
      for (let k = 0; k <= 32; k++) {
        revolvePoint(CUIRASS, (k / 32) * Math.PI * 2, vAtY(CUIRASS, y), p, ridge, grow);
        pts.push([p.x, p.y, p.z]);
      }
      return tube(pts, r, { around: 6, along: 64, caps: false });
    };
    parts.push(loop(0.095, 0.004, 0.014));
    parts.push(loop(-0.415, 0.004, 0.012));
    // Paw print: a pad and four beans, a little proud of the plate (left of the ridge).
    const at = (th: number, y: number, s: number) => {
      revolvePoint(CUIRASS, th, vAtY(CUIRASS, y), p, ridge, 0.003);
      return ball(0.022 * s, [p.x, p.y, p.z], [1, 1, 0.4], 10, [0, th - Math.PI, 0]);
    };
    const th0 = Math.PI + 0.45;
    parts.push(at(th0, -0.2, 1.25));
    for (const [dt, dy] of [
      [-0.16, -0.15],
      [-0.06, -0.135],
      [0.05, -0.135],
      [0.14, -0.15],
    ] as const)
      parts.push(at(th0 + dt, dy + -0.0 + 0.0 + (dy === -0.15 ? 0.0 : 0.012), 0.62));
    return merge(parts);
  });

/** Faulds: three overlapping hoops below the breastplate, flaring out. */
export const faulds = () =>
  once('faulds', () => {
    const hoop = (y: number, r: number) =>
      revolve(
        table([
          [0, y - 0.05, r + 0.025, r * 0.88 + 0.025, r * 0.82 + 0.025, 0],
          [0.5, y - 0.025, r + 0.022, r * 0.88 + 0.022, r * 0.82 + 0.022, 0],
          [1, y, r, r * 0.88, r * 0.82, 0],
        ]),
        { nu: 40, nv: 3, uv: [3, 0.3] },
      );
    return merge([hoop(-0.4, 0.262), hoop(-0.44, 0.278), hoop(-0.48, 0.294)]);
  });

/** Chainmail skirt below the faulds. */
export const mailSkirt = () =>
  once('mail', () =>
    revolve(
      table([
        [0, -0.66, 0.33, 0.3, 0.3, 0],
        [0.6, -0.57, 0.315, 0.28, 0.27, 0],
        [1, -0.5, 0.29, 0.255, 0.245, 0],
      ]),
      { nu: 40, nv: 6, uv: [12, 2.4], shape: (th, v) => 0.025 * Math.sin(th * 9) * (1 - v) },
    ),
  );

/** The sword belt round the faulds, with a gold buckle. */
export const swordBelt = () =>
  once('belt', () => {
    const pts: P3[] = [];
    for (let k = 0; k <= 32; k++) {
      const th = (k / 32) * Math.PI * 2;
      const tilt = -0.43 - 0.03 * Math.cos(th);
      pts.push([Math.sin(th) * 0.305, tilt, Math.cos(th) * 0.27]);
    }
    return merge([
      [tube(pts, 0.022, { around: 6, along: 64, caps: false, flat: 0.35, up: [0, 1, 0] }), '#7a4a2a'],
      [place(new THREE.TorusGeometry(0.026, 0.007, 6, 16), [0, -0.4, -0.29], [0, 0, 0], [1.2, 1, 1]), GOLD],
      [cyl(0.004, 0.004, 0.05, [0, -0.4, -0.292], [0, 0, 0], 6), GOLD],
    ]);
  });

/** A pauldron (right side; mirror for the left): a dome over the shoulder with three lames below and a gold rim. */
export const pauldron = () =>
  once('pauldron', () => {
    const dome = (r: number, y: number, a0: number, a1: number) =>
      surface(
        (u, v, out) => {
          const th = u * Math.PI * 2;
          const ph = lerp(a0, a1, v);
          out.set(Math.sin(ph) * Math.sin(th) * r * 1.05, Math.cos(ph) * r * 0.85 + y, Math.sin(ph) * Math.cos(th) * r);
        },
        28,
        8,
        { flip: true },
      );
    const rim = (r: number, y: number) => place(new THREE.TorusGeometry(r, 0.008, 6, 28), [0, y, 0], [Math.PI / 2, 0, 0], [1.05, 1, 1]);
    // Tilt the stack outward so the lames hang down the upper arm.
    return place(
      merge([
        [dome(0.13, 0, 0, 1.45), '#ffffff'],
        [dome(0.138, -0.035, 1.25, 1.62), '#e6e9ee'],
        [dome(0.146, -0.065, 1.4, 1.72), '#ffffff'],
        [dome(0.152, -0.09, 1.5, 1.8), '#e6e9ee'],
        [rim(0.151, -0.112), GOLD],
        [ball(0.012, [0.05, 0.1, -0.06], 1, 6), GOLD],
        [ball(0.012, [0.05, 0.1, 0.06], 1, 6), GOLD],
      ]),
      [0, 0, 0],
      [0, 0, -0.35],
    );
  });

/** The gorget's fluffy ruff: kitten fur spilling out round the neck. */
export const neckRuff = () =>
  once('ruff', () =>
    place(
      blob([0.2, 0.07, 0.18], {
        nu: 48,
        nv: 10,
        shape: (d) => 0.18 * Math.pow(Math.abs(Math.sin(Math.atan2(d.x, d.z) * 14)), 3) * smooth(0.6, 0, Math.abs(d.y)),
      }),
      [0, 0.11, 0],
    ),
  );

// ------------------------------------------------------------------ arms and legs

/** A plate arm hanging from the shoulder (right side): rerebrace, elbow cop with a wing, vambrace, cuff. */
export const plateArm = (len = 0.33) =>
  once(`plateArm${len}`, () =>
    merge([
      tube([[0, 0.0, 0], [0, -len * 0.45, 0.006]], 0.062, { around: 14, along: 6, uv: [1, 1] }),
      [tube([[0, -len * 0.25, 0.002], [0, -len * 0.3, 0.003]], 0.068, { around: 14, along: 2 }), '#e3e6ec'],
      ball(0.07, [0, -len * 0.5, 0.008], [1, 1, 1], 14),
      [place(new THREE.SphereGeometry(0.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), [0.05, -len * 0.5, 0.01], [0, 0, -Math.PI / 2], [0.6, 1, 1.2]), '#e3e6ec'],
      tube([[0, -len * 0.55, 0.006], [0, -len, -0.01]], (t) => lerp(0.06, 0.054, t), { around: 14, along: 6 }),
      // Flared gauntlet cuff.
      [place(new THREE.CylinderGeometry(0.058, 0.07, 0.07, 16, 1, true), [0, -len - 0.01, -0.012]), '#e3e6ec'],
      [place(new THREE.TorusGeometry(0.07, 0.006, 6, 18), [0, -len - 0.045, -0.012], [Math.PI / 2, 0, 0]), GOLD],
    ]),
  );

/** An armoured fist (gauntlet): plates on each finger joint. Built hanging, grip along Z. */
let gaunt: ReturnType<typeof handGeo> | null = null;
export const gauntlet = () => {
  if (gaunt) return gaunt;
  gaunt = handGeo(fistSpec(1.55, 1.15));
  // Plate lines across the fingers: darken narrow bands by height.
  paintBy(gaunt.g, (_x, y, _z, out) => {
    const band = Math.pow(Math.abs(Math.sin(y * 260)), 12);
    out.setRGB(1 - band * 0.35, 1 - band * 0.35, 1 - band * 0.3);
  });
  return gaunt;
};

/** Where the left fist holds the sword, relative to the left shoulder (the armL group). */
export const SWORD_FIST: P3 = [0.08, -0.11, -0.36];

/** The posed left arm (shoulder at the origin): upper arm out to the elbow, forearm in to the fist. */
export const swordArm = () =>
  once('swordArm', () => {
    const [fx, fy, fz] = SWORD_FIST;
    const elbow: P3 = [-0.07, -0.21, -0.1];
    const wrist: P3 = [fx, fy, fz + 0.1];
    return merge([
      tube([[0, 0, 0], [-0.04, -0.12, -0.04], elbow], 0.062, { around: 14, along: 8 }),
      ball(0.07, elbow, 1, 14),
      [place(new THREE.SphereGeometry(0.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), [elbow[0] - 0.045, elbow[1], elbow[2] + 0.02], [0, 0, Math.PI / 2], [0.6, 1, 1.2]), '#e3e6ec'],
      tube([elbow, [0.0, -0.17, -0.2], wrist], (t) => lerp(0.06, 0.054, t), { around: 14, along: 8 }),
      [place(new THREE.CylinderGeometry(0.058, 0.07, 0.07, 16, 1, true), [wrist[0], wrist[1], wrist[2] - 0.01], [Math.PI / 2, 0, 0]), '#e3e6ec'],
      [place(new THREE.TorusGeometry(0.07, 0.006, 6, 18), [wrist[0], wrist[1], wrist[2] - 0.045], [0, 0, 0]), GOLD],
    ]);
  });

/** A plate leg in the leg group (hip at the origin): cuisse, knee cop with a fan, greave, articulated sabaton. */
export const plateLeg = () =>
  once('plateLeg', () => {
    const sab = (k: number) => place(new THREE.SphereGeometry(0.075 - k * 0.006, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), [0, -0.335, -0.03 - k * 0.04], [-0.35 - k * 0.12, 0, 0], [1, 0.75, 1.25]);
    return merge([
      tube([[0, 0.02, 0], [0, -0.14, -0.004]], (t) => lerp(0.085, 0.075, t), { around: 16, along: 6 }),
      ball(0.068, [0, -0.16, -0.012], [1, 0.95, 1], 14),
      [place(new THREE.SphereGeometry(0.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), [0, -0.16, -0.055], [Math.PI / 2, 0, 0], [1.3, 0.9, 0.5]), '#e3e6ec'],
      [ball(0.011, [0, -0.16, -0.08], 1, 6), GOLD],
      tube([[0, -0.18, -0.006], [0, -0.33, 0.0]], (t) => lerp(0.068, 0.06, t) * (1 + 0.08 * bump(t, 0.35, 0.2)), { around: 16, along: 8 }),
      [sab(0), '#ffffff'],
      [sab(1), '#e3e6ec'],
      [sab(2), '#ffffff'],
      [place(new THREE.SphereGeometry(0.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), [0, -0.345, -0.15], [-1.2, 0, 0], [0.85, 0.6, 1.3]), '#e3e6ec'],
      [place(new THREE.CylinderGeometry(0.07, 0.075, 0.03, 18), [0, -0.365, -0.05], [0, 0, 0], [1, 1, 1.6]), '#cfd4dc'],
    ]);
  });

// ------------------------------------------------------------------ cape, tail and sword

const CAPE = table([
  [0, -0.82, 0.38, 0.36, 0.4, 0.06],
  [0.45, -0.4, 0.34, 0.3, 0.33, 0.03],
  [0.85, -0.05, 0.3, 0.25, 0.27, 0],
  [1, 0.06, 0.24, 0.2, 0.22, 0],
]);

/** One half of the cape (side 1 = right), hanging down the back in folds; the halves part low down for the tail. */
export const capeHalf = (side: number) =>
  once(`cape${side}`, () =>
    surface(
      (u, v, out) => {
        const slit = 0.13 * smooth(0.42, 0.25, v);
        const thMax = lerp(1.15, 1.25, v);
        const th = side * lerp(slit, thMax, side > 0 ? u : 1 - u);
        return revolvePoint(CAPE, th, v, out, (t, vv) => 0.05 * Math.sin(t * 7 + 0.5) * (1 - vv) + 0.04);
      },
      22,
      24,
      { uv: [1, 1] },
    ),
  );

/** Gold clasps at the front of the shoulders, and a gold edge along the cape's hem. */
export const capeTrim = () =>
  once('capeTrim', () =>
    merge([
      ...[-1, 1].map((s) => [place(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 16), [s * 0.19, 0.06, -0.12], [Math.PI / 2, 0, 0]), GOLD] as const),
      ...[-1, 1].map((s) => [ball(0.012, [s * 0.19, 0.06, -0.13], 1, 6), '#f7a2c2'] as const),
    ]),
  );

/** The fluffy tail in the tail group: out through the cape's slit and curling up. */
export const kittenTail = () =>
  once('kittenTail', () =>
    tube(
      [
        [0, 0, 0],
        [0, -0.04, 0.14],
        [0.02, 0.04, 0.3],
        [0.0, 0.2, 0.36],
        [-0.04, 0.3, 0.32],
      ],
      (t) => (0.05 + 0.022 * Math.sin(t * Math.PI)) * (1 + 0.07 * Math.pow(Math.abs(Math.sin(t * 23)), 3)),
      { around: 12, along: 22 },
    ),
  );

/**
 * Excalipurr, built along +Y around the grip's centre (the fist): a diamond blade with a dark
 * fuller, curved gold quillons, a leather-wrapped grip and a gold pommel with a pink gem.
 */
export const sword = () =>
  once('sword', () => {
    const blade = tube(
      [
        [0, 0.075, 0],
        [0, 0.5, 0],
        [0, 0.95, 0],
      ],
      (t) => 0.034 * (1 - 0.25 * t) * (1 - smooth(0.86, 1, t) * 0.97),
      { around: 4, along: 24, caps: [false, false], flat: 0.2, up: [1, 0, 0] },
    );
    const fuller = (z: number) => tube([[0, 0.09, z], [0, 0.72, z]], 0.006, { around: 4, along: 6, flat: 0.2, up: [1, 0, 0] });
    const wrap: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 6; k++) wrap.push(ring(0.019, 0.006, [0, -0.045 + k * 0.017, 0], [Math.PI / 2, 0, 0.3], Math.PI * 2, 1, [5, 12]));
    return merge([
      [blade, '#e9edf3'],
      [fuller(-0.0045), '#9aa3b2'],
      [fuller(0.0045), '#9aa3b2'],
      [tube([[-0.13, 0.085, 0], [-0.06, 0.06, 0], [0, 0.058, 0], [0.06, 0.06, 0], [0.13, 0.085, 0]], 0.012, { around: 8, along: 20 }), GOLD],
      [ball(0.02, [-0.135, 0.09, 0], 1, 8), GOLD],
      [ball(0.02, [0.135, 0.09, 0], 1, 8), GOLD],
      [place(new THREE.CylinderGeometry(0.02, 0.016, 0.06, 4), [0, 0.07, 0], [0, Math.PI / 4, 0], [1, 1, 0.5]), GOLD],
      [cyl(0.016, 0.016, 0.11, [0, 0.0, 0], [0, 0, 0], 10), '#5a3a22'],
      ...wrap.map((w) => [w, '#432916'] as const),
      [ball(0.03, [0, -0.075, 0], [1, 0.85, 1], 12), GOLD],
      [ball(0.014, [0, -0.075, -0.026], 1, 8), '#ff6fa6'],
    ]);
  });
