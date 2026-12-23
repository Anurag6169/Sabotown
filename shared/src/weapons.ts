import {
  BLASTER_DAMAGE_BODY,
  BLASTER_DAMAGE_HEAD,
  BLASTER_FIRE_RATE,
  BLASTER_MAGAZINE,
  BLASTER_RANGE,
  BLASTER_RELOAD_S,
  HIT_KNOCKBACK,
  PLAYER_RADIUS,
} from './constants';
import {
  CAPSULE_HALF_HEIGHT,
  castSolid,
  castSolidHit,
  rayCapsule,
  resolveShot,
  type ShotResult,
  type ShotTarget,
  type SimWorld,
  type Vec3Like,
} from './sim';
import type { CharacterId } from './characters';

// The guns (docs/features/weapons/design.md). Each player picks one as their loadout; the
// server checks fire rate, ammo and hits with these numbers, the client paces and draws with
// the same ones.

interface WeaponBase {
  id: string;
  name: string;
  blurb: string;
  /** What the kill feed says: "Ann <verb> Bob". */
  verb: string;
  /** Shots per second (full auto while held); for beams, hit checks per second. */
  fireRate: number;
  magazine: number;
  reloadS: number;
  /**
   * A signature weapon belongs to one character: only they can pick it, and picking the
   * character equips it. Leave out for guns anyone can use.
   */
  character?: CharacterId;
  /** Where shots start, if not the usual gun position: [right, up, forward] from the capsule centre, m. */
  muzzle?: readonly [number, number, number];
}

/** Instant shots decided by a ray (sim.ts resolveShot). */
export interface HitscanWeapon extends WeaponBase {
  kind: 'hitscan';
  damageBody: number;
  damageHead: number;
  range: number;
  /** Knockback added per hit, m/s. */
  knockback: number;
}

/** Shots that fly: lobbed eggs and friends. */
export interface ProjectileWeapon extends WeaponBase {
  kind: 'projectile';
  /** Launch speed, m/s. */
  speed: number;
  /** Downward pull on the projectile, m/s². */
  gravity: number;
  /** Collision radius, m. */
  radius: number;
  /** Gone after this long without hitting anything, s. */
  lifeS: number;
  /** Damage to the player struck directly (they take no splash on top). */
  damageDirect: number;
  /** Splash on everyone else within `splashRadius`, linear from centre to edge. */
  splashRadius: number;
  splashCentre: number;
  splashEdge: number;
  /** Knockback at the centre of the splash and on a direct hit, m/s. */
  knockback: number;
  /** How far the crosshair's aim point can be for the arc to be solved, m. */
  aimRange: number;
  /** Projectiles per shot, fanned out in a fixed pattern (pelletVelocity); 1 when left out. */
  pellets?: number;
  /** How far the fan reaches from the aim, radians. */
  spread?: number;
  /**
   * What a direct hit does to the victim's screen (client effect): yolk, rainbow paint, snot,
   * a camera flash, dizziness or smoke. Left out: nothing.
   */
  screen?: ScreenEffect;
}

export type ScreenEffect = 'yolk' | 'paint' | 'snot' | 'flash' | 'dizzy' | 'smoke';

/**
 * A held beam: while the trigger is down it checks for hits `fireRate` times a second, each
 * check a hitscan tick (resolveBeam) that bends to cling to a player near the crosshair.
 */
export interface BeamWeapon extends WeaponBase {
  kind: 'beam';
  damageBody: number;
  damageHead: number;
  range: number;
  /** Knockback added per tick, m/s. */
  knockback: number;
  /** Half-angle of the cone around the crosshair the beam bends to cling within, radians. */
  clingCone: number;
}

export type Weapon = HitscanWeapon | ProjectileWeapon | BeamWeapon;

export const BLASTER: HitscanWeapon = {
  id: 'blaster',
  name: 'Blaster',
  blurb: 'Reliable, boring, full auto. Your mum would approve.',
  verb: 'blasted',
  kind: 'hitscan',
  fireRate: BLASTER_FIRE_RATE,
  magazine: BLASTER_MAGAZINE,
  reloadS: BLASTER_RELOAD_S,
  damageBody: BLASTER_DAMAGE_BODY,
  damageHead: BLASTER_DAMAGE_HEAD,
  range: BLASTER_RANGE,
  knockback: HIT_KNOCKBACK,
};

