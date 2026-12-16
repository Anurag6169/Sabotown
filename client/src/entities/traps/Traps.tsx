import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LANDMINE, SPINNING_BLADE, bladeAngle } from '@sabotown/shared';
import { useGame, type NetItem } from '../../stores/game';
import { fightTime } from '../../systems/fightClock';
import { now } from '../../systems/time';
import { BladeBar, BladePost, BouncePadModel, LandmineModel, RadiusRing } from './TrapModels';

// Placed traps, drawn from the server's item list. Visuals only: the server runs the trap
// logic (server/src/match.ts) and the blocking colliders live in shared/src/sim.ts.
const FX_S = 0.4;

const fxGeometry = new THREE.SphereGeometry(1, 20, 14);

function Landmine({ item }: { item: NetItem }) {
  const fx = useRef<THREE.Mesh>(null);
  const fxMaterial = useRef<THREE.MeshBasicMaterial>(null);
  const boom = useRef({ was: item.exploded, until: 0 });
  useFrame(() => {
    const t = now();
    const b = boom.current;
    if (item.exploded && !b.was) b.until = t + FX_S;
    b.was = item.exploded;
    if (!fx.current || !fxMaterial.current) return;
    const left = b.until - t;
    fx.current.visible = left > 0;
    if (left > 0) {
      const k = 1 - left / FX_S;
      fx.current.scale.setScalar(0.3 + k * LANDMINE.blastRadius);
      fxMaterial.current.opacity = 0.85 * (1 - k);
    }
  });
  return (
    <group position={[item.x, 0, item.z]}>
      {!item.exploded && <LandmineModel />}
      <mesh ref={fx} geometry={fxGeometry} visible={false} position-y={0.5}>
        <meshBasicMaterial ref={fxMaterial} color="#ffb347" transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function SpinningBlade({ item }: { item: NetItem }) {
  const bar = useRef<THREE.Group>(null);
  useFrame(() => {
    if (bar.current) bar.current.rotation.y = bladeAngle(fightTime());
  });
  return (
    <group position={[item.x, 0, item.z]}>
      <BladePost />
      <BladeBar ref={bar} />
      <RadiusRing radius={SPINNING_BLADE.radius} color="#ff5a36" opacity={0.25} />
    </group>
  );
}

function BouncePad({ item }: { item: NetItem }) {
  return (
    <group position={[item.x, 0, item.z]}>
      <BouncePadModel rot={item.rot} />
    </group>
  );
}

function PlacedTrap({ item }: { item: NetItem }) {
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
  return (
    <>
      {items.map((item) => (
        <PlacedTrap key={item.uid} item={item} />
      ))}
    </>
  );
}
