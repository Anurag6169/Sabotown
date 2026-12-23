import * as THREE from 'three';
import { BodyGear, HeadGear, type Fit } from './gear';
import { Box, FurZone, Glint, type ModelProps, type Rig } from './parts';
import { OddEye, SheenMesh, Sculpt } from './oddParts';
import { onBody } from './oddGeo';
import {
  COAT,
  EYE,
  EYE_R,
  badgeCard,
  birdFoot,
  chevron,
  coatBody,
  coatButtons,
  coatPockets,
  coatSleeve,
  coatTrim,
  featherHand,
  gloveHand,
  jeansCuff,
  jeansLeg,
  jeansSeat,
  pens,
  pigeonBeak,
  pigeonHead,
  shirtBody,
  shirtCollar,
  stethoscope,
  tieStrip,
  trackBody,
  trackSleeve,
  trackZip,
  trouserLeg,
  trouserSeat,
} from './oddPigeon';
import { badgeTex, cottonTex, denimTex, featherTex, knitTex, mailTex, scaleTex, steelTex, trackTex } from './oddTex';
import { LEFT_HAND, LUMP, RIGHT_TILT, RIGHT_WRIST, leftArm, lumpBody, lumpBrows, lumpFist, lumpFoot, lumpHead, restingHand, rightArm, scarfLoop, scarfTails } from './oddLump';
import {
  FLUFF,
  SWORD_FIST,
  capeHalf,
  capeTrim,
  cuirass,
  cuirassTrim,
  faulds,
  gauntlet,
  kittenEar,
  kittenFace,
  kittenHead,
  kittenTail,
  mailSkirt,
  neckRuff,
  pauldron,
  pinkBow,
  plateArm,
  plateLeg,
  swordArm,
  swordBelt,
  sword,
} from './oddKnight';

// The second batch of characters (docs/features/characters/design.md): two pigeons with jobs,
// a kitten knight and a patient grey lump (the horses and the tiger are in stable.tsx).
// Same frame as models.tsx: capsule centre at the origin, feet at y = -0.9, facing -Z.
// Shapes are sculpted once in code (oddGeo.ts, oddPigeon.ts ...) and painted with small canvas
// textures (oddTex.ts), so each character is a few dozen meshes with a lot of detail.

// ------------------------------------------------------------------ pigeons

/**
 * A real street pigeon's head: small and round on a thick neck whose green and violet sheen
 * shimmers as it turns; the forehead slopes into a thin dark beak with a lumpy white cere; orange
 * eyes with a thin grey eye-ring, set on the sides.
 */
function PigeonHead() {
  return (
    <>
      <SheenMesh g={pigeonHead()} map={featherTex()} />
      <Sculpt g={pigeonBeak()} vc f={false} />
      {[-1, 1].map((side) => (
        <OddEye
          key={side}
          p={[side * EYE[0], EYE[1], EYE[2]]}
          rot={[0, -side * (Math.PI / 2 - 0.55), 0]}
          r={EYE_R}
          iris="#f59a2c"
          sclera="#c9581a"
          irisR={0.44}
          pupil={0.36}
          ringC="#b8b0b6"
          ringT={0.16}
        />
      ))}
    </>
  );
}

/** A pink scaly bird leg and foot under a trouser or jeans leg, in the leg group. */
function BirdFoot({ y, len }: { y: number; len: number }) {
  return <Sculpt g={birdFoot(len)} vc map={scaleTex()} f={false} p={[0, y, 0]} />;
}

