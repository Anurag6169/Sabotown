import { Grid } from '@react-three/drei';
import { ARENA_SIZE, COVER, PLACEMENT_GRID, SPAWN_NO_PLACE_RADIUS, SPAWN_POINTS } from '@sabotown/shared';

// Greybox arena for M1: a plain 40 × 40 m slab with a fall-off edge and some low cover.
// Pillar "Everyone builds the problem": no built-in hazards here.
// Visuals only: the colliders are built from the same data in shared/src/sim.ts.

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

      <mesh receiveShadow position={[0, -0.5, 0]}>
        <boxGeometry args={[ARENA_SIZE, 1, ARENA_SIZE]} />
        <meshStandardMaterial color="#d8cfb8" />
      </mesh>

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
        <mesh key={i} castShadow receiveShadow position={[...c.pos]}>
          <boxGeometry args={[...c.size]} />
          <meshStandardMaterial color="#8a9bb0" />
        </mesh>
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
