// Scoring (docs/features/round-flow/design.md rules 7-8) and kill credit (combat rule 6).
import { MAX_ROUNDS, POINTS, WIN_SCORE } from './constants';

export type DamageKind = 'weapon' | 'trap';

/** Who gets credit for a death: a shooter (weapon) or a trap's owner (trap). */
export interface Credit {
  by: string;
  kind: DamageKind;
}

/** Point changes caused by one death. */
export function pointsForDeath(victim: string, credit: Credit | null): [string, number][] {
  if (!credit) return [];
  if (credit.by === victim) return credit.kind === 'trap' ? [[victim, POINTS.ownTrapDeath]] : [];
  return [[credit.by, credit.kind === 'weapon' ? POINTS.weaponKill : POINTS.trapKill]];
}

/** Survival bonus for everyone who didn't die this fight. */
export function survivalPoints(ids: readonly string[], died: ReadonlySet<string>): [string, number][] {
  return ids.filter((id) => !died.has(id)).map((id) => [id, POINTS.survival]);
}

export type MatchOutcome = { over: false } | { over: true; winner: string };

/**
 * Checked after each score phase: the match ends at WIN_SCORE or after MAX_ROUNDS, with the
 * single highest score winning. A tie at the top plays another round.
 */
export function matchOutcome(scores: Readonly<Record<string, number>>, round: number): MatchOutcome {
  const entries = Object.entries(scores);
  if (entries.length === 0) return { over: false };
  const top = Math.max(...entries.map(([, s]) => s));
  if (top < WIN_SCORE && round < MAX_ROUNDS) return { over: false };
  const leaders = entries.filter(([, s]) => s === top);
  return leaders.length === 1 ? { over: true, winner: leaders[0]![0] } : { over: false };
}
