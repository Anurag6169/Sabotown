import * as THREE from 'three';
import { Toon } from '../../scene/toon';
import { BodyGear, HeadGear, type Fit } from './gear';
import { FurZone, type ModelProps } from './parts';
import { SM, Shine, StableEye, unitBall } from './stableParts';
import {
  armGeo,
  bandAround,
  BODY_BOX,
  coatPaint,
  earGeo,
  eyeSpot,
  HAND_Y,
  HEAD_AT,
  HEAD_BOX,
  headPaint,
  HIP,
  hoofFist,
  horseHeadSdf,
  horseTorso,
  legGeo,
  locks,
  maneList,
  phoneGeo,
  SHOULDER,
  stick,
  surfaceLine,
  tailGeo,
} from './stableHorse';
import { blend, cone, ellipsoid, geo, gradient, hit, inflate, intersect, loft, merge, mirrorX, placed, sculpt, snap, type Sdf, type V3 } from './stableSculpt';
import { nappyTexture, piqueTexture, ribTexture, terryTexture, tigerBodyTexture, tigerHeadTexture, tigerLimbTexture, tigerTailTexture } from './stableTextures';
import {
  earGeo as tigerEarGeo,
  headGeo,
  mouthGeo,
  noseGeo,
  pawGeo,
  sweatbandGeo,
  T_HAND_Y,
  T_HIP,
  T_SHOULDER,
  TIGER_HEAD,
  tigerArmGeo,
  tigerFootGeo,
  tigerHeadSdf,
  tigerLegGeo,
  tigerTailGeo,
  torsoGeo,
  whiskerGeo,
  wristbandGeo,
} from './stableTiger';

// Two horses and a tiger (docs/features/characters/design.md): Hoss taking a mirror selfie,
// Gerald with his disturbingly human face, and Stripes, who sits like your uncle at a barbecue.
// Same frame as models.tsx: capsule centre at the origin, feet at y = -0.9, facing -Z.
// Fur is marked with `f` part by part where they wear clothes.

// ------------------------------------------------------------------ Hoss

const HOSS = '#a5602f';
const HOSS_MANE = '#3e2416';
const HOSS_MUZZLE = '#5e3a2a';

export const HOSS_FIT: Fit = { hatY: 0.2, hatS: 0.85, eye: [0.075, -0.13, 0.085, 0.04], nose: [-0.245, -0.27], mouth: [-0.3, -0.24], neck: [0.24, 0.0, 0.19], waist: [-0.3, 0.01, 0.43] };

const hossTorso = () => horseTorso({ belly: [-0.2, 0.41, 0.37, 0.03] });
const hossHead = () => horseHeadSdf({ human: false });

/** The nappy: a padded shell round the hips and the tops of the legs, cut level at the waist. */
const NAPPY_TOP = -0.27;
function nappySdf(): Sdf {
  const torso = hossTorso();
  const padded = blend(
    0.08,
    inflate(torso, 0.032),
    mirrorX(cone([HIP[0], HIP[1] + 0.02, HIP[2]], [HIP[0] + 0.01, HIP[1] - 0.12, HIP[2]], 0.15, 0.14)),
    ellipsoid([0, -0.5, 0.16], [0.3, 0.18, 0.22]),
  );
  return (x, y, z) => Math.max(padded(x, y, z), y - NAPPY_TOP);
}

