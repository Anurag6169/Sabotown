import * as THREE from 'three';
import { BodyGear, HeadGear, type Fit } from './gear';
import { FurZone, type ModelProps } from './parts';
import { CritterEye, Sculpted, Shine } from './critterBits';
import { chain, cone, ellipsoid, merge, mirrorX, noise3, once, sculpt, smax, smin, smooth, sphere, sweep, type Sdf, type Vec } from './critterSculpt';

// Noodle: a borzoi, all legs and all nose. Sculpted: a narrow domed skull flowing into an absurd
// Roman-nosed snout with a glossy nose leather at the tip; folded rose ears with silky fringes;
// a deep narrow chest with a wavy ruff, tucked waist and feathered legs; a long low sickle tail.
// The Sinus Cannon sneezes from the nose tip: model (0, 0.46, -0.72) (shared/src/weapons.ts).

const WHITE = new THREE.Color('#f7f0e3');
const CREAM = new THREE.Color('#e4d6c0');
const TAN = new THREE.Color('#d79e62');
const TAN_DEEP = new THREE.Color('#ad713d');
const LIP = new THREE.Color('#3a2a26');

/** The head joint, in the model. */
const HEAD: Vec = [0, 0.52, -0.06];
/** The nose tip in the head: model (0, 0.46, -0.72). */
const TIP_Z = -0.66;
const EYE: Vec = [0.064, 0.032, -0.11];
const EYE_R = 0.045;

export const NOODLE_FIT: Fit = {
  hatY: 0.13,
  hatS: 0.78,
  eye: [0.035, -0.15, 0.07, 0.042],
  nose: [-0.055, TIP_Z + 0.01],
  mouth: [-0.085, -0.6],
  neck: [0.2, -0.06, 0.12],
  waist: [-0.36, 0.03, 0.2],
};

// ------------------------------------------------------------------ head

const lipLine = mirrorX(chain([[0.03, -0.085, -0.13], [0.03, -0.085, -0.3], [0.022, -0.082, -0.5], [0.012, -0.078, -0.61]], 0.007));

const headSdf: Sdf = (() => {
  const skull = ellipsoid([0, 0.025, 0.02], [0.105, 0.105, 0.135]);
  const cheek = mirrorX(ellipsoid([0.05, -0.03, -0.07], [0.06, 0.06, 0.08]));
  // A long, slightly arched (Roman) bridge narrowing to the nose.
  const bridge = chain([[0, 0.04, -0.07], [0, 0.03, -0.25], [0, 0.0, -0.45], [0, -0.03, TIP_Z + 0.04]], 0.065, 0.03, 0.03);
  const muzzle = chain([[0, -0.03, -0.1], [0, -0.045, -0.35], [0, -0.055, TIP_Z + 0.04]], 0.075, 0.03, 0.03);
  const jaw = chain([[0, -0.08, -0.1], [0, -0.092, -0.32], [0, -0.09, -0.55]], 0.045, 0.02, 0.02);
  const sockets = mirrorX(sphere(EYE, EYE_R + 0.003));
  const shell = sphere(EYE, EYE_R + 0.01);
  const lids = mirrorX((x, y, z) => smax(shell(x, y, z), 0.012 - (y - EYE[1]) - (x - EYE[0]) * 0.3, 0.004));
  return (x, y, z) => {
    let d = smin(skull(x, y, z), cheek(x, y, z), 0.05);
    d = smin(d, bridge(x, y, z), 0.06);
    d = smin(d, muzzle(x, y, z), 0.04);
    d = smin(d, jaw(x, y, z), 0.02);
    d = smax(d, -sockets(x, y, z), 0.008);
    return smin(d, lids(x, y, z), 0.012);
  };
})();

const head = once(() =>
  sculpt({
    min: [-0.13, -0.14, TIP_Z - 0.02],
    max: [0.13, 0.15, 0.18],
    cell: 0.014,
    sdf: headSdf,
    hide: (x, y, z) => Math.hypot(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]) < EYE_R - 0.008,
    paint: (x, y, z, _nx, ny, _nz, out) => {
      out.copy(WHITE);
      out.lerp(CREAM, smooth(0, -0.6, ny) * 0.6);
      // Gold patches over the eyes and the back of the skull.
      const patch = smooth(0.06, 0.02, Math.hypot(Math.abs(x) - 0.07, y - 0.05, (z + 0.06) * 0.7) - 0.02 * noise3(x * 30, y * 30, z * 30));
      out.lerp(TAN, Math.max(patch, smooth(-0.02, 0.08, z) * smooth(0.0, 0.06, y)) * 0.9);
      out.lerp(LIP, smooth(0.016, 0.006, lipLine(x, y, z)) * 0.85);
      // A grey shadow toward the nose.
      out.lerp(CREAM, smooth(-0.45, -0.62, z) * 0.5);
    },
  }),
);

