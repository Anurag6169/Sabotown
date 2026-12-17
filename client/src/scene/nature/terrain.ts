import * as THREE from 'three';
import { ARENA_SIZE } from '@sabotown/shared';
import { HORIZON, SUN_DIRECTION } from '../palette';
import { fbm, noise2, rng, smoothstep } from './noise';

// Static geometry for the world beyond the arena: the plateau's cliffs, the rolling hills
// below, a lake level, and a ring of distant hazy mountains. Built once, vertex-coloured.

/** How far the plateau's cliffs drop (m). The hills sit around CLIFF_BASE + a few metres. */
export const CLIFF_DEPTH = 52;
/** The arena slab shows a band of soil this deep on its sides; the rock starts under it. */
const CLIFF_TUCK = 3;
export const WATER_LEVEL = -41;
/** Inner/outer radius of the hill terrain (m). */
const TERRAIN_INNER = 20;
const TERRAIN_OUTER = 270;

const c = (hex: string) => new THREE.Color(hex);
const MEADOW_DARK = c('#3d7429');
const MEADOW = c('#6fa83f');
const MEADOW_LIGHT = c('#8fc052');
const MEADOW_DRY = c('#b3b866');
const DIRT = c('#9a8a62');
const ROCK_WARM = c('#a98c6c');
const ROCK_GREY = c('#8e8882');
const ROCK_TAN = c('#ccb089');
const ROCK_DARK = c('#5d544b');
const ROCK_RUST = c('#b5845f');
const MOSS = c('#6c8f3e');
const MOUNTAIN = c('#3d5d85');
const MOUNTAIN_LIGHT = c('#7f9cbd');
const SNOW = c('#eef3f7');

/** Height of the hills below the plateau at (x, z). */
export function heightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let h = -34 + 10 * fbm(x * 0.011 + 3.1, z * 0.011 - 7.4, 4, 3) + 3 * noise2(x * 0.05, z * 0.05, 9);
  // Further out the land rises into big rolling hills that frame the horizon.
  h += smoothstep(55, 190, r) * (24 + 22 * fbm(x * 0.007, z * 0.007, 3, 21));
  // Keep the cliff foot fairly level.
  h = THREE.MathUtils.lerp(-36, h, smoothstep(22, 40, r));
  return h;
}

const _tmp = new THREE.Color();

