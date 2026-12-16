# Traps: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Placement snaps to 0.5 m, swaps the footprint on odd rotations, and refuses spots off the arena, within 3 m of a spawn, on cover or overlapping an item (touching edges allowed). *(`shared/src/rules.test.ts` › placement)*
- [x] Past 40 items the oldest is removed. *(`shared/src/rules.test.ts` › placement)*
- [x] Clicking a valid floor spot in the place phase places the held item there; clicking a spawn ring doesn't. *(`e2e/smoke.spec.ts` › clicking a valid spot / clicking a spawn ring; headless Edge)*
- [x] A landmine triggers within 1 m near the floor and deals 100 at the centre down to 30 at 3 m. *(`shared/src/rules.test.ts` › landmine)*
- [x] Standing on an armed landmine kills the player and credits its owner. *(`e2e/smoke.spec.ts` › landmine tests)*
- [x] The blade hits on its bar line within reach, from both ends, and misses anyone jumping 1.05 m or more. *(`shared/src/rules.test.ts` › spinning blade)*
- [x] Standing in the blade's sweep costs 40 HP per hit and knocks the player out of reach. *(`e2e/smoke.spec.ts` › the spinning blade cuts for 40)*
- [x] A bounce pad launches a player standing on it above 6 m without damage. *(`e2e/smoke.spec.ts` › a bounce pad; `shared/src/rules.test.ts` › bounce pad)*
- [ ] A blast sets off other mines in its radius 0.15 s later. *(not proven: no test)*
- [ ] Exploded mines re-arm at the next fight. *(not proven: no test)*
- [ ] Every hazard is recognisable from 30 m. *(not proven: needs a person to look)*

## Playtest checks
1. Place a landmine, fight, and walk onto it: big orange blast, you die, −1 in the feed.
2. Place two landmines within 3 m of each other and step on one: both go off.
3. Stand next to a blade and jump as the bar comes round: you clear it.
4. Ride a bounce pad off the edge: the pad's owner gets the kill.

## History
- 2026-12-17: criteria written.
