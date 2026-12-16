# Combat: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Full-auto fires `fire rate × 10` shots (±1) in 10 s at 30, 60 and 144 FPS, and all shots due in a 1 s frame stall. *(`client/src/systems/fireClock.test.ts`)*
- [x] The gun never fires more shots than the ammo left. *(`client/src/systems/fireClock.test.ts`)*
- [x] Walking moves at walk speed and toward where the player faces; jumping works only on the ground. *(`shared/src/sim.test.ts` › stepMove)*
- [x] In a browser, holding W walks the player toward the arena centre. *(`e2e/online.spec.ts` › W walks…; headless Edge, software WebGL)*
- [ ] Space lifts the player more than 0.5 m in a browser. *(not proven since M2: the jump is unit-tested only)*
- [x] A body shot deals 20 and pushes the target away from the shooter. *(`server/src/match.test.ts` › a shot that reaches a player)*
- [x] A shot more than 0.6 m above the capsule centre counts as a headshot. *(`shared/src/sim.test.ts` › resolveShot)*
- [x] Holding the trigger in a browser spends ammo and hurts the other player by a multiple of 20. *(`e2e/online.spec.ts` › shots are decided by the server)*
- [ ] Reload refills the magazine after 1.5 s. *(not proven: no test)*
- [x] A kill respawns the victim after 3 s with 100 HP. *(`server/src/match.test.ts` › a kill scores, respawns; `e2e/online.spec.ts` › stepping on your own landmine)*
- [x] Falling below y = −20 with no recent hit kills the player and scores nobody. *(`server/src/match.test.ts` › falling off)*
- [ ] A player knocked off within 5 s of a hit credits the hitter. *(not proven: unit tests cover the points, not the fall path)*
- [x] Spawn protection blocks damage. *(`server/src/match.test.ts` › spawn protection blocks damage; ending it by shooting is not tested)*
- [x] The server refuses shots faster than the fire rate, from far away, or without ammo. *(`server/src/match.test.ts` › refuses shots)*

## Playtest checks
1. `pnpm dev`, two windows in one room, start a match, pick and place, then click to lock the mouse in the fight.
2. Shoot the other player in the body until they die: 5 hits, they flash white per hit, the feed says "<you> blasted <them>", score +1, they reappear at their spawn after 3 s.
3. Shoot the other player near the edge until they're pushed off: the feed says "<you> knocked <them> off the arena".
4. Walk off the arena edge: "Respawning…" for 3 s, then back at the spawn ring facing the centre.

## History
- 2026-12-17: criteria written.
- 2026-12-17: trap respawn proven; tests moved into the match flow.
- 2026-12-17: proofs moved to the server and online tests (M2).
