import type { MoveState } from '@sabotown/shared';

// Shapes of the decoded server state (server/src/schema.ts). The client decodes by reflection,
// so these are hand-kept mirrors: change both together.

export interface NetPlayer extends MoveState {
  yaw: number;
  name: string;
  slot: number;
  character: string;
  hat: string;
  face: string;
  outfit: string;
  weapon: string;
  hp: number;
  alive: boolean;
  ammo: number;
  reloading: boolean;
  hits: number;
  score: number;
  roundPoints: number;
  holding: string;
  bot: boolean;
}

export interface NetCrateSlot {
  uid: number;
  itemId: string;
  takenBy: string;
}

export interface NetItemState {
  uid: number;
  itemId: string;
  ownerId: string;
  x: number;
  z: number;
  rot: number;
  round: number;
  exploded: boolean;
}

interface MapLike<V> {
  size: number;
  get(key: string): V | undefined;
  forEach(cb: (value: V, key: string) => void): void;
}

export interface NetState {
  phase: string;
  round: number;
  secondsLeft: number;
  hostId: string;
  winner: string;
  players: MapLike<NetPlayer>;
  crate: Iterable<NetCrateSlot> | undefined;
  items: Iterable<NetItemState> | undefined;
  practice: boolean;
  botLevel: string;
}
