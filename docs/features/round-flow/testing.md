# Round flow: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Start match opens round 1's pick phase with a crate of players + 2 = 6 items. *(`e2e/smoke.spec.ts` › lobby → pick; headless Edge)*
- [x] Pick ends before its 10 s timer once all 4 fighters have grabbed, and everyone holds an item. *(`e2e/smoke.spec.ts` › pick ends early)*
- [x] A 5-round match runs pick → place → fight → score each round; every item placed stays in the arena. *(`e2e/smoke.spec.ts` › a 5-round match; phases skipped with the test hook, not waited out)*
- [x] With nobody dying, each fighter gets +1 survival per round (5 after 5 rounds). *(`e2e/smoke.spec.ts` › a 5-round match)*
- [x] Dying to your own trap costs 1 point; dying to someone else's trap gives its owner 2. *(`e2e/smoke.spec.ts` › landmine tests; `shared/src/rules.test.ts` › scoring)*
- [x] A weapon kill is worth 1 point. *(`shared/src/rules.test.ts` › scoring; the in-game path is not tested)*
- [x] The match ends at 15 points with a single leader or after round 12, and a tied top score plays on. *(`shared/src/rules.test.ts` › scoring)*
- [ ] The match-over screen shows the winner and Play again restarts. *(not proven: no test plays to 15)*
- [ ] Empty-handed fighters get a random leftover when the pick timer runs out. *(not proven: no test)*
- [ ] An item not placed when the place timer ends is lost. *(not proven: no test)*

Covered in [traps](../traps/testing.md): placement rules and the place-phase click.

## Playtest checks
1. `pnpm dev`, Start match, let every timer run out on its own for 3 rounds: phases change at 10 / 20 / 60 / 5 s and the banner counts down.
2. Don't pick in round 1: you get a leftover item when the timer ends.
3. Don't place: your item is gone in the fight.

## History
- 2026-12-17: criteria written.
