import * as THREE from 'three';
import { BodyGear, HeadGear, type Fit } from './gear';
import { FurZone, type ModelProps } from './parts';
import { CritterEye, Sculpted, Shine } from './critterBits';
import { chain, cone, ellipsoid, merge, mirrorX, noise3, once, sculpt, smax, smin, smooth, sphere, sweep, tufts, type Sdf, type Vec } from './critterSculpt';

// Mitts: a big-eyed tabby kitten whose ears pop off when hit (rig.pop) and are thrown by Ear Yeet.
// Sculpted: a huge round kitten head with fluffy cheek tufts, whisker pads and a tiny pink nose,
// painted tabby (forehead "M", cheek and back stripes) with a white muzzle, bib and mittens;
// a knitted scarf in the player's colour; toe beans; a ringed tail curling up.

const TABBY = new THREE.Color('#a48a70');
const TABBY_LIGHT = new THREE.Color('#c9b293');
const STRIPE = new THREE.Color('#5a4636');
const WHITE = new THREE.Color('#f6f0e6');
const PINK = new THREE.Color('#ef9aa6');
const LINE = new THREE.Color('#4a3028');

const HEAD: Vec = [0, 0.3, 0];
const EYE: Vec = [0.135, 0.025, -0.2];
const EYE_R = 0.105;

export const MITTS_FIT: Fit = {
  hatY: 0.29,
  hatS: 1.08,
  eye: [0.025, -0.31, 0.135, 0.105],
  nose: [-0.06, -0.3],
  mouth: [-0.095, -0.29],
  neck: [-0.03, 0, 0.19],
  waist: [-0.44, 0, 0.3],
};

// ------------------------------------------------------------------ head

const mouth = mirrorX(chain([[0, -0.085, -0.284], [0.012, -0.1, -0.283], [0.03, -0.104, -0.276], [0.048, -0.094, -0.262]], 0.004));

const headSdf: Sdf = (() => {
  const skull = ellipsoid([0, 0.02, 0.01], [0.33, 0.29, 0.3]);
  const cheeks = mirrorX(ellipsoid([0.19, -0.1, -0.09], [0.16, 0.13, 0.15]));
  const pads = mirrorX(ellipsoid([0.045, -0.095, -0.235], [0.062, 0.05, 0.05]));
  const chin = ellipsoid([0, -0.16, -0.205], [0.05, 0.035, 0.045]);
  // Fluffy tufts sticking out of the cheeks.
  const fluff = mirrorX((x, y, z) =>
    Math.min(
      cone([0.27, -0.1, -0.04], [0.38, -0.16, 0.0], 0.06, 0.008)(x, y, z),
      cone([0.25, -0.16, -0.06], [0.34, -0.25, -0.03], 0.05, 0.008)(x, y, z),
    ),
  );
  const sockets = mirrorX(sphere(EYE, EYE_R + 0.004));
  const shell = sphere(EYE, EYE_R + 0.011);
  const lids = mirrorX((x, y, z) => {
    const ly = y - EYE[1];
    return Math.min(smax(shell(x, y, z), 0.07 - ly + (x - EYE[0]) * 0.15, 0.006), smax(shell(x, y, z), ly + 0.085, 0.006));
  });
  return (x, y, z) => {
    let d = smin(skull(x, y, z), cheeks(x, y, z), 0.08);
    d = smin(d, fluff(x, y, z), 0.04);
    d = smin(d, pads(x, y, z), 0.04);
    d = smin(d, chin(x, y, z), 0.03);
    d = smax(d, -sockets(x, y, z), 0.01);
    return smin(d, lids(x, y, z), 0.02);
  };
})();

