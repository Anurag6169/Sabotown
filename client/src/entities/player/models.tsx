import type { ReactNode, RefObject } from 'react';
import type * as THREE from 'three';
import type { CharacterId, HatId } from '@sabotown/shared';
import { Ink, Toon, toonGradient } from '../../scene/toon';

// The characters' looks (docs/features/characters/design.md): cel-shaded toybox figures built
// from primitives, no model files. Every character is the same 1.8 m capsule to the game; these
// meshes are drawn around it. Origin = capsule centre, feet at y = -0.9, facing -Z.
//
// Each model places the rig's joints (legs, arms, head) where its body needs them;
// Avatars.tsx animates those joints. The right arm holds the gun forward; the gun itself is
// drawn by Avatars at the muzzle so shots line up with every character.

export interface Rig {
  legL: RefObject<THREE.Group | null>;
  legR: RefObject<THREE.Group | null>;
  armL: RefObject<THREE.Group | null>;
  armR: RefObject<THREE.Group | null>;
  head: RefObject<THREE.Group | null>;
  /** Spins: propellers, antennae wobble. Animated by Avatars. */
  spin: RefObject<THREE.Group | null>;
}

interface ModelProps {
  rig: Rig;
  /** The player's colour, for the accent piece every character wears. */
  accent: string;
  hat: HatId;
}

/** Cel-shaded flat colour (scene/toon.tsx). */
function M({ c, e }: { c: string; e?: string }) {
  return <Toon color={c} emissive={e} />;
}

/** Pieces smaller than this get no outline: on pupils and spikes it just reads as a blot. */
const INK_MIN_SIZE = 0.06;

type V3 = [number, number, number];

function Ball({ r, c, p, s, e }: { r: number; c: string; p?: V3; s?: V3; e?: string }) {
  return (
    <mesh position={p} scale={s} castShadow>
      <sphereGeometry args={[r, 16, 12]} />
      <M c={c} e={e} />
      {r >= INK_MIN_SIZE && <Ink />}
    </mesh>
  );
}

function Box({ w, h, d, c, p, r, e }: { w: number; h: number; d: number; c: string; p?: V3; r?: V3; e?: string }) {
  return (
    <mesh position={p} rotation={r} castShadow>
      <boxGeometry args={[w, h, d]} />
      <M c={c} e={e} />
      {Math.max(w, h, d) >= INK_MIN_SIZE * 2 && Math.min(w, h, d) > 0.03 && <Ink />}
    </mesh>
  );
}

function Cyl({ rt, rb, h, c, p, r, seg = 14 }: { rt: number; rb: number; h: number; c: string; p?: V3; r?: V3; seg?: number }) {
  return (
    <mesh position={p} rotation={r} castShadow>
      <cylinderGeometry args={[rt, rb, h, seg]} />
      <M c={c} />
      {Math.max(rt, rb) >= 0.05 && <Ink />}
    </mesh>
  );
}

function Cone({ r, h, c, p, rot, seg = 12 }: { r: number; h: number; c: string; p?: V3; rot?: V3; seg?: number }) {
  return (
    <mesh position={p} rotation={rot} castShadow>
      <coneGeometry args={[r, h, seg]} />
      <M c={c} />
      {r >= INK_MIN_SIZE && <Ink />}
    </mesh>
  );
}

/** Googly-ish eyes: white ball, dark pupil pushed forward. */
function Eye({ p, r = 0.07 }: { p: V3; r?: number }) {
  return (
    <group position={p}>
      <Ball r={r} c="#ffffff" />
      <Ball r={r * 0.5} c="#15161c" p={[0, 0, -r * 0.65]} />
    </group>
  );
}

/** A leg hanging from its hip joint: a stick and a foot. */
function Leg({ x, legRef, c, foot, len = 0.42 }: { x: number; legRef: Rig['legL']; c: string; foot: string; len?: number }) {
  return (
    <group ref={legRef} position={[x, -0.9 + len + 0.08, 0]}>
      <Cyl rt={0.07} rb={0.07} h={len} c={c} p={[0, -len / 2, 0]} />
      <Box w={0.16} h={0.1} d={0.26} c={foot} p={[0, -len - 0.03, -0.05]} />
    </group>
  );
}

