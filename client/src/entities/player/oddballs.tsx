import { Band, BodyGear, HeadGear, type Fit } from './gear';
import { Arm, Ball, Box, Cone, Curve, Cyl, Eye, FurZone, Glint, Leg, Limb, M, Ring, Scarf, Whiskers, type ModelProps, type V3 } from './parts';

// The second batch of characters (docs/features/characters/design.md): two pigeons with jobs,
// two horses, a kitten knight, a patient grey lump and a tiger who sits like your uncle.
// Same frame as models.tsx: capsule centre at the origin, feet at y = -0.9, facing -Z.
// Feathers and fur are marked with `f` part by part, because most of these wear clothes.

// ------------------------------------------------------------------ pigeons

const PIGEON = '#7a8394';
const PIGEON_NECK = '#5d6573';
const PIGEON_FEET = '#d9606a';

/**
 * A real street pigeon's head: small and round on a thick, tapering feathered neck with a green
 * and purple sheen; the forehead slopes into a thin dark beak with a lumpy white cere; orange
 * eyes with a pale eye-ring, set on the sides.
 */
function PigeonHead() {
  return (
    <>
      <Cyl rt={0.1} rb={0.17} h={0.24} c={PIGEON_NECK} p={[0, -0.1, 0.01]} f seg={20} />
      {/* The sheen: green higher up, purple lower down, mostly on the front and sides. */}
      <Ball r={0.112} c="#6f8a84" e="#2f6a58" ei={0.08} p={[0, -0.06, -0.03]} s={[1.05, 0.9, 0.85]} f />
      <Ball r={0.135} c="#7b7390" e="#4a3a68" ei={0.06} p={[0, -0.16, -0.015]} s={[1.12, 0.7, 0.95]} f />
      <Ball r={0.135} c={PIGEON} p={[0, 0.07, -0.01]} s={[0.85, 0.92, 1.12]} f />
      <Ball r={0.085} c={PIGEON} p={[0, 0.06, -0.1]} s={[0.8, 0.75, 1]} f />
      <Cone r={0.02} h={0.1} c="#3a3438" p={[0, 0.03, -0.215]} rot={[-Math.PI / 2 - 0.25, 0, 0]} f={false} />
      {[-1, 1].map((side) => (
        <Ball key={side} r={0.02} c="#ece8e0" p={[side * 0.012, 0.055, -0.165]} s={[1, 0.8, 1.4]} f={false} />
      ))}
      <Eye p={[-0.082, 0.085, -0.07]} r={0.03} iris="#f07a1a" ir={0.85} rim="#a89090" />
      <Eye p={[0.082, 0.085, -0.07]} r={0.03} iris="#f07a1a" ir={0.85} rim="#a89090" />
    </>
  );
}

/** Pink bird legs with three toes forward, one back, and dark claws. */
function BirdLegs({ rig }: { rig: ModelProps['rig'] }) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.13, -0.5, 0]}>
          <Cyl rt={0.035} rb={0.03} h={0.36} c={PIGEON_FEET} p={[0, -0.18, 0]} f={false} />
          {[-0.5, 0, 0.5, Math.PI].map((a) => (
            <group key={a} position={[0, -0.38, 0]} rotation={[0, -a, 0]}>
              <Cyl rt={0.02} rb={0.016} h={0.13} c={PIGEON_FEET} p={[0, 0, -0.065]} r={[Math.PI / 2, 0, 0]} f={false} />
              <Cone r={0.012} h={0.03} c="#2b2224" p={[0, 0, -0.14]} rot={[-Math.PI / 2, 0, 0]} seg={5} f={false} />
            </group>
          ))}
        </group>
      ))}
    </>
  );
}

export const PIDGE_FIT: Fit = {
  hatY: 0.19,
  hatS: 0.8,
  eye: [0.085, -0.115, 0.082, 0.03],
  nose: [0.03, -0.27],
  mouth: [-0.01, -0.19],
  neck: [0.24, 0, 0.17],
  waist: [-0.34, 0, 0.33],
};

const NAVY = '#1c2740';

