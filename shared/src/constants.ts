// Gameplay numbers shared by client and (from M2) server.
// Each number's home is a design note in docs/features/: change it there first, then here.
// Units: metres, seconds, HP, points.

// --- World ---
export const PHYSICS_STEP = 1 / 60;
export const GRAVITY = 9.81;
export const KILL_PLANE_Y = -20;

// --- Arena (docs/GDD.md feature index: Arena) ---
export const ARENA_SIZE = 40;
/** Spawn points, centre of the player capsule. Players spawn here; no items within SPAWN_NO_PLACE_RADIUS. */
export const SPAWN_POINTS: readonly (readonly [number, number, number])[] = [
  [-14, 1, -14],
  [14, 1, -14],
  [-14, 1, 14],
  [14, 1, 14],
];

// --- Player body ---
export const PLAYER_HEIGHT = 1.8;
export const PLAYER_RADIUS = 0.35;

// --- Combat (docs/features/combat/design.md) ---
export const PLAYER_HP = 100;
export const BLASTER_DAMAGE_BODY = 20;
export const BLASTER_DAMAGE_HEAD = 40;
export const BLASTER_FIRE_RATE = 5; // shots per second
export const BLASTER_MAGAZINE = 12;
export const BLASTER_RELOAD_S = 1.5;
export const BLASTER_RANGE = 100;
export const HIT_KNOCKBACK = 3; // m/s added per hit
export const KNOCKBACK_DECAY = 4; // per second (exponential)
export const WALK_SPEED = 6;
export const JUMP_HEIGHT = 1.2;
export const JUMP_VELOCITY = Math.sqrt(2 * GRAVITY * JUMP_HEIGHT);
export const RESPAWN_DELAY_S = 3;
export const SPAWN_PROTECTION_S = 1.5;
export const KILL_CREDIT_WINDOW_S = 5;
export const LAG_COMP_CAP_MS = 200;

// --- Round flow (docs/features/round-flow/design.md) ---
export const PICK_S = 10;
export const PLACE_S = 20;
export const FIGHT_S = 60;
export const SCORE_S = 5;
export const WIN_SCORE = 15;
export const MAX_ROUNDS = 12;
export const POINTS = {
  weaponKill: 1,
  trapKill: 2,
  ownTrapDeath: -1,
  survival: 1,
} as const;

// --- Traps (docs/features/traps/design.md) ---
export const PLACEMENT_GRID = 0.5;
export const SPAWN_NO_PLACE_RADIUS = 3;
export const ITEM_CAP = 40;