/** An arm hanging from its shoulder; Avatars swings it (left) or points it forward (right). */
function Arm({ x, y, armRef, c, hand, len = 0.42 }: { x: number; y: number; armRef: Rig['armL']; c: string; hand: string; len?: number }) {
  return (
    <group ref={armRef} position={[x, y, 0]}>
      <Cyl rt={0.06} rb={0.06} h={len} c={c} p={[0, -len / 2, 0]} />
      <Ball r={0.085} c={hand} p={[0, -len, 0]} />
    </group>
  );
}

/** The accent every character wears in the player's colour: a scarf at the neck. */
function Scarf({ y, r, accent }: { y: number; r: number; accent: string }) {
  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[r, 0.06, 8, 20]} />
        <M c={accent} />
        <Ink />
      </mesh>
      <Box w={0.12} h={0.28} d={0.05} c={accent} p={[0.12, -0.14, r - 0.02]} r={[0.25, 0, 0.2]} />
    </group>
  );
}

// ------------------------------------------------------------------ characters

function Clucky({ rig, accent, hat }: ModelProps) {
  return (
    <>
      <Leg x={-0.14} legRef={rig.legL} c="#f2a03d" foot="#f2a03d" />
      <Leg x={0.14} legRef={rig.legR} c="#f2a03d" foot="#f2a03d" />
      {/* Plump suit body and a tail of white feathers. */}
      <Ball r={0.42} c="#f7f3e8" p={[0, -0.12, 0]} s={[1, 1.1, 1]} />
      <Cone r={0.08} h={0.3} c="#f7f3e8" p={[0, 0.0, 0.42]} rot={[1.1, 0, 0]} />
      <Cone r={0.08} h={0.28} c="#f7f3e8" p={[0.12, -0.04, 0.4]} rot={[1.2, 0, -0.3]} />
      <Cone r={0.08} h={0.28} c="#f7f3e8" p={[-0.12, -0.04, 0.4]} rot={[1.2, 0, 0.3]} />
      <Scarf y={0.3} r={0.2} accent={accent} />
      {/* Wings are the arms. */}
      <group ref={rig.armL} position={[-0.42, 0.12, 0]}>
        <Ball r={0.2} c="#efe9da" p={[0, -0.16, 0]} s={[0.35, 1, 0.8]} />
      </group>
      <group ref={rig.armR} position={[0.42, 0.12, 0]}>
        <Ball r={0.2} c="#efe9da" p={[0, -0.16, 0]} s={[0.35, 1, 0.8]} />
      </group>
      <group ref={rig.head} position={[0, 0.55, 0]}>
        <Ball r={0.25} c="#f7f3e8" />
        <Cone r={0.08} h={0.2} c="#ffa62b" p={[0, -0.02, -0.3]} rot={[-Math.PI / 2, 0, 0]} />
        <Ball r={0.05} c="#e8433a" p={[0, -0.12, -0.24]} s={[1, 1.4, 1]} />
        <Ball r={0.06} c="#e8433a" p={[0, 0.26, -0.06]} />
        <Ball r={0.07} c="#e8433a" p={[0, 0.28, 0.04]} />
        <Ball r={0.06} c="#e8433a" p={[0, 0.25, 0.13]} />
        <Eye p={[-0.1, 0.07, -0.2]} r={0.06} />
        <Eye p={[0.1, 0.07, -0.2]} r={0.06} />
        <Hat hat={hat} y={0.28} accent={accent} rig={rig} />
      </group>
    </>
  );
}