/** A street pigeon in a zip-up tracksuit top and jeans. The chevron's top stripe is the player colour. */
export function Pidge({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      <BirdLegs rig={rig} />
      {/* Baggy jeans. */}
      <Cyl rt={0.31} rb={0.27} h={0.3} c="#8fb0d6" p={[0, -0.46, 0]} seg={24} />
      <Box w={0.012} h={0.28} d={0.01} c="#6d8db5" p={[0, -0.46, -0.3]} />
      {/* The tracksuit top: a navy jacket with rounded shoulders, ribbed hem, high collar and zip. */}
      <Cyl rt={0.3} rb={0.33} h={0.5} c={NAVY} p={[0, -0.1, 0]} seg={28} />
      <Ball r={0.3} c={NAVY} p={[0, 0.15, 0]} s={[1, 0.45, 1]} />
      <Ball r={0.13} c={NAVY} p={[-0.27, 0.1, 0]} />
      <Ball r={0.13} c={NAVY} p={[0.27, 0.1, 0]} />
      <Ring r={0.33} t={0.035} c="#141c30" p={[0, -0.34, 0]} rot={[Math.PI / 2, 0, 0]} />
      <Cyl rt={0.14} rb={0.17} h={0.14} c={NAVY} p={[0, 0.22, 0]} seg={20} />
      <Box w={0.012} h={0.56} d={0.012} c="#c9ccd1" p={[0, -0.07, -0.31]} />
      {/* The chevron across the chest: curved bands that wrap the body, meeting low in the middle. */}
      {[-1, 1].map((side) =>
        [
          [0.1, accent],
          [0.025, '#f4f6f8'],
        ].map(([y, c]) => (
          <group key={`${side}${y}`} position={[0, y as number, 0]} rotation={[0, 0, side * 0.38]}>
            <mesh>
              <cylinderGeometry args={[0.318, 0.318, 0.07, 14, 1, true, side > 0 ? Math.PI / 2 : Math.PI, Math.PI / 2]} />
              <M c={c as string} />
            </mesh>
          </group>
        )),
      )}
      {/* Sleeves with a white stripe; grey feathered "hands". */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.36, 0.08, 0]}>
          <Cyl rt={0.075} rb={0.07} h={0.36} c={NAVY} p={[0, -0.18, 0]} />
          <Box w={0.02} h={0.34} d={0.03} c="#f4f6f8" p={[side * 0.07, -0.18, 0]} />
          <Ball r={0.07} c={PIGEON} p={[0, -0.39, 0]} s={[0.8, 1.2, 1]} f />
        </group>
      ))}
      <group ref={rig.head} position={[0, 0.42, 0]}>
        <PigeonHead />
        <HeadGear hat={hat} face={face} fit={PIDGE_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={PIDGE_FIT} accent={accent} />
    </>
  );
}

export const DRCOO_FIT: Fit = {
  ...PIDGE_FIT,
  waist: [-0.42, 0, 0.38],
};

/** A pigeon doctor: lab coat, stethoscope, name badge, and a tie in the player colour. */
export function DrCoo({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      <BirdLegs rig={rig} />
      <Cyl rt={0.29} rb={0.26} h={0.22} c="#3a3d45" p={[0, -0.48, 0]} seg={20} />
      {/* Light blue shirt, the tie, and the open white coat over them. */}
      <Ball r={0.34} c="#cfe0f0" p={[0, -0.08, 0]} s={[1, 1.08, 0.9]} />
      <Ball r={0.035} c={accent} p={[0, 0.16, -0.27]} s={[1, 0.9, 0.7]} />
      <Box w={0.07} h={0.36} d={0.03} c={accent} p={[0, -0.03, -0.3]} r={[0.18, 0, 0]} />
      <Cone r={0.035} h={0.06} c={accent} p={[0, -0.24, -0.33]} rot={[0.18, 0, Math.PI]} s={[1, 1, 0.4]} seg={4} />
      <Band rt={0.33} rb={0.39} h={0.8} c="#f4f6f8" p={[0, -0.24, 0]} arc={Math.PI * 1.62} />
      {[-1, 1].map((side) => (
        <Box key={side} w={0.08} h={0.3} d={0.025} c="#e6eaee" p={[side * 0.13, 0.08, -0.29]} r={[0.25, side * -0.3, side * 0.35]} />
      ))}
      <Ring r={0.17} t={0.035} c="#f4f6f8" p={[0, 0.2, 0]} rot={[Math.PI / 2, 0, 0]} />
      {/* Pocket and pen, name badge. */}
      <Box w={0.12} h={0.1} d={0.02} c="#e6eaee" p={[-0.2, -0.38, -0.33]} r={[0, 0.5, 0]} />
      <Cyl rt={0.01} rb={0.01} h={0.1} c="#2a5bd1" p={[-0.17, -0.31, -0.35]} />
      <group position={[0.17, -0.02, -0.31]} rotation={[0.1, -0.45, 0]}>
        <Box w={0.1} h={0.05} d={0.01} c="#ffffff" />
        <Box w={0.1} h={0.012} d={0.012} c="#2a5bd1" p={[0, 0.02, -0.002]} />
      </group>
      {/* Stethoscope round the neck, hanging down the front. */}
      <Ring r={0.19} t={0.013} c="#1d1f24" p={[0, 0.2, 0]} rot={[Math.PI / 2 + 0.25, 0, 0]} />
      <Ring r={0.12} t={0.013} c="#1d1f24" p={[0.0, 0.04, -0.29]} rot={[0.25, 0, Math.PI]} arc={Math.PI} />
      <group position={[0.12, -0.12, -0.33]}>
        <Cyl rt={0.04} rb={0.04} h={0.02} c="#c9ccd1" r={[Math.PI / 2, 0, 0]} />
        <Glint r={0.01} p={[0.012, 0.012, -0.012]} />
      </group>
      {/* White sleeves, dark gloves. */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.36, 0.08, 0]}>
          <Cyl rt={0.08} rb={0.085} h={0.36} c="#f4f6f8" p={[0, -0.18, 0]} />
          <Ball r={0.07} c="#2b2d33" p={[0, -0.39, 0]} s={[0.85, 1.15, 1]} />
        </group>
      ))}
      <group ref={rig.head} position={[0, 0.42, 0]}>
        <PigeonHead />
        <HeadGear hat={hat} face={face} fit={DRCOO_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={DRCOO_FIT} accent={accent} />
    </>
  );
}

