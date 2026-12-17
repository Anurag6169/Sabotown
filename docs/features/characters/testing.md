# Characters: testing

**Updated:** 2026-12-18 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Players start as different characters wearing nothing extra, can change any part of their look, unknown ids are refused, and one bad part refuses the whole change. *(`server/src/match.test.ts` › players start as different characters and can change any part of their look)*
- [x] A character, hat, face piece and outfit picked in the lobby's tabs show up in the friend's roster, the character button shows as chosen, the next-character arrow steps on, and the whole look is saved. *(`e2e/online.spec.ts` › a look picked in the lobby)*
- [ ] Every character and every gear piece renders, faces forward and holds the gun level while sliding. *(not proven: checked by eye from lobby and arena screenshots on 2026-12-18)*
- [ ] Tails wag, Dumpling's belly breathes and Mitts's ears pop off when hit. *(not proven: by eye in the lobby preview)*
- [ ] Friends can tell each other apart across the arena. *(not proven: needs a playtest)*

## Playtest checks
1. In the lobby, click through all eighteen characters and try *Surprise me* a few times: does every combination look right in the preview?
2. In a fight, watch a friend run, jump, slide and wall-run: do the poses read? Do hits flash?
3. Which character do people fight over? Which one does nobody pick?

## History
- 2026-12-17: criteria written.
- 2026-12-18: criteria updated for the wardrobe and the animal characters.
