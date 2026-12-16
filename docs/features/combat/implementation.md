# Combat: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
Players are capsules moved by `stepMove` (`shared/src/sim.ts`): Rapier's kinematic character controller on a shared mover collider, run by the server for everyone and by each client for itself as prediction ([netcode](../netcode/implementation.md)). The blaster is hitscan with two rays: one from the camera finds what the crosshair points at, a second from the muzzle to that point decides the hit (`resolveShot`). The client sends the camera ray; the server checks rate, ammo and origin, rewinds the other players to what the shooter saw and decides the hit (`Match.shoot`). Full-auto timing on the client uses a scheduled fire clock (`systems/fireClock.ts`) so the fire rate is the same at any frame rate. Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `shared/src/sim.ts` | `stepMove` (walk, jump, gravity, knockback), `resolveShot`, `rayCapsule`, `muzzleOf` |
| `server/src/match.ts` | `shoot`, `reload`, `damage`, launches, kill credit, death, fall deaths, respawn, spawn protection, kill feed text |
| `client/src/entities/player/FightControls.tsx` | third-person camera, fire (sends `shoot`), reload (sends `reload`), local tracer guess |
| `client/src/entities/player/Avatars.tsx` | every player's capsule, hit flash |
| `client/src/net/NetDriver.tsx` | WASD + jump into one input per step |
| `client/src/systems/fireClock.ts` | `shotsDue`: shots per frame from the fire rate |
| `client/src/systems/fightClock.ts` | face the arena centre on spawn and respawn |
| `client/src/entities/Tracers.tsx` | pooled tracer meshes (own guess and others' server tracers) |

## Data and config
- **Config constants** (`shared/src/constants.ts`): `PLAYER_HP`, `BLASTER_DAMAGE_BODY`/`_HEAD`, `BLASTER_FIRE_RATE`, `BLASTER_MAGAZINE`, `BLASTER_RELOAD_S`, `BLASTER_RANGE`, `HIT_KNOCKBACK`, `KNOCKBACK_DECAY`, `WALK_SPEED`, `JUMP_HEIGHT` (→ `JUMP_VELOCITY`), `RESPAWN_DELAY_S`, `SPAWN_PROTECTION_S`, `KILL_CREDIT_WINDOW_S`, `KILL_PLANE_Y`, `LAG_COMP_CAP_MS`, `EYE_HEIGHT`, `MUZZLE_OFFSET`, `HEAD_ZONE` (a hit more than 0.6 m above the capsule centre is a headshot).
- **Kill credit** (`shared/src/scoring.ts` › `pointsForDeath`): the player's last hit (weapon or trap owner, including bounce pad launches) within the window, kept server-side.
- **Client feel** (`client/src/config.ts`): camera offset, mouse sensitivity.
- **Persistence:** none.

## Deviations from design
- Rule 5: players respawn at their own spawn point (by join slot), not the one farthest from other players.
- Edge case "two players kill each other on the same tick": shots are handled one at a time, so the second shooter is already dead and their shot is refused.

## History
- 2026-12-17: starter implementation (M1 sandbox).
- 2026-12-17: shared fighter registry; traps hurt the player; spawn protection and full kill credit; camera only during fights.
- 2026-12-17: server-authoritative for online play (M2): the server moves everyone and decides hits with rewind; dummies removed.
