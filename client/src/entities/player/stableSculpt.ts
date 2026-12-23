import * as THREE from 'three';
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Procedural sculpting for the stable characters (stable.tsx): smooth organic forms built from
// signed distance functions (blended spheres, capsules and ellipsoids) and turned into meshes
// with marching cubes, plus tapered lofts along curves for limbs, locks of hair and tails.
// Every geometry is built once, on first use, and shared by every player (geo()).

export type V3 = [number, number, number];
/** Signed distance: negative inside. */
export type Sdf = (x: number, y: number, z: number) => number;
export type RGB = [number, number, number];

// ------------------------------------------------------------------ cache

const geoCache = new Map<string, THREE.BufferGeometry>();
/** A geometry built once and shared (never disposed: characters come and go all match long). */
export function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

// ------------------------------------------------------------------ SDF primitives

export const sphere =
  (c: V3, r: number): Sdf =>
  (x, y, z) =>
    Math.hypot(x - c[0], y - c[1], z - c[2]) - r;

/** Approximate ellipsoid distance (good near the surface). */
export function ellipsoid(c: V3, r: V3): Sdf {
  return (x, y, z) => {
    const px = (x - c[0]) / r[0];
    const py = (y - c[1]) / r[1];
    const pz = (z - c[2]) / r[2];
    const k0 = Math.hypot(px, py, pz);
    const k1 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
    return k1 === 0 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
  };
}

/** A capsule whose radius goes from ra at a to rb at b (a "round cone"). */
export function cone(a: V3, b: V3, ra: number, rb: number = ra): Sdf {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0];
    const py = y - a[1];
    const pz = z - a[2];
    const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l2));
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
  };
}

/** A capsule bent through several points (piecewise round cones). */
export function chain(pts: V3[], radii: number[]): Sdf {
  const parts = pts.slice(1).map((p, i) => cone(pts[i]!, p, radii[i]!, radii[i + 1]!));
  return (x, y, z) => {
    let d = Infinity;
    for (const s of parts) d = Math.min(d, s(x, y, z));
    return d;
  };
}

/** A torus lying in the XZ plane around c. */
export function torus(c: V3, R: number, r: number, sy = 1): Sdf {
  return (x, y, z) => {
    const q = Math.hypot(x - c[0], z - c[2]) - R;
    return Math.hypot(q, (y - c[1]) / sy) - r;
  };
}

// ------------------------------------------------------------------ SDF operators

/** Smooth minimum (polynomial): blends shapes with a fillet of size k. */
export function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k);
}

/** Smooth union of several shapes. */
export function blend(k: number, ...parts: Sdf[]): Sdf {
  return (x, y, z) => {
    let d = parts[0]!(x, y, z);
    for (let i = 1; i < parts.length; i++) d = smin(d, parts[i]!(x, y, z), k);
    return d;
  };
}
/** Hard union. */
export function union(...parts: Sdf[]): Sdf {
  return (x, y, z) => {
    let d = Infinity;
    for (const s of parts) d = Math.min(d, s(x, y, z));
    return d;
  };
}
/** Smoothly cuts `cut` out of `base`. */
export function carve(base: Sdf, cut: Sdf, k: number): Sdf {
  return (x, y, z) => smax(base(x, y, z), -cut(x, y, z), k);
}
export function intersect(a: Sdf, b: Sdf, k = 0): Sdf {
  return (x, y, z) => (k > 0 ? smax(a(x, y, z), b(x, y, z), k) : Math.max(a(x, y, z), b(x, y, z)));
}
export function inflate(s: Sdf, d: number): Sdf {
  return (x, y, z) => s(x, y, z) - d;
}
/** Mirrors a shape across x = 0 (both sides). */
export function mirrorX(s: Sdf): Sdf {
  return (x, y, z) => s(Math.abs(x), y, z);
}
/** The shape turned by Euler angles (XYZ) about the point c. */
export function rotated(s: Sdf, rot: V3, c: V3 = [0, 0, 0]): Sdf {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).invert();
  const e = m.elements;
  return (x, y, z) => {
    const px = x - c[0];
    const py = y - c[1];
    const pz = z - c[2];
    return s(
      e[0]! * px + e[4]! * py + e[8]! * pz + c[0],
      e[1]! * px + e[5]! * py + e[9]! * pz + c[1],
      e[2]! * px + e[6]! * py + e[10]! * pz + c[2],
    );
  };
}

