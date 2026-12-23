import * as THREE from 'three';
import { ball, blob, bump, lerp, merge, noise3, once, place, revolve, smooth, table, tube, type P3 } from './oddGeo';
import { fistSpec, handGeo, type Finger } from './oddParts';

// Geometry for Lumpy (oddballs.tsx): a soft, pear-shaped grey body with gentle lumps and a belly
// crease, a tiny head with a drooping snout, soft stubby hands and feet, and a knitted scarf.
// Cached; each in its group's space.

export const LUMP = '#8f9098';
const BASE = new THREE.Color(LUMP);
const BELLY = new THREE.Color('#a7a8b0');
const BACK = new THREE.Color('#7c7d85');

/** [v, y, rx, rzFront, rzBack, zCentre]: a soft pear that sags into its belly, leaning a little forward. */
export const BODY = table([
  [0, -0.865, 0, 0, 0, 0],
  [0.04, -0.855, 0.26, 0.25, 0.24, -0.01],
  [0.13, -0.78, 0.45, 0.45, 0.42, -0.03],
  [0.3, -0.55, 0.52, 0.53, 0.46, -0.05],
  [0.5, -0.3, 0.49, 0.5, 0.43, -0.05],
  [0.68, -0.05, 0.4, 0.4, 0.37, -0.04],
  [0.82, 0.14, 0.31, 0.3, 0.29, -0.03],
  [0.92, 0.27, 0.21, 0.2, 0.21, -0.02],
  [1, 0.37, 0.14, 0.13, 0.14, -0.02],
]);

/** Lumps, a crease where the belly sags over the bottom, and a little belly button. */
const lumpShape = (th: number, v: number) => {
  const front = (1 - Math.cos(th)) / 2;
  const lumps = (noise3(Math.sin(th) * 2.2, v * 5, Math.cos(th) * 2.2) - 0.5) * 0.05;
  const crease = -0.045 * bump(v, 0.15, 0.025) * (0.3 + 0.7 * front);
  const navel = -0.06 * bump(th, Math.PI, 0.05) * bump(v, 0.46, 0.012);
  return lumps + crease + navel;
};

export const lumpBody = () =>
  once('lumpBody', () =>
    revolve(BODY, {
      nu: 56,
      nv: 48,
      shape: lumpShape,
      paint: (u, v, _p, out) => {
        const front = (1 - Math.cos(u * Math.PI * 2)) / 2;
        out.copy(BASE).lerp(BELLY, front * smooth(0.75, 0.3, v) * 0.85).lerp(BACK, (1 - front) * smooth(0.3, 0.9, v) * 0.6);
      },
    }),
  );

/** The tiny head (in the head group, origin at the neck), its drooping snout and little round ears. */
export const lumpHead = () =>
  once('lumpHead', () => {
    const head = place(
      blob([0.13, 0.135, 0.125], {
        nu: 32,
        nv: 22,
        // Soft brow ridges above the eyes, inner ends raised: patient, a little sad.
        shape: (d) => 0.08 * bump(d.y, 0.45 - 0.25 * (Math.abs(d.x) - 0.4), 0.1) * bump(Math.abs(d.x), 0.45, 0.2) * smooth(-0.3, -0.8, d.z),
      }),
      [0, 0.1, 0],
    );
    const snout = tube(
      [
        [0, 0.085, -0.085],
        [0, 0.07, -0.17],
        [0, 0.015, -0.225],
        [0, -0.055, -0.235],
      ],
      (t) => 0.047 + 0.012 * smooth(0.7, 1, t) - 0.008 * bump(t, 0.45, 0.2),
      { around: 14, along: 16 },
    );
    return merge([
      [head, LUMP],
      [snout, '#969790'],
      [ball(0.035, [-0.115, 0.17, 0.0], [0.6, 1, 0.9], 10), '#86878f'],
      [ball(0.035, [0.115, 0.17, 0.0], [0.6, 1, 0.9], 10), '#86878f'],
      [ball(0.012, [-0.018, -0.088, -0.235], [1, 0.6, 1], 8), '#2d2d33'],
      [ball(0.012, [0.018, -0.088, -0.235], [1, 0.6, 1], 8), '#2d2d33'],
      // A tiny mouth under the snout, and three hairs on top.
      [tube([[-0.02, 0.0, -0.13], [0, -0.008, -0.135], [0.02, 0.0, -0.13]], 0.004, { around: 5, along: 6 }), '#4a4a52'],
      ...[-1, 0, 1].map(
        (k) =>
          [
            tube([[k * 0.02, 0.225, -0.01], [k * 0.035, 0.27, -0.02], [k * 0.06 + 0.02, 0.29, -0.03]], (t) => 0.003 * (1 - t) + 0.001, { around: 4, along: 6 }),
            '#55565e',
          ] as const,
      ),
    ]);
  });

