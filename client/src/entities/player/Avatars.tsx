import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MUZZLE_OFFSET, MoveMode } from '@sabotown/shared';
import { HIT_FLASH_S } from '../../config';
import { net } from '../../net/connection';
import { input } from '../../systems/input';
import { now } from '../../systems/time';
import { isZapped } from '../../systems/zap';
import { useGame, type RosterEntry } from '../../stores/game';
import { CharacterModel, useRig } from './models';
import { animateExtras } from './extras';
import { Toon, toonGradient } from '../../scene/toon';

// Every player's body, drawn from the server state: the local one from its reconciler
// (predicted), the others from Predict's interpolation. Pure visuals; no physics here.
// The pose is procedural (docs/features/characters/design.md): run cycle from speed, tuck in
// the air, lean back on slides, tilt off the wall on wall-runs, squash on landing.

const gun = new THREE.BoxGeometry(0.12, 0.14, 0.6);
const gunBarrel = new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8).rotateX(Math.PI / 2);
const gunMaterial = new THREE.MeshToonMaterial({ color: '#3b4252', gradientMap: toonGradient() });
const barrelMaterial = new THREE.MeshToonMaterial({ color: '#ffb347', gradientMap: toonGradient() });
const FLASH = new THREE.Color('#ffffff');
/** Zapped players flicker between this and white (systems/zap.ts). */
const ZAP = new THREE.Color('#b45cff');
/** Flickers per second while zapped. */
const ZAP_FLICKER_HZ = 25;
/** How far a zapped body jitters, m and rad. */
const ZAP_JITTER = 0.05;
const ZAP_TWITCH = 0.18;
type FlashMaterial = THREE.MeshToonMaterial | THREE.MeshStandardMaterial;

/** Rendered capsule centre of a player this frame, or null if unknown. */
export function renderedPosition(id: string, out: THREE.Vector3): THREE.Vector3 | null {
  const p = net.players.get(id);
  const predict = net.predict;
  if (!p || !predict) return null;
  return out.set(predict.value(p, 'x'), predict.value(p, 'y'), predict.value(p, 'z'));
}

const approach = (current: number, target: number, rate: number, dt: number) =>
  target + (current - target) * Math.exp(-rate * dt);

interface Anim {
  stride: number;
  lean: number;
  roll: number;
  drop: number;
  tuck: number;
  squash: number;
  wasGrounded: boolean;
  hits: number;
  flashUntil: number;
  /** When the last hit landed (now()), for reactions like Mitts's ears popping off. */
  hitAt: number;
  /** What the body's emissive shows now: 0 its own, 1 white (hit flash), 2 zap violet. */
  glow: number;
}

/**
 * The Clucker: a rubber chicken held by a pistol grip, beak forward. Eggs come out of the beak
 * (the muzzle point is the same for every gun).
 */
export function ChickenGunModel() {
  return (
    <group>
      <mesh scale={[0.75, 0.8, 1.25]} castShadow>
        <sphereGeometry args={[0.14, 14, 10]} />
        <Toon color="#ffe066" />
      </mesh>
      <mesh position={[0, 0.1, -0.2]} castShadow>
        <sphereGeometry args={[0.085, 12, 10]} />
        <Toon color="#ffe066" />
      </mesh>
      {/* Floppy comb, wide-open beak, startled eyes. */}
      <mesh position={[0, 0.19, -0.2]} scale={[0.5, 1, 1.4]}>
        <sphereGeometry args={[0.05, 8, 6]} />
        <Toon color="#e8433a" />
      </mesh>
      <mesh position={[0, 0.1, -0.31]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.045, 0.09, 8]} />
        <Toon color="#ff8c1a" />
      </mesh>
      <mesh position={[-0.05, 0.13, -0.26]}>
        <sphereGeometry args={[0.018, 6, 6]} />
        <meshBasicMaterial color="#15161c" />
      </mesh>
      <mesh position={[0.05, 0.13, -0.26]}>
        <sphereGeometry args={[0.018, 6, 6]} />
        <meshBasicMaterial color="#15161c" />
      </mesh>
      {/* Grip and limp little feet. */}
      <mesh position={[0, -0.14, 0.06]} rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[0.07, 0.18, 0.08]} />
        <Toon color="#6b4a2b" />
      </mesh>
      <mesh position={[-0.04, -0.12, 0.17]} rotation={[0.9, 0, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.12, 5]} />
        <Toon color="#ff8c1a" />
      </mesh>
      <mesh position={[0.04, -0.12, 0.17]} rotation={[0.7, 0, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.12, 5]} />
        <Toon color="#ff8c1a" />
      </mesh>
    </group>
  );
}

/**
 * The Zap-O-Matic: a retro ray gun with a bulbous chrome body, red rings and fins, a little glass
 * dome and a glowing emitter tip, where the beam starts (entities/Beams.tsx GUN_TIP).
 */
