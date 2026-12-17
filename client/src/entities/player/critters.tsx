import { BodyGear, HeadGear, type Fit } from './gear';
import { Arm, Ball, Box, Cone, Curve, Cyl, Eye, FurZone, Glint, Leg, Ring, Scarf, SleepyEye, Whiskers, type ModelProps, type V3 } from './parts';

// The animal characters (docs/features/characters/design.md): Pugsy, Noodle, Mitts, Dumpling
// and Meowl. Same frame as models.tsx: capsule centre at the origin, feet at y = -0.9, facing -Z.
// They are furry (FurZone): parts that aren't fur (noses, eyes, clothes) say f={false}.

// ------------------------------------------------------------------ Pugsy

const PUG = '#dcb388';
const PUG_LIGHT = '#ecd5b0';
const PUG_MASK = '#3a2f2b';

export const PUGSY_FIT: Fit = {
  hatY: 0.27,
  hatS: 1.05,
  eye: [0.06, -0.32, 0.14, 0.085],
  nose: [0.0, -0.4],
  mouth: [-0.08, -0.37],
  neck: [0.13, 0, 0.21],
  waist: [-0.34, 0, 0.37],
  own: ['briefs', 'dogtag'],
};

/** A pug sitting pretty in his best underpants (player colour) and a dog tag. */
export function Pugsy({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      <Leg x={-0.15} legRef={rig.legL} c={PUG} foot={PUG_LIGHT} len={0.26} w={0.09} paw />
      <Leg x={0.15} legRef={rig.legR} c={PUG} foot={PUG_LIGHT} len={0.26} w={0.09} paw />
      {/* Chubby pear body with a paler, soft belly. */}
      <Ball r={0.36} c={PUG} p={[0, -0.2, 0]} s={[1, 1.15, 0.95]} />
      <Ball r={0.3} c={PUG_LIGHT} p={[0, -0.2, -0.1]} s={[0.92, 1.08, 0.75]} />
      {/* Neck rolls. */}
      <Ring r={0.21} t={0.05} c={PUG} p={[0, 0.16, 0]} rot={[Math.PI / 2, 0, 0]} />
      {/* The underpants: player colour, dark waistband with a light pattern. */}
      <group position={[0, -0.36, 0]}>
        <Cyl rt={0.37} rb={0.29} h={0.22} c={accent} p={[0, -0.1, 0]} f={false} seg={28} />
        <Ring r={0.37} t={0.035} c="#1c2433" rot={[Math.PI / 2, 0, 0]} f={false} />
        {[-0.18, -0.09, 0, 0.09, 0.18].map((x) => (
          <Box key={x} w={0.05} h={0.018} d={0.01} c="#d7e4f2" p={[x, 0, -Math.sqrt(0.39 * 0.39 - x * x)]} r={[0, -Math.asin(x / 0.39), 0]} f={false} />
        ))}
      </group>
      {/* Dog tag on a chain. */}
      <group position={[0, 0.1, 0]}>
        <Ring r={0.215} t={0.012} c="#c9ccd1" rot={[Math.PI / 2 + 0.35, 0, 0]} f={false} />
        <group position={[0, -0.12, -0.25]}>
          <Cyl rt={0.055} rb={0.055} h={0.012} c="#c9ccd1" r={[Math.PI / 2 + 0.2, 0, 0]} f={false} />
          <Ball r={0.02} c="#7f858c" p={[0, 0, -0.01]} s={[1.5, 1, 0.3]} f={false} />
          <Glint r={0.009} p={[0.025, 0.022, -0.012]} />
        </group>
      </group>
      <Arm x={-0.33} y={0.04} armRef={rig.armL} c={PUG} hand={PUG_LIGHT} len={0.28} w={0.075} />
      <Arm x={0.33} y={0.04} armRef={rig.armR} c={PUG} hand={PUG_LIGHT} len={0.28} w={0.075} />
      {/* Corkscrew tail. */}
      <group ref={rig.tail} position={[0, -0.12, 0.36]}>
        <Ring r={0.06} t={0.032} c={PUG} rot={[0, Math.PI / 2, 0]} arc={Math.PI * 1.6} p={[0, 0.06, 0.02]} />
      </group>
      <group ref={rig.head} position={[0, 0.42, 0]}>
        <Ball r={0.3} c={PUG} s={[1.08, 0.95, 0.95]} />
        {/* Black mask and jowls, a squashed nose and a grumpy little mouth. */}
        <Ball r={0.17} c={PUG_MASK} p={[0, -0.06, -0.21]} s={[1.25, 0.85, 0.8]} />
        <Ball r={0.085} c={PUG_MASK} p={[-0.09, -0.12, -0.26]} />
        <Ball r={0.085} c={PUG_MASK} p={[0.09, -0.12, -0.26]} />
        <Ball r={0.055} c="#151112" p={[0, 0.0, -0.35]} s={[1.3, 0.85, 0.8]} f={false} />
        <Glint r={0.012} p={[0.02, 0.025, -0.39]} />
        <Curve r={0.045} p={[0, -0.15, -0.34]} up={false} c="#170f0f" />
        {/* Forehead wrinkles. */}
        <Curve r={0.11} p={[0, 0.14, -0.27]} up={false} c="#9a7552" t={0.012} arc={Math.PI * 0.55} />
        <Curve r={0.085} p={[0, 0.19, -0.25]} up={false} c="#9a7552" t={0.012} arc={Math.PI * 0.55} />
        {/* Big glossy eyes, smugly half-lidded. */}
        <Eye p={[-0.14, 0.06, -0.22]} r={0.085} iris="#2a1d16" ir={0.85} lid={0.32} lidC={PUG} />
        <Eye p={[0.14, 0.06, -0.22]} r={0.085} iris="#2a1d16" ir={0.85} lid={0.32} lidC={PUG} />
        {/* Black button ears, folded forward. */}
        <Ball r={0.1} c="#2a2220" p={[-0.26, 0.17, -0.04]} s={[0.9, 0.7, 0.35]} rot={[0, 0.4, 0.7]} />
        <Ball r={0.1} c="#2a2220" p={[0.26, 0.17, -0.04]} s={[0.9, 0.7, 0.35]} rot={[0, -0.4, -0.7]} />
        <HeadGear hat={hat} face={face} fit={PUGSY_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={PUGSY_FIT} accent={accent} />
    </FurZone.Provider>
  );
}

// ------------------------------------------------------------------ Noodle

const BORZOI = '#f6efe2';
const BORZOI_TAN = '#d9a066';

export const NOODLE_FIT: Fit = {
  hatY: 0.14,
  hatS: 0.8,
  eye: [0.04, -0.17, 0.1, 0.05],
  nose: [-0.05, -0.66],
  mouth: [-0.1, -0.6],
  neck: [0.2, -0.05, 0.13],
  waist: [-0.36, 0, 0.27],
};

/** A borzoi: all legs, all nose. The very long snout leads the way. */
export function Noodle({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      <Leg x={-0.12} legRef={rig.legL} c={BORZOI} foot={BORZOI} len={0.5} w={0.055} paw />
      <Leg x={0.12} legRef={rig.legR} c={BORZOI} foot={BORZOI} len={0.5} w={0.055} paw />
      {/* Deep, narrow chest with tan patches on the back and a fluffy ruff. */}
      <Ball r={0.28} c={BORZOI} p={[0, -0.12, 0]} s={[0.8, 1.25, 0.95]} />
      <Ball r={0.2} c={BORZOI_TAN} p={[0.04, -0.02, 0.13]} s={[0.9, 1.1, 0.75]} />
      <Ball r={0.13} c={BORZOI_TAN} p={[-0.1, -0.28, 0.12]} s={[0.8, 1, 0.8]} />
      {[-0.06, 0, 0.06].map((x, i) => (
        <Ball key={x} r={0.11} c={BORZOI} p={[x, 0.08 - i * 0.02, -0.15]} s={[0.9, 1.2, 0.8]} />
      ))}
      {/* Long neck and the bandana in the player's colour. */}
      <Cyl rt={0.085} rb={0.13} h={0.32} c={BORZOI} p={[0, 0.28, -0.04]} r={[-0.25, 0, 0]} />
      <group position={[0, 0.2, -0.05]}>
        <Ring r={0.13} t={0.03} c={accent} rot={[Math.PI / 2 + 0.25, 0, 0]} f={false} />
        <Cone r={0.15} h={0.2} c={accent} p={[0, -0.1, -0.12]} rot={[Math.PI + 0.3, 0, 0]} s={[1, 1, 0.35]} seg={3} f={false} />
      </group>
      <Arm x={-0.24} y={0.06} armRef={rig.armL} c={BORZOI} hand={BORZOI} len={0.4} w={0.05} />
      <Arm x={0.24} y={0.06} armRef={rig.armR} c={BORZOI} hand={BORZOI} len={0.4} w={0.05} />
      {/* A long feathery tail, hanging low. */}
      <group ref={rig.tail} position={[0, -0.32, 0.22]}>
        <Ball r={0.07} c={BORZOI} p={[0, -0.1, 0.1]} s={[0.7, 0.7, 2.4]} rot={[0.9, 0, 0]} />
        <Ball r={0.06} c={BORZOI_TAN} p={[0, -0.24, 0.2]} s={[0.8, 0.8, 1.6]} rot={[1.2, 0, 0]} />
      </group>
      <group ref={rig.head} position={[0, 0.52, -0.06]}>
        <Ball r={0.16} c={BORZOI} s={[0.85, 0.9, 1.1]} />
        {/* THE SNOUT: long, narrow and very slightly droopy, with a shiny black nose on the end. */}
        <Cyl rt={0.035} rb={0.1} h={0.55} c={BORZOI} p={[0, -0.05, -0.36]} r={[-Math.PI / 2 - 0.08, 0, 0]} seg={18} />
        <Ball r={0.1} c={BORZOI} p={[0, -0.02, -0.1]} s={[1, 0.9, 1.2]} />
        <Box w={0.012} h={0.012} d={0.42} c="#8f857a" p={[0, -0.095, -0.37]} r={[-0.08, 0, 0]} f={false} />
        <Ball r={0.042} c="#151112" p={[0, -0.06, -0.64]} s={[1.1, 0.9, 1]} f={false} />
        <Glint r={0.01} p={[0.015, -0.035, -0.675]} />
        <Eye p={[-0.085, 0.04, -0.11]} r={0.048} iris="#2a1d16" ir={0.8} lid={0.15} lidC={BORZOI} />
        <Eye p={[0.085, 0.04, -0.11]} r={0.048} iris="#2a1d16" ir={0.8} lid={0.15} lidC={BORZOI} />
        {/* Silky tan ears, flopping down. */}
        <Ball r={0.1} c={BORZOI_TAN} p={[-0.14, -0.03, 0.05]} s={[0.45, 1.25, 0.8]} rot={[0, 0, 0.35]} />
        <Ball r={0.1} c={BORZOI_TAN} p={[0.14, -0.03, 0.05]} s={[0.45, 1.25, 0.8]} rot={[0, 0, -0.35]} />
        <HeadGear hat={hat} face={face} fit={NOODLE_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={NOODLE_FIT} accent={accent} />
    </FurZone.Provider>
  );
}

// ------------------------------------------------------------------ Mitts

const TABBY = '#9c8873';
const TABBY_DARK = '#5e4f42';
const CAT_WHITE = '#f3ece2';

export const MITTS_FIT: Fit = {
  hatY: 0.29,
  hatS: 1.05,
  eye: [0.03, -0.33, 0.13, 0.1],
  nose: [-0.04, -0.33],
  mouth: [-0.08, -0.32],
  neck: [-0.02, 0, 0.17],
  waist: [-0.44, 0, 0.3],
};

/** A tabby tail curling up: balls along an arc, with darker rings. */
const CAT_TAIL: { r: number; p: V3; dark: boolean }[] = [];
for (let i = 0; i <= 10; i++) {
  const t = i / 10;
  CAT_TAIL.push({ r: 0.055 - t * 0.012, p: [0, t * 0.55, Math.sin(t * Math.PI * 0.85) * 0.2], dark: i % 3 === 2 });
}

/** A kitten with huge eyes. Its ears are on the pop joint: they fly off when it's hit. */
export function Mitts({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      <Leg x={-0.13} legRef={rig.legL} c={TABBY} foot={CAT_WHITE} len={0.3} w={0.08} paw />
      <Leg x={0.13} legRef={rig.legR} c={TABBY} foot={CAT_WHITE} len={0.3} w={0.08} paw />
      <Ball r={0.3} c={TABBY} p={[0, -0.32, 0]} s={[1, 1.1, 0.95]} />
      <Ball r={0.21} c={CAT_WHITE} p={[0, -0.24, -0.14]} s={[1, 1.2, 0.65]} />
      {/* Stripes across the back. */}
      {[-0.42, -0.3, -0.18].map((y) => (
        <Box key={y} w={0.34} h={0.035} d={0.08} c={TABBY_DARK} p={[0, y, 0.27]} r={[0.2, 0, 0]} />
      ))}
      <Scarf y={-0.02} r={0.17} accent={accent} />
      <Arm x={-0.28} y={-0.1} armRef={rig.armL} c={TABBY} hand={CAT_WHITE} len={0.3} w={0.065} />
      <Arm x={0.28} y={-0.1} armRef={rig.armR} c={TABBY} hand={CAT_WHITE} len={0.3} w={0.065} />
      <group ref={rig.tail} position={[0, -0.5, 0.25]}>
        {CAT_TAIL.map((b, i) => (
          <Ball key={i} r={b.r} c={b.dark ? TABBY_DARK : TABBY} p={b.p} />
        ))}
      </group>
      <group ref={rig.head} position={[0, 0.3, 0]}>
        <Ball r={0.32} c={TABBY} s={[1.1, 0.95, 0.95]} />
        {/* Fluffy cheeks, white whisker pads and chin, a pink nose and a little "w" mouth. */}
        <Ball r={0.12} c={TABBY} p={[-0.22, -0.1, -0.1]} />
        <Ball r={0.12} c={TABBY} p={[0.22, -0.1, -0.1]} />
        <Ball r={0.085} c={CAT_WHITE} p={[-0.06, -0.1, -0.26]} />
        <Ball r={0.085} c={CAT_WHITE} p={[0.06, -0.1, -0.26]} />
        <Ball r={0.07} c={CAT_WHITE} p={[0, -0.17, -0.22]} />
        <Ball r={0.032} c="#f19aa4" p={[0, -0.045, -0.315]} s={[1.3, 0.8, 0.8]} f={false} />
        <Curve r={0.028} p={[-0.028, -0.1, -0.338]} c="#5e3b35" />
        <Curve r={0.028} p={[0.028, -0.1, -0.338]} c="#5e3b35" />
        <Whiskers y={-0.08} z={-0.3} x={0.1} />
        {/* Tabby "M" on the forehead. */}
        {[-0.07, 0, 0.07].map((x) => (
          <Box key={x} w={0.025} h={0.09} d={0.03} c={TABBY_DARK} p={[x, 0.2, -0.24 + Math.abs(x) * 0.3]} r={[-0.5, 0, x * 3]} />
        ))}
        <Eye p={[-0.13, 0.03, -0.22]} r={0.1} iris="#2b2a22" ir={0.86} />
        <Eye p={[0.13, 0.03, -0.22]} r={0.1} iris="#2b2a22" ir={0.86} />
        {/* The ears, which leave when upset. */}
        <group position={[0, 0.25, 0]}>
          <group ref={rig.pop}>
            {[-1, 1].map((side) => (
              <group key={side} position={[side * 0.19, 0, 0]} rotation={[0, 0, -side * 0.35]}>
                <Cone r={0.11} h={0.2} c={TABBY} s={[1, 1, 0.5]} />
                <Cone r={0.07} h={0.13} c="#e8a3a0" p={[0, -0.02, -0.035]} s={[1, 1, 0.3]} f={false} />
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

// ------------------------------------------------------------------ Dumpling

const PUP = '#fbf8f2';
const BELLY = '#f6b3b8';

export const DUMPLING_FIT: Fit = {
  hatY: 0.25,
  hatS: 1.15,
  eye: [0.02, -0.32, 0.11, 0.06],
  nose: [-0.06, -0.34],
  mouth: [-0.11, -0.31],
  neck: [0.06, 0, 0.37],
  waist: [-0.45, 0, 0.47],
};

/** A round, sleepy puppy, mostly pink belly, which rises and falls (the breathe joint). */
export function Dumpling({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      <Leg x={-0.2} legRef={rig.legL} c={PUP} foot={PUP} len={0.2} w={0.1} paw />
      <Leg x={0.2} legRef={rig.legR} c={PUP} foot={PUP} len={0.2} w={0.1} paw />
      <Ball r={0.5} c={PUP} p={[0, -0.28, 0]} s={[1.05, 1, 1]} />
      <group ref={rig.breathe} position={[0, -0.3, 0]}>
        <Ball r={0.36} c={BELLY} p={[0, 0, -0.4]} s={[1, 1.05, 0.5]} f={false} />
        <Ring r={0.022} t={0.01} c="#e07b88" p={[0, -0.05, -0.578]} f={false} />
      </group>
      {/* Soft collar in the player's colour. */}
      <Ring r={0.36} t={0.05} c={accent} p={[0, 0.06, 0]} rot={[Math.PI / 2, 0, 0]} f={false} />
      {/* Tiny arms sticking out, with pink paw beans. */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.44, -0.12, 0]}>
          <Cyl rt={0.075} rb={0.08} h={0.2} c={PUP} p={[0, -0.1, 0]} />
          <Ball r={0.1} c={PUP} p={[0, -0.2, 0]} />
          <Ball r={0.035} c={BELLY} p={[0, -0.24, -0.07]} f={false} />
        </group>
      ))}
      <group ref={rig.tail} position={[0, -0.45, 0.47]}>
        <Ball r={0.07} c={PUP} p={[0, 0.03, 0.03]} />
      </group>
      <group ref={rig.head} position={[0, 0.28, 0]}>
        <Ball r={0.3} c={PUP} s={[1.15, 0.9, 0.95]} />
        <Ball r={0.12} c={PUP} p={[0, -0.07, -0.22]} s={[1.25, 0.8, 0.85]} />
        {[-0.05, 0, 0.05].map((x) => (
          <Ball key={x} r={0.05} c={PUP} p={[x, 0.27, -0.02]} />
        ))}
        <SleepyEye p={[-0.11, 0.03, -0.275]} r={0.045} />
        <SleepyEye p={[0.11, 0.03, -0.275]} r={0.045} />
        <Ball r={0.045} c="#2d2426" p={[0, -0.05, -0.32]} s={[1.3, 0.9, 0.9]} f={false} />
        <Glint r={0.01} p={[0.015, -0.035, -0.36]} />
        {/* Blushing cheeks and the tip of a tongue. */}
        <Ball r={0.05} c="#f9c0c4" p={[-0.19, -0.06, -0.22]} s={[1, 0.7, 0.4]} f={false} />
        <Ball r={0.05} c="#f9c0c4" p={[0.19, -0.06, -0.22]} s={[1, 0.7, 0.4]} f={false} />
        <Ball r={0.03} c="#ec7f8e" p={[0, -0.13, -0.28]} s={[1, 0.6, 0.6]} f={false} />
        {/* Small soft ears with pink insides. */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.3, 0.07, 0]} rotation={[0, 0, side * 0.55]}>
            <Ball r={0.1} c={PUP} s={[0.6, 0.95, 0.4]} />
            <Ball r={0.065} c="#f2c9c4" p={[0, 0, -0.03]} s={[0.55, 0.85, 0.3]} f={false} />
          </group>
        ))}
        {/* A dummy in the player's colour, because of course. */}
        {face !== 'moustache' && (
          <group position={[0, -0.13, -0.33]}>
            <Cyl rt={0.07} rb={0.07} h={0.02} c={accent} r={[Math.PI / 2, 0, 0]} f={false} />
            <Ring r={0.035} t={0.01} c="#ffffff" p={[0, 0, -0.025]} f={false} />
          </group>
        )}
        <HeadGear hat={hat} face={face} fit={DUMPLING_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={DUMPLING_FIT} accent={accent} />
    </FurZone.Provider>
  );
}

