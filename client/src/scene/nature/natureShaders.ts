import * as THREE from 'three';
import { isHighQuality } from '../../systems/graphics';
import { makeToon, patchRim } from '../toon';

// Cel shading for nature (docs/features/art/design.md, D-017 step 4). Every material here is the
// shared cel <Toon> material plus one extra touch:
// - canopies: one soft "cloud" read per tree (foliage normals, baked in canopy geometry), a leafy
//   broken light/shadow edge, a softer rim and a gentle sway in the wind;
// - hills: big painted patches of lush and dry grass, in world space so they flow over the land.
// The per-pixel noise is High only; Low keeps the plain cel material (and the baked foliage normals).

/** Seconds, for the canopies' sway; Landscape advances it every frame. */
export const natureTime = { value: 0 };

/** How much the leaf clumps bend the light/shadow edge on canopies (0 = smooth). */
export const LEAF_BREAKUP = 0.5;
/** Leaf clumps per metre of canopy (in the canopy's own space, before scaling). */
export const LEAF_SCALE = 3.4;
/** Canopy rim strength (the shared rim is too bright on soft foliage). */
export const CANOPY_RIM = 0.12;
/** Canopy sway at the top, m. */
export const CANOPY_SWAY = 0.06;

/** Hill colour patches: size (m across) and strength (± share of brightness), and the dry tint. */
export const HILL_PATCH_SIZE = 22;
export const HILL_PATCH = 0.2;
export const HILL_DRY = new THREE.Color('#c9c46a');

const NOISE3 = /* glsl */ `
float natHash(vec3 p) { return fract(sin(dot(p, vec3(91.7, 233.3, 51.9))) * 43758.5453); }
float natNoise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(natHash(i), natHash(i + vec3(1, 0, 0)), f.x), mix(natHash(i + vec3(0, 1, 0)), natHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(natHash(i + vec3(0, 0, 1)), natHash(i + vec3(1, 0, 1)), f.x), mix(natHash(i + vec3(0, 1, 1)), natHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;

/**
 * Canopy normals: each lump's own normal bent most of the way toward the direction out from the
 * canopy's centre, so the whole tree shades as one soft mass with lumps still showing at the edge.
 */
export function foliageNormals(geo: THREE.BufferGeometry, centre: THREE.Vector3, amount = 0.65): void {
  const p = geo.getAttribute('position');
  const n = geo.getAttribute('normal');
  const v = new THREE.Vector3();
  const out = new THREE.Vector3();
  const own = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).sub(centre).normalize();
    own.fromBufferAttribute(n, i);
    out.copy(own).lerp(v, amount).normalize();
    n.setXYZ(i, out.x, out.y, out.z);
  }
  n.needsUpdate = true;
}

/** The canopies' material: cel <Toon> with vertex colours, leafy shading and wind sway. */
export function canopyMaterial(): THREE.MeshToonMaterial {
  if (!isHighQuality()) return makeToon({ color: '#ffffff', vertexColors: true });
  const m = new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true });
  m.userData.gloss = 0;
  m.onBeforeCompile = function (shader) {
    patchRim.call(this, shader);
    shader.uniforms.rimStrength = { value: CANOPY_RIM };
    shader.uniforms.natTime = natureTime;
    shader.uniforms.leafBreakup = { value: LEAF_BREAKUP };
    shader.uniforms.leafScale = { value: LEAF_SCALE };
    shader.uniforms.canopySway = { value: CANOPY_SWAY };
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'uniform float natTime;\nuniform float canopySway;\nvarying vec3 vLeafPos;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLeafPos = position;
        {
          // Sway: more at the top, out of step from tree to tree.
          vec3 base = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float phase = dot(base.xz, vec2(0.37, 0.21));
          float top = clamp(position.y / 3.0, 0.0, 1.0);
          transformed.x += sin(natTime * 1.1 + phase) * canopySway * top;
          transformed.z += sin(natTime * 0.83 + phase * 1.7) * canopySway * 0.6 * top;
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${NOISE3}\nuniform float leafBreakup;\nuniform float leafScale;\nvarying vec3 vLeafPos;\nvoid main() {`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // Leaf clumps tilt the normal, so the light/shadow edge breaks into leafy scallops.
          vec3 q = vLeafPos * leafScale;
          vec3 jitter = vec3(natNoise(q), natNoise(q + 17.0), natNoise(q + 31.0)) - 0.5;
          normal = normalize(normal + jitter * 2.0 * leafBreakup);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Deeper inside the clumps, a little darker.
        diffuseColor.rgb *= 0.88 + 0.24 * natNoise(vLeafPos * leafScale * 1.7 + 5.0);`,
      );
  };
  m.customProgramCacheKey = () => 'sabotown-canopy';
  return m;
}

/** The hills' material: cel <Toon> with vertex colours and big lush/dry grass patches. */
export function hillMaterial(): THREE.MeshToonMaterial {
  if (!isHighQuality()) return makeToon({ vertexColors: true });
  const m = new THREE.MeshToonMaterial({ vertexColors: true });
  m.userData.gloss = 0;
  m.onBeforeCompile = function (shader) {
    patchRim.call(this, shader);
    shader.uniforms.hillPatch = { value: HILL_PATCH };
    shader.uniforms.hillPatchSize = { value: HILL_PATCH_SIZE };
    shader.uniforms.hillDry = { value: HILL_DRY };
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vHillPos;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHillPos = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${NOISE3}\nuniform float hillPatch;\nuniform float hillPatchSize;\nuniform vec3 hillDry;\nvarying vec3 vHillPos;\nvoid main() {`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // Big patches, stretched along the wind, with a smaller ripple inside them.
          vec3 q = vec3(vHillPos.x * 0.8, 0.0, vHillPos.z * 1.25) / hillPatchSize;
          float big = natNoise(q) * 0.7 + natNoise(q * 2.9 + 3.0) * 0.3;
          diffuseColor.rgb *= 1.0 + hillPatch * (2.0 * big - 1.0);
          // Dry, yellower grass in some patches (only where it is grass: green ground).
          float green = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 6.0, 0.0, 1.0);
          float dry = smoothstep(0.5, 0.72, natNoise(q * 1.6 + 11.0)) * green;
          diffuseColor.rgb = mix(diffuseColor.rgb, hillDry * dot(diffuseColor.rgb, vec3(0.45, 0.45, 0.1)) * 1.6, dry * 0.6);
        }`,
      );
  };
  m.customProgramCacheKey = () => 'sabotown-hill';
  return m;
}