export const CHICKEN_GUN: ProjectileWeapon = {
  id: 'chickenGun',
  name: 'The Clucker',
  blurb: 'A rubber chicken that lays eggs at 30 m/s. Direct hits yolk their screen.',
  verb: 'egged',
  kind: 'projectile',
  fireRate: 2.5,
  magazine: 6,
  reloadS: 2,
  speed: 30,
  gravity: 14,
  radius: 0.12,
  lifeS: 3,
  damageDirect: 35,
  splashRadius: 1.8,
  splashCentre: 20,
  splashEdge: 5,
  knockback: 6,
  aimRange: 60,
  screen: 'yolk',
};

export const RAY_GUN: BeamWeapon = {
  id: 'rayGun',
  name: 'Zap-O-Matic',
  blurb: 'Retro ray gun. Hold to zap: the noodly beam clings to anyone near your crosshair.',
  verb: 'zapped',
  kind: 'beam',
  fireRate: 12,
  magazine: 36,
  reloadS: 2,
  damageBody: 5,
  damageHead: 8,
  range: 20,
  knockback: 1.2,
  clingCone: (8 * Math.PI) / 180,
};

// ------------------------------------------------------------------ signature weapons
// One per character who has one (docs/features/weapons/design.md rule 5). All thrown or lobbed.

/** The rainbow paint colours the Rainbow Pop cycles through, one per shot (by projectile id). */
export const RAINBOW = ['#ff4d5e', '#ff9f1c', '#ffe14d', '#4cd964', '#3aa0ff', '#9b5cff'] as const;

export const LOLLIPOP: ProjectileWeapon = {
  id: 'lollipop',
  name: 'Rainbow Pop',
  blurb: "Dumpling's giant swirly lollipop. Each lick fires a water bomb in the next colour of the rainbow.",
  verb: 'splashed',
  character: 'dumpling',
  kind: 'projectile',
  fireRate: 4,
  magazine: 14,
  reloadS: 2.2,
  speed: 26,
  gravity: 12,
  radius: 0.14,
  lifeS: 3,
  damageDirect: 18,
  splashRadius: 1.6,
  splashCentre: 10,
  splashEdge: 3,
  knockback: 3,
  aimRange: 50,
  screen: 'paint',
};

export const BAJRA: ProjectileWeapon = {
  id: 'bajra',
  name: 'Bajra Handful',
  blurb: "Pidge's lunch, thrown in faces: a fistful of millet that sprays wide. Brutal up close.",
  verb: 'peppered',
  character: 'pidge',
  kind: 'projectile',
  fireRate: 1.4,
  magazine: 5,
  reloadS: 2,
  speed: 30,
  gravity: 9,
  radius: 0.05,
  lifeS: 0.9,
  damageDirect: 9,
  splashRadius: 0,
  splashCentre: 0,
  splashEdge: 0,
  knockback: 1,
  aimRange: 25,
  pellets: 9,
  spread: (6 * Math.PI) / 180,
};

export const SWORD: ProjectileWeapon = {
  id: 'sword',
  name: 'Excalipurr',
  blurb: "Purrcival's sword, thrown end over end. One throw, a big hit, then a moment to fetch another.",
  verb: 'skewered',
  character: 'purrcival',
  // Leaves from the sword Purrcival holds upright in front of its chest (left paw).
  muzzle: [-0.26, 0.35, 0.36],
  kind: 'projectile',
  fireRate: 1,
  magazine: 1,
  reloadS: 1.3,
  speed: 34,
  gravity: 6,
  radius: 0.14,
  lifeS: 2.5,
  damageDirect: 55,
  splashRadius: 0,
  splashCentre: 0,
  splashEdge: 0,
  knockback: 9,
  aimRange: 80,
};

export const SNOT: ProjectileWeapon = {
  id: 'snot',
  name: 'Sinus Cannon',
  blurb: "Noodle's nose is very long and very full. Lobs green blobs that goo up the victim's screen.",
  verb: 'sneezed on',
  character: 'noodle',
  kind: 'projectile',
  fireRate: 3,
  magazine: 10,
  reloadS: 2.5,
  speed: 22,
  gravity: 16,
  radius: 0.1,
  lifeS: 3,
  damageDirect: 22,
  splashRadius: 1.2,
  splashCentre: 8,
  splashEdge: 2,
  knockback: 2,
  aimRange: 40,
  screen: 'snot',
  // The tip of Noodle's nose.
  muzzle: [0, 0.48, 0.72],
};

