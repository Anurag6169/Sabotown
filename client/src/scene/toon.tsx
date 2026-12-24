import * as THREE from 'three';
import { isHighQuality } from '../systems/graphics';

// Cel shading with bits of realism (visual-style, D-017): the sun paints two flat tones, lit and
// shadow, split by a crisp, anti-aliased line; cast shadows snap to the same two tones; inside the
// lit tone the surface still turns gently with the light, so forms read as solid; a crisp rim of
// light catches sunlit silhouettes; shiny things (`gloss`) get a hard-edged highlight. The shadow
// tone is the cool sky and bounce fill (scene/Lighting.tsx), never black. Every lit surface uses
// <Toon> or patchRim, so the whole look is tuned here.
//
// Built on MeshToonMaterial (cheap; shadows and fog work) with its direct-light function replaced
// in onBeforeCompile. One shared program for all of them: the cache key is constant, while
// `gloss` is a per-material uniform.

/** Where the light/shadow line falls, as the cosine between surface and sun (0 = side-on). */
export const CEL_EDGE = 0.08;
/** Softness of the line, in screen pixels' worth of change (anti-aliasing, not a gradient). */
export const CEL_SOFT = 1.3;
/** How far the lit tone darkens toward the line: the "bit of realism" that keeps forms round. */
export const CEL_FORM = 0.22;
/** Cast shadows: shadow-map values between these become the two tones (a crisp but clean edge). */
export const CEL_SHADOW_EDGE: readonly [number, number] = [0.35, 0.6];

/** Rim light: colour and strength, on sunlit silhouettes. */
export const RIM_COLOR = new THREE.Color('#fff4d6');
export const RIM_STRENGTH = 0.32;
/** Fresnel value where the rim starts (higher = thinner rim). */
export const RIM_EDGE = 0.68;
/** Kept for callers that still read it; the cel rim uses RIM_EDGE. */
export const RIM_POWER = 3;

/** Highlight on glossy materials: size (higher = smaller) and strength. */
export const GLOSS_SIZE = 0.92;
export const GLOSS_STRENGTH = 0.9;
/**
 * Glossy things also mirror a hard horizon: sky above (brighter), ground below (darker), split by
 * a crisp line, so metal reads as metal on any shape. Multipliers at full gloss.
 */
export const GLOSS_SKY = 1.15;
export const GLOSS_GROUND = 0.58;

/**
 * Gloss for painted surfaces, by texture name (the textures carry it in `userData.gloss`, so a
 * part painted with steel shines without saying so). A `<Toon gloss>` overrides it.
 */
export const SURFACE_GLOSS: Readonly<Record<string, number>> = {
  steel: 0.9,
  tin: 0.75,
  galv: 0.55,
  mail: 0.45,
  leather: 0.3,
};

/** Marks a painted texture with its surface's gloss (call when the texture is made). */
export function tagGloss(key: string, t: THREE.Texture): void {
  const g = SURFACE_GLOSS[key.split(':')[0]!];
  if (g !== undefined) t.userData.gloss = g;
}

/**
 * Brush variation on untextured surfaces: a soft, low-frequency shift in brightness (± this
 * share) in the mesh's own space, so flat colour reads as painted rather than printed. Textured
 * and furry surfaces carry their own. High graphics only: it is a noise lookup on every pixel.
 */
export const PAINT_AMOUNT = 0.06;
/** Brush blotches per metre. */
export const PAINT_SCALE = 5;

let gradient: THREE.DataTexture | null = null;

/** The legacy toon ramp (MeshToonMaterial still wants one); the cel light ignores it. */
export function toonGradient(): THREE.DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  gradient.needsUpdate = true;
  return gradient;
}

const celUniforms = {
  rimColor: { value: RIM_COLOR },
  rimStrength: { value: RIM_STRENGTH },
  rimEdge: { value: RIM_EDGE },
  celEdge: { value: CEL_EDGE },
  celSoft: { value: CEL_SOFT },
  celForm: { value: CEL_FORM },
  celShadowEdge: { value: new THREE.Vector2(...CEL_SHADOW_EDGE) },
  glossSize: { value: GLOSS_SIZE },
  glossStrength: { value: GLOSS_STRENGTH },
  paintScale: { value: PAINT_SCALE },
  glossSky: { value: GLOSS_SKY },
  glossGround: { value: GLOSS_GROUND },
};