// ------------------------------------------------------------------ horses

/**
 * A long horse face seen from the front. `human` swaps the horse's side eyes and mouth for a
 * disturbingly human set: worried eyebrows, tired eyes with bags, big lips and teeth.
 */
function HorseHead({ coat, nose, mane, human = false }: { coat: string; nose: string; mane: string; human?: boolean }) {
  return (
    <>
      <Ball r={0.16} c={coat} p={[0, 0.08, 0.02]} s={[0.9, 0.9, 1]} f />
      <Ball r={0.15} c={coat} p={[0, -0.09, -0.07]} s={[0.8, 1.5, 0.75]} f />
      <Ball r={0.12} c={nose} p={[0, -0.27, -0.11]} s={[1, 0.85, 0.9]} f />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Ball r={0.032} c="#120c0a" p={[side * 0.05, -0.26, -0.215]} s={[0.8, 1.1, 0.4]} rot={[0, 0, side * 0.3]} f={false} />
          {/* Ears. */}
          <group position={[side * 0.08, 0.23, 0.03]} rotation={[0, 0, -side * 0.2]}>
            <Cone r={0.05} h={0.15} c={coat} s={[1, 1, 0.6]} f />
            <Cone r={0.03} h={0.1} c="#2a1d18" p={[0, -0.01, -0.02]} s={[1, 1, 0.4]} f={false} />
          </group>
        </group>
      ))}
      {/* Forelock. */}
      {[0, 1, 2].map((k) => (
        <Ball key={k} r={0.05} c={mane} p={[(k - 1) * 0.035, 0.2 - k * 0.04, -0.1 - k * 0.025]} s={[0.7, 1.2, 0.5]} f />
      ))}
      {human ? (
        <>
          <Eye p={[-0.06, 0.04, -0.15]} r={0.04} iris="#5a3a22" ir={0.7} lid={0.28} lidC={coat} />
          <Eye p={[0.06, 0.04, -0.15]} r={0.04} iris="#5a3a22" ir={0.7} lid={0.28} lidC={coat} />
          {/* Worried eyebrows, inner ends raised, and tired bags under the eyes. */}
          {[-1, 1].map((side) => (
            <group key={side}>
              <Box w={0.075} h={0.016} d={0.02} c="#140e0c" p={[side * 0.065, 0.095, -0.175]} r={[0.3, 0, side * -0.35]} />
              <Curve r={0.03} p={[side * 0.062, 0.005, -0.18]} c="#1a1210" t={0.006} />
            </group>
          ))}
          <Box w={0.006} h={0.12} d={0.01} c="#1a1210" p={[0, -0.08, -0.19]} />
          {/* Lips: a big grimace showing teeth. */}
          <group position={[0, -0.35, -0.2]}>
            <Ball r={0.065} c="#1a1210" s={[1.3, 0.6, 0.6]} />
            <Box w={0.11} h={0.035} d={0.02} c="#f2ead8" p={[0, 0.0, -0.035]} />
            <Ball r={0.06} c="#6a5650" p={[0, 0.035, -0.02]} s={[1.4, 0.4, 0.6]} />
            <Ball r={0.06} c="#7a625c" p={[0, -0.045, -0.02]} s={[1.3, 0.45, 0.6]} />
          </group>
        </>
      ) : (
        <>
          <Eye p={[-0.12, 0.06, -0.05]} r={0.042} iris="#2a1a12" ir={0.85} />
          <Eye p={[0.12, 0.06, -0.05]} r={0.042} iris="#2a1a12" ir={0.85} />
          <Curve r={0.05} p={[0, -0.33, -0.18]} c="#1a1210" />
        </>
      )}
    </>
  );
}

/** A thick neck up to the head, with a mane down the back. */
function HorseNeck({ coat, mane }: { coat: string; mane: string }) {
  return (
    <>
      <Cyl rt={0.13} rb={0.2} h={0.32} c={coat} p={[0, 0.3, -0.03]} r={[-0.25, 0, 0]} f />
      {[0, 1, 2, 3, 4].map((k) => (
        <Ball key={k} r={0.06} c={mane} p={[0, 0.22 + k * 0.08, 0.13 - k * 0.012]} s={[0.6, 1, 0.8]} f />
      ))}
    </>
  );
}

