# Round flow: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
`client/src/systems/round.ts` owns every phase change; the zustand store only holds state. A `RoundDirector` component calls `advanceIfDue()` each frame, which runs the dummies' timed picks and placements, then ends the phase on its timer or early when everyone is done. Scoring rules are pure functions in `shared/src/scoring.ts`, so the server can reuse them in M2. Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `client/src/systems/round.ts` | `startMatch`, `grab`, `placeHeld`, `placeItem`, phase transitions, dummy actions, `advance` |
| `client/src/stores/game.ts` | `phase`, `round`, `phaseEndsAt`, `crate`, `holding`, `items`, `scores`, `roundPoints`, `winner` |
| `client/src/systems/roster.ts` | the 4 fighters (you + 3 dummies), names, colours, spawn points |
| `client/src/systems/fighters.ts` | `resetForFight` (spawn everyone), `parkAll` (stand at spawns between fights), death scoring |
| `shared/src/scoring.ts` | `pointsForDeath`, `survivalPoints`, `matchOutcome` |
| `shared/src/placement.ts` | `rollCrate` |
| `client/src/ui/Hud.tsx` | lobby, phase banner and timer, scoreboard, pick cards, place hint, round summary, match over |
| `client/src/scene/CameraRig.tsx` | overhead camera outside fights and while dead |

## Data and config
- **Config constants** (`shared/src/constants.ts`): `PICK_S`, `PLACE_S`, `FIGHT_S`, `SCORE_S`, `WIN_SCORE`, `MAX_ROUNDS`, `POINTS`.
- **Dummy timing** (`round.ts`): dummies grab 1.5–6 s into pick and place 3–12 s into place, at a random valid spot.
- **Persistence:** none; a page reload starts over.

## Deviations from design
- Rule 8, tie: a tie at the top plays another full round with everyone, not an extra round between the tied players only.
- Edge cases for players leaving or joining mid-match wait for multiplayer (M2).
- Other players' ghosts aren't shown while they place (rule 4); dummies place instantly when their timer fires.

## History
- 2026-12-17: implemented for single-player M1.