function Bolt({ rig, accent, hat }: ModelProps) {
  return (
    <>
      <group ref={rig.legL} position={[-0.15, -0.42, 0]}>
        <Box w={0.16} h={0.4} d={0.18} c="#5a6573" p={[0, -0.2, 0]} />
        <Box w={0.2} h={0.1} d={0.3} c="#2c3440" p={[0, -0.43, -0.04]} />
      </group>
      <group ref={rig.legR} position={[0.15, -0.42, 0]}>
        <Box w={0.16} h={0.4} d={0.18} c="#5a6573" p={[0, -0.2, 0]} />
        <Box w={0.2} h={0.1} d={0.3} c="#2c3440" p={[0, -0.43, -0.04]} />
      </group>
      <Box w={0.64} h={0.62} d={0.42} c="#9fb4c7" p={[0, -0.08, 0]} />
      {/* Chest panel in the player's colour, plus a couple of blinky lights. */}
      <Box w={0.34} h={0.24} d={0.04} c={accent} p={[0, -0.02, -0.22]} />
      <Ball r={0.03} c="#ff4d4d" e="#ff2020" p={[-0.2, 0.15, -0.22]} />
      <Ball r={0.03} c="#4dff88" e="#20ff60" p={[-0.12, 0.15, -0.22]} />
      <Cyl rt={0.08} rb={0.1} h={0.1} c="#5a6573" p={[0, 0.27, 0]} />
      <group ref={rig.armL} position={[-0.38, 0.14, 0]}>
        <Cyl rt={0.06} rb={0.06} h={0.42} c="#5a6573" p={[0, -0.21, 0]} />
        <Box w={0.14} h={0.12} d={0.08} c="#2c3440" p={[0, -0.44, 0]} />
      </group>
      <group ref={rig.armR} position={[0.38, 0.14, 0]}>
        <Cyl rt={0.06} rb={0.06} h={0.42} c="#5a6573" p={[0, -0.21, 0]} />
        <Box w={0.14} h={0.12} d={0.08} c="#2c3440" p={[0, -0.44, 0]} />
      </group>
      <group ref={rig.head} position={[0, 0.52, 0]}>
        <Box w={0.46} h={0.38} d={0.4} c="#b9cad9" />
        <Box w={0.36} h={0.1} d={0.04} c="#0d2b3a" e="#28e0ff" p={[0, 0.03, -0.21]} />
        <Box w={0.08} h={0.12} d={0.12} c="#5a6573" p={[-0.26, 0, 0]} />
        <Box w={0.08} h={0.12} d={0.12} c="#5a6573" p={[0.26, 0, 0]} />
        <group ref={rig.spin} position={[0.1, 0.19, 0]}>
          <Cyl rt={0.012} rb={0.012} h={0.26} c="#2c3440" p={[0, 0.13, 0]} />
          <Ball r={0.045} c="#ff4d4d" e="#ff3030" p={[0, 0.28, 0]} />
        </group>
        <Hat hat={hat} y={0.19} accent={accent} rig={rig} />
      </group>
    </>
  );
}

/** Nana's body: balls along a forward-bowing arc, from the bottom tip up to the head. */
const BANANA: { r: number; p: V3 }[] = [];
for (let i = 0; i <= 18; i++) {
  const t = i / 18;
  const y = -0.66 + t * 1.12;
  const z = 0.16 - Math.sin(t * Math.PI) * 0.2 - t * 0.12;
  const r = 0.1 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.17 + t * 0.04;
  BANANA.push({ r, p: [0, y, z] });
}

function Nana({ rig, accent, hat }: ModelProps) {
  return (
    <>
      <Leg x={-0.12} legRef={rig.legL} c="#3b2a1d" foot={accent} len={0.36} />
      <Leg x={0.12} legRef={rig.legR} c="#3b2a1d" foot={accent} len={0.36} />
      {/* One long curved banana: overlapping balls along an arc, fat in the middle. */}
      {BANANA.map((b, i) => (
        <Ball key={i} r={b.r} c="#ffd93b" p={b.p} />
      ))}
      <Cone r={0.07} h={0.16} c="#6b4a2b" p={[0, -0.72, 0.16]} rot={[Math.PI - 0.5, 0, 0]} />
      <Arm x={-0.3} y={0.05} armRef={rig.armL} c="#3b2a1d" hand="#ffffff" len={0.36} />
      <Arm x={0.3} y={0.05} armRef={rig.armR} c="#3b2a1d" hand="#ffffff" len={0.36} />
      <group ref={rig.head} position={[0, 0.42, 0.02]}>
        <Ball r={0.17} c="#ffd93b" p={[0, 0.06, 0.02]} />
        <Cyl rt={0.05} rb={0.09} h={0.2} c="#ffd93b" p={[0, 0.24, 0.06]} r={[0.4, 0, 0]} />
        <Cyl rt={0.05} rb={0.05} h={0.07} c="#6b4a2b" p={[0, 0.36, 0.11]} r={[0.4, 0, 0]} />
        <Eye p={[-0.1, 0.0, -0.2]} r={0.065} />
        <Eye p={[0.1, 0.0, -0.2]} r={0.065} />
        <Box w={0.14} h={0.03} d={0.02} c="#3b2a1d" p={[0, -0.12, -0.25]} />
        <Hat hat={hat} y={0.28} accent={accent} rig={rig} />
      </group>
    </>
  );
}