function hossGeos() {
  return {
    torso: geo('hoss-torso', () => sculpt(intersect(hossTorso(), (_x, y) => -0.4 - y), { ...BODY_BOX, cell: 0.032, color: coatPaint(HOSS, '#c98a58', '#8a4c24'), ao: 0.5 })),
    head: geo('hoss-head', () => sculpt(hossHead(), { ...HEAD_BOX, cell: 0.015, color: headPaint(HOSS, HOSS_MUZZLE, true, false), ao: 0.6 })),
    nappy: geo('hoss-nappy', () =>
      sculpt(nappySdf(), {
        min: [-0.5, -0.72, -0.5],
        max: [0.5, -0.2, 0.5],
        cell: 0.033,
        ao: 0.35,
        wrapU: true,
        uv: (p) => [around(p), (p[1] + 0.72) / 0.45],
      }),
    ),
    waistband: geo('hoss-band', () => {
      const s = nappySdf();
      const pts: V3[] = [];
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const d: V3 = [Math.sin(a), 0, -Math.cos(a)];
        const h = hit(s, [d[0] * 0.7, NAPPY_TOP - 0.012, d[2] * 0.7], [-d[0], 0, -d[2]]) ?? [d[0] * 0.4, NAPPY_TOP, d[2] * 0.4];
        pts.push([h[0] - d[0] * 0.006, NAPPY_TOP - 0.006, h[2] - d[2] * 0.006]);
      }
      return loft({ pts, closed: true, r: () => [0.026, 0.02], side: [0, 1, 0], shape: (_t, a) => 1 + 0.08 * Math.sin(a * 2), rings: 84, sides: 8 });
    }),
    cuffs: geo('hoss-cuffs', () =>
      merge(
        [-1, 1].map((sd) => {
          const pts: V3[] = [];
          for (let i = 0; i < 20; i++) {
            const a = (i / 20) * Math.PI * 2;
            pts.push([sd * HIP[0] + Math.cos(a) * 0.135, -0.635 + Math.sin(a) * 0.02 * sd, HIP[2] + Math.sin(a) * 0.135]);
          }
          return loft({ pts, closed: true, r: 0.022, rings: 54, sides: 6, shape: (t) => 1 + 0.25 * Math.max(0, Math.sin(t * Math.PI * 2 * 18)) });
        }),
      ),
    ),
    // The tapes: a tab on each side of the front, stuck on over the print.
    tapes: geo('hoss-tapes', () => {
      const s = nappySdf();
      return merge(
        [-1, 1].map((sd) => {
          const a = sd * 0.95;
          const d: V3 = [Math.sin(a), 0, -Math.cos(a)];
          const p = hit(s, [d[0] * 0.8, -0.37, d[2] * 0.8], [-d[0], 0, -d[2]]) ?? [0, -0.37, -0.4];
          const n = gradient(s, ...p);
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(...n));
          const e = new THREE.Euler().setFromQuaternion(q);
          const tab = new THREE.CapsuleGeometry(0.035, 0.07, 4, 10).rotateZ(Math.PI / 2 + sd * 0.15).scale(1, 1, 0.22);
          return placed(tab, [p[0] + n[0] * 0.006, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006], [e.x, e.y, e.z]);
        }),
      );
    }),
    ...legGeo('hoss', HOSS, true),
    arm: armGeo('hoss', HOSS, false),
    fist: hoofFist(false),
    holdFist: hoofFist(true),
    // The posed left arm: shoulder → elbow → wrist, holding the phone up in front.
    phoneArm: armGeo('hoss-phone', HOSS, false, [
      [0, 0.02, 0],
      [0.0, -0.2, -0.12],
      [0.12, -0.02, -0.3],
    ]),
    ears: geo('horse-ears', () => merge([earGeo(false)])),
    earIn: earGeo(true),
    mane: locks('hoss-mane', maneList(hossTorso(), false)),
    forelock: locks('hoss-forelock', [
      { pts: [[0, 0.17, 0.0], [0.0, 0.17, -0.07], [0.03, 0.1, -0.13], [0.045, 0.05, -0.14]], r: 0.045, side: [1, 0, 0] },
      { pts: [[-0.02, 0.17, 0.0], [-0.03, 0.16, -0.06], [-0.05, 0.1, -0.11], [-0.07, 0.07, -0.115]], r: 0.035, side: [1, 0, 0] },
      { pts: [[0.02, 0.18, 0.02], [0.05, 0.17, -0.04], [0.08, 0.12, -0.09], [0.09, 0.09, -0.1]], r: 0.03, side: [1, 0, 0] },
    ]),
    tail: tailGeo('hoss-tail', 0.42),
    mouth: geo('hoss-mouth', () =>
      surfaceLine(
        hossHead(),
        [
          [-0.075, -0.285, -0.2],
          [-0.04, -0.3, -0.235],
          [0, -0.305, -0.245],
          [0.04, -0.3, -0.235],
          [0.075, -0.285, -0.2],
        ],
        (t) => 0.004 + Math.sin(Math.PI * t) * 0.003,
        0.001,
      ),
    ),
  };
}

