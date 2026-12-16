// The M1 greybox arena layout. Shared because placement rules check items against cover.

export interface CoverBox {
  /** Centre, metres. */
  pos: readonly [number, number, number];
  /** Width (x), height (y), depth (z), metres. */
  size: readonly [number, number, number];
}

/**
 * Boxes 1 m tall can be jumped onto (jump 1.2 m); 2 m walls can't, but you can pull up onto
 * them from a double jump. The 4 m walls are for wall-running (docs/features/movement/design.md):
 * a pinwheel around the middle plus two along the edges, where a fall costs a life.
 */
export const COVER: readonly CoverBox[] = [
  // The M1 greybox: low cover in the middle.
  { pos: [0, 1, 0], size: [2, 2, 0.5] },
  { pos: [-6, 0.5, 4], size: [2, 1, 2] },
  { pos: [6, 0.5, -4], size: [2, 1, 2] },
  { pos: [-8, 1, -7], size: [0.5, 2, 4] },
  { pos: [8, 1, 7], size: [0.5, 2, 4] },
  // Wall-run pinwheel.
  { pos: [-13, 2, 2], size: [0.6, 4, 9] },
  { pos: [13, 2, -2], size: [0.6, 4, 9] },
  { pos: [-3, 2, 13], size: [9, 4, 0.6] },
  { pos: [3, 2, -13], size: [9, 4, 0.6] },
  // Edge walls: run them over the void.
  { pos: [-18.5, 2, -8], size: [0.6, 4, 7] },
  { pos: [18.5, 2, 8], size: [0.6, 4, 7] },
  // Towers to climb onto, behind the long walls.
  { pos: [0, 1.25, 17], size: [3, 2.5, 3] },
  { pos: [0, 1.25, -17], size: [3, 2.5, 3] },
];
