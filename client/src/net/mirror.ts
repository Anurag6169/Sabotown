import { defaultCharacter, isCharacterId, isFaceId, isHatId, isOutfitId, isBotLevel, isWeaponId, type ItemId, type Rotation } from '@sabotown/shared';
import { colorForSlot, useGame, type CrateSlot, type MatchPhase, type NetItem, type RosterEntry } from '../stores/game';
import type { NetState } from './types';

// Copies the rarely-changing parts of the server state into the zustand store, and only when
// they changed, so React re-renders on phase changes, picks and scores, not on every patch.

const last = new Map<string, string>();

export function mirrorState(state: NetState, myId: string): void {
  const roster: RosterEntry[] = [];
  state.players?.forEach((p, id) => {
    roster.push({
      id,
      name: p.name,
      slot: p.slot,
      color: colorForSlot(p.slot),
      character: isCharacterId(p.character) ? p.character : defaultCharacter(p.slot),
      hat: isHatId(p.hat) ? p.hat : 'none',
      face: isFaceId(p.face) ? p.face : 'none',
      outfit: isOutfitId(p.outfit) ? p.outfit : 'none',
      weapon: isWeaponId(p.weapon) ? p.weapon : 'blaster',
      score: p.score,
      roundPoints: p.roundPoints,
      holding: (p.holding || null) as ItemId | null,
      bot: p.bot === true,
    });
  });
  roster.sort((a, b) => a.slot - b.slot);
  const crate: CrateSlot[] = [...(state.crate ?? [])].map((c) => ({
    uid: c.uid,
    itemId: c.itemId as ItemId,
    takenBy: c.takenBy || null,
  }));
  const items: NetItem[] = [...(state.items ?? [])].map((i) => ({
    uid: i.uid,
    itemId: i.itemId as ItemId,
    ownerId: i.ownerId,
    x: i.x,
    z: i.z,
    rot: i.rot as Rotation,
    round: i.round,
    exploded: i.exploded,
  }));
  const me = state.players?.get(myId);
  const next = {
    phase: (state.phase || 'lobby') as MatchPhase,
    round: state.round,
    secondsLeft: state.secondsLeft,
    hostId: state.hostId,
    winner: state.winner || null,
    practice: state.practice === true,
    botLevel: isBotLevel(state.botLevel) ? state.botLevel : 'normal',
    roster,
    crate,
    items,
    hp: me ? Math.max(0, me.hp) : 0,
    alive: me?.alive ?? true,
    ammo: me?.ammo ?? 0,
    reloading: me?.reloading ?? false,
    weapon: me && isWeaponId(me.weapon) ? me.weapon : 'blaster',
  };
  // Compare each part on its own so unchanged arrays keep their identity (no re-render).
  const changed: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(next)) {
    const key = JSON.stringify(v);
    if (last.get(k) === key) continue;
    last.set(k, key);
    changed[k] = v;
  }
  if (Object.keys(changed).length > 0) useGame.getState().set(changed);
}

/** Forget the last mirrored values (after leaving a room). */
export function resetMirror(): void {
  last.clear();
}
