import * as THREE from 'three';
import { bandAround, stick, surfaceLine } from './stableHorse';
import { blend, carve, cone, ellipsoid, geo, lin, loft, merge, mirrorX, mixRGB, placed, rotated, sculpt, snap, sphere, sstep, type RGB, type Sdf, type V3 } from './stableSculpt';

// Sculpted parts for Stripes (stable.tsx): a big barbecue-uncle tiger. Same frames as the
// horses: body points in the character's frame, head points in the head group at TIGER_HEAD.

export const TIGER_HEAD: V3 = [0, 0.43, -0.05];
export const T_SHOULDER: V3 = [0.41, 0.12, 0.02];
export const T_HIP: V3 = [0.18, -0.52, 0.03];
export const T_HAND_Y = -0.41;

const ORANGE = lin('#e8892a');
const CREAM = lin('#fbf3e4');

/** Barrel chest, slouched shoulders and a proud round belly, with a belly button. */
export function tigerTorso(): Sdf {
  const body = blend(
    0.12,
    ellipsoid([0, -0.24, -0.06], [0.43, 0.42, 0.4]),
    ellipsoid([0, 0.07, 0.03], [0.33, 0.25, 0.27]),
    mirrorX(sphere([0.31, 0.12, 0.05], 0.13)),
    ellipsoid([0, -0.5, 0.04], [0.37, 0.2, 0.32]),
    cone([0, 0.18, 0.05], [0, 0.4, 0.0], 0.21, 0.17),
  );
  return carve(body, ellipsoid([0, -0.2, -0.47], [0.018, 0.024, 0.03]), 0.012);
}

/** u round the body (0 / 1 the front, 0.5 the back), v up. */
export const aroundU = (p: V3) => {
  const u = Math.atan2(p[0], -p[2]) / (Math.PI * 2);
  return u < 0 ? u + 1 : u;
};

export function torsoGeo(): THREE.BufferGeometry {
  return geo('tiger-torso', () =>
    sculpt(tigerTorso(), {
      min: [-0.5, -0.74, -0.52],
      max: [0.5, 0.48, 0.44],
      cell: 0.034,
      ao: 0.45,
      wrapU: true,
      uv: (p) => [aroundU(p), (p[1] + 0.72) / 1.17],
    }),
  );
}

/** A broad tiger head with big cheek ruffs, a heavy brow and puffy whisker pads. */
export function tigerHeadSdf(): Sdf {
  return blend(
    0.05,
    ellipsoid([0, 0.03, 0.02], [0.2, 0.18, 0.18]),
    mirrorX(ellipsoid([0.14, -0.07, -0.01], [0.12, 0.1, 0.11])),
    // Ruff tufts flaring out and down from the cheeks.
    mirrorX(cone([0.17, -0.05, 0.0], [0.29, -0.11, 0.03], 0.06, 0.012)),
    mirrorX(cone([0.15, -0.12, -0.02], [0.25, -0.21, 0.01], 0.055, 0.01)),
    cone([0, 0.03, -0.14], [0, -0.05, -0.2], 0.075, 0.055),
    mirrorX(sphere([0.045, -0.1, -0.175], 0.058)),
    ellipsoid([0, -0.17, -0.13], [0.06, 0.04, 0.055]),
    mirrorX(ellipsoid([0.075, 0.075, -0.14], [0.065, 0.03, 0.045])),
  );
}

export function headGeo(): THREE.BufferGeometry {
  return geo('tiger-head', () =>
    sculpt(tigerHeadSdf(), {
      min: [-0.33, -0.3, -0.3],
      max: [0.33, 0.24, 0.24],
      cell: 0.0145,
      ao: 0.45,
      wrapU: true,
      uv: (p) => {
        const a = Math.atan2(p[0], -p[2]) / (Math.PI * 2) + 0.5;
        const d = Math.hypot(p[0], p[1], p[2]) || 1;
        return [a, 1 - Math.acos(Math.max(-1, Math.min(1, p[1] / d))) / Math.PI];
      },
    }),
  );
}

/** A round ear: orange front, cream inside, black back with the white "eye" spot. */
export function earGeo(): THREE.BufferGeometry {
  return geo('tiger-ear', () => {
    const black = lin('#1c1512');
    const white = lin('#fbf3e4');
    return loft({
      pts: [
        [0, 0, 0],
        [0, 0.05, 0],
        [0, 0.095, 0.005],
      ],
      r: (t) => {
        const w = 0.07 * Math.sin(Math.PI * (0.2 + t * 0.8)) ** 0.6 + 0.003;
        return [w, w * 0.45];
      },
      shape: (_t, a) => (Math.sin(a) > 0 ? 1 - 0.4 * Math.sin(a) ** 2 : 1),
      sides: 12,
      rings: 9,
      caps: [1, 0.5],
      color: (t, a) => {
        const back = sstep(0.1, -0.3, Math.sin(a));
        const spot = Math.exp(-((t - 0.55) ** 2) / 0.02 - Math.cos(a) ** 2 / 0.08) * back;
        const front = Math.sin(a) > 0 ? mixRGB(ORANGE, CREAM, sstep(0.75, 0.95, Math.sin(a)) * sstep(0.95, 0.5, t)) : ORANGE;
        return mixRGB(mixRGB(front, black, back), white, spot);
      },
    });
  });
}

