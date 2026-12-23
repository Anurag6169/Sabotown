import * as THREE from 'three';
import { BodyGear, HeadGear, type Fit } from './gear';
import { FurZone, type ModelProps } from './parts';
import { CritterEye, Sculpted, Shine } from './critterBits';
import { chain, cone, ellipsoid, merge, mirrorX, noise3, once, sculpt, smax, smin, smooth, sphere, sweep, tufts, type Sdf, type Vec } from './critterSculpt';

// Meowl: a real cat's face on an owl's body. Sculpted: a ginger tabby head with almond amber eyes
// (slit pupils, dark-lined lids), whisker pads, cheek ruffs and tufted ears; a plump owl body,
// a white chest of scalloped feathers and a speckled brown back; wings for arms, layered and
// barred, ending in feather "fingers" tipped in the player's colour (the right wing's curl round
// its grip, rig.handR); feathered legs with dark talons; a fanned, barred tail.

const GINGER = new THREE.Color('#c88b4e');
const GINGER_LIGHT = new THREE.Color('#e2b077');
const STRIPE = new THREE.Color('#7b4723');
const CREAM = new THREE.Color('#f8f0e2');
const PINK = new THREE.Color('#e88d98');
const LINE = new THREE.Color('#3a2418');
const OWL = new THREE.Color('#a8733f');
const OWL_DARK = new THREE.Color('#5d3b1f');
const OWL_PALE = new THREE.Color('#e9d6b6');
const SCALLOP = new THREE.Color('#bda283');

const HEAD: Vec = [0, 0.32, 0];
const EYE: Vec = [0.118, 0.04, -0.205];
const EYE_R = 0.074;

export const MEOWL_FIT: Fit = {
  hatY: 0.27,
  eye: [0.04, -0.29, 0.118, 0.075],
  nose: [-0.045, -0.31],
  mouth: [-0.085, -0.3],
  neck: [0.09, 0, 0.26],
  waist: [-0.5, 0, 0.33],
};

// ------------------------------------------------------------------ head

const mouth = mirrorX(chain([[0, -0.07, -0.29], [0.01, -0.088, -0.288], [0.028, -0.092, -0.28], [0.042, -0.084, -0.268]], 0.004));

/** Almond lids: the opening narrows to points, the outer corners tilted up. */
function lidCut(x: number, y: number) {
  const lx = x - EYE[0];
  const ly = y - EYE[1];
  return { up: 0.03 + lx * 0.3 - ly, down: ly + 0.032 - lx * 0.25 };
}

const headSdf: Sdf = (() => {
  const skull = ellipsoid([0, 0.03, 0.01], [0.3, 0.265, 0.28]);
  const cheeks = mirrorX(ellipsoid([0.18, -0.08, -0.09], [0.15, 0.13, 0.14]));
  const ruff = mirrorX((x, y, z) =>
    Math.min(cone([0.25, -0.08, -0.03], [0.35, -0.15, 0.02], 0.055, 0.008)(x, y, z), cone([0.22, -0.15, -0.05], [0.29, -0.25, -0.01], 0.045, 0.008)(x, y, z)),
  );
  const pads = mirrorX(ellipsoid([0.04, -0.085, -0.24], [0.055, 0.045, 0.045]));
  const chin = ellipsoid([0, -0.145, -0.21], [0.045, 0.032, 0.04]);
  const bridge = ellipsoid([0, -0.0, -0.24], [0.035, 0.06, 0.04]);
  const sockets = mirrorX(sphere(EYE, EYE_R + 0.004));
  const shell = sphere(EYE, EYE_R + 0.011);
  const lids = mirrorX((x, y, z) => {
    const c = lidCut(x, y);
    return Math.min(smax(shell(x, y, z), c.up, 0.005), smax(shell(x, y, z), c.down, 0.005));
  });
  return (x, y, z) => {
    let d = smin(skull(x, y, z), cheeks(x, y, z), 0.08);
    d = smin(d, ruff(x, y, z), 0.04);
    d = smin(d, pads(x, y, z), 0.035);
    d = smin(d, chin(x, y, z), 0.03);
    d = smin(d, bridge(x, y, z), 0.05);
    d = smax(d, -sockets(x, y, z), 0.01);
    return smin(d, lids(x, y, z), 0.015);
  };
})();