function SirDent({ rig, accent, hat }: ModelProps) {
  return (
    <>
      <Leg x={-0.14} legRef={rig.legL} c="#8f99a6" foot="#5d6672" />
      <Leg x={0.14} legRef={rig.legR} c="#8f99a6" foot="#5d6672" />
      <Cyl rt={0.3} rb={0.34} h={0.62} c="#b8c0cc" p={[0, -0.1, 0]} seg={10} />
      {/* Tabard in the player's colour, with a wonky cross. */}
      <Box w={0.42} h={0.6} d={0.04} c={accent} p={[0, -0.12, -0.31]} />
      <Box w={0.06} h={0.3} d={0.02} c="#fff3d6" p={[0, -0.08, -0.34]} r={[0, 0, 0.08]} />
      <Box w={0.22} h={0.06} d={0.02} c="#fff3d6" p={[0, -0.02, -0.34]} r={[0, 0, 0.08]} />
      <Ball r={0.13} c="#a3acb8" p={[-0.34, 0.2, 0]} />
      <Ball r={0.13} c="#a3acb8" p={[0.34, 0.2, 0]} />
      <Arm x={-0.38} y={0.16} armRef={rig.armL} c="#8f99a6" hand="#5d6672" />
      <Arm x={0.38} y={0.16} armRef={rig.armR} c="#8f99a6" hand="#5d6672" />
      <group ref={rig.head} position={[0, 0.5, 0]}>
        {/* The bucket helmet, slightly dented and slightly crooked. */}
        <group rotation={[0, 0, 0.08]}>
          <Cyl rt={0.22} rb={0.27} h={0.42} c="#c7ced8" seg={12} />
          <Box w={0.3} h={0.04} d={0.05} c="#1b1f2a" p={[0, 0.03, -0.25]} />
          <Box w={0.04} h={0.16} d={0.05} c="#1b1f2a" p={[0, -0.05, -0.25]} />
          <Ball r={0.06} c="#9aa3af" p={[0.18, 0.1, -0.14]} s={[1, 1, 0.4]} />
          <Cyl rt={0.23} rb={0.23} h={0.03} c="#9aa3af" p={[0, 0.2, 0]} seg={12} />
          {/* Plume, also the player's colour. */}
          {hat === 'none' && (
            <group position={[0, 0.22, 0.05]}>
              <Ball r={0.09} c={accent} p={[0, 0.06, 0]} />
              <Ball r={0.08} c={accent} p={[0, 0.12, 0.1]} />
              <Ball r={0.07} c={accent} p={[0, 0.12, 0.2]} />
            </group>
          )}
          <Hat hat={hat} y={0.21} accent={accent} rig={rig} />
        </group>
      </group>
    </>
  );
}

