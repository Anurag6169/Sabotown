import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  CapsuleCollider,
  RigidBody,
  interactionGroups,
  useBeforePhysicsStep,
  useRapier,
  type RapierCollider,
  type RapierRigidBody,
} from '@react-three/rapier';
import * as THREE from 'three';
import {
  BLASTER_FIRE_RATE,
  BLASTER_MAGAZINE,
  BLASTER_RELOAD_S,
  CollisionGroup,
  JUMP_VELOCITY,
  KILL_PLANE_Y,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  RESPAWN_DELAY_S,
  SPAWN_POINTS,
  WALK_SPEED,
  type BodyTag,
} from '@sabotown/shared';
import { CAMERA_MIN_DISTANCE, CAMERA_OFFSET, EYE_HEIGHT, MUZZLE_OFFSET } from '../../config';
import { input } from '../../systems/input';
import { createMover, stepMover, teleport, useCharacterController } from '../../systems/mover';
import { createFireClock, shotsDue } from '../../systems/fireClock';
import { fireShot } from '../../systems/shooting';
import { now } from '../../systems/time';
import { useGame } from '../../stores/game';
import { debugView } from '../../debug/testHook';

const HALF_HEIGHT = PLAYER_HEIGHT / 2 - PLAYER_RADIUS;
const SPAWN = SPAWN_POINTS[0] ?? [0, 1, 0];
/** Yaw that faces the arena centre from a spawn point (forward is -Z at yaw 0). */
const yawTowardCentre = (p: readonly [number, number, number]) => Math.atan2(p[0], p[2]);
const playerTag: BodyTag = { kind: 'player', id: 'local' };
const playerGroups = interactionGroups(CollisionGroup.PLAYER);

