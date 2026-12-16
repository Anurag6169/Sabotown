# Combat: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Full-auto fires `fire rate × 10` shots (±1) in 10 s at 30, 60 and 144 FPS, and all shots due in a 1 s frame stall. *(`client/src/systems/fireClock.test.ts`)*
- [x] The gun never fires more shots than the ammo left. *(`client/src/systems/fireClock.test.ts`)*
- [x] Holding the trigger for 1 s spends 4–7 rounds from a 12-round magazine. *(`e2e/smoke.spec.ts` › holding the mouse fires the blaster; headless Edge 1280×720, software WebGL)*
- [x] Holding W for 1 s moves the player more than 3 m toward the arena centre. *(`e2e/smoke.spec.ts` › holding W walks the player forward; headless Edge)*
- [x] Space lifts the player more than 0.5 m and they land again. *(`e2e/smoke.spec.ts` › space jumps; headless Edge)*
- [ ] A body shot deals 20 and a headshot 40; 5 body shots kill a dummy. *(not proven: no test aims at a dummy yet)*
- [ ] A hit pushes the target away from the shooter. *(not proven: no test)*
- [ ] Reload refills the magazine after 1.5 s. *(not proven: no test)*
- [ ] Falling below y = −20 kills the player, who respawns after 3 s. *(not proven: no test)*
- [ ] A dummy knocked off within 5 s of a hit gives the player the kill. *(not proven: no test)*

## Playtest checks
1. `pnpm dev`, open http://localhost:5173, click to lock the mouse.
2. Shoot a dummy in the body until it dies: 5 hits, it flashes white per hit, the kill feed says "You blasted …", score +1, it reappears at a spawn after 3 s.
3. Shoot a dummy near the edge until it's pushed off: the feed says "You knocked off …".
4. Walk off the arena edge: "Respawning…" for 3 s, then back at the spawn ring facing the centre.

## History
- 2026-12-17: criteria written.
