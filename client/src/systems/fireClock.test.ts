import { describe, expect, it } from 'vitest';
import { BLASTER_FIRE_RATE } from '@sabotown/shared';
import { createFireClock, shotsDue } from './fireClock';

function fireFor(seconds: number, fps: number, ammo = Infinity): number {
  const clock = createFireClock();
  const interval = 1 / BLASTER_FIRE_RATE;
  let fired = 0;
  for (let frame = 0; frame < seconds * fps; frame++) {
    fired += shotsDue(clock, frame / fps, true, interval, ammo - fired);
  }
  return fired;
}

describe('shotsDue', () => {
  it.each([30, 60, 144])('fires fire_rate * 10 shots in 10 s at %i FPS', (fps) => {
    expect(Math.abs(fireFor(10, fps) - BLASTER_FIRE_RATE * 10)).toBeLessThanOrEqual(1);
  });

  it('fires the right count during a long frame stall', () => {
    const clock = createFireClock();
    const interval = 1 / BLASTER_FIRE_RATE;
    expect(shotsDue(clock, 0, true, interval, 99)).toBe(1);
    // A 1 s hitch: the 5 shots due in that second all come out.
    expect(shotsDue(clock, 1, true, interval, 99)).toBe(5);
  });

  it('never fires more than the ammo left', () => {
    expect(fireFor(10, 60, 12)).toBe(12);
  });

  it('does not bank shots while the trigger is released', () => {
    const clock = createFireClock();
    const interval = 1 / BLASTER_FIRE_RATE;
    shotsDue(clock, 0, true, interval, 99);
    expect(shotsDue(clock, 5, false, interval, 99)).toBe(0);
    expect(shotsDue(clock, 10, true, interval, 99)).toBe(1);
  });

  it('fires nothing with the trigger released or no ammo', () => {
    const clock = createFireClock();
    expect(shotsDue(clock, 0, false, 0.2, 10)).toBe(0);
    expect(shotsDue(clock, 0, true, 0.2, 0)).toBe(0);
  });
});