// ------------------------------------------------------------------ Meowl

const OWL = '#b07a45';
const OWL_DARK = '#5c3d22';
const OWL_WHITE = '#f7f2ea';
const CAT_GINGER = '#c08a4e';

export const MEOWL_FIT: Fit = {
  hatY: 0.27,
  eye: [0.04, -0.31, 0.12, 0.08],
  nose: [-0.045, -0.33],
  mouth: [-0.085, -0.33],
  neck: [0.08, 0, 0.26],
  waist: [-0.5, 0, 0.32],
};

/** Speckles on a wing: a few fixed spots. */
const SPECKS: V3[] = [
  [0.07, -0.1, -0.05],
  [0.07, -0.2, 0.05],
  [0.07, -0.28, -0.08],
  [0.065, -0.36, 0.02],
  [0.06, -0.14, 0.1],
];

/** A real cat's face on an owl's body: white chest, brown speckled wings with player-colour tips. */
export function Meowl({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      <Leg x={-0.12} legRef={rig.legL} c={OWL_WHITE} foot={OWL_WHITE} len={0.24} w={0.075} paw />
      <Leg x={0.12} legRef={rig.legR} c={OWL_WHITE} foot={OWL_WHITE} len={0.24} w={0.075} paw />
      {/* Talons peeking out of the feathery feet. */}
      {[-0.12, 0.12].map((x) =>
        [-0.05, 0, 0.05].map((t) => (
          <Cone key={`${x}${t}`} r={0.014} h={0.05} c="#3a2b20" p={[x + t, -0.88, -0.16]} rot={[-Math.PI / 2 - 0.4, 0, 0]} seg={5} f={false} />
        )),
      )}
      {/* Pear-shaped owl body with a white chest and rows of little feather scallops. */}
      <Ball r={0.34} c={OWL} p={[0, -0.28, 0]} s={[1, 1.3, 0.9]} />
      <Ball r={0.29} c={OWL_WHITE} p={[0, -0.26, -0.1]} s={[0.85, 1.25, 0.68]} />
      {[-0.16, -0.3, -0.44].map((y, row) =>
        [-0.1, 0, 0.1].map((x) => (
          <Curve key={`${y}${x}`} r={0.035} p={[x + (row % 2) * 0.05, y, -0.3 + Math.abs(x) * 0.25]} c="#c9bba8" t={0.008} />
        )),
      )}
      {/* Wings are the arms: layered feathers, speckled, tipped in the player's colour. */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.33, 0.06, 0]}>
          <Ball r={0.2} c={OWL} p={[0, -0.18, 0]} s={[0.35, 1, 0.75]} />
          <Ball r={0.17} c={OWL_DARK} p={[0, -0.33, 0.03]} s={[0.3, 0.95, 0.6]} />
          <Ball r={0.1} c={accent} p={[0, -0.47, 0.04]} s={[0.3, 0.9, 0.55]} f={false} />
          {SPECKS.map((sp, i) => (
            <Ball key={i} r={0.018} c={i % 2 ? OWL_WHITE : OWL_DARK} p={[side * sp[0], sp[1], sp[2]]} s={[0.4, 1, 1]} f={false} />
          ))}
        </group>
      ))}
      {/* Tail feathers fanned at the back, tipped in the player's colour. */}
      <group ref={rig.tail} position={[0, -0.58, 0.26]}>
        {[-0.3, 0, 0.3].map((a) => (
          <group key={a} rotation={[0.9, a, 0]}>
            <Ball r={0.09} c={OWL_DARK} p={[0, 0, 0.08]} s={[0.55, 0.25, 1.4]} />
            <Ball r={0.05} c={accent} p={[0, 0, 0.19]} s={[0.7, 0.3, 1]} f={false} />
          </group>
        ))}
      </group>
      <group ref={rig.head} position={[0, 0.32, 0]}>
        {/* A proper cat's face: tabby crown, fluffy cheeks, white muzzle and whisker pads. */}
        <Ball r={0.3} c={CAT_GINGER} s={[1.1, 0.95, 0.95]} />
        <Ball r={0.14} c={CAT_GINGER} p={[-0.21, -0.08, -0.08]} />
        <Ball r={0.14} c={CAT_GINGER} p={[0.21, -0.08, -0.08]} />
        <Ball r={0.1} c={OWL_WHITE} p={[-0.2, -0.14, -0.12]} s={[1, 0.8, 0.9]} />
        <Ball r={0.1} c={OWL_WHITE} p={[0.2, -0.14, -0.12]} s={[1, 0.8, 0.9]} />
        <Ball r={0.085} c={OWL_WHITE} p={[-0.055, -0.1, -0.25]} />
        <Ball r={0.085} c={OWL_WHITE} p={[0.055, -0.1, -0.25]} />
        <Ball r={0.07} c={OWL_WHITE} p={[0, -0.17, -0.21]} />
        <Ball r={0.06} c={OWL_WHITE} p={[0, 0.0, -0.26]} s={[0.8, 1.3, 0.6]} />
        {/* Whisker-pad dots. */}
        {[-1, 1].map((side) =>
          [0, 1, 2].map((k) => (
            <Ball key={`${side}${k}`} r={0.008} c="#8a6a50" p={[side * (0.05 + k * 0.025), -0.08 - (k % 2) * 0.02, -0.325 + k * 0.012]} f={false} />
          )),
        )}
        {/* Tabby "M" on the forehead and stripes on the cheeks. */}
        {[-0.08, -0.03, 0.03, 0.08].map((x) => (
          <Box key={x} w={0.022} h={0.1} d={0.03} c="#7a5230" p={[x, 0.17, -0.23 + Math.abs(x) * 0.3]} r={[-0.55, 0, x * 3]} />
        ))}
        {[-1, 1].map((side) =>
          [0, 1].map((k) => (
            <Box key={`${side}${k}`} w={0.09} h={0.018} d={0.03} c="#7a5230" p={[side * 0.27, 0.0 - k * 0.05, -0.12 + k * 0.01]} r={[0, side * 0.9, side * (0.2 + k * 0.15)]} />
          )),
        )}
        {/* Almond cat eyes: amber-green, slit pupils, dark rims, a little lid. */}
        <Eye p={[-0.12, 0.04, -0.2]} r={0.08} iris="#b8b33c" ir={0.82} slit rim="#2a1d14" lid={0.12} lidC={CAT_GINGER} />
        <Eye p={[0.12, 0.04, -0.2]} r={0.08} iris="#b8b33c" ir={0.82} slit rim="#2a1d14" lid={0.12} lidC={CAT_GINGER} />
        <Cone r={0.03} h={0.035} c="#e58a95" p={[0, -0.045, -0.315]} rot={[Math.PI / 2 + 0.3, 0, Math.PI]} s={[1.3, 1, 0.7]} seg={3} f={false} />
        <Box w={0.008} h={0.035} d={0.01} c="#6b4a3a" p={[0, -0.08, -0.33]} f={false} />
        <Curve r={0.024} p={[-0.024, -0.1, -0.33]} c="#6b4a3a" />
        <Curve r={0.024} p={[0.024, -0.1, -0.33]} c="#6b4a3a" />
        <Whiskers y={-0.09} z={-0.29} x={0.1} />
        {/* Cat ears, with pale fur inside. */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.18, 0.25, 0]} rotation={[0, 0, -side * 0.3]}>
            <Cone r={0.11} h={0.2} c={CAT_GINGER} s={[1, 1, 0.5]} />
            <Cone r={0.07} h={0.13} c="#e8a3a0" p={[0, -0.02, -0.03]} s={[1, 1, 0.3]} f={false} />
            <Cone r={0.04} h={0.09} c={OWL_WHITE} p={[side * -0.015, -0.04, -0.045]} s={[1, 1, 0.3]} />
          </group>
        ))}
        <HeadGear hat={hat} face={face} fit={MEOWL_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={MEOWL_FIT} accent={accent} />
    </FurZone.Provider>
  );
}
