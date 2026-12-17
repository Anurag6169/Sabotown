import type { Rig } from './parts';

// The optional joints some characters have (Rig in parts.tsx): tails wag, bellies breathe and
// Mitts's ears pop off when hit. Shared by the in-game avatars and the lobby turntable.

/** How long popped-off ears fly before landing back on the head, s. */
export const POP_S = 0.65;
/** How high they fly, m. */
const POP_HEIGHT = 0.55;
/** Flips they make on the way. */
const POP_FLIPS = 1;

/**
 * Poses the optional joints. `t` is the clock (s), `sinceHit` the time since the last hit (s)
 * and `speed` the horizontal speed (m/s).
 */
export function animateExtras(rig: Rig, t: number, sinceHit: number, speed: number): void {
  const tail = rig.tail.current;
  if (tail) {
    // A lazy wag standing still, a frantic one at a run.
    const rate = 6 + Math.min(speed, 10) * 1.2;
    tail.rotation.y = Math.sin(t * rate) * (0.35 + Math.min(speed, 10) * 0.02);
    tail.rotation.x = Math.min(speed, 10) * 0.03;
  }
  const belly = rig.breathe.current;
  if (belly) {
    const b = 1 + Math.sin(t * 2.2) * 0.045;
    belly.scale.set(b, b, 1 + Math.sin(t * 2.2) * 0.12);
  }
  const pop = rig.pop.current;
  if (pop) {
    if (sinceHit >= 0 && sinceHit < POP_S) {
      // A little ballistic hop: up, over and back onto the head, spinning.
      const k = sinceHit / POP_S;
      pop.position.y = POP_HEIGHT * 4 * k * (1 - k);
      pop.position.z = Math.sin(k * Math.PI) * 0.12;
      pop.rotation.x = k * Math.PI * 2 * POP_FLIPS;
    } else {
      pop.position.set(0, 0, 0);
      pop.rotation.x = 0;
    }
  }
}
