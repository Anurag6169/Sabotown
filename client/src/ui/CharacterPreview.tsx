import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import type { CharacterId, HatId } from '@sabotown/shared';
import { CharacterModel, type Rig } from '../entities/player/models';
import { Toon } from '../scene/toon';

// A small turntable of the chosen character in the lobby, in its own canvas: an idle sway,
// a wave now and then, so friends can see what they're picking.

function Turntable({ character, hat, accent }: { character: CharacterId; hat: HatId; accent: string }) {
  const root = useRef<THREE.Group>(null);
  const rig: Rig = {
    legL: useRef<THREE.Group>(null),
    legR: useRef<THREE.Group>(null),
    armL: useRef<THREE.Group>(null),
    armR: useRef<THREE.Group>(null),
    head: useRef<THREE.Group>(null),
    spin: useRef<THREE.Group>(null),
  };
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    if (root.current) {
      root.current.rotation.y += delta * 0.6;
      root.current.position.y = Math.abs(Math.sin(t * 2)) * 0.05;
    }
    const wave = Math.max(0, Math.sin(t * 0.9)) ** 4;
    if (rig.armR.current) rig.armR.current.rotation.z = wave * 2.6 + Math.sin(t * 12) * 0.3 * wave;
    if (rig.armL.current) rig.armL.current.rotation.x = Math.sin(t * 2) * 0.15;
    if (rig.head.current) rig.head.current.rotation.z = Math.sin(t * 1.3) * 0.08;
    if (rig.spin.current) {
      if (hat === 'propeller') rig.spin.current.rotation.y += delta * 10;
      else rig.spin.current.rotation.z = Math.sin(t * 5) * 0.15;
    }
  });
  return (
    <group ref={root}>
      <CharacterModel character={character} hat={hat} accent={accent} rig={rig} />
    </group>
  );
}

export function CharacterPreview(props: { character: CharacterId; hat: HatId; accent: string }) {
  return (
    <div className="preview">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 35, position: [0, 0.4, -4.6] }} onCreated={({ camera }) => camera.lookAt(0, 0.1, 0)}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[2, 4, -3]} intensity={2.8} />
        <Turntable {...props} />
        <mesh position={[0, -0.92, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.8, 32]} />
          <Toon color="#d9cfb4" />
        </mesh>
      </Canvas>
    </div>
  );
}
