import { Grid } from '@react-three/drei';
import { INK_THICK, Ink, Toon } from './toon';
import { ARENA_SIZE, COVER, type CoverBox, PLACEMENT_GRID, SPAWN_NO_PLACE_RADIUS, SPAWN_POINTS } from '@sabotown/shared';

// Greybox arena for M1: a plain 40 × 40 m slab with a fall-off edge and some low cover.
// Pillar "Everyone builds the problem": no built-in hazards here.
// Visuals only: the colliders are built from the same data in shared/src/sim.ts.

/**
 * Toybox colours by role, never trap orange/red (visual-style): teal walls are the ones you
 * can wall-run, lilac towers can be climbed, low cover is warm sand.
 */
function coverColor(c: CoverBox): string {
  const [w, h, d] = c.size;
  if (h >= 4) return '#4fb3bf';
  if (w >= 2.5 && d >= 2.5) return '#a58fd8';
  if (h <= 1) return '#d9b382';
  return '#8fa3c0';
}

export function Arena() {
  const half = ARENA_SIZE / 2;
  return (
    <>
      <color attach="background" args={['#9ad7ff']} />
      <fog attach="fog" args={['#9ad7ff', 50, 140]} />
      {/* Cel shading: flat ambient fill plus one strong sun, so the toon bands read clearly. */}
      <ambientLight intensity={0.7} />
      <hemisphereLight args={['#ffffff', '#8a7f6a', 0.4]} />
      <directionalLight
        castShadow
        position={[15, 25, 10]}
        intensity={2.8}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-half - 5}
        shadow-camera-right={half + 5}
        shadow-camera-top={half + 5}
        shadow-camera-bottom={-half - 5}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-bias={-0.0005}
        shadow-normalBias={0.06}
      />

      <mesh receiveShadow position={[0, -0.5, 0]}>
        <boxGeometry args={[ARENA_SIZE, 1, ARENA_SIZE]} />
        <Toon color="#e3d9bf" />
        <Ink thickness={INK_THICK} />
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
          <Toon color={coverColor(c)} />
          <Ink thickness={INK_THICK} />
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
