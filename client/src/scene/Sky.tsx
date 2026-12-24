import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { isHighQuality } from '../systems/graphics';
import { SUN_HAZE_GLSL } from './atmosphere';
import { HORIZON, SKY_BOTTOM, SKY_TOP, SUN_COLOR, SUN_DIRECTION } from './palette';

// Sky dome, sun disc and clouds (docs/features/art/design.md), cel shaded (D-017 step 5): the
// dome adds high painted cirrus wisps with crisp edges, its horizon turns golden toward the sun
// exactly as the haze does (atmosphere.ts), and the clouds are two flat tones split by a
// scalloped line, with a crisp silver lining.
//
// The dome is a big inside-out sphere that follows the camera and is drawn first, behind
// everything (it is pushed to the far plane in the shader, so it never clips however far the
// camera's far plane is). The gradient runs SKY_BOTTOM -> HORIZON -> SKY_TOP, with a warm sun
// disc and halo bright enough (> 1) for bloom to pick up. High quality adds drifting cumulus
// clouds: one instanced mesh of soft puffs with their own light haze, since full fog at
// 150-250 m would erase them.

const DOME_RADIUS = 250;
/** Cirrus wisps' opacity at their thickest (high quality only). */
const CIRRUS = 0.2;
/** After every opaque mesh (they use 0); transparent ones still draw later, over the sky. */
const SKY_RENDER_ORDER = 1;

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    // Sit on the far plane (just inside it) so the dome never clips.
    p.z = p.w * 0.99999;
    gl_Position = p;
  }
`;

const skyFragment = /* glsl */ `
  uniform vec3 top;
  uniform vec3 horizon;
  uniform vec3 bottom;
  uniform vec3 sunDir;
  uniform vec3 sunColor;
  uniform float uTime;
  uniform float cirrus;
  varying vec3 vDir;
  ${SUN_HAZE_GLSL}
  float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float sNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(sHash(i), sHash(i + vec2(1.0, 0.0)), f.x), mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    // Above: a soft curve from the hazy horizon to deep blue overhead.
    vec3 sky = mix(horizon, top, pow(smoothstep(0.0, 0.7, h), 0.55));
    // Below the horizon (seen past the cliffs): a slightly deeper haze.
    sky = mix(sky, bottom, smoothstep(0.0, -0.25, h));
    // Warm glow around the sun, and a little warmth along the horizon on the sun side.
    float s = max(dot(d, sunDir), 0.0);
    float halo = pow(s, 8.0) * 0.35 + pow(s, 64.0) * 0.6;
    float disc = smoothstep(0.9985, 0.9993, s);
    // The horizon warms toward the sun just as the haze does, so land melts into it seamlessly.
    ${isHighQuality() ? 'sky = mix(sky, sunHaze(sky, d), 1.0 - smoothstep(0.0, 0.35, abs(h)));' : ''}
    // Cirrus: thin wisps high up, streaked along the wind, with crisp painted edges.
    if (cirrus > 0.0 && h > 0.08) {
      vec2 uv = d.xz / (h + 0.45) * 2.2 + vec2(uTime * 0.004, uTime * 0.002);
      vec2 q = vec2(uv.x * 0.8 + uv.y * 0.6, -uv.x * 0.6 + uv.y * 0.8) * vec2(1.0, 2.6);
      float n = sNoise(q) * 0.6 + sNoise(q * 2.7 + 9.0) * 0.3 + sNoise(q * 7.0 + 3.0) * 0.1;
      float w = fwidth(n) * 1.5 + 1e-3;
      float wisp = smoothstep(0.66 - w, 0.66 + w, n) * 0.6 + smoothstep(0.74 - w, 0.74 + w, n) * 0.4;
      wisp *= smoothstep(0.08, 0.3, h) * (1.0 - smoothstep(0.55, 0.95, h));
      sky = mix(sky, vec3(1.0) + sunColor * 0.08, wisp * cirrus);
    }
    sky += sunColor * halo + sunColor * disc * 3.0;
    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function SkyDome() {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          top: { value: SKY_TOP },
          horizon: { value: HORIZON },
          bottom: { value: SKY_BOTTOM },
          sunDir: { value: SUN_DIRECTION },
          sunColor: { value: SUN_COLOR },
          uTime: { value: 0 },
          cirrus: { value: isHighQuality() ? CIRRUS : 0 },
        },
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: THREE.BackSide,
        // Drawn after the opaque world and depth-tested on the far plane, so only pixels nothing
        // else covered pay for the sky shader (much cheaper on software WebGL and weak GPUs).
        depthWrite: false,
        fog: false,
      }),
    [],
  );
  useFrame(({ camera, clock }) => {
    mesh.current?.position.copy(camera.position);
    material.uniforms.uTime!.value = clock.elapsedTime;
  });
  return (
    <mesh ref={mesh} material={material} renderOrder={SKY_RENDER_ORDER} frustumCulled={false}>
      <sphereGeometry args={[DOME_RADIUS, 48, 24]} />
    </mesh>
  );
}

// ---------------------------------------------------------------- clouds (high quality)

