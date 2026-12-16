import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import {
  CapsuleCollider,
  RigidBody,
  interactionGroups,
  useBeforePhysicsStep,
  type RapierCollider,
  type RapierRigidBody,
} from '@react-three/rapier';
import * as THREE from 'three';
import {
  ARENA_SIZE,
  CollisionGroup,
  KILL_CREDIT_WINDOW_S,
  KILL_PLANE_Y,
  PLAYER_HEIGHT,
  PLAYER_HP,
  PLAYER_RADIUS,
  SPAWN_POINTS,
  type BodyTag,
} from '@sabotown/shared';
import { stepMover, teleport, useCharacterController } from '../../systems/mover';
import { createDummyState, dummies, killDummy } from '../../systems/dummyRegistry';
import { now } from '../../systems/time';
import { useGame } from '../../stores/game';

// M1 practice targets (docs/GDD.md, milestone 1): capsules that wander, take hits and respawn.
const DUMMY_SPEED = 2; // m/s
const WANDER_RANGE = ARENA_SIZE / 2 - 4; // stay off the edge unless knocked off
const HALF_HEIGHT = PLAYER_HEIGHT / 2 - PLAYER_RADIUS;
const HIDDEN_Y = -50;
const dummyGroups = interactionGroups(CollisionGroup.PLAYER);

const DUMMIES = [
  { id: 'dummy-1', name: 'Dummy Dan', color: '#6cc3a0' },
  { id: 'dummy-2', name: 'Dummy Dot', color: '#c38ce0' },
  { id: 'dummy-3', name: 'Dummy Doug', color: '#e0c25c' },
];

const _toTarget = new THREE.Vector3();
const _wish = new THREE.Vector3();
const WHITE = new THREE.Color('#ffffff');

const randomPoint = (out: THREE.Vector3) =>
  out.set((Math.random() * 2 - 1) * WANDER_RANGE, 0, (Math.random() * 2 - 1) * WANDER_RANGE);

function spawnFor(index: number): readonly [number, number, number] {
  return SPAWN_POINTS[(index + 1) % SPAWN_POINTS.length] ?? [0, 1, 0];
}

function Dummy({ id, name, color, index }: { id: string; name: string; color: string; index: number }) {
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<RapierCollider>(null);
  const material = useRef<THREE.MeshStandardMaterial>(null);
  const hpBar = useRef<THREE.Mesh>(null);

  const state = useMemo(() => createDummyState(id, name), [id, name]);
  // The mover shares the registry's knockback vector, so blaster hits push the dummy directly.
  const sim = useMemo(
    () => ({ mover: { vy: 0, knockback: state.knockback, grounded: false }, target: randomPoint(new THREE.Vector3()), hidden: false }),
    [state],
  );
  const baseColor = useMemo(() => new THREE.Color(color), [color]);
  const controller = useCharacterController();
  const tag: BodyTag = useMemo(() => ({ kind: 'dummy', id }), [id]);

  useEffect(() => {
    dummies.set(id, state);
    return () => void dummies.delete(id);
  }, [id, state]);

  useBeforePhysicsStep((w) => {
    const b = body.current;
    const c = collider.current;
    if (!b || !c || !controller.current || state.respawnAt) return;
    // Wander toward a random point; knockback (from hits) is added by stepMover.
    const p = b.translation();
    _toTarget.set(sim.target.x - p.x, 0, sim.target.z - p.z);
    if (_toTarget.lengthSq() < 1) randomPoint(sim.target);
    _wish.copy(_toTarget).normalize().multiplyScalar(DUMMY_SPEED);
    stepMover(controller.current, b, c, sim.mover, _wish, w.timestep);
  });

  useFrame(() => {
    const b = body.current;
    if (!b) return;
    const t = now();

    // Knocked off the arena: kill credit to the player if they hit it within the window.
    if (!state.respawnAt && b.translation().y < KILL_PLANE_Y) {
      const credited = t - state.lastHitAt <= KILL_CREDIT_WINDOW_S;
      killDummy(state);
      if (credited) useGame.getState().addKill(name, 'knocked off');
    }

    if (state.respawnAt && !sim.hidden) {
      const p = b.translation();
      teleport(b, sim.mover, [p.x, HIDDEN_Y, p.z]);
      sim.hidden = true;
    }
    if (state.respawnAt && t >= state.respawnAt) {
      state.respawnAt = 0;
      state.hp = PLAYER_HP;
      teleport(b, sim.mover, spawnFor(index));
      randomPoint(sim.target);
      sim.hidden = false;
    }

    if (material.current) material.current.color.copy(t < state.flashUntil ? WHITE : baseColor);
    if (hpBar.current) {
      const frac = Math.max(0, state.hp / PLAYER_HP);
      hpBar.current.scale.x = Math.max(frac, 0.0001);
      hpBar.current.position.x = -(1 - frac) * 0.4;
    }
  });

  const spawn = spawnFor(index);
  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={[spawn[0], spawn[1], spawn[2]]}
      userData={tag}
      collisionGroups={dummyGroups}
    >
      <CapsuleCollider ref={collider} args={[HALF_HEIGHT, PLAYER_RADIUS]} />
      <mesh castShadow>
        <capsuleGeometry args={[PLAYER_RADIUS, HALF_HEIGHT * 2, 6, 12]} />
        <meshStandardMaterial ref={material} color={color} />
      </mesh>
      <Billboard position={[0, PLAYER_HEIGHT / 2 + 0.35, 0]}>
        <mesh>
          <planeGeometry args={[0.84, 0.14]} />
          <meshBasicMaterial color="#1b1f2a" />
        </mesh>
        <mesh ref={hpBar} position={[0, 0, 0.001]}>
          <planeGeometry args={[0.8, 0.1]} />
          <meshBasicMaterial color="#5ee07a" />
        </mesh>
      </Billboard>
    </RigidBody>
  );
}

export function Dummies() {
  return (
    <>
      {DUMMIES.map((d, i) => (
        <Dummy key={d.id} {...d} index={i} />
      ))}
    </>
  );
}
