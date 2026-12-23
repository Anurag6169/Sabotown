import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TRACER_LIFETIME_S } from '../config';
import { now } from '../systems/time';
import { heldTip, shooterNear } from './player/heldTips';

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

const _from = new THREE.Vector3();
const _to = new THREE.Vector3();
const _tip = { x: 0, y: 0, z: 0 };

interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/** Shows a tracer from `from` to `to` for TRACER_LIFETIME_S. */
export function spawnTracer(from: Vec3Like, to: Vec3Like): void {
  const slot = slots[nextSlot];
  nextSlot = (nextSlot + 1) % POOL_SIZE;
  const mesh = slot?.mesh;
  if (!slot || !mesh) return;
  _from.set(from.x, from.y, from.z);
  // Start at the gun in the shooter's hand as drawn (shots really start at the shared muzzle).
  const shooter = shooterNear(from.x, from.y, from.z);
  if (shooter && heldTip(shooter, _tip)) _from.set(_tip.x, _tip.y, _tip.z);
  _to.set(to.x, to.y, to.z);
  const length = _from.distanceTo(_to);
  mesh.position.lerpVectors(_from, _to, 0.5);
  mesh.lookAt(_to); // a mesh's +Z points at the target, and the box is long along Z
  mesh.scale.set(1, 1, length);
  mesh.visible = length > 0.01;
  slot.hideAt = now() + TRACER_LIFETIME_S;
}

/** A tracer for another player's shot, as the server resolved it. */
export function spawnRemoteTracer(from: readonly number[], to: readonly number[]): void {
  spawnTracer({ x: from[0] ?? 0, y: from[1] ?? 0, z: from[2] ?? 0 }, { x: to[0] ?? 0, y: to[1] ?? 0, z: to[2] ?? 0 });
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
