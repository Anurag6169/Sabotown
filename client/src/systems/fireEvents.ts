import { now } from './time';

// Who fired what, and when: avatars read this to play throw and recoil animations. Our own shots
// are marked by FightControls the moment we fire; other players' by their server messages
// (net/connection.ts: `egg` launches and `shot` rays or beam ticks). Not React state.

export interface FireEvent {
  /** When the latest throw or shot started, now() seconds. */
  at: number;
  weapon: string;
  /** Goes up by one per throw or shot, so an animation can tell a new one from the last. */
  count: number;
}

/** Launches closer together than this are one throw (every pellet of a handful arrives on its own). */
const SAME_THROW_S = 0.06;

const events = new Map<string, FireEvent>();

export function markFired(playerId: string, weapon: string, at = now()): void {
  const e = events.get(playerId);
  if (e && e.weapon === weapon && at - e.at < SAME_THROW_S) return;
  if (e) {
    e.at = at;
    e.weapon = weapon;
    e.count++;
  } else events.set(playerId, { at, weapon, count: 1 });
}

export function lastFired(playerId: string): FireEvent | undefined {
  return events.get(playerId);
}

/** Forget everyone (leaving a room). */
export function clearFired(): void {
  events.clear();
}
