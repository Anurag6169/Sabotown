# Round flow: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] The host's Start opens round 1's pick phase with a crate of players + 2 items (4 with 2 players). *(`e2e/online.spec.ts` › a friend joins by code; `server/src/match.test.ts` › pick ends early)*
- [x] Pick ends before its 10 s timer once everyone holds an item; place ends once everyone has placed. *(`server/src/match.test.ts` › pick ends early…; `e2e/online.spec.ts` › both players grab and place)*
- [x] Empty-handed players get a random leftover when the pick timer runs out; an item not placed when the place timer ends is lost. *(`server/src/match.test.ts` › empty-handed players get a leftover)*
- [x] Placed items stay into the next round. *(`server/src/match.test.ts` › stepping on your own landmine… re-arm next fight)*
- [ ] A 5-round match keeps every placed item. *(not proven since M2: the 5-round browser test was single-player)*
- [x] With nobody dying, everyone gets +1 survival at the end of the fight. *(`server/src/match.test.ts` › a fight with no deaths)*
- [x] Dying to your own trap costs 1 point. *(`e2e/online.spec.ts` › stepping on your own landmine; `server/src/match.test.ts`)*
- [x] Dying to someone else's trap gives its owner 2; a weapon kill is worth 1. *(`shared/src/rules.test.ts` › scoring; weapon kill also `server/src/match.test.ts` › a kill scores)*
- [x] The match ends at 15 points with a single leader or after round 12, and a tied top score plays on. *(`shared/src/rules.test.ts` › scoring; `server/src/match.test.ts` › the match ends)*
- [x] The host can start a rematch, which resets scores. *(`server/src/match.test.ts` › the match ends…; the match-over screen itself is not tested)*
- [x] The phase countdown drops by whole seconds. *(`server/src/match.test.ts` › the countdown)*

Covered in [traps](../traps/testing.md): placement rules and the place-phase click.

## Playtest checks
1. `pnpm dev`, two windows in one room, Start match, let every timer run out on its own for 3 rounds: phases change at 10 / 20 / 60 / 5 s and the banner counts down in both windows.
2. Don't pick in round 1: you get a leftover item when the timer ends.
3. Don't place: your item is gone in the fight.

## History
- 2026-12-17: criteria written.
- 2026-12-17: proofs moved to the server and online tests (M2).
