import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Sculpted shapes for the toybox characters (models.tsx): smooth revolved bodies, tapered tubes,
// bevelled flat pieces and merged, vertex-coloured clusters of small parts. Each geometry is
// built once per key and shared by every copy of a character (never disposed).
//
// Surface convention (same as THREE.LatheGeometry): u runs around, u = 0 at the back (+Z),
// 0.25 on the character's right (+X), 0.5 at the front (-Z); v runs bottom to top.

export type V2 = [number, number];
export type V3 = [number, number, number];

const geos = new Map<string, THREE.BufferGeometry>();

/** A geometry built once per key. */
export function geo(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geos.get(key);
  if (!g) {
    g = build();
    g.computeBoundingSphere();
    geos.set(key, g);
  }
  return g;
}

/** Catmull-Rom through 2D points, n segments. */
export function smooth2(points: V2[], n: number): V2[] {
  const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return curve.getPoints(n).map((p) => [Math.max(0, p.x), p.y] as V2);
}

const _p = new THREE.Vector3();

/**
 * A grid surface: fn(u, v, out) writes the point for u, v in 0..1. Closed in u (the seam's
 * normals are averaged). Winding gives outward normals when u turns from +Z towards +X and v
 * runs up (like a lathe).
 */
export function surface(nu: number, nv: number, fn: (u: number, v: number, out: THREE.Vector3) => void, closed = true): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const v = j / nv;
      fn(closed && i === nu ? 0 : u, v, _p);
      pos.push(_p.x, _p.y, _p.z);
      uv.push(u, v);
    }
  }
  const idx: number[] = [];
  const w = nu + 1;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * w + i;
      const b = a + 1;
      const c = a + 1 + w;
      const d = a + w;
      idx.push(a, b, d, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (closed) {
    const n = g.attributes.normal as THREE.BufferAttribute;
    for (let j = 0; j <= nv; j++) {
      const a = j * w;
      const b = a + nu;
      const x = n.getX(a) + n.getX(b);
      const y = n.getY(a) + n.getY(b);
      const z = n.getZ(a) + n.getZ(b);
      const l = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / l, y / l, z / l);
      n.setXYZ(b, x / l, y / l, z / l);
    }
  }
  return g;
}

/**
 * A revolved body from a (radius, height) profile, bottom to top, smoothed to n points.
 * `mod(u, v, r)` reshapes the radius around (ribs, a bulging front); sx/sz squash it.
 */
export function revolve(
  profile: V2[],
  opts: { segs?: number; n?: number; mod?: (u: number, y: number, r: number) => number; sx?: number; sz?: number; dz?: (y: number, u: number) => number; lift?: (u: number, r: number, y: number) => number } = {},
): THREE.BufferGeometry {
  const { segs = 40, n = 40, mod, sx = 1, sz = 1, dz, lift } = opts;
  const pts = smooth2(profile, n);
  return surface(segs, pts.length - 1, (u, v, out) => {
    const k = Math.round(v * (pts.length - 1));
    const [r0, y] = pts[k]!;
    const r = mod ? mod(u, y, r0) : r0;
    const a = u * Math.PI * 2;
    out.set(Math.sin(a) * r * sx, y + (lift ? lift(u, r, y) : 0), Math.cos(a) * r * sz + (dz ? dz(y, u) : 0));
  });
}

/** Front-ness of a point at u: 1 at the front, 0 at the sides and back. */
export const front = (u: number) => Math.max(0, -Math.cos(u * Math.PI * 2));

/** Smooth bump: 1 at x = c, 0 beyond w away. */
export const bump = (x: number, c: number, w: number) => {
  const t = Math.min(1, Math.abs(x - c) / w);
  return (1 - t * t) * (1 - t * t);
};

/**
 * A tapered round tube through points (Catmull-Rom), with a radius per point and rounded ends.
 * `flat` squashes the section along the first frame normal: Z for a mostly vertical tube, Y for
 * one along X (ribbons, straps).
 */