/** Nose leather: a wide rounded triangle with nostrils, pink-brown with a darker rim. */
export function noseGeo(): THREE.BufferGeometry {
  return geo('tiger-nose', () => {
    const s = carve(
      blend(0.015, ellipsoid([0, 0.004, 0], [0.04, 0.02, 0.022]), ellipsoid([0, -0.016, -0.004], [0.016, 0.018, 0.016])),
      mirrorX(rotated(ellipsoid([0.016, -0.006, -0.02], [0.008, 0.005, 0.01]), [0, 0, 0.5], [0.016, -0.006, -0.02])),
      0.004,
    );
    const pink = lin('#c98478');
    const dark = lin('#5a2e2a');
    return sculpt(s, { min: [-0.05, -0.045, -0.035], max: [0.05, 0.03, 0.03], cell: 0.005, color: (p, n): RGB => mixRGB(pink, dark, sstep(-0.55, -0.9, n[2]) * 0 + sstep(-0.3, 0.3, n[2])) });
  });
}

/** Whiskers fanning out from the pads: thin, white, gently curved. All one mesh. */
export function whiskerGeo(head: Sdf): THREE.BufferGeometry {
  return geo('tiger-whiskers', () =>
    merge(
      [-1, 1].flatMap((sd) =>
        [0, 1, 2, 3].map((k) => {
          const root = snap(head, [sd * 0.07, -0.095 - k * 0.013, -0.2], -0.003);
          const a = (k - 1.2) * 0.16;
          const dir: V3 = [sd * Math.cos(a), -Math.sin(a) - 0.05, 0.25];
          return loft({
            pts: [root, [root[0] + dir[0] * 0.09, root[1] + dir[1] * 0.09, root[2] + dir[2] * 0.09], [root[0] + dir[0] * 0.2, root[1] + dir[1] * 0.2 - 0.02, root[2] + dir[2] * 0.2]],
            r: (t) => 0.0035 * (1 - t) + 0.0006,
            sides: 4,
            rings: 6,
            caps: [0, 0],
          });
        }),
      ),
    ),
  );
}

/** The confident smirk: a philtrum under the nose, curling up on his left. */
export function mouthGeo(head: Sdf): THREE.BufferGeometry {
  return geo('tiger-mouth', () =>
    merge([
      surfaceLine(head, [[0, -0.11, -0.25], [0, -0.135, -0.24]], 0.0035, 0.001),
      surfaceLine(head, [[-0.065, -0.135, -0.2], [-0.035, -0.148, -0.225], [0, -0.138, -0.24], [0.035, -0.145, -0.225], [0.06, -0.122, -0.2], [0.072, -0.108, -0.19]], (t) => 0.003 + Math.sin(Math.PI * t) * 0.0018, 0.001),
    ]),
  );
}

/** A sweatband round the forehead (terry cloth, player colour), tilted to sit over the brow. */
export function sweatbandGeo(head: Sdf): THREE.BufferGeometry {
  return geo('tiger-sweatband', () => {
    const tilt = 0.32;
    const tilted = rotated(head, [-tilt, 0, 0]);
    return placed(bandAround(tilted, 0.115, [0.022, 0.03], 0.012, 0, 24), [0, 0, 0], [tilt, 0, 0]);
  });
}

// ------------------------------------------------------------------ limbs

/** A thick upper arm and forearm (u 0.5 = the outside for the right arm). */
export function tigerArmGeo(): THREE.BufferGeometry {
  return geo('tiger-arm', () =>
    loft({
      pts: [
        [0, 0.03, 0],
        [0, -0.15, 0.015],
        [0, -0.33, -0.005],
      ],
      r: (t) => 0.105 - t * 0.02 + Math.exp(-((t - 0.3) ** 2) / 0.02) * 0.012,
      side: [-1, 0, 0],
      rings: 20,
      sides: 16,
      uv: true,
      caps: [1, 1],
    }),
  );
}

/** A wristband (terry cloth, player colour). */
export function wristbandGeo(): THREE.BufferGeometry {
  return geo('tiger-wristband', () =>
    loft({
      pts: Array.from({ length: 16 }, (_, i): V3 => [Math.cos((i / 16) * Math.PI * 2) * 0.09, -0.3, Math.sin((i / 16) * Math.PI * 2) * 0.09]),
      closed: true,
      r: () => [0.022, 0.04],
      side: [0, 1, 0],
      rings: 32,
      sides: 8,
      uv: true,
    }),
  );
}

/**
 * A paw-hand (origin = the grip): a broad palm, four thick fingers and a thumb, cream tips and
 * claws. `grip` curls the fingers right round (a fist for guns, a cigarette pinched in the first
 * two fingers); otherwise they hang relaxed.
 */
