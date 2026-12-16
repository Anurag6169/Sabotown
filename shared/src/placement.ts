// Placement rules (docs/features/traps/design.md, rules 1-3). Pure functions: the client uses
// them for the ghost preview and the server (M2) will use them to accept or refuse a placement.
import { COVER } from './arena';
import { ARENA_SIZE, ITEM_CAP, PLACEMENT_GRID, SPAWN_NO_PLACE_RADIUS, SPAWN_POINTS } from './constants';
import { ITEMS, type ItemId } from './items';

/** Rotation in 90° steps. */
export type Rotation = 0 | 1 | 2 | 3;

export interface PlacedItem {
  uid: number;
  itemId: ItemId;
  ownerId: string;
  x: number;
  z: number;
  rot: Rotation;
  round: number;
}

export type PlacementResult = { ok: true } | { ok: false; reason: 'off-arena' | 'spawn' | 'overlap' | 'cover' };

export const snapToGrid = (v: number): number => Math.round(v / PLACEMENT_GRID) * PLACEMENT_GRID;

/** Footprint (x, z) after rotation; odd rotations swap the sides. */
export function footprint(itemId: ItemId, rot: Rotation): [number, number] {
  const [w, d] = ITEMS[itemId].footprint;
  return rot % 2 === 0 ? [w, d] : [d, w];
}

interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const rectOf = (x: number, z: number, w: number, d: number): Rect => ({
  minX: x - w / 2,
  maxX: x + w / 2,
  minZ: z - d / 2,
  maxZ: z + d / 2,
});

/** Overlap with positive area; rects that only touch at an edge don't overlap. */
const overlaps = (a: Rect, b: Rect): boolean =>
  a.minX < b.maxX - 1e-6 && a.maxX > b.minX + 1e-6 && a.minZ < b.maxZ - 1e-6 && a.maxZ > b.minZ + 1e-6;

function distanceToRect(px: number, pz: number, r: Rect): number {
  const dx = Math.max(r.minX - px, 0, px - r.maxX);
  const dz = Math.max(r.minZ - pz, 0, pz - r.maxZ);
  return Math.hypot(dx, dz);
}

export function checkPlacement(
  itemId: ItemId,
  x: number,
  z: number,
  rot: Rotation,
  placed: readonly PlacedItem[],
): PlacementResult {
  const [w, d] = footprint(itemId, rot);
  const rect = rectOf(x, z, w, d);
  const half = ARENA_SIZE / 2;
  if (rect.minX < -half || rect.maxX > half || rect.minZ < -half || rect.maxZ > half) {
    return { ok: false, reason: 'off-arena' };
  }
  for (const s of SPAWN_POINTS) {
    if (distanceToRect(s[0], s[2], rect) < SPAWN_NO_PLACE_RADIUS) return { ok: false, reason: 'spawn' };
  }
  for (const c of COVER) {
    if (overlaps(rect, rectOf(c.pos[0], c.pos[2], c.size[0], c.size[2]))) return { ok: false, reason: 'cover' };
  }
  for (const p of placed) {
    const [pw, pd] = footprint(p.itemId, p.rot);
    if (overlaps(rect, rectOf(p.x, p.z, pw, pd))) return { ok: false, reason: 'overlap' };
  }
  return { ok: true };
}

/** Adds an item; past ITEM_CAP the oldest items are removed (traps rule 3). */
export function addWithCap(placed: readonly PlacedItem[], item: PlacedItem): PlacedItem[] {
  const next = [...placed, item];
  return next.length > ITEM_CAP ? next.slice(next.length - ITEM_CAP) : next;
}

/** A random valid snapped spot for an item, or null after `tries` misses. */
export function randomValidSpot(
  itemId: ItemId,
  placed: readonly PlacedItem[],
  random: () => number = Math.random,
  tries = 100,
): { x: number; z: number; rot: Rotation } | null {
  const half = ARENA_SIZE / 2;
  for (let i = 0; i < tries; i++) {
    const rot = Math.floor(random() * 4) as Rotation;
    const x = snapToGrid((random() * 2 - 1) * (half - 1));
    const z = snapToGrid((random() * 2 - 1) * (half - 1));
    if (checkPlacement(itemId, x, z, rot, placed).ok) return { x, z, rot };
  }
  return null;
}

/** Crate contents: `count` random items from `pool` (round flow rule 3). */
export function rollCrate(count: number, pool: readonly ItemId[], random: () => number = Math.random): ItemId[] {
  return Array.from({ length: count }, () => pool[Math.floor(random() * pool.length)] ?? pool[0]!);
}
