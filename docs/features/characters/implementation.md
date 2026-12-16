# Characters: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
Ids and names live in `shared/src/characters.ts` so the server can check picks. The server stores `character` and `hat` on each `Player` and changes them on a `customize` message. The client draws each character as a JSX tree of primitive meshes (`models.tsx`) that places a common rig of joints (legs, arms, head, a spinning part); `Avatars.tsx` animates those joints every frame from the player's mode, speed and grounded flag. The lobby's dressing room renders the chosen character in a small second canvas. Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `shared/src/characters.ts` | `CHARACTERS`, `HATS`, `isCharacterId`, `isHatId`, `defaultCharacter` |
| `server/src/schema.ts` | `Player.character`, `Player.hat` |
| `server/src/match.ts` | default character per slot in `addPlayer`; `customize` |
| `server/src/ArenaRoom.ts` | `customize` message |
| `client/src/scene/toon.tsx` | `Toon` material, shared `toonGradient`, `Ink` outline, ink widths |
| `client/src/entities/player/models.tsx` | the six characters, the hats, `CharacterModel`, the `Rig` joints |
| `client/src/entities/player/Avatars.tsx` | procedural animation, landing squash, hit flash, the level gun |
| `client/src/ui/CharacterPreview.tsx` | lobby turntable canvas |
| `client/src/ui/Hud.tsx` | `DressingRoom`: pickers, saved look sent on joining |

## Data and config
- **Persistence:** the last pick is kept in `localStorage` (`sabotown.look`) and sent once on joining a room.
- **Cost:** about 25–45 meshes per character, each with its own material (the hit flash tints them), and an outline mesh for each piece bigger than 6 cm, so roughly double the draw calls. Fine for 4 players; instancing or merged geometry is the lever if it ever isn't.

## Deviations from design
- None known.

## History
- 2026-12-17: implemented.
