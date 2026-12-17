import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ARENA_SIZE, COVER } from '@sabotown/shared';
import { GRASS_ROOT, GRASS_TIP, SUN_COLOR } from '../palette';
import { makeToon, patchRim } from '../toon';
import { rng, smoothstep } from './noise';

// Wind-swept grass and a few flowers on the arena plateau (docs/features/art/design.md).
// Visual only: no collision and no cast shadows. One InstancedMesh of tapered blades plus one
// of flower heads. Both use the shared <Toon> material (so they take the sun, the arena's
// shadows, the rim light and the fog like the ground does) patched with a wind sway: big
// rolling gusts that travel across the plateau, plus a small per-blade flutter.

const BLADES = 60_000;
const FLOWERS = 1_400;
/** Blades are 15–25 cm tall (readability rule: landmines and feet stay visible). */
const HEIGHT_MIN = 0.15;
const HEIGHT_MAX = 0.25;
/** Grass thins over this distance from the plateau edge (m). */
const EDGE_FADE = 3;

const WIND_DIR = new THREE.Vector2(0.8, 0.6).normalize();
const DRY_TIP = new THREE.Color('#c9d46a');
const FLOWER_COLORS = ['#ffffff', '#fff6d8', '#ffe066', '#ffd23f', '#a9d4ff', '#c9e4ff'].map(
  (c) => new THREE.Color(c),
);

/** Shared by both materials; advanced once per frame. */
const windUniforms = {
  uTime: { value: 0 },
  uWindDir: { value: WIND_DIR },
  uRoot: { value: GRASS_ROOT },
  uTip: { value: GRASS_TIP },
  uDry: { value: DRY_TIP },
  uSun: { value: SUN_COLOR },
};

const NOISE_GLSL = /* glsl */ `
  float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float gNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), u.x),
               mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
`;

const COMMON = /* glsl */ `
  #include <common>
  uniform float uTime;
  uniform vec2 uWindDir;
  uniform vec3 uRoot;
  uniform vec3 uTip;
  uniform vec3 uDry;
  uniform vec3 uSun;
  varying float vH;
  varying float vGust;
  varying vec2 vRoot;
  ${NOISE_GLSL}
`;

/** Bends the blade (in world space, after the instance transform) and lights it like the ground. */
const PROJECT = (flower: boolean) => /* glsl */ `
  float h = ${flower ? '1.0' : 'uv.y'};
  vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
  vec2 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
  float gust = smoothstep(0.25, 0.85, gNoise(root * 0.11 - uWindDir * uTime * 0.85));
  float flutter = sin(uTime * 2.6 + dot(root, vec2(3.1, 1.7)));
  float bend = h * h;
  mvPosition.xz += uWindDir * (0.03 + gust * 0.12 + flutter * 0.018) * bend;
  mvPosition.y -= gust * 0.05 * bend;
  vH = h;
  vGust = gust;
  vRoot = root;
  mvPosition = modelViewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;
`;

