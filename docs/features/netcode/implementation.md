# Netcode: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
Colyseus 0.18 on both ends. The server room declares a flat `MoveInput` schema (`defineInput`) and a 60 Hz `setFixedTimestep` that drains each client's input queue into `stepMove`, then runs traps, life and phase timers. The client uses Colyseus `Predict`: a `reconciler` for the local player whose step is the same `stepMove`, and `lerp` attachments for everyone else. Lag compensation is Colyseus `allowRewindState` on players' `x, y, z`.

`stepMove` (`shared/src/movement.ts`, see [movement](../movement/implementation.md)) runs on `@dimforge/rapier3d-compat` 0.21 on both sides, in a world built from the same data (arena, cover, trap colliders). One capsule collider, the *mover*, is placed at a player's position, moved by Rapier's character controller and read back, so every player's step is the same pure function of (state, input). Outputs are rounded to float32, the wire precision, so the server keeps simulating from exactly what clients receive and replays match bit for bit. Hitscan against players is exact ray-vs-capsule math on rewound positions; only arena and trap colliders are in the Rapier world.

Rejected: client-authoritative movement (cheap, but knockback is the game and the server must own it); Colyseus `SimReconciler` over a whole Rapier world (more than a per-player step needs).

## Code map
| File / module | Role in this feature |
|---|---|
| `shared/src/sim.ts` | `createSimWorld`, `syncTraps`, `castSolid`, `castSolidHit`, `rayCapsule`, `resolveShot`, `muzzleOf` |
| `shared/src/movement.ts` | `stepMove`, `MoveState`, `MOVE_STATE_FIELDS` (the reconciler's fields) |
| `server/src/schema.ts` | `ArenaState`, `Player`, `CrateSlot`, `Item`, `MoveInput` (Schema 5 `schema()` / `t.*`) |
| `server/src/ArenaRoom.ts` | inputs, fixed step, rewind, messages (`start`, `grab`, `place`, `shoot`, `reload`, `dev`), broadcasts (`feed`, `shot`, `error`) |
| `server/src/match.ts` | all match rules, no sockets (unit-tested) |
| `server/src/app.ts`, `index.ts` | server definition (tests boot it) and `listen` on :2567 |
| `client/src/net/connection.ts` | SDK client, `Predict` + reconciler + remote attachments, message handlers, the local sim world (`initSim`) |
| `client/src/net/NetDriver.tsx` | per frame: `predict.tick()`, then one input per due step |
| `client/src/net/mirror.ts`, `types.ts` | copy rare state into zustand only when it changed; shapes of the decoded state |
| `client/src/entities/player/Avatars.tsx` | draws every player from `predict.value()` |
| `client/src/entities/player/FightControls.tsx` | camera, fire (`shoot` message + local tracer, egg or beam guess), reload |

## Data and config
- **Config constants:** `TICK_RATE`, `PATCH_RATE`, `SHOT_ORIGIN_TOLERANCE`, `LAG_COMP_CAP_MS` (`shared/src/constants.ts`); `REMOTE_DELAY_MS`, `SNAP_M`, `smoothMs: 65` (`client/src/net/connection.ts`); `FRESH_INPUT_S` (`server/src/ArenaRoom.ts`); `FIRE_SLACK_S` (`server/src/match.ts`).
- **Server URL:** `VITE_SERVER_URL`, else `ws://<page host>:2567`.
- **Dev helpers:** the `dev` message (skip phase, teleport, spawn item, unprotect) works only when the server has `SABOTOWN_DEV=1` (`pnpm dev` sets it via `server/dev.env`).
- **Persistence:** none.

## Deviations from design
- Rule 6's tracer: the shooter's own tracer is a local guess, drawn before the server answers; everyone else draws the server's.

## History
- 2026-12-17: implemented (M2).
