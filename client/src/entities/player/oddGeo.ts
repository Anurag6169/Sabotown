import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Geometry toolkit for the oddballs (oddballs.tsx): smooth parametric surfaces (bodies, heads,
// coats, armour), tapered tubes along curves (limbs, fingers, tubing), and merging many coloured
// parts into one mesh (vertex colours) so detail costs triangles, not draw calls. Every shape is
// built once and cached at module level; nothing here runs per frame.

export type P3 = readonly [number, number, number];

const cache = new Map<string, THREE.BufferGeometry>();

/** Builds a geometry once per key and shares it between every player. */
export function once(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** A soft bump: 1 at `c`, fading to 0 about `w` away. */
export const bump = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

/**
 * A smooth table: rows of [key, ...values] with increasing keys, read by interpolating every
 * column with a monotone cubic (no overshoot, so profiles never ripple).
 */
export function table(rows: readonly (readonly number[])[]): (k: number) => number[] {
  const n = rows.length;
  const cols = rows[0]!.length - 1;
  const ks = rows.map((r) => r[0]!);
  const tangents: number[][] = [];
  for (let c = 0; c < cols; c++) {
    const ys = rows.map((r) => r[c + 1]!);
    const d: number[] = [];
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1]! - ys[i]!) / (ks[i + 1]! - ks[i]!));
    const m: number[] = [];
    for (let i = 0; i < n; i++) {
      if (i === 0) m.push(d[0]!);
      else if (i === n - 1) m.push(d[n - 2]!);
      else m.push(d[i - 1]! * d[i]! <= 0 ? 0 : (d[i - 1]! + d[i]!) / 2);
    }
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) {
        m[i] = 0;
        m[i + 1] = 0;
        continue;
      }
      const a = m[i]! / d[i]!;
      const b = m[i + 1]! / d[i]!;
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        m[i] = t * a * d[i]!;
        m[i + 1] = t * b * d[i]!;
      }
    }
    tangents.push(m);
  }
  return (k: number) => {
    let i = 0;
    if (k <= ks[0]!) i = 0;
    else if (k >= ks[n - 1]!) i = n - 2;
    else while (i < n - 2 && k > ks[i + 1]!) i++;
    const h = ks[i + 1]! - ks[i]!;
    const t = clamp((k - ks[i]!) / h, 0, 1);
    const t2 = t * t;
    const t3 = t2 * t;
    const out: number[] = [];
    for (let c = 0; c < cols; c++) {
      const y0 = rows[i]![c + 1]!;
      const y1 = rows[i + 1]![c + 1]!;
      const m = tangents[c]!;
      out.push((2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i]! + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[i + 1]!);
    }
    return out;
  };
}

/** Cheap smooth 3D value noise in [0, 1], for lumps and wobbles in shapes. */
export function noise3(x: number, y: number, z: number): number {
  const h = (i: number, j: number, k: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const f = (v: number) => v * v * (3 - 2 * v);
  const xf = f(x - xi);
  const yf = f(y - yi);
  const zf = f(z - zi);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(h(xi, yi, zi), h(xi + 1, yi, zi), xf), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf), yf),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf), yf),
    zf,
  );
}

// ------------------------------------------------------------------ surfaces

/** A point on a surface for parameters u (around) and v (along), both 0..1. */
export type SurfaceFn = (u: number, v: number, out: THREE.Vector3) => void;
/** Paints a vertex: given u, v and the point, set `out`. */
export type Painter = (u: number, v: number, p: THREE.Vector3, out: THREE.Color) => void;

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _p = new THREE.Vector3();
const _col = new THREE.Color();

/**
 * A smooth surface from a function of (u, v). With `closed`, u wraps around (u = 0 meets u = 1).
 * Normals come from the function itself (no seams); the outside is the side of du × dv. UVs are
 * (u, v) times `uv`, so textures can repeat at a sensible size.
 */
