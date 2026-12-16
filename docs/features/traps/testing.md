# Traps: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Placement snaps to 0.5 m, swaps the footprint on odd rotations, and refuses spots off the arena, within 3 m of a spawn, on cover or overlapping an item (touching edges allowed). *(`shared/src/rules.test.ts` › placement)*
- [x] Past 40 items the oldest is removed. *(`shared/src/rules.test.ts` › placement)*
- [x] Clicking a valid floor spot in the place phase places the held item, for both players. *(`e2e/online.spec.ts` › both players grab and place; headless Edge)*
- [ ] Clicking a spawn ring doesn't place the item. *(not proven since M2: the rule is unit-tested, the click isn't)*
- [x] A landmine triggers within 1 m near the floor and deals 100 at the centre down to 30 at 3 m. *(`shared/src/rules.test.ts` › landmine)*
- [x] Standing on an armed landmine kills the player, and both browsers see the explosion and the feed line. *(`e2e/online.spec.ts` › stepping on your own landmine; `server/src/match.test.ts`)*
- [x] A blast sets off other mines in its radius. *(`server/src/match.test.ts` › a chain of mines)*
- [x] Exploded mines re-arm at the next fight. *(`server/src/match.test.ts` › stepping on your own landmine…)*
- [x] The blade hits on its bar line within reach, from both ends, and misses anyone jumping 1.05 m or more. *(`shared/src/rules.test.ts` › spinning blade)*
- [x] Standing in the blade's sweep costs 40 HP and knocks the player away. *(`server/src/match.test.ts` › the spinning blade cuts)*
- [x] A bounce pad launches a player standing on it above 6 m without damage. *(`server/src/match.test.ts` › a bounce pad; `shared/src/rules.test.ts` › bounce pad)*
- [x] Blade posts and pads block movement once placed, on server and client alike. *(`shared/src/sim.test.ts` › trap colliders block once synced)*
- [ ] Every hazard is recognisable from 30 m. *(not proven: needs a person to look)*

## Playtest checks
1. With a friend in the room (or a second window), place a landmine, fight, and walk onto it: big orange blast, you die, −1 in the feed.
2. Place two landmines within 3 m of each other and step on one: both go off.
3. Stand next to a blade and jump as the bar comes round: you clear it.
4. Ride a bounce pad off the edge: the pad's owner gets the kill.

## History
- 2026-12-17: criteria written.
- 2026-12-17: proofs moved to the server and online tests (M2).
