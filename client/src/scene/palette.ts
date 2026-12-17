import * as THREE from 'three';

// The world's shared colours and light direction (docs/features/art/design.md). Sky, fog,
// lighting, grass and the distant landscape all read these, so the haze and the horizon match.

/** Sky straight overhead. */
export const SKY_TOP = new THREE.Color('#3f8fd8');
/** Sky at the horizon; also the fog colour, so distant land melts into it. */
export const HORIZON = new THREE.Color('#c2ddf0');
/** Below the horizon (seen past the cliffs): a slightly deeper haze. */
export const SKY_BOTTOM = new THREE.Color('#a9cbe0');

/** Linear fog: clear up to FOG_NEAR, fully horizon-coloured at FOG_FAR (m). */
export const FOG_NEAR = 60;
export const FOG_FAR = 300;

/** Unit direction *toward* the sun (late morning, behind-left of the build camera). */
export const SUN_DIRECTION = new THREE.Vector3(0.45, 0.78, 0.43).normalize();
export const SUN_COLOR = new THREE.Color('#fff0d2');

/** Grass, from the root to the sun-lit tip, and the ground under it. */
export const GRASS_ROOT = new THREE.Color('#3f7a2c');
export const GRASS_TIP = new THREE.Color('#a8d65a');
export const GROUND = new THREE.Color('#6f9a3c');
