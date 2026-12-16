// Item definitions. Numbers come from docs/features/traps/design.md (Items table).

export type ItemId =
  | 'landmine'
  | 'spinningBlade'
  | 'bouncePad'
  | 'autoTurret'
  | 'explosiveBarrel'
  | 'wall'
  | 'bomb';

export type ItemKind = 'hazard' | 'utility';

export interface ItemDef {
  id: ItemId;
  name: string;
  kind: ItemKind;
  /** Footprint on the placement grid, metres (x, z). */
  footprint: readonly [number, number];
}

export const ITEMS: Record<ItemId, ItemDef> = {
  landmine: { id: 'landmine', name: 'Landmine', kind: 'hazard', footprint: [1, 1] },
  spinningBlade: { id: 'spinningBlade', name: 'Spinning blade', kind: 'hazard', footprint: [4, 4] },
  bouncePad: { id: 'bouncePad', name: 'Bounce pad', kind: 'hazard', footprint: [1.5, 1.5] },
  autoTurret: { id: 'autoTurret', name: 'Auto-turret', kind: 'hazard', footprint: [1, 1] },
  explosiveBarrel: { id: 'explosiveBarrel', name: 'Explosive barrel', kind: 'hazard', footprint: [1, 1] },
  wall: { id: 'wall', name: 'Wall', kind: 'utility', footprint: [2, 0.5] },
  bomb: { id: 'bomb', name: 'Bomb', kind: 'utility', footprint: [1, 1] },
};

export const LANDMINE = {
  triggerRadius: 1,
  armDelayS: 1,
  blastRadius: 3,
  damageCentre: 100,
  damageEdge: 30,
  knockback: 12,
  /** Upward speed added by the blast, m/s. */
  lift: 6,
  /** Delay before a mine caught in another blast goes off, s. */
  chainDelayS: 0.15,
} as const;

export const SPINNING_BLADE = {
  radius: 2,
  revPerS: 1,
  damage: 40,
  perPlayerCooldownS: 0.5,
  knockback: 8,
  /** Height of the blade above the floor, m (waist height; a 1.2 m jump clears it). */
  height: 1,
  /** Half thickness of the blade bar, m. */
  halfThickness: 0.1,
  /** Radius of the central post, which blocks movement, m. */
  postRadius: 0.25,
} as const;

export const BOUNCE_PAD = {
  launchSpeed: 15,
  /** Pad top above the floor, m. */
  height: 0.2,
  /** Per-player re-trigger cooldown, s. */
  cooldownS: 0.3,
} as const;

export const AUTO_TURRET = {
  range: 15,
  turnDegPerS: 90,
  shotIntervalS: 0.8,
  damage: 10,
  hp: 150,
} as const;

export const EXPLOSIVE_BARREL = {
  hp: 30,
  blastRadius: 3,
  damageCentre: 80,
  damageEdge: 20,
  knockback: 14,
} as const;

export const WALL = {
  size: [2, 2, 0.5],
} as const;

export const BOMB = {
  radius: 2.5,
} as const;

/** Items available in M1 (docs/features/traps/design.md, open questions). */
export const M1_ITEM_POOL: readonly ItemId[] = ['landmine', 'spinningBlade', 'bouncePad'];
