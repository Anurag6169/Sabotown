# Combat: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
The player and dummies are kinematic capsules moved by Rapier's character controller on the fixed physics step (`systems/mover.ts`), so walls and cover stop them and knockback slides them. The blaster is hitscan with two rays: one from the camera finds what the crosshair points at, a second from the muzzle to that point decides the hit (`systems/shooting.ts`). Full-auto timing uses a scheduled fire clock (`systems/fireClock.ts`) so the fire rate is the same at any frame rate. Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `client/src/entities/player/Player.tsx` | player capsule, WASD + jump, third-person camera, reload, firing, fall death and respawn |
| `client/src/entities/dummy/Dummies.tsx` | 3 wandering practice targets with HP bars; fall kill credit |
| `client/src/systems/mover.ts` | walk + gravity + knockback step, `useCharacterController`, `teleport` |
| `client/src/systems/shooting.ts` | camera ray → muzzle ray, headshot zone, damage |
| `client/src/systems/fireClock.ts` | `shotsDue`: shots per frame from the fire rate |
| `client/src/systems/dummyRegistry.ts` | dummy HP, knockback, death and kill reporting |
| `client/src/stores/game.ts` | HP, ammo, reload state, score, kill feed for the HUD |
| `client/src/entities/Tracers.tsx` | pooled tracer meshes |

## Data and config
- **Config constants** (`shared/src/constants.ts`): `PLAYER_HP`, `BLASTER_DAMAGE_BODY`/`_HEAD`, `BLASTER_FIRE_RATE`, `BLASTER_MAGAZINE`, `BLASTER_RELOAD_S`, `BLASTER_RANGE`, `HIT_KNOCKBACK`, `KNOCKBACK_DECAY`, `WALK_SPEED`, `JUMP_HEIGHT` (→ `JUMP_VELOCITY`), `RESPAWN_DELAY_S`, `KILL_CREDIT_WINDOW_S`, `KILL_PLANE_Y`.
- **Client feel** (`client/src/config.ts`): camera offset, mouse sensitivity, muzzle offset.
- **Headshot zone:** a hit more than 0.6 m above the capsule centre (`HEAD_ZONE` in `shooting.ts`).
- **Persistence:** none.

## Deviations from design
- Nothing damages the player yet (no traps, no other players), so player HP only drops by falling off the arena. Rule 5's spawn protection (`SPAWN_PROTECTION_S`) is not implemented.
- Kill credit (rule 6) covers only dummies knocked off the edge after a player hit.
- Rule 7 (server decides hits, 200 ms rewind) waits for netcode in M2; hits are decided on the client.
- Dummies stand in for other players: they take blaster hits and knockback but don't shoot back.

## History
- 2026-12-17: starter implementation (M1 sandbox).
