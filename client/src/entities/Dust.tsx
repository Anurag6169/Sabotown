import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { makeToon } from '../scene/toon';
import { puffGeometry } from '../scene/fx';

// Dust kicked up by feet (docs/features/art/design.md, effects): a burst on hard landings and
// slide starts, a trail behind a slide. One pooled instanced mesh of cel-shaded lumpy puffs that
// swell, drift and shrink away. Avatars call emitDust with the feet's world position.

const POOL = 96;
const LIFE_S = 0.55;
const SIZE = 0.09;

interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  born: number;
  size: number;
  spin: number;
}

const puffs: Puff[] = Array.from({ length: POOL }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, born: -10, size: 1, spin: 0 }));
let cursor = 0;
let clock = 0;

/**
 * Puffs at a point on the ground: `count` of them, thrown outward at up to `speed` m/s, and
 * pushed along (bx, bz) m/s (a slide leaves dust behind it).
 */
export function emitDust(x: number, y: number, z: number, count: number, speed = 1.5, bx = 0, bz = 0, size = 1): void {
  for (let i = 0; i < count; i++) {
    const p = puffs[cursor++ % POOL]!;
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.6);
    p.x = x + Math.cos(a) * 0.12;
    p.y = y + 0.05;
    p.z = z + Math.sin(a) * 0.12;
    p.vx = Math.cos(a) * s + bx;
    p.vy = 0.4 + Math.random() * 0.8;
    p.vz = Math.sin(a) * s + bz;
    p.born = clock;
    p.size = size * (0.7 + Math.random() * 0.6);
    p.spin = Math.random() * 6;
  }
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export function Dust() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(() => makeToon({ color: '#e3d6b4' }), []);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    clock += dt;
    const mesh = ref.current;
    if (!mesh) return;
    let shown = 0;
    for (const p of puffs) {
      const age = clock - p.born;
      if (age >= LIFE_S) continue;
      const k = age / LIFE_S;
      const drag = Math.exp(-4 * dt);
      p.vx *= drag;
      p.vz *= drag;
      p.vy *= Math.exp(-2 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      // Swell fast, then shrink away (cel puffs pop rather than fade).
      const r = SIZE * p.size * Math.min(1, k * 6) * (1 - k * k) * (1 + k);
      _e.set(p.spin, p.spin * 0.7 + k, 0);
      _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e), _s.setScalar(Math.max(1e-3, r)));
      mesh.setMatrixAt(shown++, _m);
    }
    mesh.count = shown;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.visible = shown > 0;
  });
  return <instancedMesh ref={ref} args={[puffGeometry, material, POOL]} frustumCulled={false} castShadow={false} receiveShadow={false} />;
}
