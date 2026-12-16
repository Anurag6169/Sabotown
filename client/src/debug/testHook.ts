import * as THREE from 'three';
import type { ItemId, PlacedItem, Rotation } from '@sabotown/shared';
import { useGame, type CrateSlot, type MatchPhase } from '../stores/game';
import { fighters, isAlive } from '../systems/fighters';
import { teleport } from '../systems/mover';
import { advance, placeItem, startMatch } from '../systems/round';
import { now } from '../systems/time';

// Everything is drawn in one WebGL canvas, so tests read game state from here (playtest skill).
// The helpers set up a situation (skip a timer, put a trap somewhere); tests then check what the
// game does by itself. Dev builds only; never shipped.

/** Per-frame values written by systems. Mutated in place, never React state. */
export const debugView = {
  player: { x: 0, y: 0, z: 0, grounded: false },
  renderer: null as THREE.WebGLRenderer | null,
  camera: null as THREE.Camera | null,
};

/** Dev-only switches the game reads. */
export const debugFlags = {
  /** Dummies stand still in fights, so trap tests aren't disturbed. */
  freezeDummies: false,
};

export interface SabotownTestState {
  ready: boolean;
  phase: MatchPhase;
  round: number;
  timeLeft: number;
  crate: CrateSlot[];
  holding: Record<string, ItemId | undefined>;
  items: PlacedItem[];
  scores: Record<string, number>;
  roundPoints: Record<string, number>;
  winner: string | null;
  player: { x: number; y: number; z: number; grounded: boolean; hp: number; alive: boolean; ammo: number; reloading: boolean };
  fighters: { id: string; hp: number; alive: boolean; x: number; y: number; z: number }[];
  feed: string[];
  drawCalls: number;
}

export interface SabotownTestHook {
  getState: () => SabotownTestState;
  startMatch: () => void;
  /** Ends the current phase now, as if its timer ran out. */
  skipPhase: () => void;
  /** Places an item through the normal placement rules; returns false if the spot is invalid. */
  spawnItem: (itemId: ItemId, ownerId: string, x: number, z: number, rot?: Rotation) => boolean;
  /** Moves a fighter's capsule centre to (x, y, z). */
  teleport: (id: string, x: number, y: number, z: number) => void;
  freezeDummies: (frozen: boolean) => void;
  /** Page coordinates (CSS px) of a world point, for driving the mouse in tests. */
  worldToScreen: (x: number, y: number, z: number) => { x: number; y: number } | null;
}

declare global {
  interface Window {
    __sabotown?: SabotownTestHook;
  }
}

export function installTestHook(): void {
  if (!import.meta.env.DEV) return;
  window.__sabotown = {
    getState: () => {
      const g = useGame.getState();
      return {
        ready: g.ready,
        phase: g.phase,
        round: g.round,
        timeLeft: Math.max(0, g.phaseEndsAt - now()),
        crate: g.crate,
        holding: g.holding,
        items: g.items,
        scores: g.scores,
        roundPoints: g.roundPoints,
        winner: g.winner,
        player: { ...debugView.player, hp: g.hp, alive: g.alive, ammo: g.ammo, reloading: g.reloading },
        fighters: [...fighters.values()].map((f) => {
          const p = f.body?.translation() ?? { x: 0, y: 0, z: 0 };
          return { id: f.id, hp: f.hp, alive: isAlive(f), x: p.x, y: p.y, z: p.z };
        }),
        feed: g.feed.map((f) => f.text),
        drawCalls: debugView.renderer?.info.render.calls ?? 0,
      };
    },
    startMatch,
    skipPhase: advance,
    spawnItem: (itemId, ownerId, x, z, rot = 0) => placeItem(itemId, ownerId, x, z, rot),
    teleport: (id, x, y, z) => {
      const f = fighters.get(id);
      if (f?.body) teleport(f.body, f.mover, [x, y, z]);
    },
    freezeDummies: (frozen) => {
      debugFlags.freezeDummies = frozen;
    },
    worldToScreen: (x, y, z) => {
      const { camera, renderer } = debugView;
      if (!camera || !renderer) return null;
      const v = new THREE.Vector3(x, y, z).project(camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
    },
  };
}