/** Angle round the body as a texture u: 0 / 1 the front, 0.5 the back, 0.25 his right side. */
const around = (p: V3) => {
  const u = Math.atan2(p[0], -p[2]) / (Math.PI * 2);
  return u < 0 ? u + 1 : u;
};

const PHONE_AT: V3 = [0.15, 0.06, -0.335];

/** A horse in a nappy taking a mirror selfie. The nappy's tapes are the player colour. */
export function Hoss({ rig, accent, hat, face, outfit }: ModelProps) {
  const g = hossGeos();
  const head = hossHead();
  const eyeR = 0.047;
  const eyes = [-1, 1].map((sd) => eyeSpot(head, [sd * 0.25, 0.07, -0.24], [-sd * 0.72, 0, 0.69], eyeR, 0.5));
  const phone = phoneGeo();
  return (
    <FurZone.Provider value>
      <SM g={g.torso} c="#ffffff" />
      <group>
        <SM g={g.nappy} c="#ffffff" map={nappyTexture()} f={false} />
        <SM g={g.waistband} c="#f4f1ea" map={ribTexture()} f={false} />
        <SM g={g.cuffs} c="#eef3f8" f={false} />
        <SM g={g.tapes} c={accent} f={false} />
      </group>
      {[-1, 1].map((sd) => (
        <group key={sd} ref={sd < 0 ? rig.legL : rig.legR} position={[sd * HIP[0], HIP[1], HIP[2]]}>
          <SM g={g.leg} c="#ffffff" />
          <SM g={g.hoof} c="#ffffff" f={false} />
        </group>
      ))}
      {/* Right arm: free, with the grip (rig.handR) in its hoof-fist. */}
      <group ref={rig.armR} position={SHOULDER}>
        <SM g={g.arm} c="#ffffff" />
        <SM g={g.fist} c="#ffffff" p={[0, HAND_Y, 0]} f={false} />
        <group ref={rig.handR} position={[0, HAND_Y, 0]} />
      </group>
      {/* Left arm: posed, holding the phone (Selfie Flash) up for the mirror. */}
      <group ref={rig.armL} position={[-SHOULDER[0], SHOULDER[1], SHOULDER[2]]}>
        <SM g={g.phoneArm} c="#ffffff" />
        <group position={PHONE_AT} rotation={[0.05, 0.3, 0.1]}>
          <SM g={g.holdFist} c="#ffffff" p={[0, -0.05, 0.03]} r={[-0.6, 0, 0]} f={false} />
          <group ref={rig.held} position={[0, 0.05, -0.012]}>
            <SM g={phone.body} c="#e3628f" f={false} />
            <SM g={phone.screen} c="#9fdcff" e="#5ab8ff" ei={0.5} f={false} />
            <SM g={phone.bump} c="#2a2b33" f={false} />
            <SM g={phone.lens} c="#0d0e12" f={false} />
            <Shine g={unitBall(8)} p={[-0.012, 0.076, -0.018]} s={0.006} />
            <mesh position={[-0.012, 0.054, -0.0145]}>
              <sphereGeometry args={[0.006, 8, 6]} />
              <Toon color="#fff6c8" emissive="#fff0a0" emissiveIntensity={1.2} />
            </mesh>
          </group>
        </group>
      </group>
      <group ref={rig.tail} position={[0, -0.33, 0.37]}>
        <SM g={g.tail.dock} c={HOSS} />
        <SM g={g.tail.hair} c={HOSS_MANE} />
      </group>
      <SM g={g.mane} c={HOSS_MANE} />
      <group ref={rig.head} position={HEAD_AT}>
        <SM g={g.head} c="#ffffff" />
        <SM g={g.mouth} c="#2a1712" f={false} />
        {/* Nostrils: dark hollows inside the carved flares. */}
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <SM g={unitBall(10)} c="#1a0f0b" p={[sd * 0.05, -0.255, -0.258]} s={[0.011, 0.018, 0.012]} r={[0, 0, sd * 0.35]} f={false} />
            <group position={[sd * 0.085, 0.165, 0.03]} rotation={[-0.2, sd * 0.35, -sd * 0.32]}>
              <SM g={g.ears} c={HOSS} />
              <SM g={g.earIn} c="#4a2a1e" p={[0, 0.006, -0.012]} />
            </group>
            <StableEye p={eyes[sd < 0 ? 0 : 1]!} rot={[0.05, -sd * 0.75, 0]} r={eyeR} kind="horse" iris={0.95} look={[0, sd * 0.35, 0]} upper={0.55} lower={-0.7} slant={sd * -0.08} lid={HOSS} />
          </group>
        ))}
        <SM g={g.forelock} c={HOSS_MANE} />
        <Shine g={unitBall(8)} p={[0.03, -0.21, -0.262]} s={[0.012, 0.008, 0.004]} o={0.7} />
        <HeadGear hat={hat} face={face} fit={HOSS_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={HOSS_FIT} accent={accent} />
    </FurZone.Provider>
  );
}