// Scratch objects, reused every frame (no allocations in the loop).
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _wish = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export function Player() {
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<RapierCollider>(null);
  const visual = useRef<THREE.Group>(null);
  const rapierCtx = useRapier();
  const { world, rapier } = rapierCtx;
  const camera = useThree((s) => s.camera);

  const sim = useMemo(
    () => ({ mover: createMover(), fire: createFireClock(), reloadEndsAt: 0, respawnAt: 0 }),
    [],
  );
  const controller = useCharacterController();
  const camRay = useMemo(() => new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }), [rapier]);

  useEffect(() => {
    input.yaw = yawTowardCentre(SPAWN);
    useGame.getState().setReady();
  }, []);

  // Movement runs on the fixed physics step.
  useBeforePhysicsStep((w) => {
    const b = body.current;
    const c = collider.current;
    if (!b || !c || !controller.current || sim.respawnAt) return;

    _forward.set(-Math.sin(input.yaw), 0, -Math.cos(input.yaw));
    _right.set(Math.cos(input.yaw), 0, -Math.sin(input.yaw));
    _wish.set(0, 0, 0);
    if (input.isDown('KeyW')) _wish.add(_forward);
    if (input.isDown('KeyS')) _wish.sub(_forward);
    if (input.isDown('KeyD')) _wish.add(_right);
    if (input.isDown('KeyA')) _wish.sub(_right);
    if (_wish.lengthSq() > 0) _wish.normalize().multiplyScalar(WALK_SPEED);

    if (input.jumpQueued && sim.mover.grounded) sim.mover.vy = JUMP_VELOCITY;
    input.jumpQueued = false;

    stepMover(controller.current, b, c, sim.mover, _wish, w.timestep);
  });

  // Camera, death, respawn and the gun run every rendered frame.
  useFrame(() => {
    const b = body.current;
    const v = visual.current;
    if (!b || !v) return;
    const t = now();
    const game = useGame.getState();

    // Death and respawn
    const pos = b.translation();
    if (!sim.respawnAt && pos.y < KILL_PLANE_Y) {
      sim.respawnAt = t + RESPAWN_DELAY_S;
      game.playerDied('fell off the arena');
    }
    if (sim.respawnAt && t >= sim.respawnAt) {
      sim.respawnAt = 0;
      teleport(b, sim.mover, SPAWN);
      input.yaw = yawTowardCentre(SPAWN);
      game.playerRespawned();
    }
    debugView.player.x = pos.x;
    debugView.player.y = pos.y;
    debugView.player.z = pos.z;
    debugView.player.grounded = sim.mover.grounded;

    // Third-person camera over the right shoulder, pulled in when a wall is in the way.
    v.rotation.y = input.yaw;
    v.getWorldPosition(_eye);
    _eye.y += EYE_HEIGHT;
    _euler.set(input.pitch, input.yaw, 0);
    camera.quaternion.setFromEuler(_euler);
    _camDir.set(CAMERA_OFFSET[0], CAMERA_OFFSET[1], CAMERA_OFFSET[2]).applyQuaternion(camera.quaternion);
    const maxDistance = _camDir.length();
    _camDir.divideScalar(maxDistance);
    camRay.origin.x = _eye.x;
    camRay.origin.y = _eye.y;
    camRay.origin.z = _eye.z;
    camRay.dir.x = _camDir.x;
    camRay.dir.y = _camDir.y;
    camRay.dir.z = _camDir.z;
    const wallHit = world.castRay(camRay, maxDistance, true, undefined, undefined, undefined, b);
    const distance = wallHit ? Math.max(CAMERA_MIN_DISTANCE, wallHit.timeOfImpact - 0.2) : maxDistance;
    camera.position.copy(_eye).addScaledVector(_camDir, distance);
    camera.updateMatrixWorld();

    // Reload
    if (game.reloading && t >= sim.reloadEndsAt) game.finishReload();
    const wantsReload = input.reloadQueued || game.ammo === 0;
    input.reloadQueued = false;
    if (wantsReload && !game.reloading && game.ammo < BLASTER_MAGAZINE && game.alive) {
      sim.reloadEndsAt = t + BLASTER_RELOAD_S;
      game.startReload();
    }

    // Fire
    const canFire = input.fireHeld && game.alive && !game.reloading;
    const shots = shotsDue(sim.fire, t, canFire, 1 / BLASTER_FIRE_RATE, game.ammo);
    if (shots > 0) {
      v.getWorldPosition(_muzzle);
      _muzzle.addScaledVector(_right.set(Math.cos(input.yaw), 0, -Math.sin(input.yaw)), MUZZLE_OFFSET[0]);
      _muzzle.y += MUZZLE_OFFSET[1];
      for (let i = 0; i < shots; i++) fireShot(rapierCtx, b, camera, _muzzle);
      game.spendAmmo(shots);
    }
  });

  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={[SPAWN[0], SPAWN[1], SPAWN[2]]}
      userData={playerTag}
      collisionGroups={playerGroups}
    >
      <CapsuleCollider ref={collider} args={[HALF_HEIGHT, PLAYER_RADIUS]} />
      <group ref={visual}>
        <mesh castShadow>
          <capsuleGeometry args={[PLAYER_RADIUS, HALF_HEIGHT * 2, 6, 12]} />
          <meshStandardMaterial color="#ff8a3d" />
        </mesh>
        {/* Visor shows which way the player faces (-Z). */}
        <mesh position={[0, 0.5, -PLAYER_RADIUS + 0.02]} castShadow>
          <boxGeometry args={[0.45, 0.15, 0.12]} />
          <meshStandardMaterial color="#1b1f2a" />
        </mesh>
        {/* Blaster */}
        <mesh position={[MUZZLE_OFFSET[0], MUZZLE_OFFSET[1] - 0.05, -0.35]} castShadow>
          <boxGeometry args={[0.12, 0.12, 0.6]} />
          <meshStandardMaterial color="#3b4252" />
        </mesh>
      </group>
    </RigidBody>
  );
}
