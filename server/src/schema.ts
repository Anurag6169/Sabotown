import { schema, t, type SchemaType } from '@colyseus/schema';

// Synced room state (docs/features/netcode/design.md). Clients decode it by reflection, so
// these definitions live only here; shared/ holds the plain shapes the client reads.

/**
 * One connected player. The movement fields (x … slideCooldown) are what the client's reconciler
 * mirrors; the server writes them only through stepMove, damage, launches and spawns.
 */
export const Player = schema(
  {
    // Movement (shared/src/movement.ts MoveState). float32 = the precision stepMove rounds to.
    x: t.float32(),
    y: t.float32(),
    z: t.float32(),
    vx: t.float32(),
    vy: t.float32(),
    vz: t.float32(),
    kx: t.float32(),
    kz: t.float32(),
    grounded: t.boolean(),
    active: t.boolean(),
    /** MoveMode: 0 ground, 1 air, 2 slide, 3 wall-run. Also drives remote players' poses. */
    mode: t.uint8(),
    modeTime: t.float32(),
    airTime: t.float32(),
    airJumps: t.uint8(),
    wallNx: t.float32(),
    wallNz: t.float32(),
    wallCooldown: t.float32(),
    slideCooldown: t.float32(),
    /** Facing, from the latest input; remote players are drawn with it. */
    yaw: t.float32(),

    name: t.string(),
    /** Join slot 0-3: spawn point and colour. */
    slot: t.uint8(),
    /** Looks only (shared/src/characters.ts): a CharacterId, HatId, FaceId and OutfitId. */
    character: t.string(),
    hat: t.string(),
    face: t.string(),
    outfit: t.string(),
    /** Loadout (shared/src/weapons.ts WeaponId). */
    weapon: t.string(),
    hp: t.int16(),
    alive: t.boolean(),
    ammo: t.uint8(),
    reloading: t.boolean(),
    /** Bumped on every hit so clients can flash the body. */
    hits: t.uint16(),
    score: t.int16(),
    roundPoints: t.int16(),
    /** Item picked this round and not placed yet ('' = none). */
    holding: t.string(),
    /** A practice bot, played by the server (server/src/bots.ts). */
    bot: t.boolean(),
  },
  'Player',
);
export type Player = SchemaType<typeof Player>;

export const CrateSlot = schema(
  {
    uid: t.uint8(),
    itemId: t.string(),
    /** Session id of whoever took it ('' = free). */
    takenBy: t.string(),
  },
  'CrateSlot',
);
export type CrateSlot = SchemaType<typeof CrateSlot>;

export const Item = schema(
  {
    uid: t.uint32(),
    itemId: t.string(),
    ownerId: t.string(),
    x: t.float32(),
    z: t.float32(),
    rot: t.uint8(),
    round: t.uint8(),
    /** Landmines: gone off this fight. */
    exploded: t.boolean(),
  },
  'Item',
);
export type Item = SchemaType<typeof Item>;

export const ArenaState = schema(
  {
    /** 'lobby' | 'pick' | 'place' | 'fight' | 'score' | 'matchOver' */
    phase: t.string(),
    round: t.uint8(),
    /** Whole seconds left in the phase, updated once a second. */
    secondsLeft: t.uint8(),
    hostId: t.string(),
    winner: t.string(),
    players: t.map(Player),
    crate: t.array(CrateSlot),
    items: t.array(Item),
    /** A single-player practice room: one human plus bots, closed to friends. */
    practice: t.boolean(),
    /** Practice bots' skill: 'easy' | 'normal' | 'hard'. */
    botLevel: t.string(),
  },
  'ArenaState',
);
export type ArenaState = SchemaType<typeof ArenaState>;

/** One client input per fixed step (shared/src/movement.ts MoveCommand). Flat primitives only. */
export const MoveInput = schema(
  {
    f: t.int8(),
    r: t.int8(),
    yaw: t.float32(),
    jump: t.boolean(),
    crouch: t.boolean(),
  },
  'MoveInput',
);
export type MoveInput = SchemaType<typeof MoveInput>;
