import * as THREE from 'three';
import { Toon } from '../../scene/toon';
import { BodyGear, HeadGear, type Fit } from './gear';
import { FurZone, type ModelProps } from './parts';
import { Sculpted, Shine } from './critterBits';
import { chain, cone, ellipsoid, mirrorX, noise3, once, sculpt, smax, smin, smooth, sphere, tufts, type Sdf, type Vec } from './critterSculpt';

// Dumpling: a round sleeping puppy, mostly pink belly (on rig.breathe, which breathes). Sculpted:
// a soft ball of a body, a wide head with puffy cheeks, a fluffy topknot, floppy ears, closed
// sleepy lids with lashes, blush; a collar with a gold tag and a dummy, both in the player's
// colour; little arms on outer shoulders so the right paw clears the belly with its lollipop.

const PUP = new THREE.Color('#fbf6ee');
const PUP_SHADE = new THREE.Color('#e9dccb');
const PINK = new THREE.Color('#f5aab3');
const PINK_DEEP = new THREE.Color('#de7c8c');
const BLUSH = new THREE.Color('#f6a6b0');
const LASH = new THREE.Color('#4a3232');

const HEAD: Vec = [0, 0.28, 0];
const LID: Vec = [0.12, 0.035, -0.232];

export const DUMPLING_FIT: Fit = {
  hatY: 0.27,
  hatS: 1.15,
  eye: [0.03, -0.3, 0.12, 0.06],
  nose: [-0.045, -0.34],
  mouth: [-0.085, -0.32],
  neck: [0.08, 0, 0.36],
  waist: [-0.45, 0, 0.5],
};

// ------------------------------------------------------------------ head

/** The closed lid's lash line: a smile-shaped arc. */
const lashLine = mirrorX(chain([[0.07, 0.03, -0.27], [0.1, 0.012, -0.278], [0.13, 0.01, -0.277], [0.165, 0.025, -0.262]], 0.006));

const headSdf: Sdf = (() => {
  const skull = ellipsoid([0, 0.02, 0.01], [0.34, 0.27, 0.29]);
  const cheeks = mirrorX(ellipsoid([0.17, -0.08, -0.12], [0.16, 0.13, 0.15]));
  const muzzle = ellipsoid([0, -0.07, -0.215], [0.12, 0.08, 0.09]);
  const lids = mirrorX(ellipsoid(LID, [0.055, 0.04, 0.035], [0, -0.3, 0]));
  return (x, y, z) => {
    let d = smin(skull(x, y, z), cheeks(x, y, z), 0.08);
    d = smin(d, muzzle(x, y, z), 0.06);
    d = smin(d, lids(x, y, z), 0.03);
    return smax(d, -lashLine(x, y, z), 0.008);
  };
})();

const head = once(() =>
  sculpt({
    min: [-0.38, -0.27, -0.33],
    max: [0.38, 0.32, 0.33],
    cell: 0.021,
    sdf: headSdf,
    paint: (x, y, z, _nx, ny, _nz, out) => {
      out.copy(PUP).lerp(PUP_SHADE, smooth(0.1, -0.7, ny) * 0.4 + (noise3(x * 25, y * 25, z * 25) - 0.5) * 0.3);
      // Blushing cheeks.
      out.lerp(BLUSH, smooth(1, 0.3, Math.hypot((Math.abs(x) - 0.19) / 0.07, (y + 0.07) / 0.05)) * smooth(-0.1, -0.2, z) * 0.85);
      // Lash lines, with little lashes at the outer ends.
      const lash = lashLine(x, y, z);
      out.lerp(LASH, smooth(0.012, 0.004, lash));
      out.lerp(PINK, smooth(1, 0.5, Math.hypot(x / 0.05, (y + 0.02) / 0.03)) * smooth(-0.24, -0.29, z) * 0.0);
    },
  }),
);

const lashes = once(() =>
  tufts(
    [-1, 1].flatMap((s) => [
      { at: [s * 0.16, 0.025, -0.262] as Vec, dir: [s * 1, -0.5, -0.4] as Vec, len: 0.035, r: 0.005 },
      { at: [s * 0.145, 0.016, -0.27] as Vec, dir: [s * 0.6, -0.9, -0.5] as Vec, len: 0.03, r: 0.005 },
    ]),
    5,
  ),
);

