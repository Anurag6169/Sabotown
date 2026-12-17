import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Grid } from '@react-three/drei';
import { makeToon } from './toon';
import { useGame } from '../stores/game';
import { ARENA_SIZE, COVER, PLACEMENT_GRID, SPAWN_NO_PLACE_RADIUS, SPAWN_POINTS } from '@sabotown/shared';
import { coverGeometry, coverKind, floorGeometry, type CoverKind } from './arena/geometry';
import { grassTexture, rockTexture, SOIL_DEPTH, soilTexture, spawnRingTexture, stoneTexture, woodTexture } from './arena/textures';

// The playable plateau (docs/features/art/design.md): a painted grassy top, mossy stone ruin
// walls for wall-running, sun-bleached rock towers, and wooden crates and barricades.
// Pillar "Everyone builds the problem": no built-in hazards here.
// Visuals only: the colliders are built from the same data in shared/src/sim.ts, and every
// visible box is exactly its collider (only the floor slab goes deeper, below reach).
//
// Geometry, materials and textures are built once and kept for the app's lifetime (the arena
// is static), so nothing here is disposed.

interface ArenaAssets {
  floor: THREE.BufferGeometry;
  floorMaterials: THREE.Material[];
  cover: { geometry: THREE.BufferGeometry; material: THREE.Material }[];
  spawnGeometry: THREE.PlaneGeometry;
  spawnMaterial: THREE.MeshBasicMaterial;
}

let assets: ArenaAssets | null = null;

function getAssets(): ArenaAssets {
  if (assets) return assets;
  const grass = makeToon({ color: '#ffffff', map: grassTexture() });
  const soil = makeToon({ color: '#ffffff', map: soilTexture() });
  const byKind: Record<CoverKind, THREE.Material> = {
    stone: makeToon({ color: '#ffffff', map: stoneTexture(), vertexColors: true }),
    rock: makeToon({ color: '#ffffff', map: rockTexture(), vertexColors: true }),
    wood: makeToon({ color: '#ffffff', map: woodTexture(), vertexColors: true }),
  };
  assets = {
    floor: floorGeometry(),
    // BoxGeometry groups: +x, -x, +y (top), -y, +z, -z.
    floorMaterials: [soil, soil, grass, soil, soil, soil],
    cover: COVER.map((c, i) => {
      const kind = coverKind(c);
      return { geometry: coverGeometry(c, kind, i), material: byKind[kind] };
    }),
    spawnGeometry: new THREE.PlaneGeometry(SPAWN_NO_PLACE_RADIUS * 2, SPAWN_NO_PLACE_RADIUS * 2),
    spawnMaterial: new THREE.MeshBasicMaterial({
      color: '#ffeab0',
      map: spawnRingTexture(),
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  };
  return assets;
}

/** Soft breathing glow on the spawn circles (mutates the shared material; no React state). */
function SpawnCircles({ material, geometry }: { material: THREE.MeshBasicMaterial; geometry: THREE.PlaneGeometry }) {
  useFrame(({ clock }) => {
    material.opacity = 0.68 + 0.14 * Math.sin(clock.elapsedTime * 1.6);
  });
  return (
    <>
      {SPAWN_POINTS.map((p, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[p[0], 0.015, p[2]]} geometry={geometry} material={material} renderOrder={1} />
      ))}
    </>
  );
}

/** Placement grid: only while placing, soft white lines fading with distance. */
function PlaceGrid() {
  const phase = useGame((s) => s.phase);
  if (phase !== 'place') return null;
  return (
    <Grid
      position={[0, 0.02, 0]}
      args={[ARENA_SIZE, ARENA_SIZE]}
      cellSize={PLACEMENT_GRID}
      cellThickness={0.5}
      cellColor="#cfe3a6"
      sectionSize={2}
      sectionThickness={1.1}
      sectionColor="#f2f8e4"
      fadeDistance={45}
      fadeStrength={1.5}
    />
  );
}

export function Arena() {
  const a = getAssets();
  return (
    <>
      <mesh receiveShadow position={[0, -SOIL_DEPTH / 2, 0]} geometry={a.floor} material={a.floorMaterials} />

      <PlaceGrid />

      {COVER.map((c, i) => (
        <mesh
          key={i}
          castShadow
          receiveShadow
          position={[...c.pos]}
          geometry={a.cover[i]!.geometry}
          material={a.cover[i]!.material}
        />
      ))}

      <SpawnCircles material={a.spawnMaterial} geometry={a.spawnGeometry} />
    </>
  );
}
