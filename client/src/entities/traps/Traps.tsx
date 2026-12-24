import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { LANDMINE, SPINNING_BLADE, bladeAngle } from '@sabotown/shared';
import { useGame, type NetItem } from '../../stores/game';
import { fightTime } from '../../systems/fightClock';
import { now } from '../../systems/time';
import { Ink } from '../../scene/ink';
import { Explosion } from '../../scene/fx';
import { BladeBar, BladePost, BouncePadModel, LandmineModel, RadiusRing } from './TrapModels';

// Placed traps, drawn from the server's item list. Visuals only: the server runs the trap
// logic (server/src/match.ts) and the blocking colliders live in shared/src/sim.ts.

function Landmine({ item }: { item: NetItem }) {
  // When it went off (now() time), for the explosion; far in the past until then.
  const start = useRef(-1e9);
  const was = useRef(item.exploded);
  useFrame(() => {
    if (item.exploded && !was.current) start.current = now();
    was.current = item.exploded;
  });
  return (
    <group position={[item.x, 0, item.z]}>
      {!item.exploded && <LandmineModel />}
      <Explosion start={start} radius={LANDMINE.blastRadius} />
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
    <Ink low>
      {items.map((item) => (
        <PlacedTrap key={item.uid} item={item} />
      ))}
    </Ink>
  );
}
