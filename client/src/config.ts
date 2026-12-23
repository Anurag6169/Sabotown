// Client-only feel settings (camera, mouse). Gameplay numbers live in @sabotown/shared.
export const MOUSE_SENSITIVITY = 0.0025; // radians per pixel
export const PITCH_MIN = -1.2; // looking down, radians
export const PITCH_MAX = 0.9; // looking up, radians

/** Third-person camera offset from the eye point, in camera space (right, up, back). */
export const CAMERA_OFFSET = [0.6, 0.3, 3.5] as const;
export const CAMERA_MIN_DISTANCE = 0.3;
/** Field of view standing still, degrees; widens by up to CAMERA_SPEED_FOV at top speed. */
export const CAMERA_BASE_FOV = 70;
export const CAMERA_SPEED_FOV = 12;
/** Camera tilt away from a wall you run on, radians. */
export const CAMERA_WALLRUN_ROLL = 0.14;
/** How far the camera ducks during a slide, m. */
export const CAMERA_SLIDE_DROP = 0.45;
// Eye height and muzzle offset are gameplay numbers (the server uses them): see @sabotown/shared.

// --- Scope-in: hold the right mouse button in a fight (systems/aim.ts) ---
/** Time to scope in or out, s. */
export const AIM_EASE_S = 0.15;
/**
 * How much scoping in magnifies, by kind of weapon: the view narrows by this factor and mouse
 * look slows by it. Strong for the Blaster, mild for throws so the whole arc stays in view.
 */
export const AIM_ZOOM_BY_KIND = { hitscan: 1.8, beam: 1.35, projectile: 1.12 } as const;
/** Weapons that zoom differently from their kind: flat, long throws zoom more, short lobs less. */
export const AIM_ZOOM: Readonly<Record<string, number>> = { sword: 1.3, syringe: 1.3, phone: 1.25, bajra: 1.06, snot: 1.06, cigarette: 1.08 };
/** Scoped camera offset from the eye (right, up, back), by kind: in tight over the right shoulder, a little lower. */
export const AIM_CAMERA_OFFSET = {
  hitscan: [0.82, 0.12, 1.75],
  beam: [0.88, 0.15, 2.1],
  // Further right: big held throwables (the lollipop) sit left of the crosshair, not on it.
  projectile: [1.05, 0.2, 2.6],
} as const;

/** Throw arc (entities/AimArc.tsx): dot spacing near the player, m; it grows by this share of the distance from the camera. */
export const AIM_ARC_SPACING = 0.5;
export const AIM_ARC_SPACING_GROWTH = 0.022;
/** Dots per second flowing along the arc toward the target. */
export const AIM_ARC_FLOW = 1.6;
/** Dot radius near the camera, m, and the smallest it may look far away, radians. */
export const AIM_ARC_DOT_RADIUS = 0.06;
export const AIM_ARC_DOT_ANGLE = 0.0042;
/** Arc colour per thrown weapon; the Rainbow Pop cycles through the rainbow instead. */
export const AIM_ARC_COLOURS: Readonly<Record<string, string>> = {
  chickenGun: '#ffd25e',
  bajra: '#f0d68c',
  sword: '#cfe3ff',
  snot: '#9be05a',
  ears: '#f2a7a4',
  syringe: '#62e0d4',
  phone: '#fff3b0',
  cigarette: '#ff9a52',
};

/**
 * Camera kick when you fire, at its peak (rad, m): guns kick up, throws punch forward. Visual
 * only: shots still go where the crosshair points. Springs back at KICK_RECOVERY per second.
 */
export const KICK = {
  hitscan: { pitch: 0.012, push: -0.03, roll: 0 },
  beam: { pitch: 0.0025, push: 0, roll: 0.003 },
  projectile: { pitch: -0.007, push: 0.14, roll: 0.012 },
} as const;
export const KICK_RECOVERY = 18;

export const TRACER_LIFETIME_S = 0.06;
export const HIT_FLASH_S = 0.1;
export const KILL_FEED_LIFETIME_S = 4;
