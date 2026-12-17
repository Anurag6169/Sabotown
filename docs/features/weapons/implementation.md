# Wacky weapons: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
Every gun is a row in `WEAPONS` (`shared/src/weapons.ts`), either `hitscan` (resolved by `resolveShot`) or `projectile`. The client sends the same `shoot` message for every gun; the server reads the shooter's `weapon` and either resolves a ray or launches a projectile. Projectiles are not synced state: the server broadcasts an `egg` message at launch (position and velocity) and a `splat` message at impact, and clients fly their own copy in between with the same `stepProjectile`, stopping it at walls themselves. The shooter flies their own egg the moment they fire, and the server's `egg` message claims it. Projectiles hit live positions (no rewind: they're slow and visible). Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `shared/src/weapons.ts` | `WEAPONS`, `BLASTER`, `CHICKEN_GUN`, `weaponOf`, `lobVelocity`, `stepProjectile`, `splashDamage`, `aimPoint`, `YOLK_S` |
| `server/src/schema.ts` | `Player.weapon` |
| `server/src/match.ts` | `setWeapon`, per-weapon `shoot`/`reload`, `lobProjectile`, `stepProjectiles`, `impact` (direct + splash), "egged" feed text |
| `server/src/ArenaRoom.ts` | `loadout` message; `egg` and `splat` broadcasts |
| `client/src/entities/Eggs.tsx` | pooled eggs, splats, chicks and hit bursts; `launchLocalEgg`, `onEggMessage`, `onSplatMessage` |
| `client/src/entities/player/FightControls.tsx` | fire rate and magazine per weapon; local egg on fire; keys 1–9 pick a gun |
| `client/src/entities/player/Avatars.tsx` | `ChickenGunModel` |
| `client/src/ui/Hud.tsx` | `Loadout` (lobby, between rounds), gun name and magazine in the HUD, `Yolk` overlay |

## Data and config
- **Config constants:** each gun's numbers live in its `WEAPONS` row; the Blaster's row points at the `BLASTER_*` constants in `shared/src/constants.ts`.
- **Messages:** `loadout {weapon}` (client → server); `egg {id, by, w, p, v}` and `splat {id, by, p, n, hit}` (server → clients). A splat with a zero normal and no hit is an egg that timed out in the air.

## Deviations from design
- None known.

## History
- 2026-12-17: loadouts and the Clucker implemented.
