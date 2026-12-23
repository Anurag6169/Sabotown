import * as THREE from 'three';
import {
  ball,
  blob,
  bump,
  cyl,
  lerp,
  merge,
  once,
  paintBy,
  patch,
  place,
  revolve,
  revolvePoint,
  roundRect,
  slab,
  smooth,
  surface,
  table,
  tube,
  vAtY,
  type P3,
} from './oddGeo';
import { fistSpec, handGeo } from './oddParts';

// Geometry for the two pigeons (oddballs.tsx: Pidge and Dr. Coo). A realistic street pigeon's
// head and neck, beak and cere, scaly pink feet, feathered and gloved hands, a tracksuit top and
// jeans, a shirt, lab coat and trousers. All cached; positions in each part's own group.

const C = (hex: string) => new THREE.Color(hex);

// ------------------------------------------------------------------ head

/** Head and neck profile in the head group (origin at the neck base): [v, y, rx, rzFront, rzBack, zCentre]. */
export const HEAD = table([
  [0, -0.07, 0.14, 0.13, 0.125, 0],
  [0.15, 0.03, 0.128, 0.12, 0.11, -0.005],
  [0.32, 0.12, 0.1, 0.096, 0.088, -0.018],
  [0.45, 0.18, 0.088, 0.09, 0.082, -0.03],
  [0.58, 0.235, 0.09, 0.118, 0.085, -0.045],
  [0.7, 0.28, 0.092, 0.112, 0.09, -0.05],
  [0.82, 0.325, 0.079, 0.09, 0.085, -0.05],
  [0.92, 0.358, 0.052, 0.056, 0.06, -0.048],
  [0.97, 0.372, 0.028, 0.03, 0.032, -0.046],
  [1, 0.377, 0.0, 0.0, 0.0, -0.045],
]);

/** Top of the head, the eyes and the beak tip in the head group (for the wardrobe fit). */
export const HEAD_TOP = 0.377;
export const EYE: P3 = [0.079, 0.287, -0.072];
export const EYE_R = 0.025;

const SLATE = C('#6d7689');
const NAPE = C('#5f6779');
const PURPLE = C('#7a6c93');
const GREEN = C('#5f8f80');
const THROAT = C('#646b7c');

/** The head and neck: slate head, iridescent neck (green above purple), darker nape. */
export const pigeonHead = () =>
  once('pigeonHead', () =>
    revolve(HEAD, {
      nu: 40,
      nv: 34,
      uv: [5, 4],
      paint: (u, v, _p, out) => {
        const th = u * Math.PI * 2;
        const front = (1 - Math.cos(th)) / 2;
        out.copy(SLATE);
        // Neck bands, strongest on the front and sides.
        out.lerp(GREEN, smooth(0.5, 0.33, v) * smooth(0.18, 0.32, v) * (0.55 + 0.45 * front));
        out.lerp(PURPLE, smooth(0.26, 0.08, v) * (0.5 + 0.5 * front) * 0.85);
        out.lerp(NAPE, (1 - front) * smooth(0.7, 0.4, v) * 0.5);
        out.lerp(THROAT, front * bump(v, 0.5, 0.06) * 0.4);
      },
    }),
  );

/** Beak (dark, laterally flat, a slight hook), lower mandible, the lumpy white cere and nostrils. */
export const pigeonBeak = () =>
  once('pigeonBeak', () =>
    merge([
      [
        tube(
          [
            [0, 0.258, -0.13],
            [0, 0.256, -0.17],
            [0, 0.248, -0.205],
            [0, 0.236, -0.228],
          ],
          (t) => 0.0175 * Math.pow(1 - t, 0.7) + 0.0025,
          { around: 12, along: 14, flat: 0.62, up: [0, 1, 0] },
        ),
        '#3a3537',
      ],
      [
        tube(
          [
            [0, 0.244, -0.135],
            [0, 0.241, -0.17],
            [0, 0.237, -0.2],
          ],
          (t) => 0.011 * (1 - t) + 0.002,
          { around: 10, along: 10, flat: 0.7, up: [0, 1, 0] },
        ),
        '#4c4648',
      ],
      // The cere: two soft white lumps over the nostrils at the base of the beak.
      [ball(0.017, [-0.008, 0.27, -0.148], [0.85, 0.7, 1.45], 12), '#ece9e2'],
      [ball(0.017, [0.008, 0.27, -0.148], [0.85, 0.7, 1.45], 12), '#ece9e2'],
      [ball(0.0042, [-0.0105, 0.262, -0.168], [0.6, 0.5, 2.2], 6), '#2a2224'],
      [ball(0.0042, [0.0105, 0.262, -0.168], [0.6, 0.5, 2.2], 6), '#2a2224'],
    ]),
  );

