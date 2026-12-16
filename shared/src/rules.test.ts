import { describe, expect, it } from 'vitest';
import {
  BOUNCE_PAD,
  ITEM_CAP,
  LANDMINE,
  PLAYER_HEIGHT,
  SPINNING_BLADE,
  addWithCap,
  bladeContact,
  checkPlacement,
  falloffDamage,
  footprint,
  landmineDamage,
  landmineTriggered,
  matchOutcome,
  onBouncePad,
  pointsForDeath,
  randomValidSpot,
  snapToGrid,
  survivalPoints,
  type PlacedItem,
} from './index';

/** Capsule centre for someone standing on the floor at (x, z), feet raised by `lift`. */
const standing = (x: number, z: number, lift = 0) => ({ x, y: PLAYER_HEIGHT / 2 + lift, z });
const item = (itemId: PlacedItem['itemId'], x: number, z: number, uid = 1): PlacedItem => ({
  uid,
  itemId,
  ownerId: 'a',
  x,
  z,
  rot: 0,
  round: 1,
});

describe('placement', () => {
  it('snaps to the 0.5 m grid', () => {
    expect(snapToGrid(1.26)).toBe(1.5);
    expect(snapToGrid(-0.24)).toBeCloseTo(0);
  });

  it('swaps the footprint on odd rotations', () => {
    expect(footprint('wall', 0)).toEqual([2, 0.5]);
    expect(footprint('wall', 1)).toEqual([0.5, 2]);
  });

  it('accepts an open spot', () => {
    expect(checkPlacement('landmine', 5, 10, 0, [])).toEqual({ ok: true });
  });

  it('refuses spots off the arena', () => {
    expect(checkPlacement('landmine', 19.75, 0, 0, [])).toEqual({ ok: false, reason: 'off-arena' });
    expect(checkPlacement('landmine', 19.5, 0, 0, [])).toEqual({ ok: true });
  });

  it('refuses spots within 3 m of a spawn point', () => {
    // Spawn at (-14, -14); a 1 m mine centred 3.4 m away has its near edge 2.9 m away.
    expect(checkPlacement('landmine', -14 + 3.4, -14, 0, [])).toEqual({ ok: false, reason: 'spawn' });
    expect(checkPlacement('landmine', -14 + 3.5, -14, 0, [])).toEqual({ ok: true });
  });

  it('refuses overlapping items but allows touching edges', () => {
    const placed = [item('landmine', 5, 5)];
    expect(checkPlacement('landmine', 5.5, 5, 0, placed)).toEqual({ ok: false, reason: 'overlap' });
    expect(checkPlacement('landmine', 6, 5, 0, placed)).toEqual({ ok: true });
  });

  it('refuses spots on top of cover', () => {
    expect(checkPlacement('landmine', 0, 0, 0, [])).toEqual({ ok: false, reason: 'cover' });
  });

  it('drops the oldest item past the cap', () => {
    let placed: PlacedItem[] = [];
    for (let i = 0; i < ITEM_CAP + 2; i++) placed = addWithCap(placed, item('landmine', 0, 0, i));
    expect(placed).toHaveLength(ITEM_CAP);
    expect(placed[0]!.uid).toBe(2);
  });

  it('finds a valid random spot', () => {
    const spot = randomValidSpot('spinningBlade', []);
    expect(spot).not.toBeNull();
    expect(checkPlacement('spinningBlade', spot!.x, spot!.z, spot!.rot, []).ok).toBe(true);
  });
});

describe('landmine', () => {
  it('triggers inside its radius only, and only near the floor', () => {
    expect(landmineTriggered(0, 0, standing(0.9, 0))).toBe(true);
    expect(landmineTriggered(0, 0, standing(1.1, 0))).toBe(false);
    expect(landmineTriggered(0, 0, standing(0, 0, 1))).toBe(false);
  });

  it('deals centre damage at the middle and edge damage at the blast radius', () => {
    expect(landmineDamage(0, 0, standing(0, 0))).toBe(LANDMINE.damageCentre);
    expect(landmineDamage(0, 0, standing(LANDMINE.blastRadius, 0))).toBe(LANDMINE.damageEdge);
    expect(landmineDamage(0, 0, standing(LANDMINE.blastRadius + 0.1, 0))).toBe(0);
  });

  it('falls off linearly', () => {
    expect(falloffDamage(1.5, 3, 100, 30)).toBe(65);
  });
});

describe('spinning blade', () => {
  const r = SPINNING_BLADE.radius;
  it('hits someone on the bar line within reach', () => {
    expect(bladeContact(0, 0, 0, standing(r - 0.5, 0))).toBe(true); // bar along +X at angle 0
    expect(bladeContact(0, 0, 0, standing(-(r - 0.5), 0))).toBe(true); // both ends cut
    expect(bladeContact(0, 0, Math.PI / 2, standing(0, -(r - 0.5)))).toBe(true); // bar along -Z
  });

  it('misses someone off the bar line, out of reach, or jumping over it', () => {
    expect(bladeContact(0, 0, 0, standing(0, r - 0.5))).toBe(false);
    expect(bladeContact(0, 0, 0, standing(r + 0.5, 0))).toBe(false);
    expect(bladeContact(0, 0, 0, standing(r - 0.5, 0, 1.05))).toBe(false);
  });
});

describe('bounce pad', () => {
  const size = [1.5, 1.5] as const;
  it('launches someone standing on it', () => {
    expect(onBouncePad(0, 0, size, standing(0.5, -0.5, BOUNCE_PAD.height))).toBe(true);
  });
  it('ignores someone beside it or high above it', () => {
    expect(onBouncePad(0, 0, size, standing(1, 0))).toBe(false);
    expect(onBouncePad(0, 0, size, standing(0, 0, 2))).toBe(false);
  });
});

describe('scoring', () => {
  it('gives +1 for a weapon kill and +2 for a trap kill', () => {
    expect(pointsForDeath('b', { by: 'a', kind: 'weapon' })).toEqual([['a', 1]]);
    expect(pointsForDeath('b', { by: 'a', kind: 'trap' })).toEqual([['a', 2]]);
  });

  it('takes 1 point for dying to your own trap', () => {
    expect(pointsForDeath('a', { by: 'a', kind: 'trap' })).toEqual([['a', -1]]);
  });

  it('gives nothing for an uncredited death', () => {
    expect(pointsForDeath('a', null)).toEqual([]);
  });

  it('gives +1 to everyone who survived', () => {
    expect(survivalPoints(['a', 'b', 'c'], new Set(['b']))).toEqual([
      ['a', 1],
      ['c', 1],
    ]);
  });

  it('ends the match at 15 points with a single leader', () => {
    expect(matchOutcome({ a: 15, b: 3 }, 4)).toEqual({ over: true, winner: 'a' });
    expect(matchOutcome({ a: 14, b: 3 }, 4)).toEqual({ over: false });
  });

  it('ends the match after round 12', () => {
    expect(matchOutcome({ a: 5, b: 3 }, 12)).toEqual({ over: true, winner: 'a' });
  });

  it('plays on when the top score is tied', () => {
    expect(matchOutcome({ a: 15, b: 15 }, 6)).toEqual({ over: false });
    expect(matchOutcome({ a: 7, b: 7 }, 12)).toEqual({ over: false });
  });
});
