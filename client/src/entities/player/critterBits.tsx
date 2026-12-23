import { useContext } from 'react';
import * as THREE from 'three';
import { Toon } from '../../scene/toon';
import { FurZone, type V3 } from './parts';

// Shared pieces for the sculpted animals (critters.tsx): a mesh for a cached geometry painted with
// vertex colours, and glossy painted eyes.

/** A mesh for a prebuilt (cached, shared) geometry. Vertex colours on unless `vc={false}`. */
export function Sculpted({
  geo,
  c = '#ffffff',
  vc = true,
  f,
  map,
  p,
  r,
  s,
  shadow = true,
}: {
  geo: THREE.BufferGeometry;
  c?: string;
  vc?: boolean;
  /** Fur shading; defaults to the FurZone. */
  f?: boolean;
  map?: THREE.Texture | null;
  p?: V3;
  r?: V3;
  s?: V3 | number;
  shadow?: boolean;
}) {
  const zone = useContext(FurZone);
  return (
    <mesh geometry={geo} position={p} rotation={r} scale={s} castShadow={shadow}>
      <Toon color={c} vertexColors={vc && !!geo.getAttribute('color')} fur={f ?? zone} map={map} />
    </mesh>
  );
}

// ------------------------------------------------------------------ eyes

export type EyeStyle = 'pug' | 'kitten' | 'cat' | 'dog';

const eyeTex = new Map<EyeStyle, THREE.CanvasTexture>();

/**
 * An eyeball's paint (sphere UVs: the front, -Z, is at u 0.75, v 0.5; 1 rad ≈ 81 px both ways):
 * sclera, an iris with streaks and a dark limbal ring, the pupil and a small second highlight.
 */
function eyeTexture(style: EyeStyle): THREE.CanvasTexture {
  const hit = eyeTex.get(style);
  if (hit) return hit;
  const W = 512;
  const H = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const px = W / (Math.PI * 2);
  const cx = W * 0.75;
  const cy = H / 2;
  const look = {
    pug: { sclera: '#f4efe8', iris: ['#5a3a26', '#2a1a12'], ring: '#120b08', a: 1.12, pupil: 0.6, slit: false },
    dog: { sclera: '#f4efe8', iris: ['#6b4630', '#2e1d14'], ring: '#140c08', a: 0.8, pupil: 0.5, slit: false },
    kitten: { sclera: '#f6f3ee', iris: ['#a7b56a', '#55642e'], ring: '#1f2412', a: 0.95, pupil: 0.72, slit: false },
    cat: { sclera: '#f6efe0', iris: ['#f3c23a', '#c9761a'], ring: '#3a1f08', a: 0.98, pupil: 0.2, slit: true },
  }[style];
  g.fillStyle = look.sclera;
  g.fillRect(0, 0, W, H);
  // A soft shadow from the lid at the top of the sclera.
  const shade = g.createLinearGradient(0, 0, 0, H * 0.5);
  shade.addColorStop(0, 'rgba(120,100,90,0.45)');
  shade.addColorStop(1, 'rgba(120,100,90,0)');
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H * 0.5);
  const R = look.a * px;
  const grad = g.createRadialGradient(cx, cy + R * 0.15, R * 0.1, cx, cy, R);
  grad.addColorStop(0, look.iris[0]!);
  grad.addColorStop(0.75, look.iris[1]!);
  grad.addColorStop(1, look.ring);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.fill();
  // Iris streaks.
  g.globalAlpha = 0.35;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 + Math.sin(i * 7.3) * 0.05;
    g.strokeStyle = i % 2 ? '#ffffff' : '#000000';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * R * 0.35, cy + Math.sin(a) * R * 0.35);
    g.lineTo(cx + Math.cos(a) * R * (0.75 + 0.15 * Math.sin(i * 3.1)), cy + Math.sin(a) * R * (0.75 + 0.15 * Math.sin(i * 3.1)));
    g.stroke();
  }
  g.globalAlpha = 1;
  // Limbal ring.
  g.strokeStyle = look.ring;
  g.lineWidth = R * 0.12;
  g.beginPath();
  g.arc(cx, cy, R * 0.94, 0, Math.PI * 2);
  g.stroke();
  // Pupil.
  g.fillStyle = '#050404';
  g.beginPath();
  if (look.slit) g.ellipse(cx, cy, R * look.pupil, R * 0.82, 0, 0, Math.PI * 2);
  else g.arc(cx, cy, R * look.pupil, 0, Math.PI * 2);
  g.fill();
  // A small second highlight (the big one is a real, unlit glint) and a warm bounce below.
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.ellipse(cx + R * 0.32, cy + R * 0.42, R * 0.1, R * 0.07, 0.4, 0, Math.PI * 2);
  g.fill();
  const bounce = g.createRadialGradient(cx - R * 0.2, cy + R * 0.55, 0, cx - R * 0.2, cy + R * 0.55, R * 0.5);
  bounce.addColorStop(0, 'rgba(255,220,170,0.35)');
  bounce.addColorStop(1, 'rgba(255,220,170,0)');
  g.fillStyle = bounce;
  g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  eyeTex.set(style, t);
  return t;
}

const eyeGeo = new THREE.SphereGeometry(1, 26, 16);
const glintGeo = new THREE.SphereGeometry(1, 10, 8);

/**
 * A glossy painted eyeball of radius `r` at `p`, gazing along -Z turned by `look` (yaw, pitch),
 * with an unlit glint up and to the light. Lids come from the sculpted head around it.
 */
export function CritterEye({ p, r, style, look = [0, 0] }: { p: V3; r: number; style: EyeStyle; look?: [number, number] }) {
  return (
    <group position={p}>
      <mesh geometry={eyeGeo} scale={r} rotation={[look[1], look[0], 0]}>
        <Toon color="#ffffff" map={eyeTexture(style)} fur={false} />
      </mesh>
      <mesh geometry={glintGeo} scale={r * 0.16} position={[r * 0.36, r * 0.42, -r * 0.84]}>
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

/** A small unlit shine on a wet nose. */
export function Shine({ p, r }: { p: V3; r: number }) {
  return (
    <mesh geometry={glintGeo} scale={[r * 1.4, r, r * 0.6]} position={p}>
      <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
    </mesh>
  );
}