/** Numerical normal of a field. */
export function gradient(s: Sdf, x: number, y: number, z: number, h = 0.002): V3 {
  const nx = s(x + h, y, z) - s(x - h, y, z);
  const ny = s(x, y + h, z) - s(x, y - h, z);
  const nz = s(x, y, z + h) - s(x, y, z - h);
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

/** Moves a point onto the surface (a few Newton steps along the gradient). */
export function snap(s: Sdf, p: V3, lift = 0): V3 {
  let [x, y, z] = p;
  for (let i = 0; i < 12; i++) {
    const d = s(x, y, z);
    const n = gradient(s, x, y, z);
    x -= n[0] * d;
    y -= n[1] * d;
    z -= n[2] * d;
  }
  const n = gradient(s, x, y, z);
  return [x + n[0] * lift, y + n[1] * lift, z + n[2] * lift];
}

/**
 * Casts from `from` along `dir` and returns where it first enters the shape (or null),
 * lifted by `lift` along the surface normal.
 */
export function hit(s: Sdf, from: V3, dir: V3, lift = 0, maxT = 1.5): V3 | null {
  let t = 0;
  for (let i = 0; i < 200 && t < maxT; i++) {
    const p: V3 = [from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t];
    const d = s(...p);
    if (d < 0.0005) return lift ? snap(s, p, lift) : p;
    t += Math.max(d * 0.8, 0.001);
  }
  return null;
}

// ------------------------------------------------------------------ marching cubes

/** Edge n of a cell: the grid corner it starts at (dx, dy, dz) and its axis (0 x, 1 y, 2 z). */
const EDGES = [
  [0, 0, 0, 0],
  [1, 0, 0, 1],
  [0, 1, 0, 0],
  [0, 0, 0, 1],
  [0, 0, 1, 0],
  [1, 0, 1, 1],
  [0, 1, 1, 0],
  [0, 0, 1, 1],
  [0, 0, 0, 2],
  [1, 0, 0, 2],
  [1, 1, 0, 2],
  [0, 1, 0, 2],
] as const;
const CORNERS = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [1, 1, 1],
  [0, 1, 1],
] as const;

export interface SculptOpts {
  min: V3;
  max: V3;
  /** Cell size, m. */
  cell: number;
  /** Vertex colour (linear RGB) from position and normal. */
  color?: (p: V3, n: V3) => RGB;
  /** Texture coordinates from position and normal; `wrapU` mends the seam where u wraps 1 → 0. */
  uv?: (p: V3, n: V3) => [number, number];
  wrapU?: boolean;
  /** Darken creases (ambient occlusion from the field), 0-1. */
  ao?: number;
}