const head = once(() =>
  sculpt({
    min: [-0.42, -0.3, -0.33],
    max: [0.42, 0.33, 0.33],
    cell: 0.021,
    sdf: headSdf,
    hide: (x, y, z) => Math.hypot(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]) < EYE_R - 0.01,
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.copy(TABBY).lerp(TABBY_LIGHT, (noise3(x * 25, y * 25, z * 25) - 0.3) * 0.6);
      const ax = Math.abs(x);
      // Forehead "M": three stripes rising from between the eyes, and lines over the crown.
      const fore = smooth(-0.1, -0.2, z) * smooth(0.1, 0.13, y);
      const m = Math.min(Math.abs(x), Math.abs(ax - 0.075 + (y - 0.15) * 0.25));
      out.lerp(STRIPE, smooth(0.022, 0.01, m) * fore);
      const crown = smooth(-0.05, 0.1, z) + smooth(0.2, 0.26, y);
      const bands = Math.abs(Math.sin(Math.atan2(z, y) * 7 + noise3(x * 8, y * 8, z * 8) * 2));
      out.lerp(STRIPE, smooth(0.25, 0.1, bands) * Math.min(1, crown) * smooth(0.0, 0.08, y + 0.02) * 0.9);
      // Cheek stripes: two swoops back from the outer eye corners.
      const cheek = Math.abs(Math.sin((y + 0.03 - (ax - 0.25) * 0.4) * 40));
      out.lerp(STRIPE, smooth(0.3, 0.1, cheek) * smooth(0.22, 0.3, ax) * smooth(0.05, -0.14, y) * smooth(-0.24, -0.05, y) * 0.9);
      // White muzzle, chin and a blaze between the eyes; inner corners lined.
      const muzzle = Math.hypot(x / 0.13, (y + 0.11) / 0.09) * smooth(-0.12, -0.2, z);
      out.lerp(WHITE, smooth(1.3, 0.9, Math.hypot(x / 0.13, (y + 0.11) / 0.09)) * smooth(-0.12, -0.2, z));
      out.lerp(WHITE, smooth(0.035, 0.015, ax) * smooth(0.06, -0.05, y) * smooth(-0.2, -0.26, z) * (muzzle > 0 ? 1 : 1));
      out.lerp(WHITE, smooth(-0.15, -0.26, y) * 0.8);
      // Whisker dots on the pads and the little "w" mouth.
      const dots = Math.hypot(((ax - 0.06) * 60) % 1 - 0.5, ((y + 0.095) * 60) % 1 - 0.5);
      out.lerp(LINE, smooth(0.28, 0.12, dots) * smooth(0.04, 0.05, ax) * smooth(0.1, 0.08, ax) * smooth(-0.12, -0.11, y) * smooth(-0.07, -0.08, y) * 0.7);
      out.lerp(LINE, smooth(0.008, 0.003, mouth(x, y, z)));
    },
  }),
);

const nose = once(() => {
  const ball = ellipsoid([0, -0.062, -0.282], [0.032, 0.02, 0.02], [0.3, 0, 0]);
  const point = cone([0, -0.055, -0.287], [0, -0.08, -0.288], 0.02, 0.006);
  return sculpt({
    min: [-0.05, -0.1, -0.32],
    max: [0.05, -0.03, -0.25],
    cell: 0.0055,
    sdf: (x, y, z) => smin(ball(x, y, z), point(x, y, z), 0.012),
    paint: (_x, y, _z, _nx, _ny, _nz, out) => {
      out.copy(PINK).lerp(new THREE.Color('#c86a7a'), smooth(-0.065, -0.08, y));
    },
  });
});

/** Whiskers: three long white curves from each pad. */
const whiskers = once(() =>
  merge(
    [-1, 1].flatMap((s) =>
      [0, 1, 2].map((k) =>
        sweep({
          pts: [
            [s * 0.07, -0.09 - k * 0.014, -0.27],
            [s * 0.2, -0.08 - k * 0.04, -0.27 + k * 0.02],
            [s * 0.33, -0.1 - k * 0.07, -0.22 + k * 0.03],
          ],
          r: (t) => 0.0032 * (1 - t * 0.7),
          seg: 8,
          sides: 4,
        }),
      ),
    ),
  ),
);

