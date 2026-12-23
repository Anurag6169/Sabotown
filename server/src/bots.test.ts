import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { FIGHT_S, PHYSICS_STEP, PICK_S, PLACE_S, PLAYER_HP, canUseWeapon, createSimWorld } from '@sabotown/shared';
import type { BotLevel } from '@sabotown/shared';
import { BotDriver } from './bots';
import { Match } from './match';
import { ArenaState } from './schema';

beforeAll(async () => {
  await RAPIER.init();
});

/** A seeded random (mulberry32), so a failing run can be replayed. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function setup(level: BotLevel, bots = 3, seed = 7) {
  const sim = createSimWorld(RAPIER);
  const feed: string[] = [];
  let shots = 0;
  let launches = 0;
  const random = seeded(seed);
  const m = new Match(
    new ArenaState(),
    sim,
    {
      feed: (t) => feed.push(t),
      shot: () => void shots++,
      projectile: () => void launches++,
      splat: () => {},
      seenPosition: (_s, t, out) => Object.assign(out, { x: t.x, y: t.y, z: t.z }),
    },
    random,
  );
  m.addPlayer('me', 'Me');
  const driver = new BotDriver(m, sim, random);
  for (let i = 0; i < bots; i++) driver.add(`bot-${i}`, level);
  const idle = { f: 0, r: 0, yaw: 0, jump: false, crouch: false };
  const run = (seconds: number, until?: () => boolean) => {
    const n = Math.round(seconds / PHYSICS_STEP);
    for (let i = 0; i < n; i++) {
      m.applyInput('me', idle, PHYSICS_STEP);
      driver.step(PHYSICS_STEP);
      m.step(PHYSICS_STEP);
      if (until?.()) return;
    }
  };
  return { m, driver, run, feed, counts: () => ({ shots, launches }) };
}

describe('practice bots', () => {
  it('join as players with distinct characters and a weapon they may use', () => {
    const { m } = setup('normal');
    const bots = [...m.state.players.values()].filter((p) => p.bot);
    expect(bots).toHaveLength(3);
    expect(new Set(bots.map((b) => b.name)).size).toBe(3);
    expect(new Set([...m.state.players.values()].map((p) => p.character)).size).toBe(4);
    for (const b of bots) expect(canUseWeapon(b.weapon, b.character)).toBe(true);
  });

  it('grab from the crate and place their item before the timers run out', () => {
    const { m, run } = setup('normal');
    expect(m.start('me')).toBeNull();
    run(PICK_S - 1);
    const bots = [...m.state.players].filter(([, p]) => p.bot);
    expect(bots.every(([id]) => m.state.crate.some((c) => c.takenBy === id))).toBe(true);
    // The human never grabs, so the pick timer ends; bots then place theirs.
    run(2, () => m.state.phase === 'place');
    expect(m.state.phase).toBe('place');
    run(PLACE_S - 1);
    expect(m.state.items.filter((i) => i.ownerId.startsWith('bot-')).length).toBe(3);
  });

  it('move, aim and hurt someone during a fight, and never stand still', () => {
    const { m, run, counts } = setup('hard');
    m.start('me');
    run(PICK_S + PLACE_S + 1, () => m.state.phase === 'fight');
    expect(m.state.phase).toBe('fight');
    const start = new Map([...m.state.players].map(([id, p]) => [id, { x: p.x, z: p.z }]));
    let damaged = false;
    run(FIGHT_S - 5, () => {
      damaged ||= [...m.state.players.values()].some((p) => p.hp < PLAYER_HP || !p.alive);
      return false;
    });
    const c = counts();
    expect(c.shots + c.launches).toBeGreaterThan(5);
    expect(damaged).toBe(true);
    for (const [id, p] of m.state.players) {
      if (!p.bot) continue;
      const s = start.get(id)!;
      // Somewhere else than its spawn (dead bots respawn there, so check score as a fallback).
      expect(Math.hypot(p.x - s.x, p.z - s.z) > 1 || p.score !== 0 || !p.alive).toBe(true);
    }
  });

  it('easy bots hit less often than hard ones', () => {
    const accuracy = (level: BotLevel) => {
      const { m, run } = setup(level, 1, 3);
      m.start('me');
      run(PICK_S + PLACE_S + 1, () => m.state.phase === 'fight');
      // Put the bot on the Blaster and the human in plain view, standing still.
      const [botId, bot] = [...m.state.players].find(([, p]) => p.bot)!;
      m.advance(); // to score
      m.setWeapon(botId, 'blaster');
      m.advance(); // next pick
      m.advance(); // place
      m.advance(); // fight
      m.debugTeleport('me', 3, 1, 8);
      m.debugTeleport(botId, 3, 1, -8);
      m.debugUnprotect('me');
      let hits = 0;
      let lastHp = PLAYER_HP;
      const me = m.state.players.get('me')!;
      run(8, () => {
        if (me.hp < lastHp) hits++;
        lastHp = me.alive ? me.hp : PLAYER_HP;
        return false;
      });
      void bot;
      return hits;
    };
    expect(accuracy('hard')).toBeGreaterThan(accuracy('easy'));
  });

  it('can be removed', () => {
    const { m, driver } = setup('easy', 2);
    driver.remove('bot-0');
    expect(m.state.players.has('bot-0')).toBe(false);
    expect(driver.ids).toEqual(['bot-1']);
  });
});
