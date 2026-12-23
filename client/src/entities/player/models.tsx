import type { ReactNode } from 'react';
import type { CharacterId } from '@sabotown/shared';
import { Dumpling, Meowl, Mitts, Noodle, Pugsy } from './critters';
import { DrCoo, Lumpy, Pidge, Purrcival } from './oddballs';
import { Gerald, Hoss, Stripes } from './stable';
import { Bolt } from './toysBolt';
import { Clucky } from './toysClucky';
import { Nana } from './toysNana';
import { SirDent } from './toysSirDent';
import { Spike } from './toysSpike';
import { Zib } from './toysZib';
import { RigContext, type ModelProps } from './parts';

export { useRig, type Rig } from './parts';

// The characters' looks (docs/features/characters/design.md): toybox figures sculpted in code
// (revolved bodies, tapered tubes, bevelled pieces, painted canvas textures), painterly-shaded,
// no model files. Every character is the same 1.8 m capsule to the
// game; these meshes are drawn around it. Origin = capsule centre, feet at y = -0.9, facing -Z.
//
// Each model places the rig's joints (legs, arms, head, and optionally tail, pop and breathe)
// where its body needs them; Avatars.tsx animates them. The right arm holds the gun forward; the
// gun itself is drawn by Avatars at the muzzle so shots line up with every character. Each model
// also says where worn gear fits (gear.tsx). The first six live in toys*.tsx (shared kit:
// toysGeo.ts, toysTex.ts, toysParts.tsx); the animals in critters.tsx, oddballs.tsx and stable.tsx.

// ------------------------------------------------------------------ all of them

const MODELS: Record<CharacterId, (p: ModelProps) => ReactNode> = {
  clucky: Clucky,
  bolt: Bolt,
  nana: Nana,
  sirdent: SirDent,
  zib: Zib,
  spike: Spike,
  pugsy: Pugsy,
  noodle: Noodle,
  mitts: Mitts,
  dumpling: Dumpling,
  meowl: Meowl,
  pidge: Pidge,
  drcoo: DrCoo,
  hoss: Hoss,
  gerald: Gerald,
  purrcival: Purrcival,
  lumpy: Lumpy,
  stripes: Stripes,
};

export function CharacterModel({ character, ...props }: ModelProps & { character: CharacterId }) {
  const Model = MODELS[character] ?? Clucky;
  return (
    <RigContext.Provider value={props.rig}>
      <Model {...props} />
    </RigContext.Provider>
  );
}