// ------------------------------------------------------------------ feet

const PINK = '#d65a66';
const CLAW = '#2b2224';

/**
 * A bird's leg and foot hanging from the top of the tarsus (origin): `len` of pink scaly leg,
 * three toes forward and one back on the ground, dark claws.
 */
export const birdFoot = (len: number) =>
  once(`birdFoot${len}`, () => {
    const parts: (readonly [THREE.BufferGeometry, string])[] = [];
    parts.push([tube([[0, 0, 0], [0, -len * 0.5, 0.006], [0, -len, 0.012]], (t) => lerp(0.03, 0.024, t), { around: 10, along: 8, uv: [3, 1] }), PINK]);
    const base: P3 = [0, -len - 0.004, 0.0];
    const toe = (a: number, l: number, r: number) => {
      const s = Math.sin(a);
      const c = -Math.cos(a);
      const pt = (k: number, dy: number): P3 => [base[0] + s * l * k, base[1] + dy, base[2] + c * l * k];
      parts.push([
        tube([base, pt(0.3, -0.01), pt(0.65, -0.018), pt(1, -0.02)], (t) => r * (1 - 0.35 * t) * (1 + 0.12 * Math.sin(t * Math.PI * 3) ** 2), { around: 8, along: 10, uv: [2, 1] }),
        PINK,
      ]);
      parts.push([tube([pt(0.95, -0.02), pt(1.12, -0.022), pt(1.22, -0.03)], (t) => r * 0.55 * (1 - t) + 0.0015, { around: 6, along: 5 }), CLAW]);
    };
    toe(-0.5, 0.1, 0.017);
    toe(0, 0.12, 0.018);
    toe(0.5, 0.1, 0.017);
    toe(Math.PI, 0.065, 0.015);
    return merge(parts);
  });

// ------------------------------------------------------------------ hands

/**
 * Pidge's feathered wing-hand: a feathery palm and four broad finger feathers (dark-tipped, like
 * a pigeon's primaries) cupped forward, and the alula for a thumb. Hangs from the wrist; the open
 * palm faces forward (-Z), so it faces up when the arm points forward. Returns the cup centre.
 */
export const featherHand = () => {
  const zs = [-0.026, -0.009, 0.008, 0.025];
  const lens = [0.95, 1.05, 1, 0.85];
  const spec = {
    palm: [0.036, 0.05, 0.016] as P3,
    fingers: zs.map((z, i) => ({
      at: [0.0, -0.048, z] as P3,
      len: [0.032 * lens[i]!, 0.026 * lens[i]!, 0.02 * lens[i]!] as const,
      curl: [0.3, 0.38, 0.32] as const,
      r: 0.0125,
      splay: (i - 1.5) * 0.12,
    })),
    thumb: [
      [-0.008, -0.012, -0.03],
      [-0.016, -0.03, -0.045],
      [-0.024, -0.05, -0.048],
    ] as P3[],
    thumbR: 0.011,
    flat: 0.5,
  };
  const g = once('featherHand', () => {
    const h = handGeo(spec).g;
    paintBy(h, (_x, y, _z, out) => out.copy(C('#8c94a4')).lerp(C('#3f4450'), smooth(-0.07, -0.115, y)));
    // Turn the palm (built facing -X) to face forward.
    return place(h, [0, 0, 0], [0, -Math.PI / 2, 0]);
  });
  return { g, grip: [0, -0.06, -0.03] as P3 };
};