const nose = once(() => {
  const ball = ellipsoid([0, -0.035, -0.3], [0.045, 0.03, 0.028], [0.2, 0, 0]);
  return sculpt({
    min: [-0.06, -0.075, -0.34],
    max: [0.06, 0.0, -0.26],
    cell: 0.007,
    sdf: ball,
    paint: (_x, y, _z, _nx, _ny, _nz, out) => {
      out.set('#3a2a2c').lerp(new THREE.Color('#1c1214'), smooth(-0.03, -0.055, y));
    },
  });
});

/** A soft floppy ear with a pink inside. */
const ear = once(() => {
  const flap = ellipsoid([0, -0.07, 0], [0.065, 0.11, 0.032], [0, 0, 0]);
  const root = sphere([0, 0, 0], 0.05);
  return sculpt({
    min: [-0.08, -0.2, -0.05],
    max: [0.08, 0.06, 0.05],
    cell: 0.011,
    sdf: (x, y, z) => smin(flap(x, y, z), root(x, y, z), 0.04),
    paint: (x, y, _z, _nx, _ny, nz, out) => {
      out.copy(PUP);
      out.lerp(PINK, smooth(-0.3, -0.7, nz) * smooth(1, 0.6, Math.hypot(x / 0.045, (y + 0.08) / 0.08)) * 0.85);
    },
  });
});

const topknot = once(() =>
  tufts([
    { at: [0, 0.24, 0.0], dir: [0, 1, -0.3], len: 0.13, r: 0.04, bend: [0.03, 0, -0.05] },
    { at: [-0.05, 0.24, 0.02], dir: [-0.5, 1, 0], len: 0.1, r: 0.035, bend: [-0.02, 0, -0.03] },
    { at: [0.05, 0.24, 0.02], dir: [0.5, 1, 0.1], len: 0.1, r: 0.035, bend: [0.03, 0, -0.02] },
    { at: [0, 0.23, 0.07], dir: [0, 1, 0.6], len: 0.09, r: 0.035 },
  ]),
);

// ------------------------------------------------------------------ body

const bodySdf: Sdf = (() => {
  const ball = ellipsoid([0, -0.28, 0], [0.52, 0.5, 0.5]);
  const neck = ellipsoid([0, 0.12, 0], [0.3, 0.14, 0.27]);
  return (x, y, z) => smin(ball(x, y, z), neck(x, y, z), 0.1);
})();

const body = once(() =>
  sculpt({
    min: [-0.56, -0.82, -0.54],
    max: [0.56, 0.3, 0.54],
    cell: 0.03,
    sdf: bodySdf,
    // Under the head, and behind the belly (with room for it to breathe in).
    hide: (x, y, z) => headSdf(x - HEAD[0], y - HEAD[1], z - HEAD[2]) < -0.02 || bellySdf(x, y + 0.3, z) < -0.06,
    paint: (x, y, z, _nx, ny, _nz, out) => {
      out.copy(PUP).lerp(PUP_SHADE, smooth(0.0, -0.8, ny) * 0.45 + (noise3(x * 20, y * 20, z * 20) - 0.5) * 0.3);
    },
  }),
);

/** The belly: a pink dome bulging out of the front, made in the breathe joint's frame. */
const BREATHE: Vec = [0, -0.3, 0];
const bellySdf = ellipsoid([0, 0, -0.3], [0.37, 0.39, 0.29]);
const belly = once(() => {
  const dome = bellySdf;
  const navel = sphere([0, -0.05, -0.59], 0.016);
  return sculpt({
    min: [-0.44, -0.46, -0.62],
    max: [0.44, 0.46, -0.05],
    cell: 0.025,
    sdf: (x, y, z) => smax(dome(x, y, z), -navel(x, y, z), 0.01),
    hide: (x, y, z) => bodySdf(x, y - 0.3, z) < -0.03,
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.copy(PINK).lerp(new THREE.Color('#fbd0d4'), smooth(0.3, 0.0, Math.hypot(x, y - 0.06)) * 0.6);
      out.lerp(PINK_DEEP, smooth(0.03, 0.012, Math.hypot(x, y + 0.05, z + 0.59)));
      // Soft fuzz where the belly meets the fur.
      out.lerp(PUP, smooth(-0.3, -0.18, z) * 0.6);
    },
  });
});