/** An ear: a rounded triangle, hollow and pink inside with pale tufts and a dark tip. */
const ear = once(() => {
  const outer = cone([0, 0, 0.0], [0.01, 0.2, 0.02], 0.1, 0.014);
  const inner = cone([0, 0.02, -0.03], [0.01, 0.19, -0.005], 0.075, 0.006);
  const sq: Sdf = (x, y, z) => smax(outer(x, y, z * 2.1) * 0.5, -inner(x, y, z * 2.1) * 0.5, 0.006);
  return sculpt({
    min: [-0.12, -0.1, -0.08],
    max: [0.12, 0.24, 0.08],
    cell: 0.011,
    sdf: (x, y, z) => Math.max(sq(x, y, z), -0.02 - y),
    paint: (x, y, z, _nx, _ny, nz, out) => {
      out.copy(TABBY);
      out.lerp(PINK, smooth(0.0, -0.6, nz) * smooth(0.004, -0.004, inner(x, y, z * 2.1) * 0.5 - 0.004) * 0.9);
      out.lerp(STRIPE, smooth(0.13, 0.19, y) * 0.8);
    },
  });
});
const earTufts = once(() =>
  tufts([
    { at: [0, 0.01, -0.02], dir: [0.1, 1, -0.6], len: 0.11, r: 0.016, bend: [0.02, 0, -0.02] },
    { at: [0.025, 0.0, -0.015], dir: [0.5, 0.8, -0.6], len: 0.09, r: 0.014 },
    { at: [-0.025, 0.0, -0.015], dir: [-0.4, 0.9, -0.6], len: 0.09, r: 0.014 },
  ]),
);

// ------------------------------------------------------------------ body

const bodySdf: Sdf = (() => {
  const belly = ellipsoid([0, -0.34, 0], [0.3, 0.32, 0.27]);
  const chest = ellipsoid([0, -0.13, -0.05], [0.22, 0.2, 0.2]);
  const bib = ellipsoid([0, -0.1, -0.16], [0.13, 0.12, 0.09]);
  return (x, y, z) => smin(smin(belly(x, y, z), chest(x, y, z), 0.1), bib(x, y, z), 0.05);
})();

const body = once(() =>
  sculpt({
    min: [-0.36, -0.72, -0.33],
    max: [0.36, 0.1, 0.33],
    cell: 0.025,
    sdf: bodySdf,
    hide: (x, y, z) => headSdf(x - HEAD[0], y - HEAD[1], z - HEAD[2]) < -0.02,
    paint: (x, y, z, _nx, _ny, nz, out) => {
      out.copy(TABBY).lerp(TABBY_LIGHT, (noise3(x * 25, y * 25, z * 25) - 0.3) * 0.6);
      // Stripes round the back and sides, broken by noise.
      const band = Math.abs(Math.sin(y * 26 + Math.abs(x) * 6 + noise3(x * 9, y * 9, z * 9) * 2.5));
      out.lerp(STRIPE, smooth(0.3, 0.1, band) * smooth(-0.3, 0.1, z) * 0.9);
      // A white bib and belly.
      out.lerp(WHITE, smooth(-0.35, -0.75, nz) * smooth(0.2, 0.08, Math.abs(x) + noise3(x * 20, y * 20, 0) * 0.05));
    },
  }),
);

/** The scarf: a chunky knitted roll round the neck and one end hanging down the front. */
const scarves = new Map<string, THREE.BufferGeometry>();
function scarf(accent: string) {
  const hit = scarves.get(accent);
  if (hit) return hit;
  const base = new THREE.Color(accent);
  const light = base.clone().lerp(new THREE.Color('#ffffff'), 0.55);
  const shade = base.clone().multiplyScalar(0.62);
  const roll = (x: number, y: number, z: number) => {
    const q = Math.hypot(x / 1.0, (z + 0.01) / 0.95) - 0.19;
    return Math.hypot(q, (y - 0.0) / 0.85) - 0.064;
  };
  const end = cone([0.09, -0.05, -0.19], [0.13, -0.3, -0.23], 0.05, 0.048);
  const g = sculpt({
    min: [-0.25, -0.36, -0.3],
    max: [0.25, 0.06, 0.25],
    cell: 0.015,
    hide: (x, y, z) => bodySdf(x, y, z) < -0.01,
    sdf: (x, y, z) => smin(roll(x, y, z), smax(end(x, y, z), Math.abs(z + 0.22 - (y + 0.05) * 0.15) - 0.018, 0.01), 0.03),
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.copy(base);
      // Knit ribs, two pale stripes on the end and a fringe shade at its bottom.
      const a = Math.atan2(x, z);
      const rib = y > -0.08 ? Math.sin(a * 36) : Math.sin(x * 150);
      out.lerp(shade, (rib * 0.5 + 0.5) * 0.35);
      const s = Math.abs(Math.sin((y + 0.05) * 28));
      out.lerp(light, y < -0.1 ? smooth(0.4, 0.15, s) : 0);
      out.lerp(shade, smooth(-0.26, -0.31, y) * 0.5);
    },
  });
  scarves.set(accent, g);
  return g;
}