export function RayGunModel() {
  return (
    <group>
      <mesh position={[0, 0.02, 0.03]} scale={[0.75, 0.75, 1.3]} castShadow>
        <sphereGeometry args={[0.12, 16, 12]} />
        <Toon color="#d8dee6" />
      </mesh>
      <mesh position={[0, 0.02, -0.19]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[0.065, 0.26, 14]} />
        <Toon color="#d8dee6" />
      </mesh>
      {[0.075, 0.062, 0.05].map((r, i) => (
        <mesh key={r} position={[0, 0.02, -0.1 - i * 0.07]}>
          <torusGeometry args={[r, 0.014, 8, 20]} />
          <Toon color="#e8433a" />
        </mesh>
      ))}
      <mesh position={[0, 0.02, -0.33]}>
        <sphereGeometry args={[0.032, 10, 8]} />
        <Toon color="#e4c4ff" emissive="#b45cff" emissiveIntensity={2.5} />
      </mesh>
      <mesh position={[0, 0.11, 0]}>
        <sphereGeometry args={[0.045, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Toon color="#9be7ff" />
      </mesh>
      {/* Fins: one on top, two swept out at the back. */}
      <mesh position={[0, 0.12, 0.13]} rotation={[0.5, 0, 0]} castShadow>
        <boxGeometry args={[0.015, 0.1, 0.12]} />
        <Toon color="#e8433a" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.1, -0.01, 0.14]} rotation={[0, 0, side * 0.5]}>
          <boxGeometry args={[0.1, 0.015, 0.11]} />
          <Toon color="#e8433a" />
        </mesh>
      ))}
      <mesh position={[0, -0.13, 0.08]} rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[0.06, 0.17, 0.07]} />
        <Toon color="#3b4252" />
      </mesh>
    </group>
  );
}

/** The gun in a player's hand for their loadout; the Blaster for anything unknown. */
function GunModel({ weapon }: { weapon: string }) {
  if (weapon === 'chickenGun') return <ChickenGunModel />;
  if (weapon === 'rayGun') return <RayGunModel />;
  return (
    <>
      <mesh geometry={gun} material={gunMaterial} castShadow />
      <mesh geometry={gunBarrel} material={barrelMaterial} position={[0, 0.02, -0.38]} />
    </>
  );
}

