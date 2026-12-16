# Traps: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
Placed items live in the store (`items`) and render as React components. What changes every physics step (armed, blade angle, cooldowns) lives in a mutable runtime map, and one `stepTraps()` call per fixed step checks every trap against every fighter's capsule position. The hit tests are pure geometry in `shared/src/trapLogic.ts` rather than Rapier sensors ([D-004](../../GDD.md#decisions)). Placement rules are pure functions in `shared/src/placement.ts`, used by the ghost preview, the click and the dummies. Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `shared/src/items.ts` | item list, footprints and every trap number |
| `shared/src/placement.ts` | `checkPlacement`, `snapToGrid`, `footprint`, `addWithCap`, `randomValidSpot` |
| `shared/src/trapLogic.ts` | `landmineTriggered`, `landmineDamage`, `bladeContact`, `onBouncePad`, `falloffDamage` |
| `client/src/systems/trapRuntime.ts` | per-trap runtime state, `stepTraps`, chain reactions, re-arming each fight |
| `client/src/entities/traps/Traps.tsx` | placed trap meshes, blade post and pad colliders, explosion effect |
| `client/src/entities/traps/TrapModels.tsx` | trap meshes and the green/red ghost |
| `client/src/scene/Placement.tsx` | ghost follows the mouse, Q/E/wheel/right-click rotate, click places |
| `client/src/systems/fighters.ts` | `damageFighter`, `launchFighter` (credit to the trap owner) |

## Data and config
- **Config constants:** `PLACEMENT_GRID`, `SPAWN_NO_PLACE_RADIUS`, `ITEM_CAP` (`constants.ts`); `LANDMINE`, `SPINNING_BLADE`, `BOUNCE_PAD`, `ITEMS[].footprint`, `M1_ITEM_POOL` (`items.ts`).
- **Footprints:** landmine 1 × 1 m, spinning blade 4 × 4 m (its reach), bounce pad 1.5 × 1.5 m.
- **Persistence:** none.

## Deviations from design
- Only landmine, spinning blade and bounce pad exist; the crate pool is `M1_ITEM_POOL`.
- Rule 1: items go on the floor only (no wall item yet to stand on).
- Landmine damage falls off with horizontal distance, so a player standing on a mine takes the full 100.

## History
- 2026-12-17: landmine, spinning blade, bounce pad and placement implemented (M1).
