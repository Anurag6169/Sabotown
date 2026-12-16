import { Outlines } from '@react-three/drei';
import * as THREE from 'three';

// Cel shading (visual-style, D-011): every lit surface uses MeshToonMaterial with one shared
// three-band gradient, and solid things get a dark ink outline (drei <Outlines>, an inverted
// hull: a back-face copy of the mesh pushed out along its normals). With drei's default
// (screenspace = false) the push is in screen pixels, so lines stay the same width at any
// distance, like a drawn cartoon.

/** Ink colour for outlines: a deep violet reads softer than pure black against bright colours. */
export const INK = '#1d1828';
/** Outline width in screen pixels: characters and props / big arena pieces. */
export const INK_THIN = 2.5;
export const INK_THICK = 3;

let gradient: THREE.DataTexture | null = null;

/** Three hard light bands: shadow, mid, lit. Nearest filtering keeps the steps sharp. */
export function toonGradient(): THREE.DataTexture {
  if (gradient) return gradient;
  const tones = [85, 165, 255];
  const data = new Uint8Array(tones.length * 4);
  tones.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  gradient = new THREE.DataTexture(data, tones.length, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

/** A cel-shaded material. `emissive` makes it glow (bloom-ready). */
export function Toon({
  color,
  emissive,
  emissiveIntensity = 1.5,
  transparent,
  opacity,
  depthWrite,
}: {
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
}) {
  return (
    <meshToonMaterial
      color={color}
      gradientMap={toonGradient()}
      emissive={emissive ?? '#000000'}
      emissiveIntensity={emissive ? emissiveIntensity : 0}
      transparent={transparent}
      opacity={opacity}
      depthWrite={depthWrite}
    />
  );
}

/** The ink outline; put it inside a <mesh>. */
export function Ink({ thickness = INK_THIN }: { thickness?: number }) {
  return <Outlines thickness={thickness} color={INK} />;
}
