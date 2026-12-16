# Combat

**Status:** in progress · **Updated:** 2026-12-17 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

Moving and shooting during the fight phase. Kills are slow enough that a fight is a chase, and every hit shoves you, so players are always one hit from being knocked into a trap. Serves *Chaos over fairness* and *Short rounds, fast comebacks*.

## Rules
1. Each player has **100 HP** and no regeneration. Health resets on respawn.
2. **Blaster** (the only weapon): full-auto hitscan, fired from the camera's aim point out of the muzzle, so cover in front of the gun blocks the shot.
3. Each hit pushes the victim away from the shooter.
4. Falling below the arena (y < −20 m) kills you.
5. Death respawns you after **3 s** at the spawn point farthest from other players, with **1.5 s** spawn protection (no damage taken; ends early if you shoot).
6. **Kill credit:** whatever last damaged or launched you within **5 s** before death gets the kill (a player's weapon, or a trap's owner; a bounce pad counts). With nothing in that window, it's a plain death (no points to anyone; −1 for the victim only if it was their own trap).
7. The server decides every hit. It rewinds other players up to **200 ms** to match what the shooter saw.

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| HP | 100 | HP | — |
| Blaster damage | 20 body / 40 head [ASSUMPTION] | HP | — |
| Fire rate | 5 [ASSUMPTION] | shots/s | — |
| Body-shot time to kill | 0.8 (5 shots) | s | slow, arena-shooter pace; target fights that last > 2 s |
| Magazine / reload | 12 / 1.5 [ASSUMPTION] | shots / s | — |
| Range | 100, no falloff | m | — |
| Hit knockback | 3 [ASSUMPTION] | m/s | getting juggled to death |
| Knockback decay | 4 [ASSUMPTION] | per s (exponential) | do pushes feel like shoves or slides? |
| Walk speed | 6 [ASSUMPTION] | m/s | can you dodge a blade? |
| Jump height | 1.2 | m | can you jump onto a wall (2 m)? should be no |
| Respawn delay | 3 | s | — |
| Spawn protection | 1.5 | s | spawn camping |
| Kill credit window | 5 | s | — |
| Lag compensation cap | 200 | ms | "I was behind the wall" complaints |

## Edge cases
- Shooting your own trap (turret, barrel) is allowed.
- Dying during the score phase is impossible: the fight ends, then everyone is frozen.
- Two players killing each other on the same server tick: both get the kill.
- Respawning while the fight timer has < 3 s left: you stay dead until the score screen.

## Open questions
- [ASSUMPTION] Third-person camera. First-person aims better; third-person shows your hat and your launches. Try both in M1.
- [ASSUMPTION] One weapon only for MVP; pickups come later.

## History
- 2026-12-17: designed.
- 2026-12-17: in progress; starter sandbox (movement, blaster, dummies). Knockback decay added.
