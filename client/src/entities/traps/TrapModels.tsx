import { forwardRef } from 'react';
import type * as THREE from 'three';
import { Ink, Toon } from '../../scene/toon';
import { BOUNCE_PAD, LANDMINE, SPINNING_BLADE, footprint, type ItemId, type Rotation } from '@sabotown/shared';

// Trap meshes, shared by placed traps and the placement ghost (visual-style: danger colours,
// distinct silhouettes). A ghost is drawn see-through in green (valid) or red (invalid).

export type Ghost = 'valid' | 'invalid' | undefined;

const GHOST_COLORS = { valid: '#4ade80', invalid: '#f87171' } as const;

function Mat({ color, ghost, emissive }: { color: string; ghost: Ghost; emissive?: string }) {
  if (ghost) return <Toon color={GHOST_COLORS[ghost]} transparent opacity={0.55} depthWrite={false} />;
  return <Toon color={color} emissive={emissive} />;
}

/** A flat ring on the floor showing a radius (trigger, blast, reach). */
export function RadiusRing({ radius, color, opacity = 0.45 }: { radius: number; color: string; opacity?: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.03}>
      <ringGeometry args={[radius - 0.06, radius, 48]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}

export const LandmineModel = forwardRef<THREE.Group, { ghost?: Ghost }>(function LandmineModel({ ghost }, ref) {
  return (
    <group ref={ref}>
      <mesh position-y={0.06} castShadow={!ghost}>
        <cylinderGeometry args={[0.42, 0.48, 0.12, 20]} />
        <Mat color="#d9412b" ghost={ghost} />
        {!ghost && <Ink />}
      </mesh>
      <mesh position-y={0.14}>
        <sphereGeometry args={[0.09, 12, 8]} />
        <Mat color="#ffd34d" emissive="#ffb020" ghost={ghost} />
      </mesh>
      <RadiusRing radius={LANDMINE.triggerRadius} color="#ff5a36" />
      {ghost && <RadiusRing radius={LANDMINE.blastRadius} color={GHOST_COLORS[ghost]} opacity={0.3} />}
    </group>
  );
});

export function BladePost({ ghost }: { ghost?: Ghost }) {
  return (
    <mesh position-y={(SPINNING_BLADE.height + 0.2) / 2} castShadow={!ghost}>
      <cylinderGeometry args={[SPINNING_BLADE.postRadius, SPINNING_BLADE.postRadius * 1.3, SPINNING_BLADE.height + 0.2, 16]} />
      <Mat color="#5b6270" ghost={ghost} />
      {!ghost && <Ink />}
    </mesh>
  );
}

/** The rotating bar; its parent group sets the angle. */
export const BladeBar = forwardRef<THREE.Group, { ghost?: Ghost }>(function BladeBar({ ghost }, ref) {
  return (
    <group ref={ref} position-y={SPINNING_BLADE.height}>
      <mesh castShadow={!ghost}>
        <boxGeometry args={[SPINNING_BLADE.radius * 2, 0.08, SPINNING_BLADE.halfThickness * 3.5]} />
        <Mat color="#ff5a36" ghost={ghost} />
        {!ghost && <Ink />}
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.32, 0.32, 0.14, 16]} />
        <Mat color="#2b2f3a" ghost={ghost} />
      </mesh>
    </group>
  );
});

export function BouncePadModel({ ghost, rot = 0 }: { ghost?: Ghost; rot?: Rotation }) {
  const [w, d] = footprint('bouncePad', rot);
  return (
    <group>
      <mesh position-y={BOUNCE_PAD.height / 2} castShadow={!ghost} receiveShadow>
        <boxGeometry args={[w, BOUNCE_PAD.height, d]} />
        <Mat color="#ffb020" ghost={ghost} />
        {!ghost && <Ink />}
      </mesh>
      <mesh position-y={BOUNCE_PAD.height + 0.01}>
        <boxGeometry args={[w * 0.55, 0.02, d * 0.55]} />
        <Mat color="#ff6a00" emissive="#ff6a00" ghost={ghost} />
      </mesh>
    </group>
  );
}

/** Ghost preview of any M1 item, centred on its footprint. */
export function TrapGhost({ itemId, rot, ghost }: { itemId: ItemId; rot: Rotation; ghost: Ghost }) {
  const [w, d] = footprint(itemId, rot);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial color={ghost ? GHOST_COLORS[ghost] : '#ffffff'} transparent opacity={0.25} depthWrite={false} />
      </mesh>
      {itemId === 'landmine' && <LandmineModel ghost={ghost} />}
      {itemId === 'spinningBlade' && (
        <>
          <BladePost ghost={ghost} />
          <BladeBar ghost={ghost} />
          <RadiusRing radius={SPINNING_BLADE.radius} color={ghost ? GHOST_COLORS[ghost] : '#ff5a36'} opacity={0.3} />
        </>
      )}
      {itemId === 'bouncePad' && <BouncePadModel ghost={ghost} rot={rot} />}
    </group>
  );
}
