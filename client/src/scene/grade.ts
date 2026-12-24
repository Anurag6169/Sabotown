import * as THREE from 'three';
import { Effect } from 'postprocessing';

// Final colour grade (docs/features/art/design.md): sunny storybook, not a filter.
// Warm highlights, cool blue-violet shadows that never crush to black, a soft S-curve and
// richer colour (most for dull colours, so the sky and haze gain blue without the grass going
// neon). One GLSL function, used twice so both
// qualities match:
//  - High: <GradeEffect> in the post stack, after ACES tone mapping (input in sRGB).
//  - Low: three's CustomToneMapping = ACES + the same grade, applied in every material.

export const GRADE_SHADOW = '#4b5a92'; // tint lifted into the darks
export const GRADE_SHADOW_AMOUNT = 0.07;
export const GRADE_LIGHT = '#ffeccb'; // tint for the brights (brightness kept)
export const GRADE_LIGHT_AMOUNT = 0.3;
export const GRADE_SATURATION = 0.12; // extra colour everywhere
export const GRADE_VIBRANCE = 0.18; // more extra colour for dull pixels
export const GRADE_CONTRAST = 0.18; // strength of the smoothstep S-curve

const glVec = (hex: string) => {
  const c = new THREE.Color(hex); // stored linear; the grade works in sRGB
  c.convertLinearToSRGB();
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};
const f = (n: number) => n.toFixed(4);

/** `vec3 celGrade(vec3 srgb)`: grade a display-referred (sRGB, 0..1) colour. */
export const GRADE_GLSL = /* glsl */ `
vec3 celGrade(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Shadows: lift towards cool blue-violet (painted shadow, never pure black).
  c += ${glVec(GRADE_SHADOW)} * ${f(GRADE_SHADOW_AMOUNT)} * (1.0 - l) * (1.0 - l);
  // Highlights: warm sunlight, tint normalised so it shifts hue without dimming.
  vec3 warm = ${glVec(GRADE_LIGHT)};
  warm /= dot(warm, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(vec3(1.0), warm, ${f(GRADE_LIGHT_AMOUNT)} * l * l);
  // Soft S-curve.
  c = mix(c, c * c * (3.0 - 2.0 * c), ${f(GRADE_CONTRAST)});
  // Saturation plus vibrance (more for dull pixels than for already vivid ones).
  l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = mix(vec3(l), c, 1.0 + ${f(GRADE_SATURATION)} + ${f(GRADE_VIBRANCE)} * (1.0 - sat));
  return clamp(c, 0.0, 1.0);
}
`;

/** High quality: the grade as a post effect (expects sRGB input, after tone mapping). */
export class GradeEffect extends Effect {
  constructor() {
    super(
      'CelGradeEffect',
      `${GRADE_GLSL}
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  outputColor = vec4(celGrade(inputColor.rgb), inputColor.a);
}`,
    );
    this.inputColorSpace = THREE.SRGBColorSpace;
  }
}

let installed: boolean | undefined;

/**
 * Canvas onCreated: tone map with ACES + grade (three's CustomToneMapping). On high quality
 * the post composer turns renderer tone mapping off and grades in its own pass instead.
 */
export function gradedRenderer({ gl }: { gl: THREE.WebGLRenderer }) {
  if (installGrade()) gl.toneMapping = THREE.CustomToneMapping;
}

function installGrade(): boolean {
  if (installed !== undefined) return installed;
  installed = false;
  const placeholder = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  if (!THREE.ShaderChunk.tonemapping_pars_fragment.includes(placeholder)) {
    console.warn('grade: CustomToneMapping placeholder not found; colour grade off on low quality');
    return false;
  }
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    placeholder,
    `${GRADE_GLSL}
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color );
  c = pow( max( c, 0.0 ), vec3( 1.0 / 2.2 ) );
  return pow( celGrade( c ), vec3( 2.2 ) );
}`,
  );
  installed = true;
  return true;
}