function Avatar({ entry }: { entry: RosterEntry }) {
  const group = useRef<THREE.Group>(null);
  const pose = useRef<THREE.Group>(null);
  const gunRef = useRef<THREE.Group>(null);
  const rig = useRig();
  const anim = useRef<Anim>({
    stride: 0,
    lean: 0,
    roll: 0,
    drop: 0,
    tuck: 0,
    squash: 1,
    wasGrounded: true,
    hits: -1,
    flashUntil: 0,
    hitAt: -10,
    glow: 0,
  });
  const materials = useRef<FlashMaterial[]>([]);
  const bases = useMemo(() => new Map<FlashMaterial, THREE.Color>(), []);

  // Collect the model's materials for the hit flash whenever the look changes.
  useEffect(() => {
    const list: FlashMaterial[] = [];
    bases.clear();
    pose.current?.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      // The gun's materials are shared by every avatar: leave them out.
      // Outlines (ShaderMaterial) have no emissive and are skipped too.
      if ((m instanceof THREE.MeshToonMaterial || m instanceof THREE.MeshStandardMaterial) && m !== gunMaterial && m !== barrelMaterial) {
        list.push(m);
        bases.set(m, m.emissive.clone());
      }
    });
    materials.current = list;
  }, [entry.character, entry.hat, entry.face, entry.outfit, entry.color, bases]);

  useFrame((_, delta) => {
    const g = group.current;
    const body = pose.current;
    const p = net.players.get(entry.id);
    const predict = net.predict;
    if (!g || !body) return;
    if (!p || !p.alive || !predict || !renderedPosition(entry.id, g.position)) {
      g.visible = false;
      return;
    }
    g.visible = true;
    const dt = Math.min(delta, 0.1);
    const a = anim.current;
    const mine = entry.id === useGame.getState().myId;
    const yaw = mine ? input.yaw : predict.value(p, 'yaw');
    g.rotation.y = yaw;

    const vx = predict.value(p, 'vx');
    const vz = predict.value(p, 'vz');
    const speed = Math.hypot(vx, vz);
    const mode = p.mode;
    const grounded = p.grounded;
    // Speed along facing: positive running forward, negative backpedalling.
    const forward = -(vx * Math.sin(yaw) + vz * Math.cos(yaw));

    // Landing squash.
    if (grounded && !a.wasGrounded) a.squash = 0.78;
    a.wasGrounded = grounded;
    a.squash = approach(a.squash, 1, 12, dt);

    const sliding = mode === MoveMode.SLIDE;
    const wallrun = mode === MoveMode.WALLRUN;
    const air = mode === MoveMode.AIR;
    const running = (grounded && !sliding) || wallrun;
    a.stride += dt * (running ? Math.min(speed, 12) * 1.5 * (forward < -0.5 ? -1 : 1) : 0);
    const swing = running ? Math.min(1, speed / 7) : 0;

    // Wall-run: tilt the top away from the wall (feet on it).
    let wallSide = 0;
    if (wallrun) wallSide = p.wallNx * Math.cos(yaw) - p.wallNz * Math.sin(yaw);
    a.roll = approach(a.roll, -wallSide * 0.55, 12, dt);
    a.lean = approach(a.lean, sliding ? 0.95 : running ? Math.min(0.25, speed * 0.02) * Math.sign(forward || 1) * -1 : 0, 10, dt);
    a.drop = approach(a.drop, sliding ? 0.38 : 0, 14, dt);
    a.tuck = approach(a.tuck, air ? 1 : 0, 10, dt);

    const bob = running ? Math.abs(Math.sin(a.stride)) * 0.06 * swing : 0;
    // Zapped by a ray gun: a cartoon electrocution, the whole body jittering and twitching.
    const zapped = isZapped(entry.id);
    const jitter = (amount: number) => (zapped ? (Math.random() - 0.5) * 2 * amount : 0);
    body.position.set(jitter(ZAP_JITTER), bob - a.drop + jitter(ZAP_JITTER), jitter(ZAP_JITTER));
    body.rotation.set(a.lean + jitter(ZAP_TWITCH), jitter(ZAP_TWITCH), a.roll + jitter(ZAP_TWITCH));
    body.scale.set(1 + (1 - a.squash) * 0.6, a.squash, 1 + (1 - a.squash) * 0.6);

    const s = Math.sin(a.stride);
    const legSwing = s * 0.9 * swing;
    if (rig.legL.current) rig.legL.current.rotation.x = legSwing - a.tuck * 0.9;
    if (rig.legR.current) rig.legR.current.rotation.x = -legSwing + a.tuck * 0.4;
    // Left arm swings (flails in the air); the right arm points the gun forward.
    if (rig.armL.current) {
      rig.armL.current.rotation.x = -legSwing * 0.8 - a.tuck * 2.2;
      rig.armL.current.rotation.z = -a.tuck * 0.5 - (sliding ? 0.8 : 0);
    }
    // The gun arm cancels the body's lean so it keeps pointing where the gun points.
    if (rig.armR.current) rig.armR.current.rotation.x = -Math.PI / 2 + 0.15 - a.lean;
    if (gunRef.current) {
      gunRef.current.position.y = MUZZLE_OFFSET[1] - 0.08 + bob - a.drop * 0.8;
      gunRef.current.rotation.z = a.roll * 0.5;
    }
    if (rig.head.current) rig.head.current.rotation.x = -a.lean * 0.5 + (running ? Math.sin(a.stride * 2) * 0.04 * swing : 0);
    if (rig.spin.current) {
      if (entry.hat === 'propeller') rig.spin.current.rotation.y += dt * (6 + speed * 2 + (air ? 25 : 0));
      else rig.spin.current.rotation.z = Math.sin(now() * 7 + speed) * (0.1 + Math.min(0.3, speed * 0.03));
    }

    animateExtras(rig, now(), now() - a.hitAt, speed);

    // Hit flash: everything glows white briefly. Zapped: flicker violet and white instead.
    if (a.hits !== p.hits) {
      if (a.hits >= 0) {
        a.flashUntil = now() + HIT_FLASH_S;
        a.hitAt = now();
      }
      a.hits = p.hits;
    }
    const glow = zapped ? (Math.floor(now() * ZAP_FLICKER_HZ) % 2 === 0 ? 2 : 1) : now() < a.flashUntil ? 1 : 0;
    if (glow !== a.glow) {
      a.glow = glow;
      for (const m of materials.current) m.emissive.copy(glow === 2 ? ZAP : glow === 1 ? FLASH : (bases.get(m) ?? FLASH));
    }
  });

  return (
    <group ref={group} visible={false} name={`player-${entry.name}`}>
      <group ref={pose}>
        <CharacterModel character={entry.character} hat={entry.hat} face={entry.face} outfit={entry.outfit} accent={entry.color} rig={rig} />
      </group>
      {/* The gun sits where shots start (MUZZLE_OFFSET), whatever the character, and stays
          level while the body leans: it is outside the posed group. */}
      <group ref={gunRef} position={[MUZZLE_OFFSET[0], MUZZLE_OFFSET[1] - 0.08, -0.3]}>
        <GunModel weapon={entry.weapon} />
      </group>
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
