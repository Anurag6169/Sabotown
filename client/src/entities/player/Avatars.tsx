import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MoveMode } from '@sabotown/shared';
import { net } from '../../net/connection';
import { input } from '../../systems/input';
import { now } from '../../systems/time';
import { isZapped } from '../../systems/zap';
import { lastFired } from '../../systems/fireEvents';
import { useGame, type RosterEntry } from '../../stores/game';
import { CharacterModel, useRig } from './models';
import { HeldModel } from './held';
import { Ink } from '../../scene/ink';
import { starGeometry } from '../../scene/fx';
import { applyGlow, collectGlow, createPoseInput, createPoseState, poseAvatar, type GlowSet, type PoseParts } from './pose';
import { publishTip, remotePitch } from './heldTips';

/** The tip flash: a spiky cartoon star (scene/fx.tsx), not a ball. */
const flashStar = starGeometry();

export { BlasterModel, ChickenGunModel, RayGunModel } from './held';

// Every player's body, drawn from the server state: the local one from its reconciler
// (predicted), the others from Predict's interpolation. Pure visuals; no physics here.
// The pose is procedural (pose.ts, shared with the dev pose lab at /?lab): run cycle from speed,
// tuck in the air, lean back on slides, tilt off the wall on wall-runs, squash on landing, the
// weapon in the right hand, and a throw, recoil or sneeze for every shot (systems/fireEvents).

/** Rendered capsule centre of a player this frame, or null if unknown. */
export function renderedPosition(id: string, out: THREE.Vector3): THREE.Vector3 | null {
  const p = net.players.get(id);
  const predict = net.predict;
  if (!p || !predict) return null;
  return out.set(predict.value(p, 'x'), predict.value(p, 'y'), predict.value(p, 'z'));
}

/** One avatar's look and held item: the same parts in game and in the pose lab. */
export function AvatarBody({
  entry,
  parts,
  name,
}: {
  entry: Pick<RosterEntry, 'character' | 'hat' | 'face' | 'outfit' | 'color' | 'weapon'>;
  parts: { root: React.RefObject<THREE.Group | null>; body: React.RefObject<THREE.Group | null>; holder: React.RefObject<THREE.Group | null>; inner: React.RefObject<THREE.Group | null>; squash: React.RefObject<THREE.Group | null>; flash: React.RefObject<THREE.Mesh | null>; rig: PoseParts['rig'] };
  name?: string;
}) {
  return (
    <group ref={parts.root} visible={false} name={name}>
      <Ink>
      <group ref={parts.body}>
        <CharacterModel character={entry.character} hat={entry.hat} face={entry.face} outfit={entry.outfit} accent={entry.color} rig={parts.rig} />
      </group>
      {/* The weapon sits in the right hand (pose.ts moves it there every frame), outside the
          posed body so it points where the player aims whatever the body does. */}
      <group ref={parts.holder} visible={false}>
        <group ref={parts.inner}>
          <HeldModel weapon={entry.weapon} squash={parts.squash} />
        </group>
      </group>
      </Ink>
      <mesh ref={parts.flash} visible={false} frustumCulled={false} geometry={flashStar}>
        <meshBasicMaterial color="#ffffff" transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Refs for AvatarBody plus the posing state, kept for the component's life. */
export function useAvatarParts() {
  const rig = useRig();
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const holder = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const squash = useRef<THREE.Group>(null);
  const flash = useRef<THREE.Mesh>(null);
  const state = useMemo(() => createPoseState(), []);
  const poseInput = useMemo(() => createPoseInput(), []);
  const glow = useMemo<GlowSet>(() => ({ list: [], bases: new Map() }), []);
  const posed = useMemo<PoseParts>(() => ({ rig, root: null!, body: null!, holder: null, inner: null, squash: null, flash: null }), [rig]);
  /** Fills the PoseParts from the refs; false until the model is mounted. */
  const resolve = (): PoseParts | null => {
    if (!root.current || !body.current) return null;
    posed.root = root.current;
    posed.body = body.current;
    posed.holder = holder.current;
    posed.inner = inner.current;
    posed.squash = squash.current;
    posed.flash = flash.current;
    return posed;
  };
  return { refs: { rig, root, body, holder, inner, squash, flash }, state, poseInput, glow, resolve };
}

const lookKey = (e: Pick<RosterEntry, 'character' | 'hat' | 'face' | 'outfit' | 'color' | 'weapon'>) =>
  `${e.character}|${e.hat}|${e.face}|${e.outfit}|${e.color}|${e.weapon}`;

function Avatar({ entry }: { entry: RosterEntry }) {
  const a = useAvatarParts();
  const key = lookKey(entry);

  // Collect the model's materials for the hit flash whenever the look changes.
  useEffect(() => {
    if (a.refs.body.current) collectGlow(a.refs.body.current, a.glow);
    a.state.glow = 0;
  }, [key, a]);

  useFrame((_, delta) => {
    const parts = a.resolve();
    const p = net.players.get(entry.id);
    const predict = net.predict;
    if (!parts) return;
    const g = parts.root;
    if (!p || !p.alive || !predict || !renderedPosition(entry.id, g.position)) {
      g.visible = false;
      return;
    }
    g.visible = true;
    const game = useGame.getState();
    const mine = entry.id === game.myId;
    const yaw = mine ? input.yaw : predict.value(p, 'yaw');
    g.rotation.y = yaw;
    const vx = predict.value(p, 'vx');
    const vz = predict.value(p, 'vz');
    const inp = a.poseInput;
    const t = now();
    inp.t = t;
    inp.dt = Math.min(delta, 0.1);
    inp.speed = Math.hypot(vx, vz);
    inp.forward = -(vx * Math.sin(yaw) + vz * Math.cos(yaw));
    inp.mode = p.mode;
    inp.grounded = p.grounded;
    inp.wallSide = p.mode === MoveMode.WALLRUN ? p.wallNx * Math.cos(yaw) - p.wallNz * Math.sin(yaw) : 0;
    inp.pitch = mine ? input.pitch : remotePitch(entry.id);
    inp.weapon = entry.weapon;
    inp.reloading = p.reloading;
    const f = lastFired(entry.id);
    inp.fireCount = f?.count ?? 0;
    inp.fireAt = f?.at ?? -10;
    inp.aiming = mine && input.aiming && game.phase === 'fight';
    inp.hits = p.hits;
    inp.zapped = isZapped(entry.id);
    inp.hat = entry.hat;
    poseAvatar(parts, a.state, inp, key);
    applyGlow(a.state, a.glow, t, inp.zapped);
    const tip = a.state.tipWorld;
    publishTip(entry.id, tip.x, tip.y, tip.z, g.position.x, g.position.y, g.position.z);
  });

  return <AvatarBody entry={entry} parts={a.refs} name={`player-${entry.name}`} />;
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
