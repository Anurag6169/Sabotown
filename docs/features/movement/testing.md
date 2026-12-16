# Movement: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Holding forward sprints at sprint speed toward where you face; strafing runs at run speed; letting go stops within half a second. *(`shared/src/movement.test.ts` › ground movement)*
- [x] Walls stop you and take away the speed that went into them; knockback pushes and fades. *(`shared/src/movement.test.ts` › ground movement)*
- [x] Crouching from a sprint slides with a boost and stays faster than a sprint for a third of a second; a second slide straight away gets no boost; crouching from a standstill doesn't slide. *(`shared/src/movement.test.ts` › slides)*
- [x] Jumping out of a slide keeps its speed in the air. *(`shared/src/movement.test.ts` › slide-hop)*
- [x] One ground jump plus one double jump, then no more; the double jump turns momentum toward the steering; coyote jumps keep the double jump. *(`shared/src/movement.test.ts` › jumps)*
- [x] Moving fast in the air beside a wall starts a wall-run that barely falls and speeds you up; letting go of forward drops you off. *(`shared/src/movement.test.ts` › walls)*
- [x] A wall-jump pushes away from the wall and up, and gives the double jump back. *(`shared/src/movement.test.ts` › wall-jumps)*
- [x] Jumping into a 2.5 m ledge pulls you up onto it. *(`shared/src/movement.test.ts` › pulls up onto a ledge)*
- [x] The same inputs give bit-identical states (prediction can replay). *(`shared/src/movement.test.ts` › determinism)*
- [x] In a browser, sprinting then pressing C makes the server put the player in a slide. *(`e2e/online.spec.ts` › sprinting then pressing C slides; headless Edge, software WebGL)*
- [ ] Wall-runs, wall-jumps and mantles work in a browser. *(not proven: unit tests only)*
- [ ] The camera tilts on wall-runs, drops on slides and widens with speed. *(not proven: needs a playtest)*

## Playtest checks
1. Sprint at a 4 m wall at a shallow angle, jump, keep W held: you should run along it. Jump off, double jump to the next wall.
2. Sprint, slide (C), jump at the end of the slide, hold C on landing: speed should stay high across three hops.
3. From a standstill next to a tower, jump, double jump into it while holding W: you should end up on top.
4. Is it fun to escape a trap this way, or is the arena now too small for the speed?

## History
- 2026-12-17: criteria written.
