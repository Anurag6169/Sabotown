import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TRACER_LIFETIME_S } from '../config';
import { now } from '../systems/time';

// Pooled bullet tracers: a fixed set of meshes reused round-robin, never mounted per shot.
const POOL_SIZE = 16;
const geometry = new THREE.BoxGeometry(0.03, 0.03, 1);
const material = new THREE.MeshBasicMaterial({ color: '#ffd34d', toneMapped: false });

interface Slot {
  mesh: THREE.Mesh | null;
  hideAt: number;
}
const slots: Slot[] = Array.from({ length: POOL_SIZE }, () => ({ mesh: null, hideAt: 0 }));
let nextSlot = 0;

/** Shows a tracer from `from` to `to` for TRACER_LIFETIME_S. */
export function spawnTracer(from: THREE.Vector3, to: THREE.Vector3): void {
  const slot = slots[nextSlot];
  nextSlot = (nextSlot + 1) % POOL_SIZE;
  const mesh = slot?.mesh;
  if (!slot || !mesh) return;
  const length = from.distanceTo(to);
  mesh.position.lerpVectors(from, to, 0.5);
  mesh.lookAt(to); // a mesh's +Z points at the target, and the box is long along Z
  mesh.scale.set(1, 1, length);
  mesh.visible = length > 0.01;
  slot.hideAt = now() + TRACER_LIFETIME_S;
}

export function Tracers() {
  useFrame(() => {
    const t = now();
    for (const slot of slots) {
      if (slot.mesh?.visible && t >= slot.hideAt) slot.mesh.visible = false;
    }
  });

  return (
    <>
      {slots.map((slot, i) => (
        <mesh
          key={i}
          ref={(m) => {
            slot.mesh = m;
          }}
          geometry={geometry}
          material={material}
          visible={false}
          frustumCulled={false}
        />
      ))}
    </>
  );
}