// ------------------------------------------------------------------ limbs

const FIST: Vec = [0.03, -0.27, -0.01];

/** A chubby little arm with a white mitten paw: open with toe beans, or (right) a fist. */
function armGeo(fist: boolean) {
  const shoulder = sphere([0, 0, 0], 0.075);
  const arm = cone([0, 0, 0], [0.028, -0.22, -0.005], 0.07, 0.058);
  const paw = fist ? ellipsoid(FIST, [0.062, 0.06, 0.062]) : ellipsoid([FIST[0], FIST[1] - 0.006, FIST[2] - 0.006], [0.062, 0.055, 0.066]);
  const toes = [-1, 0, 1].map((t) =>
    fist ? sphere([FIST[0] + t * 0.03, FIST[1] - 0.02, FIST[2] - 0.052], 0.024) : sphere([FIST[0] + t * 0.03, FIST[1] - 0.05 + Math.abs(t) * 0.006, FIST[2] - 0.03], 0.025),
  );
  return sculpt({
    min: [-0.1, -0.36, -0.11],
    max: [0.13, 0.1, 0.1],
    cell: 0.0135,
    sdf: (x, y, z) => {
      let d = smin(shoulder(x, y, z), arm(x, y, z), 0.03);
      d = smin(d, paw(x, y, z), 0.04);
      for (const t of toes) d = smin(d, t(x, y, z), 0.012);
      return d;
    },
    hide: (x, y, z) => bodySdf(x + 0.27, y - 0.12, z) < -0.03,
    paint: (x, y, z, _nx, _ny, nz, out) => {
      out.copy(TABBY).lerp(TABBY_LIGHT, (noise3(x * 25, y * 25, z * 25) - 0.3) * 0.6);
      const band = Math.abs(Math.sin(y * 30));
      out.lerp(STRIPE, smooth(0.3, 0.1, band) * smooth(-0.2, 0.3, nz + x * 3) * smooth(-0.18, -0.1, y) * 0.8);
      out.lerp(WHITE, smooth(-0.19, -0.23, y));
      if (!fist) {
        const palm = Math.hypot((x - FIST[0]) / 0.03, (y - FIST[1]) / 0.026);
        out.lerp(PINK, smooth(1.1, 0.8, palm) * smooth(0.2, 0.6, nz));
        let bean = 1;
        for (const t of toes) bean = Math.min(bean, t(x, y, z));
        out.lerp(PINK, smooth(0.002, -0.008, bean) * smooth(0.1, 0.5, nz));
      }
    },
  });
}
const armOpen = once(() => armGeo(false));
const armFist = once(() => armGeo(true));

