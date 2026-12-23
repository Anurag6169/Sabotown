import * as THREE from 'three';
import { BodyGear, HeadGear, type Fit } from './gear';
import { FurZone, type ModelProps } from './parts';
import { CritterEye, Sculpted, Shine } from './critterBits';
import {
  blend,
  chain,
  cone,
  ellipsoid,
  merge,
  mirrorX,
  noise3,
  once,
  sculpt,
  smax,
  smin,
  smooth,
  sphere,
  sweep,
  torus,
  type Sdf,
  type Vec,
} from './critterSculpt';

// Pugsy: a grumpy, smug pug in underpants (player colour) and a dog tag. Sculpted: a domed skull
// with heavy brows, a nose roll, a flat black-masked muzzle with jowls and an underbite, bulging
// half-lidded eyes; a barrel chest with neck rolls; paws with toes and black pads; a corkscrew tail.

const FAWN = new THREE.Color('#d9ad7f');
const FAWN_LIGHT = new THREE.Color('#efd6b2');
const FAWN_DEEP = new THREE.Color('#b78a5d');
const MASK = new THREE.Color('#2d2321');
const MASK_SOFT = new THREE.Color('#5a4336');
const PAD = new THREE.Color('#2a2020');
const MOUTH = new THREE.Color('#1a0f10');

const HEAD_Y = 0.42;
const EYE: Vec = [0.13, 0.035, -0.215];
const EYE_R = 0.088;

export const PUGSY_FIT: Fit = {
  hatY: 0.28,
  hatS: 1.08,
  eye: [0.035, -0.3, 0.125, 0.085],
  nose: [-0.02, -0.34],
  mouth: [-0.075, -0.32],
  neck: [0.14, 0, 0.215],
  waist: [-0.37, 0, 0.36],
  own: ['briefs', 'dogtag'],
};

// ------------------------------------------------------------------ head

/** A point just under the skull's surface (for wrinkle rolls). */
function onSkull(x: number, y: number, sink = 0.004): Vec {
  const k = 1 - (x / 0.3) ** 2 - ((y - 0.04) / 0.26) ** 2;
  return [x, y, 0.03 - 0.27 * Math.sqrt(Math.max(0.02, k)) + sink];
}

const wrinkles: Sdf[] = [0.165, 0.205, 0.24].map((y, i) => {
  const w = 0.11 - i * 0.02;
  return chain(
    [-1, -0.5, 0, 0.5, 1].map((t) => onSkull(t * w, y - Math.abs(t) * 0.03 + (t === 0 ? -0.012 : 0))),
    0.011 - i * 0.002,
    0.011 - i * 0.002,
    0.01,
  );
});
const noseRoll = chain(
  [
    [-0.085, -0.035, -0.275],
    [-0.055, 0.01, -0.292],
    [0, 0.03, -0.3],
    [0.055, 0.01, -0.292],
    [0.085, -0.035, -0.275],
  ],
  0.024,
  0.024,
  0.03,
);
const mouthLine = chain(
  [
    [-0.1, -0.16, -0.24],
    [-0.05, -0.148, -0.285],
    [0, -0.142, -0.298],
    [0.05, -0.148, -0.285],
    [0.1, -0.16, -0.24],
  ],
  0.009,
);
const eyeSockets = mirrorX(sphere(EYE, EYE_R + 0.004));
/** Heavy upper lids (smug), lower rims; part of the head so they melt into the face. */
const lids: Sdf = (() => {
  const shell = sphere(EYE, EYE_R + 0.013);
  const lower = sphere(EYE, EYE_R + 0.008);
  return mirrorX((x, y, z) => {
    const ly = y - EYE[1];
    const lx = x - EYE[0];
    // The upper lid's edge slopes down toward the nose: grumpy.
    const upper = smax(shell(x, y, z), 0.036 - lx * 0.3 - ly, 0.006);
    const low = smax(lower(x, y, z), ly + 0.07, 0.006);
    return Math.min(upper, low);
  });
})();

