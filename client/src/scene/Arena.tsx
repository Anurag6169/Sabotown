import { Grid } from '@react-three/drei';
import { CuboidCollider, RigidBody, interactionGroups } from '@react-three/rapier';
import {
  ARENA_SIZE,
  CollisionGroup,
  PLACEMENT_GRID,
  SPAWN_NO_PLACE_RADIUS,
  SPAWN_POINTS,
  type BodyTag,
} from '@sabotown/shared';

// Greybox arena for M1: a plain 40 × 40 m slab with a fall-off edge and some low cover.
// Pillar "Everyone builds the problem": no built-in hazards here.

const arenaTag: BodyTag = { kind: 'arena' };
const arenaGroups = interactionGroups(CollisionGroup.ARENA);

/** [x, y, z] centre and [w, h, d] size, metres. Boxes 1 m tall can be jumped onto (jump 1.2 m); walls can't. */
const COVER: { pos: [number, number, number]; size: [number, number, number] }[] = [
  { pos: [0, 1, 0], size: [2, 2, 0.5] },
  { pos: [-6, 0.5, 4], size: [2, 1, 2] },
  { pos: [6, 0.5, -4], size: [2, 1, 2] },
  { pos: [-8, 1, -7], size: [0.5, 2, 4] },
  { pos: [8, 1, 7], size: [0.5, 2, 4] },
];

export function Arena() {
  const half = ARENA_SIZE / 2;
  return (
    <>
      <color attach="background" args={['#9ad7ff']} />
      <fog attach="fog" args={['#9ad7ff', 50, 140]} />
      <hemisphereLight args={['#ffffff', '#6b7a55', 1.2]} />
      <directionalLight
        castShadow
        position={[15, 25, 10]}
        intensity={2.2}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-half - 5}
        shadow-camera-right={half + 5}
        shadow-camera-top={half + 5}
        shadow-camera-bottom={-half - 5}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-bias={-0.0005}
      />

      <RigidBody type="fixed" colliders={false} userData={arenaTag} collisionGroups={arenaGroups}>
        <CuboidCollider args={[half, 0.5, half]} position={[0, -0.5, 0]} />
        <mesh receiveShadow position={[0, -0.5, 0]}>
          <boxGeometry args={[ARENA_SIZE, 1, ARENA_SIZE]} />
          <meshStandardMaterial color="#d8cfb8" />
        </mesh>
      </RigidBody>

      <Grid
        position={[0, 0.01, 0]}
        args={[ARENA_SIZE, ARENA_SIZE]}
        cellSize={PLACEMENT_GRID}
        cellThickness={0.5}
        cellColor="#b9ae93"
        sectionSize={2}
        sectionThickness={1}
        sectionColor="#9a8f74"
        fadeDistance={80}
      />

      {COVER.map((c, i) => (
        <RigidBody key={i} type="fixed" colliders="cuboid" position={c.pos} userData={arenaTag} collisionGroups={arenaGroups}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={c.size} />
            <meshStandardMaterial color="#8a9bb0" />
          </mesh>
        </RigidBody>
      ))}

      {SPAWN_POINTS.map((p, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[p[0], 0.02, p[2]]}>
          <ringGeometry args={[SPAWN_NO_PLACE_RADIUS - 0.15, SPAWN_NO_PLACE_RADIUS, 48]} />
          <meshBasicMaterial color="#4da3ff" transparent opacity={0.7} />
        </mesh>
      ))}
    </>
  );
}
