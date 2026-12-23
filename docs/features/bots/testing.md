# Practice bots: testing

**Updated:** 2026-12-24 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Bots join with distinct names and characters and a weapon their character may use; they can be removed. *(`server/src/bots.test.ts` › join as players; can be removed)*
- [x] Bots grab from the crate during pick and place their item during place. *(`server/src/bots.test.ts` › grab from the crate)*
- [x] In a fight, bots fire, hurt someone and move away from their spawn. *(`server/src/bots.test.ts` › move, aim and hurt someone)*
- [x] Hard bots land more hits than Easy ones on a player standing in the open. *(`server/src/bots.test.ts` › easy bots hit less often)*
- [x] In a browser, *Practice vs bots* opens a room with three bots and no code; choosing 2 bots and Hard applies; the bots grab, place and fight by themselves. *(`e2e/practice.spec.ts`)*
- [ ] No bot fires in the first seconds of a fight. *(not proven)*
- [ ] Bots rarely fall off the arena or walk into live traps. *(not proven: no falls in six simulated fights on 2026-12-24)*

## Playtest checks
1. Is Easy beatable by a new player and Hard a real fight?
2. Do bots feel like players (moving, missing in streaks) or like turrets?
3. Do bots get stuck on any wall or tower?
4. Is the first seconds of each fight safe enough?

## History
- 2026-12-24: criteria written.