const headSdf: Sdf = (() => {
  const skull = ellipsoid([0, 0.04, 0.03], [0.3, 0.26, 0.27]);
  const cheeks = mirrorX(ellipsoid([0.15, -0.075, -0.11], [0.15, 0.14, 0.14]));
  const muzzle = ellipsoid([0, -0.07, -0.205], [0.15, 0.105, 0.095]);
  const jowls = mirrorX(ellipsoid([0.085, -0.135, -0.205], [0.085, 0.072, 0.078]));
  const jaw = ellipsoid([0, -0.178, -0.215], [0.085, 0.048, 0.088]);
  const brows = mirrorX(ellipsoid([0.115, 0.125, -0.2], [0.085, 0.034, 0.055], [0, -0.2, 0.32]));
  const furrow = cone([0, 0.06, -0.3], [0, 0.17, -0.27], 0.012, 0.008);
  return (x, y, z) => {
    let d = smin(skull(x, y, z), cheeks(x, y, z), 0.07);
    d = smin(d, muzzle(x, y, z), 0.05);
    d = smin(d, jowls(x, y, z), 0.03);
    d = smin(d, jaw(x, y, z), 0.02);
    d = smin(d, brows(x, y, z), 0.04);
    d = smin(d, noseRoll(x, y, z), 0.035);
    for (const w of wrinkles) d = smin(d, w(x, y, z), 0.012);
    d = smax(d, -furrow(x, y, z), 0.012);
    d = smax(d, -mouthLine(x, y, z), 0.008);
    d = smax(d, -eyeSockets(x, y, z), 0.01);
    d = smin(d, lids(x, y, z), 0.02);
    return d;
  };
})();

const head = once(() =>
  sculpt({
    min: [-0.34, -0.26, -0.33],
    max: [0.34, 0.33, 0.33],
    cell: 0.0175,
    sdf: headSdf,
    // Behind the eyeballs and down inside the neck.
    hide: (x, y, z) => Math.hypot(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]) < EYE_R - 0.01 || bodySdf(x, y + HEAD_Y, z) < -0.03,
    paint: (x, y, z, _nx, ny, _nz, out) => {
      out.copy(FAWN);
      // Paler cheeks and chin sides, a deeper back of the head.
      out.lerp(FAWN_LIGHT, smooth(0.0, -0.15, y) * smooth(0.05, -0.15, z) * 0.6);
      out.lerp(FAWN_DEEP, smooth(0.0, 0.25, z) * 0.35);
      out.lerp(FAWN_DEEP, (noise3(x * 30, y * 30, z * 30) - 0.5) * 0.5);
      // The black mask: muzzle, jowls and a smudge around each eye; soft edges.
      const m = (x / 0.19) ** 2 + ((y + 0.08) / 0.15) ** 2;
      const ex = Math.abs(x) - EYE[0];
      const ey = y - EYE[1];
      const around = Math.sqrt(ex * ex + ey * ey);
      const mask = Math.max(smooth(1.15, 0.75, m) * smooth(-0.1, -0.2, z), smooth(0.13, 0.1, around) * smooth(-0.12, -0.2, z));
      out.lerp(MASK, mask);
      // Shading in the wrinkles: dark on their underside, so the rolls read.
      let w = 1;
      for (const r of wrinkles) w = Math.min(w, r(x, y, z));
      const fold = smooth(0.02, 0.0, w) * smooth(0.2, -0.4, ny);
      out.lerp(MASK_SOFT, fold * 0.6 * (1 - mask));
      // The forehead's dark "thumbprint".
      const tp = Math.hypot(x / 0.05, (y - 0.21) / 0.07);
      out.lerp(MASK_SOFT, smooth(1, 0.3, tp) * 0.55 * smooth(-0.1, -0.2, z));
      // The mouth: near black in the crease.
      out.lerp(MOUTH, smooth(0.016, 0.004, mouthLine(x, y, z)));
    },
  }),
);

const nose = once(() => {
  const ball = ellipsoid([0, -0.03, -0.312], [0.064, 0.04, 0.034], [-0.25, 0, 0]);
  const nostril = mirrorX(ellipsoid([0.03, -0.04, -0.342], [0.02, 0.006, 0.02], [0, 0, -0.75]));
  const groove = cone([0, -0.03, -0.348], [0, -0.07, -0.334], 0.005, 0.005);
  return sculpt({
    min: [-0.08, -0.08, -0.36],
    max: [0.08, 0.02, -0.27],
    cell: 0.008,
    sdf: (x, y, z) => smax(smax(ball(x, y, z), -nostril(x, y, z), 0.008), -groove(x, y, z), 0.004),
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.set('#2b2224');
      out.lerp(new THREE.Color('#0a0707'), smooth(0.006, -0.002, nostril(x, y, z)));
    },
  });
});