const head = once(() =>
  sculpt({
    min: [-0.38, -0.28, -0.31],
    max: [0.38, 0.31, 0.31],
    cell: 0.021,
    sdf: headSdf,
    hide: (x, y, z) => Math.hypot(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]) < EYE_R - 0.01,
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.copy(GINGER).lerp(GINGER_LIGHT, (noise3(x * 25, y * 25, z * 25) - 0.3) * 0.6);
      const ax = Math.abs(x);
      const front = smooth(-0.08, -0.2, z);
      // Forehead "M" and bands over the crown.
      const m = Math.min(ax, Math.abs(ax - 0.07 + (y - 0.15) * 0.25), Math.abs(ax - 0.035 + (y - 0.16) * 0.1));
      out.lerp(STRIPE, smooth(0.018, 0.008, m) * front * smooth(0.1, 0.13, y));
      const bands = Math.abs(Math.sin(Math.atan2(z, y) * 7 + noise3(x * 8, y * 8, z * 8) * 2));
      out.lerp(STRIPE, smooth(0.25, 0.1, bands) * Math.min(1, smooth(-0.05, 0.1, z) + smooth(0.2, 0.26, y)) * smooth(0.0, 0.08, y + 0.02) * 0.9);
      // Cheek stripes swooping back from the eyes.
      const cheek = Math.abs(Math.sin((y + 0.02 - (ax - 0.22) * 0.35) * 38));
      out.lerp(STRIPE, smooth(0.3, 0.1, cheek) * smooth(0.2, 0.27, ax) * smooth(0.06, -0.12, y) * smooth(-0.22, -0.04, y) * 0.9);
      // Cream muzzle, chin and the inner fluff of the cheeks.
      out.lerp(CREAM, smooth(1.3, 0.9, Math.hypot(x / 0.12, (y + 0.1) / 0.08)) * smooth(-0.12, -0.2, z));
      out.lerp(CREAM, smooth(-0.13, -0.24, y) * 0.85);
      // Eyeliner round the almond, and a stripe down from the inner corners.
      const ed = Math.hypot(ax - EYE[0], y - EYE[1], z - EYE[2]);
      const c = lidCut(ax, y);
      out.lerp(LINE, smooth(EYE_R + 0.026, EYE_R + 0.012, ed) * smooth(0.012, 0.0, Math.min(Math.abs(c.up), Math.abs(c.down))));
      // Whisker dots and the mouth.
      const dots = Math.hypot((((ax - 0.05) * 60) % 1) - 0.5, (((y + 0.08) * 60) % 1) - 0.5);
      out.lerp(LINE, smooth(0.28, 0.12, dots) * smooth(0.035, 0.045, ax) * smooth(0.09, 0.075, ax) * smooth(-0.11, -0.1, y) * smooth(-0.06, -0.07, y) * 0.7);
      out.lerp(LINE, smooth(0.008, 0.003, mouth(x, y, z)));
    },
  }),
);

const nose = once(() => {
  const ball = ellipsoid([0, -0.045, -0.272], [0.026, 0.016, 0.018], [0.3, 0, 0]);
  const point = cone([0, -0.04, -0.277], [0, -0.062, -0.276], 0.017, 0.005);
  return sculpt({
    min: [-0.04, -0.08, -0.3],
    max: [0.04, -0.02, -0.24],
    cell: 0.005,
    sdf: (x, y, z) => smin(ball(x, y, z), point(x, y, z), 0.01),
    paint: (_x, y, _z, _nx, _ny, _nz, out) => {
      out.copy(PINK).lerp(new THREE.Color('#b8606e'), smooth(-0.05, -0.064, y));
    },
  });
});

const whiskers = once(() =>
  merge(
    [-1, 1].flatMap((s) =>
      [0, 1, 2].map((k) =>
        sweep({
          pts: [
            [s * 0.06, -0.075 - k * 0.012, -0.26],
            [s * 0.18, -0.065 - k * 0.035, -0.26 + k * 0.02],
            [s * 0.3, -0.085 - k * 0.065, -0.21 + k * 0.03],
          ],
          r: (t) => 0.003 * (1 - t * 0.7),
          seg: 8,
          sides: 4,
        }),
      ),
    ),
  ),
);