export function surface(
  fn: SurfaceFn,
  nu: number,
  nv: number,
  opts: { closed?: boolean; uv?: readonly [number, number]; paint?: Painter; flip?: boolean } = {},
): THREE.BufferGeometry {
  const { closed = false, uv = [1, 1], paint, flip = false } = opts;
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const col: number[] = [];
  const h = 1e-3;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      fn(u, v, _p);
      pos.push(_p.x, _p.y, _p.z);
      // Finite differences; near a pole du vanishes, so step a little away from it.
      const vv = clamp(v, 0.012, 0.988);
      const u0 = closed ? u - h : Math.max(0, u - h);
      const u1 = closed ? u + h : Math.min(1, u + h);
      fn(u0, vv, _a);
      fn(u1, vv, _b);
      fn(u, Math.max(0, vv - h), _c);
      fn(u, Math.min(1, vv + h), _d);
      _b.sub(_a);
      _d.sub(_c);
      _b.cross(_d);
      if (flip) _b.negate();
      if (_b.lengthSq() < 1e-14) _b.set(0, 1, 0);
      _b.normalize();
      nor.push(_b.x, _b.y, _b.z);
      uvs.push(u * uv[0], v * uv[1]);
      if (paint) {
        _col.setRGB(1, 1, 1);
        paint(u, v, _p, _col);
        col.push(_col.r, _col.g, _col.b);
      }
    }
  }
  const idx: number[] = [];
  const row = nu + 1;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * row + i;
      const b = a + 1;
      const c = a + row + 1;
      const d = a + row;
      if (flip) idx.push(a, d, b, b, d, c);
      else idx.push(a, b, d, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (paint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/**
 * A body of revolution around a (possibly curved) vertical spine, from a profile table keyed on
 * v (0 bottom .. 1 top) with columns [y, rx, rzFront, rzBack, zCentre]. Front is -Z. `shape`
 * can push the radius in or out per (angle, v) for ridges, lumps and folds.
 * Angle θ = 2πu: 0 at the back (+Z), π at the front (-Z), π/2 on the right (+X).
 */
export function revolve(
  profile: (v: number) => number[],
  opts: {
    nu?: number;
    nv?: number;
    uv?: readonly [number, number];
    paint?: Painter;
    shape?: (theta: number, v: number) => number;
    /** Only part of the way round: u covers θ from `arc[0]` to `arc[1]`. */
    arc?: readonly [number, number];
    /** Scale every radius (shells slightly outside another surface). */
    grow?: number;
  } = {},
): THREE.BufferGeometry {
  const { nu = 40, nv = 32, uv, paint, shape, arc, grow = 0 } = opts;
  const fn: SurfaceFn = (u, v, out) => {
    const th = arc ? lerp(arc[0], arc[1], u) : u * Math.PI * 2;
    revolvePoint(profile, th, v, out, shape, grow);
  };
  return surface(fn, nu, nv, { closed: !arc, uv, paint });
}

/** The point of a `revolve` surface at angle θ and v (for decals that sit on it). */
export function revolvePoint(
  profile: (v: number) => number[],
  th: number,
  v: number,
  out: THREE.Vector3,
  shape?: (theta: number, v: number) => number,
  grow = 0,
): THREE.Vector3 {
  const [y, rx, rzf, rzb, zc] = profile(v) as [number, number, number, number, number];
  const s = Math.sin(th);
  const c = Math.cos(th);
  // Blend front and back depth smoothly so the side has no crease.
  const rz = (rzf + rzb) / 2 + ((rzb - rzf) / 2) * c;
  const k = 1 + (shape ? shape(th, v) : 0);
  return out.set(s * (rx * k + grow), y, (zc ?? 0) + c * (rz * k + grow));
}

// ------------------------------------------------------------------ tubes

/** Radius along a tube (t = 0..1): a number, or a function for tapers and bulges. */
export type Radius = number | ((t: number) => number);

/**
 * A tapered tube through points (Catmull-Rom), with rounded caps. `flat` squashes the cross
 * section (1 = round) along the frame's second axis; `up` steers which way that axis faces.
 * UVs: u along the tube (×uv[0]), v around it (×uv[1]); v = 0 faces `up`.
 */
export function tube(
  pts: readonly P3[],
  r: Radius,
  opts: {
    around?: number;
    along?: number;
    caps?: boolean | [boolean, boolean];
    flat?: number;
    up?: P3;
    uv?: readonly [number, number];
    paint?: (t: number, a: number, out: THREE.Color) => void;
  } = {},
): THREE.BufferGeometry {
  const { around = 12, along = Math.max(8, pts.length * 6), caps = true, flat = 1, up = [0, 0, -1], uv = [1, 1], paint } = opts;
  const [cap0, cap1] = Array.isArray(caps) ? caps : [caps, caps];
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const rad = typeof r === 'number' ? () => r : r;
  const length = curve.getLength();
  // Parallel-transport frames, the first normal steered toward `up`.
  const C: THREE.Vector3[] = [];
  const T: THREE.Vector3[] = [];
  const N: THREE.Vector3[] = [];
  for (let i = 0; i <= along; i++) {
    const t = i / along;
    C.push(curve.getPointAt(t));
    T.push(curve.getTangentAt(t).normalize());
  }
  const n0 = new THREE.Vector3(...up);
  n0.addScaledVector(T[0]!, -n0.dot(T[0]!));
  if (n0.lengthSq() < 1e-8) n0.set(1, 0, 0).addScaledVector(T[0]!, -T[0]!.x);
  N.push(n0.normalize());
  const q = new THREE.Quaternion();
  for (let i = 1; i <= along; i++) {
    q.setFromUnitVectors(T[i - 1]!, T[i]!);
    N.push(N[i - 1]!.clone().applyQuaternion(q).normalize());
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const col: number[] = [];
  const rows: { c: THREE.Vector3; t: THREE.Vector3; n: THREE.Vector3; r: number; slope: number; tt: number; tilt: number }[] = [];
  const capSeg = 3;
  const r0 = rad(0);
  const r1 = rad(1);
  if (cap0)
    for (let k = capSeg; k >= 1; k--) {
      const ph = (k / capSeg) * (Math.PI / 2);
      rows.push({ c: C[0]!.clone().addScaledVector(T[0]!, -Math.sin(ph) * r0), t: T[0]!, n: N[0]!, r: Math.cos(ph) * r0, slope: 0, tt: 0, tilt: -ph });
    }
  for (let i = 0; i <= along; i++) {
    const t = i / along;
    const dr = (rad(Math.min(1, t + 0.01)) - rad(Math.max(0, t - 0.01))) / (0.02 * length);
    rows.push({ c: C[i]!, t: T[i]!, n: N[i]!, r: rad(t), slope: dr, tt: t, tilt: 0 });
  }
  if (cap1)
    for (let k = 1; k <= capSeg; k++) {
      const ph = (k / capSeg) * (Math.PI / 2);
      rows.push({ c: C[along]!.clone().addScaledVector(T[along]!, Math.sin(ph) * r1), t: T[along]!, n: N[along]!, r: Math.cos(ph) * r1, slope: 0, tt: 1, tilt: ph });
    }
  const b = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const nn = new THREE.Vector3();
  const color = new THREE.Color();
  let s = 0;
  rows.forEach((row, ri) => {
    if (ri > 0) s += row.c.distanceTo(rows[ri - 1]!.c);
    b.crossVectors(row.t, row.n);
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      radial.set(0, 0, 0).addScaledVector(row.n, ca).addScaledVector(b, sa * flat);
      pos.push(row.c.x + radial.x * row.r, row.c.y + radial.y * row.r, row.c.z + radial.z * row.r);
      // Normal of an ellipse: scale the other axis inversely.
      nn.set(0, 0, 0).addScaledVector(row.n, ca * flat).addScaledVector(b, sa).normalize();
      if (row.tilt !== 0) nn.multiplyScalar(Math.cos(row.tilt)).addScaledVector(row.t, Math.sin(row.tilt));
      else nn.addScaledVector(row.t, -row.slope);
      nn.normalize();
      nor.push(nn.x, nn.y, nn.z);
      uvs.push((s / Math.max(length, 1e-6)) * uv[0], (j / around) * uv[1]);
      if (paint) {
        color.setRGB(1, 1, 1);
        paint(row.tt, j / around, color);
        col.push(color.r, color.g, color.b);
      }
    }
  });
  const idx: number[] = [];
  const w = around + 1;
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < around; j++) {
      const a = i * w + j;
      const bb = a + 1;
      const d = a + w;
      const c = d + 1;
      idx.push(a, bb, d, bb, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (paint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** An ellipsoid (radii rx, ry, rz) as a smooth surface; `shape` pushes the radius per direction. */
export function blob(r: P3, opts: { nu?: number; nv?: number; shape?: (d: THREE.Vector3) => number; paint?: Painter; uv?: readonly [number, number] } = {}) {
  const { nu = 24, nv = 16, shape, paint, uv } = opts;
  const d = new THREE.Vector3();
  return surface(
    (u, v, out) => {
      const th = u * Math.PI * 2;
      const ph = v * Math.PI;
      d.set(Math.sin(ph) * Math.sin(th), -Math.cos(ph), Math.sin(ph) * Math.cos(th));
      const k = 1 + (shape ? shape(d) : 0);
      out.set(d.x * r[0] * k, d.y * r[1] * k, d.z * r[2] * k);
    },
    nu,
    nv,
    { closed: true, paint, uv },
  );
}

// ------------------------------------------------------------------ assembling

/** Moves a geometry in place: rotation (Euler XYZ), then position, with optional scale. */
export function place(g: THREE.BufferGeometry, p: P3 = [0, 0, 0], rot: P3 = [0, 0, 0], s: P3 | number = 1): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
  );
  g.applyMatrix4(m);
  if (m.determinant() < 0 && g.index) {
    const ix = g.index.array as Uint16Array | Uint32Array;
    for (let i = 0; i < ix.length; i += 3) {
      const t = ix[i + 1]!;
      ix[i + 1] = ix[i + 2]!;
      ix[i + 2] = t;
    }
  }
  return g;
}

/** Paints a whole geometry one colour (vertex colours), keeping any it already has if `keep`. */
export function tint(g: THREE.BufferGeometry, color: string | THREE.Color, keep = false): THREE.BufferGeometry {
  const c = typeof color === 'string' ? new THREE.Color(color) : color;
  const n = g.attributes.position!.count;
  const old = g.attributes.color;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r * (keep && old ? old.getX(i) : 1);
    arr[i * 3 + 1] = c.g * (keep && old ? old.getY(i) : 1);
    arr[i * 3 + 2] = c.b * (keep && old ? old.getZ(i) : 1);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/**
 * Merges parts into one geometry. Each part is [geometry, colour?]; a part without a colour keeps
 * its own vertex colours (or white). Built-in geometries without an index are handled.
 */
export function merge(parts: readonly (THREE.BufferGeometry | readonly [THREE.BufferGeometry, string?])[]): THREE.BufferGeometry {
  const list = parts.map((p) => {
    const [g, c] = Array.isArray(p) ? (p as [THREE.BufferGeometry, string?]) : [p as THREE.BufferGeometry, undefined];
    let x = g;
    for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) x.deleteAttribute(k);
    if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position!.count * 2), 2));
    if (c) tint(x, c, true);
    else if (!x.attributes.color) tint(x, '#ffffff');
    if (!x.attributes.normal) x.computeVertexNormals();
    x = x.index ? x : x;
    return x;
  });
  const anyLoose = list.some((g) => !g.index);
  const ready = anyLoose ? list.map((g) => (g.index ? g.toNonIndexed() : g)) : list;
  const out = mergeGeometries(ready as THREE.BufferGeometry[], false);
  if (!out) throw new Error('oddGeo.merge: incompatible parts');
  out.computeBoundingSphere();
  return out;
}