/** Short legs with dark hooves. */
function Hooves({ rig, coat }: { rig: ModelProps['rig']; coat: string }) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.17, -0.52, 0]}>
          <Cyl rt={0.1} rb={0.09} h={0.3} c={coat} p={[0, -0.15, 0]} f />
          <Cyl rt={0.1} rb={0.12} h={0.08} c="#2a1d14" p={[0, -0.34, -0.01]} />
        </group>
      ))}
    </>
  );
}

const HORSE_HEAD: Pick<Fit, 'hatY' | 'hatS' | 'nose' | 'mouth'> = { hatY: 0.25, hatS: 0.8, nose: [-0.27, -0.24], mouth: [-0.33, -0.2] };

export const HOSS_FIT: Fit = { ...HORSE_HEAD, eye: [0.06, -0.14, 0.12, 0.042], neck: [0.2, -0.03, 0.19], waist: [-0.38, 0, 0.41] };

const HOSS = '#9b5a2e';

/** A horse in a nappy taking a mirror selfie. The nappy's tabs are the player colour. */
export function Hoss({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      <Hooves rig={rig} coat={HOSS} />
      <Ball r={0.42} c={HOSS} p={[0, -0.15, 0]} s={[1, 1.15, 0.95]} f />
      <group position={[0, -0.4, 0]}>
        <Cyl rt={0.415} rb={0.33} h={0.3} c="#f5f2ea" p={[0, -0.08, 0]} seg={28} />
        <Ring r={0.415} t={0.03} c="#e8e2d4" p={[0, 0.07, 0]} rot={[Math.PI / 2, 0, 0]} />
        {[
          [-0.18, -0.05],
          [0.08, -0.12],
          [0.22, 0.0],
          [-0.05, 0.01],
        ].map(([x, y]) => (
          <Ball key={`${x}${y}`} r={0.022} c="#9cc4e4" p={[x!, y!, -Math.sqrt(0.39 * 0.39 - x! * x!)]} s={[1, 1, 0.3]} />
        ))}
        {[-1, 1].map((side) => (
          <Box key={side} w={0.08} h={0.06} d={0.03} c={accent} p={[side * 0.3, 0.02, -0.26]} r={[0, side * -0.8, 0]} />
        ))}
      </group>
      <HorseNeck coat={HOSS} mane="#3b2416" />
      {/* Left hand: the phone, held up in front for the mirror selfie. */}
      <Limb pts={[[-0.38, 0.12, 0], [-0.36, -0.12, -0.25], [-0.17, 0.08, -0.4]]} w={0.075} c={HOSS} f />
      <Ball r={0.085} c={HOSS} p={[-0.17, 0.08, -0.4]} f />
      <group position={[-0.12, 0.2, -0.45]} rotation={[0.1, 0.25, 0]}>
        <Box w={0.1} h={0.19} d={0.016} c="#15161c" />
        <Box w={0.09} h={0.17} d={0.004} c="#7fd0ff" e="#4ab0ff" ei={0.8} p={[0, 0, 0.01]} />
        <Ball r={0.012} c="#3a3d45" p={[-0.028, 0.072, -0.01]} />
        <Ball r={0.012} c="#3a3d45" p={[-0.028, 0.045, -0.01]} />
      </group>
      <group ref={rig.armR} position={[0.4, 0.1, 0]}>
        <Cyl rt={0.075} rb={0.07} h={0.34} c={HOSS} p={[0, -0.17, 0]} f />
        <Ball r={0.085} c={HOSS} p={[0, -0.36, 0]} f />
      </group>
      <group ref={rig.tail} position={[0, -0.25, 0.38]}>
        <Ball r={0.07} c="#3b2416" p={[0, -0.15, 0.06]} s={[0.8, 2.2, 0.8]} rot={[0.3, 0, 0]} f />
      </group>
      <group ref={rig.head} position={[0, 0.56, -0.06]}>
        <HorseHead coat={HOSS} nose="#5a3420" mane="#3b2416" />
        <HeadGear hat={hat} face={face} fit={HOSS_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={HOSS_FIT} accent={accent} />
    </>
  );
}

export const GERALD_FIT: Fit = { ...HORSE_HEAD, eye: [0.04, -0.19, 0.06, 0.034], neck: [0.2, -0.03, 0.19], waist: [-0.38, 0, 0.39] };

const GERALD = '#4a3d36';

/** A black horse with a disturbingly human face, in a polo shirt (player colour). */
export function Gerald({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      <Hooves rig={rig} coat={GERALD} />
      <Ball r={0.4} c={GERALD} p={[0, -0.2, 0]} s={[1, 1.12, 0.95]} f />
      {/* The polo shirt over the belly: body, hem, collar, buttons. */}
      <Ball r={0.405} c={accent} p={[0, -0.18, 0]} s={[1.01, 1.1, 0.97]} />
      {[-1, 1].map((side) => (
        <Box key={side} w={0.1} h={0.05} d={0.1} c={accent} p={[side * 0.07, 0.15, -0.26]} r={[0.5, side * -0.4, side * 0.3]} />
      ))}
      {[0.06, -0.01].map((y) => (
        <Ball key={y} r={0.014} c="#ffffff" p={[0, y, -0.36]} />
      ))}
      <HorseNeck coat={GERALD} mane="#16100e" />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.39, 0.08, 0]}>
          <Cyl rt={0.09} rb={0.08} h={0.12} c={accent} p={[0, -0.04, 0]} />
          <Cyl rt={0.07} rb={0.065} h={0.32} c={GERALD} p={[0, -0.2, 0]} f />
          <Ball r={0.08} c={GERALD} p={[0, -0.38, 0]} f />
        </group>
      ))}
      <group ref={rig.tail} position={[0, -0.3, 0.38]}>
        <Ball r={0.07} c="#16100e" p={[0, -0.15, 0.06]} s={[0.8, 2.2, 0.8]} rot={[0.3, 0, 0]} f />
      </group>
      <group ref={rig.head} position={[0, 0.56, -0.06]}>
        <HorseHead coat={GERALD} nose="#3a302c" mane="#16100e" human />
        <HeadGear hat={hat} face={face} fit={GERALD_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={GERALD_FIT} accent={accent} />
    </>
  );
}

