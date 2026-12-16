# Characters: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Players start as different characters with no hat, can change character and hat, and unknown ids are refused. *(`server/src/match.test.ts` › players start as different characters)*
- [x] A character and hat picked in the lobby show up in the friend's roster, the button shows as chosen, and the pick is saved. *(`e2e/online.spec.ts` › a look picked in the lobby)*
- [ ] Every character and hat renders, faces forward and holds the gun level while sliding. *(not proven: checked by eye from screenshots on 2026-12-17)*
- [ ] Friends can tell each other apart across the arena. *(not proven: needs a playtest)*

## Playtest checks
1. In the lobby, click through all six characters and six hats: does each look right in the preview?
2. In a fight, watch a friend run, jump, slide and wall-run: do the poses read? Do hits flash?
3. Which character do people fight over? Which one does nobody pick?

## History
- 2026-12-17: criteria written.
