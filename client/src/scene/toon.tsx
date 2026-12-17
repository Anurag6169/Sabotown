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
}: {
  color: string;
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
      onBeforeCompile={patchRim}
      customProgramCacheKey={RIM_KEY}
    />
  );
}
