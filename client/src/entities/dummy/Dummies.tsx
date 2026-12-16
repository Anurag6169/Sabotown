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
import { ARENA_SIZE, CollisionGroup, PLAYER_HEIGHT, PLAYER_HP, PLAYER_RADIUS, type BodyTag } from '@sabotown/shared';
import { stepMover, useCharacterController } from '../../systems/mover';
import { getFighter, isAlive, updateLife } from '../../systems/fighters';
import { ROSTER } from '../../systems/roster';
import { now } from '../../systems/time';
import { useGame } from '../../stores/game';
import { debugFlags } from '../../debug/testHook';

// Dummies stand in for friends in M1: they wander during fights and take hits like players.
const DUMMY_SPEED = 2; // m/s
const WANDER_RANGE = ARENA_SIZE / 2 - 4; // stay off the edge unless knocked off
const HALF_HEIGHT = PLAYER_HEIGHT / 2 - PLAYER_RADIUS;
const dummyGroups = interactionGroups(CollisionGroup.PLAYER);

const _toTarget = new THREE.Vector3();
const _wish = new THREE.Vector3();
const WHITE = new THREE.Color('#ffffff');

const randomPoint = (out: THREE.Vector3) =>
  out.set((Math.random() * 2 - 1) * WANDER_RANGE, 0, (Math.random() * 2 - 1) * WANDER_RANGE);

function Dummy({ id }: { id: string }) {
  const fighter = getFighter(id);
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<RapierCollider>(null);
  const material = useRef<THREE.MeshStandardMaterial>(null);
  const hpBar = useRef<THREE.Mesh>(null);
  const controller = useCharacterController();
  const target = useMemo(() => randomPoint(new THREE.Vector3()), []);
  const baseColor = useMemo(() => new THREE.Color(fighter.color), [fighter.color]);
  const tag: BodyTag = useMemo(() => ({ kind: 'fighter', id }), [id]);

  useEffect(() => {
    fighter.body = body.current;
    return () => {
      fighter.body = null;
    };
  }, [fighter]);

  useBeforePhysicsStep((w) => {
    const b = body.current;
    const c = collider.current;
    if (!b || !c || !controller.current || !isAlive(fighter) || useGame.getState().phase !== 'fight') return;
    // Wander toward a random point; knockback from hits and traps is added by stepMover.
    const p = b.translation();
    _toTarget.set(target.x - p.x, 0, target.z - p.z);
    if (_toTarget.lengthSq() < 1) randomPoint(target);
    if (debugFlags.freezeDummies) _wish.set(0, 0, 0);
    else _wish.copy(_toTarget).normalize().multiplyScalar(DUMMY_SPEED);
    stepMover(controller.current, b, c, fighter.mover, _wish, w.timestep);
  });

  useFrame(() => {
    updateLife(fighter);
    if (material.current) material.current.color.copy(now() < fighter.flashUntil ? WHITE : baseColor);
    if (hpBar.current) {
      const frac = Math.max(0, fighter.hp / PLAYER_HP);
      hpBar.current.scale.x = Math.max(frac, 0.0001);
      hpBar.current.position.x = -(1 - frac) * 0.4;
    }
  });

  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={[fighter.spawn[0], fighter.spawn[1], fighter.spawn[2]]}
      userData={tag}
      collisionGroups={dummyGroups}
    >
      <CapsuleCollider ref={collider} args={[HALF_HEIGHT, PLAYER_RADIUS]} />
      <mesh castShadow>
        <capsuleGeometry args={[PLAYER_RADIUS, HALF_HEIGHT * 2, 6, 12]} />
        <meshStandardMaterial ref={material} color={fighter.color} />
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
      {ROSTER.filter((f) => !f.isPlayer).map((f) => (
        <Dummy key={f.id} id={f.id} />
      ))}
    </>
  );
}
