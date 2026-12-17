import * as THREE from 'three';

// Painterly open-air shading (visual-style, D-014): soft two-tone light with a gentle
// transition instead of hard cel bands, a warm rim of light on silhouettes, and no ink
// outlines. Every lit surface uses <Toon>, so the whole look is tuned here.
//
// Built on MeshToonMaterial (cheap, shadows and fog work) with a smooth gradient ramp and a
// rim-light patch added with onBeforeCompile. One shared program: the cache key is constant.

/** Rim light: colour and strength, on the side of shapes facing away from the camera. */
export const RIM_COLOR = new THREE.Color('#fff1c9');
export const RIM_STRENGTH = 0.35;
export const RIM_POWER = 3;

let gradient: THREE.DataTexture | null = null;

/**
 * The light ramp: shadow side stays fairly bright and cool, then a soft but clear step to
 * full light around the terminator.
 */
export function toonGradient(): THREE.DataTexture {
  if (gradient) return gradient;
  const n = 32;
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    const t = THREE.MathUtils.smoothstep(x, 0.32, 0.52);
    const v = Math.round(255 * (0.58 + 0.42 * t));
    data.set([v, v, v, 255], i * 4);
  }
  gradient = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.LinearFilter;
  gradient.magFilter = THREE.LinearFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

const rimUniforms = {
  rimColor: { value: RIM_COLOR },
  rimStrength: { value: RIM_STRENGTH },
  rimPower: { value: RIM_POWER },
};

/** Adds the rim light to a MeshToonMaterial's shader. Shared by every <Toon>. */
export function patchRim(shader: THREE.WebGLProgramParametersWithUniforms): void {
  Object.assign(shader.uniforms, rimUniforms);
  shader.fragmentShader = shader.fragmentShader
    .replace(
      'void main() {',
      'uniform vec3 rimColor;\nuniform float rimStrength;\nuniform float rimPower;\nvoid main() {',
    )
    .replace(
      '#include <opaque_fragment>',
      `{
        vec3 viewDir = normalize(vViewPosition);
        float rim = pow(1.0 - clamp(dot(viewDir, normal), 0.0, 1.0), rimPower);
        outgoingLight += rimColor * rim * rimStrength;
      }
      #include <opaque_fragment>`,
    );
}
const RIM_KEY = () => 'sabotown-rim';

/** Fur and feathers: how much the soft mottling darkens, its size and the fuzzy rim's strength. */
export const FUR_MOTTLE = 0.16;
export const FUR_SCALE = 70;
export const FUR_RIM = 0.4;

const furUniforms = { furMottle: { value: FUR_MOTTLE }, furScale: { value: FUR_SCALE }, furRim: { value: FUR_RIM } };

/**
 * Fur: the rim light plus a fine painted mottle (noise in the mesh's own space, so it sticks to
 * the body as it moves) and a soft fringe of light around the silhouette tinted by the fur colour.
 */
export function patchFur(shader: THREE.WebGLProgramParametersWithUniforms): void {
  patchRim(shader);
  Object.assign(shader.uniforms, furUniforms);
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', 'varying vec3 vFurPos;\nvoid main() {')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFurPos = position;');
  shader.fragmentShader = shader.fragmentShader
    .replace(
      'uniform vec3 rimColor;',
      `varying vec3 vFurPos;
      uniform float furMottle;
      uniform float furScale;
      uniform float furRim;
      float furHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float furNoise(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(furHash(i), furHash(i + vec3(1, 0, 0)), f.x), mix(furHash(i + vec3(0, 1, 0)), furHash(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(furHash(i + vec3(0, 0, 1)), furHash(i + vec3(1, 0, 1)), f.x), mix(furHash(i + vec3(0, 1, 1)), furHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      uniform vec3 rimColor;`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        // Strands: stretched along the local up axis, two octaves.
        vec3 q = vFurPos * furScale * vec3(1.0, 0.35, 1.0);
        float n = furNoise(q) * 0.65 + furNoise(q * 2.7) * 0.35;
        diffuseColor.rgb *= 1.0 - furMottle * n;
      }`,
    )
    .replace(
      '#include <opaque_fragment>',
      `{
        vec3 furView = normalize(vViewPosition);
        float fringe = pow(1.0 - clamp(dot(furView, normal), 0.0, 1.0), 2.0);
        outgoingLight += mix(diffuseColor.rgb, vec3(1.0), 0.5) * fringe * furRim;
      }
      #include <opaque_fragment>`,
    );
}
const FUR_KEY = () => 'sabotown-fur';

/** Makes a standalone (non-JSX) material with the same look. */
export function makeToon(params: THREE.MeshToonMaterialParameters): THREE.MeshToonMaterial {
  const m = new THREE.MeshToonMaterial({ gradientMap: toonGradient(), ...params });
  m.onBeforeCompile = patchRim;
  m.customProgramCacheKey = RIM_KEY;
  return m;
}

/** The game's standard material. `emissive` makes it glow (picked up by bloom). */
export function Toon({
  color,
  emissive,
  emissiveIntensity = 1.5,
  transparent,
  opacity,
  depthWrite,
  side,
  map,
  vertexColors,
  fur,
}: {
  color: string;
  /** Fur or feathers: soft mottling and a fuzzy rim (patchFur). */
  fur?: boolean;
  /** A painted texture (multiplied by `color`). */
  map?: THREE.Texture | null;
  /** Use the geometry's per-vertex colours (multiplied by `color`). */
  vertexColors?: boolean;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
  side?: THREE.Side;
}) {
  return (
    <meshToonMaterial
      color={color}
      gradientMap={toonGradient()}
      emissive={emissive ?? '#000000'}
      emissiveIntensity={emissive ? emissiveIntensity : 0}
      transparent={transparent}
      opacity={opacity}
      depthWrite={depthWrite}
      side={side}
      map={map ?? null}
      vertexColors={vertexColors ?? false}
      onBeforeCompile={fur ? patchFur : patchRim}
      customProgramCacheKey={fur ? FUR_KEY : RIM_KEY}
    />
  );
}