/** The collar: a padded band with stitching, in the player's colour. */
const collars = new Map<string, THREE.BufferGeometry>();
function collar(accent: string) {
  const hit = collars.get(accent);
  if (hit) return hit;
  const base = new THREE.Color(accent);
  const stitch = base.clone().lerp(new THREE.Color('#ffffff'), 0.7);
  const g = sculpt({
    min: [-0.4, -0.02, -0.4],
    max: [0.4, 0.2, 0.4],
    cell: 0.019,
    sdf: (x, y, z) => smax(bodySdf(x, y, z) - 0.032, Math.abs(y - 0.085 + z * 0.12) - 0.04, 0.012),
    hide: (x, y, z) => bodySdf(x, y, z) < -0.004,
    paint: (x, y, z, _nx, _ny, _nz, out) => {
      out.copy(base);
      const v = y - 0.085 + z * 0.12;
      const dash = Math.sin(Math.atan2(x, z) * 60) > 0 ? 1 : 0;
      out.lerp(stitch, smooth(0.006, 0.002, Math.abs(Math.abs(v) - 0.024)) * dash * 0.9);
      out.multiplyScalar(0.82 + 0.18 * smooth(0.04, 0.0, Math.abs(v)));
    },
  });
  collars.set(accent, g);
  return g;
}

/** The dummy: a curved shield, a button and a ring handle. */
const shieldGeo = once(() => {
  const g = new THREE.SphereGeometry(0.075, 24, 12);
  g.scale(1, 0.72, 0.3);
  return g;
});
const ringGeo = once(() => new THREE.TorusGeometry(0.04, 0.011, 8, 24));
const buttonGeo = once(() => new THREE.SphereGeometry(0.026, 14, 10));
const tagGeo = once(() => new THREE.CylinderGeometry(0.04, 0.04, 0.01, 20).rotateX(Math.PI / 2));

// ------------------------------------------------------------------ limbs

const FIST: Vec = [0.07, -0.21, -0.01];

/** A short arm set wide on the shoulder, reaching out past the belly, with a paw of toe beans. */
function armGeo(fist: boolean) {
  const shoulder = sphere([0, 0, 0], 0.09);
  const arm = cone([0, 0, 0], [FIST[0] * 0.8, FIST[1] * 0.75, 0], 0.085, 0.075);
  const paw = ellipsoid(FIST, fist ? [0.08, 0.075, 0.08] : [0.082, 0.07, 0.085]);
  const toes = [-1, 0, 1].map((t) =>
    fist ? sphere([FIST[0] + t * 0.036, FIST[1] - 0.02, FIST[2] - 0.068], 0.03) : sphere([FIST[0] + t * 0.036, FIST[1] - 0.062 + Math.abs(t) * 0.008, FIST[2] - 0.035], 0.032),
  );
  return sculpt({
    min: [-0.12, -0.33, -0.14],
    max: [0.19, 0.11, 0.12],
    cell: 0.0145,
    sdf: (x, y, z) => {
      let d = smin(shoulder(x, y, z), arm(x, y, z), 0.04);
      d = smin(d, paw(x, y, z), 0.05);
      for (const t of toes) d = smin(d, t(x, y, z), 0.014);
      return d;
    },
    hide: (x, y, z) => bodySdf(x + 0.44, y - 0.1, z) < -0.03,
    paint: (x, y, z, _nx, _ny, nz, out) => {
      out.copy(PUP).lerp(PUP_SHADE, (noise3(x * 25, y * 25, z * 25) - 0.4) * 0.4);
      if (!fist) {
        out.lerp(PINK, smooth(1.1, 0.8, Math.hypot((x - FIST[0]) / 0.04, (y - FIST[1] + 0.005) / 0.035)) * smooth(0.2, 0.6, nz));
        let bean = 1;
        for (const t of toes) bean = Math.min(bean, t(x, y, z));
        out.lerp(PINK, smooth(0.002, -0.01, bean) * smooth(0.0, 0.5, nz));
      }
    },
  });
}
const armOpen = once(() => armGeo(false));
const armFist = once(() => armGeo(true));

