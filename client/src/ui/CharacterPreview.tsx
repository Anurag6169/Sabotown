import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type * as THREE from 'three';
import type { CharacterId, FaceId, HatId, OutfitId } from '@sabotown/shared';
import { CharacterModel, useRig } from '../entities/player/models';
import { animateExtras, POP_S } from '../entities/player/extras';
import { Ink } from '../scene/ink';
import { Toon } from '../scene/toon';
import { gradedRenderer } from '../scene/grade';

// A small stage for the chosen character in the lobby, in its own canvas: it rocks from side
// to side, bobs, waves now and then and shows off its quirks (wagging tail, popping ears), lit like a
// little photo studio so the detail reads.

interface LookProps {
  character: CharacterId;
  hat: HatId;
  face: FaceId;
  outfit: OutfitId;
  accent: string;
}

/** How often the turntable "hits" the character to show reactions like popping ears, s. */
const SHOW_OFF_S = 3.5;

/** Tests and screenshots hold the turntable still at an angle (radians, 0 = facing us). */
export const previewPose = { angle: null as number | null, root: null as THREE.Group | null };

function Turntable(props: LookProps) {
  const root = useRef<THREE.Group>(null);
  const rig = useRig();
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    previewPose.root = root.current;
    if (previewPose.angle !== null) {
      // Held still for a screenshot: no rocking, bobbing, waving or popping.
      if (root.current) {
        root.current.rotation.y = previewPose.angle;
        root.current.position.y = 0;
      }
      if (rig.armR.current) rig.armR.current.rotation.set(0, 0, 0);
      if (rig.armL.current) rig.armL.current.rotation.set(0, 0, 0);
      if (rig.head.current) rig.head.current.rotation.set(0, 0, 0);
      animateExtras(rig, t, 99, 0);
      return;
    }
    if (root.current) {
      // Rock to either side rather than spin: the face stays in view, profile and tail show too.
      root.current.rotation.y = Math.sin(t * 0.45) * 1.1;
      root.current.position.y = Math.abs(Math.sin(t * 2)) * 0.04;
    }
    const wave = Math.max(0, Math.sin(t * 0.9)) ** 4;
    if (rig.armR.current) rig.armR.current.rotation.z = wave * 2.6 + Math.sin(t * 12) * 0.3 * wave;
    if (rig.armL.current) rig.armL.current.rotation.x = Math.sin(t * 2) * 0.15;
    if (rig.head.current) rig.head.current.rotation.z = Math.sin(t * 1.3) * 0.08;
    if (rig.spin.current) {
      if (props.hat === 'propeller') rig.spin.current.rotation.y += delta * 10;
      else rig.spin.current.rotation.z = Math.sin(t * 5) * 0.15;
    }
    const sinceShowOff = (t % SHOW_OFF_S) - (SHOW_OFF_S - POP_S);
    animateExtras(rig, t, sinceShowOff, 2);
  });
  return (
    <group ref={root}>
      <Ink scale={1.3}>
        <CharacterModel {...props} rig={rig} />
      </Ink>
    </group>
  );
}

export function CharacterPreview(props: LookProps) {
  return (
    <div className="preview">
      <Canvas shadows dpr={[1, 1.5]} camera={{ fov: 32, position: [0, 0.35, -4.8] }} onCreated={(state) => {
          gradedRenderer(state);
          state.camera.lookAt(0, 0.05, 0);
        }}>
        {/* Cel lighting, as in the game: one warm key light draws the light/shadow line; the cool
            sky fill sets the shadow tone. More directional lights would each draw their own line. */}
        <hemisphereLight args={['#d6e6ff', '#8a8a6a', 2.0]} />
        <ambientLight color="#a7b6ff" intensity={0.55} />
        <directionalLight
          position={[2.2, 4, -3]}
          intensity={2.0}
          color="#fff1d6"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-1.5}
          shadow-camera-right={1.5}
          shadow-camera-top={1.5}
          shadow-camera-bottom={-1.5}
          shadow-bias={-0.0005}
        />
        <Turntable {...props} />
        {/* A painted pedestal: a grassy top on a wooden drum. */}
        <mesh position={[0, -0.94, 0]} receiveShadow>
          <cylinderGeometry args={[0.85, 0.85, 0.06, 40]} />
          <Toon color="#7fbf5a" />
        </mesh>
        <mesh position={[0, -1.12, 0]} receiveShadow>
          <cylinderGeometry args={[0.83, 0.78, 0.3, 40]} />
          <Toon color="#b07a45" />
        </mesh>
        <mesh position={[0, -0.97, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.85, 0.02, 6, 40]} />
          <Toon color="#5a9a40" />
        </mesh>
      </Canvas>
    </div>
  );
}