/** Turns a distance field into a smooth indexed mesh (marching cubes, normals from the field). */
export function sculpt(s: Sdf, o: SculptOpts): THREE.BufferGeometry {
  const { min, max, cell } = o;
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1;
  const ny = Math.ceil((max[1] - min[1]) / cell) + 1;
  const nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const sxy = nx * ny;
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) field[i + j * nx + k * sxy] = s(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);

  const edgeVert = new Int32Array(nx * ny * nz * 3).fill(-1);
  const pos: number[] = [];
  const idx: number[] = [];
  const vertexOn = (i: number, j: number, k: number, axis: number): number => {
    const a = i + j * nx + k * sxy;
    const key = a * 3 + axis;
    const have = edgeVert[key]!;
    if (have >= 0) return have;
    const b = a + (axis === 0 ? 1 : axis === 1 ? nx : sxy);
    const va = field[a]!;
    const vb = field[b]!;
    const t = va / (va - vb);
    const x = min[0] + (i + (axis === 0 ? t : 0)) * cell;
    const y = min[1] + (j + (axis === 1 ? t : 0)) * cell;
    const z = min[2] + (k + (axis === 2 ? t : 0)) * cell;
    const v = pos.length / 3;
    pos.push(x, y, z);
    edgeVert[key] = v;
    return v;
  };
  const tri = [0, 0, 0];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let cube = 0;
        for (let c = 0; c < 8; c++) {
          const off = CORNERS[c]!;
          // Same convention as three's MarchingCubes: bits mark the outside.
          if (field[i + off[0] + (j + off[1]) * nx + (k + off[2]) * sxy]! > 0) cube |= 1 << c;
        }
        if (edgeTable[cube] === 0) continue;
        const base = cube << 4;
        for (let t = 0; triTable[base + t] !== -1; t += 3) {
          for (let m = 0; m < 3; m++) {
            const e = EDGES[triTable[base + t + m]!]!;
            tri[m] = vertexOn(i + e[0], j + e[1], k + e[2], e[3]);
          }
          if (tri[0] !== tri[1] && tri[1] !== tri[2] && tri[0] !== tri[2]) idx.push(tri[0]!, tri[1]!, tri[2]!);
        }
      }

  // Normals from the field itself: smooth, whatever the cell size.
  const n = pos.length / 3;
  const nor = new Float32Array(n * 3);
  const h = cell * 0.5;
  for (let v = 0; v < n; v++) {
    const g = gradient(s, pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!, h);
    nor.set(g, v * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  paint(g, s, o);
  g.computeBoundingSphere();
  return g;
}

/** Adds vertex colours, AO and UVs to a geometry from callbacks (see SculptOpts). */
function paint(g: THREE.BufferGeometry, s: Sdf | null, o: Pick<SculptOpts, 'color' | 'uv' | 'wrapU' | 'ao'>) {
  const P = g.getAttribute('position');
  const N = g.getAttribute('normal');
  const n = P.count;
  if (o.color || (o.ao && s)) {
    const col = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      const p: V3 = [P.getX(v), P.getY(v), P.getZ(v)];
      const q: V3 = [N.getX(v), N.getY(v), N.getZ(v)];
      const c = o.color ? o.color(p, q) : ([1, 1, 1] as RGB);
      let occ = 1;
      if (o.ao && s) {
        let sum = 0;
        for (let k = 1; k <= 4; k++) {
          const d = 0.025 * k;
          sum += (d - s(p[0] + q[0] * d, p[1] + q[1] * d, p[2] + q[2] * d)) / d / 2 ** k;
        }
        occ = 1 - o.ao * Math.max(0, Math.min(1, sum * 1.6));
      }
      col.set([c[0] * occ, c[1] * occ, c[2] * occ], v * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  if (o.uv) {
    const uv = new Float32Array(n * 2);
    for (let v = 0; v < n; v++) {
      const t = o.uv([P.getX(v), P.getY(v), P.getZ(v)], [N.getX(v), N.getY(v), N.getZ(v)]);
      uv[v * 2] = t[0];
      uv[v * 2 + 1] = t[1];
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (o.wrapU) mendSeam(g);
  }
}

/** Triangles whose u jumps across the 1 → 0 seam get copies of their low-u vertices at u + 1. */
function mendSeam(g: THREE.BufferGeometry) {
  const index = g.getIndex();
  if (!index) return;
  const attrs = Object.keys(g.attributes);
  const arrays = new Map<string, { size: number; data: number[] }>();
  for (const a of attrs) {
    const at = g.getAttribute(a);
    arrays.set(a, { size: at.itemSize, data: Array.from(at.array as Float32Array) });
  }
  const uv = arrays.get('uv')!.data;
  const dup = new Map<number, number>();
  const ix = Array.from(index.array);
  let count = g.getAttribute('position').count;
  for (let t = 0; t < ix.length; t += 3) {
    const us = [uv[ix[t]! * 2]!, uv[ix[t + 1]! * 2]!, uv[ix[t + 2]! * 2]!];
    if (Math.max(...us) - Math.min(...us) < 0.5) continue;
    for (let m = 0; m < 3; m++) {
      const v = ix[t + m]!;
      if (uv[v * 2]! >= 0.5) continue;
      let c = dup.get(v);
      if (c === undefined) {
        c = count++;
        dup.set(v, c);
        for (const [name, a] of arrays) {
          for (let q = 0; q < a.size; q++) a.data.push(a.data[v * a.size + q]!);
          if (name === 'uv') a.data[c * 2] = a.data[c * 2]! + 1;
        }
      }
      ix[t + m] = c;
    }
  }
  for (const [name, a] of arrays) g.setAttribute(name, new THREE.Float32BufferAttribute(a.data, a.size));
  g.setIndex(ix);
}

// ------------------------------------------------------------------ lofts

export interface LoftOpts {
  /** Centre line through these points (centripetal Catmull-Rom). */
  pts: V3[];
  /** Radius along the line (t 0-1): one number, or [across, up] for an oval. */
  r: number | ((t: number) => number | [number, number]);
  rings?: number;
  sides?: number;
  /** Which way "across" points (projected square to the line); default +X. */
  side?: V3;
  /** Radius multiplier around the ring (a 0-2π, 0 = across), for ruffles and bumps. */
  shape?: (t: number, a: number) => number;
  /** Rounded caps at the ends (scale of the dome; 0 = flat). */
  caps?: [number, number];
  closed?: boolean;
  /** Twists the oval along the line (radians at the far end). */
  twist?: number;
  color?: (t: number, a: number) => RGB;
  /** u around (0-1, 0 = across), v along. */
  uv?: boolean;
}

/** A tapered tube along a curve: limbs, tails, locks of hair, bands. */
export function loft(o: LoftOpts): THREE.BufferGeometry {
  const rings = o.rings ?? 24;
  const sides = o.sides ?? 14;
  const curve = new THREE.CatmullRomCurve3(
    o.pts.map((p) => new THREE.Vector3(...p)),
    !!o.closed,
    'centripetal',
  );
  const rad = (t: number): [number, number] => {
    const v = typeof o.r === 'number' ? o.r : o.r(t);
    return typeof v === 'number' ? [v, v] : v;
  };
  const sideRef = new THREE.Vector3(...(o.side ?? [1, 0, 0]));
  const pos: number[] = [];
  const uvs: number[] = [];
  const cols: number[] = [];
  const idx: number[] = [];
  const T = new THREE.Vector3();
  const S = new THREE.Vector3();
  const U = new THREE.Vector3();
  const C = new THREE.Vector3();
  let lastS = sideRef.clone();
  const frame = (t: number) => {
    curve.getPointAt(Math.min(1, Math.max(0, t)), C);
    curve.getTangentAt(Math.min(1, Math.max(0, t)), T);
    S.copy(sideRef).addScaledVector(T, -sideRef.dot(T));
    if (S.lengthSq() < 1e-4) S.copy(lastS).addScaledVector(T, -lastS.dot(T));
    S.normalize();
    lastS = S.clone();
    const tw = (o.twist ?? 0) * t;
    if (tw) S.applyAxisAngle(T, tw);
    U.crossVectors(T, S);
  };
  const ring = (t: number, rx: number, ry: number, push: number, vT: number) => {
    frame(t);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const m = o.shape ? o.shape(t, a) : 1;
      const x = Math.cos(a) * rx * m;
      const y = Math.sin(a) * ry * m;
      pos.push(C.x + S.x * x + U.x * y + T.x * push, C.y + S.y * x + U.y * y + T.y * push, C.z + S.z * x + U.z * y + T.z * push);
      uvs.push(j / sides, vT);
      if (o.color) cols.push(...o.color(t, a));
    }
  };
  const rows: number[] = [];
  const caps = o.closed ? [0, 0] : (o.caps ?? [1, 1]);
  const capRings = 5;
  // Start cap: from the pole to the first ring.
  const [r0x, r0y] = rad(0);
  if (caps[0]! > 0) {
    for (let k = capRings; k >= 1; k--) {
      const phi = (k / capRings) * (Math.PI / 2);
      const c = Math.cos(phi);
      ring(0, r0x * c + 1e-5, r0y * c + 1e-5, -Math.sin(phi) * Math.min(r0x, r0y) * caps[0]!, 0);
      rows.push(1);
    }
  }
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const [rx, ry] = rad(t);
    ring(t, rx, ry, 0, t);
    rows.push(1);
  }
  const [r1x, r1y] = rad(1);
  if (caps[1]! > 0) {
    for (let k = 1; k <= capRings; k++) {
      const phi = (k / capRings) * (Math.PI / 2);
      const c = Math.cos(phi);
      ring(1, r1x * c + 1e-5, r1y * c + 1e-5, Math.sin(phi) * Math.min(r1x, r1y) * caps[1]!, 1);
      rows.push(1);
    }
  }
  const nRows = rows.length;
  const w = sides + 1;
  for (let i = 0; i < nRows - 1; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * w + j;
      const b = a + 1;
      const c = a + w;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  if (o.closed) {
    const last = (nRows - 1) * w;
    for (let j = 0; j < sides; j++) idx.push(last + j, last + j + 1, j + 1, last + j, j + 1, j);
  }
  // Flat caps close the tube when there are no domes.
  if (!o.closed && caps[0] === 0) fan(0, true);
  if (!o.closed && caps[1] === 0) fan((nRows - 1) * w, false);
  function fan(start: number, flip: boolean) {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let j = 0; j < sides; j++) {
      cx += pos[(start + j) * 3]!;
      cy += pos[(start + j) * 3 + 1]!;
      cz += pos[(start + j) * 3 + 2]!;
    }
    const c = pos.length / 3;
    pos.push(cx / sides, cy / sides, cz / sides);
    uvs.push(0.5, flip ? 0 : 1);
    if (o.color) cols.push(cols[start * 3]!, cols[start * 3 + 1]!, cols[start * 3 + 2]!);
    for (let j = 0; j < sides; j++) idx.push(...(flip ? [c, start + j + 1, start + j] : [c, start + j, start + j + 1]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (o.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (o.color) g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  weldNormals(g);
  return g;
}

/** Averages the normals of vertices that share a position (seams and poles). */
export function weldNormals(g: THREE.BufferGeometry) {
  const P = g.getAttribute('position');
  const N = g.getAttribute('normal');
  const groups = new Map<string, number[]>();
  for (let v = 0; v < P.count; v++) {
    const k = `${Math.round(P.getX(v) * 1e4)},${Math.round(P.getY(v) * 1e4)},${Math.round(P.getZ(v) * 1e4)}`;
    let a = groups.get(k);
    if (!a) groups.set(k, (a = []));
    a.push(v);
  }
  const n = new THREE.Vector3();
  for (const vs of groups.values()) {
    if (vs.length < 2) continue;
    n.set(0, 0, 0);
    for (const v of vs) n.set(n.x + N.getX(v), n.y + N.getY(v), n.z + N.getZ(v));
    n.normalize();
    for (const v of vs) N.setXYZ(v, n.x, n.y, n.z);
  }
  N.needsUpdate = true;
}

// ------------------------------------------------------------------ helpers

/** Several geometries as one mesh (one draw call). Attributes must match; missing colours are white. */
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const anyColor = parts.some((p) => p.getAttribute('color'));
  const anyUv = parts.some((p) => p.getAttribute('uv'));
  const fixed = parts.map((p) => {
    const g = p.clone();
    if (anyColor && !g.getAttribute('color')) {
      const c = new Float32Array(g.getAttribute('position').count * 3).fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    if (anyUv && !g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
    if (!anyUv && g.getAttribute('uv')) g.deleteAttribute('uv');
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(name)) g.deleteAttribute(name);
    return g.index ? g : g.toNonIndexed();
  });
  const m = mergeGeometries(fixed, false);
  if (!m) throw new Error('merge: attributes do not match');
  m.computeBoundingSphere();
  return m;
}

/** A geometry moved, turned and scaled in place (for merging parts). */
export function placed(g: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
  );
  return g.clone().applyMatrix4(m);
}

/** Linear RGB of a CSS colour (vertex colours are linear). */
export function lin(css: string): RGB {
  const c = new THREE.Color(css);
  return [c.r, c.g, c.b];
}
export function mixRGB(a: RGB, b: RGB, t: number): RGB {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
/** Smoothstep from e0 to e1 (either order). */
export const sstep = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
