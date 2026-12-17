import { now } from './time';

// Who is being zapped by a ray gun right now (docs/features/weapons/design.md, Zap-O-Matic).
// Beams mark players as their ticks land; Avatars makes them flicker and jitter. Visual only:
// the server decides the damage.

/** How long a player keeps fizzing after the last tick that touched them, s. */
const ZAP_HOLD_S = 0.15;

const zappedUntil = new Map<string, number>();

export function markZapped(id: string): void {
  zappedUntil.set(id, now() + ZAP_HOLD_S);
}

export function isZapped(id: string): boolean {
  return (zappedUntil.get(id) ?? 0) > now();
}

export function clearZaps(): void {
  zappedUntil.clear();
}