// ------------------------------------------------------------------ Purrcival

const FLUFF = '#c8bcad';
const STEEL = '#c9ced6';

export const PURRCIVAL_FIT: Fit = {
  hatY: 0.3,
  eye: [0.03, -0.32, 0.13, 0.085],
  nose: [-0.045, -0.33],
  mouth: [-0.09, -0.32],
  neck: [-0.02, 0, 0.19],
  waist: [-0.44, 0, 0.32],
  own: ['cape'],
};

/** A fluffy kitten in full plate armour with a sword, a cape (player colour) and a pink bow. */
export function Purrcival({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      {/* Greaves and sabatons. */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.13, -0.54, 0]}>
          <Cyl rt={0.085} rb={0.09} h={0.28} c={STEEL} p={[0, -0.14, 0]} />
          <Ball r={0.09} c={STEEL} p={[0, -0.06, -0.03]} s={[1, 0.8, 1]} />
          <Box w={0.17} h={0.08} d={0.24} c="#b5bbc4" p={[0, -0.32, -0.04]} />
        </group>
      ))}
      {/* Chainmail skirt (the fur mottle reads as rings), belt and a strap across the chest. */}
      <Cyl rt={0.3} rb={0.34} h={0.16} c="#8a8f96" p={[0, -0.5, 0]} seg={24} f />
      <Ball r={0.3} c={STEEL} p={[0, -0.24, 0]} s={[1, 1.1, 0.95]} />
      <Box w={0.03} h={0.36} d={0.02} c="#e0e4ea" p={[0, -0.2, -0.29]} r={[0.15, 0, 0]} />
      <Ball r={0.03} c="#d8b45a" p={[0, -0.08, -0.29]} />
      <Ring r={0.31} t={0.03} c="#7a4a2a" p={[0, -0.4, 0]} rot={[Math.PI / 2, 0, 0]} />
      <Box w={0.06} h={0.05} d={0.02} c="#d8b45a" p={[0, -0.4, -0.32]} />
      <Box w={0.05} h={0.6} d={0.02} c="#7a4a2a" p={[0.02, -0.22, -0.28]} r={[0.2, 0, 0.75]} />
      {/* Cape in the player's colour. */}
      <Band rt={0.22} rb={0.38} h={0.72} c={accent} p={[0, -0.36, 0.04]} arc={Math.PI * 0.95} />
      {/* Pauldrons with ridges. */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.29, -0.02, 0]}>
          <Ball r={0.12} c={STEEL} s={[1, 0.85, 1]} />
          <Ring r={0.1} t={0.012} c="#a3aab4" p={[0, 0.04, 0]} rot={[Math.PI / 2, 0, 0]} />
        </group>
      ))}
      {/* Left arm holds the sword upright in front, the blade rising past the ears. */}
      <Limb pts={[[-0.3, -0.06, 0], [-0.3, -0.26, -0.15], [-0.12, -0.2, -0.34]]} w={0.065} c={STEEL} />
      <Ball r={0.08} c={STEEL} p={[-0.12, -0.2, -0.34]} />
      <group ref={rig.held} position={[-0.12, -0.2, -0.38]} rotation={[0, 0, 0.05]}>
        <Cyl rt={0.02} rb={0.02} h={0.14} c="#5a3a22" />
        <Ball r={0.026} c="#d8b45a" p={[0, -0.08, 0]} />
        <Box w={0.22} h={0.03} d={0.035} c="#d8b45a" p={[0, 0.08, 0]} />
        <Ball r={0.02} c="#d8b45a" p={[-0.11, 0.08, 0]} />
        <Ball r={0.02} c="#d8b45a" p={[0.11, 0.08, 0]} />
        <Box w={0.065} h={0.82} d={0.014} c="#e4e8ee" p={[0, 0.505, 0]} />
        <Box w={0.012} h={0.7} d={0.016} c="#a8b0bc" p={[0, 0.45, 0]} />
        <Cone r={0.033} h={0.09} c="#e4e8ee" p={[0, 0.96, 0]} s={[1, 1, 0.21]} seg={4} />
        <Glint r={0.008} p={[0.018, 0.7, -0.01]} />
      </group>
      <Arm x={0.3} y={-0.06} armRef={rig.armR} c={STEEL} hand={STEEL} len={0.28} w={0.065} />
      <group ref={rig.tail} position={[0, -0.5, 0.3]}>
        <Ball r={0.07} c={FLUFF} p={[0, 0.12, 0.08]} s={[0.9, 2.2, 0.9]} rot={[-0.5, 0, 0]} f />
      </group>
      <group ref={rig.head} position={[0, 0.3, 0]}>
        <FurZone.Provider value>
          {/* An extra-fluffy head: puffs around the cheeks and crown. */}
          <Ball r={0.31} c={FLUFF} s={[1.1, 0.95, 0.95]} />
          {[-1, 1].map((side) => (
            <group key={side}>
              <Ball r={0.14} c={FLUFF} p={[side * 0.22, -0.1, -0.08]} />
              <Ball r={0.11} c="#ddd3c6" p={[side * 0.27, -0.02, 0.02]} />
              <Ball r={0.1} c={FLUFF} p={[side * 0.13, 0.2, 0.0]} />
            </group>
          ))}
          <Ball r={0.085} c="#efe8de" p={[-0.055, -0.1, -0.26]} />
          <Ball r={0.085} c="#efe8de" p={[0.055, -0.1, -0.26]} />
          <Ball r={0.07} c="#efe8de" p={[0, -0.17, -0.22]} />
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.18, 0.24, 0]} rotation={[0, 0, -side * 0.4]}>
              <Cone r={0.09} h={0.15} c={FLUFF} s={[1, 1, 0.5]} />
              <Cone r={0.055} h={0.1} c="#e8a3a0" p={[0, -0.02, -0.03]} s={[1, 1, 0.3]} f={false} />
            </group>
          ))}
        </FurZone.Provider>
        <Ball r={0.03} c="#f19aa4" p={[0, -0.045, -0.32]} s={[1.3, 0.8, 0.8]} />
        <Curve r={0.026} p={[-0.026, -0.1, -0.335]} c="#6b4a3a" />
        <Curve r={0.026} p={[0.026, -0.1, -0.335]} c="#6b4a3a" />
        <Whiskers y={-0.08} z={-0.3} x={0.1} />
        <Eye p={[-0.13, 0.03, -0.21]} r={0.088} iris="#4f7fae" ir={0.78} rim="#3a2e28" />
        <Eye p={[0.13, 0.03, -0.21]} r={0.088} iris="#4f7fae" ir={0.78} rim="#3a2e28" />
        {/* The pink bow on one ear. */}
        <group position={[0.2, 0.25, -0.06]} rotation={[0, 0, -0.3]}>
          {[-1, 1].map((side) => (
            <Cone key={side} r={0.04} h={0.07} c="#f7a8c4" p={[side * 0.035, 0, 0]} rot={[0, 0, side * Math.PI / 2]} s={[1, 1, 0.5]} />
          ))}
          <Ball r={0.02} c="#e886aa" />
        </group>
        <HeadGear hat={hat} face={face} fit={PURRCIVAL_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={PURRCIVAL_FIT} accent={accent} />
    </>
  );
}

