import { SPAWN_POINTS } from '@sabotown/shared';

// The M1 match: the local player plus three dummies standing in for friends.
// Dummies pick and place items like players do, and wander during fights, but don't shoot.

export interface RosterEntry {
  id: string;
  name: string;
  color: string;
  isPlayer: boolean;
  spawn: readonly [number, number, number];
}

const entries = [
  { id: 'you', name: 'You', color: '#ff8a3d', isPlayer: true },
  { id: 'dummy-1', name: 'Dummy Dan', color: '#6cc3a0', isPlayer: false },
  { id: 'dummy-2', name: 'Dummy Dot', color: '#c38ce0', isPlayer: false },
  { id: 'dummy-3', name: 'Dummy Doug', color: '#e0c25c', isPlayer: false },
];

export const ROSTER: readonly RosterEntry[] = entries.map((e, i) => ({
  ...e,
  spawn: SPAWN_POINTS[i % SPAWN_POINTS.length] ?? [0, 1, 0],
}));

export const PLAYER_ID = 'you';

export const nameOf = (id: string): string => ROSTER.find((f) => f.id === id)?.name ?? id;
export const colorOf = (id: string): string => ROSTER.find((f) => f.id === id)?.color ?? '#ffffff';
/** "Your" for the player, "Dummy Dan's" for others. */
export const possessive = (id: string): string => (id === PLAYER_ID ? 'Your' : `${nameOf(id)}'s`);
