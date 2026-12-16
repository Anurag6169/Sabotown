// Playable characters and hats (docs/features/characters/design.md). Every character has
// the same hitbox (the movement capsule); they differ only in looks. The server checks
// picks against these lists; the client draws them (client/src/entities/player/models.tsx).

export const CHARACTERS = [
  { id: 'clucky', name: 'Clucky', blurb: 'A grown adult in a chicken suit. Takes it very seriously.' },
  { id: 'bolt', name: 'Bolt', blurb: 'Tin-can robot. One loose screw, several missing.' },
  { id: 'nana', name: 'Nana', blurb: 'A banana with somewhere to be.' },
  { id: 'sirdent', name: 'Sir Dent', blurb: 'Knight in a bucket. The bucket has seen things.' },
  { id: 'zib', name: 'Zib', blurb: 'One-eyed tourist from space. Came for the traps.' },
  { id: 'spike', name: 'Spike', blurb: 'Cool cactus. Do not hug.' },
] as const;
export type CharacterId = (typeof CHARACTERS)[number]['id'];

export const HATS = [
  { id: 'none', name: 'No hat' },
  { id: 'party', name: 'Party hat' },
  { id: 'propeller', name: 'Propeller cap' },
  { id: 'tophat', name: 'Top hat' },
  { id: 'cone', name: 'Traffic cone' },
  { id: 'crown', name: 'Crown' },
] as const;
export type HatId = (typeof HATS)[number]['id'];

export const isCharacterId = (v: unknown): v is CharacterId => CHARACTERS.some((c) => c.id === v);
export const isHatId = (v: unknown): v is HatId => HATS.some((h) => h.id === v);

/** The character a player gets on joining: a different one per join slot. */
export const defaultCharacter = (slot: number): CharacterId => CHARACTERS[slot % CHARACTERS.length]!.id;