const ear = once(() => {
  const outer = cone([0, 0, 0.0], [0.01, 0.19, 0.02], 0.095, 0.012);
  const inner = cone([0, 0.02, -0.03], [0.01, 0.18, -0.005], 0.07, 0.006);
  return sculpt({
    min: [-0.12, -0.1, -0.08],
    max: [0.12, 0.23, 0.08],
    cell: 0.011,
    sdf: (x, y, z) => Math.max(smax(outer(x, y, z * 2.1) * 0.5, -inner(x, y, z * 2.1) * 0.5, 0.006), -0.02 - y),
    paint: (x, y, z, _nx, _ny, nz, out) => {
      out.copy(GINGER);
      out.lerp(PINK, smooth(0.0, -0.6, nz) * smooth(0.004, -0.004, inner(x, y, z * 2.1) * 0.5 - 0.004) * 0.75);
      out.lerp(STRIPE, smooth(0.12, 0.18, y) * 0.7);
    },
  });
});
const earTufts = once(() =>
  tufts([
    { at: [0, 0.01, -0.02], dir: [0.1, 1, -0.6], len: 0.1, r: 0.015, bend: [0.02, 0, -0.02] },
    { at: [0.02, 0.0, -0.015], dir: [0.5, 0.8, -0.6], len: 0.08, r: 0.013 },
    { at: [0.005, 0.17, 0.0], dir: [0.1, 1, 0.1], len: 0.07, r: 0.01 },
  ]),
);

// ------------------------------------------------------------------ body

const bodySdf: Sdf = (() => {
  const pear = ellipsoid([0, -0.3, 0], [0.33, 0.42, 0.3]);
  const chest = ellipsoid([0, -0.2, -0.1], [0.27, 0.33, 0.22]);
  const shoulders = ellipsoid([0, 0.02, 0.0], [0.27, 0.13, 0.22]);
  return (x, y, z) => smin(smin(pear(x, y, z), chest(x, y, z), 0.1), shoulders(x, y, z), 0.12);
})();

/** Feather paint: the white scalloped chest, a tawny wash at the sides, a speckled back. */
function feathers(x: number, y: number, z: number, nz: number, out: THREE.Color) {
  out.copy(OWL).lerp(OWL_DARK, (noise3(x * 14, y * 14, z * 14) - 0.4) * 0.6);
  // Speckles: pale dots and dark flecks.
  const sp = noise3(x * 55, y * 55, z * 55);
  out.lerp(OWL_PALE, smooth(0.72, 0.8, sp));
  out.lerp(OWL_DARK, smooth(0.28, 0.2, sp) * 0.8);
  const chest = smooth(-0.1, -0.55, nz) * smooth(0.27, 0.16, Math.abs(x));
  if (chest > 0) {
    const row = Math.floor(y / 0.055);
    const u = x / 0.065 + (row % 2) * 0.5;
    const fu = u - Math.floor(u) - 0.5;
    const fv = y / 0.055 - row;
    const sc = Math.abs(Math.hypot(fu, fv - 0.9) - 0.5);
    const c = out.clone().lerp(CREAM, 1);
    c.lerp(SCALLOP, smooth(0.09, 0.03, sc) * 0.9);
    c.lerp(OWL_PALE, smooth(-0.1, -0.5, y) * 0.3);
    out.lerp(c, chest);
  }
}

const body = once(() =>
  sculpt({
    min: [-0.37, -0.76, -0.36],
    max: [0.37, 0.18, 0.34],
    cell: 0.025,
    sdf: bodySdf,
    hide: (x, y, z) => headSdf(x - HEAD[0], y - HEAD[1], z - HEAD[2]) < -0.02,
    paint: (x, y, z, _nx, _ny, nz, out) => feathers(x, y, z, nz, out),
  }),
);

// ------------------------------------------------------------------ wings

const GRIP: Vec = [0.035, -0.43, -0.01];

/** The wing's feather fingers: open and drooping (left), or curled round the grip (right). */
function fingers(grip: boolean): Sdf[] {
  return [-1.5, -0.5, 0.5, 1.5].map((t) => {
    const z = GRIP[2] + t * 0.03;
    if (grip) {
      return chain(
        [
          [0.06, -0.38, z],
          [0.075, -0.43, z],
          [0.045, -0.475, z],
          [0.0, -0.46, z],
        ],
        0.019,
        0.011,
        0.01,
      );
    }
    return chain(
      [
        [0.03, -0.38, z],
        [0.03, -0.45, z + t * 0.012],
        [0.025, -0.52 + Math.abs(t) * 0.02, z + t * 0.025],
      ],
      0.02,
      0.009,
      0.01,
    );
  });
}
/** Where a finger's player-colour tip starts. */
/** Positive inside the tip. */
const tipCut = (grip: boolean, x: number, y: number) => (grip ? 0.05 - x - (y + 0.43) * 0.2 : -0.44 - y);

