import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BLASTER_FIRE_RATE,
  BLASTER_MAGAZINE,
  BLASTER_RANGE,
  EYE_HEIGHT,
  castSolid,
  muzzleOf,
  resolveShot,
  type ShotTarget,
} from '@sabotown/shared';
import { CAMERA_MIN_DISTANCE, CAMERA_OFFSET } from '../../config';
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

export function FightControls() {
  const camera = useThree((s) => s.camera);
  const fire = useMemo(() => createFireClock(), []);

  useFrame(() => {
    const game = useGame.getState();
    const me = net.myPlayer;
    if (!me || !renderedPosition(game.myId, _pos)) return;
    debugView.player.x = _pos.x;
    debugView.player.y = _pos.y;
    debugView.player.z = _pos.z;
    debugView.player.grounded = me.grounded;

    // Outside fights, or while dead, the build camera (scene/CameraRig) owns the camera.
    if (game.phase !== 'fight' || !me.alive) return;

    // Third-person camera over the right shoulder, pulled in when a wall is in the way.
    _eye.copy(_pos);
    _eye.y += EYE_HEIGHT;
    _euler.set(input.pitch, input.yaw, 0);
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
