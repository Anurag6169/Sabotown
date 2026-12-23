import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Procedural sculpting for the animal characters (critters.tsx): organic shapes are written as
// signed distance functions (spheres, ellipsoids, tapered capsules blended with a smooth union),
// meshed once with surface nets and painted with vertex colours. Limbs, tails, whiskers and fur
// tufts are swept tubes. Everything here runs once per shape (module caches), never per frame.

/** A point, size or direction: x, y, z. */
export type Vec = readonly [number, number, number];
/** A signed distance: negative inside the shape. */
export type Sdf = (x: number, y: number, z: number) => number;

// ------------------------------------------------------------------ maths

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** Hermite step from 0 at `a` to 1 at `b`. */
export function smooth(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
/** Smooth union: the two shapes melt together over about `k` metres. */
export function smin(a: number, b: number, k: number): number {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return (a < b ? a : b) - h * h * k * 0.25;
}
/** Smooth intersection; `smax(a, -b, k)` carves b out of a with a soft edge. */
export function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k);
}

/** A world-to-shape rotation (the inverse of Euler XYZ `rot`), as a 3×3 row-major array. */
function inverseRotation(rot: Vec): number[] {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
  const e = m.elements; // column-major; the inverse of a rotation is its transpose.
  return [e[0]!, e[1]!, e[2]!, e[4]!, e[5]!, e[6]!, e[8]!, e[9]!, e[10]!];
}

// ------------------------------------------------------------------ shapes

/** An ellipsoid (approximate distance, exact surface), optionally rotated (Euler XYZ). */
export function ellipsoid(c: Vec, r: Vec, rot?: Vec): Sdf {
  const [cx, cy, cz] = c;
  const [rx, ry, rz] = r;
  const m = rot ? inverseRotation(rot) : null;
  const rmin = Math.min(rx, ry, rz);
  return (x, y, z) => {
    let px = x - cx;
    let py = y - cy;
    let pz = z - cz;
    if (m) {
      const qx = m[0]! * px + m[1]! * py + m[2]! * pz;
      const qy = m[3]! * px + m[4]! * py + m[5]! * pz;
      pz = m[6]! * px + m[7]! * py + m[8]! * pz;
      px = qx;
      py = qy;
    }
    const ax = px / rx;
    const ay = py / ry;
    const az = pz / rz;
    const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
    const bx = ax / rx;
    const by = ay / ry;
    const bz = az / rz;
    const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
    return k1 < 1e-9 ? -rmin : (k0 * (k0 - 1)) / k1;
  };
}

export function sphere(c: Vec, r: number): Sdf {
  const [cx, cy, cz] = c;
  return (x, y, z) => Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) - r;
}

/** A capsule from `a` (radius ra) to `b` (radius rb): a rounded, tapered cone. Exact. */
export function cone(a: Vec, b: Vec, ra: number, rb = ra): Sdf {
  const [ax, ay, az] = a;
  const bax = b[0] - ax;
  const bay = b[1] - ay;
  const baz = b[2] - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = ra - rb;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  return (x, y, z) => {
    const px = x - ax;
    const py = y - ay;
    const pz = z - az;
    const yy = px * bax + py * bay + pz * baz;
    const zz = yy - l2;
    const qx = px * l2 - bax * yy;
    const qy = py * l2 - bay * yy;
    const qz = pz * l2 - baz * yy;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = yy * yy * l2;
    const z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - ra;
  };
}