function Zib({ rig, accent, hat }: ModelProps) {
  return (
    <>
      <Leg x={-0.13} legRef={rig.legL} c="#6ccf72" foot="#3e8a44" len={0.38} />
      <Leg x={0.13} legRef={rig.legR} c="#6ccf72" foot="#3e8a44" len={0.38} />
      <Ball r={0.3} c="#7ee081" p={[0, -0.25, 0]} s={[1, 1.15, 0.95]} />
      {/* Tourist shirt in the player's colour, with spots. */}
      <Cyl rt={0.26} rb={0.33} h={0.36} c={accent} p={[0, -0.12, 0]} />
      <Ball r={0.04} c="#fff3d6" p={[-0.14, -0.05, -0.27]} />
      <Ball r={0.04} c="#fff3d6" p={[0.1, -0.18, -0.29]} />
      <Ball r={0.04} c="#fff3d6" p={[0.16, 0.02, -0.24]} />
      <Arm x={-0.32} y={0.0} armRef={rig.armL} c="#6ccf72" hand="#7ee081" len={0.4} />
      <Arm x={0.32} y={0.0} armRef={rig.armR} c="#6ccf72" hand="#7ee081" len={0.4} />
      <Cyl rt={0.07} rb={0.09} h={0.16} c="#6ccf72" p={[0, 0.12, 0]} />
      <group ref={rig.head} position={[0, 0.48, 0]}>
        <Ball r={0.32} c="#7ee081" s={[1.1, 0.9, 1]} />
        {/* One big eye. */}
        <Ball r={0.15} c="#ffffff" p={[0, 0.03, -0.22]} />
        <Ball r={0.07} c="#15161c" p={[0, 0.03, -0.35]} />
        <Ball r={0.025} c="#ffffff" p={[0.03, 0.06, -0.41]} />
        <Box w={0.12} h={0.025} d={0.02} c="#2f5c33" p={[0, -0.16, -0.26]} r={[0, 0, 0.15]} />
        <group ref={rig.spin}>
          <group position={[-0.14, 0.24, 0]} rotation={[0, 0, 0.35]}>
            <Cyl rt={0.015} rb={0.015} h={0.26} c="#6ccf72" p={[0, 0.13, 0]} />
            <Ball r={0.05} c="#ff7ae0" e="#ff40c0" p={[0, 0.28, 0]} />
          </group>
          <group position={[0.14, 0.24, 0]} rotation={[0, 0, -0.35]}>
            <Cyl rt={0.015} rb={0.015} h={0.26} c="#6ccf72" p={[0, 0.13, 0]} />
            <Ball r={0.05} c="#ff7ae0" e="#ff40c0" p={[0, 0.28, 0]} />
          </group>
        </group>
        <Hat hat={hat} y={0.27} accent={accent} rig={rig} />
      </group>
    </>
  );
}

/** Cactus spikes: little cones poking out, at a few fixed spots. */
const SPIKES: { p: V3; r: V3 }[] = [];
for (let i = 0; i < 14; i++) {
  const a = (i / 14) * Math.PI * 2 + (i % 2) * 0.3;
  const y = -0.45 + (i % 5) * 0.2;
  SPIKES.push({ p: [Math.sin(a) * 0.31, y, Math.cos(a) * 0.31], r: [Math.cos(a) * 1.57, 0, -Math.sin(a) * 1.57] });
}

function Spike({ rig, accent, hat }: ModelProps) {
  return (
    <>
      <Leg x={-0.13} legRef={rig.legL} c="#2f7d3a" foot="#7a4a2a" len={0.3} />
      <Leg x={0.13} legRef={rig.legR} c="#2f7d3a" foot="#7a4a2a" len={0.3} />
      <mesh position={[0, -0.05, 0]} castShadow>
        <capsuleGeometry args={[0.3, 0.6, 6, 12]} />
        <M c="#3fa34d" />
        <Ink />
      </mesh>
      {SPIKES.map((s, i) => (
        <Cone key={i} r={0.025} h={0.1} c="#e8f5c8" p={s.p} rot={s.r} seg={5} />
      ))}
      <Scarf y={0.22} r={0.29} accent={accent} />
      {/* Cactus arms, bent up. */}
      <group ref={rig.armL} position={[-0.32, 0.0, 0]}>
        <Cyl rt={0.1} rb={0.1} h={0.2} c="#3fa34d" p={[-0.08, 0, 0]} r={[0, 0, Math.PI / 2]} />
        <mesh position={[-0.18, -0.12, 0]} castShadow>
          <capsuleGeometry args={[0.1, 0.18, 4, 10]} />
          <M c="#3fa34d" />
          <Ink />
        </mesh>
      </group>
      <group ref={rig.armR} position={[0.32, 0.0, 0]}>
        <Cyl rt={0.1} rb={0.1} h={0.2} c="#3fa34d" p={[0.08, 0, 0]} r={[0, 0, Math.PI / 2]} />
        <mesh position={[0.18, -0.12, 0]} castShadow>
          <capsuleGeometry args={[0.1, 0.18, 4, 10]} />
          <M c="#3fa34d" />
          <Ink />
        </mesh>
      </group>
      <group ref={rig.head} position={[0, 0.45, 0]}>
        <Ball r={0.27} c="#3fa34d" />
        {/* Too-cool sunglasses. */}
        <Box w={0.16} h={0.09} d={0.04} c="#111318" p={[-0.09, 0.05, -0.25]} />
        <Box w={0.16} h={0.09} d={0.04} c="#111318" p={[0.09, 0.05, -0.25]} />
        <Box w={0.38} h={0.025} d={0.03} c="#111318" p={[0, 0.08, -0.24]} />
        <Box w={0.1} h={0.025} d={0.02} c="#1d4f25" p={[0.04, -0.1, -0.25]} r={[0, 0, -0.2]} />
        {hat === 'none' && (
          <group position={[0, 0.27, 0]}>
            <Ball r={0.06} c="#ffd34d" />
            {[0, 1, 2, 3, 4].map((i) => (
              <Ball key={i} r={0.06} c="#ff7aa8" p={[Math.sin(i * 1.26) * 0.08, 0, Math.cos(i * 1.26) * 0.08]} s={[1, 0.5, 1]} />
            ))}
          </group>
        )}
        <Hat hat={hat} y={0.26} accent={accent} rig={rig} />
      </group>
    </>
  );
}