const leg = once(() => {
  const thigh = sphere([0, -0.02, 0], 0.12);
  const foot = ellipsoid([0, -0.17, -0.06], [0.1, 0.055, 0.12]);
  const toes = [-1, 0, 1].map((t) => sphere([t * 0.042, -0.185, -0.16 + Math.abs(t) * 0.012], 0.036));
  return sculpt({
    min: [-0.15, -0.25, -0.22],
    max: [0.15, 0.13, 0.14],
    cell: 0.015,
    sdf: (x, y, z) => {
      let d = smin(thigh(x, y, z), foot(x, y, z), 0.07);
      for (const t of toes) d = smin(d, t(x, y, z), 0.014);
      return Math.max(d, -0.22 - y);
    },
    hide: (x, y, z) => bodySdf(x + 0.2, y - 0.68, z) < -0.03,
    paint: (x, y, z, _nx, ny, _nz, out) => {
      out.copy(PUP).lerp(PUP_SHADE, (noise3(x * 25, y * 25, z * 25) - 0.4) * 0.4);
      out.lerp(PINK, smooth(-0.7, -0.9, ny) * smooth(-0.2, -0.215, y));
    },
  });
});

/** A short, fluffy tail: one curl. */
const tail = once(() =>
  tufts([
    { at: [0, 0, 0], dir: [0, 0.6, 1], len: 0.13, r: 0.06, bend: [0, 0.06, -0.02] },
    { at: [0.02, 0.01, 0.0], dir: [0.4, 0.8, 0.7], len: 0.1, r: 0.04, bend: [0, 0.03, 0] },
  ]),
);

// ------------------------------------------------------------------ model

/** A round, sleepy puppy, mostly pink belly, which rises and falls (the breathe joint). */
export function Dumpling({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      <Sculpted geo={body()} />
      <group ref={rig.breathe} position={BREATHE as [number, number, number]}>
        <Sculpted geo={belly()} f={false} />
      </group>
      <Sculpted geo={collar(accent)} f={false} />
      <group position={[0, -0.03, -0.37]} rotation={[-0.45, 0, 0]}>
        <mesh geometry={tagGeo()} castShadow>
          <Toon color="#f0c64a" />
        </mesh>
        <Shine p={[0.015, 0.015, -0.008]} r={0.006} />
      </group>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.2, -0.68, -0.02]}>
          <Sculpted geo={leg()} s={[side, 1, 1]} />
        </group>
      ))}
      <group ref={rig.armL} position={[-0.44, -0.1, 0]}>
        <Sculpted geo={armOpen()} s={[-1, 1, 1]} />
      </group>
      <group ref={rig.armR} position={[0.44, -0.1, 0]}>
        <Sculpted geo={armFist()} />
        <group ref={rig.handR} position={FIST as [number, number, number]} />
      </group>
      <group ref={rig.tail} position={[0, -0.42, 0.47]}>
        <Sculpted geo={tail()} c="#fbf6ee" vc={false} />
      </group>
      <group ref={rig.head} position={HEAD as [number, number, number]}>
        <Sculpted geo={head()} />
        <Sculpted geo={lashes()} c="#4a3232" vc={false} f={false} />
        <Sculpted geo={nose()} f={false} />
        <Shine p={[0.014, -0.02, -0.327]} r={0.007} />
        <Sculpted geo={topknot()} c="#fbf6ee" vc={false} />
        {[-1, 1].map((side) => (
          <Sculpted key={side} geo={ear()} p={[side * 0.3, 0.1, -0.01]} r={[0, 0, side * 0.5]} s={[side, 1, 1]} />
        ))}
        {/* A dummy in the player's colour, because of course. */}
        {face !== 'moustache' && (
          <group position={[0, -0.12, -0.3]} rotation={[0.15, 0, 0]}>
            <mesh geometry={shieldGeo()} castShadow>
              <Toon color={accent} />
            </mesh>
            <mesh geometry={buttonGeo()} position={[0, 0, -0.022]} scale={[1, 1, 0.6]}>
              <Toon color="#fff6e8" />
            </mesh>
            <mesh geometry={ringGeo()} position={[0, -0.03, -0.035]} rotation={[0.9, 0, 0]}>
              <Toon color="#fff6e8" />
            </mesh>
            <Shine p={[0.035, 0.02, -0.024]} r={0.007} />
          </group>
        )}
        <HeadGear hat={hat} face={face} fit={DUMPLING_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={DUMPLING_FIT} accent={accent} />
    </FurZone.Provider>
  );
}