export function tube(points: V3[], radii: number | number[], opts: { seg?: number; radial?: number; caps?: boolean; flat?: number } = {}): THREE.BufferGeometry {
  const { seg = 20, radial = 12, caps = true, flat = 1 } = opts;
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
  const radiusAt = (t: number) => {
    if (typeof radii === 'number') return radii;
    const x = t * (radii.length - 1);
    const i = Math.min(Math.floor(x), radii.length - 2);
    const f = x - i;
    const s = f * f * (3 - 2 * f);
    return radii[i]! + (radii[i + 1]! - radii[i]!) * s;
  };
  // Parallel-transport frames.
  const P: THREE.Vector3[] = [];
  const T: THREE.Vector3[] = [];
  for (let i = 0; i <= seg; i++) {
    P.push(curve.getPoint(i / seg));
    T.push(curve.getTangent(i / seg).normalize());
  }
  const N: THREE.Vector3[] = [];
  const B: THREE.Vector3[] = [];
  const t0 = T[0]!;
  const ref = Math.abs(t0.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
  let n = new THREE.Vector3().crossVectors(ref, t0).normalize();
  for (let i = 0; i <= seg; i++) {
    if (i > 0) {
      const q = new THREE.Quaternion().setFromUnitVectors(T[i - 1]!, T[i]!);
      n = n.clone().applyQuaternion(q);
      n.sub(T[i]!.clone().multiplyScalar(n.dot(T[i]!))).normalize();
    }
    N.push(n.clone());
    B.push(new THREE.Vector3().crossVectors(T[i]!, n).normalize());
  }
  type Ring = { c: THREE.Vector3; n: THREE.Vector3; b: THREE.Vector3; r: number; off?: THREE.Vector3; cap?: number };
  const rings: Ring[] = [];
  const capSteps = 5;
  if (caps) {
    const r0 = radiusAt(0);
    for (let k = capSteps; k >= 1; k--) {
      const a = (k / capSteps) * (Math.PI / 2);
      rings.push({ c: P[0]!.clone().addScaledVector(T[0]!, -Math.sin(a) * r0), n: N[0]!, b: B[0]!, r: Math.cos(a) * r0, off: T[0]!.clone().multiplyScalar(-Math.sin(a)), cap: Math.cos(a) });
    }
  }
  for (let i = 0; i <= seg; i++) rings.push({ c: P[i]!, n: N[i]!, b: B[i]!, r: radiusAt(i / seg) });
  if (caps) {
    const r1 = radiusAt(1);
    for (let k = 1; k <= capSteps; k++) {
      const a = (k / capSteps) * (Math.PI / 2);
      rings.push({ c: P[seg]!.clone().addScaledVector(T[seg]!, Math.sin(a) * r1), n: N[seg]!, b: B[seg]!, r: Math.cos(a) * r1, off: T[seg]!.clone().multiplyScalar(Math.sin(a)), cap: Math.cos(a) });
    }
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const dir = new THREE.Vector3();
  rings.forEach((ring, j) => {
    for (let i = 0; i <= radial; i++) {
      const a = (i / radial) * Math.PI * 2;
      dir.copy(ring.n).multiplyScalar(Math.cos(a) * flat).addScaledVector(ring.b, Math.sin(a));
      pos.push(ring.c.x + dir.x * ring.r, ring.c.y + dir.y * ring.r, ring.c.z + dir.z * ring.r);
      const nn = ring.off ? dir.clone().multiplyScalar(ring.cap!).add(ring.off) : dir.clone();
      nn.normalize();
      nor.push(nn.x, nn.y, nn.z);
      uv.push(i / radial, j / (rings.length - 1));
    }
  });
  const idx: number[] = [];
  const w = radial + 1;
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < radial; i++) {
      const a = j * w + i;
      const b = a + 1;
      const c = a + 1 + w;
      const d = a + w;
      idx.push(a, b, d, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Planar UVs over the XY bounding box (for flat pieces). */
export function planarUV(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const p = g.attributes.position!;
  const uv = new Float32Array(p.count * 2);
  const w = bb.max.x - bb.min.x || 1;
  const h = bb.max.y - bb.min.y || 1;
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) - bb.min.x) / w;
    uv[i * 2 + 1] = (p.getY(i) - bb.min.y) / h;
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/**
 * A flat shape extruded with a soft bevel, centred on z = 0, facing -Z. Optionally bent onto a
 * sphere or around a vertical cylinder of radius R that lies behind it (+Z).
 */
export function extrude(shape: THREE.Shape, depth: number, bevel: number, opts: { curve?: number; bevelSeg?: number; sphere?: number; cyl?: number; bendX?: number } = {}): THREE.BufferGeometry {
  const { curve = 6, bevelSeg = 1, sphere, cyl, bendX } = opts;
  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevelSeg,
    curveSegments: curve,
  });
  g.translate(0, 0, -depth / 2);
  planarUV(g);
  const p = g.attributes.position!;
  if (sphere || cyl || bendX) {
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      if (sphere) {
        const R = sphere;
        const rr = R - z;
        const ax = x / R;
        const ay = y / R;
        p.setXYZ(i, Math.sin(ax) * Math.cos(ay) * rr, Math.sin(ay) * rr, R - Math.cos(ax) * Math.cos(ay) * rr);
      } else if (cyl) {
        const R = cyl;
        const rr = R - z;
        const ax = x / R;
        p.setXYZ(i, Math.sin(ax) * rr, y, R - Math.cos(ax) * rr);
      } else if (bendX) {
        // Bend about the X axis (a strip curving back over the top, like a cap's peak).
        const R = bendX;
        const rr = R - z;
        const ay = y / R;
        p.setXYZ(i, x, Math.sin(ay) * rr, R - Math.cos(ay) * rr);
      }
    }
  }
  g.deleteAttribute('normal');
  g = toCreasedNormals(g, Math.PI / 5);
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

/** A closed shape through points, smoothed (Catmull-Rom). */
export function blob(points: V2[], n = 32): THREE.Shape {
  const curve = new THREE.SplineCurve([...points, points[0]!].map(([x, y]) => new THREE.Vector2(x, y)));
  const pts = curve.getPoints(n);
  return new THREE.Shape(pts.slice(0, -1));
}

/** A feather: a leaf shape, base at the origin, tip at (0, len). */
export function featherShape(len: number, wid: number, notch = 0): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(wid * 0.9, len * 0.15, wid * 0.75, len * 0.8, notch ? wid * 0.15 : 0, len);
  if (notch) s.lineTo(0, len - notch);
  s.lineTo(notch ? -wid * 0.15 : 0, len);
  s.bezierCurveTo(-wid * 0.75, len * 0.8, -wid * 0.9, len * 0.15, 0, 0);
  return s;
}

