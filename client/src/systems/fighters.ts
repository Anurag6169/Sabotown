import * as THREE from 'three';
import type { RapierRigidBody } from '@react-three/rapier';
import {
  KILL_CREDIT_WINDOW_S,
  KILL_PLANE_Y,
  PLAYER_HP,
  RESPAWN_DELAY_S,
  SPAWN_PROTECTION_S,
  pointsForDeath,
  type Credit,
  type Vec3,
} from '@sabotown/shared';
import { HIT_FLASH_S } from '../config';
import { useGame } from '../stores/game';
import { input } from './input';
import { createMover, teleport, type MoverState } from './mover';
import { ROSTER, nameOf, possessive, type RosterEntry } from './roster';
import { now } from './time';

// Everyone who can be hurt: the player and the dummies. Mutable state read and written in
// frame loops (never React state). Components attach their rigid body while mounted.

export interface Fighter extends RosterEntry {
  body: RapierRigidBody | null;
  mover: MoverState;
  hp: number;
  /** 0 while alive; otherwise when the fighter respawns. */
  respawnAt: number;
  /** No damage before this time (combat rule 5). */
  protectedUntil: number;
  flashUntil: number;
  /** Last thing that damaged or launched this fighter, for kill credit (combat rule 6). */
  lastHit: (Credit & { at: number }) | null;
  diedThisFight: boolean;
}

export const fighters = new Map<string, Fighter>(
  ROSTER.map((r) => [
    r.id,
    {
      ...r,
      body: null,
      mover: createMover(),
      hp: PLAYER_HP,
      respawnAt: 0,
      protectedUntil: 0,
      flashUntil: 0,
      lastHit: null,
      diedThisFight: false,
    },
  ]),
);

export const getFighter = (id: string): Fighter => {
  const f = fighters.get(id);
  if (!f) throw new Error(`Unknown fighter ${id}`);
  return f;
};

const HIDDEN_Y = -50;
const _pos = new THREE.Vector3();

export const isAlive = (f: Fighter): boolean => f.respawnAt === 0;
const inFight = () => useGame.getState().phase === 'fight';

/** Capsule centre of a fighter, or null before its body exists. */
export function positionOf(f: Fighter): Vec3 | null {
  return f.body ? f.body.translation() : null;
}

/** Yaw that faces the arena centre from a spawn point (forward is -Z at yaw 0). */
export const yawTowardCentre = (p: readonly [number, number, number]): number => Math.atan2(p[0], p[2]);

function syncPlayerHud(f: Fighter): void {
  if (f.isPlayer) useGame.getState().set({ hp: Math.max(0, f.hp), alive: isAlive(f) });
}

/**
 * Damages a fighter. `push` is a horizontal velocity added as knockback, `lift` an upward
 * speed. Does nothing outside fights, to the dead, or during spawn protection.
 */
export function damageFighter(id: string, amount: number, credit: Credit, push?: THREE.Vector3, lift = 0): void {
  const f = fighters.get(id);
  if (!f || !isAlive(f) || !inFight()) return;
  const t = now();
  if (t < f.protectedUntil) return;
  f.hp -= amount;
  f.flashUntil = t + HIT_FLASH_S;
  f.lastHit = { ...credit, at: t };
  if (push) f.mover.knockback.add(_pos.set(push.x, 0, push.z));
  if (lift > 0) {
    f.mover.vy = Math.max(f.mover.vy, 0) + lift;
    f.mover.grounded = false;
  }
  if (f.hp <= 0) killFighter(f, credit);
  else syncPlayerHud(f);
}

/** Launches a fighter upward (bounce pad). Counts for kill credit if they then fall off. */
export function launchFighter(id: string, speed: number, credit: Credit): void {
  const f = fighters.get(id);
  if (!f || !isAlive(f) || !inFight()) return;
  f.mover.vy = speed;
  f.mover.grounded = false;
  f.lastHit = { ...credit, at: now() };
}

/** Kills a fighter, scores the death and hides the body until respawn. */
export function killFighter(f: Fighter, credit: Credit | null, fell = false): void {
  if (!isAlive(f)) return;
  f.hp = 0;
  f.respawnAt = now() + RESPAWN_DELAY_S;
  f.diedThisFight = true;
  const game = useGame.getState();
  game.addPoints(pointsForDeath(f.id, credit));
  game.pushFeed(deathMessage(f.id, credit, fell));
  if (f.body) {
    const p = f.body.translation();
    teleport(f.body, f.mover, [p.x, HIDDEN_Y, p.z]);
  }
  syncPlayerHud(f);
}

function deathMessage(victim: string, credit: Credit | null, fell: boolean): string {
  const v = nameOf(victim);
  if (!credit) return fell ? `${v} fell off the arena` : `${v} died`;
  if (credit.by === victim) return `${v} fell for ${victim === 'you' ? 'your' : 'their'} own trap (−1)`;
  if (fell) return `${nameOf(credit.by)} knocked ${v} off the arena`;
  return credit.kind === 'weapon' ? `${nameOf(credit.by)} blasted ${v}` : `${possessive(credit.by)} trap got ${v}`;
}

/** Per frame during a fight: fall deaths and respawns. */
export function updateLife(f: Fighter): void {
  if (!f.body || !inFight()) return;
  const t = now();
  if (isAlive(f) && f.body.translation().y < KILL_PLANE_Y) {
    const recent = f.lastHit && t - f.lastHit.at <= KILL_CREDIT_WINDOW_S ? f.lastHit : null;
    killFighter(f, recent ? { by: recent.by, kind: recent.kind } : null, true);
  }
  if (!isAlive(f) && t >= f.respawnAt) spawn(f, SPAWN_PROTECTION_S);
}

/** Puts a fighter at its spawn point with full health. */
function spawn(f: Fighter, protection: number): void {
  f.hp = PLAYER_HP;
  f.respawnAt = 0;
  f.lastHit = null;
  f.protectedUntil = now() + protection;
  if (f.body) teleport(f.body, f.mover, f.spawn);
  if (f.isPlayer) input.yaw = yawTowardCentre(f.spawn);
  syncPlayerHud(f);
}

/** Start of a fight: everyone alive at their spawn, protected for SPAWN_PROTECTION_S. */
export function resetForFight(): void {
  for (const f of fighters.values()) {
    f.diedThisFight = false;
    spawn(f, SPAWN_PROTECTION_S);
  }
}

/** Outside fights: everyone stands at their spawn so the build view shows them. */
export function parkAll(): void {
  for (const f of fighters.values()) {
    f.respawnAt = 0;
    f.hp = PLAYER_HP;
    if (f.body) teleport(f.body, f.mover, f.spawn);
    syncPlayerHud(f);
  }
}