const nose = once(() => {
  const ball = ellipsoid([0, -0.035, TIP_Z + 0.03], [0.032, 0.026, 0.03]);
  const nostril = mirrorX(ellipsoid([0.014, -0.04, TIP_Z], [0.009, 0.005, 0.012], [0, 0, -0.6]));
  return sculpt({
    min: [-0.045, -0.07, TIP_Z - 0.02],
    max: [0.045, 0.0, TIP_Z + 0.07],
    cell: 0.005,
    sdf: (x, y, z) => smax(ball(x, y, z), -nostril(x, y, z), 0.006),
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.set('#221a1b');
      out.lerp(new THREE.Color('#050303'), smooth(0.004, -0.002, nostril(x, y, z)));
    },
  });
});

/** A rose ear folded back along the skull, with a silky fringe hanging off it. */
const ear = once(() => {
  const flap = ellipsoid([0, 0, 0.04], [0.035, 0.022, 0.07], [0.3, 0.2, 0]);
  const fringe = [0, 1, 2].map((k) => ellipsoid([0.008, -0.03 - k * 0.012, 0.03 + k * 0.03], [0.022, 0.045, 0.018], [0.4 + k * 0.1, 0, 0]));
  return sculpt({
    min: [-0.06, -0.12, -0.05],
    max: [0.07, 0.05, 0.15],
    cell: 0.0075,
    sdf: (x, y, z) => {
      let d = flap(x, y, z);
      for (const f of fringe) d = smin(d, f(x, y, z), 0.02);
      return d;
    },
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.copy(TAN).lerp(TAN_DEEP, smooth(0.0, 0.08, z) * 0.6 + (noise3(x * 60, y * 20, z * 60) - 0.5) * 0.5);
    },
  });
});

// ------------------------------------------------------------------ body

const bodySdf: Sdf = (() => {
  const chest = ellipsoid([0, -0.04, -0.04], [0.165, 0.28, 0.2]);
  const waist = ellipsoid([0, -0.3, 0.02], [0.13, 0.16, 0.13]);
  const hips = ellipsoid([0, -0.42, 0.05], [0.16, 0.12, 0.15]);
  const neck = cone([0, 0.12, -0.04], [0, 0.5, -0.08], 0.1, 0.07);
  // The silky ruff hanging down the chest, in waves.
  const ruff = [-1, 0, 1].map((k) => ellipsoid([k * 0.06, -0.02 - Math.abs(k) * 0.03, -0.18 + Math.abs(k) * 0.03], [0.06, 0.17, 0.05], [0.15, 0, k * -0.15]));
  return (x, y, z) => {
    let d = smin(chest(x, y, z), waist(x, y, z), 0.1);
    d = smin(d, hips(x, y, z), 0.08);
    d = smin(d, neck(x, y, z), 0.08);
    for (const r of ruff) d = smin(d, r(x, y, z), 0.04);
    return d;
  };
})();

const body = once(() =>
  sculpt({
    min: [-0.22, -0.58, -0.3],
    max: [0.22, 0.6, 0.24],
    cell: 0.02,
    sdf: bodySdf,
    hide: (x, y, z) => headSdf(x - HEAD[0], y - HEAD[1], z - HEAD[2]) < -0.02,
    paint: (x, y, z, _nx, _ny, nz, out) => {
      out.copy(WHITE);
      // Gold saddle patches on the back, ragged at the edge.
      const n = noise3(x * 12, y * 12, z * 12);
      const saddle = smooth(0.02, 0.12, z + (n - 0.5) * 0.15) * smooth(-0.45, -0.25, y) * smooth(0.25, 0.1, y);
      out.lerp(TAN, saddle * 0.95);
      out.lerp(TAN_DEEP, saddle * smooth(0.12, 0.2, z) * 0.4);
      out.lerp(CREAM, smooth(-0.2, -0.7, nz) * smooth(-0.1, -0.3, y) * 0.4);
      // Silky streaks running down.
      out.lerp(CREAM, (noise3(x * 70, y * 8, z * 70) - 0.4) * 0.5);
    },
  }),
);