/** A folded "button" ear: the base rises from the skull and the flap folds forward over it. */
const ear = once(() => {
  const base = ellipsoid([0, 0.01, 0], [0.06, 0.07, 0.022], [0, 0, 0]);
  const flap = ellipsoid([0.0, -0.02, -0.035], [0.072, 0.06, 0.018], [-1.0, 0, 0]);
  return sculpt({
    min: [-0.09, -0.09, -0.08],
    max: [0.09, 0.09, 0.04],
    cell: 0.013,
    sdf: (x, y, z) => smin(base(x, y, z), flap(x, y, z), 0.02),
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.set('#2c2321');
      out.lerp(new THREE.Color('#4a3a31'), noise3(x * 40, y * 40, z * 40) * 0.5);
    },
  });
});

const teeth = once(() =>
  merge(
    [-1, 1].map((s) => {
      const g = new THREE.ConeGeometry(0.011, 0.026, 6);
      g.translate(s * 0.03, -0.142, -0.293);
      g.deleteAttribute('uv');
      return g;
    }),
  ),
);

// ------------------------------------------------------------------ body

const bodySdf: Sdf = (() => {
  const torso = ellipsoid([0, -0.2, 0], [0.33, 0.4, 0.29]);
  const chest = ellipsoid([0, -0.03, -0.07], [0.27, 0.24, 0.24]);
  const belly = ellipsoid([0, -0.32, -0.06], [0.3, 0.25, 0.27]);
  const rump = ellipsoid([0, -0.42, 0.08], [0.29, 0.2, 0.24]);
  const neck = cone([0, 0.04, 0.0], [0, 0.32, -0.01], 0.205, 0.17);
  const rolls = [torus([0, 0.13, -0.005], 0.19, 0.035, [0.12, 0, 0]), torus([0, 0.215, -0.01], 0.17, 0.03, [0.15, 0, 0])];
  return (x, y, z) => {
    let d = smin(torso(x, y, z), chest(x, y, z), 0.08);
    d = smin(d, belly(x, y, z), 0.08);
    d = smin(d, rump(x, y, z), 0.08);
    d = smin(d, neck(x, y, z), 0.06);
    for (const r of rolls) d = smin(d, r(x, y, z), 0.025);
    return d;
  };
})();

const body = once(() =>
  sculpt({
    min: [-0.4, -0.4, -0.4],
    max: [0.4, 0.4, 0.38],
    cell: 0.025,
    // Under the briefs nothing shows: stop at the waistband.
    sdf: (x, y, z) => Math.max(bodySdf(x, y, z), -0.37 - y),
    hide: (x, y, z, _nx, ny) => (ny < -0.8 && y < -0.33) || headSdf(x, y - HEAD_Y, z) < -0.02,
    paint: (x, y, z, _nx, _ny, nz, out) => {
      out.copy(FAWN);
      // Cream chest and belly; a darker trace down the spine.
      out.lerp(FAWN_LIGHT, smooth(-0.1, -0.7, nz) * smooth(0.25, 0.05, Math.abs(x)) * 0.85);
      out.lerp(FAWN_DEEP, smooth(0.08, 0.02, Math.abs(x)) * smooth(0.1, 0.25, z) * 0.6);
      out.lerp(FAWN_DEEP, (noise3(x * 25, y * 25, z * 25) - 0.5) * 0.45);
    },
  }),
);

/** The underpants: a skin over the hips, cut high at the leg holes. */
const briefs = once(() => {
  const waist = -0.36;
  return sculpt({
    min: [-0.4, -0.7, -0.4],
    max: [0.4, -0.3, 0.38],
    cell: 0.021,
    hide: (_x, y, _z, _nx, ny) => ny > 0.8 && y > -0.38,
    sdf: (x, y, z) => {
      const skin = bodySdf(x, y, z) - 0.016;
      const legHole = -0.66 + 0.17 * smooth(0.03, 0.22, Math.abs(x)) * smooth(0.3, -0.05, z);
      return smax(skin, Math.max(y - waist, legHole - y), 0.008);
    },
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.setRGB(1, 1, 1);
      // Stitching: a hem along the leg holes and a seam down the front.
      const legHole = -0.66 + 0.17 * smooth(0.03, 0.22, Math.abs(x)) * smooth(0.3, -0.05, z);
      const hem = smooth(0.03, 0.018, y - legHole) * smooth(0.012, 0.02, y - legHole);
      const seam = smooth(0.012, 0.004, Math.abs(x)) * smooth(-0.1, -0.25, z) * smooth(-0.4, -0.45, y);
      out.multiplyScalar(1 - 0.32 * Math.max(hem, seam));
      out.multiplyScalar(0.9 + 0.1 * smooth(-0.66, -0.4, y));
    },
  });
});

