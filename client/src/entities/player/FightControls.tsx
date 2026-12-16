import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BLASTER_FIRE_RATE,
  BLASTER_MAGAZINE,
  BLASTER_RANGE,
  EYE_HEIGHT,
  MoveMode,
  castSolid,
  horizontalSpeed,
  muzzleOf,
  resolveShot,
  type ShotTarget,
} from '@sabotown/shared';
import {
  CAMERA_BASE_FOV,
  CAMERA_MIN_DISTANCE,
  CAMERA_OFFSET,
  CAMERA_SLIDE_DROP,
  CAMERA_SPEED_FOV,
  CAMERA_WALLRUN_ROLL,
} from '../../config';
import { net, send } from '../../net/connection';
import { createFireClock, shotsDue } from '../../systems/fireClock';
import { input } from '../../systems/input';
import { now } from '../../systems/time';
import { useGame } from '../../stores/game';
import { debugView } from '../../debug/testHook';
import { spawnTracer } from '../Tracers';
import { renderedPosition } from './Avatars';

// The local player's fight controls: over-the-shoulder camera, firing and reloading.
// Firing sends the camera ray to the server, which decides the hit (server/src/match.ts shoot);
// the tracer drawn here is a local guess so the shot feels instant.

const _pos = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _look = new THREE.Vector3();
const _muzzle = { x: 0, y: 0, z: 0 };
const _other = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const targets: ShotTarget[] = [];

/** Smoothed camera feel: roll on wall-runs, eye drop on slides, FOV kick with speed. */
const feel = { roll: 0, drop: 0, fov: CAMERA_BASE_FOV };
/** Frame-rate independent approach of `current` to `target` at `rate` per second. */
const approach = (current: number, target: number, rate: number, dt: number) =>
  target + (current - target) * Math.exp(-rate * dt);

export function FightControls() {
  const camera = useThree((s) => s.camera);
  const fire = useMemo(() => createFireClock(), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const game = useGame.getState();
    const me = net.myPlayer;
    if (!me || !renderedPosition(game.myId, _pos)) return;
    debugView.player.x = _pos.x;
    debugView.player.y = _pos.y;
    debugView.player.z = _pos.z;
    debugView.player.grounded = me.grounded;

    // Outside fights, or while dead, the build camera (scene/CameraRig) owns the camera.
    if (game.phase !== 'fight' || !me.alive) return;

    // Movement feel (docs/features/movement/design.md): tilt away from a wall you run on,
    // duck on slides, widen the view as you speed up.
    const rightX = Math.cos(input.yaw);
    const rightZ = -Math.sin(input.yaw);
    const wallSide = me.mode === MoveMode.WALLRUN ? me.wallNx * rightX + me.wallNz * rightZ : 0;
    feel.roll = approach(feel.roll, -wallSide * CAMERA_WALLRUN_ROLL, 10, dt);
    feel.drop = approach(feel.drop, me.mode === MoveMode.SLIDE ? CAMERA_SLIDE_DROP : 0, 14, dt);
    const speedT = Math.min(1, Math.max(0, (horizontalSpeed(me) - 7) / 9));
    feel.fov = approach(feel.fov, CAMERA_BASE_FOV + speedT * CAMERA_SPEED_FOV, 6, dt);
    const cam = camera as THREE.PerspectiveCamera;
    if (Math.abs(cam.fov - feel.fov) > 0.01) {
      cam.fov = feel.fov;
      cam.updateProjectionMatrix();
    }

    // Third-person camera over the right shoulder, pulled in when a wall is in the way.
    _eye.copy(_pos);
    _eye.y += EYE_HEIGHT - feel.drop;
    _euler.set(input.pitch, input.yaw, feel.roll);
    camera.quaternion.setFromEuler(_euler);
    _camDir.set(CAMERA_OFFSET[0], CAMERA_OFFSET[1], CAMERA_OFFSET[2]).applyQuaternion(camera.quaternion);
    const maxDistance = _camDir.length();
    _camDir.divideScalar(maxDistance);
    const wall = net.sim ? castSolid(net.sim, _eye, _camDir, maxDistance) : maxDistance;
    const distance = wall < maxDistance ? Math.max(CAMERA_MIN_DISTANCE, wall - 0.2) : maxDistance;
    camera.position.copy(_eye).addScaledVector(_camDir, distance);
    camera.updateMatrixWorld();

    // Reload: R, or automatically when empty (the server does the same).
    if (input.reloadQueued && !game.reloading && game.ammo < BLASTER_MAGAZINE) send('reload');
    input.reloadQueued = false;

    // Fire. The server checks rate and ammo again; this only paces what we send.
    const canFire = input.fireHeld && game.locked && !game.reloading;
    const shots = shotsDue(fire, now(), canFire, 1 / BLASTER_FIRE_RATE, game.ammo);
    if (shots === 0) return;
    camera.getWorldDirection(_look);
    for (let i = 0; i < shots; i++) {
      send('shoot', { cx: camera.position.x, cy: camera.position.y, cz: camera.position.z, dx: _look.x, dy: _look.y, dz: _look.z });
    }
    if (!net.sim) return;
    targets.length = 0;
    for (const id of net.players.keys()) {
      if (id === game.myId || !net.players.get(id)?.alive || !renderedPosition(id, _other)) continue;
      targets.push({ id, x: _other.x, y: _other.y, z: _other.z });
    }
    const shot = resolveShot(net.sim, game.myId, camera.position, _look, muzzleOf(_pos, input.yaw, _muzzle), BLASTER_RANGE, targets);
    if (shot) spawnTracer(_muzzle, shot.end);
  });

  return null;
}