/** A chain of tapered capsules through the points (radius r0 at the start to r1 at the end). */
export function chain(pts: readonly Vec[], r0: number, r1 = r0, k = 0): Sdf {
  const lens = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    lens.push(lens[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const total = lens[lens.length - 1]! || 1;
  const segs: Sdf[] = [];
  for (let i = 1; i < pts.length; i++) {
    const ra = r0 + (r1 - r0) * (lens[i - 1]! / total);
    const rb = r0 + (r1 - r0) * (lens[i]! / total);
    segs.push(cone(pts[i - 1]!, pts[i]!, ra, rb));
  }
  return (x, y, z) => {
    let d = segs[0]!(x, y, z);
    for (let i = 1; i < segs.length; i++) d = smin(d, segs[i]!(x, y, z), k);
    return d;
  };
}

/** A box with rounded edges (`round` m), optionally rotated. */
export function roundBox(c: Vec, half: Vec, round: number, rot?: Vec): Sdf {
  const [cx, cy, cz] = c;
  const hx = half[0] - round;
  const hy = half[1] - round;
  const hz = half[2] - round;
  const m = rot ? inverseRotation(rot) : null;
  return (x, y, z) => {
    let px = x - cx;
    let py = y - cy;
    let pz = z - cz;
    if (m) {
      const qx = m[0]! * px + m[1]! * py + m[2]! * pz;
      const qy = m[3]! * px + m[4]! * py + m[5]! * pz;
      pz = m[6]! * px + m[7]! * py + m[8]! * pz;
      px = qx;
      py = qy;
    }
    const qx = Math.abs(px) - hx;
    const qy = Math.abs(py) - hy;
    const qz = Math.abs(pz) - hz;
    const ox = Math.max(qx, 0);
    const oy = Math.max(qy, 0);
    const oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - round;
  };
}

/** A ring around the Y axis (radius R, tube r), optionally rotated; `sy` squashes the tube. */
export function torus(c: Vec, R: number, r: number, rot?: Vec, sy = 1): Sdf {
  const [cx, cy, cz] = c;
  const m = rot ? inverseRotation(rot) : null;
  return (x, y, z) => {
    let px = x - cx;
    let py = y - cy;
    let pz = z - cz;
    if (m) {
      const qx = m[0]! * px + m[1]! * py + m[2]! * pz;
      const qy = m[3]! * px + m[4]! * py + m[5]! * pz;
      pz = m[6]! * px + m[7]! * py + m[8]! * pz;
      px = qx;
      py = qy;
    }
    const q = Math.sqrt(px * px + pz * pz) - R;
    return Math.sqrt(q * q + (py / sy) * (py / sy)) - r;
  };
}

/** Union of shapes, melted together over `k` metres. */
export function blend(k: number, ...parts: Sdf[]): Sdf {
  return (x, y, z) => {
    let d = parts[0]!(x, y, z);
    for (let i = 1; i < parts.length; i++) d = smin(d, parts[i]!(x, y, z), k);
    return d;
  };
}

/** Mirrors a shape across x = 0 (pairs: cheeks, brows). */
export function mirrorX(s: Sdf): Sdf {
  return (x, y, z) => s(Math.abs(x), y, z);
}

// ------------------------------------------------------------------ noise

function hash3(i: number, j: number, k: number): number {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise in [0, 1]. */
export function noise3(x: number, y: number, z: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  let fx = x - i;
  let fy = y - j;
  let fz = z - k;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(hash3(i, j, k), hash3(i + 1, j, k), fx), l(hash3(i, j + 1, k), hash3(i + 1, j + 1, k), fx), fy),
    l(l(hash3(i, j, k + 1), hash3(i + 1, j, k + 1), fx), l(hash3(i, j + 1, k + 1), hash3(i + 1, j + 1, k + 1), fx), fy),
    fz,
  );
}

// ------------------------------------------------------------------ meshing

/** Paints a surface point (position, outward normal) by writing its colour into `out`. */
export type Painter = (x: number, y: number, z: number, nx: number, ny: number, nz: number, out: THREE.Color) => void;

export interface SculptSpec {
  /** The box the shape fits in, with at least a cell of room on every side. */
  min: Vec;
  max: Vec;
  /** Grid cell, m: finer shows more detail and costs more triangles. */
  cell: number;
  sdf: Sdf;
  paint?: Painter;
  /** Texture coordinates for a surface point (for painted detail maps). */
  uv?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => [number, number];
  /**
   * Surface that can never be seen (inside another part, or a cut face): triangles whose three
   * corners are all hidden are left out, which saves a lot of triangles.
   */
  hide?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => boolean;
}

// The 12 edges of a grid cell, as pairs of corners (corner bits: x 1, y 2, z 4).
const EDGES: [number, number][] = [];
for (const bit of [1, 2, 4]) for (let c = 0; c < 8; c++) if (!(c & bit)) EDGES.push([c, c | bit]);

const _c = new THREE.Color();

/**
 * Meshes a signed distance function with surface nets: one vertex per grid cell the surface
 * crosses, quads across every crossing edge, normals from the distance gradient.
 */
export function sculpt(spec: SculptSpec): THREE.BufferGeometry {
  const { min, max, cell: h, sdf } = spec;
  const nx = Math.ceil((max[0] - min[0]) / h) + 1;
  const ny = Math.ceil((max[1] - min[1]) / h) + 1;
  const nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const f = new Float32Array(nx * ny * nz);
  let n = 0;
  for (let k = 0; k < nz; k++) {
    const z = min[2] + k * h;
    for (let j = 0; j < ny; j++) {
      const y = min[1] + j * h;
      for (let i = 0; i < nx; i++) f[n++] = sdf(min[0] + i * h, y, z);
    }
  }
  const cx = nx - 1;
  const cy = ny - 1;
  const cz = nz - 1;
  const cellVert = new Int32Array(cx * cy * cz).fill(-1);
  const pos: number[] = [];
  const off = [0, 1, nx, 1 + nx, nx * ny, 1 + nx * ny, nx + nx * ny, 1 + nx + nx * ny];
  const v = new Float64Array(8);
  for (let k = 0; k < cz; k++) {
    for (let j = 0; j < cy; j++) {
      for (let i = 0; i < cx; i++) {
        const base = i + nx * (j + ny * k);
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const val = f[base + off[c]!]!;
          v[c] = val;
          if (val < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let ax = 0;
        let ay = 0;
        let az = 0;
        let cnt = 0;
        for (const [a, b] of EDGES) {
          const va = v[a]!;
          const vb = v[b]!;
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          ax += (a & 1) + ((b & 1) - (a & 1)) * t;
          ay += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          az += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
          cnt++;
        }
        cellVert[i + cx * (j + cy * k)] = pos.length / 3;
        pos.push(min[0] + (i + ax / cnt) * h, min[1] + (j + ay / cnt) * h, min[2] + (k + az / cnt) * h);
      }
    }
  }

  // Normals from the gradient, after pulling each vertex onto the surface (one Newton step).
  const count = pos.length / 3;
  const nor = new Float32Array(count * 3);
  const e = h * 0.25;
  for (let q = 0; q < count; q++) {
    let x = pos[q * 3]!;
    let y = pos[q * 3 + 1]!;
    let z = pos[q * 3 + 2]!;
    for (let pass = 0; pass < 2; pass++) {
      const gx = sdf(x + e, y, z) - sdf(x - e, y, z);
      const gy = sdf(x, y + e, z) - sdf(x, y - e, z);
      const gz = sdf(x, y, z + e) - sdf(x, y, z - e);
      const gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      const ux = gx / gl;
      const uy = gy / gl;
      const uz = gz / gl;
      if (pass === 0) {
        const d = clamp(sdf(x, y, z), -h * 0.5, h * 0.5);
        x -= ux * d;
        y -= uy * d;
        z -= uz * d;
      } else {
        nor[q * 3] = ux;
        nor[q * 3 + 1] = uy;
        nor[q * 3 + 2] = uz;
      }
    }
    pos[q * 3] = x;
    pos[q * 3 + 1] = y;
    pos[q * 3 + 2] = z;
  }

  let hidden: Uint8Array | null = null;
  if (spec.hide) {
    hidden = new Uint8Array(count);
    for (let q = 0; q < count; q++) {
      hidden[q] = spec.hide(pos[q * 3]!, pos[q * 3 + 1]!, pos[q * 3 + 2]!, nor[q * 3]!, nor[q * 3 + 1]!, nor[q * 3 + 2]!) ? 1 : 0;
    }
  }
  const idx: number[] = [];
  const P = (a: number, c: number) => pos[a * 3 + c]!;
  const tri = (a: number, b: number, c: number) => {
    if (hidden && hidden[a] && hidden[b] && hidden[c]) return;
    idx.push(a, b, c);
  };
  const quad = (a: number, b: number, c: number, d: number, ox: number, oy: number, oz: number) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    // Wind it to face outwards (from the inside sample to the outside one).
    const ex = P(c, 0) - P(a, 0);
    const ey = P(c, 1) - P(a, 1);
    const ez = P(c, 2) - P(a, 2);
    const fx = P(d, 0) - P(b, 0);
    const fy = P(d, 1) - P(b, 1);
    const fz = P(d, 2) - P(b, 2);
    const dot = (ey * fz - ez * fy) * ox + (ez * fx - ex * fz) * oy + (ex * fy - ey * fx) * oz;
    if (dot < 0) [b, d] = [d, b];
    // Split along the shorter diagonal.
    const d1 = ex * ex + ey * ey + ez * ez;
    const d2 = fx * fx + fy * fy + fz * fz;
    if (d1 <= d2) {
      tri(a, b, c);
      tri(a, c, d);
    } else {
      tri(a, b, d);
      tri(b, c, d);
    }
  };
  const C = (i: number, j: number, k: number) => cellVert[i + cx * (j + cy * k)]!;
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = f[i + nx * (j + ny * k)]!;
        const b = f[i + 1 + nx * (j + ny * k)]!;
        if (a < 0 === b < 0) continue;
        quad(C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k), a < 0 ? 1 : -1, 0, 0);
      }
    }
  }
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const a = f[i + nx * (j + ny * k)]!;
        const b = f[i + nx * (j + 1 + ny * k)]!;
        if (a < 0 === b < 0) continue;
        quad(C(i - 1, j, k - 1), C(i, j, k - 1), C(i, j, k), C(i - 1, j, k), 0, a < 0 ? 1 : -1, 0);
      }
    }
  }
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const a = f[i + nx * (j + ny * k)]!;
        const b = f[i + nx * (j + ny * (k + 1))]!;
        if (a < 0 === b < 0) continue;
        quad(C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k), 0, 0, a < 0 ? 1 : -1);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (spec.paint) {
    const col = new Float32Array(count * 3);
    for (let q = 0; q < count; q++) {
      _c.setRGB(1, 1, 1);
      spec.paint(pos[q * 3]!, pos[q * 3 + 1]!, pos[q * 3 + 2]!, nor[q * 3]!, nor[q * 3 + 1]!, nor[q * 3 + 2]!, _c);
      col[q * 3] = _c.r;
      col[q * 3 + 1] = _c.g;
      col[q * 3 + 2] = _c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  if (spec.uv) {
    const uv = new Float32Array(count * 2);
    for (let q = 0; q < count; q++) {
      const [u, w] = spec.uv(pos[q * 3]!, pos[q * 3 + 1]!, pos[q * 3 + 2]!, nor[q * 3]!, nor[q * 3 + 1]!, nor[q * 3 + 2]!);
      uv[q * 2] = u;
      uv[q * 2 + 1] = w;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// ------------------------------------------------------------------ swept tubes

export interface SweepSpec {
  /** Points the tube's centre line passes through (a smooth curve). */
  pts: readonly Vec[];
  /** Radius along the tube, t from 0 (start) to 1 (end). */
  r: (t: number) => number;
  /** Rings along the tube and sides around it. */
  seg?: number;
  sides?: number;
  /** The cross-section's flatness: its height (along `up`) over its width. */
  flat?: number;
  /** Which way the cross-section's height points at the start (default +Y, or +Z if the tube starts vertical). */
  up?: Vec;
  /** Round caps on the ends (skip on an end whose radius is ~0). */
  caps?: boolean;
  /** Vertex colour along the tube (t 0-1) and around it (a 0-2π, 0 = `up`). */
  paint?: (t: number, a: number, out: THREE.Color) => void;
}

const _p = new THREE.Vector3();
const _t = new THREE.Vector3();
const _n = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Vector3();

/** A tube along a smooth curve with a radius that varies, optional caps and vertex colours. */
export function sweep(spec: SweepSpec): THREE.BufferGeometry {
  const seg = spec.seg ?? 16;
  const sides = spec.sides ?? 10;
  const flat = spec.flat ?? 1;
  const curve = new THREE.CatmullRomCurve3(
    spec.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'centripetal',
  );
  // Rings: [centre, tangent, normal, radius, t, capShape (1 normal ring, <1 cap)].
  interface RingSpec {
    c: THREE.Vector3;
    t: THREE.Vector3;
    n: THREE.Vector3;
    r: number;
    u: number;
    /** Normal tilt toward the tangent (for caps and tapers). */
    tilt: number;
  }
  const rings: RingSpec[] = [];
  const up = spec.up ? new THREE.Vector3(...spec.up) : null;
  const t0 = curve.getTangentAt(0);
  const ref = up ?? (Math.abs(t0.y) > 0.9 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0));
  const n = ref.clone().sub(t0.clone().multiplyScalar(ref.dot(t0))).normalize();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const c = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    // Parallel transport keeps the cross-section from twisting.
    n.sub(_q.copy(t).multiplyScalar(n.dot(t))).normalize();
    rings.push({ c, t, n: n.clone(), r: spec.r(u), u, tilt: 0 });
  }
  // Radius slope tilts the normals so tapers shade right.
  for (let i = 0; i <= seg; i++) {
    const a = rings[Math.max(0, i - 1)]!;
    const b = rings[Math.min(seg, i + 1)]!;
    const len = a.c.distanceTo(b.c) || 1;
    rings[i]!.tilt = Math.atan2(b.r - a.r, len);
  }
  if (spec.caps) {
    const capRings = 4;
    const first = rings[0]!;
    const last = rings[seg]!;
    const startCap: RingSpec[] = [];
    for (let k = capRings; k >= 1; k--) {
      const ph = (k / capRings) * (Math.PI / 2);
      startCap.push({
        c: first.c.clone().addScaledVector(first.t, -first.r * Math.sin(ph)),
        t: first.t,
        n: first.n,
        r: first.r * Math.cos(ph),
        u: 0,
        tilt: ph,
      });
    }
    const endCap: RingSpec[] = [];
    for (let k = 1; k <= capRings; k++) {
      const ph = (k / capRings) * (Math.PI / 2);
      endCap.push({ c: last.c.clone().addScaledVector(last.t, last.r * Math.sin(ph)), t: last.t, n: last.n, r: last.r * Math.cos(ph), u: 1, tilt: -ph });
    }
    rings.unshift(...startCap);
    rings.push(...endCap);
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const uvs: number[] = [];
  for (const ring of rings) {
    _b.crossVectors(ring.t, ring.n).normalize();
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Height along n (squashed by `flat`), width along b.
      _p.copy(ring.c).addScaledVector(ring.n, ca * ring.r * flat).addScaledVector(_b, sa * ring.r);
      pos.push(_p.x, _p.y, _p.z);
      _n.copy(ring.n).multiplyScalar(ca / flat).addScaledVector(_b, sa).normalize();
      _t.copy(_n).multiplyScalar(Math.cos(ring.tilt)).addScaledVector(ring.t, -Math.sin(ring.tilt));
      nor.push(_t.x, _t.y, _t.z);
      uvs.push(ring.u, s / sides);
      if (spec.paint) {
        _c.setRGB(1, 1, 1);
        spec.paint(ring.u, a, _c);
        col.push(_c.r, _c.g, _c.b);
      }
    }
  }
  const idx: number[] = [];
  const row = sides + 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let s = 0; s < sides; s++) {
      const a = i * row + s;
      const b = a + row;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (spec.paint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

export interface TuftSpec {
  /** Root of the tuft (just inside the surface). */
  at: Vec;
  /** Where the tip points (any length). */
  dir: Vec;
  len: number;
  /** Radius at the root. */
  r: number;
  /** Sideways curl of the tip, m (added to the middle and tip). */
  bend?: Vec;
}

/** A clump of pointed fur tufts merged into one geometry (one draw call). */
export function tufts(list: readonly TuftSpec[], sides = 6): THREE.BufferGeometry {
  const parts = list.map((t) => {
    const d = new THREE.Vector3(...t.dir).normalize();
    const bend = t.bend ?? [0, 0, 0];
    const mid: Vec = [t.at[0] + d.x * t.len * 0.5 + bend[0] * 0.4, t.at[1] + d.y * t.len * 0.5 + bend[1] * 0.4, t.at[2] + d.z * t.len * 0.5 + bend[2] * 0.4];
    const tip: Vec = [t.at[0] + d.x * t.len + bend[0], t.at[1] + d.y * t.len + bend[1], t.at[2] + d.z * t.len + bend[2]];
    return sweep({ pts: [t.at, mid, tip], r: (u) => t.r * Math.pow(1 - u, 0.85) + 0.0015, seg: 5, sides });
  });
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
}

/** Merges geometries (same attributes) into one, for one draw call. */
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
}

/** Builds a value once, the first time it's asked for (geometries shared by every copy of a character). */
export function once<T>(make: () => T): () => T {
  let v: T | undefined;
  return () => (v ??= make());
}
