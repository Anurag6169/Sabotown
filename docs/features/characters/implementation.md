# Characters: implementation

**Updated:** 2026-12-18 · [Design](design.md) · [Testing](testing.md)

## Approach
Ids and names live in `shared/src/characters.ts` so the server can check picks. The server stores `character`, `hat`, `face` and `outfit` on each `Player` and changes any of them on a `customize` message (all parts checked before any is set). The client draws each character as a JSX tree of primitive meshes that places a common rig of joints (legs, arms, head, a spinning part, and optionally tail, pop and breathe); `Avatars.tsx` animates those joints every frame from the player's mode, speed and grounded flag, and `extras.ts` animates the optional ones. Each character declares a `Fit` (where the eyes, nose, neck, waist and top of the head are), so one set of gear pieces (`gear.tsx`) dresses every body. Furry parts render inside a `FurZone`, which switches their material to the fur variant of the painterly shader. The lobby's dressing room renders the chosen look in a small second canvas with its own studio lights and shadows. Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `shared/src/characters.ts` | `CHARACTERS`, `HATS`, `FACES`, `OUTFITS`, `Look`, the `is…Id` checks, `defaultCharacter` |
| `server/src/schema.ts` | `Player.character`, `hat`, `face`, `outfit` |
| `server/src/match.ts` | default character per slot in `addPlayer`; `customize` |
| `server/src/ArenaRoom.ts` | `customize` message |
| `client/src/scene/toon.tsx` | `Toon` material, shared `toonGradient`, rim light, the fur variant (`patchFur`, `FUR_*`) |
| `client/src/entities/player/parts.tsx` | primitives, `Eye` (round or slit pupils, rims), limbs, posed `Limb`, `Rig`/`useRig`, `FurZone` |
| `client/src/entities/player/models.tsx` | the six original characters, their fits, `CharacterModel` |
| `client/src/entities/player/critters.tsx` | Pugsy, Noodle, Mitts, Dumpling, Meowl and their fits |
| `client/src/entities/player/oddballs.tsx` | Pidge, Dr. Coo, Hoss, Gerald, Purrcival, Lumpy, Stripes and their fits |
| `client/src/entities/player/gear.tsx` | `Fit`, the hats, face pieces and outfits |
| `client/src/entities/player/extras.ts` | tail wag, belly breathing, ear pop (`POP_S`) |
| `client/src/entities/player/Avatars.tsx` | procedural animation, landing squash, hit flash, the level gun |
| `client/src/ui/CharacterPreview.tsx` | lobby stage canvas: lights, pedestal, rocking turntable |
| `client/src/ui/Hud.tsx` | `DressingRoom`: arrows, wardrobe tabs, Surprise me, saved look sent on joining |

## Data and config
- **Persistence:** the whole look is kept in `localStorage` (`sabotown.look`) and sent once on joining a room; unknown parts saved by an older build are dropped.
- **Cost:** about 35–80 meshes per character with gear, each with its own material (the hit flash tints them). Fine for 4 players; merged geometry per material is the lever if it ever isn't. Fur adds one shader program and a little fragment work, no extra draw calls.

## Deviations from design
- None known.

## History
- 2026-12-17: implemented.
- 2026-12-18: seven more characters and a cat's face for Meowl.
- 2026-12-18: five animal characters, face and outfit slots, four more hats, fur shading, more detail on the original six, the new dressing room.
