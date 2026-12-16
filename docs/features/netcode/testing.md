# Netcode: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] The same start state and inputs give bit-identical results (the condition for replay). *(`shared/src/sim.test.ts` › is deterministic)*
- [x] The movement step lands on the floor, is blocked by cover and by trap colliders once synced, and is deterministic. *(`shared/src/movement.test.ts` › ground movement, determinism and traps)*
- [x] Inputs sent through the SDK move the player on the server. *(`server/src/room.test.ts` › inputs move the player)*
- [x] Holding W moves the local player, and the server's position, the prediction and the other browser's copy agree within 0.3 m. *(`e2e/online.spec.ts` › W walks…; headless Edge, software WebGL)*
- [x] A shot sent by one browser is resolved by the server and damages the other player. *(`e2e/online.spec.ts` › shots are decided by the server; `server/src/room.test.ts`)*
- [x] The server refuses shots faster than the fire rate, from a camera far from the player, or with no ammo. *(`server/src/match.test.ts` › refuses shots)*
- [x] Cover between the gun and the target blocks the shot; the shooter is never hit. *(`shared/src/sim.test.ts` › resolveShot)*
- [ ] Rewinding: a shot at where a moving target was drawn hits it. *(not proven: tests shoot still targets)*
- [ ] Play feels fine at 150 ms simulated lag. *(not proven: needs `server.simulateLatency(150)` and people)*
- [ ] Four browsers finish a whole match together (M2 done-when). *(not proven: needs four people, or a long four-client test)*

## Playtest checks
1. `pnpm dev`, two browser windows in one room. Walk one player in circles: the other window shows smooth movement.
2. Run into a blade: the knockback arrives without a visible snap back.
3. Ask a friend on another network to join through a tunnel or a deployed server; shoot each other while strafing.

## History
- 2026-12-17: criteria written.