/** The bandana: a band round the neck and a triangle draped over the chest, with dots. */
const bandanas = new Map<string, THREE.BufferGeometry>();
function bandana(accent: string): THREE.BufferGeometry {
  const hit = bandanas.get(accent);
  if (hit) return hit;
  const base = new THREE.Color(accent);
  const dot = base.clone().lerp(new THREE.Color('#ffffff'), 0.75);
  const hem = base.clone().multiplyScalar(0.6);
  const yb = 0.22;
  const g = sculpt({
    min: [-0.2, -0.05, -0.3],
    max: [0.2, 0.32, 0.12],
    cell: 0.012,
    sdf: (x, y, z) => {
      const skin = bodySdf(x, y, z) - 0.016;
      const band = Math.abs(y - yb + (z + 0.05) * 0.35) - 0.028;
      // The triangle: wide at the knot line, a point low on the chest.
      const top = yb + 0.02;
      const tri = Math.max(Math.abs(x) - 0.13 * smooth(-0.02, top, y) - 0.005, -0.01 - y, y - top, z + 0.06);
      return smax(skin, Math.min(band, tri), 0.006);
    },
    hide: (x, y, z) => bodySdf(x, y, z) < -0.002,
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.copy(base);
      const u = x * 40;
      const v = y * 40;
      const d = Math.hypot(u - Math.round(u), v - Math.round(v) + (Math.round(u) % 2) * 0.5);
      out.lerp(dot, smooth(0.32, 0.22, d) * smooth(-0.05, -0.12, z));
      out.lerp(hem, smooth(0.02, 0.0, Math.abs(Math.abs(y - yb + (z + 0.05) * 0.35) - 0.022)) * 0.6);
    },
  });
  bandanas.set(accent, g);
  return g;
}

// ------------------------------------------------------------------ limbs

const FIST: Vec = [0.02, -0.4, -0.012];

/** A long thin arm with silky feathering behind, ending in a narrow hare foot (or a fist). */
function armGeo(fist: boolean) {
  const shoulder = sphere([0, 0, 0], 0.062);
  const upper = cone([0, 0, 0], [0.018, -0.2, 0.012], 0.058, 0.045);
  const fore = cone([0.018, -0.2, 0.012], [0.02, -0.36, -0.005], 0.045, 0.036);
  const feather = ellipsoid([0.018, -0.22, 0.045], [0.03, 0.1, 0.035], [0.35, 0, 0]);
  const paw = fist ? ellipsoid(FIST, [0.045, 0.048, 0.05]) : ellipsoid([FIST[0], FIST[1] - 0.012, FIST[2] - 0.01], [0.042, 0.05, 0.045]);
  const toes = [-1.5, -0.5, 0.5, 1.5].map((t) =>
    fist
      ? sphere([FIST[0] + t * 0.02, FIST[1] - 0.018, FIST[2] - 0.042 + Math.abs(t) * 0.006], 0.019)
      : ellipsoid([FIST[0] + t * 0.02, FIST[1] - 0.06 + Math.abs(t) * 0.008, FIST[2] - 0.03], [0.017, 0.026, 0.018]),
  );
  return sculpt({
    min: [-0.08, -0.48, -0.09],
    max: [0.1, 0.08, 0.1],
    cell: 0.013,
    sdf: (x, y, z) => {
      let d = smin(shoulder(x, y, z), upper(x, y, z), 0.03);
      d = smin(d, fore(x, y, z), 0.03);
      d = smin(d, feather(x, y, z), 0.03);
      d = smin(d, paw(x, y, z), 0.025);
      for (const t of toes) d = smin(d, t(x, y, z), 0.01);
      return d;
    },
    hide: (x, y, z) => bodySdf(x + 0.2, y + 0.08, z - 0.02) < -0.03,
    paint: (x, y, z, _nx, _ny, nz, out) => {
      out.copy(WHITE).lerp(CREAM, (noise3(x * 70, y * 10, z * 70) - 0.3) * 0.5);
      if (!fist) {
        let bean = 1;
        for (const t of toes) bean = Math.min(bean, t(x, y, z));
        out.lerp(LIP, smooth(0.002, -0.008, bean) * smooth(0.1, 0.5, nz) * 0.8);
      }
    },
  });
}
const armOpen = once(() => armGeo(false));
const armFist = once(() => armGeo(true));

/** A long leg: a lean thigh with a skirt of silky hair, a long shin and a hare foot. */
const leg = once(() => {
  const thigh = ellipsoid([0, -0.06, 0.01], [0.085, 0.13, 0.1]);
  const skirt = ellipsoid([0, -0.13, 0.07], [0.06, 0.12, 0.05], [0.3, 0, 0]);
  const shin = cone([0, -0.12, 0.0], [0, -0.43, 0.02], 0.06, 0.04);
  const foot = ellipsoid([0, -0.455, -0.04], [0.052, 0.03, 0.09]);
  const toes = [-1.5, -0.5, 0.5, 1.5].map((t) => ellipsoid([t * 0.022, -0.46, -0.115 + Math.abs(t) * 0.012], [0.02, 0.022, 0.03]));
  return sculpt({
    min: [-0.11, -0.5, -0.17],
    max: [0.11, 0.1, 0.15],
    cell: 0.014,
    sdf: (x, y, z) => {
      let d = smin(thigh(x, y, z), skirt(x, y, z), 0.04);
      d = smin(d, shin(x, y, z), 0.05);
      d = smin(d, foot(x, y, z), 0.03);
      for (const t of toes) d = smin(d, t(x, y, z), 0.01);
      return Math.max(d, -0.48 - y);
    },
    hide: (x, y, z) => bodySdf(x + 0.11, y - 0.42, z) < -0.03,
    paint: (x, y, z, _nx, ny, _nz, out) => {
      out.copy(WHITE).lerp(CREAM, (noise3(x * 70, y * 10, z * 70) - 0.3) * 0.5);
      out.lerp(TAN, smooth(0.0, -0.1, y) * smooth(0.0, 0.08, z) * 0.7);
      out.lerp(LIP, smooth(-0.6, -0.9, ny) * smooth(-0.46, -0.475, y) * 0.8);
    },
  });
});