/** A short leg: plump thigh and a white foot with toes and pink beans underneath. */
const leg = once(() => {
  const thigh = ellipsoid([0, -0.05, 0.01], [0.11, 0.13, 0.12]);
  const shin = cone([0, -0.1, 0], [0, -0.27, -0.01], 0.08, 0.065);
  const foot = ellipsoid([0, -0.3, -0.06], [0.08, 0.045, 0.1]);
  const toes = [-1, 0, 1].map((t) => sphere([t * 0.034, -0.31, -0.145 + Math.abs(t) * 0.01], 0.03));
  return sculpt({
    min: [-0.14, -0.36, -0.21],
    max: [0.14, 0.11, 0.15],
    cell: 0.015,
    sdf: (x, y, z) => {
      let d = smin(thigh(x, y, z), shin(x, y, z), 0.05);
      d = smin(d, foot(x, y, z), 0.04);
      for (const t of toes) d = smin(d, t(x, y, z), 0.012);
      return Math.max(d, -0.34 - y);
    },
    hide: (x, y, z) => bodySdf(x + 0.13, y - 0.56, z) < -0.035,
    paint: (x, y, z, _nx, ny, _nz, out) => {
      out.copy(TABBY).lerp(TABBY_LIGHT, (noise3(x * 25, y * 25, z * 25) - 0.3) * 0.6);
      out.lerp(STRIPE, smooth(0.3, 0.1, Math.abs(Math.sin(y * 30))) * smooth(-0.24, -0.1, y) * smooth(0.02, -0.08, y) * 0.8);
      out.lerp(WHITE, smooth(-0.22, -0.26, y));
      out.lerp(PINK, smooth(-0.7, -0.9, ny) * smooth(-0.32, -0.335, y));
    },
  });
});

/** The tail curling up behind, ringed dark, with a dark tip. */
const tail = once(() =>
  sweep({
    pts: Array.from({ length: 10 }, (_, i) => {
      const t = i / 9;
      return [Math.sin(t * 2.2) * 0.06, t * 0.55, Math.sin(t * Math.PI * 0.85) * 0.22] as Vec;
    }),
    r: (t) => 0.05 - t * 0.012 + Math.sin(t * Math.PI) * 0.006,
    seg: 40,
    sides: 10,
    caps: true,
    paint: (t, _a, out) => {
      out.copy(TABBY).lerp(STRIPE, smooth(0.35, 0.6, Math.abs(Math.sin(t * Math.PI * 5.5))) * 0.95);
      out.lerp(STRIPE, smooth(0.86, 0.95, t));
    },
  }),
);

// ------------------------------------------------------------------ model

/** A kitten with huge eyes. Its ears are on the pop joint: they fly off when it's hit. */
export function Mitts({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      <Sculpted geo={body()} />
      <Sculpted geo={scarf(accent)} f={false} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.13, -0.56, 0]}>
          <Sculpted geo={leg()} s={[side, 1, 1]} />
        </group>
      ))}
      <group ref={rig.armL} position={[-0.27, -0.12, 0]}>
        <Sculpted geo={armOpen()} s={[-1, 1, 1]} />
      </group>
      <group ref={rig.armR} position={[0.27, -0.12, 0]}>
        <Sculpted geo={armFist()} />
        <group ref={rig.handR} position={FIST as [number, number, number]} />
      </group>
      <group ref={rig.tail} position={[0, -0.5, 0.22]}>
        <Sculpted geo={tail()} />
      </group>
      <group ref={rig.head} position={HEAD as [number, number, number]}>
        <Sculpted geo={head()} />
        <Sculpted geo={nose()} f={false} />
        <Shine p={[0.012, -0.052, -0.3]} r={0.006} />
        <Sculpted geo={whiskers()} c="#fbf8f2" vc={false} f={false} shadow={false} />
        <CritterEye p={[-EYE[0], EYE[1], EYE[2]]} r={EYE_R} style="kitten" look={[0.1, 0.06]} />
        <CritterEye p={[EYE[0], EYE[1], EYE[2]]} r={EYE_R} style="kitten" look={[-0.1, 0.06]} />
        {/* The ears, which leave when upset (and get thrown by Ear Yeet). */}
        <group position={[0, 0.2, 0.0]}>
          <group ref={rig.pop}>
            {[-1, 1].map((side) => (
              <group key={side} position={[side * 0.18, 0, 0.01]} rotation={[-0.1, side * -0.25, -side * 0.38]}>
                <Sculpted geo={ear()} />
                <Sculpted geo={earTufts()} c="#f3ebe0" vc={false} />
              </group>
            ))}
          </group>
        </group>
        <HeadGear hat={hat} face={face} fit={MITTS_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={MITTS_FIT} accent={accent} />
    </FurZone.Provider>
  );
}
