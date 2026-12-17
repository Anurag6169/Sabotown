# Sabotown — Architecture

**Updated:** 2026-12-17 · [GDD](GDD.md)

## 1. Stack
| | |
|---|---|
| Engine / framework | three r187 (`three@0.187.0`), React Three Fiber 9.8, drei 10.7, React 19.3 |
| Physics | `@dimforge/rapier3d-compat` 0.21, the same version on server and client (movement must replay identically) |
| Multiplayer | Colyseus 0.18: `@colyseus/core` + `ws-transport` on the server, `@colyseus/schema` 5, `@colyseus/sdk` (with `Predict`) on the client |
| Language | TypeScript 7.0 (strict); the server runs TS directly with `tsx` |
| Build / bundler | Vite 8, pnpm 10 workspace (`client`, `server`, `shared`) |
| Target runtime | Desktop Chrome, Edge, Firefox with WebGL 2; Node 24 for the server |
| Key libraries | zustand 5 (state), leva (dev tweaks), vitest 5, @playwright/test 1.66 |

## 2. Structure
The server runs the match; browsers send inputs and requests, and draw what the server says ([D-006](GDD.md#decisions)).
```
browser                                   server (ArenaRoom, 60 Hz)
 NetDriver ── 1 input / step ────────────▶ inputs queue ─▶ stepMove (shared) per player
 Hud ── start / grab / place / shoot ────▶ messages ─────▶ Match (rules, traps, hits)
 Predict reconciler (own player, stepMove) ◀── state patches (30/s) ── ArenaState
 Predict lerp (other players, 80 ms back)  ◀── feed / shot / error broadcasts
 mirror.ts ─▶ zustand ─▶ HUD, Traps, Avatars
```
```
lobby → pick ⇄ place → fight → score ─┬→ pick (next round)
                                      └→ matchOver → (host) pick
main.tsx → App ─┬─ <Canvas> ─ NetDriver, CameraRig, FightControls, Arena, Traps, Avatars, Placement, Tracers
                └─ Hud (HTML: connect, lobby, match panels)
```
- **Phases:** `server/src/match.ts` makes every transition inside the room's fixed step; clients only show them.
- **Loop:** server: per tick, drain each client's inputs into `stepMove`, then `Match.step()` (traps, deaths, respawns, reloads, timers). Client: per frame, `NetDriver` runs first (`predict.tick`, then one input per due step), then renderers read `predict.value()`.
- **State:** synced state is the Colyseus schema in `server/src/schema.ts`. On the client, per-frame data (positions) is read straight from the decoded instances through `Predict`; rare data (phase, crate, items, roster, scores, own HP and ammo) is copied into zustand by `net/mirror.ts` only when it changed.

## 3. Module map
| Module / folder | Responsibility | Used by features |
|---|---|---|
| `shared/src/constants.ts` | every gameplay and netcode number, named after its design note | all |
| `shared/src/items.ts` | item list and per-trap numbers | [traps](features/traps/design.md) |
| `shared/src/sim.ts` | movement world, trap colliders, rays, `resolveShot` | [netcode](features/netcode/implementation.md), combat, traps |
| `shared/src/movement.ts` | `stepMove` (Titanfall-style movement), `MoveState` | [movement](features/movement/implementation.md), [netcode](features/netcode/implementation.md) |
| `shared/src/characters.ts` | character and hat ids | [characters](features/characters/implementation.md) |
| `shared/src/weapons.ts` | gun table, projectile flight and splash | [weapons](features/weapons/implementation.md) |
| `shared/src/placement.ts` | placement rules, crate roll | traps, round flow |
| `shared/src/trapLogic.ts` | trap hit tests on capsule positions, blade angle | traps |
| `shared/src/scoring.ts` | death points, survival, match end | round flow, combat |
| `shared/src/arena.ts`, `physics.ts` | cover boxes; collision group indices | all |
| `server/src/ArenaRoom.ts` | room code, join/leave, inputs, fixed step, rewind, messages | [lobby](features/lobby/implementation.md), netcode |
| `server/src/match.ts` | all match rules (no sockets; unit-tested) | round flow, traps, combat, lobby |
| `server/src/schema.ts` | synced state and the input schema | netcode |
| `client/src/net/` | connection, prediction, input driver, state mirror | netcode, lobby |
| `client/src/entities/player/` | character models and animation, fight camera, firing | combat, [movement](features/movement/implementation.md), [characters](features/characters/implementation.md) |
| `client/src/systems/input.ts` | keyboard, mouse, pointer lock → mutable `input` | combat |
| `client/src/systems/fightClock.ts` | local fight clock (blade drawing), face centre on spawn | traps, combat |
| `client/src/stores/game.ts` | zustand store: mirrored match state and HUD values | all |
| `client/src/debug/testHook.ts` | `window.__sabotown` in dev builds | tests |

## 4. Cross-cutting conventions
- **Config and tuning:** gameplay numbers live in `shared/src/constants.ts` and `items.ts`, each named after a row in a design note; change the note first. Client-only feel values (camera offset, mouse sensitivity) live in `client/src/config.ts`.
- **The server decides:** the client never changes game state itself; it sends a message and waits for the state. Anything the server and client both compute (movement, placement validity, blade angle) lives in `shared/`.
- **Determinism:** `stepMove` reads only its state and input, and rounds its outputs to float32. Keep Rapier at the same version on both sides; don't let the step read wall-clock time or randomness.
- **Rapier init:** call `RAPIER.init()` once per process or page through one shared promise (`initRapier` on the server, `initSim` on the client). Its own guard only works after a call has finished, and a second concurrent load corrupts every Rapier object made by the first.
- **Hand-kept mirrors:** `client/src/net/types.ts` mirrors `server/src/schema.ts` (the client decodes by reflection). Change both together.
- **Never trust the wire:** every message handler checks types and finiteness; inputs are clamped by `defineInput`'s `sanitize`.
- **Rapier WASM:** initialise once per page (`initSim` shares the promise); a second `RAPIER.init()` corrupts existing objects.
- **Mouse:** locks only during fights (click the canvas); in pick and place the cursor is free for cards and placement.
- **Rendering / UI layering:** the 3D scene is one canvas; the HUD and menus are plain HTML on top.
- **Input:** `KeyboardEvent.code` (physical keys). The mouse turns the view only while the pointer is locked.
- **React Strict Mode:** effects run twice in dev; anything created in an effect is freed in its cleanup, and one-time loads are memoised.

## 5. File layout
```
client/          Vite app (R3F): rendering, input, prediction, HUD
  src/net/       connection, NetDriver, mirror, decoded-state types
  src/scene/     arena, lights, build camera, placement ghost
  src/entities/  player/ (avatars, fight controls), traps/, Tracers.tsx
  src/systems/   input, fire clock, fight clock, time
  src/stores/    zustand
  src/ui/        HUD
  src/debug/     test hook (dev only)
server/          Colyseus server: room, match rules, schema (TS run by tsx)
shared/          constants, items, rules, movement sim (imported as TS source)
e2e/             Playwright tests, two browsers per test
docs/            GDD, feature notes, this file
```

## 6. Performance budget
- 60 FPS on a mid laptop; < 200 draw calls (read `drawCalls` from the test hook).
- No allocations in `useFrame`; tracers are a pool of 16 meshes.
- Device pixel ratio capped at 1.5.
- Network: one small input per client per step (60/s), state patches 30/s.
- Below 12 FPS a client plays in slow motion (Predict sends at most 5 inputs per frame).
- Bundle: 5.9 MB (2.1 MB gzipped), mostly Rapier 0.21's inlined WASM. Revisit before sharing a public link (the non-compat build loads a separate `.wasm`).

## 7. Testing and tooling
- `pnpm test`: vitest in every package: `shared/src/*.test.ts` (rules, movement sim), `server/src/match.test.ts` (match rules without sockets), `server/src/room.test.ts` (real SDK clients against a booted server), `client/src/**/*.test.ts`.
- `pnpm e2e`: Playwright in `e2e/`, two browser contexts per test, installed Edge with software WebGL, 2 workers; fails on any page error or HTTP ≥ 400. Starts the server with `SABOTOWN_DEV=1` and the client, or reuses running ones.
- `pnpm typecheck`: TypeScript across the workspace.
- Test hook (dev only): `window.__sabotown` has `getState()` plus `skipPhase`, `spawnItem`, `teleport`, `unprotect` (server `dev` message, accepted only with `SABOTOWN_DEV=1`), `aimAt`, `worldToScreen`.
- Dev panels: leva (top right; stats toggle) and drei `StatsGl`.

## 8. Build and release
- `pnpm dev`: server on ws://localhost:2567 (dev helpers on) and client on http://localhost:5173. `pnpm dev:server` / `pnpm dev:client` run one side.
- `pnpm build` then `pnpm preview` (port 4173) for the client; `pnpm --filter @sabotown/server start` for the server.
- The client finds the server at `VITE_SERVER_URL`, else `ws://<page host>:2567`. To let friends on the same network play, run the client with `pnpm dev:client --host` (Vite listens only on localhost by default) and have them open `http://<your-ip>:5173`; the server already listens on every interface.
- No deploy target yet.

## 9. Open questions and tech risks
- Not yet played over the internet or under simulated lag (`server.simulateLatency`).
- Remote players are drawn by Predict's lerp and rewound in `snapshot` mode; if shots at moving players feel off, compare against the `reckon` modes.
