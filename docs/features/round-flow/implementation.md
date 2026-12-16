# Round flow: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
`server/src/match.ts` owns every phase change on the server; the room's 60 Hz step calls `Match.step()`, which ends a phase on its timer or early when everyone is done. Clients request picks and placements with messages (`grab`, `place`) and see the result in the synced state, which `client/src/net/mirror.ts` copies into the zustand store for the HUD. Scoring rules are pure functions in `shared/src/scoring.ts`. Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `server/src/match.ts` | `start`, `grab`, `place`, `placeItem`, phase transitions, leftovers, survival points, match end, `secondsLeft` |
| `server/src/schema.ts` | synced `phase`, `round`, `secondsLeft`, `crate`, `items`, players' `score`, `roundPoints`, `holding` |
| `shared/src/scoring.ts` | `pointsForDeath`, `survivalPoints`, `matchOutcome` |
| `shared/src/placement.ts` | `rollCrate` |
| `client/src/stores/game.ts` | mirrored `phase`, `round`, `secondsLeft`, `crate`, `items`, `roster`, `winner` |
| `client/src/ui/Hud.tsx` | phase banner and timer, scoreboard, pick cards, place hint, round summary, match over |
| `client/src/scene/CameraRig.tsx` | overhead camera outside fights and while dead |

## Data and config
- **Config constants** (`shared/src/constants.ts`): `PICK_S`, `PLACE_S`, `FIGHT_S`, `SCORE_S`, `WIN_SCORE`, `MAX_ROUNDS`, `POINTS`.
- **Timer:** the server counts phase time in fixed steps and syncs whole seconds left, so clients' clocks don't matter.
- **Persistence:** none; the match lives as long as the room.

## Deviations from design
- Rule 8, tie: a tie at the top plays another full round with everyone, not an extra round between the tied players only.
- Rule 4: other players' ghosts aren't shown while they place.
- Edge cases: a player who leaves mid-match loses their score (items stay), and nobody can join mid-match (see [lobby](../lobby/design.md)).

## History
- 2026-12-17: implemented for single-player M1.
- 2026-12-17: moved to the server for online play (M2); dummies removed ([D-007](../../GDD.md#decisions)).
