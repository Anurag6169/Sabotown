// How each weapon is held (docs/features/characters/design.md, rule 6): where the right arm
// points, how the item sits in the hand and where shots appear to leave it. Read by pose.ts;
// the item models themselves are in held.tsx, built with their grip at the origin and pointing
// along -Z (or standing up along +Y for the lollipop and the sword).
//
// Arm directions are an elevation (rad above horizontal, -π/2 hanging down, > π/2 reaching back
// over the shoulder) and a splay (rad out to the side, away from the body), both relative to the
// shoulder. Reach is a share of the arm's own length; short arms stretch (cartoon style) up to
// `minReach` metres.

export type V3 = readonly [number, number, number];

export interface ArmPose {
  elev: number;
  splay: number;
  reach: number;
  /** Item pitch relative to its upright/forward build, rad (+ tips it up/back). */
  itemPitch: number;
  /** Share of the aim pitch the item follows (1: points exactly where the player aims). */
  itemFollow: number;
  /** Share of the aim pitch the arm's elevation follows. */
  armFollow: number;
  /** Body twist, rad (+ turns the chest left, bringing the right shoulder forward). */
  twist: number;
}

export interface HoldSpec {
  /** Drawn in the right hand (false: the weapon is part of the body, or nothing at all). */
  item: boolean;
  /** Lean of the item out to the side, rad (- leans its top outward): keeps tall items off the crosshair. */
  roll?: number;
  /** Shortest reach from the shoulder to the hand, m: short arms stretch to get there. */
  minReach: number;
  hold: ArmPose;
  /** Scoped in (right mouse): guns raised to the shoulder line, throwables cocked back. */
  aim: ArmPose;
  /** What the free left hand does while aiming: hold the gun's front, or point at the target. */
  aimOff: 'support' | 'point' | 'free';
  /** Where shots appear to leave, in item space. */
  tip: V3;
  /** Points on the item kept clear of the body and head, item space, and their radius. */
  samples: V3[];
  sampleR: number;
  /** Where the left hand goes on the item while aiming (guns), item space. */
  support: V3 | null;
  /** The item is a throwable that vanishes on release and is refilled after this long, s (0: never). */
  refillS: number;
}

const GUN: Omit<HoldSpec, 'tip' | 'samples' | 'support'> = {
  item: true,
  minReach: 0.34,
  hold: { elev: -0.22, splay: 0.12, reach: 1, itemPitch: 0, itemFollow: 1, armFollow: 0.9, twist: 0 },
  aim: { elev: 0.02, splay: 0.02, reach: 1.1, itemPitch: 0, itemFollow: 1, armFollow: 1, twist: 0.12 },
  aimOff: 'support',
  sampleR: 0.08,
  refillS: 0,
};

const FREE: HoldSpec = {
  item: false,
  minReach: 0,
  hold: { elev: -1.5, splay: 0.12, reach: 1, itemPitch: 0, itemFollow: 0, armFollow: 0, twist: 0 },
  aim: { elev: -1.3, splay: 0.15, reach: 1, itemPitch: 0, itemFollow: 0, armFollow: 0, twist: 0 },
  aimOff: 'free',
  tip: [0, 0, 0],
  samples: [],
  sampleR: 0,
  support: null,
  refillS: 0,
};