export const EARS: ProjectileWeapon = {
  id: 'ears',
  name: 'Ear Yeet',
  blurb: 'Mitts throws both ears at once. They grow back. Nobody knows how.',
  verb: 'eared',
  character: 'mitts',
  kind: 'projectile',
  fireRate: 1.5,
  magazine: 1,
  reloadS: 1.1,
  speed: 28,
  gravity: 10,
  radius: 0.1,
  lifeS: 2.5,
  damageDirect: 24,
  splashRadius: 0,
  splashCentre: 0,
  splashEdge: 0,
  knockback: 4,
  aimRange: 60,
  pellets: 2,
  spread: (2.5 * Math.PI) / 180,
  // From the top of Mitts's head.
  muzzle: [0, 0.6, 0],
};

export const SYRINGE: ProjectileWeapon = {
  id: 'syringe',
  name: 'Booster Shots',
  blurb: "Dr. Coo's syringes, thrown like darts. Fast and nearly straight; a hit leaves you dizzy.",
  verb: 'vaccinated',
  character: 'drcoo',
  kind: 'projectile',
  fireRate: 5,
  magazine: 8,
  reloadS: 2,
  speed: 50,
  gravity: 3,
  radius: 0.06,
  lifeS: 1.5,
  damageDirect: 14,
  splashRadius: 0,
  splashCentre: 0,
  splashEdge: 0,
  knockback: 1,
  aimRange: 75,
  screen: 'dizzy',
};

export const PHONE: ProjectileWeapon = {
  id: 'phone',
  name: 'Selfie Flash',
  blurb: "Hoss's phone fires camera flashes. A direct hit whites out the victim's screen. Posted.",
  verb: 'posted',
  character: 'hoss',
  kind: 'projectile',
  fireRate: 2,
  magazine: 6,
  reloadS: 2.5,
  speed: 60,
  gravity: 0.5,
  radius: 0.15,
  lifeS: 0.8,
  damageDirect: 16,
  splashRadius: 2,
  splashCentre: 8,
  splashEdge: 2,
  knockback: 1,
  aimRange: 48,
  screen: 'flash',
};

export const CIGARETTE: ProjectileWeapon = {
  id: 'cigarette',
  name: 'Ash Flick',
  blurb: 'Stripes flicks a lit cigarette. It bursts into a cloud of smoke that hangs around. Gross.',
  verb: 'smoked',
  character: 'stripes',
  kind: 'projectile',
  fireRate: 1.5,
  magazine: 4,
  reloadS: 2.4,
  speed: 24,
  gravity: 14,
  radius: 0.06,
  lifeS: 3,
  damageDirect: 25,
  splashRadius: 2.5,
  splashCentre: 12,
  splashEdge: 4,
  knockback: 2,
  aimRange: 45,
  screen: 'smoke',
};

export const WEAPONS = [BLASTER, CHICKEN_GUN, RAY_GUN, LOLLIPOP, BAJRA, SWORD, SNOT, EARS, SYRINGE, PHONE, CIGARETTE] as const;
export type WeaponId = (typeof WEAPONS)[number]['id'];

export const isWeaponId = (v: unknown): v is WeaponId => WEAPONS.some((w) => w.id === v);
/** The weapon for an id; unknown ids get the blaster. */
export const weaponOf = (id: string): Weapon => WEAPONS.find((w) => w.id === id) ?? BLASTER;

/** The signature weapon of a character, if it has one. */
export const signatureOf = (character: string): Weapon | undefined => WEAPONS.find((w) => w.character === character);
/** Whether a character may use a weapon: anyone for shared guns, only its owner for a signature. */
export const canUseWeapon = (weaponId: string, character: string): boolean => {
  const w = WEAPONS.find((x) => x.id === weaponId);
  return !!w && (!w.character || w.character === character);
};
/** The guns a character can pick, shared ones first, in loadout order (keys 1-9). */
export const weaponsFor = (character: string): Weapon[] => WEAPONS.filter((w) => !w.character || w.character === character);

/** How long a direct egg hit covers the victim's screen in yolk, s (client effect). */
export const YOLK_S = 1.5;

// ------------------------------------------------------------------ beams

const _toward = { x: 0, y: 0, z: 0 };