/** An arm in the arm group: built for the right side, mirrored for the left. */
function PigeonArm({ side, rig, sleeve, sleeveMap, hand, handC, handFur }: { side: number; rig: Rig; sleeve: THREE.BufferGeometry; sleeveMap?: THREE.Texture; hand: { g: THREE.BufferGeometry; grip: readonly [number, number, number] }; handC?: string; handFur?: boolean }) {
  const right = side > 0;
  return (
    <group ref={right ? rig.armR : rig.armL} position={[side * 0.34, 0.14, 0]}>
      <group scale={[side, 1, 1]}>
        <Sculpt g={sleeve} vc map={sleeveMap} f={false} />
        <Sculpt g={hand.g} vc={!handC} c={handC} f={handFur ?? false} p={[0, -0.41, -0.032]} s={HAND_S} />
      </group>
      {right && <group ref={rig.handR} position={[hand.grip[0] * HAND_S, -0.41 + hand.grip[1] * HAND_S, -0.032 + hand.grip[2] * HAND_S]} />}
    </group>
  );
}

export const PIDGE_FIT: Fit = {
  hatY: 0.35,
  hatS: 0.62,
  eye: [0.29, -0.15, 0.072, 0.03],
  nose: [0.25, -0.235],
  mouth: [0.235, -0.2],
  neck: [0.29, 0, 0.165],
  waist: [-0.25, 0, 0.31],
};

const NAVY = '#1d2843';
/** Pigeon hands are drawn this much bigger than life: chunky hands read at a distance. */
const HAND_S = 1.45;
/** The head group sits on the neck base, down inside the collar. */
const PIGEON_NECK_Y = 0.27;

/** A street pigeon in a zip-up tracksuit top and rolled-up jeans. The chevron's top stripe is the player colour. */
export function Pidge({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.13, -0.33, 0]}>
          <Sculpt g={jeansLeg()} map={denimTex()} f={false} />
          <Sculpt g={jeansCuff()} c="#c4d4ea" map={denimTex()} f={false} />
          <BirdFoot y={-0.3} len={0.245} />
        </group>
      ))}
      <Sculpt g={jeansSeat()} vc map={denimTex()} f={false} />
      <Sculpt g={trackBody()} c={NAVY} map={trackTex()} f={false} />
      <Sculpt g={chevron(0.11)} c={accent} f={false} />
      <Sculpt g={chevron(0.056)} c="#eef1f5" f={false} />
      <Sculpt g={trackZip()} vc f={false} />
      {[-1, 1].map((side) => (
        <PigeonArm key={side} side={side} rig={rig} sleeve={trackSleeve()} hand={featherHand()} handFur />
      ))}
      <group ref={rig.head} position={[0, PIGEON_NECK_Y, -0.01]}>
        <PigeonHead />
        <HeadGear hat={hat} face={face} fit={PIDGE_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={PIDGE_FIT} accent={accent} />
    </>
  );
}

export const DRCOO_FIT: Fit = {
  ...PIDGE_FIT,
  waist: [-0.3, 0, 0.37],
};

const BADGE = onBody(COAT, Math.PI - 0.72, -0.05, 0.014);

/** A pigeon doctor: lab coat, stethoscope, name badge, and a tie in the player colour. */
export function DrCoo({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.13, -0.33, 0]}>
          <Sculpt g={trouserLeg()} vc c="#41444d" f={false} />
          <BirdFoot y={-0.36} len={0.186} />
        </group>
      ))}
      <Sculpt g={trouserSeat()} c="#41444d" f={false} />
      <Sculpt g={shirtBody()} c="#cfe0f0" f={false} />
      <Sculpt g={shirtCollar()} c="#e6eff8" f={false} />
      <Sculpt g={tieStrip()} c={accent} f={false} />
      <Sculpt g={coatBody()} c="#f7f8fa" map={cottonTex()} side={THREE.DoubleSide} f={false} />
      <Sculpt g={coatTrim()} vc map={cottonTex()} side={THREE.DoubleSide} f={false} />
      <Sculpt g={coatPockets()} vc map={cottonTex()} f={false} />
      <Sculpt g={coatButtons()} vc f={false} />
      <Sculpt g={pens()} vc f={false} />
      <Sculpt g={stethoscope()} vc f={false} />
      <group position={BADGE.p as [number, number, number]} rotation={[0.1, BADGE.ry, 0]}>
        <Sculpt g={badgeCard()} map={badgeTex()} f={false} />
        <Box w={0.03} h={0.02} d={0.008} c="#c8ccd3" p={[0, 0.036, 0]} f={false} />
      </group>
      {[-1, 1].map((side) => (
        <PigeonArm key={side} side={side} rig={rig} sleeve={coatSleeve()} sleeveMap={cottonTex()} hand={gloveHand()} handC="#86b6e6" />
      ))}
      <group ref={rig.head} position={[0, PIGEON_NECK_Y, -0.01]}>
        <PigeonHead />
        <HeadGear hat={hat} face={face} fit={DRCOO_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={DRCOO_FIT} accent={accent} />
    </>
  );
}