// ------------------------------------------------------------------ hats

function Hat({ hat, y, accent, rig }: { hat: HatId; y: number; accent: string; rig: Rig }): ReactNode {
  switch (hat) {
    case 'party':
      return (
        <group position={[0, y, 0]} rotation={[0, 0, 0.2]}>
          <Cone r={0.12} h={0.3} c={accent} p={[0, 0.14, 0]} />
          <Ball r={0.04} c="#ffffff" p={[0, 0.3, 0]} />
          <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.1, 0.015, 6, 16]} />
            <M c="#ffffff" />
          </mesh>
        </group>
      );
    case 'propeller':
      return (
        <group position={[0, y - 0.04, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <M c={accent} />
            <Ink />
          </mesh>
          <Box w={0.2} h={0.02} d={0.14} c={accent} p={[0, 0, -0.22]} />
          <Cyl rt={0.012} rb={0.012} h={0.12} c="#333" p={[0, 0.24, 0]} />
          <group ref={hat === 'propeller' ? rig.spin : undefined} position={[0, 0.3, 0]}>
            <Box w={0.42} h={0.015} d={0.07} c="#ff4d4d" p={[0.1, 0, 0]} />
            <Box w={0.42} h={0.015} d={0.07} c="#4da3ff" p={[-0.1, 0, 0]} />
          </group>
        </group>
      );
    case 'tophat':
      return (
        <group position={[0, y, 0]} rotation={[0.1, 0, -0.1]}>
          <Cyl rt={0.24} rb={0.24} h={0.03} c="#16161c" />
          <Cyl rt={0.15} rb={0.15} h={0.32} c="#16161c" p={[0, 0.17, 0]} />
          <Cyl rt={0.155} rb={0.155} h={0.06} c={accent} p={[0, 0.05, 0]} />
        </group>
      );
    case 'cone':
      return (
        <group position={[0, y, 0]} rotation={[0, 0, -0.12]}>
          <Box w={0.34} h={0.04} d={0.34} c="#ff7a1a" />
          <Cone r={0.15} h={0.42} c="#ff7a1a" p={[0, 0.22, 0]} />
          <Cyl rt={0.1} rb={0.12} h={0.07} c="#ffffff" p={[0, 0.2, 0]} />
        </group>
      );
    case 'crown':
      return (
        <group position={[0, y, 0]}>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.17, 0.16, 0.12, 12, 1, true]} />
            <meshToonMaterial color="#ffc93b" gradientMap={toonGradient()} side={2} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Cone key={i} r={0.04} h={0.1} c="#ffc93b" p={[Math.sin(i * 1.047) * 0.16, 0.16, Math.cos(i * 1.047) * 0.16]} seg={6} />
          ))}
          <Ball r={0.03} c="#ff3355" p={[0, 0.07, -0.17]} />
        </group>
      );
    default:
      return null;
  }
}

const MODELS: Record<CharacterId, (p: ModelProps) => ReactNode> = {
  clucky: Clucky,
  bolt: Bolt,
  nana: Nana,
  sirdent: SirDent,
  zib: Zib,
  spike: Spike,
};

export function CharacterModel({ character, ...props }: ModelProps & { character: CharacterId }) {
  const Model = MODELS[character] ?? Clucky;
  return <Model {...props} />;
}