/**
 * One beam tick. A straight hitscan shot first (resolveShot: headshots count); when that misses
 * every player, the beam bends to cling to the player nearest the crosshair inside the weapon's
 * cone, if they're within range of the muzzle and nothing solid is in between. Clinging ticks are
 * body hits that end on the front of the target's capsule. `camDir` must be a unit vector.
 */
export function resolveBeam(
  sim: SimWorld,
  shooterId: string,
  camera: Vec3Like,
  camDir: Vec3Like,
  muzzle: Vec3Like,
  w: BeamWeapon,
  targets: readonly ShotTarget[],
): ShotResult | null {
  const straight = resolveShot(sim, shooterId, camera, camDir, muzzle, w.range, targets);
  if (straight?.hitId) return straight;
  let best: ShotTarget | null = null;
  let bestAngle = w.clingCone;
  let bestDistance = 0;
  for (const t of targets) {
    if (t.id === shooterId) continue;
    // The angle off the crosshair as the player sees it: measured from the camera.
    const cx = t.x - camera.x;
    const cy = t.y - camera.y;
    const cz = t.z - camera.z;
    const cd = Math.hypot(cx, cy, cz);
    if (cd < 1e-4) continue;
    const angle = Math.acos(Math.min(1, Math.max(-1, (cx * camDir.x + cy * camDir.y + cz * camDir.z) / cd)));
    if (angle >= bestAngle) continue;
    // Range and cover from the gun.
    const md = Math.hypot(t.x - muzzle.x, t.y - muzzle.y, t.z - muzzle.z);
    if (md > w.range || md < 1e-4) continue;
    _toward.x = (t.x - muzzle.x) / md;
    _toward.y = (t.y - muzzle.y) / md;
    _toward.z = (t.z - muzzle.z) / md;
    if (castSolid(sim, muzzle, _toward, md) < md - PLAYER_RADIUS) continue;
    best = t;
    bestAngle = angle;
    bestDistance = md;
  }
  if (!best) return straight;
  const dir = {
    x: (best.x - muzzle.x) / bestDistance,
    y: (best.y - muzzle.y) / bestDistance,
    z: (best.z - muzzle.z) / bestDistance,
  };
  const at = rayCapsule(muzzle, dir, best) ?? bestDistance;
  return {
    end: { x: muzzle.x + dir.x * at, y: muzzle.y + dir.y * at, z: muzzle.z + dir.z * at },
    dir,
    hitId: best.id,
    headshot: false,
  };
}

// ------------------------------------------------------------------ projectiles

/**
 * Launch velocity that lobs a projectile from `from` so its arc passes through `to`: the low
 * ballistic solution at fixed speed. Out of reach, it fires at 45° toward the target.
 */
export function lobVelocity(from: Vec3Like, to: Vec3Like, speed: number, gravity: number, out: Vec3Like): Vec3Like {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const dy = to.y - from.y;
  const r = Math.hypot(dx, dz);
  if (r < 1e-3) {
    out.x = 0;
    out.y = dy >= 0 ? speed : -speed;
    out.z = 0;
    return out;
  }
  const v2 = speed * speed;
  const disc = v2 * v2 - gravity * (gravity * r * r + 2 * dy * v2);
  const angle = disc >= 0 ? Math.atan((v2 - Math.sqrt(disc)) / (gravity * r)) : Math.PI / 4;
  const h = Math.cos(angle) * speed;
  out.x = (dx / r) * h;
  out.y = Math.sin(angle) * speed;
  out.z = (dz / r) * h;
  return out;
}

/** A flying projectile. Same shape on server and client. */
export interface Projectile {
  id: number;
  ownerId: string;
  weaponId: WeaponId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
}

export interface ProjectileHit {
  x: number;
  y: number;
  z: number;
  /** Surface normal at the hit (up for the floor); zero when it struck a player. */
  nx: number;
  ny: number;
  nz: number;
  /** The player struck directly, or null for a wall, floor or trap. */
  playerId: string | null;
}

const _o = { x: 0, y: 0, z: 0 };
const _d = { x: 0, y: 0, z: 0 };

/**
 * Moves a projectile one step and returns what it struck along the way, if anything. Players
 * are capsules grown by the projectile's radius; the owner can't be struck directly.
 * Expired projectiles return a hit where they are with no player (they just pop).
 */
