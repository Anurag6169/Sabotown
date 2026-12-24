import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { now } from '../systems/time';
import { SUN_DIRECTION } from './palette';

// Cel effects (docs/features/art/design.md, D-017 step 6). Fire, smoke and dust are drawn like
// everything else: two flat tones split by a crisp line against the sun, never soft gradients.
// They do not fade out: they break up, a noise pattern eating them away with a crisp edge (a
// "dissolve"), the way hand-drawn effects end. Opaque with discard, so no sorting problems.

const fxVertex = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  varying vec3 vWorldNormal;
  varying vec3 vLocal;
  varying vec3 vWorldPos;
  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fxFragment = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform vec3 uLit;
  uniform vec3 uShade;
  uniform float uGlow;
  uniform float uProgress;
  uniform float uSeed;
  uniform float uCore;
  uniform vec3 uSun;
  varying vec3 vWorldNormal;
  varying vec3 vLocal;
  varying vec3 vWorldPos;
  float fxHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float fxNoise(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(fxHash(i), fxHash(i + vec3(1, 0, 0)), f.x), mix(fxHash(i + vec3(0, 1, 0)), fxHash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(fxHash(i + vec3(0, 0, 1)), fxHash(i + vec3(1, 0, 1)), f.x), mix(fxHash(i + vec3(0, 1, 1)), fxHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  void main() {
    // Break up: noise on the puff against a threshold that rises with progress.
    vec3 q = vLocal * 2.6 + uSeed;
    float n = fxNoise(q) * 0.65 + fxNoise(q * 2.3 + 7.0) * 0.35;
    if (n < uProgress) discard;
    vec3 nrm = normalize(vWorldNormal);
    // Two tones against the sun (smoke, dust), or hot in the middle and cooler at the edge as
    // seen from the camera (fire, uCore = 1); the line scalloped by the same noise.
    float facing = dot(nrm, normalize(cameraPosition - vWorldPos));
    float x = mix(dot(nrm, uSun) * 0.7 + nrm.y * 0.3, facing - 0.72, uCore) + (n - 0.5) * 0.5;
    float w = max(fwidth(x) * 1.2, 1e-3);
    float lit = smoothstep(0.05 - w, 0.05 + w, x);
    vec3 col = mix(uShade, uLit, lit);
    // A darker band just before the edge that is being eaten away (charred, burnt-paper look).
    float edge = smoothstep(uProgress + 0.06, uProgress, n) * step(0.001, uProgress);
    col = mix(col, uShade * 0.55, edge * 0.8);
    gl_FragColor = vec4(col * uGlow, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export interface CelFx extends THREE.ShaderMaterial {
  uniforms: {
    uLit: { value: THREE.Color };
    uShade: { value: THREE.Color };
    uGlow: { value: number };
    uProgress: { value: number };
    uSeed: { value: number };
    uSun: { value: THREE.Vector3 };
  } & Record<string, THREE.IUniform>;
}

/**
 * A cel effect material: `lit` and `shade` tones, `glow` > 1 to make it bloom (fire), and
 * `uProgress` 0 (whole) to 1 (gone) for the break-up. One per effect piece, so each can dissolve
 * on its own.
 */
export function celFxMaterial(lit: string, shade: string, glow = 1, core = false, seed = Math.random() * 50): CelFx {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uLit: { value: new THREE.Color(lit) },
        uShade: { value: new THREE.Color(shade) },
        uGlow: { value: glow },
        uProgress: { value: 0 },
        uSeed: { value: seed },
        uCore: { value: core ? 1 : 0 },
        uSun: { value: SUN_DIRECTION.clone() },
      },
    ]),
    vertexShader: fxVertex,
    fragmentShader: fxFragment,
    fog: true,
    toneMapped: glow <= 1,
  }) as CelFx;
}

/** A lumpy ball (radius about 1), the shared shape of fire and smoke puffs. */
export const puffGeometry = (() => {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // A few big bulges, the same at shared corners (depends only on the direction).
    const k = 1 + 0.13 * Math.sin(v.x * 4.1 + v.y * 1.3) * Math.sin(v.y * 3.7 - v.z * 2.2) + 0.07 * Math.sin(v.z * 6.3 + v.x * 2.9);
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
})();

/**
 * A spiky star of six points round a core: the muzzle flash's shape (cartoon flashes are stars,
 * not balls). Radius about 1 at the tips.
 */