export function pawGeo(grip: boolean): { paw: THREE.BufferGeometry; claws: THREE.BufferGeometry } {
  const fingers: { pts: V3[]; r: number }[] = [];
  const tips: V3[] = [];
  for (let k = 0; k < 4; k++) {
    const x = (k - 1.5) * 0.028;
    const base: V3 = [x, -0.02, -0.02];
    const pts: V3[] = grip
      ? [base, [x, -0.06, -0.025], [x, -0.075, 0.015], [x * 0.95, -0.05, 0.04]]
      : [base, [x, -0.07, -0.03], [x * 1.05, -0.11, -0.015], [x * 1.08, -0.125, 0.005]];
    fingers.push({ pts, r: 0.02 });
    tips.push(pts[pts.length - 1]!);
  }
  const thumbPts: V3[] = grip
    ? [[-0.05, 0.01, -0.03], [-0.045, -0.035, -0.055], [-0.015, -0.05, -0.05]]
    : [[-0.05, 0.01, -0.03], [-0.07, -0.04, -0.05], [-0.07, -0.075, -0.05]];
  const paw = geo(`tiger-paw${grip}`, () => {
    const s = blend(
      0.02,
      ellipsoid([0, 0.02, 0], [0.065, 0.055, 0.045]),
      ...fingers.map((f) => (x: number, y: number, z: number) => Math.min(...f.pts.slice(1).map((p, i) => cone(f.pts[i]!, p, f.r * 1.05, f.r)(x, y, z)))),
      cone(thumbPts[0]!, thumbPts[1]!, 0.022, 0.02),
      cone(thumbPts[1]!, thumbPts[2]!, 0.02, 0.018),
    );
    return sculpt(s, {
      min: [-0.11, -0.16, -0.1],
      max: [0.1, 0.09, 0.09],
      cell: 0.0105,
      ao: 0.4,
      color: (p) => mixRGB(ORANGE, CREAM, sstep(-0.01, -0.06, p[1])),
    });
  });
  const claws = geo(`tiger-claws${grip}`, () =>
    merge(
      [...tips, thumbPts[2]!].map((t, i) => {
        const c = new THREE.ConeGeometry(0.007, 0.022, 6).translate(0, 0.011, 0);
        const dir = grip ? (i < 4 ? new THREE.Vector3(0, 0.6, 1) : new THREE.Vector3(1, -0.4, 0)) : new THREE.Vector3(0, -1, 0.3);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        const e = new THREE.Euler().setFromQuaternion(q);
        return placed(c, [t[0] + dir.x * 0.014, t[1] + dir.y * 0.014, t[2] + dir.z * 0.014], [e.x, e.y, e.z]);
      }),
    ),
  );
  return { paw, claws };
}

/** A short, thick leg (u 0.5 = the outside for the right leg). */
export function tigerLegGeo(): THREE.BufferGeometry {
  return geo('tiger-leg', () =>
    loft({
      pts: [
        [0, 0.06, 0],
        [0, -0.12, -0.01],
        [0, -0.3, 0.0],
      ],
      r: (t) => 0.145 - t * 0.05,
      side: [-1, 0, 0],
      rings: 14,
      sides: 16,
      uv: true,
      caps: [1, 0.4],
    }),
  );
}

/** A big flat-footed paw with four toes (cream), standing on y = -0.38 below the hip. */
export function tigerFootGeo(): THREE.BufferGeometry {
  return geo('tiger-foot', () => {
    const s = blend(
      0.025,
      ellipsoid([0, -0.33, -0.04], [0.105, 0.06, 0.13]),
      ...[-1.5, -0.5, 0.5, 1.5].map((k) => ellipsoid([k * 0.04, -0.345, -0.155 + Math.abs(k) * 0.012], [0.026, 0.034, 0.03])),
    );
    const floor: Sdf = (x, y, z) => Math.max(s(x, y, z), -0.38 - y);
    return sculpt(floor, { min: [-0.14, -0.4, -0.22], max: [0.14, -0.26, 0.12], cell: 0.014, ao: 0.4, color: (p) => mixRGB(ORANGE, CREAM, sstep(-0.29, -0.32, p[1])) });
  });
}

/** The tail: thick at the root, an S-curve ending in a lazy upward flick. */
export function tigerTailGeo(): THREE.BufferGeometry {
  return geo('tiger-tail', () =>
    loft({
      pts: [
        [0, 0, -0.02],
        [0, -0.08, 0.14],
        [0.04, -0.24, 0.32],
        [0.1, -0.24, 0.48],
        [0.15, -0.08, 0.55],
        [0.16, 0.06, 0.52],
      ],
      r: (t) => 0.07 - t * 0.03,
      side: [1, 0, 0],
      rings: 36,
      sides: 12,
      uv: true,
      caps: [1, 1],
    }),
  );
}

export { stick };
