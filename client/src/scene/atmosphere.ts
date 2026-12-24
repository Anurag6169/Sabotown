import * as THREE from 'three';
import { isHighQuality } from '../systems/graphics';
import { SUN_DIRECTION } from './palette';

// Atmosphere (docs/features/art/design.md, D-017 step 5): three's distance fog, with two touches
// of realism, for every material that takes fog (the cel <Toon>, ink lines, grass):
// - sun-warmed haze: looking toward the sun, the haze turns golden, as light scatters forward;
// - valley haze: the low ground under the plateau sits in a thicker mist, so the drop reads as deep.
// Done by rewriting three's shared fog chunks once, before any shader compiles. High graphics only:
// the extra code goes into every shader, and software rendering (Low) compiles them slowly.

/** The haze colour straight toward the sun, its width (higher = tighter) and strength. */
export const FOG_SUN_COLOR = new THREE.Color('#f7dfb4');
export const FOG_SUN_POWER = 3;
export const FOG_SUN_AMOUNT = 0.6;
/** Valley mist: full below VALLEY_LOW, none above VALLEY_HIGH (m, world height), at most this much. */
export const VALLEY_HIGH = -22;
export const VALLEY_LOW = -50;
export const VALLEY_AMOUNT = 0.4;
/** The mist starts this far from the camera (m), so nothing near the player is veiled. */
export const VALLEY_FROM = 30;

const f = (n: number) => n.toFixed(4);
const v3 = (v: THREE.Vector3) => `vec3(${f(v.x)}, ${f(v.y)}, ${f(v.z)})`;
const c3 = (c: THREE.Color) => `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`;

/** GLSL for the haze factor and colour, shared with the sky dome so the horizon matches. */
export const SUN_HAZE_GLSL = /* glsl */ `
vec3 sunHaze(vec3 baseColor, vec3 dir) {
  float s = pow(max(dot(normalize(dir), ${v3(SUN_DIRECTION)}), 0.0), ${f(FOG_SUN_POWER)});
  return mix(baseColor, ${c3(FOG_SUN_COLOR)}, s * ${f(FOG_SUN_AMOUNT)});
}
`;

let installed = false;

export function installAtmosphere(): void {
  if (installed || !isHighQuality()) return;
  installed = true;
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogOffset;
#endif
`;
  C.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  // From the camera to this point, in world space (the view rotation undone).
  vFogOffset = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
#endif
`;
  C.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogOffset;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  ${SUN_HAZE_GLSL}
#endif
`;
  C.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  {
    float worldY = cameraPosition.y + vFogOffset.y;
    float valley = ( 1.0 - smoothstep( ${f(VALLEY_LOW)}, ${f(VALLEY_HIGH)}, worldY ) ) * smoothstep( ${f(VALLEY_FROM)}, ${f(VALLEY_FROM * 3)}, vFogDepth );
    fogFactor = max( fogFactor, valley * ${f(VALLEY_AMOUNT)} );
  }
  gl_FragColor.rgb = mix( gl_FragColor.rgb, sunHaze( fogColor, vFogOffset ), fogFactor );
#endif
`;
}