/** The direct light, replacing three's RE_Direct_Toon. `celShadow` is the sun's shadow-map value. */
const CEL_LIGHT = /* glsl */ `
varying vec3 vViewPosition;
struct ToonMaterial { vec3 diffuseColor; };
uniform float celEdge;
uniform float celSoft;
uniform float celForm;
uniform vec2 celShadowEdge;
uniform float celGloss;
uniform float glossSize;
uniform float glossStrength;
float celShadow = 1.0;
float celLit = 0.0;

void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
  float dotNL = dot( geometryNormal, directLight.direction );
  float w = max( fwidth( dotNL ) * celSoft, 1e-3 );
  float band = smoothstep( celEdge - w, celEdge + w, dotNL );
  float lit = band * smoothstep( celShadowEdge.x, celShadowEdge.y, celShadow );
  float form = 1.0 - celForm * ( 1.0 - clamp( dotNL, 0.0, 1.0 ) );
  celLit = max( celLit, lit );
  reflectedLight.directDiffuse += directLight.color * ( lit * form ) * BRDF_Lambert( material.diffuseColor );
  // A hard-edged highlight on glossy things (eyes, metal, candy). Safe pow base: no NaN on any GPU.
  vec3 h = normalize( directLight.direction + geometryViewDir );
  float nh = clamp( dot( geometryNormal, h ), 1e-4, 1.0 );
  float sw = max( fwidth( nh ) * celSoft, 1e-4 );
  float spot = smoothstep( glossSize - sw, glossSize + sw, nh );
  reflectedLight.directSpecular += directLight.color * spot * lit * celGloss * glossStrength * RECIPROCAL_PI;
}

void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}

#define RE_Direct RE_Direct_Toon
#define RE_IndirectDiffuse RE_IndirectDiffuse_Toon
`;

