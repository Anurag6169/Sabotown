import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody, interactionGroups, useBeforePhysicsStep } from '@react-three/rapier';
import * as THREE from 'three';
import {
  BOUNCE_PAD,
  CollisionGroup,
  LANDMINE,
  SPINNING_BLADE,
  footprint,
  type BodyTag,
  type PlacedItem,
} from '@sabotown/shared';
import { useGame } from '../../stores/game';
import { forgetRuntime, runtimeOf, stepTraps } from '../../systems/trapRuntime';
import { now } from '../../systems/time';
import { BladeBar, BladePost, BouncePadModel, LandmineModel, RadiusRing } from './TrapModels';

// Placed traps: meshes, blocking colliders, and the per-step trap logic (systems/trapRuntime).
const trapGroups = interactionGroups(CollisionGroup.TRAP);
const FX_S = 0.4;

const fxGeometry = new THREE.SphereGeometry(1, 20, 14);

function Landmine({ item }: { item: PlacedItem }) {
  const mine = useRef<THREE.Group>(null);
  const fx = useRef<THREE.Mesh>(null);
  const fxMaterial = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    const rt = runtimeOf(item.uid);
    const t = now();
    if (mine.current) mine.current.visible = !rt.exploded;
    if (fx.current && fxMaterial.current) {
      const left = rt.fxUntil - t;
      fx.current.visible = left > 0;
      if (left > 0) {
        const k = 1 - left / FX_S;
        fx.current.scale.setScalar(0.3 + k * LANDMINE.blastRadius);
        fxMaterial.current.opacity = 0.85 * (1 - k);
      }
    }
  });
  return (
    <group position={[item.x, 0, item.z]}>
      <LandmineModel ref={mine} />
      <mesh ref={fx} geometry={fxGeometry} visible={false} position-y={0.5}>
        <meshBasicMaterial ref={fxMaterial} color="#ffb347" transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function SpinningBlade({ item }: { item: PlacedItem }) {
  const bar = useRef<THREE.Group>(null);
  const tag: BodyTag = { kind: 'trap', uid: item.uid };
  useFrame(() => {
    if (bar.current) bar.current.rotation.y = runtimeOf(item.uid).angle;
  });
  const postHalf = (SPINNING_BLADE.height + 0.2) / 2;
  return (
    <group position={[item.x, 0, item.z]}>
      <RigidBody type="fixed" colliders={false} userData={tag} collisionGroups={trapGroups}>
        <CylinderCollider args={[postHalf, SPINNING_BLADE.postRadius]} position={[0, postHalf, 0]} />
      </RigidBody>
      <BladePost />
      <BladeBar ref={bar} />
      <RadiusRing radius={SPINNING_BLADE.radius} color="#ff5a36" opacity={0.25} />
    </group>
  );
}

function BouncePad({ item }: { item: PlacedItem }) {
  const [w, d] = footprint(item.itemId, item.rot);
  const tag: BodyTag = { kind: 'trap', uid: item.uid };
  return (
    <group position={[item.x, 0, item.z]}>
      <RigidBody type="fixed" colliders={false} userData={tag} collisionGroups={trapGroups}>
        <CuboidCollider args={[w / 2, BOUNCE_PAD.height / 2, d / 2]} position={[0, BOUNCE_PAD.height / 2, 0]} />
      </RigidBody>
      <BouncePadModel rot={item.rot} />
    </group>
  );
}

function PlacedTrap({ item }: { item: PlacedItem }) {
  // Runtime state is get-or-create (runtimeOf), so it survives Strict Mode's remount.
  useEffect(() => () => forgetRuntime(item.uid), [item.uid]);
  switch (item.itemId) {
    case 'landmine':
      return <Landmine item={item} />;
    case 'spinningBlade':
      return <SpinningBlade item={item} />;
    case 'bouncePad':
      return <BouncePad item={item} />;
    default:
      return null;
  }
}

export function Traps() {
  const items = useGame((s) => s.items);
  useBeforePhysicsStep((w) => stepTraps(w.timestep));
  return (
    <>
      {items.map((item) => (
        <PlacedTrap key={item.uid} item={item} />
      ))}
    </>
  );
}