export interface Piece {
  g: THREE.BufferGeometry;
  p?: V3;
  r?: V3;
  s?: V3 | number;
  c?: string;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _t = new THREE.Vector3();
const _col = new THREE.Color();

/** Bakes pieces (moved, turned, scaled and coloured) into one vertex-coloured geometry. */
export function merge(pieces: Piece[]): THREE.BufferGeometry {
  const list = pieces.map(({ g, p, r, s, c }) => {
    const x = g.index ? g.toNonIndexed() : g.clone();
    for (const name of Object.keys(x.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') x.deleteAttribute(name);
    const count = x.attributes.position!.count;
    if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    if (!x.attributes.normal) x.computeVertexNormals();
    _t.set(...(p ?? [0, 0, 0]));
    _q.setFromEuler(_e.set(...(r ?? [0, 0, 0])));
    if (typeof s === 'number') _s.set(s, s, s);
    else _s.set(...(s ?? [1, 1, 1]));
    x.applyMatrix4(_m.compose(_t, _q, _s));
    _col.set(c ?? '#ffffff');
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = _col.r;
      arr[i * 3 + 1] = _col.g;
      arr[i * 3 + 2] = _col.b;
    }
    x.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
    x.clearGroups();
    return x;
  });
  const out = mergeGeometries(list, false);
  if (!out) throw new Error('toysGeo.merge: incompatible pieces');
  return out;
}

/** Pushes the surface in (a dent) around a point, along each vertex's normal. */
export function dent(g: THREE.BufferGeometry, c: V3, radius: number, depth: number): THREE.BufferGeometry {
  const p = g.attributes.position!;
  const n = g.attributes.normal!;
  for (let i = 0; i < p.count; i++) {
    const d = Math.hypot(p.getX(i) - c[0], p.getY(i) - c[1], p.getZ(i) - c[2]);
    if (d >= radius) continue;
    const k = (1 - (d / radius) ** 2) ** 2 * depth;
    p.setXYZ(i, p.getX(i) - n.getX(i) * k, p.getY(i) - n.getY(i) * k, p.getZ(i) - n.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

// Shared small primitives (unit sized: scale them when merging).
export const SPHERE = () => geo('sphere', () => new THREE.SphereGeometry(1, 16, 12));
export const SPHERE_MID = () => geo('sphereMid', () => new THREE.SphereGeometry(1, 12, 9));
export const SPHERE_LO = () => geo('sphereLo', () => new THREE.SphereGeometry(1, 8, 6));
export const CYL = () => geo('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 14));
export const CONE = () => geo('cone', () => new THREE.ConeGeometry(1, 1, 8));
export const BOX = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1));
export const OCTA = () => geo('octa', () => new THREE.OctahedronGeometry(1, 0));
export const TORUS = () => geo('torus', () => new THREE.TorusGeometry(1, 0.25, 8, 24));

/** Repeats a texture su × sv times over a geometry (scales its UVs in place). */
export function scaleUV(g: THREE.BufferGeometry, su: number, sv: number): THREE.BufferGeometry {
  const uv = g.attributes.uv!;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return g;
}

/** The radius of a smoothed profile (from smooth2) at a height. */
export function profileAt(pts: V2[], y: number): number {
  for (let i = 1; i < pts.length; i++) {
    const [r1, y1] = pts[i]!;
    const [r0, y0] = pts[i - 1]!;
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0 || 1);
  }
  return 0;
}