/** A rounded flat shape (badge, plate, lapel) extruded `depth` with a small bevel, centred on z. */
export function slab(shape: THREE.Shape, depth: number, bevel = 0.004, curveSegments = 8): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** A rounded rectangle shape, centred. */
export function roundRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Built-in sphere, already placed; handy inside `merge`. */
export function ball(r: number, p: P3 = [0, 0, 0], s: P3 | number = 1, seg = 14, rot: P3 = [0, 0, 0]) {
  return place(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), p, rot, s);
}
/** Built-in cylinder, already placed. */
export function cyl(rt: number, rb: number, h: number, p: P3 = [0, 0, 0], rot: P3 = [0, 0, 0], seg = 14, s: P3 | number = 1) {
  return place(new THREE.CylinderGeometry(rt, rb, h, seg), p, rot, s);
}
/** Built-in torus, already placed (lies in XY: rotate x by π/2 to lie flat). */
export function ring(r: number, t: number, p: P3 = [0, 0, 0], rot: P3 = [0, 0, 0], arc = Math.PI * 2, s: P3 | number = 1, seg: [number, number] = [8, 24]) {
  return place(new THREE.TorusGeometry(r, t, seg[0], seg[1], arc), p, rot, s);
}

// ------------------------------------------------------------------ decals on bodies

