# Netcode

**Status:** in progress · **Updated:** 2026-12-17 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

How 2–4 browsers share one match. The server runs the whole game, movement included ([D-006](../../GDD.md#decisions)); each client sends its inputs, predicts its own movement so controls feel instant, and draws everyone else slightly in the past so they move smoothly. Players never notice it when it works. Serves *Chaos over fairness*: nobody can cheat a knockback away.

## Rules
1. The server is the authority for everything: phases, picks, placement, movement, traps, hits, damage and points. Clients send requests; the server checks each one.
2. The server simulates at a fixed **60 Hz** step. Each client sends **one input per step**: forward/back, left/right, facing, jump, crouch.
3. Movement is one shared step function. The server applies it to every player's inputs; the client applies the same function to its own inputs at once (prediction). When the server's answer differs, the client rewinds to it, replays the inputs the server hasn't seen yet, and smooths the difference out.
4. Other players are drawn **80 ms** in the past, interpolated between server snapshots. Jumps of more than **3 m** (spawns, respawns) snap instead of sliding.
5. Players don't block each other; they walk through each other and collide only with the arena and traps.
6. **Shooting:** the client sends its camera position and look direction. The server refuses the shot if the player is dead, reloading, out of ammo, firing faster than the fire rate (with a little slack for jitter), or the camera is too far from the player. Otherwise it resolves the shot against other players' positions rewound to what the shooter saw ([combat](../combat/design.md) rule 7), then tells every client where the tracer went (or, for a beam weapon, where this tick of the beam ended and whom it hit).
7. Traps run only on the server. Clients draw them from the server's item list (exploded mines included) and spin blades by the fight clock.

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| Simulation and input rate | 60 | Hz | — |
| State snapshots to clients | 30 | per s | jittery remote players |
| Remote player delay | 80 | ms | shots that "should have hit" |
| Correction smoothing | 65 | ms | rubber-banding after knockback |
| Teleport snap distance | 3 | m | — |
| Fire-rate slack | 0.1 | s | — |
| Max camera distance from eye for a shot | 6 | m | — |
| Rewind only with an input this recent | 0.25 | s | — |

The rewind cap (200 ms) is a [combat](../combat/design.md) number.

## Edge cases
- A client drawing under 12 fps moves in slow motion: it sends at most 5 inputs per frame (Colyseus Predict's guard against falling ever further behind).
- A client that stopped sending inputs (tab hidden) is shot at live positions, not rewound ones.
- Knockback, launches and respawns come from the server only; the client's prediction is corrected on the next snapshot.

## Open questions
- [ASSUMPTION] Inputs go over WebSocket (reliable). Unreliable inputs (WebTransport) can come later if lag spikes hurt.
- Not yet tested at 150 ms simulated lag (GDD risk).

## History
- 2026-12-17: designed and built (M2).