function clawGeo(fist: boolean, foot: boolean) {
  const parts = [-1.5, -0.5, 0.5, 1.5].map((t) => {
    const g = new THREE.ConeGeometry(0.006, 0.02, 5);
    if (foot) {
      g.rotateX(-Math.PI / 2 - 0.5);
      g.translate(t * 0.022, -0.468, -0.15 + Math.abs(t) * 0.012);
    } else if (fist) {
      g.rotateX(-Math.PI / 2 - 1.2);
      g.translate(FIST[0] + t * 0.02, FIST[1] - 0.04, FIST[2] - 0.055);
    } else {
      g.rotateX(Math.PI + 0.3);
      g.translate(FIST[0] + t * 0.02, FIST[1] - 0.09 + Math.abs(t) * 0.008, FIST[2] - 0.038);
    }
    g.deleteAttribute('uv');
    return g;
  });
  return merge(parts);
}
const clawsOpen = once(() => clawGeo(false, false));
const clawsFist = once(() => clawGeo(true, false));
const clawsFoot = once(() => clawGeo(false, true));

/** The long sickle tail, hanging low with a curl up at the end and a silky fringe below. */
const tail = once(() =>
  sweep({
    pts: [
      [0, 0, 0],
      [0, -0.12, 0.08],
      [0, -0.28, 0.13],
      [0, -0.38, 0.2],
      [0, -0.36, 0.3],
      [0, -0.28, 0.34],
    ],
    r: (t) => 0.03 + Math.sin(t * Math.PI) * 0.03 - t * 0.012,
    flat: 1.7,
    up: [0, 0, -1],
    seg: 36,
    sides: 10,
    caps: true,
    paint: (t, a, out) => {
      out.copy(WHITE).lerp(CREAM, (Math.cos(a * 5) * 0.5 + 0.5) * 0.3);
      out.lerp(TAN, smooth(0.0, 0.25, 0.3 - t) * 0.9);
    },
  }),
);

// ------------------------------------------------------------------ model

/** A borzoi: all legs, all nose. The very long snout leads the way. */
export function Noodle({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      <Sculpted geo={body()} />
      <Sculpted geo={bandana(accent)} f={false} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.11, -0.42, 0.03]}>
          <Sculpted geo={leg()} s={[side, 1, 1]} />
          <Sculpted geo={clawsFoot()} c="#5a4a44" vc={false} f={false} s={[side, 1, 1]} />
        </group>
      ))}
      <group ref={rig.armL} position={[-0.2, 0.08, -0.02]}>
        <Sculpted geo={armOpen()} s={[-1, 1, 1]} />
        <Sculpted geo={clawsOpen()} c="#5a4a44" vc={false} f={false} s={[-1, 1, 1]} />
      </group>
      <group ref={rig.armR} position={[0.2, 0.08, -0.02]}>
        <Sculpted geo={armFist()} />
        <Sculpted geo={clawsFist()} c="#5a4a44" vc={false} f={false} />
        <group ref={rig.handR} position={FIST as [number, number, number]} />
      </group>
      <group ref={rig.tail} position={[0, -0.4, 0.17]}>
        <Sculpted geo={tail()} />
      </group>
      <group ref={rig.head} position={HEAD as [number, number, number]}>
        <Sculpted geo={head()} />
        <Sculpted geo={nose()} f={false} />
        <Shine p={[0.012, -0.018, TIP_Z + 0.012]} r={0.006} />
        <CritterEye p={[-EYE[0], EYE[1], EYE[2]]} r={EYE_R} style="dog" look={[0.35, 0.05]} />
        <CritterEye p={[EYE[0], EYE[1], EYE[2]]} r={EYE_R} style="dog" look={[-0.35, 0.05]} />
        {[-1, 1].map((side) => (
          <Sculpted key={side} geo={ear()} p={[side * 0.075, 0.07, 0.04]} r={[0, side * 0.35, side * -0.3]} s={[side, 1, 1]} />
        ))}
        <HeadGear hat={hat} face={face} fit={NOODLE_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={NOODLE_FIT} accent={accent} />
    </FurZone.Provider>
  );
}
