import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  BAJRA,
  BLASTER_DAMAGE_BODY,
  BLASTER_MAGAZINE,
  CHICKEN_GUN,
  FIGHT_S,
  LANDMINE,
  PHYSICS_STEP,
  PICK_S,
  PLACE_S,
  PLAYER_HP,
  RAY_GUN,
  RESPAWN_DELAY_S,
  SCORE_S,
  SPAWN_PROTECTION_S,
  SPINNING_BLADE,
  WIN_SCORE,
  createSimWorld,
  type ProjectileHit,
  type SimWorld,
} from '@sabotown/shared';
import { Match } from './match';
import { ArenaState } from './schema';

let sim: SimWorld;
let feed: string[];
let shots: number;
let eggs = 0;
let splats: ProjectileHit[] = [];
let m: Match;

beforeAll(async () => {
  await RAPIER.init();
});

beforeEach(() => {
  sim = createSimWorld(RAPIER);
  feed = [];
  shots = 0;
  eggs = 0;
  splats = [];
  m = new Match(new ArenaState(), sim, {
    feed: (t) => feed.push(t),
    shot: () => void shots++,
    projectile: () => void eggs++,
    splat: (_p, hit) => void splats.push(hit),
    seenPosition: (_s, t, out) => Object.assign(out, { x: t.x, y: t.y, z: t.z }),
  });
  m.addPlayer('a', 'Ann');
  m.addPlayer('b', 'Bob');
});

const idle = { f: 0, r: 0, yaw: 0, jump: false, crouch: false };
/** Runs whole ticks: everyone stands still. */
function run(seconds: number) {
  const n = Math.round(seconds / PHYSICS_STEP);
  for (let i = 0; i < n; i++) {
    for (const id of m.state.players.keys()) m.applyInput(id, idle, PHYSICS_STEP);
    m.step(PHYSICS_STEP);
  }
}
const p = (id: string) => m.state.players.get(id)!;
function toFight() {
  expect(m.start('a')).toBeNull();
  m.advance(); // pick → place
  m.advance(); // place → fight
  expect(m.state.phase).toBe('fight');
}

describe('lobby', () => {
  it('gives players free slots and makes the first one host', () => {
    expect(m.state.hostId).toBe('a');
    expect([p('a').slot, p('b').slot]).toEqual([0, 1]);
    m.removePlayer('a');
    expect(m.state.hostId).toBe('b');
    m.addPlayer('c', 'Cy');
    expect(p('c').slot).toBe(0);
  });

  it('only the host starts, and only with 2+ players', () => {
    expect(m.start('b')).toMatch(/host/);
    m.removePlayer('b');
    expect(m.start('a')).toMatch(/at least/);
  });

  it('players start as different characters and can change any part of their look', () => {
    expect(p('a').character).not.toBe(p('b').character);
    expect([p('a').hat, p('a').face, p('a').outfit]).toEqual(['none', 'none', 'none']);
    expect(m.customize('a', { character: 'zib', hat: 'crown' })).toBeNull();
    expect([p('a').character, p('a').hat]).toEqual(['zib', 'crown']);
    expect(m.customize('a', { hat: 'party', face: 'shades', outfit: 'briefs' })).toBeNull();
    expect([p('a').character, p('a').hat, p('a').face, p('a').outfit]).toEqual(['zib', 'party', 'shades', 'briefs']);
    expect(m.customize('a', { character: 'pugsy' })).toBeNull();
    expect(p('a').character).toBe('pugsy');
    expect(m.customize('a', { character: 'mario' })).toMatch(/Unknown/);
    expect(m.customize('a', { hat: 42 })).toMatch(/Unknown/);
    expect(m.customize('a', { face: 'mask' })).toMatch(/Unknown/);
    // One bad part refuses the whole change.
    expect(m.customize('a', { character: 'meowl', outfit: 'suit' })).toMatch(/Unknown outfit/);
    expect([p('a').character, p('a').outfit]).toEqual(['pugsy', 'briefs']);
  });
});

