import { create } from 'zustand';
import {
  type BotLevel,
  BLASTER_MAGAZINE,
  PLAYER_COLORS,
  PLAYER_HP,
  type CharacterId,
  type FaceId,
  type HatId,
  type ScreenEffect,
  type OutfitId,
  type ItemId,
  type WeaponId,
  type Phase,
  type PlacedItem,
} from '@sabotown/shared';
import { now } from '../systems/time';

// React state for things that change rarely: connection, phase, crate, placed items, scores,
// HUD values. net/mirror.ts copies them in from the server state; nothing here decides rules.
// Per-frame data (positions, blade angles) never goes here; see r3f-conventions.

export type MatchPhase = 'lobby' | Phase | 'matchOver';
export type ConnStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface FeedEntry {
  id: number;
  text: string;
  at: number;
}

export interface CrateSlot {
  uid: number;
  itemId: ItemId;
  /** Session id of whoever took it, or null. */
  takenBy: string | null;
}

export interface NetItem extends PlacedItem {
  exploded: boolean;
}

/** A projectile's effect on the local player's screen: what, in which colour, since when (time() s). */
export interface ScreenFx {
  kind: ScreenEffect;
  colour: string;
  at: number;
}

export interface RosterEntry {
  id: string;
  name: string;
  slot: number;
  color: string;
  character: CharacterId;
  hat: HatId;
  face: FaceId;
  outfit: OutfitId;
  weapon: WeaponId;
  score: number;
  roundPoints: number;
  holding: ItemId | null;
  /** A practice bot played by the server. */
  bot: boolean;
}

interface GameState {
  conn: ConnStatus;
  error: string | null;
  /** Room code (the room id). */
  code: string;
  myId: string;
  hostId: string;
  /** Local assets (physics) ready. */
  ready: boolean;
  locked: boolean;

  // Match (mirrored from the server)
  phase: MatchPhase;
  round: number;
  secondsLeft: number;
  crate: CrateSlot[];
  items: NetItem[];
  roster: RosterEntry[];
  winner: string | null;
  /** One human plus server-played bots. */
  practice: boolean;
  botLevel: BotLevel;

  // Local player HUD (mirrored)
  hp: number;
  alive: boolean;
  ammo: number;
  reloading: boolean;
  /** The local player's gun. */
  weapon: WeaponId;
  /** When an egg last struck the local player (time() seconds), for the yolk on screen. */
  yolkedAt: number;
  /** The latest thing a projectile did to the local player's screen (Hud ScreenEffects). */
  screenFx: ScreenFx | null;
  feed: FeedEntry[];

  set: (partial: Partial<GameState>) => void;
  pushFeed: (text: string) => void;
}

let feedId = 0;

export const initialMatch = {
  code: '',
  myId: '',
  hostId: '',
  phase: 'lobby' as MatchPhase,
  round: 0,
  secondsLeft: 0,
  crate: [] as CrateSlot[],
  items: [] as NetItem[],
  roster: [] as RosterEntry[],
  winner: null as string | null,
  practice: false,
  botLevel: 'normal' as BotLevel,
  hp: PLAYER_HP,
  alive: true,
  ammo: BLASTER_MAGAZINE,
  reloading: false,
  weapon: 'blaster' as WeaponId,
  yolkedAt: 0,
  screenFx: null as ScreenFx | null,
  feed: [] as FeedEntry[],
};

export const useGame = create<GameState>()((set) => ({
  conn: 'idle',
  error: null,
  ready: false,
  locked: false,
  ...initialMatch,

  set: (partial) => set(partial),
  pushFeed: (text) => set((s) => ({ feed: [...s.feed, { id: feedId++, text, at: now() }].slice(-5) })),
}));

export const colorForSlot = (slot: number): string => PLAYER_COLORS[slot % PLAYER_COLORS.length] ?? '#ffffff';

/** Roster entry for an id, from the current store. */
export const rosterEntry = (id: string): RosterEntry | undefined => useGame.getState().roster.find((r) => r.id === id);
export const nameOf = (id: string): string => rosterEntry(id)?.name ?? 'Someone';
export const colorOf = (id: string): string => rosterEntry(id)?.color ?? '#ffffff';