// ------------------------------------------------------------------ Gerald

const GERALD = '#4a3a33';
const GERALD_MANE = '#141010';
const GERALD_MUZZLE = '#3a2c28';
const LIP = '#a15d57';

export const GERALD_FIT: Fit = { hatY: 0.2, hatS: 0.85, eye: [0.04, -0.17, 0.05, 0.034], nose: [-0.25, -0.27], mouth: [-0.275, -0.265], neck: [0.25, 0.0, 0.2], waist: [-0.4, -0.02, 0.45] };

const geraldTorso = () => horseTorso({ belly: [-0.25, 0.42, 0.4, 0.07] });
const geraldHead = () => horseHeadSdf({ human: true });
const SHIRT_TOP = 0.27;
const SHIRT_HEM = -0.44;
const shirtSdf = (): Sdf => {
  const t = inflate(geraldTorso(), 0.014);
  return (x, y, z) => Math.max(t(x, y, z), y - SHIRT_TOP, SHIRT_HEM - y);
};

function geraldGeos() {
  const head = geraldHead();
  const shirt = shirtSdf();
  // The grimace: a wide mouth, clenched teeth and big human lips (head frame).
  const mouthY = -0.3;
  const arc = (x: number, dy: number): V3 => [x, mouthY + dy + x * x * 1.5, -0.3];
  const teeth = (row: number) =>
    merge(
      [-3, -2, -1, 0, 1, 2, 3].map((k) => {
        const x = k * 0.0165;
        const tooth = new THREE.CapsuleGeometry(0.0078, row > 0 ? 0.012 : 0.009, 1, 5).scale(1, 1, 0.6);
        return stick(head, tooth, arc(x, row * 0.0165 - 0.004), [0, 0, 1], 0.0015);
      }),
    );
  return {
    torso: geo('gerald-torso', () => sculpt(intersect(geraldTorso(), (_x, y) => -Math.max(y - 0.22, SHIRT_HEM + 0.05 - y)), { ...BODY_BOX, cell: 0.034, color: coatPaint(GERALD, '#5a473e', '#3a2c26'), ao: 0.5 })),
    head: geo('gerald-head', () => sculpt(head, { ...HEAD_BOX, cell: 0.0165, color: headPaint(GERALD, GERALD_MUZZLE, false, true), ao: 0.6 })),
    shirt: geo('gerald-shirt', () => sculpt(shirt, { min: [-0.5, -0.5, -0.5], max: [0.5, 0.32, 0.45], cell: 0.037, ao: 0.4, uv: (p) => [around(p) * 3, p[1]], wrapU: true })),
    hem: geo('gerald-hem', () => bandAround(shirt, SHIRT_HEM + 0.012, [0.012, 0.016], 0.002)),
    collarBand: geo('gerald-collarband', () => bandAround(inflate(geraldTorso(), 0.014), SHIRT_TOP - 0.005, [0.02, 0.018], 0.006)),
    collar: geo('gerald-collar', () =>
      merge(
        [-1, 1].map((sd) => {
          const flap = new THREE.ExtrudeGeometry(
            new THREE.Shape([new THREE.Vector2(-0.05, 0.03), new THREE.Vector2(0.05, 0.035), new THREE.Vector2(0.03 * -1, -0.06), new THREE.Vector2(-0.06, 0.0)].map((v) => new THREE.Vector2(v.x * sd, v.y))),
            { depth: 0.006, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004, bevelSegments: 2 },
          );
          flap.deleteAttribute('uv');
          return stick(shirt, flap, [sd * 0.08, SHIRT_TOP - 0.05, -0.6], [0, 0, 1], 0.004, sd * 0.25);
        }),
      ),
    ),
    placket: geo('gerald-placket', () => stick(shirt, new THREE.BoxGeometry(0.05, 0.15, 0.008).toNonIndexed().toNonIndexed(), [0, SHIRT_TOP - 0.11, -0.6], [0, 0, 1], 0.002)),
    buttons: geo('gerald-buttons', () =>
      merge([0.1, 0.15].map((dy) => stick(shirt, new THREE.CylinderGeometry(0.011, 0.011, 0.006, 12).rotateX(Math.PI / 2), [0, SHIRT_TOP - dy, -0.6], [0, 0, 1], 0.009))),
    ),
    // A tiny embroidered horseshoe on the chest.
    badge: geo('gerald-badge', () => stick(shirt, new THREE.TorusGeometry(0.018, 0.0045, 6, 16, Math.PI * 1.3).rotateZ(-Math.PI * 0.15 - Math.PI / 2 + Math.PI), [-0.15, 0.1, -0.6], [0, 0, 1], 0.004)),
    sleeve: geo('gerald-sleeve', () =>
      loft({
        pts: [
          [0, 0.07, 0.0],
          [0, -0.05, 0.005],
          [0, -0.15, 0.01],
        ],
        r: (t) => 0.097 + t * 0.006,
        caps: [1, 0],
        uv: true,
        rings: 10,
        sides: 16,
      }),
    ),
    sleeveCuff: geo('gerald-sleevecuff', () =>
      loft({
        pts: Array.from({ length: 16 }, (_, i): V3 => [Math.cos((i / 16) * Math.PI * 2) * 0.101, -0.15, Math.sin((i / 16) * Math.PI * 2) * 0.101]),
        closed: true,
        r: () => [0.014, 0.016],
        side: [0, 1, 0],
        rings: 28,
        sides: 8,
        uv: true,
      }),
    ),
    ...legGeo('gerald', GERALD, false, 1.05),
    arm: armGeo('gerald', GERALD, false),
    fist: hoofFist(false),
    relaxed: hoofFist(true),
    ears: earGeo(false),
    earIn: earGeo(true),
    mane: locks('gerald-mane', maneList(geraldTorso(), true)),
    // A thin comb-over plastered across the forehead.
    combover: locks(
      'gerald-combover',
      [0, 1, 2, 3].map((k) => ({
        pts: [snapH(head, [-0.07, 0.16 - k * 0.008, 0.0 - k * 0.01], 0.004), snapH(head, [-0.02, 0.15 - k * 0.01, -0.08], 0.006), snapH(head, [0.04, 0.12 - k * 0.012, -0.11], 0.006), snapH(head, [0.085, 0.09 - k * 0.012, -0.08], 0.004)],
        r: 0.016,
        side: [0, 0, 1] as V3,
      })),
    ),
    tail: tailGeo('gerald-tail', 0.36),
    brows: geo('gerald-brows', () =>
      merge(
        [-1, 1].map((sd) =>
          surfaceLine(
            head,
            [
              [sd * 0.018, 0.112, -0.2],
              [sd * 0.05, 0.103, -0.2],
              [sd * 0.085, 0.078, -0.16],
            ],
            (t) => 0.007 + Math.sin(Math.PI * t) * 0.005,
            0.004,
          ),
        ),
      ),
    ),
    lines: geo('gerald-lines', () =>
      merge([
        // Worry lines on the forehead, the frown between the brows, and the folds down to the mouth.
        ...[0.135, 0.152].map((y) => surfaceLine(head, [[-0.045, y - 0.006, -0.2], [0, y, -0.2], [0.045, y - 0.006, -0.2]], 0.0028, 0.0005)),
        ...[-1, 1].map((sd) => surfaceLine(head, [[sd * 0.008, 0.115, -0.2], [sd * 0.01, 0.09, -0.2]], 0.0025, 0.0005)),
        ...[-1, 1].map((sd) => surfaceLine(head, [[sd * 0.072, -0.235, -0.27], [sd * 0.082, -0.27, -0.25], [sd * 0.078, -0.3, -0.24]], 0.003, 0.0005)),
      ]),
    ),
    mouthHole: geo('gerald-mouth', () => {
      const m = new THREE.SphereGeometry(1, 18, 10).scale(0.078, 0.034, 0.02);
      return stick(head, m, [0, mouthY + 0.006, -0.3], [0, 0, 1], -0.004);
    }),
    teethUp: geo('gerald-teethUp', () => teeth(1)),
    teethDown: geo('gerald-teethDown', () => teeth(0)),
    lipUp: geo('gerald-lipUp', () =>
      surfaceLine(head, [-0.085, -0.05, 0, 0.05, 0.085].map((x) => arc(x, 0.033 + (Math.abs(x) < 0.02 ? 0.004 : 0))), (t) => 0.006 + Math.sin(Math.PI * t) ** 0.6 * 0.01, 0.006, 7),
    ),
    lipDown: geo('gerald-lipDown', () =>
      surfaceLine(head, [-0.085, -0.045, 0, 0.045, 0.085].map((x) => arc(x, -0.027 - (0.085 - Math.abs(x)) * 0.12)), (t) => 0.006 + Math.sin(Math.PI * t) ** 0.6 * 0.013, 0.008, 7),
    ),
  };
}

