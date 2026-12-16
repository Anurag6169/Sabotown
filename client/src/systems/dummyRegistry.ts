import * as THREE from 'three';
import { HIT_KNOCKBACK, PLAYER_HP, RESPAWN_DELAY_S } from '@sabotown/shared';
import { useGame } from '../stores/game';
import { now } from './time';
import { HIT_FLASH_S } from '../config';

// Practice targets for M1. Mutable state, read and written in frame loops; not React state.
export interface DummyState {
  id: string;
  name: string;
  hp: number;
  /** 0 while alive; otherwise the time it respawns. */
  respawnAt: number;
  /** Horizontal knockback velocity, m/s; decays every physics step. */
  knockback: THREE.Vector3;
  flashUntil: number;
  /** Last time the player damaged it, for kill credit after a fall. */
  lastHitAt: number;
}

export const dummies = new Map<string, DummyState>();

/** Creates a dummy's state; the component adds it to `dummies` while mounted. */
export function createDummyState(id: string, name: string): DummyState {
  return {
    id,
    name,
    hp: PLAYER_HP,
    respawnAt: 0,
    knockback: new THREE.Vector3(),
    flashUntil: 0,
    lastHitAt: -Infinity,
  };
}

const _push = new THREE.Vector3();

/** Applies a blaster hit. `direction` is the shot direction; knockback uses its horizontal part. */
export function damageDummy(id: string, damage: number, direction: THREE.Vector3, headshot: boolean): void {
  const d = dummies.get(id);
  if (!d || d.respawnAt) return;
  const t = now();
  d.hp -= damage;
  d.flashUntil = t + HIT_FLASH_S;
  d.lastHitAt = t;
  _push.set(direction.x, 0, direction.z);
  if (_push.lengthSq() > 0) d.knockback.addScaledVector(_push.normalize(), HIT_KNOCKBACK);
  if (d.hp <= 0) {
    killDummy(d);
    useGame.getState().addKill(d.name, headshot ? 'headshot' : 'blasted');
  }
}

export function killDummy(d: DummyState): void {
  d.hp = 0;
  d.respawnAt = now() + RESPAWN_DELAY_S;
  d.knockback.set(0, 0, 0);
}