/** The v of a `revolve` profile at height y (the profile's y must rise with v). */
export function vAtY(profile: (v: number) => number[], y: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (profile(mid)[0]! < y) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * A patch lying on a `revolve` surface, `grow` metres proud of it: `at(s, t)` gives the angle θ
 * and height y for patch coordinates s (across), t (along), both 0..1.
 */
export function patch(
  profile: (v: number) => number[],
  at: (s: number, t: number) => readonly [number, number],
  ns: number,
  nt: number,
  grow: number,
  opts: { shape?: (theta: number, v: number) => number; uv?: readonly [number, number]; paint?: Painter } = {},
): THREE.BufferGeometry {
  return surface(
    (s, t, out) => {
      const [th, y] = at(s, t);
      revolvePoint(profile, th, vAtY(profile, y), out, opts.shape, grow);
    },
    ns,
    nt,
    { uv: opts.uv, paint: opts.paint },
  );
}

/** Where a flat thing (badge, button) sits on a `revolve` surface: position and a Y rotation facing out. */
export function onBody(profile: (v: number) => number[], th: number, y: number, grow: number, shape?: (theta: number, v: number) => number) {
  const p = revolvePoint(profile, th, vAtY(profile, y), new THREE.Vector3(), shape, grow);
  return { p: [p.x, p.y, p.z] as P3, ry: th - Math.PI };
}

/** Recolours vertices by position (gradients, dark feather tips). Multiplies existing colours. */
export function paintBy(g: THREE.BufferGeometry, fn: (x: number, y: number, z: number, out: THREE.Color) => void): THREE.BufferGeometry {
  const p = g.attributes.position!;
  if (!g.attributes.color) tint(g, '#ffffff');
  const c = g.attributes.color!;
  const col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    col.setRGB(1, 1, 1);
    fn(p.getX(i), p.getY(i), p.getZ(i), col);
    c.setXYZ(i, c.getX(i) * col.r, c.getY(i) * col.g, c.getZ(i) * col.b);
  }
  return g;
}
