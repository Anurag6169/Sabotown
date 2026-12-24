import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { isHighQuality } from '../systems/graphics';

// Ink outlines (art step 2, D-017): thin dark lines round characters, held weapons and traps,
// drawn as an "inverted hull": every solid lit mesh gets a child that reuses its geometry, shows
// only its back faces, and is pushed out along smoothed normals by a fixed share of the screen.
// The front faces hide the inside, so only the silhouette (and edges where one part passes in
// front of another) shows. Each line is the part's own colour darkened toward ink, so a white
// chicken gets a soft grey-brown line and an orange scarf a deep rust one. Fog applies, so lines
// fade into the haze with everything else.
//
// Wrap anything in <Ink> to outline it. It re-checks its meshes a few times a second, so parts
// that appear later (a new hat, a placed trap, a swapped weapon) get their line too.

/** Line width as a share of the screen's half-height (about 3 px at 1080p). */
export const INK_WIDTH = 0.006;
/** Lines thin to this share of their width between these camera distances, m. */
export const INK_FAR_SCALE = 0.45;
export const INK_FAR: readonly [number, number] = [6, 40];
/** The ink colour, and how far each line leans to it from its part's darkened colour. */
export const INK_COLOR = new THREE.Color('#1f1720');
export const INK_MIX = 0.7;
/** A part's colour is darkened to this much before mixing (linear light, so 0.12 is about a third as bright to the eye). */
export const INK_DARKEN = 0.12;
/** Parts smaller than this (bounding radius, m) get no line: it would swallow them. */
const MIN_RADIUS = 0.012;

/** Frames between re-checks for new or changed meshes. */
const RESCAN_FRAMES = 20;

const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  attribute vec3 inkNormal;
  uniform float inkWidth;
  uniform float inkFarScale;
  uniform vec2 inkFar;
  void main() {
    vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
    vec4 clip = projectionMatrix * mvPosition;
    // Push outward on screen along the smoothed normal: a constant share of the screen,
    // whatever the distance, the same thickness up and across.
    vec3 vn = normalize( normalMatrix * inkNormal );
    vec2 n = ( projectionMatrix * vec4( vn, 0.0 ) ).xy;
    float aspect = projectionMatrix[ 1 ][ 1 ] / projectionMatrix[ 0 ][ 0 ];
    vec2 p = n * vec2( aspect, 1.0 );
    float len = length( p );
    float w = inkWidth * mix( 1.0, inkFarScale, smoothstep( inkFar.x, inkFar.y, clip.w ) );
    clip.xy += ( p / max( len, 1e-5 ) ) * step( 1e-5, len ) * vec2( 1.0 / aspect, 1.0 ) * w * clip.w;
    gl_Position = clip;
    #include <fog_vertex>
  }