const waistband = once(() =>
  sculpt({
    min: [-0.42, -0.42, -0.42],
    max: [0.42, -0.32, 0.4],
    cell: 0.014,
    sdf: (x, y, z) => smax(bodySdf(x, y, z) - 0.026, Math.abs(y + 0.375) - 0.022, 0.006),
    hide: (x, y, z) => bodySdf(x, y, z) < 0.0,
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.set('#1d2536');
      // Two pale stripes and a woven label at the back.
      const s = Math.abs(Math.abs(y + 0.375) - 0.011);
      out.lerp(new THREE.Color('#dfe8f3'), smooth(0.006, 0.002, s));
      const lbl = Math.max(Math.abs(x) - 0.04, Math.abs(y + 0.375) - 0.012);
      out.lerp(new THREE.Color('#f2d04a'), smooth(0.004, 0, lbl) * smooth(0.1, 0.2, z));
    },
  }),
);

/** The dog-tag chain: beads round the neck. */
const tagChain = once(() =>
  sweep({
    pts: Array.from({ length: 25 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return [Math.sin(a) * 0.212, 0.1 + Math.cos(a) * 0.04, -Math.cos(a) * 0.2] as Vec;
    }),
    r: (t) => 0.009 * (1 + 0.45 * Math.abs(Math.sin(t * Math.PI * 46))),
    seg: 120,
    sides: 6,
  }),
);

/** A bone-shaped tag, embossed with a paw print. */
const tag = once(() => {
  const s = new THREE.Shape();
  const w = 0.045;
  const h = 0.022;
  const k = 0.019;
  s.moveTo(-w, -h);
  s.lineTo(w, -h);
  s.absarc(w + k * 0.5, -h + k * 0.2, k, -Math.PI * 0.8, Math.PI * 0.6, false);
  s.absarc(w + k * 0.5, h - k * 0.2, k, -Math.PI * 0.6, Math.PI * 0.8, false);
  s.lineTo(-w, h);
  s.absarc(-w - k * 0.5, h - k * 0.2, k, Math.PI * 0.2, Math.PI * 1.6, false);
  s.absarc(-w - k * 0.5, -h + k * 0.2, k, Math.PI * 0.4, Math.PI * 1.8, false);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -0.003);
  g.deleteAttribute('uv');
  return g;
});
const tagPaw = once(() =>
  merge(
    [
      [0, -0.006, 0.018],
      [-0.016, 0.01, 0.009],
      [-0.006, 0.017, 0.007],
      [0.006, 0.017, 0.007],
      [0.016, 0.01, 0.009],
    ].map(([x, y, r]) => {
      const g = new THREE.SphereGeometry(r!, 10, 6);
      g.scale(1, 0.85, 0.25);
      g.translate(x!, y!, -0.006);
      g.deleteAttribute('uv');
      return g;
    }),
  ),
);

// ------------------------------------------------------------------ limbs