/** Brows: two soft dark strokes, inner ends raised. */
export const lumpBrows = () =>
  once('lumpBrows', () =>
    merge(
      [-1, 1].map((s) => [tube([[s * 0.025, 0.205, -0.112], [s * 0.06, 0.2, -0.108], [s * 0.09, 0.188, -0.096]], (t) => 0.006 * (1 - 0.4 * t), { around: 5, along: 6 }), '#5f6068'] as const),
    ),
  );

/** A soft mitten hand: fat fingers, a thumb, barely curled (it rests on the belly). */
const softFingers = (curl: number, k: number): Finger[] =>
  [-0.02, 0, 0.02].map((z, i) => ({
    at: [0, -0.045 * k, z * k] as P3,
    len: [0.022 * k, 0.018 * k, 0.014 * k * (i === 1 ? 1.1 : 0.95)] as const,
    curl: [curl, curl * 1.1, curl * 0.8] as const,
    r: 0.012 * k,
  }));

/** The left hand, resting flat-ish on the belly: palm facing back (+Z) against it. */
export const restingHand = () =>
  once('lumpRestHand', () =>
    place(
      handGeo({
        palm: [0.034 * 2, 0.045 * 2, 0.018 * 2],
        fingers: softFingers(0.35, 2),
        thumb: [
          [-0.012, -0.025, -0.045],
          [-0.024, -0.055, -0.07],
          [-0.03, -0.085, -0.075],
        ],
        thumbR: 0.024,
      }).g,
      [0, 0, 0],
      [0, Math.PI / 2, 0],
    ),
  );

let fist: ReturnType<typeof handGeo> | null = null;
/** The right hand: a soft fist round whatever it holds. */
export const lumpFist = () => (fist ??= handGeo(fistSpec(2.0, 1.35)));

/** The posed left arm, from the shoulder round the belly to the resting hand (body space). */
export const LEFT_HAND: P3 = [-0.13, -0.2, -0.535];
export const leftArm = () =>
  once('lumpLeftArm', () =>
    tube(
      [
        [-0.31, 0.13, -0.02],
        [-0.46, -0.05, -0.12],
        [-0.42, -0.17, -0.33],
        [LEFT_HAND[0] - 0.05, LEFT_HAND[1] + 0.02, LEFT_HAND[2] + 0.02],
      ],
      (t) => lerp(0.092, 0.07, t) * (1 + 0.1 * bump(t, 0.4, 0.15)),
      { around: 14, along: 22 },
    ),
  );

/** The right arm in its group (shoulder at the origin): hangs down and out round the belly. */
export const RIGHT_WRIST: P3 = [0.25, -0.35, -0.01];
export const RIGHT_TILT = 0.58;
export const rightArm = () =>
  once('lumpRightArm', () =>
    tube(
      [
        [0, 0.02, 0],
        [0.13, -0.18, 0.0],
        RIGHT_WRIST,
      ],
      (t) => lerp(0.092, 0.07, t) * (1 + 0.1 * bump(t, 0.45, 0.15)),
      { around: 14, along: 16 },
    ),
  );

/** A stubby foot in the leg group, three toe bumps peeking out at the front. */
export const lumpFoot = () =>
  once('lumpFoot', () =>
    merge([
      ball(0.1, [0, -0.065, -0.05], [0.95, 0.55, 1.25], 18),
      ...[-1, 0, 1].map((k) => ball(0.032, [k * 0.045, -0.085, -0.165 + Math.abs(k) * 0.015], [1, 0.8, 1], 10)),
    ]),
  );

/** The knitted scarf: a thick loop round the neck, a knot at the side and two tails down the chest. */
export const scarfLoop = () =>
  once('scarfLoop', () => {
    const pts: P3[] = [];
    for (let k = 0; k <= 24; k++) {
      const th = (k / 24) * Math.PI * 2;
      pts.push([Math.sin(th) * 0.205, 0.28 - 0.035 * (1 - Math.cos(th)) / 2, Math.cos(th) * 0.2 - 0.02]);
    }
    return tube(pts, 0.066, { around: 12, along: 48, caps: false, flat: 0.6, up: [0, 1, 0], uv: [10, 1] });
  });
export const scarfTails = () =>
  once('scarfTails', () => {
    const tail = (dx: number, len: number) =>
      tube(
        [
          [0.12 + dx, 0.25, -0.2],
          [0.15 + dx, 0.13, -0.3],
          [0.17 + dx, -0.02, -0.38],
          [0.18 + dx, -0.02 - len, -0.43],
        ],
        0.062,
        { around: 10, along: 18, flat: 0.3, up: [0, 0, -1], uv: [3, 1] },
      );
    const fringe = (dx: number, y: number) =>
      [-0.045, -0.015, 0.015, 0.045].map((f) => tube([[0.18 + dx + f, y, -0.43], [0.18 + dx + f * 1.2, y - 0.05, -0.44]], 0.008, { around: 4, along: 3 }));
    return merge([
      tail(0, 0.1),
      tail(0.08, 0.04),
      ...fringe(0, -0.13),
      ...fringe(0.08, -0.07),
      place(blob([0.072, 0.065, 0.06]), [0.13, 0.25, -0.2]),
    ]);
  });
