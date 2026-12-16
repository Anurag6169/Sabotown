import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MUZZLE_OFFSET, PLAYER_RADIUS, CAPSULE_HALF_HEIGHT } from '@sabotown/shared';
import { HIT_FLASH_S } from '../../config';
import { net } from '../../net/connection';
import { input } from '../../systems/input';
import { now } from '../../systems/time';
import { useGame, type RosterEntry } from '../../stores/game';

// Every player's body, drawn from the server state: the local one from its reconciler
// (predicted), the others from Predict's interpolation. Pure visuals; no physics here.

const WHITE = new THREE.Color('#ffffff');
const capsule = new THREE.CapsuleGeometry(PLAYER_RADIUS, CAPSULE_HALF_HEIGHT * 2, 6, 12);
const visor = new THREE.BoxGeometry(0.45, 0.15, 0.12);
const gun = new THREE.BoxGeometry(0.12, 0.12, 0.6);
const darkMaterial = new THREE.MeshStandardMaterial({ color: '#1b1f2a' });
const gunMaterial = new THREE.MeshStandardMaterial({ color: '#3b4252' });

/** Rendered capsule centre of a player this frame, or null if unknown. */
export function renderedPosition(id: string, out: THREE.Vector3): THREE.Vector3 | null {
  const p = net.players.get(id);
  const predict = net.predict;
  if (!p || !predict) return null;
  return out.set(predict.value(p, 'x'), predict.value(p, 'y'), predict.value(p, 'z'));
}

function Avatar({ entry }: { entry: RosterEntry }) {
  const group = useRef<THREE.Group>(null);
  const material = useRef<THREE.MeshStandardMaterial>(null);
  const seen = useRef({ hits: -1, flashUntil: 0 });
  const base = useMemo(() => new THREE.Color(entry.color), [entry.color]);

  useFrame(() => {
    const g = group.current;
    const p = net.players.get(entry.id);
    if (!g) return;
    if (!p || !p.alive || !renderedPosition(entry.id, g.position)) {
      g.visible = false;
      return;
    }
    g.visible = true;
    const mine = entry.id === useGame.getState().myId;
    g.rotation.y = mine ? input.yaw : (net.predict?.value(p, 'yaw') ?? p.yaw);
    const s = seen.current;
    if (s.hits !== p.hits) {
      if (s.hits >= 0) s.flashUntil = now() + HIT_FLASH_S;
      s.hits = p.hits;
    }
    material.current?.color.copy(now() < s.flashUntil ? WHITE : base);
  });

  return (
    <group ref={group} visible={false} name={`player-${entry.name}`}>
      <mesh geometry={capsule} castShadow>
        <meshStandardMaterial ref={material} color={entry.color} />
      </mesh>
      {/* Visor shows which way the player faces (-Z). */}
      <mesh geometry={visor} material={darkMaterial} position={[0, 0.5, -PLAYER_RADIUS + 0.02]} castShadow />
      <mesh geometry={gun} material={gunMaterial} position={[MUZZLE_OFFSET[0], MUZZLE_OFFSET[1] - 0.05, -0.35]} castShadow />
    </group>
  );
}

export function Avatars() {
  const roster = useGame((s) => s.roster);
  return (
    <>
      {roster.map((entry) => (
        <Avatar key={entry.id} entry={entry} />
      ))}
    </>
  );
}