const PAINT_GLSL = /* glsl */ `
#ifdef CEL_PAINT
varying vec3 vPaintPos;
#endif
uniform float paintAmount;
uniform float paintScale;
uniform float glossSky;
uniform float glossGround;
float paintHash(vec3 p) { return fract(sin(dot(p, vec3(41.3, 289.1, 157.7))) * 43758.5453); }
float paintNoise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(paintHash(i), paintHash(i + vec3(1, 0, 0)), f.x), mix(paintHash(i + vec3(0, 1, 0)), paintHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(paintHash(i + vec3(0, 0, 1)), paintHash(i + vec3(1, 0, 1)), f.x), mix(paintHash(i + vec3(0, 1, 1)), paintHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;

const DIR_SHADOW = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]';

/** three's light loop, with the sun's shadow kept as a value for the cel bands instead of dimming the light. */
function celLightsBegin(): string {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  if (!chunk.includes(DIR_SHADOW)) throw new Error('toon.tsx: three.js light chunk changed; update celLightsBegin');
  return chunk
    .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tcelShadow = 1.0;')
    .replace(DIR_SHADOW, 'celShadow = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]');
}

/**
 * Cel shading for a MeshToonMaterial's shader: the two-tone sun, banded shadows, crisp rim and
 * optional gloss. Shared by every <Toon>; the name is historical (it began as a rim light).
 * Called as a material's onBeforeCompile, `this` is the material: its `userData.gloss` (0-1) sets
 * the highlight.
 */
export function patchRim(this: THREE.Material | void, shader: THREE.WebGLProgramParametersWithUniforms): void {
  Object.assign(shader.uniforms, celUniforms);
  const gloss = this && 'userData' in this ? Number(this.userData.gloss ?? 0) : 0;
  shader.uniforms.celGloss = { value: gloss };
  shader.uniforms.paintAmount = { value: PAINT_AMOUNT };
  const paint = isHighQuality();
  if (paint)
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vPaintPos;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaintPos = position;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <lights_toon_pars_fragment>', CEL_LIGHT)
    .replace('#include <lights_fragment_begin>', celLightsBegin())
    .replace('void main() {', `${paint ? '#define CEL_PAINT\n' : ''}${PAINT_GLSL}uniform vec3 rimColor;\nuniform float rimStrength;\nuniform float rimEdge;\nvoid main() {`)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      #if defined( CEL_PAINT ) && !defined( USE_MAP )
      {
        vec3 q = vPaintPos * paintScale;
        float n = paintNoise(q) * 0.7 + paintNoise(q * 2.3 + 17.0) * 0.3;
        // Fades out with distance, where blotches would only shimmer.
        float near = 1.0 - smoothstep( 15.0, 40.0, length( vViewPosition ) );
        diffuseColor.rgb *= 1.0 + paintAmount * near * (2.0 * n - 1.0);
      }
      #endif`,
    )
    .replace(
      '#include <opaque_fragment>',
      `{
        // Crisp rim on sunlit silhouettes, a faint one on the shadow side.
        vec3 viewDir = normalize( vViewPosition );
        float fres = 1.0 - clamp( dot( viewDir, normal ), 0.0, 1.0 );
        float rw = max( fwidth( fres ) * 1.2, 1e-3 );
        float rim = smoothstep( rimEdge - rw, rimEdge + rw, fres );
        // Only on silhouettes, not on ground and grass seen at a low angle (they face up).
        float worldUp = ( vec4( normal, 0.0 ) * viewMatrix ).y;
        rim *= 1.0 - smoothstep( 0.55, 0.9, worldUp );
        outgoingLight += rimColor * rim * rimStrength * ( 0.25 + 0.75 * celLit );
        if ( celGloss > 0.0 ) {
          // The mirrored horizon: the view ray bounced off the surface, sky or ground.
          vec3 bounce = reflect( -viewDir, normal );
          float up = ( vec4( bounce, 0.0 ) * viewMatrix ).y;
          float hw = max( fwidth( up ) * 1.2, 1e-3 );
          float sky = smoothstep( 0.1 - hw, 0.1 + hw, up );
          outgoingLight *= mix( 1.0, mix( glossGround, glossSky, sky ), celGloss );
        }
      }
      #include <opaque_fragment>`,
    );
}
const RIM_KEY = () => 'sabotown-cel';

/** Fur and feathers: how much the soft mottling darkens, its size and the fuzzy rim's strength. */
export const FUR_MOTTLE = 0.16;
export const FUR_SCALE = 70;
export const FUR_RIM = 0.4;

const furUniforms = { furMottle: { value: FUR_MOTTLE }, furScale: { value: FUR_SCALE }, furRim: { value: FUR_RIM } };

/**
 * Fur: the rim light plus a fine painted mottle (noise in the mesh's own space, so it sticks to
 * the body as it moves) and a soft fringe of light around the silhouette tinted by the fur colour.
 */
export function patchFur(this: THREE.Material | void, shader: THREE.WebGLProgramParametersWithUniforms): void {
  patchRim.call(this, shader);
  Object.assign(shader.uniforms, furUniforms);
  shader.uniforms.paintAmount = { value: 0 };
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
        outgoingLight += mix(diffuseColor.rgb, vec3(1.0), 0.5) * fringe * furRim * (0.35 + 0.65 * celLit);
      }
      #include <opaque_fragment>`,
    );
}
const FUR_KEY = () => 'sabotown-cel-fur';

/** Makes a standalone (non-JSX) material with the same look. */
export function makeToon(params: THREE.MeshToonMaterialParameters, gloss = 0): THREE.MeshToonMaterial {
  const m = new THREE.MeshToonMaterial({ gradientMap: toonGradient(), ...params });
  m.userData.gloss = gloss;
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
  gloss,
}: {
  color: string;
  /** Shininess 0-1: a hard-edged highlight (eyes, metal, candy, plastic). */
  gloss?: number;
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
      userData={{ gloss: gloss ?? (map?.userData.gloss as number | undefined) ?? 0 }}
      onBeforeCompile={fur ? patchFur : patchRim}
      customProgramCacheKey={fur ? FUR_KEY : RIM_KEY}
    />
  );
}