// ------------------------------------------------------------------ Purrcival

const STEEL = '#cdd3dc';

export const PURRCIVAL_FIT: Fit = {
  hatY: 0.27,
  eye: [0.02, -0.29, 0.125, 0.085],
  nose: [-0.05, -0.31],
  mouth: [-0.1, -0.3],
  neck: [0.08, 0, 0.19],
  waist: [-0.44, 0, 0.32],
  own: ['cape'],
};

/** A gauntlet closed round the sword's grip, which runs up and down through it (left hand). */
function SwordFist() {
  const { g, grip } = gauntlet();
  return (
    <group position={SWORD_FIST as [number, number, number]} rotation={[Math.PI / 2, 0, 0]}>
      <group scale={[-1, 1, 1]}>
        <Sculpt g={g} c={STEEL} vc map={steelTex()} f={false} p={[-grip[0], -grip[1], -grip[2]]} />
      </group>
    </group>
  );
}

/**
 * A fluffy kitten in full plate armour holding Excalipurr upright in front (left paw), a cape in
 * the player colour parting round its tail, and a pink bow on one ear.
 */
export function Purrcival({ rig, accent, hat, face, outfit }: ModelProps) {
  const fist = gauntlet();
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.12, -0.52, 0]}>
          <Sculpt g={plateLeg()} c={STEEL} vc map={steelTex()} f={false} />
        </group>
      ))}
      <Sculpt g={mailSkirt()} c="#b9bfca" map={mailTex()} f={false} />
      <Sculpt g={faulds()} c={STEEL} map={steelTex()} f={false} />
      <Sculpt g={cuirass()} c={STEEL} map={steelTex()} f={false} />
      <Sculpt g={cuirassTrim()} c="#d9b45a" f={false} />
      <Sculpt g={swordBelt()} vc f={false} />
      <Sculpt g={neckRuff()} c={FLUFF} f />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.3, 0.0, 0]} scale={[side, 1, 1]}>
          <Sculpt g={pauldron()} c={STEEL} vc map={steelTex()} f={false} />
        </group>
      ))}
      {[-1, 1].map((side) => (
        <Sculpt key={side} g={capeHalf(side)} c={accent} side={THREE.DoubleSide} f={false} />
      ))}
      <Sculpt g={capeTrim()} vc f={false} />
      <group ref={rig.tail} position={[0, -0.52, 0.2]}>
        <Sculpt g={kittenTail()} c={FLUFF} f />
      </group>
      {/* Right arm: free to hold and throw. */}
      <group ref={rig.armR} position={[0.31, -0.04, 0]}>
        <Sculpt g={plateArm(0.3)} c={STEEL} vc map={steelTex()} f={false} />
        <Sculpt g={fist.g} c={STEEL} vc map={steelTex()} f={false} p={[0, -0.335, -0.012]} />
        <group ref={rig.handR} position={[fist.grip[0], -0.335 + fist.grip[1], -0.012 + fist.grip[2]]} />
      </group>
      {/* Left arm, posed: the sword upright in front, blade rising past the ears. */}
      <group ref={rig.armL} position={[-0.31, -0.04, 0]}>
        <Sculpt g={swordArm()} c={STEEL} vc map={steelTex()} f={false} />
        <SwordFist />
        <group ref={rig.held} position={SWORD_FIST as [number, number, number]} rotation={[0, 0, 0.06]}>
          <Sculpt g={sword()} vc f={false} />
          <Glint r={0.006} p={[0.012, 0.62, -0.008]} />
        </group>
      </group>
      <group ref={rig.head} position={[0, 0.3, 0]}>
        <Sculpt g={kittenHead()} vc f />
        <Sculpt g={kittenFace()} vc f={false} />
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.16, 0.16, 0.01]} rotation={[0.1, 0, -side * 0.38]} scale={[side, 1, 1]}>
            <Sculpt g={kittenEar()} vc side={THREE.DoubleSide} f />
          </group>
        ))}
        {[-1, 1].map((side) => (
          <OddEye key={side} p={[side * 0.125, 0.02, -0.2]} rot={[0, -side * 0.12, 0]} r={0.085} iris="#4f86c0" irisR={0.4} pupil={0.5} lid={0.22} lidC={FLUFF} lash="#4a3a30" />
        ))}
        <group position={[0.235, 0.3, -0.02]} rotation={[0, 0, -0.45]}>
          <Sculpt g={pinkBow()} vc f={false} />
        </group>
        <HeadGear hat={hat} face={face} fit={PURRCIVAL_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={PURRCIVAL_FIT} accent={accent} />
    </>
  );
}

