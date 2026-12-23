import { createContext, useContext, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import type { FaceId, HatId, OutfitId } from '@sabotown/shared';
import { Toon } from '../../scene/toon';

// Building blocks for the characters (models.tsx, critters.tsx): painterly primitives, eyes,
// limbs and the rig of joints that Avatars.tsx animates. Origin = capsule centre, feet at
// y = -0.9, facing -Z.

export type V3 = [number, number, number];

export interface Rig {
  legL: RefObject<THREE.Group | null>;
  legR: RefObject<THREE.Group | null>;
  armL: RefObject<THREE.Group | null>;
  armR: RefObject<THREE.Group | null>;
  head: RefObject<THREE.Group | null>;
  /** Spins: propellers, antennae wobble. */
  spin: RefObject<THREE.Group | null>;
  /** Wags from side to side, faster when running. */
  tail: RefObject<THREE.Group | null>;
  /** Pops off when hit and lands back (Mitts's ears). */
  pop: RefObject<THREE.Group | null>;
  /** Swells and shrinks slowly, like breathing (Dumpling's belly). */
  breathe: RefObject<THREE.Group | null>;
  /** A signature weapon drawn as part of the body (Purrcival's sword): hidden once thrown. */
  held: RefObject<THREE.Group | null>;
  /**
   * An empty group at the centre of the right hand's grip (the closed fist or paw), somewhere
   * inside `armR`, with no rotation of its own: Avatars puts the held weapon here.
   */
  handR: RefObject<THREE.Group | null>;
}

/** The rig of the character being drawn, for parts that attach joints themselves (Arm). */
export const RigContext = createContext<Rig | null>(null);

export function useRig(): Rig {
  return {
    legL: useRef<THREE.Group>(null),
    legR: useRef<THREE.Group>(null),
    armL: useRef<THREE.Group>(null),
    armR: useRef<THREE.Group>(null),
    head: useRef<THREE.Group>(null),
    spin: useRef<THREE.Group>(null),
    tail: useRef<THREE.Group>(null),
    pop: useRef<THREE.Group>(null),
    breathe: useRef<THREE.Group>(null),
    held: useRef<THREE.Group>(null),
    handR: useRef<THREE.Group>(null),
  };
}

export interface ModelProps {
  rig: Rig;
  /** The player's colour, for the accent piece every character wears. */
  accent: string;
  hat: HatId;
  face: FaceId;
  outfit: OutfitId;
}

/** Inside a furry character, every part is fur unless it says otherwise (f={false}). */
export const FurZone = createContext(false);

/** The game's painterly material (scene/toon.tsx). */
export function M({ c, e, ei, f }: { c: string; e?: string; ei?: number; f?: boolean }) {
  const zone = useContext(FurZone);
  return <Toon color={c} emissive={e} emissiveIntensity={ei} fur={f ?? zone} />;
}

interface Part {
  c: string;
  p?: V3;
  /** Rotation. */
  r?: V3;
  s?: V3;
  e?: string;
  ei?: number;
  /** Fur shading; defaults to the FurZone. */
  f?: boolean;
}

export function Ball({ r: radius, c, p, s, e, ei, f, rot }: Omit<Part, 'r'> & { r: number; rot?: V3 }) {
  // Big balls get more segments so silhouettes stay round up close.
  const w = radius > 0.14 ? 28 : radius > 0.05 ? 18 : 10;
  return (
    <mesh position={p} rotation={rot} scale={s} castShadow>
      <sphereGeometry args={[radius, w, Math.round(w * 0.7)]} />
      <M c={c} e={e} ei={ei} f={f} />
    </mesh>
  );
}

export function Box({ w, h, d, c, p, r, s, e, ei, f }: Part & { w: number; h: number; d: number }) {
  return (
    <mesh position={p} rotation={r} scale={s} castShadow>
      <boxGeometry args={[w, h, d]} />
      <M c={c} e={e} ei={ei} f={f} />
    </mesh>
  );
}

export function Cyl({ rt, rb, h, c, p, r, s, f, seg = 16 }: Part & { rt: number; rb: number; h: number; seg?: number }) {
  return (
    <mesh position={p} rotation={r} scale={s} castShadow>
      <cylinderGeometry args={[rt, rb, h, seg]} />
      <M c={c} f={f} />
    </mesh>
  );
}

export function Cone({ r, h, c, p, rot, s, f, seg = 14 }: Omit<Part, 'r'> & { r: number; h: number; rot?: V3; seg?: number }) {
  return (
    <mesh position={p} rotation={rot} scale={s} castShadow>
      <coneGeometry args={[r, h, seg]} />
      <M c={c} f={f} />
    </mesh>
  );
}

/** A ring, or part of one (arc in radians), lying in the XY plane (seen from the front). */
export function Ring({ r, t, c, p, rot, s, e, ei, f, arc = Math.PI * 2 }: Omit<Part, 'r'> & { r: number; t: number; rot?: V3; arc?: number }) {
  return (
    <mesh position={p} rotation={rot} scale={s} castShadow>
      <torusGeometry args={[r, t, 8, Math.max(8, Math.round(24 * (arc / (Math.PI * 2)))), arc]} />
      <M c={c} e={e} ei={ei} f={f} />
    </mesh>
  );
}

/** A thin curved line: a smile (∪) or a frown (∩), lying flat on the face. */
export function Curve({ r, p, up = true, c = '#2a1f1c', t = 0.012, arc = Math.PI * 0.8 }: { r: number; p: V3; up?: boolean; c?: string; t?: number; arc?: number }) {
  // A torus arc starts at +X and runs counter-clockwise: centre it on the bottom (∪) or top (∩).
  const start = up ? -Math.PI / 2 - arc / 2 : Math.PI / 2 - arc / 2;
  return <Ring r={r} t={t} c={c} p={p} rot={[0, 0, start]} arc={arc} f={false} />;
}

/** A spot of light on something glossy: unlit white, so it always reads. */
export function Glint({ r, p }: { r: number; p: V3 }) {
  return (
    <mesh position={p}>
      <sphereGeometry args={[r, 8, 6]} />
      <meshBasicMaterial color="#ffffff" />
    </mesh>
  );
}

/**
 * A cartoon eye looking along -Z: white, coloured iris, pupil and a glint. `ir` is the iris size
 * as a share of the eye (0.9 for big glossy animal eyes); `lid` (0-1) droops a lid of colour
 * `lidC` over the top, for smug and sleepy looks.
 */
export function Eye({
  p,
  r = 0.07,
  iris = '#4a3426',
  ir = 0.6,
  lid = 0,
  lidC = '#ffffff',
  slit = false,
  rim,
}: {
  p: V3;
  r?: number;
  iris?: string;
  ir?: number;
  lid?: number;
  lidC?: string;
  /** A cat's tall, narrow pupil instead of a round one. */
  slit?: boolean;
  /** A dark rim around the eye, like a cat's. */
  rim?: string;
}) {
  const ri = r * ir;
  const irisZ = -r + ri * 0.55;
  // Glints sit on the iris's surface wherever they are on it.
  const onIris = (x: number, y: number) => irisZ - Math.sqrt(Math.max(0, ri * ri - x * x - y * y));
  const g1: V3 = [ri * 0.38, ri * 0.4, 0];
  const g2: V3 = [-ri * 0.3, -ri * 0.32, 0];
  g1[2] = onIris(g1[0], g1[1]) - r * 0.04;
  g2[2] = onIris(g2[0], g2[1]) - r * 0.02;
  return (
    <group position={p}>
      <Ball r={r} c="#ffffff" f={false} />
      <Ball r={ri} c={iris} p={[0, 0, irisZ]} f={false} />
      <Ball r={ri * 0.55} c="#0c0b0d" p={[0, 0, -r - ri * 0.18]} s={slit ? [0.42, 1.35, 0.6] : [1, 1, 0.6]} f={false} />
      {rim && <Ring r={r * 0.93} t={r * 0.11} c={rim} p={[0, 0, -r * 0.36]} f={false} />}
      <Glint r={r * 0.17} p={g1} />
      <Glint r={r * 0.08} p={g2} />
      {lid > 0 && (
        <mesh rotation={[-lid * 1.2, 0, 0]}>
          <sphereGeometry args={[r * 1.08, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <M c={lidC} />
        </mesh>
      )}
    </group>
  );
}

/** A closed, sleeping eye: a curved line. */
export function SleepyEye({ p, r = 0.05 }: { p: V3; r?: number }) {
  return <Curve r={r} p={p} t={r * 0.22} arc={Math.PI * 0.9} />;
}

/** A leg hanging from its hip joint: a stick and a foot (or a round paw). */
export function Leg({ x, legRef, c, foot, len = 0.42, w = 0.07, paw = false }: { x: number; legRef: Rig['legL']; c: string; foot: string; len?: number; w?: number; paw?: boolean }) {
  return (
    <group ref={legRef} position={[x, -0.9 + len + 0.08, 0]}>
      <Cyl rt={w} rb={w * 0.95} h={len} c={c} p={[0, -len / 2, 0]} />
      {paw ? (
        <>
          <Ball r={w * 1.35} c={foot} p={[0, -len - 0.01, -0.04]} s={[1, 0.65, 1.25]} />
          {[-1, 0, 1].map((t) => (
            <Ball key={t} r={w * 0.42} c={foot} p={[t * w * 0.7, -len - 0.03, -0.04 - w * 1.4]} f={false} />
          ))}
        </>
      ) : (
        <Box w={0.16} h={0.1} d={0.26} c={foot} p={[0, -len - 0.03, -0.05]} />
      )}
    </group>
  );
}

/** An arm hanging from its shoulder; Avatars swings it (left) or points it forward (right). */
export function Arm({ x, y, armRef, c, hand, len = 0.42, w = 0.06 }: { x: number; y: number; armRef: Rig['armL']; c: string; hand: string; len?: number; w?: number }) {
  // The right arm's hand is where held weapons go (Rig.handR).
  const rig = useContext(RigContext);
  return (
    <group ref={armRef} position={[x, y, 0]}>
      <Cyl rt={w} rb={w} h={len} c={c} p={[0, -len / 2, 0]} />
      {rig && armRef === rig.armR ? (
        // The hand ball lives in the hand group so a stretched arm keeps a round hand.
        <group ref={rig.handR} position={[0, -len, 0]}>
          <Ball r={w * 1.4} c={hand} />
        </group>
      ) : (
        <Ball r={w * 1.4} c={hand} p={[0, -len, 0]} />
      )}
    </group>
  );
}

const UP = new THREE.Vector3(0, 1, 0);

/**
 * A posed limb that doesn't animate: a rounded tube from one point to the next through each
 * point given (shoulder, elbow, hand). For arms holding something in place, like a sword or a phone.
 */
export function Limb({ pts, w, c, f }: { pts: V3[]; w: number; c: string; f?: boolean }) {
  return (
    <>
      {pts.slice(1).map((b, i) => {
        const a = pts[i]!;
        const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const len = d.length();
        const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
        return (
          <group key={i}>
            <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} quaternion={q} castShadow>
              <cylinderGeometry args={[w, w, len, 12]} />
              <M c={c} f={f} />
            </mesh>
            <Ball r={w} c={c} p={b} f={f} />
          </group>
        );
      })}
    </>
  );
}

/** The accent every character wears in the player's colour: a scarf at the neck. */
export function Scarf({ y, r, accent }: { y: number; r: number; accent: string }) {
  return (
    <group position={[0, y, 0]}>
      <Ring r={r} t={0.06} c={accent} rot={[Math.PI / 2, 0, 0]} f={false} />
      <Box w={0.12} h={0.28} d={0.05} c={accent} p={[0.12, -0.14, -r + 0.02]} r={[-0.25, 0, 0.2]} f={false} />
      {/* Fringe at the end of the scarf. */}
      {[-1, 0, 1].map((t) => (
        <Box key={t} w={0.025} h={0.05} d={0.03} c={accent} p={[0.12 + t * 0.035 + 0.04, -0.3, -r - 0.02]} r={[-0.25, 0, 0.2]} f={false} />
      ))}
    </group>
  );
}

/** Whiskers: three thin lines fanning out from each cheek. */
export function Whiskers({ y, z, x }: { y: number; z: number; x: number }) {
  return (
    <>
      {[-1, 1].map((side) =>
        [-0.18, 0, 0.18].map((a) => (
          <mesh key={`${side}${a}`} position={[side * (x + 0.1), y + a * 0.15, z]} rotation={[0, 0, Math.PI / 2 + a * side]}>
            <cylinderGeometry args={[0.004, 0.004, 0.22, 4]} />
            <meshBasicMaterial color="#f4f1ea" />
          </mesh>
        )),
      )}
    </>
  );
}
