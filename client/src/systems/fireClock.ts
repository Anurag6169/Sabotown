/**
 * Schedules full-auto shots on a clock so the fire rate holds at any frame rate
 * (fps-shooter skill, pattern 1). Never resets the timer to "now" between shots.
 */
export interface FireClock {
  next: number;
  /** Whether the gun could fire on the previous call (trigger held and ammo left). */
  wasFiring: boolean;
}

export function createFireClock(): FireClock {
  return { next: -Infinity, wasFiring: false };
}

/** Returns how many shots to fire this frame and advances the clock. */
export function shotsDue(clock: FireClock, now: number, held: boolean, interval: number, ammo: number): number {
  if (!held || ammo <= 0) {
    clock.wasFiring = false;
    return 0;
  }
  // A fresh trigger pull starts from now, so released time is never banked as extra shots.
  // While the trigger stays held, a long frame still fires every shot that came due.
  if (!clock.wasFiring && clock.next < now) clock.next = now;
  clock.wasFiring = true;
  let shots = 0;
  while (clock.next <= now && shots < ammo) {
    shots++;
    clock.next += interval;
  }
  return shots;
}