const snapH = (s: Sdf, p: V3, lift: number): V3 => snap(s, p, lift);

/** A dark horse with a disturbingly human face, in a polo shirt (player colour). */
export function Gerald({ rig, accent, hat, face, outfit }: ModelProps) {
  const g = geraldGeos();
  const head = geraldHead();
  const eyeR = 0.037;
  const eyes = [-1, 1].map((sd) => eyeSpot(head, [sd * 0.056, 0.042, -0.4], [0, 0, 1], eyeR, 0.55));
  return (
    <FurZone.Provider value>
      <SM g={g.torso} c="#ffffff" />
      <group>
        <SM g={g.shirt} c={accent} map={piqueTexture()} f={false} />
        <SM g={g.hem} c={accent} map={ribTexture()} f={false} />
        <SM g={g.collarBand} c={accent} map={ribTexture()} f={false} />
        <SM g={g.collar} c={accent} f={false} />
        <SM g={g.placket} c={accent} f={false} />
        <SM g={g.buttons} c="#f4f1ea" f={false} />
        <SM g={g.badge} c="#ffffff" f={false} />
      </group>
      {[-1, 1].map((sd) => (
        <group key={sd} ref={sd < 0 ? rig.legL : rig.legR} position={[sd * HIP[0], HIP[1], HIP[2]]}>
          <SM g={g.leg} c={GERALD} />
          <SM g={g.hoof} c="#ffffff" f={false} />
        </group>
      ))}
      {[-1, 1].map((sd) => (
        <group key={sd} ref={sd < 0 ? rig.armL : rig.armR} position={[sd * SHOULDER[0], SHOULDER[1], SHOULDER[2]]}>
          <SM g={g.arm} c={GERALD} />
          <SM g={g.sleeve} c={accent} map={piqueTexture()} f={false} />
          <SM g={g.sleeveCuff} c={accent} map={ribTexture()} f={false} />
          <SM g={sd > 0 ? g.fist : g.relaxed} c="#ffffff" p={[0, HAND_Y, 0]} s={[sd, 1, 1]} f={false} />
          {sd > 0 && <group ref={rig.handR} position={[0, HAND_Y, 0]} />}
        </group>
      ))}
      <group ref={rig.tail} position={[0, -0.36, 0.38]}>
        <SM g={g.tail.dock} c={GERALD} />
        <SM g={g.tail.hair} c={GERALD_MANE} />
      </group>
      <SM g={g.mane} c={GERALD_MANE} />
      <group ref={rig.head} position={HEAD_AT}>
        {/* Chin up, so the grimace clears the collar. */}
        <group position={[0, 0.03, -0.01]} rotation={[-0.22, 0, 0]}>
        <SM g={g.head} c="#ffffff" />
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <SM g={unitBall(10)} c="#120a08" p={[sd * 0.05, -0.255, -0.258]} s={[0.011, 0.018, 0.012]} r={[0, 0, sd * 0.35]} f={false} />
            <group position={[sd * 0.085, 0.165, 0.03]} rotation={[-0.1, sd * 0.35, -sd * 0.5]}>
              <SM g={g.ears} c={GERALD} />
              <SM g={g.earIn} c="#2a1e1a" p={[0, 0.006, -0.012]} />
            </group>
            {/* Tired, worried human eyes: heavy lids raised at the inner corners, bags beneath. */}
            <StableEye p={eyes[sd < 0 ? 0 : 1]!} rot={[0.1, -sd * 0.12, 0]} r={eyeR} kind="human" iris={0.5} look={[0.05, sd * -0.06, 0]} upper={0.22} lower={-0.5} slant={sd * 0.22} lid={GERALD} lowerLid="#3a2a26" white="#f1eadc" />
          </group>
        ))}
        <SM g={g.brows} c="#0e0a09" f={false} />
        <SM g={g.lines} c="#271c19" f={false} />
        <SM g={g.mouthHole} c="#2a0f10" f={false} />
        <SM g={g.teethUp} c="#f3ecd9" f={false} />
        <SM g={g.teethDown} c="#ece3cc" f={false} />
        <SM g={g.lipUp} c={LIP} f={false} />
        <SM g={g.lipDown} c={LIP} f={false} />
        <SM g={g.combover} c={GERALD_MANE} />
        <HeadGear hat={hat} face={face} fit={GERALD_FIT} accent={accent} rig={rig} />
        </group>
      </group>
      <BodyGear outfit={outfit} fit={GERALD_FIT} accent={accent} />
    </FurZone.Provider>
  );
}