/** Dr. Coo's blue nitrile glove, closed round a handle, with a rolled cuff. */
let glove: ReturnType<typeof handGeo> | null = null;
export const gloveHand = () =>
  (glove ??= handGeo({ ...fistSpec(1.05, 1.05), extra: [place(new THREE.TorusGeometry(0.036, 0.008, 8, 20), [0, 0.008, 0], [Math.PI / 2, 0, 0], [0.85, 1, 1.1])] }));

// ------------------------------------------------------------------ Pidge's tracksuit and jeans

/** The tracksuit top: hem band, blousy waist, a pigeon's puffed chest, funnel collar. */
export const TRACK = table([
  [0, -0.28, 0.27, 0.2, 0.2, 0],
  [0.06, -0.235, 0.275, 0.205, 0.202, 0],
  [0.12, -0.19, 0.288, 0.215, 0.205, 0],
  [0.3, -0.06, 0.3, 0.235, 0.21, 0],
  [0.48, 0.06, 0.33, 0.27, 0.22, 0],
  [0.62, 0.14, 0.33, 0.25, 0.212, 0],
  [0.72, 0.19, 0.29, 0.2, 0.19, 0.005],
  [0.8, 0.225, 0.2, 0.16, 0.16, 0.01],
  [0.88, 0.255, 0.158, 0.148, 0.142, 0.01],
  [0.95, 0.32, 0.152, 0.142, 0.137, 0.01],
  [1, 0.335, 0.145, 0.135, 0.13, 0.01],
]);

export const trackBody = () => once('trackBody', () => revolve(TRACK, { nu: 48, nv: 40 }));

