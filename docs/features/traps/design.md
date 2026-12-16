# Traps

**Status:** in progress · **Updated:** 2026-12-17 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

The items players pick and place each round. Hazards make the arena dangerous; utilities change its shape. They are the only hazards in the game, and they hurt everyone, owner included. Serves *Everyone builds the problem*, *Chaos over fairness* and *Readable mess*.

## Rules
1. Items snap to a **0.5 m grid** on the arena floor and on top of walls. Rotate in **90°** steps.
2. The ghost preview is green when the spot is valid and red when it isn't. Invalid: overlapping another item, within **3 m** of a spawn point, or off the arena.
3. Placed items stay for the whole match. If the arena reaches the **item cap**, the oldest item is removed when a new one is placed.
4. Every hazard hurts every player, including its owner. A trap's kill counts for its owner ([round flow](../round-flow/design.md) scoring).
5. Single-use traps (landmine, barrel) re-arm at the start of each fight.
6. Every hazard uses a danger colour (orange/red) and a distinct silhouette, visible from 30 m.

## Items
| Item | Type | Behaviour | Numbers [ASSUMPTION] |
|---|---|---|---|
| Landmine | hazard | Explodes when a player enters its trigger; single-use per fight | trigger r 1 m, arms 1 s after fight start, blast r 3 m, 100 dmg at centre → 30 at edge (horizontal distance), knockback 12 m/s plus 8 m/s upward, chained mines go off 0.15 s later |
| Spinning blade | hazard | Two-ended bar spinning at waist height around a post that blocks movement | r 2 m, 1 m above the floor (a 1.2 m jump clears it), 1 rev/s, 40 dmg, 0.5 s per-player hit cooldown, knockback 8 m/s, post r 0.25 m |
| Bounce pad | hazard | Launches players upward; no damage (falls do the work) | launch 20 m/s up (10 m apex at gravity 20), 0.2 m tall, 0.3 s per-player re-trigger cooldown |
| Auto-turret | hazard | Turns to the nearest player in sight and shoots; can be destroyed | range 15 m, turn 90°/s, 1 shot / 0.8 s, 10 dmg, 150 HP (repairs each round) |
| Explosive barrel | hazard | Explodes when shot or hit by a blast; single-use per fight | 30 HP, blast r 3 m, 80 dmg at centre → 20 at edge, knockback 14 m/s |
| Wall | utility | 2 × 2 × 0.5 m cover block; blocks shots | indestructible |
| Bomb | utility | Placing it destroys every item within its radius, then it's gone | r 2.5 m |

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| Grid | 0.5 | m | fiddly placement |
| Spawn no-place radius | 3 | m | spawn kills |
| Item cap | 40 [ASSUMPTION] | items | frame rate, readability |

## Edge cases
- A trap placed on a wall that a bomb removes falls to the floor (or is removed if that spot is invalid).
- Chain reactions: a blast sets off barrels and landmines in its radius; credit goes to the owner of the item that exploded last.
- Bounce pad deaths (falling off the arena) count as a trap kill for the pad's owner if no player hit the victim more recently.
- Turret line of sight is blocked by walls and other turrets.

## Open questions
- [ASSUMPTION] Traps hurt their owner. If owners feel cheated, try "owner takes half damage" before turning it off.
- M1 places items on the floor only; placing on top of walls waits for the wall item.
- [ASSUMPTION] Wall and bomb are in the crate pool with the 5 hazards. M1 uses only landmine, blade and bounce pad.

## History
- 2026-12-17: designed.
- 2026-12-17: in progress; landmine, spinning blade and bounce pad built (M1). Geometry numbers added. See [D-004](../../GDD.md#decisions).