// ------------------------------------------------------------------ Lumpy

export const LUMPY_FIT: Fit = {
  hatY: 0.225,
  hatS: 0.75,
  eye: [0.14, -0.14, 0.06, 0.028],
  nose: [-0.065, -0.27],
  mouth: [-0.0, -0.17],
  neck: [0.29, -0.02, 0.22],
  waist: [-0.45, -0.04, 0.5],
};

const RIGHT_FIST = (() => {
  // The right fist follows the forearm's tilt; the grip point turns with it (handR has no rotation).
  const { grip } = lumpFist();
  const c = Math.cos(RIGHT_TILT);
  const s = Math.sin(RIGHT_TILT);
  const [gx, gy] = grip;
  return [RIGHT_WRIST[0] + gx * c - gy * s, RIGHT_WRIST[1] + gx * s + gy * c, RIGHT_WRIST[2] + grip[2]] as const;
})();

/**
 * A soft, patient grey lump with a tiny head and a drooping snout, one hand resting on its belly,
 * waiting. Knitted scarf in the player colour.
 */
export function Lumpy({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.17, -0.78, -0.05]}>
          <Sculpt g={lumpFoot()} c={LUMP} />
        </group>
      ))}
      <Sculpt g={lumpBody()} vc />
      <Sculpt g={leftArm()} c={LUMP} />
      <Sculpt g={restingHand()} c={LUMP} p={LEFT_HAND} r={[0.3, 0, 0.15]} />
      <group ref={rig.armR} position={[0.33, 0.12, -0.02]}>
        <Sculpt g={rightArm()} c={LUMP} />
        <Sculpt g={lumpFist().g} c={LUMP} p={RIGHT_WRIST} r={[0, 0, RIGHT_TILT]} />
        <group ref={rig.handR} position={RIGHT_FIST as unknown as [number, number, number]} />
      </group>
      <Sculpt g={scarfLoop()} c={accent} map={knitTex()} f={false} />
      <Sculpt g={scarfTails()} c={accent} map={knitTex()} f={false} />
      <group ref={rig.head} position={[0, 0.36, -0.02]}>
        <Sculpt g={lumpHead()} vc />
        <Sculpt g={lumpBrows()} vc f={false} />
        {[-1, 1].map((side) => (
          <OddEye key={side} p={[side * 0.058, 0.142, -0.1]} rot={[0, -side * 0.2, 0]} r={0.028} iris="#2b2420" irisR={0.46} pupil={0.62} lid={0.55} lidLow={0.18} lidC="#8a8b93" lash="#45454d" />
        ))}
        <HeadGear hat={hat} face={face} fit={LUMPY_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={LUMPY_FIT} accent={accent} />
    </FurZone.Provider>
  );
}