/** Height of the chevron's centre line at angle θ: a V pointing down at the front, level behind. */
const chevronY = (th: number, top: number) => {
  const d = Math.abs(((th % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI);
  return top - 0.12 * Math.max(0, 1 - d / (Math.PI * 0.55));
};

/** One chevron stripe right round the body (the top one is the player colour). */
export const chevron = (top: number) =>
  once(`chevron${top}`, () => patch(TRACK, (s, t) => [s * Math.PI * 2, chevronY(s * Math.PI * 2, top) + (t - 0.5) * 0.05], 96, 2, 0.005));

/** The zip down the front, its pull, and slanted zips on the two hand pockets. */
export const trackZip = () =>
  once('trackZip', () => {
    const pts: P3[] = [];
    const p = new THREE.Vector3();
    for (let k = 0; k <= 12; k++) {
      const y = lerp(-0.27, 0.33, k / 12);
      revolvePoint(TRACK, Math.PI, vAtY(TRACK, y), p, undefined, 0.004);
      pts.push([p.x, p.y, p.z]);
    }
    const pull = revolvePoint(TRACK, Math.PI, vAtY(TRACK, 0.27), new THREE.Vector3(), undefined, 0.012);
    const pocket = (side: number) => {
      const q: P3[] = [];
      for (let k = 0; k <= 4; k++) {
        const th = Math.PI + side * lerp(0.55, 0.85, k / 4);
        revolvePoint(TRACK, th, vAtY(TRACK, lerp(-0.07, -0.18, k / 4)), p, undefined, 0.004);
        q.push([p.x, p.y, p.z]);
      }
      return tube(q, 0.0045, { around: 6, along: 10, flat: 0.5 });
    };
    return merge([
      [tube(pts, 0.0065, { around: 8, along: 40, flat: 0.55 }), '#c9ccd2'],
      [place(slab(roundRect(0.018, 0.04, 0.006), 0.006, 0.002), [pull.x, pull.y - 0.02, pull.z - 0.004], [0.25, 0, 0]), '#d8dbe0'],
      [pocket(-1), '#c9ccd2'],
      [pocket(1), '#c9ccd2'],
    ]);
  });

/** A sleeve from the shoulder cap to the cuff, with a white stripe down the outside (+X), and a ribbed cuff. */
export const trackSleeve = () =>
  once('trackSleeve', () => {
    const pts: P3[] = [
      [0, 0.03, 0.005],
      [0.006, -0.12, 0.012],
      [0.004, -0.25, -0.004],
      [0, -0.39, -0.03],
    ];
    const r = (t: number) => lerp(0.078, 0.06, t) * (1 + 0.06 * bump(t, 0.5, 0.12)) * (1 + 0.05 * Math.sin(t * 22) * smooth(0.55, 0.95, t));
    const stripe = pts.map(([x, y, z], i): P3 => [x + r(i / 3) - 0.004, y, z]);
    return merge([
      [tube(pts, r, { around: 20, along: 24, caps: [true, false] }), '#1d2843'],
      [tube(stripe.slice(0, 4), 0.012, { around: 8, along: 20, flat: 0.35, up: [1, 0, 0] }), '#f1f3f6'],
      [tube([[0, -0.375, -0.029], [0, -0.42, -0.032]], 0.058, { around: 20, along: 4 }), '#141c31'],
    ]);
  });

/** The jeans' seat and hips (the top hides under the tracksuit hem). */
export const JEANS = table([
  [0, -0.475, 0.0, 0.0, 0.0, 0],
  [0.12, -0.462, 0.16, 0.13, 0.13, 0],
  [0.35, -0.41, 0.258, 0.2, 0.218, 0],
  [0.62, -0.33, 0.28, 0.212, 0.226, 0],
  [0.85, -0.25, 0.278, 0.21, 0.214, 0],
  [1, -0.2, 0.27, 0.205, 0.208, 0],
]);
export const jeansSeat = () =>
  once('jeansSeat', () => {
    // Back pockets: stitched patches on the seat.
    const pocket = (side: number) =>
      patch(JEANS, (s, t) => [side > 0 ? lerp(0.22, 0.75, s) : lerp(-0.75, -0.22, s), lerp(-0.39, -0.29, t) - 0.02 * Math.sin(s * Math.PI) * (1 - t)], 8, 4, 0.004);
    return merge([revolve(JEANS, { nu: 40, nv: 16, uv: [4, 1] }), [pocket(1), '#e4ecf8'], [pocket(-1), '#e4ecf8']]);
  });

/** A jeans leg in the leg group (from the hip down), with a little stacking at the bottom, and its rolled cuff. */
export const jeansLeg = () =>
  once('jeansLeg', () =>
    tube(
      [
        [0, 0.03, 0],
        [0, -0.15, -0.006],
        [0, -0.3, 0],
      ],
      (t) => lerp(0.108, 0.09, smooth(0, 0.6, t)) * (1 + 0.025 * Math.sin(t * 30) * smooth(0.7, 1, t)),
      { around: 18, along: 22, uv: [2, 1] },
    ),
  );
export const jeansCuff = () =>
  once('jeansCuff', () => tube([[0, -0.29, 0], [0, -0.335, 0]], 0.1, { around: 18, along: 3, uv: [0.5, 1] }));

// ------------------------------------------------------------------ Dr. Coo: shirt, coat, trousers

/** The shirt (and the body under the coat): a doctor's comfortable middle. */
export const SHIRT = table([
  [0, -0.3, 0.27, 0.22, 0.2, 0],
  [0.25, -0.15, 0.3, 0.27, 0.21, 0],
  [0.5, 0.0, 0.305, 0.27, 0.215, 0],
  [0.7, 0.13, 0.29, 0.23, 0.2, 0],
  [0.82, 0.2, 0.24, 0.18, 0.17, 0.005],
  [0.92, 0.245, 0.16, 0.145, 0.14, 0.01],
  [1, 0.29, 0.148, 0.135, 0.13, 0.01],
]);
export const shirtBody = () => once('shirt', () => revolve(SHIRT, { nu: 44, nv: 30 }));

/** The lab coat: flared below the hips, roomy at the belly. */
export const COAT = table([
  [0, -0.62, 0.39, 0.33, 0.34, 0],
  [0.3, -0.3, 0.335, 0.285, 0.275, 0],
  [0.5, -0.12, 0.325, 0.29, 0.235, 0],
  [0.7, 0.05, 0.322, 0.288, 0.232, 0],
  [0.82, 0.15, 0.305, 0.25, 0.22, 0],
  [0.9, 0.2, 0.262, 0.205, 0.192, 0.005],
  [1, 0.275, 0.168, 0.152, 0.148, 0.01],
]);
/** Half the front opening of the coat (radians either side of the front) at height v. */
const coatGap = table([
  [0, 0.4],
  [0.3, 0.3],
  [0.52, 0.26],
  [0.7, 0.55],
  [0.82, 0.78],
  [0.9, 0.95],
  [1, 1.15],
]);
const gapAt = (v: number) => coatGap(v)[0]!;
/** The coat's surface, open at the front; slight pleats near the hem. */
const coatPoint = (u: number, v: number, out: THREE.Vector3, grow = 0) => {
  const g = gapAt(v);
  const th = lerp(Math.PI + g, 3 * Math.PI - g, u);
  return revolvePoint(COAT, th, v, out, (t) => 0.012 * Math.sin(t * 9) * smooth(0.35, 0, v), grow);
};
export const coatBody = () => once('coat', () => surface((u, v, o) => coatPoint(u, v, o), 56, 34, { uv: [6, 4] }));

/** Lapels folded back at the chest, and a rolled edge all down both sides of the opening. */
export const coatTrim = () =>
  once('coatTrim', () => {
    const p = new THREE.Vector3();
    const lapel = (side: number) =>
      surface(
        (s, t, out) => {
          const v = lerp(0.56, 0.97, t);
          const w = 0.42 * smooth(0, 0.6, t) * (1 - 0.35 * smooth(0.75, 1, t));
          const g = gapAt(v);
          const th = Math.PI + side * (g + s * w);
          return revolvePoint(COAT, th, v, out, undefined, 0.006 + 0.004 * (1 - s));
        },
        6,
        14,
        { flip: side < 0 },
      );
    const edge = (side: number) => {
      const pts: P3[] = [];
      for (let k = 0; k <= 16; k++) {
        const v = lerp(0.0, 0.97, k / 16);
        revolvePoint(COAT, Math.PI + side * gapAt(v), v, p, undefined, 0.002);
        pts.push([p.x, p.y, p.z]);
      }
      return tube(pts, 0.009, { around: 8, along: 40 });
    };
    // Back half-belt with two buttons.
    const belt = patch(COAT, (s, t) => [lerp(-0.45, 0.45, s), lerp(-0.2, -0.15, t)], 10, 2, 0.006);
    const bb = (th: number) => {
      const q = revolvePoint(COAT, th, vAtY(COAT, -0.175), new THREE.Vector3(), undefined, 0.012);
      return ball(0.014, [q.x, q.y, q.z], [1, 1, 0.45], 10, [0, th - Math.PI, 0]);
    };
    return merge([
      [lapel(1), '#e9edf1'],
      [lapel(-1), '#e9edf1'],
      [edge(1), '#f4f6f8'],
      [edge(-1), '#f4f6f8'],
      [belt, '#eef1f4'],
      [bb(-0.32), '#d8dce2'],
      [bb(0.32), '#d8dce2'],
    ]);
  });

/** Pockets: two big patch pockets low down and a breast pocket on the left chest. */
export const coatPockets = () =>
  once('coatPockets', () => {
    const pk = (th0: number, th1: number, y0: number, y1: number) => patch(COAT, (s, t) => [lerp(th0, th1, s), lerp(y0, y1, t)], 6, 4, 0.006);
    return merge([
      [pk(Math.PI + 0.48, Math.PI + 0.95, -0.44, -0.3), '#eef1f4'],
      [pk(Math.PI - 0.95, Math.PI - 0.48, -0.44, -0.3), '#eef1f4'],
      [pk(Math.PI + 0.85, Math.PI + 1.22, 0.0, 0.1), '#eef1f4'],
      // The pocket's top hem.
      [pk(Math.PI + 0.48, Math.PI + 0.95, -0.31, -0.29), '#dde2e8'],
      [pk(Math.PI - 0.95, Math.PI - 0.48, -0.31, -0.29), '#dde2e8'],
      [pk(Math.PI + 0.85, Math.PI + 1.22, 0.09, 0.105), '#dde2e8'],
    ]);
  });

/** Buttons down the coat's right front edge. */
export const coatButtons = () =>
  once('coatButtons', () => {
    const parts: THREE.BufferGeometry[] = [];
    for (const y of [-0.3, -0.16, -0.02]) {
      const v = vAtY(COAT, y);
      const th = Math.PI - gapAt(v) - 0.09;
      const q = revolvePoint(COAT, th, v, new THREE.Vector3(), undefined, 0.008);
      parts.push(ball(0.013, [q.x, q.y, q.z], [1, 1, 0.45], 10, [0, th - Math.PI, 0]));
      parts.push(ball(0.003, [q.x + 0.004, q.y + 0.004, q.z - 0.005], 1, 5));
    }
    return merge(parts);
  });

/** Shirt collar points and the tie's knot shape (the tie itself is a separate accent strip). */
export const shirtCollar = () =>
  once('shirtCollar', () => {
    const p = new THREE.Vector3();
    const point = (side: number) => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.lineTo(side * 0.06, -0.02);
      s.lineTo(side * 0.035, -0.075);
      s.lineTo(0, -0.03);
      s.closePath();
      revolvePoint(SHIRT, Math.PI + side * 0.22, vAtY(SHIRT, 0.25), p, undefined, 0.01);
      return place(slab(s, 0.006, 0.002), [p.x - side * 0.012, p.y, p.z], [0.35, -side * 0.3, 0]);
    };
    const band = patch(SHIRT, (s, t) => [lerp(-0.7, 0.7, s) * Math.PI, lerp(0.235, 0.29, t)], 24, 2, 0.008);
    return merge([point(1), point(-1), band]);
  });

/** The tie in the player colour: a strip down the shirt front, narrow at the knot, pointed at the end. */
export const tieStrip = () =>
  once('tie', () =>
    merge([
      patch(
        SHIRT,
        (s, t) => {
          // From the pointed tip (t = 0) up to the knot.
          const w = lerp(0.2, 0.075, t) * Math.min(1, t / 0.1);
          return [Math.PI + (s - 0.5) * w, lerp(-0.21, 0.22, t)];
        },
        4,
        16,
        0.012,
      ),
      (() => {
        const q = revolvePoint(SHIRT, Math.PI, vAtY(SHIRT, 0.235), new THREE.Vector3(), undefined, 0.02);
        return ball(0.024, [q.x, q.y, q.z], [1.1, 0.95, 0.75], 12);
      })(),
    ]),
  );

/** Trousers: seat and hips, and one trouser leg (in the leg group) with a pressed crease. */
export const TROUSER = table([
  [0, -0.47, 0.0, 0.0, 0.0, 0],
  [0.12, -0.458, 0.16, 0.13, 0.13, 0],
  [0.4, -0.4, 0.255, 0.2, 0.215, 0],
  [1, -0.26, 0.272, 0.215, 0.215, 0],
]);
export const trouserSeat = () => once('trouserSeat', () => revolve(TROUSER, { nu: 36, nv: 12 }));
export const trouserLeg = () =>
  once('trouserLeg', () =>
    merge([
      tube(
        [
          [0, 0.03, 0],
          [0, -0.2, -0.005],
          [0, -0.38, 0],
        ],
        (t) => lerp(0.1, 0.085, smooth(0, 0.7, t)),
        { around: 18, along: 20 },
      ),
      [tube([[0, 0.0, -0.095], [0, -0.2, -0.088], [0, -0.37, -0.082]], 0.006, { around: 6, along: 12 }), '#55585f'],
    ]),
  );

/** The stethoscope: tubing round the neck, chest piece on the left, ear tubes and tips on the right. */
export const stethoscope = () =>
  once('stethoscope', () => {
    const tubing = tube(
      [
        [-0.1, -0.06, -0.3],
        [-0.13, 0.08, -0.25],
        [-0.15, 0.2, -0.16],
        [-0.15, 0.27, -0.02],
        [0, 0.3, 0.16],
        [0.15, 0.27, -0.02],
        [0.15, 0.2, -0.16],
        [0.13, 0.1, -0.24],
      ],
      0.011,
      { around: 8, along: 60 },
    );
    const ear = (dx: number) =>
      tube(
        [
          [0.13, 0.1, -0.24],
          [0.12 + dx, 0.03, -0.275],
          [0.11 + dx * 2, -0.04, -0.285],
        ],
        0.006,
        { around: 6, along: 10 },
      );
    return merge([
      [tubing, '#22252c'],
      [ear(-0.022), '#c8ccd3'],
      [ear(0.022), '#c8ccd3'],
      [ball(0.011, [0.066, -0.043, -0.287], 1, 8), '#1c1e22'],
      [ball(0.011, [0.154, -0.043, -0.287], 1, 8), '#1c1e22'],
      [place(new THREE.CylinderGeometry(0.038, 0.04, 0.018, 20), [-0.098, -0.09, -0.305], [Math.PI / 2 - 0.2, 0, 0]), '#c8ccd3'],
      [place(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 20), [-0.098, -0.092, -0.316], [Math.PI / 2 - 0.2, 0, 0]), '#eef2f6'],
      [cyl(0.008, 0.008, 0.04, [-0.098, -0.06, -0.3], [0, 0, 0], 8), '#c8ccd3'],
    ]);
  });

