import { create } from 'zustand';
import { BLASTER_MAGAZINE, PLAYER_HP, POINTS } from '@sabotown/shared';
import { now } from '../systems/time';

// React state for things that change rarely (hits, kills, ammo, phase).
// Per-frame data (positions, velocities) never goes here; see r3f-conventions.

export interface FeedEntry {
  id: number;
  text: string;
  at: number;
}

interface GameState {
  ready: boolean;
  locked: boolean;
  hp: number;
  alive: boolean;
  ammo: number;
  reloading: boolean;
  score: number;
  feed: FeedEntry[];

  setReady: () => void;
  setLocked: (locked: boolean) => void;
  spendAmmo: (shots: number) => void;
  startReload: () => void;
  finishReload: () => void;
  addKill: (victim: string, how: string) => void;
  playerDied: (reason: string) => void;
  playerRespawned: () => void;
}

let feedId = 0;
const pushFeed = (feed: FeedEntry[], text: string): FeedEntry[] =>
  [...feed, { id: feedId++, text, at: now() }].slice(-5);

export const useGame = create<GameState>()((set) => ({
  ready: false,
  locked: false,
  hp: PLAYER_HP,
  alive: true,
  ammo: BLASTER_MAGAZINE,
  reloading: false,
  score: 0,
  feed: [],

  setReady: () => set({ ready: true }),
  setLocked: (locked) => set({ locked }),
  spendAmmo: (shots) => set((s) => ({ ammo: Math.max(0, s.ammo - shots) })),
  startReload: () => set({ reloading: true }),
  finishReload: () => set({ reloading: false, ammo: BLASTER_MAGAZINE }),
  addKill: (victim, how) =>
    set((s) => ({
      score: s.score + POINTS.weaponKill,
      feed: pushFeed(s.feed, `You ${how} ${victim}`),
    })),
  playerDied: (reason) => set((s) => ({ alive: false, hp: 0, feed: pushFeed(s.feed, `You ${reason}`) })),
  playerRespawned: () => set({ alive: true, hp: PLAYER_HP, ammo: BLASTER_MAGAZINE, reloading: false }),
}));