// ------------------------------------------------------------------ Lumpy

const LUMP = '#8e8f96';
const LUMP_FOLD = '#86878e';

export const LUMPY_FIT: Fit = {
  hatY: 0.17,
  hatS: 0.8,
  eye: [0.07, -0.16, 0.075, 0.028],
  nose: [-0.04, -0.33],
  mouth: [-0.1, -0.24],
  neck: [0.3, 0, 0.19],
  waist: [-0.4, 0, 0.5],
};

/** Folds of a soft body: rings around it at a few heights. */
const FOLDS: { y: number; r: number }[] = [
  { y: -0.62, r: 0.38 },
  { y: -0.14, r: 0.44 },
  { y: 0.16, r: 0.33 },
];

/** A soft, patient grey lump with a tiny head and a drooping snout, waiting. Scarf in player colour. */
export function Lumpy({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      <Leg x={-0.16} legRef={rig.legL} c={LUMP} foot={LUMP} len={0.14} w={0.1} paw />
      <Leg x={0.16} legRef={rig.legR} c={LUMP} foot={LUMP} len={0.14} w={0.1} paw />
      <Ball r={0.52} c={LUMP} p={[0, -0.38, 0]} s={[1, 0.92, 0.92]} />
      <Ball r={0.39} c={LUMP} p={[0, -0.02, 0]} s={[1, 1.05, 0.92]} />
      {FOLDS.map((f) => (
        <Ring key={f.y} r={f.r} t={0.02} c={LUMP_FOLD} p={[0, f.y, 0]} rot={[Math.PI / 2, 0, 0]} s={[1, 0.92, 1]} />
      ))}
      <Scarf y={0.3} r={0.19} accent={accent} />
      {/* Arms curled round to the front, hands clasped on the belly, waiting. */}
      {[-1, 1].map((side) => (
        <Limb key={side} pts={[[side * 0.33, 0.14, 0], [side * 0.44, -0.14, -0.2], [side * 0.08, -0.2, -0.47]]} w={0.06} c={LUMP} />
      ))}
      <Ball r={0.075} c={LUMP} p={[0, -0.2, -0.49]} s={[1.5, 0.9, 0.8]} />
      {[-0.045, -0.015, 0.015, 0.045].map((x) => (
        <Ball key={x} r={0.02} c={LUMP_FOLD} p={[x, -0.17, -0.54]} s={[0.9, 1.3, 0.9]} />
      ))}
      <group ref={rig.head} position={[0, 0.43, 0]}>
        <Ball r={0.16} c={LUMP} s={[0.9, 1.05, 1]} />
        <Ball r={0.1} c={LUMP} p={[0, -0.04, -0.17]} s={[0.7, 0.75, 1.5]} rot={[0.55, 0, 0]} />
        <Ring r={0.17} t={0.025} c={LUMP_FOLD} p={[0, -0.13, 0]} rot={[Math.PI / 2, 0, 0]} />
        {/* Two tiny dark eyes and two nostril dots: that's all the face it needs. */}
        {[-1, 1].map((side) => (
          <group key={side}>
            <Ball r={0.024} c="#141416" p={[side * 0.075, 0.07, -0.13]} f={false} />
            <Glint r={0.006} p={[side * 0.075 + 0.008, 0.078, -0.152]} />
            <Ball r={0.012} c="#3a3a40" p={[side * 0.02, -0.12, -0.3]} f={false} />
          </group>
        ))}
        <HeadGear hat={hat} face={face} fit={LUMPY_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={LUMPY_FIT} accent={accent} />
    </FurZone.Provider>
  );
}

// ------------------------------------------------------------------ Stripes

const TIGER = '#e0892c';
const TIGER_WHITE = '#f6efe2';
const TIGER_BLACK = '#1f1a17';

export const STRIPES_FIT: Fit = {
  hatY: 0.27,
  eye: [0.05, -0.27, 0.11, 0.06],
  nose: [-0.04, -0.33],
  mouth: [-0.1, -0.31],
  neck: [0.16, 0, 0.27],
  waist: [-0.44, 0, 0.42],
};

/** Body stripes: arcs on the sides and back at a few heights. */
const TIGER_STRIPES: { y: number; r: number; start: number; arc: number }[] = [];
for (const [y, r] of [
  [-0.34, 0.43],
  [-0.18, 0.44],
  [-0.02, 0.41],
] as const) {
  TIGER_STRIPES.push(
    { y, r, start: -0.55, arc: 0.6 },
    { y: y + 0.07, r: r - 0.01, start: Math.PI - 0.05, arc: 0.6 },
    { y: y + 0.04, r, start: Math.PI / 2 - 0.3, arc: 0.6 },
    // Front sides, either side of the white chest.
    { y: y - 0.03, r, start: -Math.PI / 2 + 0.55, arc: 0.4 },
    { y: y - 0.03, r, start: -Math.PI / 2 - 0.95, arc: 0.4 },
  );
}
for (const [y, r] of [
  [-0.5, 0.37],
  [-0.62, 0.32],
] as const) {
  TIGER_STRIPES.push({ y, r, start: -0.6, arc: 0.7 }, { y, r, start: Math.PI - 0.1, arc: 0.7 }, { y: y + 0.03, r, start: Math.PI / 2 - 0.35, arc: 0.7 });
}
/** A long tail curling up at the end, ringed in black. */
const TIGER_TAIL: { r: number; p: V3; dark: boolean }[] = [];
for (let i = 0; i <= 12; i++) {
  const t = i / 12;
  TIGER_TAIL.push({ r: 0.06 - t * 0.012, p: [0, -0.1 + Math.max(0, t - 0.6) * 0.8, 0.05 + t * 0.45], dark: i % 3 === 2 || i === 12 });
}

/** A big striped tiger, built like your uncle at a barbecue, in a sweatband and wristbands (player colour). */
export function Stripes({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Leg x={side * 0.17} legRef={side < 0 ? rig.legL : rig.legR} c={TIGER} foot={TIGER_WHITE} len={0.28} w={0.1} paw />
        </group>
      ))}
      <Ball r={0.42} c={TIGER} p={[0, -0.2, 0]} s={[1.05, 1.1, 0.95]} />
      <Ball r={0.24} c={TIGER_WHITE} p={[0, -0.1, -0.2]} s={[0.8, 1.15, 0.7]} />
      {TIGER_STRIPES.map((s, i) => (
        <Ring key={i} r={s.r} t={0.025} c={TIGER_BLACK} p={[0, s.y, 0]} rot={[Math.PI / 2, 0, s.start]} arc={s.arc} s={[1, 0.92, 1]} />
      ))}
      {/* Big shoulders. */}
      <Ball r={0.17} c={TIGER} p={[-0.3, 0.1, 0]} />
      <Ball r={0.17} c={TIGER} p={[0.3, 0.1, 0]} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.4, 0.08, 0]}>
          <Cyl rt={0.095} rb={0.085} h={0.36} c={TIGER} p={[0, -0.18, 0]} />
          {[-0.12, -0.24].map((y) => (
            <Ring key={y} r={0.092} t={0.018} c={TIGER_BLACK} p={[0, y, 0]} rot={[Math.PI / 2, 0, side > 0 ? -0.6 : Math.PI - 0.6]} arc={1.2} />
          ))}
          <Ring r={0.088} t={0.03} c={accent} p={[0, -0.31, 0]} rot={[Math.PI / 2, 0, 0]} f={false} />
          <Ball r={0.1} c={TIGER_WHITE} p={[0, -0.38, 0]} />
        </group>
      ))}
      <group ref={rig.tail} position={[0, -0.6, 0.35]}>
        {TIGER_TAIL.map((b, i) => (
          <Ball key={i} r={b.r} c={b.dark ? TIGER_BLACK : TIGER} p={b.p} />
        ))}
      </group>
      <group ref={rig.head} position={[0, 0.38, 0]}>
        <Ball r={0.27} c={TIGER} s={[1.12, 0.95, 0.95]} />
        {/* White ruff, muzzle and brows; black stripes on the forehead and cheeks. */}
        {[-1, 1].map((side) => (
          <group key={side}>
            <Ball r={0.12} c={TIGER_WHITE} p={[side * 0.21, -0.1, -0.08]} s={[1, 0.85, 0.85]} />
            <Ball r={0.08} c={TIGER_WHITE} p={[side * 0.06, -0.1, -0.23]} />
            <Ball r={0.04} c={TIGER_WHITE} p={[side * 0.11, 0.12, -0.21]} s={[1.3, 0.7, 0.6]} />
            {[0, 1].map((k) => (
              <Box key={k} w={0.1} h={0.02} d={0.03} c={TIGER_BLACK} p={[side * 0.26, -0.02 - k * 0.06, -0.1]} r={[0, side * 0.9, side * (0.3 + k * 0.2)]} />
            ))}
            {/* Round ears, white inside, black on the back. */}
            <group position={[side * 0.2, 0.2, 0.02]}>
              <Ball r={0.08} c={TIGER} s={[1, 1, 0.45]} />
              <Ball r={0.05} c={TIGER_WHITE} p={[0, -0.01, -0.025]} s={[1, 1, 0.3]} />
              <Ball r={0.06} c={TIGER_BLACK} p={[0, 0.01, 0.03]} s={[1, 1, 0.3]} />
            </group>
          </group>
        ))}
        {[-0.07, 0, 0.07].map((x) => (
          <Box key={x} w={0.025} h={0.1} d={0.03} c={TIGER_BLACK} p={[x, 0.18, -0.2 + Math.abs(x) * 0.3]} r={[-0.6, 0, x * 2.5]} />
        ))}
        <Ball r={0.07} c={TIGER_WHITE} p={[0, -0.17, -0.2]} />
        <Ball r={0.04} c="#c76d6d" p={[0, -0.04, -0.3]} s={[1.4, 0.8, 0.8]} f={false} />
        <Curve r={0.028} p={[-0.028, -0.1, -0.31]} c="#3a2a20" />
        <Curve r={0.028} p={[0.028, -0.1, -0.31]} c="#3a2a20" />
        <Whiskers y={-0.09} z={-0.27} x={0.1} />
        {/* Unbothered, half-lidded amber eyes. */}
        <Eye p={[-0.11, 0.05, -0.2]} r={0.06} iris="#e0a020" ir={0.8} rim={TIGER_BLACK} lid={0.28} lidC={TIGER} />
        <Eye p={[0.11, 0.05, -0.2]} r={0.06} iris="#e0a020" ir={0.8} rim={TIGER_BLACK} lid={0.28} lidC={TIGER} />
        {/* Sweatband in the player's colour. */}
        {hat === 'none' && <Ring r={0.27} t={0.035} c={accent} p={[0, 0.12, 0]} rot={[Math.PI / 2 - 0.15, 0, 0]} s={[1.1, 0.95, 1]} f={false} />}
        <HeadGear hat={hat} face={face} fit={STRIPES_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={STRIPES_FIT} accent={accent} />
    </FurZone.Provider>
  );
}