/** The hills: a polar grid around the plateau, coloured by height, slope and patchy noise. */
export function buildTerrain(high: boolean): THREE.BufferGeometry {
  const seg = high ? 176 : 96;
  const rings = high ? 72 : 40;
  const pos: number[] = [];
  const col: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const r = TERRAIN_INNER + (TERRAIN_OUTER - TERRAIN_INNER) * Math.pow(t, 1.7);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      pos.push(x, heightAt(x, z), z);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * seg + i;
      const b = j * seg + ((i + 1) % seg);
      const cc = a + seg;
      const d = b + seg;
      idx.push(a, cc, b, b, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Fix winding if needed: normals must point up.
  const nrm = geo.getAttribute('normal');
  if (nrm.getY(seg * 2) < 0) {
    for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2]!, idx[k + 1]!];
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  const n = geo.getAttribute('normal');
  for (let k = 0; k < pos.length / 3; k++) {
    const x = pos[k * 3]!;
    const y = pos[k * 3 + 1]!;
    const z = pos[k * 3 + 2]!;
    const slope = 1 - n.getY(k);
    const patch = fbm(x * 0.03, z * 0.03, 3, 44);
    const fine = noise2(x * 0.25, z * 0.25, 45);
    _tmp.copy(MEADOW).lerp(MEADOW_LIGHT, smoothstep(-0.1, 0.5, patch));
    _tmp.lerp(MEADOW_DARK, smoothstep(0.05, -0.4, patch));
    _tmp.lerp(MEADOW_DRY, smoothstep(0.35, 0.7, fbm(x * 0.018 + 5, z * 0.018, 2, 46)) * 0.6);
    // Sandy shore just above the water line, rock on steep slopes.
    _tmp.lerp(DIRT, smoothstep(WATER_LEVEL + 1.6, WATER_LEVEL + 0.3, y) * 0.8);
    _tmp.lerp(ROCK_WARM, smoothstep(0.25, 0.45, slope));
    _tmp.multiplyScalar(0.9 + 0.16 * fine);
    col.push(_tmp.r, _tmp.g, _tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

/** A point on the square plateau edge, `s` metres along its perimeter (clockwise from -x,+z). */
function perimeter(s: number, half: number, out: THREE.Vector3): THREE.Vector3 {
  const side = ARENA_SIZE;
  const e = Math.floor(s / side) % 4;
  const u = s - Math.floor(s / side) * side - half;
  if (e === 0) return out.set(u, 0, half);
  if (e === 1) return out.set(half, 0, -u);
  if (e === 2) return out.set(-u, 0, -half);
  return out.set(-half, 0, u);
}

/** Noise along the cliff face that wraps cleanly around the plateau (keyed on the edge point). */
function cliffNoise(p: THREE.Vector3, d: number, fs: number, fd: number, seed: number, oct = 3): number {
  return fbm(p.x * fs + d * fd, p.z * fs - d * fd * 0.7, oct, seed);
}

/** Banded strata colour for a cliff at depth `d` (m below the top). */
function strata(d: number, p: THREE.Vector3, out: THREE.Color): THREE.Color {
  // Slightly wavy bands of different heights.
  const band = d + 1.6 * cliffNoise(p, d, 0.05, 0.02, 61, 2);
  const k = Math.floor(band / 2.3);
  const pick = Math.abs((k * 7919) ^ 0x5bd1) % 5;
  out.copy(pick === 0 ? ROCK_WARM : pick === 1 ? ROCK_TAN : pick === 2 ? ROCK_GREY : pick === 3 ? ROCK_RUST : ROCK_TAN);
  // Darker vertical streaks (weathering), brushy variation.
  out.lerp(ROCK_DARK, smoothstep(0.05, 0.6, cliffNoise(p, d, 0.35, 0.015, 62)) * 0.5);
  out.multiplyScalar(0.92 + 0.14 * noise2(p.x * 0.5 + p.z * 0.5, d * 0.6, 63));
  return out;
}

/** The rocky cliff walls under the plateau edges: displaced, terraced, flaring at the foot. */
export function buildCliffs(high: boolean): THREE.BufferGeometry {
  const half = ARENA_SIZE / 2;
  const perim = ARENA_SIZE * 4;
  const cols = high ? 240 : 128;
  const depths: number[] = [];
  const rows = high ? 40 : 24;
  for (let j = 0; j <= rows; j++) depths.push(0.05 + CLIFF_DEPTH * Math.pow(j / rows, 1.25));

  const pos: number[] = [];
  const col: number[] = [];
  const p = new THREE.Vector3();
  const dir = new THREE.Vector3();
  for (let j = 0; j <= rows; j++) {
    const d = depths[j]!;
    for (let i = 0; i <= cols; i++) {
      perimeter(((i % cols) / cols) * perim, half, p);
      dir.set(p.x, 0, p.z).normalize();
      // Vertical ridges and buttresses, terraced ledges, flaring toward the foot like a mesa.
      const ridges = cliffNoise(p, d, 0.14, 0.05, 71, 4);
      const lumps = cliffNoise(p, d, 0.045, 0.05, 73, 3);
      const ledge = (((d + 2 * lumps) / 5.5) % 1 + 1) % 1;
      let out =
        d * 0.08 + Math.pow(d / CLIFF_DEPTH, 2) * 6 + 0.9 * ridges + 2.6 * lumps + 1.1 * smoothstep(0.65, 1, ledge);
      // The top hugs the plateau edge, tucked just inside the arena's soil band.
      out *= smoothstep(CLIFF_TUCK - 0.2, CLIFF_TUCK + 2.5, d);
      out -= 0.04;
      const x = p.x + dir.x * out;
      const z = p.z + dir.z * out;
      const y = -d + 0.5 * cliffNoise(p, d, 0.3, 0.1, 72, 2) * smoothstep(CLIFF_TUCK, CLIFF_TUCK + 3, d);
      pos.push(x, y, z);
      strata(d, p, _tmp);
      // Deep cracks read darker, bulges catch more light.
      _tmp.multiplyScalar(0.74 + 0.34 * smoothstep(-0.5, 0.5, lumps + 0.5 * ridges));
      // Greener where the cliff meets the meadow.
      _tmp.lerp(MOSS, smoothstep(5, 0.5, y - heightAt(x, z)) * 0.75);
      col.push(_tmp.r, _tmp.g, _tmp.b);
    }
  }
  const idx: number[] = [];
  const w = cols + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * w + i;
      const b = a + 1;
      const cc = a + w;
      const d = cc + 1;
      // Perimeter runs clockwise seen from above, so (a, c, b) faces outward.
      idx.push(a, cc, b, b, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Grass and moss settle on ledges (faces that look up).
  const n = geo.getAttribute('normal');
  for (let k = 0; k < n.count; k++) {
    const t = smoothstep(0.3, 0.65, n.getY(k));
    col[k * 3] = THREE.MathUtils.lerp(col[k * 3]!, MOSS.r, t);
    col[k * 3 + 1] = THREE.MathUtils.lerp(col[k * 3 + 1]!, MOSS.g, t);
    col[k * 3 + 2] = THREE.MathUtils.lerp(col[k * 3 + 2]!, MOSS.b, t);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

/**
 * Distant mountains in a ring 170–265 m out. Shading is baked into the vertex colours and
 * blended into the horizon haze (the material ignores fog, which would erase them).
 */
export function buildMountains(high: boolean): THREE.BufferGeometry {
  const seg = high ? 320 : 180;
  const rings = high ? 22 : 14;
  const inner = 165;
  const outer = 268;
  const pos: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const r = inner + (outer - inner) * t;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      // Ridged noise gives sharp crests; a slow angular noise varies range height.
      const ridge = 1 - Math.abs(fbm(x * 0.012, z * 0.012, 4, 81));
      const range = 0.55 + 0.45 * fbm(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 3, 82);
      const band = smoothstep(0, 0.35, t) * smoothstep(1, 0.7, t);
      const y = -30 + band * (40 + 120 * range * ridge * ridge);
      pos.push(x, y, z);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * seg + i;
      const b = j * seg + ((i + 1) % seg);
      const cc = a + seg;
      const d = b + seg;
      idx.push(a, cc, b, b, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const n = geo.getAttribute('normal');
  if (n.getY(seg * Math.floor(rings / 2)) < 0) {
    for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2]!, idx[k + 1]!];
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  const nn = geo.getAttribute('normal');
  const col: number[] = [];
  const nv = new THREE.Vector3();
  for (let k = 0; k < pos.length / 3; k++) {
    const y = pos[k * 3 + 1]!;
    nv.fromBufferAttribute(nn, k);
    const lit = smoothstep(-0.1, 0.45, nv.dot(SUN_DIRECTION));
    _tmp.copy(MOUNTAIN).lerp(MOUNTAIN_LIGHT, lit * 0.6);
    _tmp.lerp(SNOW, smoothstep(85, 110, y) * (0.5 + 0.5 * lit));
    // Aerial perspective: the foot vanishes into haze, the peaks keep some colour.
    const haze = THREE.MathUtils.lerp(1, 0.18, smoothstep(-5, 65, y));
    _tmp.lerp(HORIZON, haze);
    col.push(_tmp.r, _tmp.g, _tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.deleteAttribute('normal');
  return geo;
}

/** Lake surface filling the low spots between hills. */
export function buildWater(): THREE.BufferGeometry {
  const geo = new THREE.CircleGeometry(TERRAIN_OUTER - 20, 64);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, WATER_LEVEL, 0);
  return geo;
}

/** Where trees and boulders may stand on the hills. */
export interface Spot {
  x: number;
  y: number;
  z: number;
  slope: number;
}

function spotAt(x: number, z: number): Spot {
  const y = heightAt(x, z);
  const dx = heightAt(x + 1, z) - heightAt(x - 1, z);
  const dz = heightAt(x, z + 1) - heightAt(x, z - 1);
  return { x, y, z, slope: Math.hypot(dx, dz) / 2 };
}

/** Clusters of tree spots on dry, gentle ground between `rMin` and `rMax` from the centre. */
export function treeSpots(count: number, seed: number, rMin: number, rMax: number): Spot[] {
  const rand = rng(seed);
  const out: Spot[] = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    const a = rand() * Math.PI * 2;
    const r = rMin + (rMax - rMin) * Math.pow(rand(), 0.8);
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const n = 3 + Math.floor(rand() * 9);
    const spread = 4 + rand() * 9;
    for (let k = 0; k < n && out.length < count; k++) {
      const x = cx + (rand() - 0.5) * 2 * spread;
      const z = cz + (rand() - 0.5) * 2 * spread;
      if (Math.max(Math.abs(x), Math.abs(z)) < ARENA_SIZE / 2 + 14) continue;
      const s = spotAt(x, z);
      if (s.y < WATER_LEVEL + 0.8 || s.slope > 0.7) continue;
      out.push(s);
    }
  }
  return out;
}

/** Boulders: some on the hills, a talus of them at the cliff foot. */
export function boulderSpots(count: number, seed: number): Spot[] {
  const rand = rng(seed);
  const out: Spot[] = [];
  const half = ARENA_SIZE / 2;
  let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    let x: number;
    let z: number;
    if (rand() < 0.4) {
      // Cliff foot.
      const s = rand() * ARENA_SIZE * 4;
      const p = perimeter(s, half, new THREE.Vector3());
      const d = new THREE.Vector3(p.x, 0, p.z).normalize();
      const o = 13 + rand() * 10;
      x = p.x + d.x * o;
      z = p.z + d.z * o;
    } else {
      const a = rand() * Math.PI * 2;
      const r = 35 + 120 * rand();
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
    }
    const s = spotAt(x, z);
    if (s.y < WATER_LEVEL + 0.3) continue;
    out.push(s);
  }
  return out;
}
