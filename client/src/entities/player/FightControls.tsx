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
  AIM_EASE_S,
  CAMERA_BASE_FOV,
  CAMERA_MIN_DISTANCE,
  CAMERA_OFFSET,
  CAMERA_SLIDE_DROP,
  CAMERA_SPEED_FOV,
  CAMERA_WALLRUN_ROLL,
} from '../../config';
import { net, send } from '../../net/connection';
import { createFireClock, shotsDue } from '../../systems/fireClock';
import { markFired } from '../../systems/fireEvents';
import { input } from '../../systems/input';
import { now } from '../../systems/time';
import { aimProfile, aimView, createKick, easeAim, kickFire, resetKick, setAimHud, stepKick, zoomedFov } from '../../systems/aim';
import { useGame } from '../../stores/game';
import { debugView } from '../../debug/testHook';
import { spawnTracer } from '../Tracers';
import { launchLocalProjectile } from '../Projectiles';
import { showLocalBeam } from '../Beams';
import { drawAimArc, hideAimArc, lastArc } from '../AimArc';
import { renderedPosition } from './Avatars';

// The local player's fight controls: over-the-shoulder camera, scope-in (right mouse), firing
// and reloading. Firing sends the camera ray to the server, which decides the hit
// (server/src/match.ts shoot); the tracer drawn here is a local guess so the shot feels instant.
// The camera kick on firing is visual only: shots and the throw arc use the crosshair ray
// without it.

const _pos = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _look = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camQuat = new THREE.Quaternion();
const _kickQuat = new THREE.Quaternion();
const _muzzle = { x: 0, y: 0, z: 0 };
const _aim = { x: 0, y: 0, z: 0 };
const _vel = { x: 0, y: 0, z: 0 };
const _pellet = { x: 0, y: 0, z: 0 };
const _other = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _kickEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const targets: ShotTarget[] = [];

/** Smoothed camera feel: roll on wall-runs, eye drop on slides, FOV kick with speed, scope blend. */
const feel = { roll: 0, drop: 0, fov: CAMERA_BASE_FOV, aim: 0, fighting: false };
const kick = createKick();
/** Frame-rate independent approach of `current` to `target` at `rate` per second. */
const approach = (current: number, target: number, rate: number, dt: number) =>
  target + (current - target) * Math.exp(-rate * dt);

/** Leaves the fight camera: no scope, no kick, the normal field of view for the build camera. */
function endFightCamera(camera: THREE.PerspectiveCamera) {
  input.aimHeld = false;
  input.aiming = false;
  input.lookScale = 1;
  hideAimArc();
  setAimHud(false, false);
  if (!feel.fighting) return;
  feel.fighting = false;
  feel.aim = 0;
  feel.fov = CAMERA_BASE_FOV;
  aimView.blend = 0;
  resetKick(kick);
  camera.fov = CAMERA_BASE_FOV;
  camera.updateProjectionMatrix();
}

/** Other living players where this page draws them: what shots and throws can strike. */
function collectTargets(myId: string) {
  targets.length = 0;
  for (const id of net.players.keys()) {
    if (id === myId || !net.players.get(id)?.alive || !renderedPosition(id, _other)) continue;
    targets.push({ id, x: _other.x, y: _other.y, z: _other.z });
  }
}