/** An arm from the shoulder (origin): chubby, ending in an open paw or (right) a closed fist. */
function armGeo(fist: boolean) {
  const shoulder = sphere([0, 0, 0], 0.088);
  const upper = cone([0, 0, 0], [0.025, -0.14, 0], 0.085, 0.07);
  const fore = cone([0.025, -0.14, 0], [0.04, -0.245, -0.008], 0.07, 0.06);
  const P: Vec = [0.042, -0.29, -0.012];
  const paw = fist ? ellipsoid(P, [0.062, 0.062, 0.066]) : ellipsoid([P[0], P[1], P[2] - 0.006], [0.064, 0.052, 0.07]);
  // Toes: along the bottom of an open paw; curled knuckles at the front of the fist.
  const toes = [-1.5, -0.5, 0.5, 1.5].map((t) =>
    fist ? sphere([P[0] + t * 0.026, P[1] - 0.02, P[2] - 0.055 + Math.abs(t) * 0.008], 0.024) : sphere([P[0] + t * 0.026, P[1] - 0.05 + Math.abs(t) * 0.006, P[2] - 0.03], 0.024),
  );
  const sdf: Sdf = (x, y, z) => {
    let d = smin(shoulder(x, y, z), upper(x, y, z), 0.03);
    d = smin(d, fore(x, y, z), 0.04);
    d = smin(d, paw(x, y, z), 0.03);
    for (const t of toes) d = smin(d, t(x, y, z), 0.012);
    return d;
  };
  return sculpt({
    min: [-0.12, -0.39, -0.12],
    max: [0.14, 0.11, 0.11],
    cell: 0.019,
    sdf,
    // The top of the shoulder sits inside the body.
    hide: (x, y, z) => bodySdf(x + 0.31, y + 0.03, z) < -0.03,
    paint: (x, y, z, _nx, ny, nz, out) => {
      out.copy(FAWN);
      out.lerp(FAWN_LIGHT, smooth(-0.2, -0.3, y) * 0.7);
      out.lerp(FAWN_DEEP, (noise3(x * 30, y * 30, z * 30) - 0.5) * 0.4);
      // Black pads on the palm side (back of a hanging paw) and toe beans; dark claw tips.
      if (!fist) {
        const palm = Math.hypot((x - P[0]) / 0.04, (y - P[1] + 0.012) / 0.035);
        out.lerp(PAD, smooth(1.05, 0.8, palm) * smooth(0.1, 0.5, nz));
        let bean = 1;
        for (const t of toes) bean = Math.min(bean, t(x, y, z));
        out.lerp(PAD, smooth(-0.004, -0.012, bean - 0.0) * smooth(-0.3, -0.7, ny));
      } else {
        out.lerp(FAWN_DEEP, smooth(-0.3, -0.37, y) * 0.3);
      }
    },
  });
}
const armOpen = once(() => armGeo(false));
const armFist = once(() => armGeo(true));
const FIST: Vec = [0.042, -0.29, -0.012];

/** Claws: little dark cones at the toe tips (open paw) or knuckles (fist). */
function clawGeo(fist: boolean, foot: boolean) {
  return merge(
    [-1.5, -0.5, 0.5, 1.5].map((t) => {
      const g = new THREE.ConeGeometry(0.008, 0.024, 5);
      if (foot) {
        g.rotateX(-Math.PI / 2 - 0.5);
        g.translate(t * 0.03, -0.322, -0.19);
      } else if (fist) {
        g.rotateX(-Math.PI / 2 - 1.2);
        g.translate(FIST[0] + t * 0.026, FIST[1] - 0.045, FIST[2] - 0.072);
      } else {
        g.rotateX(Math.PI + 0.35);
        g.translate(FIST[0] + t * 0.026, FIST[1] - 0.085 + Math.abs(t) * 0.006, FIST[2] - 0.048);
      }
      g.deleteAttribute('uv');
      return g;
    }),
  );
}
const clawsOpen = once(() => clawGeo(false, false));
const clawsFist = once(() => clawGeo(true, false));
const clawsFoot = once(() => clawGeo(false, true));

/** A leg from the hip (origin): a big haunch, short shin and a paw with four toes. */
const leg = once(() => {
  const thigh = ellipsoid([0, -0.04, 0.01], [0.12, 0.13, 0.13]);
  const shin = cone([0, -0.1, 0.0], [0, -0.29, -0.015], 0.085, 0.07);
  const foot = ellipsoid([0, -0.315, -0.065], [0.085, 0.042, 0.11]);
  const toes = [-1.5, -0.5, 0.5, 1.5].map((t) => ellipsoid([t * 0.03, -0.322, -0.155 + Math.abs(t) * 0.012], [0.026, 0.026, 0.03]));
  return sculpt({
    min: [-0.15, -0.37, -0.22],
    max: [0.15, 0.12, 0.17],
    cell: 0.02,
    hide: (x, y, z) => bodySdf(x + 0.15, y - 0.545, z) < -0.035,
    sdf: (x, y, z) => {
      let d = smin(thigh(x, y, z), shin(x, y, z), 0.05);
      d = smin(d, foot(x, y, z), 0.04);
      for (const t of toes) d = smin(d, t(x, y, z), 0.012);
      return Math.max(d, -0.36 - y);
    },
    paint: (x, y, z, _nx, ny, _nz, out) => {
      out.copy(FAWN);
      out.lerp(FAWN_LIGHT, smooth(-0.22, -0.3, y) * 0.7);
      out.lerp(FAWN_DEEP, (noise3(x * 30, y * 30, z * 30) - 0.5) * 0.4);
      out.lerp(PAD, smooth(-0.6, -0.85, ny) * smooth(-0.33, -0.35, y));
    },
  });
});

