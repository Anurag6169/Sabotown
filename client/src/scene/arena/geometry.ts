import * as THREE from 'three';
import { ARENA_SIZE, type CoverBox } from '@sabotown/shared';
import { ROCK_TILE, SOIL_DEPTH, SOIL_TILE, STONE_TILE, WOOD_BEAM, WOOD_SQUARE, WOOD_WIDE } from './textures';

// Box geometry for the arena with world-scaled UVs (so stone courses and rock layers keep their
// size on every box) and per-vertex colour (a per-box tint plus darker feet). The boxes are
// exactly the collision boxes from shared/src/arena.ts: only UVs and colours change.

/**
 * What a cover box is made of, by its size (same rule the greybox colours used):
 * - `stone`: the 4 m wall-run walls → weathered mossy ruin blocks
 * - `rock`: wide climbable towers (≥ 2.5 × 2.5 m footprint) → sun-bleached sandy rock
 * - `wood`: everything lower (1 m crates, 2 m walls) → wooden crates and plank barricades
 */
export type CoverKind = 'stone' | 'rock' | 'wood';

export function coverKind(c: CoverBox): CoverKind {
  const [w, h, d] = c.size;
  if (h >= 4) return 'stone';
  if (w >= 2.5 && d >= 2.5) return 'rock';
  return 'wood';
}

/** Face info for one vertex of an axis-aligned box. */
interface Face {
  /** Horizontal coordinate across the face as seen from outside (sides) or x (top/bottom), m. */
  a: number;
  /** Vertical coordinate (sides) or z (top/bottom), m. */
  b: number;
  /** Face extent along a and b, m. */
  la: number;
  lb: number;
  top: boolean;
  bottom: boolean;
}

const _n = new THREE.Vector3();
const _p = new THREE.Vector3();

function faceOf(n: THREE.Vector3, p: THREE.Vector3, size: readonly [number, number, number]): Face {
  const [w, h, d] = size;
  if (Math.abs(n.y) > 0.5) return { a: p.x, b: p.z, la: w, lb: d, top: n.y > 0, bottom: n.y < 0 };
  // Seen from outside, "right" is -z on the +x face, +x on the +z face, and so on.
  if (Math.abs(n.x) > 0.5) return { a: -p.z * Math.sign(n.x), b: p.y, la: d, lb: h, top: false, bottom: false };
  return { a: p.x * Math.sign(n.z), b: p.y, la: w, lb: h, top: false, bottom: false };
}

/** Stable small hash per box, for colour variety. */
function boxHash(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function woodUV(f: Face): [number, number] {
  // Face-local 0..1 coordinates, the longer side along u.
  let ua = (f.a + f.la / 2) / f.la;
  let vb = (f.b + f.lb / 2) / f.lb;
  let la = f.la;
  let lb = f.lb;
  if (lb > la) {
    [ua, vb] = [vb, ua];
    [la, lb] = [lb, la];
  }
  const region = lb < 0.75 ? WOOD_BEAM : la / lb >= 1.5 ? WOOD_WIDE : WOOD_SQUARE;
  const pad = 0.004;
  return [ua, region[0] + pad + vb * (region[1] - region[0] - pad * 2)];
}

/** One cover box with UVs and vertex colours for its material. */
export function coverGeometry(c: CoverBox, kind: CoverKind, index: number): THREE.BufferGeometry {
  const [w, h, d] = c.size;
  const g = new THREE.BoxGeometry(w, h, d, 1, Math.max(1, Math.ceil(h / 0.5)), 1);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const r = boxHash(index);
  const tone = 0.93 + r * 0.12;
  const warm = (boxHash(index + 50) - 0.5) * 0.06;
  const offset = r * 7.3;
  const feet = kind === 'wood' ? 0.16 : 0.24;

  for (let i = 0; i < pos.count; i++) {
    _p.fromBufferAttribute(pos, i);
    _n.fromBufferAttribute(nor, i);
    const f = faceOf(_n, _p, c.size);
    let u: number;
    let v: number;
    if (kind === 'wood') [u, v] = woodUV(f);
    else if (kind === 'stone') {
      if (f.top || f.bottom) {
        // Mossy cap: the long axis runs along the texture, the short one through the top rows.
        const long = f.la >= f.lb ? f.a : f.b;
        const short = f.la >= f.lb ? (f.b + f.lb / 2) / f.lb : (f.a + f.la / 2) / f.la;
        u = (long + offset) / STONE_TILE;
        v = 0.93 + short * 0.05;
      } else {
        u = (f.a + f.la / 2 + offset) / STONE_TILE;
        v = 1 - (h / 2 - f.b) / STONE_TILE; // the wall's top meets the moss rows
      }
    } else {
      u = (f.a + offset) / ROCK_TILE;
      v = f.top || f.bottom ? (f.b + offset) / ROCK_TILE : (f.b + h / 2) / ROCK_TILE;
    }
    uv.setXY(i, u, v);

    // Tint: per box, darker near the ground (soft contact shade), tops a touch sun-bleached.
    const yWorld = c.pos[1] + _p.y;
    let k = tone * (1 - feet * Math.exp(-yWorld / 0.45));
    if (f.top && kind === 'rock') k *= 1.06;
    colors[i * 3] = k * (1 + warm);
    colors[i * 3 + 1] = k;
    colors[i * 3 + 2] = k * (1 - warm);
  }
  uv.needsUpdate = true;
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/**
 * The plateau slab: walkable top at y = 0, going SOIL_DEPTH down (the collider is only 1 m
 * deep, but nothing below the top is reachable). Material groups: 2 = top (grass), others soil.
 */
export function floorGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(ARENA_SIZE, SOIL_DEPTH, ARENA_SIZE);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const half = ARENA_SIZE / 2;
  for (let i = 0; i < pos.count; i++) {
    _p.fromBufferAttribute(pos, i);
    _n.fromBufferAttribute(nor, i);
    if (Math.abs(_n.y) > 0.5) {
      // Canvas row 0 (v = 1) is z = -half; column 0 is x = -half.
      uv.setXY(i, (_p.x + half) / ARENA_SIZE, 1 - (_p.z + half) / ARENA_SIZE);
    } else {
      const f = faceOf(_n, _p, [ARENA_SIZE, SOIL_DEPTH, ARENA_SIZE]);
      uv.setXY(i, (f.a + half) / SOIL_TILE, (f.b + SOIL_DEPTH / 2) / SOIL_DEPTH);
    }
  }
  uv.needsUpdate = true;
  return g;
}
