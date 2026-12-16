import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { useRapier, type RapierCollider, type RapierRigidBody } from '@react-three/rapier';
import { GRAVITY, KNOCKBACK_DECAY } from '@sabotown/shared';

type World = ReturnType<typeof useRapier>['world'];
export type CharacterController = ReturnType<World['createCharacterController']>;

/** Movement state for a kinematic capsule (player or dummy). */
export interface MoverState {
  /** Vertical velocity, m/s. */
  vy: number;
  /** Horizontal knockback velocity, m/s; decays over time. */
  knockback: THREE.Vector3;
  grounded: boolean;
}

export function createMover(): MoverState {
  return { vy: 0, knockback: new THREE.Vector3(), grounded: false };
}

/** Character controller set up per the rapier-physics skill: autostep, snap to ground, 45° slopes. */
export function createController(world: World): CharacterController {
  const controller = world.createCharacterController(0.02);
  controller.enableAutostep(0.4, 0.2, true);
  controller.enableSnapToGround(0.3);
  controller.setMaxSlopeClimbAngle((45 * Math.PI) / 180);
  controller.setApplyImpulsesToDynamicBodies(true);
  return controller;
}

/**
 * A character controller that lives exactly as long as the component.
 * Created in an effect so React Strict Mode's mount, unmount, remount never reuses a freed controller.
 */
export function useCharacterController(): RefObject<CharacterController | null> {
  const { world } = useRapier();
  const ref = useRef<CharacterController | null>(null);
  useEffect(() => {
    const controller = createController(world);
    ref.current = controller;
    return () => {
      ref.current = null;
      world.removeCharacterController(controller);
    };
  }, [world]);
  return ref;
}

const _delta = new THREE.Vector3();

/**
 * One fixed physics step: walk at `wish` (m/s, horizontal), add knockback and gravity,
 * and let the controller slide the capsule along whatever it hits.
 */
export function stepMover(
  controller: CharacterController,
  body: RapierRigidBody,
  collider: RapierCollider,
  state: MoverState,
  wish: THREE.Vector3,
  dt: number,
): void {
  state.vy -= GRAVITY * dt;
  _delta.copy(wish).add(state.knockback);
  _delta.y = state.vy;
  _delta.multiplyScalar(dt);
  state.knockback.multiplyScalar(Math.exp(-KNOCKBACK_DECAY * dt));

  controller.computeColliderMovement(collider, _delta);
  const move = controller.computedMovement();
  state.grounded = controller.computedGrounded();
  if (state.grounded && state.vy < 0) state.vy = 0;

  const t = body.translation();
  body.setNextKinematicTranslation({ x: t.x + move.x, y: t.y + move.y, z: t.z + move.z });
}

/** Moves a kinematic body instantly (spawn, respawn) and clears its velocity. */
export function teleport(body: RapierRigidBody, state: MoverState, p: readonly [number, number, number]): void {
  const v = { x: p[0], y: p[1], z: p[2] };
  body.setTranslation(v, true);
  body.setNextKinematicTranslation(v);
  state.vy = 0;
  state.knockback.set(0, 0, 0);
}
