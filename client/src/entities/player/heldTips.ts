import { now } from '../../systems/time';

// Where each player's held weapon "fires from" as drawn this frame (the tip of the item in their
// hand, the nose of a sneezer, the sword in a paw), in world space. Avatars publish it every
// frame; projectiles, tracers and beams read it so shots look like they leave the held item.
// Purely visual: the server still starts every shot at shared muzzleOf().
// Also remembers the aim pitch other players last shot at (pitch isn't synced), so their arms
// point up or down at what they shoot. Not React state.

interface Tip {
  x: number;
  y: number;
  z: number;
  /** The player's drawn capsule centre, to match a shot's start point to its shooter. */
  bx: number;
  by: number;
  bz: number;
  at: number;
}

/** A tip older than this is stale (the avatar stopped drawing), s. */
const FRESH_S = 0.25;
/** How long a remote player's arm keeps pointing at their last shot's pitch, s. */
const AIM_HOLD_S = 1.2;

const tips = new Map<string, Tip>();
const aims = new Map<string, { pitch: number; at: number }>();

export function publishTip(id: string, x: number, y: number, z: number, bx: number, by: number, bz: number): void {
  let t = tips.get(id);
  if (!t) {
    t = { x, y, z, bx, by, bz, at: 0 };
    tips.set(id, t);
  }
  t.x = x;
  t.y = y;
  t.z = z;
  t.bx = bx;
  t.by = by;
  t.bz = bz;
  t.at = now();
}

/** The drawn tip of a player's held weapon, if their avatar drew it just now. */
export function heldTip(id: string, out: { x: number; y: number; z: number }): boolean {
  const t = tips.get(id);
  if (!t || now() - t.at > FRESH_S) return false;
  out.x = t.x;
  out.y = t.y;
  out.z = t.z;
  return true;
}

/**
 * The player whose body is nearest a shot's start point (within `maxDistance` m), for shots that
 * arrive without a shooter id (tracers). Null when nobody is close.
 */
export function shooterNear(x: number, y: number, z: number, maxDistance = 1.6): string | null {
  let best: string | null = null;
  let bestD = maxDistance * maxDistance;
  const t0 = now();
  for (const [id, t] of tips) {
    if (t0 - t.at > FRESH_S) continue;
    const d = (t.bx - x) ** 2 + (t.by - y) ** 2 + (t.bz - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = id;
    }
  }
  return best;
}

/** A remote player shot along this direction: their arm points that way for a moment. */
export function noteAim(id: string, dx: number, dy: number, dz: number): void {
  const h = Math.hypot(dx, dz);
  if (h < 1e-6 && Math.abs(dy) < 1e-6) return;
  const pitch = Math.atan2(dy, h);
  const a = aims.get(id);
  if (a) {
    a.pitch = pitch;
    a.at = now();
  } else aims.set(id, { pitch, at: now() });
}

/** The pitch a remote player is drawn aiming at: their last shot's, easing back to level. */
export function remotePitch(id: string): number {
  const a = aims.get(id);
  if (!a) return 0;
  const age = now() - a.at;
  if (age > AIM_HOLD_S) return 0;
  const k = age < AIM_HOLD_S * 0.6 ? 1 : 1 - (age - AIM_HOLD_S * 0.6) / (AIM_HOLD_S * 0.4);
  return a.pitch * k;
}

export function clearTips(): void {
  tips.clear();
  aims.clear();
}
