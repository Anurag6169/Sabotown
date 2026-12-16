import { SPAWN_POINTS } from '@sabotown/shared';
import { useGame } from '../stores/game';
import { input } from './input';
import { now } from './time';

// Local reactions to fight events, from the mirrored state:
// - the fight clock: seconds since this fight started, as seen here. The server times blades
//   from its own fight start; this estimate is off by about one network delay, a few degrees
//   of blade at 1 rev/s.
// - spawn facing: on fight start and on respawn, look toward the arena centre.

let fightStartedAt = now();

/** Yaw that faces the arena centre from the local player's spawn point (forward is -Z). */
function faceCentre(): void {
  const s = useGame.getState();
  const slot = s.roster.find((r) => r.id === s.myId)?.slot ?? 0;
  const p = SPAWN_POINTS[slot % SPAWN_POINTS.length];
  if (!p) return;
  input.yaw = Math.atan2(p[0], p[2]);
  input.pitch = -0.15;
}

useGame.subscribe((s, prev) => {
  if (s.phase === 'fight' && prev.phase !== 'fight') {
    fightStartedAt = now();
    faceCentre();
  } else if (s.phase === 'fight' && s.alive && !prev.alive) {
    faceCentre();
  }
});

export const fightTime = (): number => now() - fightStartedAt;