`;

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform vec3 inkColor;
  void main() {
    gl_FragColor = vec4( inkColor, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const materials = new Map<string, THREE.ShaderMaterial>();

/** One shared hull material per line colour and width. */
function inkMaterial(color: THREE.Color, scale: number): THREE.ShaderMaterial {
  const key = `${color.getHexString()}|${scale}`;
  let m = materials.get(key);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          inkColor: { value: color.clone() },
          inkWidth: { value: INK_WIDTH * scale },
          inkFarScale: { value: INK_FAR_SCALE },
          inkFar: { value: new THREE.Vector2(...INK_FAR) },
        },
      ]),
      vertexShader,
      fragmentShader,
      side: THREE.BackSide,
      fog: true,
    });
    materials.set(key, m);
  }
  return m;
}

const _c = new THREE.Color();

/** The line colour for a part: its colour darkened, leaning to ink. */
function lineColor(material: THREE.Material): THREE.Color {
  const base = (material as THREE.MeshToonMaterial).color;
  _c.copy(base ?? INK_COLOR).multiplyScalar(INK_DARKEN);
  return _c.lerp(INK_COLOR, INK_MIX);
}

/**
 * Normals averaged over vertices at the same spot, so a box's hull stays closed at its corners
 * instead of splitting into six separate faces. Stored once per geometry as `inkNormal`.
 */
function ensureInkNormals(g: THREE.BufferGeometry): boolean {
  if (g.attributes.inkNormal) return true;
  const pos = g.attributes.position;
  if (!pos) return false;
  if (!g.attributes.normal) g.computeVertexNormals();
  const nor = g.attributes.normal!;
  const sums = new Map<string, [number, number, number]>();
  const keyOf = (i: number) => `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = keyOf(i);
    const s = sums.get(k) ?? [0, 0, 0];
    s[0] += nor.getX(i);
    s[1] += nor.getY(i);
    s[2] += nor.getZ(i);
    sums.set(k, s);
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const s = sums.get(keyOf(i))!;
    let l = Math.hypot(s[0], s[1], s[2]);
    // Opposite faces cancelling out (a thin sheet): fall back to this vertex's own normal.
    if (l < 1e-4) {
      s[0] = nor.getX(i);
      s[1] = nor.getY(i);
      s[2] = nor.getZ(i);
      l = Math.hypot(s[0], s[1], s[2]) || 1;
    }
    out[i * 3] = s[0] / l;
    out[i * 3 + 1] = s[1] / l;
    out[i * 3 + 2] = s[2] / l;
  }
  g.setAttribute('inkNormal', new THREE.BufferAttribute(out, 3));
  return true;
}

/** Whether a mesh gets a line: solid, lit, not tiny, not a hull itself. */
function inkable(o: THREE.Object3D): o is THREE.Mesh {
  const m = o as THREE.Mesh;
  if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || m.userData.inkHull) return false;
  const mat = m.material;
  if (!mat || Array.isArray(mat)) return false;
  // Thin double-sided cloth (capes, skirts) has no inside to hide a hull: it would paint dark.
  if (mat.transparent || mat.side === THREE.DoubleSide || mat.userData.noInk) return false;
  if (!(mat as THREE.MeshToonMaterial).isMeshToonMaterial && !(mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) return false;
  const g = m.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const s = m.scale;
  return (g.boundingSphere?.radius ?? 0) * Math.max(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z), 1e-6) >= MIN_RADIUS;
}

const noRaycast = () => {};

/** Adds or refreshes the hull on every outlinable mesh under `root`. Safe to call often. */
export function inkTree(root: THREE.Object3D, scale = 1): void {
  root.traverse((o) => {
    if (!inkable(o)) return;
    let hull = o.userData.ink as THREE.Mesh | undefined;
    const mat = inkMaterial(lineColor(o.material as THREE.Material), scale);
    if (!hull) {
      if (!ensureInkNormals(o.geometry)) return;
      hull = new THREE.Mesh(o.geometry, mat);
      hull.userData.inkHull = true;
      hull.castShadow = false;
      hull.receiveShadow = false;
      hull.raycast = noRaycast;
      o.userData.ink = hull;
      o.add(hull);
      return;
    }
    if (hull.geometry !== o.geometry && ensureInkNormals(o.geometry)) hull.geometry = o.geometry;
    if (hull.material !== mat) hull.material = mat;
    if (hull.parent !== o) o.add(hull);
  });
}

/**
 * Outlines its children. `scale` widens the line (small canvases like the dressing room).
 * Every outlined part is drawn twice, and the characters are detailed (tens of thousands of
 * triangles each), so on Low graphics only groups marked `low` (cheap ones: traps) get lines.
 */
export function Ink({ children, scale = 1, low = false }: { children: ReactNode; scale?: number; low?: boolean }) {
  const root = useRef<THREE.Group>(null);
  const frames = useRef(0);
  const on = low || isHighQuality();
  useFrame(() => {
    if (!on || !root.current || frames.current-- > 0) return;
    frames.current = RESCAN_FRAMES;
    inkTree(root.current, scale);
  });
  return <group ref={root}>{children}</group>;
}
