// The M1 greybox arena layout. Shared because placement rules check items against cover.

export interface CoverBox {
  /** Centre, metres. */
  pos: readonly [number, number, number];
  /** Width (x), height (y), depth (z), metres. */
  size: readonly [number, number, number];
}

/** Boxes 1 m tall can be jumped onto (jump 1.2 m); 2 m walls can't. */
export const COVER: readonly CoverBox[] = [
  { pos: [0, 1, 0], size: [2, 2, 0.5] },
  { pos: [-6, 0.5, 4], size: [2, 1, 2] },
  { pos: [6, 0.5, -4], size: [2, 1, 2] },
  { pos: [-8, 1, -7], size: [0.5, 2, 4] },
  { pos: [8, 1, 7], size: [0.5, 2, 4] },
];