function wingGeo(grip: boolean) {
  const shoulder = sphere([0, 0, 0], 0.085);
  const coverts = ellipsoid([0.02, -0.17, 0.02], [0.065, 0.22, 0.14], [0.08, 0, 0.06]);
  const secondary = ellipsoid([0.03, -0.32, 0.05], [0.05, 0.12, 0.12], [0.25, 0, 0.05]);
  const fs = fingers(grip);
  const sdf: Sdf = (x, y, z) => {
    let d = smin(shoulder(x, y, z), coverts(x, y, z), 0.06);
    d = smin(d, secondary(x, y, z), 0.04);
    for (const f of fs) d = smin(d, f(x, y, z), 0.012);
    return d;
  };
  const wing = sculpt({
    min: [-0.1, -0.56, -0.17],
    max: [0.13, 0.1, 0.2],
    cell: 0.0155,
    sdf: (x, y, z) => smax(sdf(x, y, z), tipCut(grip, x, y), 0.004),
    hide: (x, y, z) => bodySdf(x + 0.32, y + 0.05, z) < -0.03,
    paint: (x, y, z, _nx, _ny, nz, out) => {
      feathers(x, y, z, 1, out);
      // Rows of coverts: a darker edge on each overlapping row; barred flight feathers.
      const row = Math.abs(Math.sin((y + z * 0.4) * 34));
      out.lerp(OWL_DARK, smooth(0.25, 0.08, row) * smooth(-0.05, -0.12, y) * 0.6);
      out.lerp(OWL_PALE, smooth(0.25, 0.05, Math.abs(Math.sin((y + 0.3) * 60))) * smooth(-0.3, -0.36, y) * 0.5);
      out.lerp(OWL_PALE, smooth(-0.2, -0.6, nz) * 0.25);
    },
  });
  const tips = sculpt({
    min: [-0.1, -0.56, -0.17],
    max: [0.13, -0.3, 0.2],
    cell: 0.0105,
    sdf: (x, y, z) => smax(sdf(x, y, z), -tipCut(grip, x, y), 0.004),
    paint: (_x, y, _z, _nx, _ny, _nz, out) => {
      out.setRGB(1, 1, 1).multiplyScalar(0.8 + 0.2 * smooth(-0.5, -0.44, y));
    },
  });
  return { wing, tips };
}
const wingOpen = once(() => wingGeo(false));
const wingGrip = once(() => wingGeo(true));

// ------------------------------------------------------------------ legs and tail

/** A feathered leg: fluffy "trousers", a feathered foot of three toes, dark curved talons. */
const leg = once(() => {
  const pants = ellipsoid([0, -0.08, 0.0], [0.115, 0.15, 0.12]);
  const shin = cone([0, -0.1, 0], [0, -0.26, -0.01], 0.075, 0.055);
  const toes = [-0.45, 0, 0.45].map((a) => cone([0, -0.27, -0.02], [Math.sin(a) * 0.1, -0.285, -0.02 - Math.cos(a) * 0.11], 0.04, 0.024));
  const back = cone([0, -0.27, 0.0], [0, -0.285, 0.07], 0.03, 0.02);
  return sculpt({
    min: [-0.15, -0.33, -0.17],
    max: [0.15, 0.1, 0.15],
    cell: 0.0175,
    sdf: (x, y, z) => {
      let d = smin(pants(x, y, z), shin(x, y, z), 0.05);
      for (const t of toes) d = smin(d, t(x, y, z), 0.03);
      d = smin(d, back(x, y, z), 0.02);
      return Math.max(d, -0.305 - y);
    },
    hide: (x, y, z) => bodySdf(x + 0.13, y - 0.6, z) < -0.035,
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.copy(CREAM).lerp(OWL_PALE, (noise3(x * 40, y * 12, z * 40) - 0.3) * 0.7);
    },
  });
});
const talons = once(() =>
  merge(
    [-0.45, 0, 0.45].map((a) =>
      sweep({
        pts: [
          [Math.sin(a) * 0.1, -0.28, -0.02 - Math.cos(a) * 0.105],
          [Math.sin(a) * 0.13, -0.282, -0.02 - Math.cos(a) * 0.14],
          [Math.sin(a) * 0.14, -0.302, -0.02 - Math.cos(a) * 0.155],
        ],
        r: (t) => 0.012 * (1 - t * 0.85),
        seg: 6,
        sides: 6,
      }),
    ),
  ),
);

