# Sabotown — Architecture

**Updated:** 2026-12-17 · [GDD](GDD.md)

## 1. Stack
| | |
|---|---|
| Engine / framework | three r187 (`three@0.187.0`), React Three Fiber 9.8, drei 10.7, React 19.3 |
| Physics | Rapier via `@react-three/rapier` 2.2 (`@dimforge/rapier3d-compat` 0.19) |
| Language | TypeScript 7.0 (strict) |
| Build / bundler | Vite 8, pnpm 10 workspace |
| Target runtime | Desktop Chrome, Edge, Firefox with WebGL 2 |
| Key libraries | zustand 5 (state), leva (dev tweaks), vitest 5, @playwright/test 1.66 |
| Multiplayer | Colyseus, from M2 (not in the repo yet) |

## 2. Structure
M1 is single-player and has no phases yet: the scene is a sandbox (arena, player, dummies).
```
main.tsx → App ─┬─ <Canvas> ─ Physics ─ Arena, Player, Dummies
                │            └ Tracers (pooled meshes)
                └─ Hud (HTML overlay)
```
- **Loop:** movement runs on Rapier's fixed 1/60 s step (`useBeforePhysicsStep`); camera, gun, death and respawn run per rendered frame (`useFrame`).
- **State:** per-frame data (positions, velocities, dummy HP) lives in mutable objects (`systems/dummyRegistry.ts`, refs, `debugView`). Rare events (ammo, HP, score, kill feed) go through the zustand store `stores/game.ts`, which the HUD renders.

## 3. Module map
| Module / folder | Responsibility | Used by features |
|---|---|---|
| `shared/src/constants.ts` | every gameplay number, named after its design note | all |
| `shared/src/items.ts` | item list and per-trap numbers | [traps](features/traps/design.md) |
| `shared/src/physics.ts` | collision group indices, `BodyTag` stored in rigid body `userData` | all |
| `client/src/systems/mover.ts` | kinematic character controller step: walk, gravity, knockback | [combat](features/combat/implementation.md) |
| `client/src/systems/input.ts` | keyboard, mouse, pointer lock → mutable `input` | combat |
| `client/src/systems/time.ts` | `now()`, the one clock for all timers | all |
| `client/src/stores/game.ts` | zustand store for HUD-visible state | combat, HUD |
| `client/src/debug/testHook.ts` | `window.__sabotown.getState()` in dev builds | tests |

## 4. Cross-cutting conventions
- **Config and tuning:** gameplay numbers live in `shared/src/constants.ts` and `items.ts`, each named after a row in a design note; change the note first. Client-only feel values (camera offset, mouse sensitivity) live in `client/src/config.ts`.
- **Physics identity:** every rigid body sets `userData` to a `BodyTag` (`arena`, `player`, `dummy`), so ray hits and contacts can tell what they touched.
- **Rendering / UI layering:** the 3D scene is one canvas; the HUD and menus are plain HTML on top.
- **Input:** `KeyboardEvent.code` (physical keys). The mouse turns the view only while the pointer is locked; a click on the canvas locks it.
- **React Strict Mode:** anything with a cleanup is created in the same effect that frees it (`useCharacterController`).

## 5. File layout
```
client/          Vite app (R3F)
  src/scene/     arena, lights
  src/entities/  player/, dummy/, Tracers.tsx
  src/systems/   input, movement, shooting, fire clock, dummy registry, time
  src/stores/    zustand
  src/ui/        HUD
  src/debug/     test hook (dev only)
shared/          constants, items, physics tags (imported as TS source)
e2e/             Playwright smoke tests
docs/            GDD, feature notes, this file
```

## 6. Performance budget
- 60 FPS on a mid laptop; < 200 draw calls (read `drawCalls` from the test hook).
- No allocations in `useFrame` or physics callbacks; tracers are a pool of 16 meshes.
- Device pixel ratio capped at 1.5.
- Bundle: 3.6 MB (1.2 MB gzipped), mostly Rapier's inlined WASM. Revisit before sharing a public link.

## 7. Testing and tooling
- `pnpm test`: vitest unit tests (`client/src/**/*.test.ts`).
- `pnpm e2e`: Playwright smoke tests in `e2e/`, run in the installed Edge with software WebGL; they fail on any page error or HTTP ≥ 400.
- `pnpm typecheck`: TypeScript across the workspace.
- Dev panels: leva (top right; physics debug view, stats toggle) and drei `StatsGl`.

## 8. Build and release
- `pnpm dev`: client at http://localhost:5173.
- `pnpm build` then `pnpm preview` (port 4173).
- No deploy target yet.

## 9. Open questions and tech risks
- Hits are decided on the client in M1. In M2, `systems/shooting.ts` moves to the server and the client only draws tracers.
