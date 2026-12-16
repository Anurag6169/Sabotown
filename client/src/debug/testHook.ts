import type { WebGLRenderer } from 'three';
import { useGame } from '../stores/game';
import { dummies } from '../systems/dummyRegistry';

// Everything is drawn in one WebGL canvas, so tests read game state from here (playtest skill).
// Dev builds only; never shipped.

/** Per-frame values written by systems. Mutated in place, never React state. */
export const debugView = {
  player: { x: 0, y: 0, z: 0, grounded: false },
  renderer: null as WebGLRenderer | null,
};

export interface SabotownTestState {
  ready: boolean;
  phase: 'sandbox';
  player: { x: number; y: number; z: number; grounded: boolean; hp: number; alive: boolean; ammo: number; reloading: boolean };
  score: number;
  feed: string[];
  dummies: { id: string; hp: number; dead: boolean }[];
  drawCalls: number;
}

declare global {
  interface Window {
    __sabotown?: { getState: () => SabotownTestState };
  }
}

export function installTestHook(): void {
  if (!import.meta.env.DEV) return;
  window.__sabotown = {
    getState: () => {
      const g = useGame.getState();
      return {
        ready: g.ready,
        phase: 'sandbox',
        player: { ...debugView.player, hp: g.hp, alive: g.alive, ammo: g.ammo, reloading: g.reloading },
        score: g.score,
        feed: g.feed.map((f) => f.text),
        dummies: [...dummies.values()].map((d) => ({ id: d.id, hp: d.hp, dead: d.respawnAt > 0 })),
        drawCalls: debugView.renderer?.info.render.calls ?? 0,
      };
    },
  };
}
