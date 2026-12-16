import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { checkPlacement, snapToGrid, type ItemId, type Rotation } from '@sabotown/shared';
import { useGame } from '../stores/game';
import { send } from '../net/connection';
import { TrapGhost } from '../entities/traps/TrapModels';

// Place phase (traps rules 1-2): the held item follows the mouse as a ghost, snapped to the
// 0.5 m grid, green where it can go and red where it can't. Click places it; Q/E, the mouse
// wheel or right click rotate it by 90°. The click asks the server to place it.

const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const raycaster = new THREE.Raycaster();
const _hit = new THREE.Vector3();
const _ndc = new THREE.Vector2();

export function Placement() {
  const phase = useGame((s) => s.phase);
  const holding = useGame((s) => s.roster.find((r) => r.id === s.myId)?.holding);
  if (phase !== 'place' || !holding) return null;
  return <PlacementGhost itemId={holding} />;
}

function PlacementGhost({ itemId }: { itemId: ItemId }) {
  const group = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const pointer = useThree((s) => s.pointer);
  const gl = useThree((s) => s.gl);
  const [rot, setRot] = useState<Rotation>(0);
  const [valid, setValid] = useState(false);
  // Read by event listeners without re-subscribing.
  const spot = useRef({ x: 0, z: 0, valid: false, onFloor: false, rot: 0 as Rotation });
  spot.current.rot = rot;

  /** Snapped floor spot under a pointer position (normalised device coordinates). */
  const aimAt = (ndc: THREE.Vector2) => {
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.ray.intersectPlane(floor, _hit);
    const s = spot.current;
    s.onFloor = hit !== null;
    if (!hit) return;
    s.x = snapToGrid(hit.x);
    s.z = snapToGrid(hit.z);
    s.valid = checkPlacement(itemId, s.x, s.z, s.rot, useGame.getState().items).ok;
  };

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    aimAt(pointer);
    const s = spot.current;
    g.visible = s.onFloor;
    if (!s.onFloor) return;
    g.position.set(s.x, 0, s.z);
    if (s.valid !== valid) setValid(s.valid); // only when it flips
  });

  useEffect(() => {
    const canvas = gl.domElement;
    const rotate = (dir: 1 | -1) => setRot((r) => (((r + dir + 4) % 4) as Rotation));
    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) return rotate(1);
      if (e.button !== 0) return;
      // Aim at the click itself, not the last frame's pointer, so a quick click lands where it was made.
      const rect = canvas.getBoundingClientRect();
      _ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      aimAt(_ndc);
      if (spot.current.onFloor && spot.current.valid) {
        // The server checks the spot again and is the one that places it.
        send('place', { x: spot.current.x, z: spot.current.z, rot: spot.current.rot });
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE') rotate(1);
      if (e.code === 'KeyQ') rotate(-1);
    };
    const onWheel = (e: WheelEvent) => rotate(e.deltaY > 0 ? 1 : -1);
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [gl, camera, itemId]); // aimAt uses camera and itemId

  return (
    <group ref={group} visible={false}>
      <TrapGhost itemId={itemId} rot={rot} ghost={valid ? 'valid' : 'invalid'} />
    </group>
  );
}