export function stepProjectile(
  sim: SimWorld,
  p: Projectile,
  w: ProjectileWeapon,
  dt: number,
  targets: readonly ShotTarget[],
): ProjectileHit | null {
  p.age += dt;
  const nx = p.x + p.vx * dt;
  const ny = p.y + (p.vy - (w.gravity * dt) / 2) * dt;
  const nz = p.z + p.vz * dt;
  p.vy -= w.gravity * dt;
  _o.x = p.x;
  _o.y = p.y;
  _o.z = p.z;
  _d.x = nx - p.x;
  _d.y = ny - p.y;
  _d.z = nz - p.z;
  const len = Math.hypot(_d.x, _d.y, _d.z);
  if (len > 1e-6) {
    _d.x /= len;
    _d.y /= len;
    _d.z /= len;
    let best = len;
    let hit: ProjectileHit | null = null;
    const solid = castSolidHit(sim, _o, _d, len + w.radius);
    if (solid) {
      best = Math.max(0, solid.distance - w.radius);
      hit = { x: 0, y: 0, z: 0, nx: solid.nx, ny: solid.ny, nz: solid.nz, playerId: null };
    }
    for (const t of targets) {
      if (t.id === p.ownerId) continue;
      const d = rayCapsule(_o, _d, t, CAPSULE_HALF_HEIGHT, PLAYER_RADIUS + w.radius);
      if (d !== null && d <= best) {
        best = d;
        hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, playerId: t.id };
      }
    }
    if (hit) {
      hit.x = p.x + _d.x * best;
      hit.y = p.y + _d.y * best;
      hit.z = p.z + _d.z * best;
      p.x = hit.x;
      p.y = hit.y;
      p.z = hit.z;
      return hit;
    }
  }
  p.x = nx;
  p.y = ny;
  p.z = nz;
  if (p.age >= w.lifeS) return { x: p.x, y: p.y, z: p.z, nx: 0, ny: 0, nz: 0, playerId: null };
  return null;
}

/** Splash damage at a horizontal-and-vertical distance from the impact, or 0 outside. */
export function splashDamage(w: ProjectileWeapon, distance: number): number {
  if (w.splashRadius <= 0 || distance > w.splashRadius) return 0;
  const t = distance / w.splashRadius;
  return Math.round(w.splashCentre + (w.splashEdge - w.splashCentre) * t);
}

/** Where the crosshair points: the first arena, trap or player surface along the camera ray. */
export function aimPoint(
  sim: SimWorld,
  shooterId: string,
  camera: Vec3Like,
  dir: Vec3Like,
  range: number,
  targets: readonly ShotTarget[],
  out: Vec3Like,
): Vec3Like {
  const solid = castSolidHit(sim, camera, dir, range);
  let dist = solid ? solid.distance : range;
  for (const t of targets) {
    if (t.id === shooterId) continue;
    const d = rayCapsule(camera, dir, t);
    if (d !== null && d < dist) dist = d;
  }
  out.x = camera.x + dir.x * dist;
  out.y = camera.y + dir.y * dist;
  out.z = camera.z + dir.z * dist;
  return out;
}

/**
 * The launch velocity of pellet `i` of `n`: `base` turned by a fixed fan pattern (a sunflower
 * spiral inside `spread` radians), same speed. Fixed, not random, so the shooter's own copy
 * flies exactly where the server's does.
 */
export function pelletVelocity(base: Vec3Like, i: number, n: number, spread: number, out: Vec3Like): Vec3Like {
  const speed = Math.hypot(base.x, base.y, base.z);
  if (n <= 1 || spread <= 0 || speed < 1e-6) {
    out.x = base.x;
    out.y = base.y;
    out.z = base.z;
    return out;
  }
  const yaw = Math.atan2(base.x, base.z);
  const pitch = Math.asin(Math.max(-1, Math.min(1, base.y / speed)));
  const a = i * 2.39996323; // the golden angle
  const rr = spread * Math.sqrt((i + 0.5) / n);
  const y2 = yaw + (rr * Math.cos(a)) / Math.max(0.2, Math.cos(pitch));
  const p2 = pitch + rr * Math.sin(a);
  out.x = Math.sin(y2) * Math.cos(p2) * speed;
  out.y = Math.sin(p2) * speed;
  out.z = Math.cos(y2) * Math.cos(p2) * speed;
  return out;
}