describe('round flow', () => {
  it('pick ends early once everyone holds an item, then place ends when all placed', () => {
    m.start('a');
    expect(m.state.crate.length).toBe(4);
    expect(m.grab('a', 0)).toBe(true);
    expect(m.grab('b', 0)).toBe(false); // first come, first served
    expect(m.grab('b', 1)).toBe(true);
    run(PHYSICS_STEP);
    expect(m.state.phase).toBe('place');
    const ok = m.items().length === 0 && m.place('a', 10, 0, 0) && m.place('b', -10, 0, 0);
    expect(ok).toBe(true);
    run(PHYSICS_STEP);
    expect(m.state.phase).toBe('fight');
  });

  it('empty-handed players get a leftover; unplaced items are lost', () => {
    m.start('a');
    run(PICK_S + 0.1);
    expect(m.state.phase).toBe('place');
    expect(p('a').holding).not.toBe('');
    expect(p('b').holding).not.toBe('');
    run(PLACE_S + 0.1);
    expect(m.state.phase).toBe('fight');
    expect(m.state.items.length).toBe(0);
    expect(p('a').holding).toBe('');
  });

  it('a fight with no deaths gives everyone a survival point, then a new round', () => {
    toFight();
    run(FIGHT_S + 0.1);
    expect(m.state.phase).toBe('score');
    expect(p('a').score).toBe(1);
    run(SCORE_S + 0.1);
    expect(m.state.phase).toBe('pick');
    expect(m.state.round).toBe(2);
  });

  it('the match ends when someone reaches the win score', () => {
    toFight();
    p('a').score = WIN_SCORE - 1;
    run(FIGHT_S + SCORE_S + 0.2);
    expect(m.state.phase).toBe('matchOver');
    expect(m.state.winner).toBe('a');
    expect(m.start('a')).toBeNull(); // rematch
    expect(p('a').score).toBe(0);
  });

  it('the countdown counts whole seconds', () => {
    m.start('a');
    expect(m.state.secondsLeft).toBe(PICK_S);
    run(1.5);
    expect(m.state.secondsLeft).toBe(PICK_S - 1);
  });
});

