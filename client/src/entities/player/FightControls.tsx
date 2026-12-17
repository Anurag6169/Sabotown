import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  EYE_HEIGHT,
  MoveMode,
  weaponsFor,
  pelletVelocity,
  aimPoint,
  castSolid,
  lobVelocity,
  weaponOf,
  horizontalSpeed,
  muzzleOf,
  resolveBeam,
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
import { launchLocalProjectile } from '../Projectiles';
import { showLocalBeam } from '../Beams';
import { renderedPosition } from './Avatars';

// The local player's fight controls: over-the-shoulder camera, firing and reloading.
// Firing sends the camera ray to the server, which decides the hit (server/src/match.ts shoot);
// the tracer drawn here is a local guess so the shot feels instant.

const _pos = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _look = new THREE.Vector3();
const _muzzle = { x: 0, y: 0, z: 0 };
const _aim = { x: 0, y: 0, z: 0 };
const _vel = { x: 0, y: 0, z: 0 };
const _pellet = { x: 0, y: 0, z: 0 };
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
    // Read the tap every frame, before any early return, so a stale click never fires later.
    // On a slow frame a quick click can start and end between two frames; it still fires once.
    const trigger = input.fireHeld || input.fireTapped;
    input.fireTapped = false;
    const game = useGame.getState();
    const me = net.myPlayer;
    if (!me || !renderedPosition(game.myId, _pos)) return;
    debugView.player.x = _pos.x;
    debugView.player.y = _pos.y;
    debugView.player.z = _pos.z;
    debugView.player.grounded = me.grounded;

    // Keys 1–9 pick a gun whenever a swap is allowed (not alive mid-fight; the server checks).
    if (input.weaponKeyQueued) {
      const mine = game.roster.find((r) => r.id === game.myId);
      const w = weaponsFor(mine?.character ?? '')[input.weaponKeyQueued - 1];
      if (w && w.id !== game.weapon && !(game.phase === 'fight' && me.alive)) send('loadout', { weapon: w.id });
      input.weaponKeyQueued = 0;
    }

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
    const weapon = weaponOf(game.weapon);
    if (input.reloadQueued && !game.reloading && game.ammo < weapon.magazine) send('reload');
    input.reloadQueued = false;

    // Fire. The server checks rate and ammo again; this only paces what we send.
    const canFire = trigger && game.locked && !game.reloading;
    const shots = shotsDue(fire, now(), canFire, 1 / weapon.fireRate, game.ammo);
    // A beam is drawn every frame the trigger is held, not only on the ticks the server hears.
    const beaming = weapon.kind === 'beam' && canFire && game.ammo > 0;
    if (shots === 0 && !beaming) return;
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
    muzzleOf(_pos, input.yaw, _muzzle, weapon.muzzle);
    if (weapon.kind === 'beam') {
      // Our beam bends the way the server's tick will (the same shared resolveBeam).
      const shot = resolveBeam(net.sim, game.myId, camera.position, _look, _muzzle, weapon, targets);
      if (shot) showLocalBeam(game.myId, _muzzle, _look, shot.end, shot.hitId);
      return;
    }
    if (weapon.kind === 'projectile') {
      // Our own egg flies at once; the server's launch message claims it (entities/Eggs.tsx).
      aimPoint(net.sim, game.myId, camera.position, _look, weapon.aimRange, targets, _aim);
      lobVelocity(_muzzle, _aim, weapon.speed, weapon.gravity, _vel);
      const n = weapon.pellets ?? 1;
      for (let i = 0; i < shots; i++) {
        for (let k = 0; k < n; k++) {
          pelletVelocity(_vel, k, n, weapon.spread ?? 0, _pellet);
          launchLocalProjectile(game.myId, game.weapon, [_muzzle.x, _muzzle.y, _muzzle.z], [_pellet.x, _pellet.y, _pellet.z]);
        }
      }
      return;
    }
    const shot = resolveShot(net.sim, game.myId, camera.position, _look, _muzzle, weapon.range, targets);
    if (shot) spawnTracer(_muzzle, shot.end);
  });

  return null;
}
