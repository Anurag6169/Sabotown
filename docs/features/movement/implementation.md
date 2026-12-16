# Movement: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
`stepMove` in `shared/src/movement.ts` is a small state machine (ground, air, slide, wall-run) over a velocity that carries between steps, Quake-style: ground friction plus acceleration toward a wish speed, and air acceleration that never slows you. It runs on the server for every player and on the client for the local player as prediction ([netcode](../netcode/implementation.md)), so it reads only its state and command and rounds every output to float32. Walls for wall-runs and ledges for mantles are found with short Rapier rays against arena and trap colliders (`castSolidHit`); the actual move is Rapier's character controller on the shared mover capsule, and the velocity is clipped to what the controller allowed. Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `shared/src/movement.ts` | `MoveState`, `MoveCommand`, `MoveMode`, `stepMove`, `createMoveState`, `resetMovement`, `MOVE_STATE_FIELDS` |
| `shared/src/sim.ts` | `castSolidHit` (ray with surface normal), the mover capsule and character controller |
| `shared/src/arena.ts` | `COVER`: the 4 m wall-run walls, edge walls and towers |
| `server/src/schema.ts` | movement fields on `Player`; `crouch` on `MoveInput` |
| `server/src/match.ts` | `applyInput`; launches and blast lift set air mode |
| `client/src/net/NetDriver.tsx` | crouch from C or Shift into each input |
| `client/src/entities/player/FightControls.tsx` | camera feel: wall-run tilt, slide drop, speed FOV |
| `client/src/entities/player/Avatars.tsx` | poses from mode and speed (run, tuck, slide, wall-run lean) |

## Data and config
- **Config constants** (`shared/src/constants.ts`, Movement section): every number in the design table. Camera feel numbers are in `client/src/config.ts` (`CAMERA_BASE_FOV`, `CAMERA_SPEED_FOV`, `CAMERA_WALLRUN_ROLL`, `CAMERA_SLIDE_DROP`).
- **Synced state:** all of `MoveState` (18 fields) is on the `Player` schema, so the reconciler can replay from the server's exact state; remote players interpolate `x, y, z, yaw, vx, vz` and read `mode` raw for their pose.

## Deviations from design
- None known.

## History
- 2026-12-17: implemented; replaces M1/M2 walk-and-jump (walk 6 m/s, gravity 9.81).
