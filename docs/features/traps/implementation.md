# Traps: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
Placed items live in the server's synced `items` list. What changes every step (chain timers, cooldowns) lives in a server-side runtime map, and `Match.stepTraps()` checks every trap against every player's capsule position once per 60 Hz tick. The hit tests are pure geometry in `shared/src/trapLogic.ts` ([D-004](../../GDD.md#decisions)); blades turn by `bladeAngle(time into the fight)`, which clients also use to draw them. Blocking colliders (blade post, pad) are added to the shared movement world by `syncTraps`, on the server and in every client's prediction world. Placement rules are pure functions in `shared/src/placement.ts`: the client's ghost uses them for green/red, the server checks again before placing. Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `shared/src/items.ts` | item list, footprints and every trap number |
| `shared/src/placement.ts` | `checkPlacement`, `snapToGrid`, `footprint`, `addWithCap`, `randomValidSpot` |
| `shared/src/trapLogic.ts` | `landmineTriggered`, `landmineDamage`, `bladeContact`, `bladeAngle`, `onBouncePad`, `falloffDamage` |
| `shared/src/sim.ts` | `syncTraps`: blade post and pad colliders in the movement world |
| `server/src/match.ts` | `placeItem`, `stepTraps`, landmine chains and re-arming, blade and pad cooldowns, damage and launches |
| `client/src/entities/traps/Traps.tsx` | placed trap meshes from the synced list, explosion effect, blade spin |
| `client/src/entities/traps/TrapModels.tsx` | trap meshes and the green/red ghost |
| `client/src/scene/Placement.tsx` | ghost follows the mouse, Q/E/wheel/right-click rotate, click sends `place` |

## Data and config
- **Config constants:** `PLACEMENT_GRID`, `SPAWN_NO_PLACE_RADIUS`, `ITEM_CAP` (`constants.ts`); `LANDMINE`, `SPINNING_BLADE`, `BOUNCE_PAD`, `ITEMS[].footprint`, `M1_ITEM_POOL` (`items.ts`).
- **Footprints:** landmine 1 × 1 m, spinning blade 4 × 4 m (its reach), bounce pad 1.5 × 1.5 m.
- **Persistence:** none.

## Deviations from design
- Only landmine, spinning blade and bounce pad exist; the crate pool is `M1_ITEM_POOL`.
- Rule 1: items go on the floor only (no wall item yet to stand on).
- Landmine damage falls off with horizontal distance, so a player standing on a mine takes the full 100.
- Clients start the blade clock when they see the fight begin, so the drawn blade can trail the server's by one network delay.

## History
- 2026-12-17: landmine, spinning blade, bounce pad and placement implemented (M1).
- 2026-12-17: trap logic moved to the server (M2).