function patchWind(flower: boolean) {
  return (shader: THREE.WebGLProgramParametersWithUniforms) => {
    patchRim(shader);
    Object.assign(shader.uniforms, windUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', COMMON)
      // Every blade takes the ground's normal, so the lawn shades evenly with the floor.
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * vec3(0.0, 1.0, 0.0);')
      .replace('#include <project_vertex>', PROJECT(flower));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', COMMON)
      .replace(
        '#include <color_fragment>',
        flower
          ? `#include <color_fragment>
             diffuseColor.rgb *= 0.95 + 0.15 * vGust;`
          : `#include <color_fragment>
             // Painterly patches: some areas drier and yellower, some a deeper green.
             float patchy = gNoise(vRoot * 0.17) * 0.65 + gNoise(vRoot * 0.6 + 7.0) * 0.35;
             vec3 tip = mix(uTip, uDry, smoothstep(0.55, 0.85, patchy) * 0.55);
             tip *= 0.9 + 0.2 * gNoise(vRoot * 2.3);
             vec3 grass = mix(uRoot, tip, smoothstep(0.0, 1.0, vH));
             grass *= mix(vec3(1.0), uSun, vH * 0.5);
             // Lighter streaks where a gust bends the blades over.
             grass *= 1.0 + 0.25 * vGust * vH;
             diffuseColor.rgb = grass;`,
      )
      // Both faces of a blade use the up normal (no dark back faces).
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
}

function makeGrassMaterial(flower: boolean): THREE.MeshToonMaterial {
  const m = makeToon({ color: '#ffffff', side: flower ? THREE.FrontSide : THREE.DoubleSide });
  m.onBeforeCompile = patchWind(flower);
  m.customProgramCacheKey = () => (flower ? 'sabotown-flower' : 'sabotown-grass');
  return m;
}

/** A tapered blade 1 m tall and 1 m wide at the root, curving forward (+z); uv.y = height. */
function bladeGeometry(): THREE.BufferGeometry {
  const rows: [number, number][] = [
    [0, 0.5],
    [0.35, 0.4],
    [0.7, 0.24],
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  for (const [y, w] of rows) {
    const z = 0.35 * y * y;
    pos.push(-w, y, z, w, y, z);
    uv.push(0, y, 1, y);
  }
  pos.push(0, 1, 0.35);
  uv.push(0.5, 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  geo.computeVertexNormals();
  return geo;
}

function flowerGeometry(): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(0.032, 0);
  geo.scale(1, 0.55, 1);
  return geo;
}

/** Inside a cover box's footprint (no grass grows through walls). */
function underCover(x: number, z: number): boolean {
  for (const c of COVER) {
    if (Math.abs(x - c.pos[0]) < c.size[0] / 2 + 0.03 && Math.abs(z - c.pos[2]) < c.size[2] / 2 + 0.03) {
      return true;
    }
  }
  return false;
}

/** Random spot on the plateau, denser away from the edge. */
function sample(rand: () => number): [number, number] | null {
  const half = ARENA_SIZE / 2;
  const x = (rand() * 2 - 1) * (half - 0.05);
  const z = (rand() * 2 - 1) * (half - 0.05);
  const edge = half - Math.max(Math.abs(x), Math.abs(z));
  if (rand() > 0.25 + 0.75 * smoothstep(0, EDGE_FADE, edge)) return null;
  if (underCover(x, z)) return null;
  return [x, z];
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export function Grass() {
  const { grass, flowers } = useMemo(() => {
    const rand = rng(1234);
    const grass = new THREE.InstancedMesh(bladeGeometry(), makeGrassMaterial(false), BLADES);
    let n = 0;
    for (let tries = 0; n < BLADES && tries < BLADES * 3; tries++) {
      const p = sample(rand);
      if (!p) continue;
      const h = HEIGHT_MIN + (HEIGHT_MAX - HEIGHT_MIN) * rand();
      const w = 0.03 + 0.03 * rand();
      _e.set((rand() - 0.5) * 0.6, rand() * Math.PI * 2, (rand() - 0.5) * 0.5);
      _q.setFromEuler(_e);
      _m.compose(_p.set(p[0], 0, p[1]), _q, _s.set(w, h, h));
      grass.setMatrixAt(n++, _m);
    }
    grass.count = n;

    const flowers = new THREE.InstancedMesh(flowerGeometry(), makeGrassMaterial(true), FLOWERS);
    let f = 0;
    // Flowers grow in small clumps of one colour.
    while (f < FLOWERS) {
      const c = sample(rand);
      if (!c) continue;
      const clump = 3 + Math.floor(rand() * 8);
      const color = FLOWER_COLORS[Math.floor(rand() * FLOWER_COLORS.length)]!;
      for (let k = 0; k < clump && f < FLOWERS; k++) {
        const x = c[0] + (rand() - 0.5) * 1.4;
        const z = c[1] + (rand() - 0.5) * 1.4;
        if (Math.max(Math.abs(x), Math.abs(z)) > ARENA_SIZE / 2 - 0.1 || underCover(x, z)) continue;
        _q.setFromEuler(_e.set(0, rand() * Math.PI, 0));
        _m.compose(_p.set(x, 0.19 + 0.07 * rand(), z), _q, _s.setScalar(0.8 + 0.5 * rand()));
        flowers.setMatrixAt(f, _m);
        flowers.setColorAt(f, color);
        f++;
      }
    }
    for (const mesh of [grass, flowers]) {
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.computeBoundingSphere();
      mesh.instanceMatrix.needsUpdate = true;
    }
    return { grass, flowers };
  }, []);

  useEffect(
    () => () => {
      for (const mesh of [grass, flowers]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        mesh.dispose();
      }
    },
    [grass, flowers],
  );

  useFrame((state) => {
    windUniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <>
      <primitive object={grass} />
      <primitive object={flowers} />
    </>
  );
}