/** Two pens clipped in the breast pocket. */
export const pens = () =>
  once('pens', () => {
    const q = revolvePoint(COAT, Math.PI + 1.0, vAtY(COAT, 0.1), new THREE.Vector3(), undefined, 0.002);
    return merge([
      [cyl(0.007, 0.007, 0.09, [q.x - 0.015, q.y + 0.01, q.z], [0, 0, 0.08], 8), '#2a5bd1'],
      [cyl(0.0075, 0.0075, 0.02, [q.x - 0.017, q.y + 0.055, q.z], [0, 0, 0.08], 8), '#f2f2f2'],
      [cyl(0.007, 0.007, 0.085, [q.x + 0.015, q.y + 0.006, q.z], [0, 0, -0.06], 8), '#d33a3a'],
      [cyl(0.0075, 0.0075, 0.018, [q.x + 0.017, q.y + 0.05, q.z], [0, 0, -0.06], 8), '#2b2b2f'],
      [place(new THREE.BoxGeometry(0.004, 0.035, 0.004), [q.x - 0.015, q.y + 0.035, q.z - 0.008]), '#c8ccd3'],
    ]);
  });

/** Wide white coat sleeve with a turned-back cuff. */
export const coatSleeve = () =>
  once('coatSleeve', () =>
    merge([
      [
        tube(
          [
            [0, 0.03, 0.005],
            [0.006, -0.13, 0.012],
            [0.004, -0.26, -0.004],
            [0, -0.38, -0.03],
          ],
          (t) => lerp(0.08, 0.07, t) * (1 + 0.05 * bump(t, 0.55, 0.15)),
          { around: 18, along: 20, caps: [true, false], uv: [2, 1] },
        ),
        '#f6f7f9',
      ],
      [tube([[0, -0.355, -0.027], [0, -0.395, -0.032]], 0.074, { around: 18, along: 3 }), '#e6eaee'],
    ]),
  );

/** The name badge's card (front faces -Z), with a clip. */
export const badgeCard = () =>
  once('badge', () => {
    const g = slab(roundRect(0.1, 0.064, 0.008), 0.004, 0.0015);
    const p = g.attributes.position!;
    const uv = g.attributes.uv!;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.1, 0.5 + p.getY(i) / 0.064);
    return place(g, [0, 0, 0], [0, Math.PI, 0]);
  });

export { blob };