const CLOUD_COUNT = 11;
const PUFFS_PER_CLOUD = 8;
/** The first BASE_PUFFS of each cloud form its flat-bottomed base; the rest heap on top. */
const BASE_PUFFS = 5;
const CLOUD_DRIFT = 0.006; // rad/s around the arena centre

const cloudVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vPuff;
  void main() {
    vPuff = position;
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const cloudFragment = /* glsl */ `
  uniform vec3 sunDir;
  uniform vec3 sunColor;
  uniform vec3 shade;
  uniform vec3 deep;
  uniform vec3 haze;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vPuff;
  float cHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float cNoise(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(cHash(i), cHash(i + vec3(1, 0, 0)), f.x), mix(cHash(i + vec3(0, 1, 0)), cHash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(cHash(i + vec3(0, 0, 1)), cHash(i + vec3(1, 0, 1)), f.x), mix(cHash(i + vec3(0, 1, 1)), cHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  void main() {
    vec3 n = normalize(vNormal);
    // Cel tones: sunlit white, a cool shade, and a deeper blue-grey underside. The line between
    // them is crisp but scalloped by noise on the puff, so it reads as billows, not a sphere.
    float x = dot(n, sunDir) * 0.55 + n.y * 0.6 + (cNoise(vPuff * 3.5) - 0.5) * 0.45;
    float w = max(fwidth(x) * 1.2, 1e-3);
    float lit = smoothstep(0.12 - w, 0.12 + w, x);
    float under = smoothstep(-0.35 + w, -0.35 - w, x);
    vec3 col = mix(mix(shade, deep, under), vec3(1.0) + sunColor * 0.2, lit);
    // Crisp silver lining where the sun catches the edge.
    vec3 v = normalize(cameraPosition - vWorld);
    float fres = 1.0 - clamp(dot(v, n), 0.0, 1.0);
    float rw = max(fwidth(fres) * 1.2, 1e-3);
    float rim = smoothstep(0.72 - rw, 0.72 + rw, fres) * (0.4 + 0.6 * lit);
    col += sunColor * rim * 0.3;
    // A little aerial haze (not full fog, which would erase them), warm toward the sun.
    float dist = length(vWorld.xz);
    vec3 h = mix(haze, vec3(1.0, 0.9, 0.75), pow(max(dot(-v, sunDir), 0.0), 5.0) * 0.5);
    col = mix(col, h, smoothstep(100.0, 280.0, dist) * 0.45);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Deterministic pseudo-random, so clouds are the same on every load. */
function rand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function Clouds() {
  const group = useRef<THREE.Group>(null);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const count = CLOUD_COUNT * PUFFS_PER_CLOUD;

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          sunDir: { value: SUN_DIRECTION },
          sunColor: { value: SUN_COLOR },
          shade: { value: new THREE.Color('#b9cde8') },
          deep: { value: new THREE.Color('#93aed3') },
          haze: { value: HORIZON },
        },
        vertexShader: cloudVertex,
        fragmentShader: cloudFragment,
        fog: false,
      }),
    [],
  );

  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const o = new THREE.Object3D();
    let i = 0;
    for (let c = 0; c < CLOUD_COUNT; c++) {
      const angle = (c / CLOUD_COUNT) * Math.PI * 2 + rand(c) * 0.4;
      const radius = 130 + rand(c + 10) * 90;
      const height = 65 + rand(c + 20) * 40;
      const size = 9 + rand(c + 30) * 7;
      const cx = Math.cos(angle) * radius;
      const cz = Math.sin(angle) * radius;
      // Cloud's long axis roughly tangent to the ring, so each reads as a wide bank.
      const tx = -Math.sin(angle);
      const tz = Math.cos(angle);
      for (let p = 0; p < PUFFS_PER_CLOUD; p++) {
        const k = c * 17 + p * 3;
        const base = p < BASE_PUFFS;
        // Base puffs spread along the bank; top puffs heap up near its middle.
        const t = base ? p / (BASE_PUFFS - 1) - 0.5 : (rand(k + 4) - 0.5) * 0.6;
        const along = t * size * 3.4 + (rand(k) - 0.5) * size * 0.5;
        const center = 1 - Math.abs(t) * 1.2; // big in the middle
        const r = size * (base ? 0.5 + 0.35 * center : 0.7 + 0.3 * center) * (0.85 + rand(k + 1) * 0.3);
        // Base puffs are squashed and sit on a common floor, so the cloud has a flat bottom.
        const sy = base ? 0.55 : 0.85;
        const y = base ? height + r * sy * 0.6 : height + size * 0.55 + r * 0.35;
        o.position.set(
          cx + tx * along + (rand(k + 2) - 0.5) * size * 0.7,
          y,
          cz + tz * along + (rand(k + 2) - 0.5) * size * 0.7,
        );
        o.scale.set(r * 1.3, r * sy, r * 1.1);
        o.rotation.set(0, rand(k + 3) * Math.PI, 0);
        o.updateMatrix();
        m.setMatrixAt(i++, o.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += CLOUD_DRIFT * dt;
  });

  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[undefined, material, count]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 3]} />
      </instancedMesh>
    </group>
  );
}

export function Sky() {
  return (
    <>
      <SkyDome />
      {isHighQuality() && <Clouds />}
    </>
  );
}
