import {
  FIGHT_S,
  M1_ITEM_POOL,
  PICK_S,
  PLACE_S,
  SCORE_S,
  addWithCap,
  checkPlacement,
  matchOutcome,
  randomValidSpot,
  rollCrate,
  survivalPoints,
  type ItemId,
  type Rotation,
} from '@sabotown/shared';
import { useGame, type CrateSlot } from '../stores/game';
import { fighters, parkAll, resetForFight } from './fighters';
import { ROSTER } from './roster';
import { now } from './time';
import { resetTrapsForFight } from './trapRuntime';

// Match flow (docs/features/round-flow/design.md): pick → place → fight → score, repeated.
// Transitions happen here; the store only holds state. advanceIfDue() runs every frame.

let itemUid = 1;
/** When each dummy grabs from the crate / places its item this phase. */
const dummyActAt = new Map<string, number>();

const between = (min: number, max: number) => min + Math.random() * (max - min);
const dummies = () => ROSTER.filter((f) => !f.isPlayer);

export function startMatch(): void {
  const game = useGame.getState();
  game.resetScores();
  game.set({ items: [], round: 0, winner: null, feed: [] });
  enterPick();
}

function enterPick(): void {
  const game = useGame.getState();
  const crate: CrateSlot[] = rollCrate(ROSTER.length + 2, M1_ITEM_POOL).map((itemId, i) => ({
    uid: i,
    itemId,
    takenBy: null,
  }));
  game.set({ phase: 'pick', round: game.round + 1, phaseEndsAt: now() + PICK_S, crate, holding: {} });
  parkAll();
  releasePointer();
  dummyActAt.clear();
  for (const d of dummies()) dummyActAt.set(d.id, now() + between(1.5, 6));
}

/** A fighter grabs a crate slot (first come, first served). Returns false if it can't. */
export function grab(fighterId: string, slotUid: number): boolean {
  const game = useGame.getState();
  if (game.phase !== 'pick' || game.holding[fighterId]) return false;
  const slot = game.crate.find((s) => s.uid === slotUid);
  if (!slot || slot.takenBy) return false;
  game.set({
    crate: game.crate.map((s) => (s.uid === slotUid ? { ...s, takenBy: fighterId } : s)),
    holding: { ...game.holding, [fighterId]: slot.itemId },
  });
  return true;
}

function enterPlace(): void {
  const game = useGame.getState();
  // Anyone empty-handed gets a random leftover (round flow rule 3).
  for (const f of ROSTER) {
    if (useGame.getState().holding[f.id]) continue;
    const free = useGame.getState().crate.filter((s) => !s.takenBy);
    const pick = free[Math.floor(Math.random() * free.length)];
    if (pick) grab(f.id, pick.uid);
  }
  game.set({ phase: 'place', phaseEndsAt: now() + PLACE_S });
  dummyActAt.clear();
  for (const d of dummies()) dummyActAt.set(d.id, now() + between(3, 12));
}

/** Places the fighter's held item if the spot is valid. Returns whether it was placed. */
export function placeHeld(fighterId: string, x: number, z: number, rot: Rotation): boolean {
  const game = useGame.getState();
  const itemId = game.holding[fighterId];
  if (game.phase !== 'place' || !itemId) return false;
  if (!placeItem(itemId, fighterId, x, z, rot)) return false;
  useGame.getState().set({ holding: { ...useGame.getState().holding, [fighterId]: undefined } });
  return true;
}

/** Adds an item to the arena if the spot is valid (also used by the dev test hook). */
export function placeItem(itemId: ItemId, ownerId: string, x: number, z: number, rot: Rotation): boolean {
  const game = useGame.getState();
  if (!checkPlacement(itemId, x, z, rot, game.items).ok) return false;
  game.set({ items: addWithCap(game.items, { uid: itemUid++, itemId, ownerId, x, z, rot, round: game.round }) });
  return true;
}

function enterFight(): void {
  const game = useGame.getState();
  // Items not placed in time are lost (round flow rule 4).
  game.set({ phase: 'fight', phaseEndsAt: now() + FIGHT_S, holding: {}, roundPoints: {} });
  resetForFight();
  resetTrapsForFight();
}

function enterScore(): void {
  const game = useGame.getState();
  const died = new Set([...fighters.values()].filter((f) => f.diedThisFight).map((f) => f.id));
  game.addPoints(survivalPoints(ROSTER.map((f) => f.id), died));
  game.set({ phase: 'score', phaseEndsAt: now() + SCORE_S });
  releasePointer();
}

function afterScore(): void {
  const game = useGame.getState();
  const outcome = matchOutcome(game.scores, game.round);
  if (outcome.over) {
    game.set({ phase: 'matchOver', winner: outcome.winner });
    parkAll();
  } else {
    enterPick();
  }
}

/** Ends the current phase now (timer ran out, everyone is done, or the test hook skips it). */
export function advance(): void {
  switch (useGame.getState().phase) {
    case 'pick':
      return enterPlace();
    case 'place':
      return enterFight();
    case 'fight':
      return enterScore();
    case 'score':
      return afterScore();
    default:
      return;
  }
}

/** Every frame: dummy actions, then the phase timer and early skips (round flow edge cases). */
export function advanceIfDue(): void {
  const game = useGame.getState();
  const t = now();
  if (game.phase === 'pick') {
    for (const [id, at] of dummyActAt) {
      if (t < at) continue;
      dummyActAt.delete(id);
      const free = game.crate.filter((s) => !s.takenBy);
      const slot = free[Math.floor(Math.random() * free.length)];
      if (slot) grab(id, slot.uid);
    }
    const all = ROSTER.every((f) => useGame.getState().holding[f.id]);
    if (all || t >= game.phaseEndsAt) advance();
  } else if (game.phase === 'place') {
    for (const [id, at] of dummyActAt) {
      if (t < at) continue;
      dummyActAt.delete(id);
      const itemId = useGame.getState().holding[id];
      const spot = itemId ? randomValidSpot(itemId, useGame.getState().items) : null;
      if (spot) placeHeld(id, spot.x, spot.z, spot.rot);
    }
    const allPlaced = ROSTER.every((f) => !useGame.getState().holding[f.id]);
    if (allPlaced || t >= game.phaseEndsAt) advance();
  } else if ((game.phase === 'fight' || game.phase === 'score') && t >= game.phaseEndsAt) {
    advance();
  }
}

function releasePointer(): void {
  if (document.pointerLockElement) document.exitPointerLock();
}