/** A fan of tail feathers, barred, the ends in the player's colour. */
const TAIL_ANGLES = [-0.5, -0.25, 0, 0.25, 0.5];
function tailFeather(a: number, tip: boolean) {
  const len = 0.24 - Math.abs(a) * 0.08;
  return sweep({
    pts: [
      [0, 0, 0],
      [Math.sin(a) * len * 0.5, -len * 0.35, len * 0.4],
      [Math.sin(a) * len, -len * 0.62, len * 0.72],
    ],
    r: (t) => (tip ? 0.032 : 0.028 + t * 0.012),
    flat: 0.3,
    up: [Math.sin(a) * 0.3, 0.75, -0.6],
    seg: tip ? 4 : 10,
    sides: 8,
    caps: true,
    paint: (t, _a, out) => {
      out.copy(tip ? new THREE.Color('#ffffff') : OWL).lerp(OWL_DARK, tip ? 0 : smooth(0.3, 0.6, Math.abs(Math.sin(t * Math.PI * 4))) * 0.7);
    },
  });
}
const tailFan = once(() => merge(TAIL_ANGLES.map((a) => tailFeather(a, false))));
const tailTips = once(() =>
  merge(
    TAIL_ANGLES.map((a) => {
      const len = 0.24 - Math.abs(a) * 0.08;
      const g = tailFeather(a, true);
      g.scale(0.6, 0.6, 0.6);
      g.translate(Math.sin(a) * len * 0.92, -len * 0.58, len * 0.67);
      return g;
    }),
  ),
);

// ------------------------------------------------------------------ model

/** A real cat's face on an owl's body: white chest, brown speckled wings with player-colour tips. */
export function Meowl({ rig, accent, hat, face, outfit }: ModelProps) {
  const lw = wingOpen();
  const rw = wingGrip();
  return (
    <FurZone.Provider value>
      <Sculpted geo={body()} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.13, -0.6, 0]}>
          <Sculpted geo={leg()} s={[side, 1, 1]} />
          <Sculpted geo={talons()} c="#2e221c" vc={false} f={false} s={[side, 1, 1]} />
        </group>
      ))}
      {/* Wings are the arms. */}
      <group ref={rig.armL} position={[-0.32, 0.05, 0]}>
        <Sculpted geo={lw.wing} s={[-1, 1, 1]} />
        <Sculpted geo={lw.tips} c={accent} f={false} s={[-1, 1, 1]} />
      </group>
      <group ref={rig.armR} position={[0.32, 0.05, 0]}>
        <Sculpted geo={rw.wing} />
        <Sculpted geo={rw.tips} c={accent} f={false} />
        <group ref={rig.handR} position={GRIP as [number, number, number]} />
      </group>
      <group ref={rig.tail} position={[0, -0.6, 0.24]}>
        <Sculpted geo={tailFan()} />
        <Sculpted geo={tailTips()} c={accent} f={false} />
      </group>
      <group ref={rig.head} position={HEAD as [number, number, number]}>
        <Sculpted geo={head()} />
        <Sculpted geo={nose()} f={false} />
        <Shine p={[0.01, -0.036, -0.29]} r={0.005} />
        <Sculpted geo={whiskers()} c="#fbf8f2" vc={false} f={false} shadow={false} />
        <CritterEye p={[-EYE[0], EYE[1], EYE[2]]} r={EYE_R} style="cat" look={[0.12, 0.03]} />
        <CritterEye p={[EYE[0], EYE[1], EYE[2]]} r={EYE_R} style="cat" look={[-0.12, 0.03]} />
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.17, 0.2, 0.01]} rotation={[-0.1, side * -0.2, -side * 0.32]}>
            <Sculpted geo={ear()} s={[side, 1, 1]} />
            <Sculpted geo={earTufts()} c="#f6ecdc" vc={false} s={[side, 1, 1]} />
          </group>
        ))}
        <HeadGear hat={hat} face={face} fit={MEOWL_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={MEOWL_FIT} accent={accent} />
    </FurZone.Provider>
  );
}
