---
name: rapier-physics
description: Sabotown's rules for physics with Rapier and @react-three/rapier. Use when adding or changing rigid bodies, colliders, traps that trigger on contact, the player character controller, bullets/raycasts, knockback, ragdolls, or anything that collides.
---

# Rapier physics for Sabotown

Engine: Rapier (WASM) via `@react-three/rapier`. Check exact API names with the
Context7 MCP before using them; Rapier renames things between versions
(e.g. ray hit `toi` became `timeOfImpact`).

## World setup
- One `<Physics>` at the scene root. Gravity `[0, -9.81, 0]` (1 unit = 1 m).
- Fixed timestep: `timeStep={1/60}` (the default). Do not use `"vary"`: traps and
  netcode need deterministic-ish steps. Keep interpolation on for smooth visuals.
- Toggle `debug` on `<Physics>` from a leva checkbox in dev.

## Body types - pick deliberately
| Thing | Body type |
|---|---|
| Arena floor, walls, static props | `fixed` |
| Placed traps that don't move (mine, wall) | `fixed` + sensor collider |
| Moving traps (spinning blade, piston) | `kinematicPosition`, driven in `useFrame` |
| Barrels, crates, debris, ragdoll parts | `dynamic` |
| Player | `kinematicPosition` + Rapier character controller |

## Collision groups
Defined once in `shared/physics.ts` and used everywhere via `interactionGroups`:
```
0 ARENA   1 PLAYER   2 TRAP   3 PROJECTILE   4 DEBRIS   5 TRAP_SENSOR
```
- Projectiles ignore other projectiles.
- Debris doesn't block players' movement checks if it makes the game janky - decide per prop.
- Trap sensors only detect PLAYER (and DEBRIS if the trap should be set off by objects).

## Traps trigger with geometry, not sensors (D-004)
- Trap hits are pure functions in `shared/src/trapLogic.ts` on capsule centres, run once per
  fixed step by `client/src/systems/trapRuntime.ts`. Don't use Rapier sensors for them:
  Rapier doesn't report kinematic (players) vs fixed (traps) sensor contacts by default, and
  the same functions must run on the server in M2. Unit-test each new hit test.
- Give traps a solid collider only where they should block movement (blade post, pad top).
- Read the other body's identity from `userData` (`BodyTag` in `shared/src/physics.ts`, e.g. `{ kind: 'fighter', id }`).
- In multiplayer, trigger handling runs on the **server**; the client only plays effects.

## Player movement
- Use the Rapier kinematic character controller
  (`world.createCharacterController(0.01)`, `computeColliderMovement`, `computedMovement`)
  or `ecctrl`. Enable autostep and snap-to-ground; set max slope ~45°.
- Knockback/launch: keep a velocity vector on the player and add impulses to it; the
  controller applies it each frame with gravity.

## Shooting
- Hitscan guns: raycast with `world.castRay(ray, maxDist, true, ...)` from the camera,
  excluding the shooter's own collider. Never use `THREE.Raycaster` against meshes for hits.
- Slow projectiles (rockets, grenades): `dynamic` bodies with `ccd` enabled so they
  don't tunnel through thin walls. Pool them.

## Performance
- Prefer primitive colliders (cuboid, ball, capsule). Use `hull` for odd props;
  `trimesh` only for the static arena mesh.
- Put physics bodies to sleep (default) and don't wake everything every frame.
- Cap dynamic debris count; despawn oldest first.

## Checklist
- [ ] Correct body type from the table
- [ ] Collision groups from `shared/physics.ts`
- [ ] `userData` set so contacts can identify bodies
- [ ] Fast objects have `ccd`
- [ ] Logic that decides damage is server-side once multiplayer exists