describe('combat', () => {
  function faceOff() {
    toFight();
    m.debugTeleport('a', 10, 0.9, 0);
    m.debugTeleport('b', 10, 0.9, -8);
    run(SPAWN_PROTECTION_S + 0.1);
  }
  const shotAtB = { cx: 10, cy: 1.5, cz: 2, dx: 0, dy: -0.05, dz: -1 };

  it('a shot that reaches a player damages them and is broadcast', () => {
    faceOff();
    expect(m.shoot('a', shotAtB)).toBe(true);
    expect(p('b').hp).toBe(PLAYER_HP - BLASTER_DAMAGE_BODY);
    expect(p('a').ammo).toBe(BLASTER_MAGAZINE - 1);
    expect(shots).toBe(1);
    expect(p('b').kz).toBeLessThan(0); // pushed away from the shooter
  });

  it('refuses shots faster than the fire rate, from far away, or without ammo', () => {
    faceOff();
    expect(m.shoot('a', shotAtB)).toBe(true);
    expect(m.shoot('a', shotAtB)).toBe(false);
    run(0.2);
    expect(m.shoot('a', { ...shotAtB, cx: 40 })).toBe(false);
    p('a').ammo = 0;
    expect(m.shoot('a', shotAtB)).toBe(false);
  });

  it('spawn protection blocks damage', () => {
    toFight();
    m.debugTeleport('a', 10, 0.9, 0);
    m.debugTeleport('b', 10, 0.9, -8);
    m.shoot('a', shotAtB);
    expect(p('b').hp).toBe(PLAYER_HP);
  });

  it('a kill scores, respawns after the delay, and is in the feed', () => {
    faceOff();
    p('b').hp = 10;
    m.shoot('a', shotAtB);
    expect(p('b').alive).toBe(false);
    expect(p('a').score).toBe(1);
    expect(feed.at(-1)).toBe('Ann blasted Bob');
    run(RESPAWN_DELAY_S + 0.1);
    expect(p('b').alive).toBe(true);
    expect(p('b').hp).toBe(PLAYER_HP);
  });

  it('a loadout can change between rounds and while dead, not while alive in a fight', () => {
    expect(p('a').weapon).toBe('blaster');
    expect(m.setWeapon('a', 'chickenGun')).toBeNull();
    expect(p('a').ammo).toBe(CHICKEN_GUN.magazine);
    expect(m.setWeapon('a', 'bfg9000')).toMatch(/Unknown/);
    faceOff();
    expect(m.setWeapon('a', 'blaster')).toMatch(/between rounds/);
    expect(p('a').weapon).toBe('chickenGun');
    p('a').hp = 1;
    m.damage('a', 5, { by: 'b', kind: 'weapon' });
    expect(m.setWeapon('a', 'blaster')).toBeNull();
    run(RESPAWN_DELAY_S + 0.1);
    expect(p('a').ammo).toBe(BLASTER_MAGAZINE);
  });

  it('the chicken gun lobs an egg that flies, hits for direct damage and splashes', () => {
    m.setWeapon('a', 'chickenGun');
    faceOff();
    expect(m.shoot('a', shotAtB)).toBe(true);
    expect(eggs).toBe(1);
    expect(p('b').hp).toBe(PLAYER_HP); // not instant: the egg is in the air
    run(0.6);
    expect(splats).toHaveLength(1);
    expect(splats[0]!.playerId).toBe('b');
    expect(p('b').hp).toBe(PLAYER_HP - CHICKEN_GUN.damageDirect);
    expect(p('b').kz).toBeLessThan(0);
    expect(p('a').ammo).toBe(CHICKEN_GUN.magazine - 1);
  });

  it('an egg on the floor beside a player splashes them, and the kill is an egging', () => {
    m.setWeapon('a', 'chickenGun');
    faceOff();
    p('b').hp = 10;
    // Aim at the floor 1 m in front of Bob.
    const floor = { x: 10, y: 0, z: -7 };
    const cam = { x: 10, y: 1.5, z: 2 };
    const d = Math.hypot(floor.x - cam.x, floor.y - cam.y, floor.z - cam.z);
    m.shoot('a', { cx: cam.x, cy: cam.y, cz: cam.z, dx: (floor.x - cam.x) / d, dy: (floor.y - cam.y) / d, dz: (floor.z - cam.z) / d });
    run(0.6);
    expect(splats[0]?.playerId).toBeNull();
    expect(p('b').alive).toBe(false);
    expect(feed.at(-1)).toBe('Ann egged Bob');
  });

  /** A shot request from the usual camera spot behind Ann, aimed at `point`. */
  function aimAt(point: { x: number; y: number; z: number }) {
    const cam = { x: 10, y: 1.5, z: 2 };
    const d = Math.hypot(point.x - cam.x, point.y - cam.y, point.z - cam.z);
    return { cx: cam.x, cy: cam.y, cz: cam.z, dx: (point.x - cam.x) / d, dy: (point.y - cam.y) / d, dz: (point.z - cam.z) / d };
  }

  it('the ray gun zaps in small ticks at its fire rate, clinging to a player near the crosshair', () => {
    m.setWeapon('a', 'rayGun');
    faceOff();
    const tick = aimAt({ x: 10.8, y: 1.2, z: -8 }); // 0.8 m beside Bob: the beam bends onto him
    let ticks = 0;
    for (let i = 0; i < Math.round(1 / PHYSICS_STEP); i++) {
      if (m.shoot('a', tick)) ticks++; // the trigger held for a second, asking every step
      run(PHYSICS_STEP);
    }
    // 12 a second, plus at most the small burst the server allows for network jitter.
    expect(ticks).toBeGreaterThanOrEqual(RAY_GUN.fireRate);
    expect(ticks).toBeLessThanOrEqual(RAY_GUN.fireRate + 2);
    expect(p('b').hp).toBe(PLAYER_HP - ticks * RAY_GUN.damageBody);
    expect(p('a').ammo).toBe(RAY_GUN.magazine - ticks);
    expect(p('b').z).toBeLessThan(-8.5); // shoved away from the shooter
    expect(shots).toBe(ticks); // every tick is broadcast for the beam
  });

  it('a ray gun kill is a zapping', () => {
    m.setWeapon('a', 'rayGun');
    faceOff();
    p('b').hp = RAY_GUN.damageBody;
    expect(m.shoot('a', shotAtB)).toBe(true);
    expect(p('b').alive).toBe(false);
    expect(feed.at(-1)).toBe('Ann zapped Bob');
  });

  it('a character comes with their signature weapon, and no one else can pick it', () => {
    expect(m.customize('a', { character: 'pidge' })).toBeNull();
    expect(p('a').weapon).toBe('bajra');
    expect(p('a').ammo).toBe(BAJRA.magazine);
    expect(m.setWeapon('b', 'bajra')).toMatch(/Only Pidge/);
    expect(m.setWeapon('a', 'blaster')).toBeNull(); // shared guns stay open to everyone
    expect(m.setWeapon('a', 'bajra')).toBeNull();
    // Changing character drops a signature that isn't yours any more.
    expect(m.customize('a', { character: 'clucky' })).toBeNull();
    expect(p('a').weapon).toBe('blaster');
    // Mid-fight while alive, a shared gun is kept rather than swapped.
    m.setWeapon('a', 'chickenGun');
    faceOff();
    m.customize('a', { character: 'hoss' });
    expect(p('a').weapon).toBe('chickenGun');
  });

  it('a handful of bajra throws every grain as its own projectile', () => {
    m.customize('a', { character: 'pidge' });
    faceOff();
    expect(m.shoot('a', shotAtB)).toBe(true);
    expect(eggs).toBe(BAJRA.pellets);
    expect(p('a').ammo).toBe(BAJRA.magazine - 1);
    run(1);
    const onBob = splats.filter((s) => s.playerId === 'b').length;
    expect(onBob).toBeGreaterThan(0);
    expect(p('b').hp).toBe(PLAYER_HP - onBob * BAJRA.damageDirect);
  });

  it('a thrown sword skewers', () => {
    m.customize('a', { character: 'purrcival' });
    faceOff();
    p('b').hp = 10;
    expect(m.shoot('a', shotAtB)).toBe(true);
    run(1);
    expect(p('b').alive).toBe(false);
    expect(feed.at(-1)).toBe('Ann skewered Bob');
  });

  it('falling off with no recent hit is no one\'s kill', () => {
    toFight();
    m.debugTeleport('b', 30, 5, 30);
    run(3);
    expect(feed).toContain('Bob fell off the arena');
    expect(p('a').score).toBe(0);
  });
});

