// The animal characters (docs/features/characters/design.md): Pugsy, Noodle, Mitts, Dumpling
// and Meowl. Same frame as models.tsx: capsule centre at the origin, feet at y = -0.9, facing -Z.
// Each is sculpted in its own file (critterPug, critterNoodle, critterMitts, critterDumpling,
// critterMeowl) from signed-distance shapes meshed once (critterSculpt.ts) and painted with
// vertex colours; eyes and shared pieces are in critterBits.tsx.

export { Pugsy, PUGSY_FIT } from './critterPug';

export { Noodle, NOODLE_FIT } from './critterNoodle';

export { Mitts, MITTS_FIT } from './critterMitts';

export { Dumpling, DUMPLING_FIT } from './critterDumpling';

export { Meowl, MEOWL_FIT } from './critterMeowl';
