import { create } from 'zustand';
import { BLASTER_MAGAZINE, PLAYER_HP, type ItemId, type Phase, type PlacedItem } from '@sabotown/shared';
import { ROSTER } from '../systems/roster';
import { now } from '../systems/time';

// React state for things that change rarely: phase, crate, placed items, scores, HUD values.
// Per-frame data (positions, velocities, trap angles) never goes here; see r3f-conventions.
// Phase transitions live in systems/round.ts; this store only holds and sets state.

export type MatchPhase = 'lobby' | Phase | 'matchOver';

export interface FeedEntry {
  id: number;
  text: string;
  at: number;
}

export interface CrateSlot {
  uid: number;
  itemId: ItemId;
  takenBy: string | null;
}

const zeroScores = (): Record<string, number> => Object.fromEntries(ROSTER.map((f) => [f.id, 0]));

interface GameState {
  ready: boolean;
  locked: boolean;

  // Match
  phase: MatchPhase;
  round: number;
  phaseEndsAt: number;
  crate: CrateSlot[];
  /** Item each fighter picked and still has to place this round. */
  holding: Record<string, ItemId | undefined>;
  items: PlacedItem[];
  scores: Record<string, number>;
  roundPoints: Record<string, number>;
  winner: string | null;

  // Local player HUD
  hp: number;
  alive: boolean;
  ammo: number;
  reloading: boolean;
  feed: FeedEntry[];

  setReady: () => void;
  setLocked: (locked: boolean) => void;
  set: (partial: Partial<GameState>) => void;
  addPoints: (deltas: readonly (readonly [string, number])[]) => void;
  pushFeed: (text: string) => void;
  spendAmmo: (shots: number) => void;
  startReload: () => void;
  finishReload: () => void;
  resetScores: () => void;
}

let feedId = 0;

export const useGame = create<GameState>()((set) => ({
  ready: false,
  locked: false,

  phase: 'lobby',
  round: 0,
  phaseEndsAt: 0,
  crate: [],
  holding: {},
  items: [],
  scores: zeroScores(),
  roundPoints: zeroScores(),
  winner: null,

  hp: PLAYER_HP,
  alive: true,
  ammo: BLASTER_MAGAZINE,
  reloading: false,
  feed: [],

  setReady: () => set({ ready: true }),
  setLocked: (locked) => set({ locked }),
  set: (partial) => set(partial),
  addPoints: (deltas) =>
    set((s) => {
      if (deltas.length === 0) return {};
      const scores = { ...s.scores };
      const roundPoints = { ...s.roundPoints };
      for (const [id, d] of deltas) {
        scores[id] = (scores[id] ?? 0) + d;
        roundPoints[id] = (roundPoints[id] ?? 0) + d;
      }
      return { scores, roundPoints };
    }),
  pushFeed: (text) => set((s) => ({ feed: [...s.feed, { id: feedId++, text, at: now() }].slice(-5) })),
  spendAmmo: (shots) => set((s) => ({ ammo: Math.max(0, s.ammo - shots) })),
  startReload: () => set({ reloading: true }),
  finishReload: () => set({ reloading: false, ammo: BLASTER_MAGAZINE }),
  resetScores: () => set({ scores: zeroScores(), roundPoints: zeroScores() }),
}));