export function starGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.IcosahedronGeometry(0.45, 0)];
  const dirs: [number, number, number][] = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    [0.7, 0.7, 0], [-0.7, -0.7, 0], [0, 0.7, -0.7], [0, -0.7, 0.7],
  ];
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  dirs.forEach(([x, y, z], i) => {
    const len = i < 6 ? 1.15 : 0.75;
    const cone = new THREE.ConeGeometry(0.2, len, 4);
    cone.translate(0, len / 2 + 0.25, 0);
    q.setFromUnitVectors(up, new THREE.Vector3(x, y, z).normalize());
    cone.applyQuaternion(q);
    parts.push(cone);
  });
  for (const p of parts) {
    p.deleteAttribute('uv');
  }
  const star = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  parts.forEach((p) => p.dispose());
  return star;
}

// ---------------------------------------------------------------- explosion

/** How long an explosion plays, s: the fireball, then smoke drifting up and breaking away. */
export const EXPLOSION_S = 1.6;

const FIRE = [
  [0, 0.5, 0, 0.62],
  [0.45, 0.35, 0.2, 0.45],
  [-0.4, 0.4, -0.25, 0.5],
  [0.1, 0.9, -0.15, 0.42],
  [-0.15, 0.3, 0.45, 0.4],
] as const;
const SMOKE = [
  [0.2, 0.9, 0.1, 0.5],
  [-0.35, 1.1, -0.1, 0.45],
  [0.05, 1.45, 0.25, 0.4],
  [0.4, 1.2, -0.35, 0.38],
] as const;

/**
 * A cartoon explosion at the origin of its parent, `radius` m across at its widest: a glowing
 * fireball that pops out and breaks up, dark smoke puffs that rise and break up after it, and a
 * shock ring on the ground. Plays whenever `start.current` (a now() time) is recent.
 */
export function Explosion({ start, radius }: { start: { current: number }; radius: number }) {
  const fire = useRef<THREE.Group>(null);
  const smoke = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const mats = useMemo(
    () => ({
      fire: FIRE.map(() => celFxMaterial('#ffe27a', '#ff6a12', 1.6, true)),
      smoke: SMOKE.map(() => celFxMaterial('#b4b0b6', '#6e6a78', 1)),
      ring: new THREE.MeshBasicMaterial({ color: '#fff4d0', transparent: true, depthWrite: false, toneMapped: false }),
    }),
    [],
  );
  useFrame(() => {
    const age = now() - start.current;
    const on = age >= 0 && age < EXPLOSION_S;
    for (const g of [fire.current, smoke.current, ring.current]) if (g) g.visible = on;
    if (!on) return;
    // Fireball: pops out in 0.12 s, then breaks up by 0.55 s.
    const pop = Math.min(1, age / 0.12);
    const s = radius * 0.55 * (0.35 + 0.65 * (1 - (1 - pop) * (1 - pop)));
    if (fire.current) {
      fire.current.scale.setScalar(s * (1 + age * 0.4));
      fire.current.position.y = age * 0.6;
    }
    mats.fire.forEach((m, i) => (m.uniforms.uProgress.value = THREE.MathUtils.clamp((age - 0.15 - i * 0.03) / 0.4, 0, 1)));
    // Smoke: appears as the fire breaks, rises, breaks up by the end.
    if (smoke.current) {
      smoke.current.visible = age > 0.12;
      smoke.current.scale.setScalar(radius * 0.5 * (0.6 + Math.min(1, age / 0.5) * 0.5));
      smoke.current.position.y = 0.15 + age * 0.75;
    }
    mats.smoke.forEach((m, i) => (m.uniforms.uProgress.value = THREE.MathUtils.clamp((age - 0.6 - i * 0.12) / 0.8, 0, 1)));
    // Shock ring: races out to the full radius and thins away in 0.35 s.
    if (ring.current) {
      const k = Math.min(1, age / 0.35);
      ring.current.visible = k < 1;
      ring.current.scale.setScalar(0.2 + (radius - 0.2) * (1 - (1 - k) * (1 - k)));
      mats.ring.opacity = 0.9 * (1 - k);
    }
  });
  return (
    <>
      <group ref={fire} visible={false}>
        {FIRE.map(([x, y, z, r], i) => (
          <mesh key={i} geometry={puffGeometry} material={mats.fire[i]} position={[x, y, z]} scale={r} />
        ))}
      </group>
      <group ref={smoke} visible={false}>
        {SMOKE.map(([x, y, z, r], i) => (
          <mesh key={i} geometry={puffGeometry} material={mats.smoke[i]} position={[x, y, z]} scale={r} />
        ))}
      </group>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.05} material={mats.ring} visible={false}>
        <ringGeometry args={[0.85, 1, 48]} />
      </mesh>
    </>
  );
}