/** The corkscrew tail, curled tight on the rump. */
const tail = once(() =>
  sweep({
    pts: Array.from({ length: 14 }, (_, i) => {
      const t = i / 13;
      const a = -Math.PI / 2 + t * Math.PI * 2.6;
      const R = 0.075 * (1 - t * 0.55);
      return [Math.cos(a) * R, 0.075 + Math.sin(a) * R, 0.02 + t * 0.07] as Vec;
    }),
    r: (t) => 0.036 * (1 - t * 0.45),
    seg: 40,
    sides: 10,
    caps: true,
    paint: (t, _a, out) => {
      out.copy(FAWN).lerp(MASK_SOFT, smooth(0.75, 1, t) * 0.6);
    },
  }),
);

// ------------------------------------------------------------------ model

/** A pug sitting pretty in his best underpants (player colour) and a dog tag. */
export function Pugsy({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      <Sculpted geo={body()} />
      <Sculpted geo={briefs()} c={accent} f={false} />
      <Sculpted geo={waistband()} f={false} />
      <Sculpted geo={tagChain()} c="#c3c7cd" vc={false} f={false} />
      <group position={[0, -0.03, -0.322]} rotation={[-0.32, 0, 0]} scale={1.6}>
        <Sculpted geo={tag()} c="#d9dde2" vc={false} f={false} />
        <Sculpted geo={tagPaw()} c="#8a9099" vc={false} f={false} />
        <Shine p={[0.03, 0.012, -0.008]} r={0.006} />
      </group>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.15, -0.545, 0]}>
          <Sculpted geo={leg()} s={[side, 1, 1]} />
          <Sculpted geo={clawsFoot()} c="#2a2222" vc={false} f={false} s={[side, 1, 1]} />
        </group>
      ))}
      <group ref={rig.armL} position={[-0.31, 0.03, 0]}>
        <Sculpted geo={armOpen()} s={[-1, 1, 1]} />
        <Sculpted geo={clawsOpen()} c="#2a2222" vc={false} f={false} s={[-1, 1, 1]} />
      </group>
      <group ref={rig.armR} position={[0.31, 0.03, 0]}>
        <Sculpted geo={armFist()} />
        <Sculpted geo={clawsFist()} c="#2a2222" vc={false} f={false} />
        <group ref={rig.handR} position={FIST as [number, number, number]} />
      </group>
      <group ref={rig.tail} position={[0, -0.24, 0.25]}>
        <Sculpted geo={tail()} vc />
      </group>
      <group ref={rig.head} position={[0, HEAD_Y, 0]}>
        <Sculpted geo={head()} />
        <Sculpted geo={nose()} f={false} />
        <Shine p={[0.022, -0.008, -0.343]} r={0.009} />
        <Sculpted geo={teeth()} c="#f3eee2" vc={false} f={false} />
        <CritterEye p={[-EYE[0], EYE[1], EYE[2]]} r={EYE_R} style="pug" look={[0.12, 0.05]} />
        <CritterEye p={[EYE[0], EYE[1], EYE[2]]} r={EYE_R} style="pug" look={[-0.12, 0.05]} />
        {[-1, 1].map((side) => (
          <Sculpted key={side} geo={ear()} p={[side * 0.235, 0.2, -0.02]} r={[0.2, side * -0.5, side * -0.55]} s={[side, 1, 1]} />
        ))}
        <HeadGear hat={hat} face={face} fit={PUGSY_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={PUGSY_FIT} accent={accent} />
    </FurZone.Provider>
  );
}
