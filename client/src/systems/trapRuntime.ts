import * as THREE from 'three';
import {
  BOUNCE_PAD,
  LANDMINE,
  SPINNING_BLADE,
  bladeContact,
  footprint,
  landmineDamage,
  landmineTriggered,
  onBouncePad,
  type PlacedItem,
} from '@sabotown/shared';
import { useGame } from '../stores/game';
import { damageFighter, fighters, isAlive, launchFighter, positionOf } from './fighters';
import { now } from './time';

// Per-trap state that changes every step (armed, blade angle, cooldowns). Not React state.
// Hits use the pure tests in shared/trapLogic.ts on capsule positions, not Rapier sensors:
// Rapier doesn't report kinematic-vs-fixed sensor contacts by default, and the same code
// will run on the server in M2.

export interface TrapRuntime {
  exploded: boolean;
  /** When a chained mine goes off (0 = not chained). */
  chainAt: number;
  /** When the explosion effect ends. */
  fxUntil: number;
  /** Blade angle, radians. */
  angle: number;
  /** Per-fighter cooldown end times (blade, pad). */
  cooldown: Map<string, number>;
}

const runtimes = new Map<number, TrapRuntime>();
let fightStartedAt = 0;

/** Get-or-create, so React Strict Mode's remount can't leave an item without state. */
export function runtimeOf(uid: number): TrapRuntime {
  let rt = runtimes.get(uid);
  if (!rt) {
    rt = { exploded: false, chainAt: 0, fxUntil: 0, angle: 0, cooldown: new Map() };
    runtimes.set(uid, rt);
  }
  return rt;
}

export const forgetRuntime = (uid: number): void => void runtimes.delete(uid);

/** Start of each fight: mines re-arm, cooldowns clear (traps rule 5). */
export function resetTrapsForFight(): void {
  fightStartedAt = now();
  for (const rt of runtimes.values()) {
    rt.exploded = false;
    rt.chainAt = 0;
    rt.fxUntil = 0;
    rt.cooldown.clear();
  }
}

const _push = new THREE.Vector3();

/** One fixed physics step of every placed trap. */
export function stepTraps(dt: number): void {
  const game = useGame.getState();
  if (game.phase !== 'fight') return;
  const t = now();
  for (const item of game.items) {
    const rt = runtimeOf(item.uid);
    switch (item.itemId) {
      case 'landmine':
        stepLandmine(item, rt, t, game.items);
        break;
      case 'spinningBlade':
        stepBlade(item, rt, t, dt);
        break;
      case 'bouncePad':
        stepPad(item, rt, t);
        break;
      default:
        break;
    }
  }
}

function stepLandmine(item: PlacedItem, rt: TrapRuntime, t: number, items: readonly PlacedItem[]): void {
  if (rt.exploded || t < fightStartedAt + LANDMINE.armDelayS) return;
  let boom = rt.chainAt > 0 && t >= rt.chainAt;
  if (!boom) {
    for (const f of fighters.values()) {
      const p = positionOf(f);
      if (p && isAlive(f) && landmineTriggered(item.x, item.z, p)) {
        boom = true;
        break;
      }
    }
  }
  if (!boom) return;

  rt.exploded = true;
  rt.fxUntil = t + 0.4;
  for (const f of fighters.values()) {
    const p = positionOf(f);
    if (!p || !isAlive(f)) continue;
    const damage = landmineDamage(item.x, item.z, p);
    if (damage <= 0) continue;
    _push.set(p.x - item.x, 0, p.z - item.z);
    if (_push.lengthSq() < 1e-6) _push.set(0, 0, 1);
    _push.normalize().multiplyScalar(LANDMINE.knockback);
    damageFighter(f.id, damage, { by: item.ownerId, kind: 'trap' }, _push, LANDMINE.lift);
  }
  // Chain reaction: armed mines in the blast go off shortly after (traps edge cases).
  for (const other of items) {
    if (other.itemId !== 'landmine' || other.uid === item.uid) continue;
    const ort = runtimeOf(other.uid);
    if (!ort.exploded && !ort.chainAt && Math.hypot(other.x - item.x, other.z - item.z) <= LANDMINE.blastRadius) {
      ort.chainAt = t + LANDMINE.chainDelayS;
    }
  }
}

function stepBlade(item: PlacedItem, rt: TrapRuntime, t: number, dt: number): void {
  rt.angle = (rt.angle + Math.PI * 2 * SPINNING_BLADE.revPerS * dt) % (Math.PI * 2);
  for (const f of fighters.values()) {
    const p = positionOf(f);
    if (!p || !isAlive(f) || t < (rt.cooldown.get(f.id) ?? 0)) continue;
    if (!bladeContact(item.x, item.z, rt.angle, p)) continue;
    rt.cooldown.set(f.id, t + SPINNING_BLADE.perPlayerCooldownS);
    _push.set(p.x - item.x, 0, p.z - item.z);
    if (_push.lengthSq() < 1e-6) _push.set(1, 0, 0);
    _push.normalize().multiplyScalar(SPINNING_BLADE.knockback);
    damageFighter(f.id, SPINNING_BLADE.damage, { by: item.ownerId, kind: 'trap' }, _push);
  }
}

function stepPad(item: PlacedItem, rt: TrapRuntime, t: number): void {
  const size = footprint(item.itemId, item.rot);
  for (const f of fighters.values()) {
    const p = positionOf(f);
    if (!p || !isAlive(f) || f.mover.vy > 0.5 || t < (rt.cooldown.get(f.id) ?? 0)) continue;
    if (!onBouncePad(item.x, item.z, size, p)) continue;
    rt.cooldown.set(f.id, t + BOUNCE_PAD.cooldownS);
    launchFighter(f.id, BOUNCE_PAD.launchSpeed, { by: item.ownerId, kind: 'trap' });
  }
}
