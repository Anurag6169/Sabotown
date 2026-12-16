// Client-only feel settings (camera, mouse). Gameplay numbers live in @sabotown/shared.
export const MOUSE_SENSITIVITY = 0.0025; // radians per pixel
export const PITCH_MIN = -1.2; // looking down, radians
export const PITCH_MAX = 0.9; // looking up, radians

/** Third-person camera offset from the eye point, in camera space (right, up, back). */
export const CAMERA_OFFSET = [0.6, 0.3, 3.5] as const;
export const CAMERA_MIN_DISTANCE = 0.3;
// Eye height and muzzle offset are gameplay numbers (the server uses them): see @sabotown/shared.

export const TRACER_LIFETIME_S = 0.06;
export const HIT_FLASH_S = 0.1;
export const KILL_FEED_LIFETIME_S = 4;
