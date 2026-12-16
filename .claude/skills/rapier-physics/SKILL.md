---
name: rapier-physics
description: Sabotown's rules for physics with Rapier (rapier3d-compat, shared by server and client). Use when adding or changing colliders, trap hit tests, player movement or the character controller, knockback, launches, shooting rays, or anything that collides.
---

# Rapier physics for Sabotown

Engine: `@dimforge/rapier3d-compat` **0.21**, used directly (no `@react-three/rapier`).
The same version runs on the server and in the browser; keep them in lockstep, because
client prediction replays the server's movement and must get the same answer.
Check exact API names with the Context7 MCP or the package's `dist/*.d.ts`; Rapier renames
things between versions (ray hit `toi` became `timeOfImpact`).

## Where physics lives
- `shared/src/sim.ts` owns the physics world: `createSimWorld(RAPIER)` builds the arena floor,
  cover and one **mover** capsule; `syncTraps(sim, items)` adds and removes trap colliders.
  The server has one world per room; each browser has one for prediction, camera and aim rays.
- The Rapier module is passed in (`createSimWorld(RAPIER)`), never imported at runtime by
  `shared/`, so the same file loads in Node and Vite.
- Call `RAPIER.init()` once per process or page and share the promise (`initSim` in
  `client/src/net/connection.ts`, `initRapier` in `server/src/ArenaRoom.ts`). Rapier's own
  guard only skips work after an earlier call has *finished*: two overlapping calls (Strict
  Mode, two rooms created at once) both load the WASM, and every existing object starts
  failing with "memory access out of bounds", "recursive use" or "attempted to take
  ownership of Rust value while it was borrowed".
- The client draws with three.js meshes only; it has no rigid bodies.

## Player movement: one shared step
- `stepMove(sim, state, cmd, dt)` in `shared/src/movement.ts` moves one player: Titanfall-style
  modes (ground, air, slide, wall-run) over a velocity that carries between steps, then the
  mover capsule is placed at the player, moved with `computeColliderMovement` and read back.
  Gravity is 20 m/s² (not 9.81) for snappy jumps; see docs/features/movement/design.md.
- Wall-run walls and mantle ledges are found with short side/forward rays
  (`castSolidHit`, which also returns the surface normal) against arena and trap colliders.
- It must stay a pure function of (state, input): no time, no randomness, no other players.
  Outputs are rounded to float32 (the wire precision). Prove changes with the determinism
  test in `shared/src/movement.test.ts`. Never let NaN reach Rapier (it panics and poisons the
  whole WASM instance, so every room on the server breaks).
- New `MoveState` fields must be added to the `Player` schema, `MOVE_STATE_FIELDS` and
  `resetMovement`, or prediction will replay from a stale value.
- Players don't collide with each other (D-008): the controller's filter sees ARENA and TRAP only.
- Knockback (`kx`, `kz`) and launches (`vy`) are set by the server; the client's
  reconciler adopts them from the next snapshot. Don't apply them on the client.

## Collision groups
Indices in `shared/src/physics.ts`; masks built with `interactionGroups()` in `sim.ts`:
```
0 ARENA   1 PLAYER   2 TRAP   3 PROJECTILE   4 DEBRIS   5 TRAP_SENSOR
```
- Movement filter: membership PLAYER, sees ARENA + TRAP.
- Ray filter (`SOLID_FILTER`): membership PROJECTILE, sees ARENA + TRAP.

## Traps trigger with geometry, not sensors (D-004)
- Trap hits are pure functions in `shared/src/trapLogic.ts` on capsule centres, run once per
  server tick by `Match.stepTraps()` (`server/src/match.ts`). Unit-test each new hit test.
- Give a trap a solid collider (in `trapColliders` in `sim.ts`) only where it should block
  movement (blade post, pad top). Both server and clients get it through `syncTraps`.
- Clients only draw traps and effects.

## Shooting
- Hitscan is `resolveShot` in `sim.ts`: camera ray, then muzzle ray, against arena/trap
  colliders (`castSolid`) and players as exact capsules (`rayCapsule`). Players are not in
  the Rapier world, so lag compensation can test rewound positions.
- The server decides hits; the client's `resolveShot` only places its own tracer.
- Never use `THREE.Raycaster` against meshes for hits.
- Future slow projectiles (rockets, grenades): simulate on the server; give them `ccd`
  if they become Rapier bodies.

## Performance
- Primitive colliders only (cuboid, cylinder, capsule).
- `syncTraps` calls `world.step()` so scene queries see changes; with no bodies it is cheap.
  Don't add per-tick steps of a world full of bodies without measuring.

## Checklist
- [ ] Collider added in `shared/src/sim.ts`, so server and client worlds match
- [ ] Collision groups from `shared/src/physics.ts`
- [ ] `stepMove` still deterministic (`pnpm test` in `shared/`, `movement.test.ts`)
- [ ] Logic that decides damage or knockback runs on the server
