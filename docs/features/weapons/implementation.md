# Wacky weapons: implementation

**Updated:** 2026-12-24 · [Design](design.md) · [Testing](testing.md)

## Approach
Every gun is a row in `WEAPONS` (`shared/src/weapons.ts`): `hitscan` (resolved by `resolveShot`), `beam` (resolved by `resolveBeam`) or `projectile`. The client sends the same `shoot` message for every gun; the server reads the shooter's `weapon` and resolves a ray, a beam tick or launches a projectile. A beam is a hitscan gun with a high fire rate: every tick is one `shoot` the server checks and rewinds like a Blaster shot, first as a straight ray, then, if that misses, clinging to the player nearest the crosshair inside the cone with a clear line from the muzzle. Each resolved ray or tick is broadcast as `shot`; for beams the client keeps a bent beam on screen between ticks, drawn every frame from its own aim for the shooter. Projectiles are not synced state: the server broadcasts an `egg` message at launch (position and velocity) and a `splat` message at impact, and clients fly their own copy in between with the same `stepProjectile`, stopping it at walls themselves. The shooter flies their own egg the moment they fire, and the server's `egg` message claims it. Multi-pellet weapons launch one projectile per pellet, each turned by `pelletVelocity`'s fixed sunflower fan so the shooter's copies match the server's. A weapon's `muzzle` offset moves where shots start (Noodle's nose, Mitts's head, Purrcival's sword). Signature weapons carry a `character`; `canUseWeapon` and `weaponsFor` decide who may pick them, and the server's `customize` equips the signature when a character is chosen. Projectiles hit live positions (no rewind: they're slow and visible). Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `shared/src/weapons.ts` | `WEAPONS` (shared guns and the eight signature weapons), `weaponOf`, `signatureOf`, `canUseWeapon`, `weaponsFor`, `resolveBeam`, `lobVelocity`, `stepProjectile`, `splashDamage`, `aimPoint`, `pelletVelocity`, `RAINBOW`, `ScreenEffect`; each gun's feed `verb` |
| `shared/src/sim.ts` | `muzzleOf` with an optional per-weapon offset |
| `server/src/schema.ts` | `Player.weapon` |
| `server/src/match.ts` | `customize` (equips a character's signature), `setWeapon` (refuses another character's signature), `equip`, per-weapon `shoot`/`reload` (beam ticks via `resolveBeam`), `ShotEvent`, `lobProjectile`, `stepProjectiles`, `impact` (direct + splash), feed verbs from the weapon table |
| `server/src/ArenaRoom.ts` | `loadout` message; `shot`, `egg` and `splat` broadcasts |
| `client/src/entities/Projectiles.tsx` | pooled projectiles per kind (eggs, water bombs, grains, swords, snot, ears, syringes, flashes, cigarettes), egg splats, coloured paint decals, chicks, bursts, swords and syringes stuck in walls, smoke clouds; `launchLocalProjectile`, `onLaunchMessage`, `onSplatMessage`, `SCREEN_FX_S`; `SwordModel`, `SyringeModel`, `CigaretteModel` |
| `client/src/entities/Beams.tsx` | one bent, wobbling beam per shooter (curve and rings in a vertex shader); `showLocalBeam` (our own, every frame), `onBeamTick` (others', held between ticks) |
| `client/src/systems/zap.ts` | who is being zapped right now (`markZapped`, `isZapped`) |
| `client/src/entities/player/FightControls.tsx` | fire rate and magazine per weapon; local egg on fire; local beam every frame the trigger is held; keys 1–9 pick a gun; the scope (zoom, shoulder camera, slower look) and camera kick |
| `client/src/entities/player/Avatars.tsx` | `ChickenGunModel`, `RayGunModel`, `LollipopModel` (rainbow swirl texture), `BajraModel`, `PhoneModel`, the syringe and cigarette in hand; hides Mitts's ears (`rig.pop`) and Purrcival's sword (`rig.held`) while reloading; zapped players flicker violet and white and jitter |
| `client/src/systems/aim.ts` | pure aim helpers: the predicted throw arc (`muzzleOf` + `aimPoint` + `lobVelocity`/`pelletVelocity`, then `stepProjectile` at the server's step), zoom and look scale, the camera kick spring; `aimView` is the scope's current state |
| `client/src/entities/AimArc.tsx` | the throw arc's flowing dots, landing ring and hit marker (two draw calls, preallocated) |
| `client/src/systems/fireEvents.ts` | `markFired` / `lastFired`: who fired what and when (own shots, `egg` and `shot` messages), which drives the fire animations |
| `client/src/entities/player/pose.ts`, `holds.ts`, `held.tsx`, `heldTips.ts` | hold, aim, fire and reload poses per weapon (springs kicked by `lastFired`), item models gripped at the origin, and each held item's world tip where projectiles, tracers and beams start |
| `client/src/ui/Hud.tsx` | `Loadout` (the shared guns plus the character's signature, marked ★), gun name and magazine in the HUD ("Recharging…" for beams), `ScreenEffects` overlay (yolk, paint, snot, flash, smoke; dizzy wobbles the canvas, styles in `client/src/styles.css`) |

## Data and config
- **Config constants:** each gun's numbers live in its `WEAPONS` row; the Blaster's row points at the `BLASTER_*` constants in `shared/src/constants.ts`. Scope, arc and kick feel live in `client/src/config.ts` (`AIM_*`, `KICK`, `KICK_RECOVERY`).
- **Messages:** `loadout {weapon}` (client → server); `shot {by, w, from, to, hit, d}` for every hitscan shot and beam tick (`hit` is the player hit or `''`, `d` the unit crosshair direction the beam leaves along), `egg {id, by, w, p, v}` and `splat {id, by, w, p, n, hit}` (server → clients; `w` picks the projectile kind and its impact). A splat with a zero normal and no hit is an egg that timed out in the air.

## Deviations from design
- None known.

## History
- 2026-12-17: loadouts and the Clucker implemented.
- 2026-12-17: the Zap-O-Matic (beam weapons) implemented.
- 2026-12-24: scope and throw arc on right mouse, camera kick, per-weapon hold/fire/reload animations; projectiles leave from the held item's tip; Excalipurr and Sinus Cannon muzzles moved to the new models.
- 2026-12-18: eight signature weapons, pellets, muzzle offsets and screen effects; `Eggs.tsx` became `Projectiles.tsx`.