// ------------------------------------------------------------------ Stripes

const TIGER_ORANGE = '#e8892a';
const TIGER_INK = '#1c1512';

export const STRIPES_FIT: Fit = {
  hatY: 0.19,
  hatS: 1.05,
  eye: [0.04, -0.2, 0.078, 0.044],
  nose: [-0.07, -0.245],
  mouth: [-0.115, -0.235],
  neck: [0.3, 0.0, 0.25],
  waist: [-0.42, -0.02, 0.44],
};

function stripesGeos() {
  const head = tigerHeadSdf();
  return {
    torso: torsoGeo(),
    head: headGeo(),
    ear: tigerEarGeo(),
    nose: noseGeo(),
    whiskers: whiskerGeo(head),
    mouth: mouthGeo(head),
    sweatband: sweatbandGeo(head),
    arm: tigerArmGeo(),
    wristband: wristbandGeo(),
    grip: pawGeo(true),
    relaxed: pawGeo(false),
    leg: tigerLegGeo(),
    foot: tigerFootGeo(),
    tail: tigerTailGeo(),
  };
}

/** A big striped tiger, built like your uncle at a barbecue, in a sweatband and wristbands (player colour). */
export function Stripes({ rig, accent, hat, face, outfit }: ModelProps) {
  const g = stripesGeos();
  const head = tigerHeadSdf();
  const eyeR = 0.043;
  const eyes = [-1, 1].map((sd) => eyeSpot(head, [sd * 0.078, 0.035, -0.4], [0, 0, 1], eyeR, 0.5));
  const nose = snap(head, [0, -0.075, -0.3], 0.006);
  return (
    <FurZone.Provider value>
      <SM g={g.torso} c="#ffffff" map={tigerBodyTexture()} />
      {[-1, 1].map((sd) => (
        <group key={sd} ref={sd < 0 ? rig.legL : rig.legR} position={[sd * T_HIP[0], T_HIP[1], T_HIP[2]]} scale={[sd, 1, 1]}>
          <SM g={g.leg} c="#ffffff" map={tigerLimbTexture()} />
          <SM g={g.foot} c="#ffffff" />
        </group>
      ))}
      {[-1, 1].map((sd) => {
        const paw = sd > 0 ? g.grip : g.relaxed;
        return (
          <group key={sd} ref={sd < 0 ? rig.armL : rig.armR} position={[sd * T_SHOULDER[0], T_SHOULDER[1], T_SHOULDER[2]]}>
            <group scale={[sd, 1, 1]}>
              <SM g={g.arm} c="#ffffff" map={tigerLimbTexture()} />
              <SM g={g.wristband} c={accent} map={terryTexture()} f={false} />
              <SM g={paw.paw} c="#ffffff" p={[0, T_HAND_Y + 0.02, 0]} />
              <SM g={paw.claws} c="#efe6d6" p={[0, T_HAND_Y + 0.02, 0]} f={false} />
            </group>
            {sd > 0 && <group ref={rig.handR} position={[0, T_HAND_Y - 0.03, 0.005]} />}
          </group>
        );
      })}
      <group ref={rig.tail} position={[0, -0.5, 0.36]}>
        <SM g={g.tail} c="#ffffff" map={tigerTailTexture()} />
      </group>
      <group ref={rig.head} position={TIGER_HEAD}>
        <SM g={g.head} c="#ffffff" map={tigerHeadTexture()} />
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <group position={[sd * 0.145, 0.155, 0.035]} rotation={[-0.15, sd * 0.3, -sd * 0.45]}>
              <SM g={g.ear} c="#ffffff" />
            </group>
            {/* Unbothered, half-lidded amber eyes with a black rim. */}
            <StableEye p={eyes[sd < 0 ? 0 : 1]!} rot={[0.12, -sd * 0.2, 0]} r={eyeR} kind="tiger" iris={0.78} look={[0.05, sd * 0.05, 0]} upper={0.12} lower={-0.45} slant={sd * -0.12} lid={TIGER_ORANGE} lowerLid="#fbf3e4" lashC={TIGER_INK} />
          </group>
        ))}
        <SM g={g.nose} c="#ffffff" p={nose} r={[-0.25, 0, 0]} f={false} />
        <Shine g={unitBall(8)} p={[nose[0] + 0.012, nose[1] + 0.008, nose[2] - 0.02]} s={[0.008, 0.005, 0.003]} o={0.8} />
        <SM g={g.mouth} c={TIGER_INK} f={false} />
        <SM g={g.whiskers} c="#ffffff" f={false} shadow={false} />
        {hat === 'none' && <SM g={g.sweatband} c={accent} map={terryTexture()} f={false} />}
        <HeadGear hat={hat} face={face} fit={STRIPES_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={STRIPES_FIT} accent={accent} />
    </FurZone.Provider>
  );
}