describe('traps', () => {
  it('stepping on your own landmine costs a point; mines re-arm next fight', () => {
    m.start('a');
    m.advance();
    m.placeItem('landmine', 'b', 10, 0, 0);
    m.advance();
    run(LANDMINE.armDelayS + SPAWN_PROTECTION_S);
    m.debugTeleport('b', 10, 0.9, 0);
    run(PHYSICS_STEP * 2);
    expect(m.state.items[0]!.exploded).toBe(true);
    expect(p('b').alive).toBe(false);
    expect(p('b').score).toBe(-1);
    run(FIGHT_S + SCORE_S);
    m.advance(); // pick → place
    m.advance(); // place → fight
    expect(m.state.items[0]!.exploded).toBe(false);
  });

  it('a chain of mines goes off together', () => {
    m.start('a');
    m.advance();
    m.placeItem('landmine', 'a', 10, 0, 0);
    m.placeItem('landmine', 'a', 12, 0, 0);
    m.advance();
    run(LANDMINE.armDelayS + SPAWN_PROTECTION_S);
    m.debugTeleport('b', 10, 0.9, 0);
    run(0.3);
    expect(m.state.items.every((i) => i.exploded)).toBe(true);
  });

  it('the spinning blade cuts for its damage and knocks the player out of reach', () => {
    m.start('a');
    m.advance();
    m.placeItem('spinningBlade', 'a', 10, 0, 0);
    m.advance();
    run(SPAWN_PROTECTION_S + 0.1);
    m.debugTeleport('b', 11.5, 0.9, 0);
    for (let i = 0; i < 120 && p('b').hp === PLAYER_HP; i++) run(PHYSICS_STEP);
    expect(p('b').hp).toBe(PLAYER_HP - SPINNING_BLADE.damage);
    expect(Math.hypot(p('b').kx, p('b').kz)).toBeGreaterThan(SPINNING_BLADE.knockback / 2);
    expect(feed).toEqual([]);
  });

  it('a bounce pad launches whoever stands on it', () => {
    m.start('a');
    m.advance();
    m.placeItem('bouncePad', 'a', 10, 0, 0);
    m.advance();
    m.debugTeleport('b', 10, 1.2, 0);
    let top = 0;
    for (let i = 0; i < 60; i++) {
      run(PHYSICS_STEP);
      top = Math.max(top, p('b').y);
    }
    expect(top).toBeGreaterThan(6);
    expect(p('b').hp).toBe(PLAYER_HP); // no damage
  });
});