export const HOLDS: Record<string, HoldSpec> = {
  blaster: { ...GUN, tip: [0, 0.1, -0.56], samples: [[0, 0.1, -0.2], [0, 0.1, -0.5]], support: [0, 0.02, -0.26] },
  chickenGun: { ...GUN, tip: [0, 0.24, -0.4], samples: [[0, 0.14, -0.08], [0, 0.24, -0.3]], sampleR: 0.11, support: [0, 0.06, -0.2] },
  rayGun: { ...GUN, tip: [0, 0.15, -0.43], samples: [[0, 0.15, -0.05], [0, 0.15, -0.35]], sampleR: 0.09, support: [0, 0.08, -0.22] },
  lollipop: {
    item: true,
    roll: -0.95,
    minReach: 0.26,
    hold: { elev: -0.9, splay: 0.5, reach: 0.95, itemPitch: -0.5, itemFollow: 0.2, armFollow: 0.2, twist: 0 },
    aim: { elev: 0.1, splay: 0.75, reach: 1, itemPitch: 0.55, itemFollow: 0.1, armFollow: 0.2, twist: 0.3 },
    aimOff: 'point',
    tip: [0, 0.84, 0],
    samples: [[0, 0.3, 0], [0, 0.84, 0]],
    sampleR: 0.3,
    support: null,
    refillS: 0,
  },
  bajra: {
    item: true,
    minReach: 0.3,
    hold: { elev: -0.32, splay: 0.22, reach: 0.95, itemPitch: 0, itemFollow: 0.15, armFollow: 0.5, twist: 0 },
    aim: { elev: 0.35, splay: 0.75, reach: 1, itemPitch: 0.1, itemFollow: 0.15, armFollow: 0.4, twist: 0.35 },
    aimOff: 'point',
    tip: [0, 0.06, 0],
    samples: [[0, 0.05, 0]],
    sampleR: 0.08,
    support: null,
    refillS: 0.4,
  },
  syringe: {
    item: true,
    minReach: 0.3,
    hold: { elev: -0.15, splay: 0.15, reach: 0.95, itemPitch: 0, itemFollow: 1, armFollow: 0.8, twist: 0 },
    aim: { elev: 1.55, splay: 0.4, reach: 0.85, itemPitch: 0, itemFollow: 1, armFollow: 0.3, twist: 0.3 },
    aimOff: 'point',
    tip: [0, 0, -0.39],
    samples: [[0, 0, -0.3]],
    sampleR: 0.04,
    support: null,
    refillS: 0.16,
  },
  cigarette: {
    item: true,
    minReach: 0.28,
    hold: { elev: -0.45, splay: 0.2, reach: 0.9, itemPitch: 0.2, itemFollow: 0.5, armFollow: 0.4, twist: 0 },
    aim: { elev: 0.85, splay: 0.45, reach: 0.9, itemPitch: 0.1, itemFollow: 0.6, armFollow: 0.3, twist: 0.25 },
    aimOff: 'point',
    tip: [0, 0, -0.31],
    samples: [[0, 0, -0.25]],
    sampleR: 0.04,
    support: null,
    refillS: 0.4,
  },
  // Selfie Flash and Excalipurr are part of Hoss's and Purrcival's bodies (rig.held); anyone else
  // (only in the pose lab) holds a copy in the right hand.
  phone: {
    item: true,
    minReach: 0.3,
    hold: { elev: 0.05, splay: 0.12, reach: 1, itemPitch: 0, itemFollow: 0.5, armFollow: 0.5, twist: 0 },
    aim: { elev: 0.3, splay: 0.1, reach: 1.05, itemPitch: 0, itemFollow: 0.7, armFollow: 0.7, twist: 0.1 },
    aimOff: 'free',
    tip: [0, 0.13, -0.02],
    samples: [[0, 0.06, 0]],
    sampleR: 0.1,
    support: null,
    refillS: 0,
  },
  sword: {
    item: true,
    minReach: 0.26,
    hold: { elev: -0.6, splay: 0.3, reach: 0.9, itemPitch: -0.1, itemFollow: 0, armFollow: 0, twist: 0 },
    aim: { elev: 1.9, splay: 0.35, reach: 0.9, itemPitch: 0.7, itemFollow: 0, armFollow: 0, twist: 0.3 },
    aimOff: 'point',
    tip: [0, 0.47, 0],
    samples: [[0, 0.3, 0], [0, 0.7, 0]],
    sampleR: 0.05,
    support: null,
    refillS: 0,
  },
  // Ear Yeet: the free paw goes up to grab the ears while aiming.
  ears: { ...FREE, aim: { elev: 2.2, splay: -0.1, reach: 0.95, itemPitch: 0, itemFollow: 0, armFollow: 0.2, twist: 0.3 }, aimOff: 'point' },
  snot: FREE,
};

export const holdOf = (weapon: string): HoldSpec => HOLDS[weapon] ?? HOLDS.blaster!;