export function FightControls() {
  const camera = useThree((s) => s.camera);
  const fire = useMemo(() => createFireClock(), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const cam = camera as THREE.PerspectiveCamera;
    // Read the tap every frame, before any early return, so a stale click never fires later.
    // On a slow frame a quick click can start and end between two frames; it still fires once.
    const trigger = input.fireHeld || input.fireTapped;
    input.fireTapped = false;
    const game = useGame.getState();
    const me = net.myPlayer;
    if (!me || !renderedPosition(game.myId, _pos)) {
      endFightCamera(cam);
      return;
    }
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
    if (game.phase !== 'fight' || !me.alive) {
      endFightCamera(cam);
      return;
    }
    feel.fighting = true;
    const weapon = weaponOf(game.weapon);
    const profile = aimProfile(weapon);

    // Scope in while the right button is held (input.ts), eased over AIM_EASE_S.
    input.aiming = input.aimHeld && game.locked;
    feel.aim = Math.min(1, Math.max(0, feel.aim + (input.aiming ? dt : -dt) / AIM_EASE_S));
    const aimE = easeAim(feel.aim);
    aimView.blend = aimE;

    // Movement feel (docs/features/movement/design.md): tilt away from a wall you run on,
    // duck on slides, widen the view as you speed up (not while scoped).
    const rightX = Math.cos(input.yaw);
    const rightZ = -Math.sin(input.yaw);
    const wallSide = me.mode === MoveMode.WALLRUN ? me.wallNx * rightX + me.wallNz * rightZ : 0;
    feel.roll = approach(feel.roll, -wallSide * CAMERA_WALLRUN_ROLL * (1 - aimE * 0.6), 10, dt);
    feel.drop = approach(feel.drop, me.mode === MoveMode.SLIDE ? CAMERA_SLIDE_DROP : 0, 14, dt);
    const speedT = Math.min(1, Math.max(0, (horizontalSpeed(me) - 7) / 9));
    feel.fov = approach(feel.fov, CAMERA_BASE_FOV + speedT * CAMERA_SPEED_FOV * (1 - aimE), 6, dt);
    // Zoom by magnification; mouse look slows by the same factor so the crosshair crosses
    // targets on screen at the same speed (fps-shooter skill: ADS sensitivity).
    const mag = 1 + (profile.zoom - 1) * aimE;
    input.lookScale = 1 / mag;
    const fov = zoomedFov(feel.fov, mag);
    aimView.fov = fov;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }

    // Third-person camera over the right shoulder (in tighter when scoped), pulled in when a
    // wall is in the way. _camPos/_camQuat are the crosshair's camera: shots use these.
    _eye.copy(_pos);
    _eye.y += EYE_HEIGHT - feel.drop;
    _euler.set(input.pitch, input.yaw, feel.roll);
    _camQuat.setFromEuler(_euler);
    const off = aimView.offset;
    for (let i = 0; i < 3; i++) off[i] = CAMERA_OFFSET[i]! + (profile.offset[i]! - CAMERA_OFFSET[i]!) * aimE;
    _camDir.set(off[0], off[1], off[2]).applyQuaternion(_camQuat);
    const maxDistance = _camDir.length();
    _camDir.divideScalar(maxDistance);
    const wall = net.sim ? castSolid(net.sim, _eye, _camDir, maxDistance) : maxDistance;
    const distance = wall < maxDistance ? Math.max(CAMERA_MIN_DISTANCE, wall - 0.2) : maxDistance;
    _camPos.copy(_eye).addScaledVector(_camDir, distance);
    _look.set(0, 0, -1).applyQuaternion(_camQuat);

    // Reload: R, or automatically when empty (the server does the same).
    if (input.reloadQueued && !game.reloading && game.ammo < weapon.magazine) send('reload');
    input.reloadQueued = false;

    // Fire. The server checks rate and ammo again; this only paces what we send.
    const canFire = trigger && game.locked && !game.reloading;
    const shots = shotsDue(fire, now(), canFire, 1 / weapon.fireRate, game.ammo);
    // A beam is drawn every frame the trigger is held, not only on the ticks the server hears.
    const beaming = weapon.kind === 'beam' && canFire && game.ammo > 0;
    const arc = weapon.kind === 'projectile' && aimE > 0.01 && !!net.sim;
    for (let i = 0; i < shots; i++) {
      send('shoot', { cx: _camPos.x, cy: _camPos.y, cz: _camPos.z, dx: _look.x, dy: _look.y, dz: _look.z });
    }
    if (shots > 0) {
      markFired(game.myId, game.weapon); // our avatar throws or recoils at once
      kickFire(kick, weapon.kind, shots, input.lookScale);
    }
    if ((shots > 0 || beaming || arc) && net.sim) {
      collectTargets(game.myId);
      muzzleOf(_pos, input.yaw, _muzzle, weapon.muzzle);
      if (weapon.kind === 'beam') {
        // Our beam bends the way the server's tick will (the same shared resolveBeam).
        const shot = resolveBeam(net.sim, game.myId, _camPos, _look, _muzzle, weapon, targets);
        if (shot) showLocalBeam(game.myId, _muzzle, _look, shot.end, shot.hitId);
      } else if (weapon.kind === 'projectile') {
        // Our own egg flies at once; the server's launch message claims it (entities/Projectiles.tsx).
        aimPoint(net.sim, game.myId, _camPos, _look, weapon.aimRange, targets, _aim);
        lobVelocity(_muzzle, _aim, weapon.speed, weapon.gravity, _vel);
        const n = weapon.pellets ?? 1;
        for (let i = 0; i < shots; i++) {
          for (let k = 0; k < n; k++) {
            pelletVelocity(_vel, k, n, weapon.spread ?? 0, _pellet);
            launchLocalProjectile(game.myId, game.weapon, [_muzzle.x, _muzzle.y, _muzzle.z], [_pellet.x, _pellet.y, _pellet.z]);
          }
        }
        // Scoped: show where this throw would go, predicted with the server's own step.
        if (arc) {
          drawAimArc({
            sim: net.sim,
            weapon,
            ownerId: game.myId,
            muzzle: _muzzle,
            velocity: _vel,
            targets,
            camera: _camPos,
            time: now(),
            blend: aimE,
            dim: game.reloading,
          });
        }
      } else if (shots > 0) {
        const shot = resolveShot(net.sim, game.myId, _camPos, _look, _muzzle, weapon.range, targets);
        if (shot) spawnTracer(_muzzle, shot.end);
      }
    }
    if (!arc) hideAimArc();
    setAimHud(input.aiming, arc && input.aiming && lastArc.visible && lastArc.playerId !== null);

    // The drawn camera: the crosshair camera plus the kick, which springs back to rest.
    stepKick(kick, dt);
    _kickEuler.set(kick.pitch, 0, kick.roll);
    camera.quaternion.copy(_camQuat).multiply(_kickQuat.setFromEuler(_kickEuler));
    camera.position.copy(_camPos).addScaledVector(_look, kick.push);
    camera.updateMatrixWorld();
  });

  return null;
}
