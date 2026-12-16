// Collision group indices (0-15), used on the client with interactionGroups().
// See .claude/skills/rapier-physics/SKILL.md.
export const CollisionGroup = {
  ARENA: 0,
  PLAYER: 1,
  TRAP: 2,
  PROJECTILE: 3,
  DEBRIS: 4,
  TRAP_SENSOR: 5,
} as const;

export type CollisionGroupId = (typeof CollisionGroup)[keyof typeof CollisionGroup];

/** What a rigid body is, stored in its userData so ray hits and contacts can identify it. */
export type BodyTag =
  | { kind: 'arena' }
  | { kind: 'fighter'; id: string }
  | { kind: 'trap'; uid: number };
