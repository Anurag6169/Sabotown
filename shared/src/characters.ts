// Playable characters and the things they wear (docs/features/characters/design.md). Every
// character has the same hitbox (the movement capsule); they differ only in looks. The server
// checks picks against these lists; the client draws them (client/src/entities/player/models.tsx).

export const CHARACTERS = [
  { id: 'clucky', name: 'Clucky', blurb: 'A grown adult in a chicken suit. Takes it very seriously.' },
  { id: 'bolt', name: 'Bolt', blurb: 'Tin-can robot. One loose screw, several missing.' },
  { id: 'nana', name: 'Nana', blurb: 'A banana with somewhere to be.' },
  { id: 'sirdent', name: 'Sir Dent', blurb: 'Knight in a bucket. The bucket has seen things.' },
  { id: 'zib', name: 'Zib', blurb: 'One-eyed tourist from space. Came for the traps.' },
  { id: 'spike', name: 'Spike', blurb: 'Cool cactus. Do not hug.' },
  { id: 'pugsy', name: 'Pugsy', blurb: 'A pug in his best underpants. They are also his only underpants.' },
  { id: 'noodle', name: 'Noodle', blurb: 'Borzoi. The nose arrives a full second before the rest. Let him do it for you.' },
  { id: 'mitts', name: 'Mitts', blurb: 'Kitten. Throws its own ears when annoyed. They always come back.' },
  { id: 'dumpling', name: 'Dumpling', blurb: 'Puppy. Ninety percent belly. Technically asleep right now.' },
  { id: 'meowl', name: 'Meowl', blurb: 'Half cat, half owl. Asks "who?" and ignores the answer.' },
  { id: 'pidge', name: 'Pidge', blurb: 'Street pigeon in a tracksuit. Knows a guy. Is the guy.' },
  { id: 'drcoo', name: 'Dr. Coo', blurb: 'Pigeon. Doctor. Has not explained how.' },
  { id: 'hoss', name: 'Hoss', blurb: 'Horse in a nappy, always mid-selfie. Never posts them.' },
  { id: 'gerald', name: 'Gerald', blurb: 'A horse with a disturbingly human face. Would like a word.' },
  { id: 'purrcival', name: 'Purrcival', blurb: 'Kitten in full armour. Tiny. Undefeated. Do not mention the bow.' },
  { id: 'lumpy', name: 'Lumpy', blurb: 'Patient grey lump. Has been waiting since round one.' },
  { id: 'stripes', name: 'Stripes', blurb: 'A tiger who sits like your uncle at a barbecue.' },
] as const;
export type CharacterId = (typeof CHARACTERS)[number]['id'];

export const HATS = [
  { id: 'none', name: 'No hat' },
  { id: 'party', name: 'Party hat' },
  { id: 'propeller', name: 'Propeller cap' },
  { id: 'tophat', name: 'Top hat' },
  { id: 'cone', name: 'Traffic cone' },
  { id: 'crown', name: 'Crown' },
  { id: 'catears', name: 'Cat ears' },
  { id: 'beanie', name: 'Beanie' },
  { id: 'cowboy', name: 'Cowboy hat' },
  { id: 'halo', name: 'Halo' },
] as const;
export type HatId = (typeof HATS)[number]['id'];

/** Worn on the face, in front of the eyes or under the nose. */
export const FACES = [
  { id: 'none', name: 'Nothing' },
  { id: 'shades', name: 'Shades' },
  { id: 'hearts', name: 'Heart specs' },
  { id: 'monocle', name: 'Monocle' },
  { id: 'moustache', name: 'Moustache' },
  { id: 'clown', name: 'Clown nose' },
] as const;
export type FaceId = (typeof FACES)[number]['id'];

/** Worn on the body. */
export const OUTFITS = [
  { id: 'none', name: 'Nothing' },
  { id: 'bowtie', name: 'Bow tie' },
  { id: 'dogtag', name: 'Dog tag' },
  { id: 'cape', name: 'Cape' },
  { id: 'tutu', name: 'Tutu' },
  { id: 'briefs', name: 'Briefs' },
  { id: 'floatie', name: 'Floatie' },
] as const;
export type OutfitId = (typeof OUTFITS)[number]['id'];

/** Everything a player has picked to wear. */
export interface Look {
  character: CharacterId;
  hat: HatId;
  face: FaceId;
  outfit: OutfitId;
}

export const isCharacterId = (v: unknown): v is CharacterId => CHARACTERS.some((c) => c.id === v);
export const isHatId = (v: unknown): v is HatId => HATS.some((h) => h.id === v);
export const isFaceId = (v: unknown): v is FaceId => FACES.some((f) => f.id === v);
export const isOutfitId = (v: unknown): v is OutfitId => OUTFITS.some((o) => o.id === v);

/** The character a player gets on joining: a different one per join slot. */
export const defaultCharacter = (slot: number): CharacterId => CHARACTERS[slot % CHARACTERS.length]!.id;
