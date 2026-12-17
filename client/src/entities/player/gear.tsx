import type { ReactNode } from 'react';
import type { FaceId, HatId, OutfitId } from '@sabotown/shared';
import { Toon } from '../../scene/toon';
import { Ball, Box, Cone, Cyl, FurZone, Glint, Ring, type Rig, type V3 } from './parts';

// What players wear on top of their character (docs/features/characters/design.md rule 2):
// a hat, something on the face and an outfit. Every character says where these go with a Fit,
// so one set of pieces dresses eleven very different bodies.

/** Where gear sits on a character. Head points are in its head group; body points in its body. */
export interface Fit {
  /** Top of the head, and how big hats are drawn there. */
  hatY: number;
  hatS?: number;
  /** Eyes: height, the z just in front of them, half their spacing, and their radius. */
  eye: [y: number, z: number, x: number, r: number];
  /** Tip of the nose (or where one would be). */
  nose: [y: number, z: number];
  /** Under the nose, where a moustache goes. */
  mouth: [y: number, z: number];
  /** Neck: height, centre z and radius of a ring that fits around it. */
  neck: [y: number, z: number, r: number];
  /** Waist: the same, around the hips. */
  waist: [y: number, z: number, r: number];
  /** Outfits the character already has built in; picking one changes nothing. */
  own?: readonly OutfitId[];
}

const DOUBLE = 2;

// ------------------------------------------------------------------ hats

export function Hat({ hat, fit, accent, rig }: { hat: HatId; fit: Fit; accent: string; rig: Rig }): ReactNode {
  const y = fit.hatY;
  const s = fit.hatS ?? 1;
  const at = (children: ReactNode, r?: V3) => (
    <group position={[0, y, 0]} rotation={r} scale={s}>
      {children}
    </group>
  );
  switch (hat) {
    case 'party':
      return at(
        <>
          <Cone r={0.12} h={0.3} c={accent} p={[0, 0.14, 0]} />
          {[0.06, 0.14, 0.22].map((h, i) => (
            <Ring key={h} r={0.11 - h * 0.35} t={0.012} c={i % 2 ? '#ffe066' : '#ffffff'} p={[0, h, 0]} rot={[Math.PI / 2, 0, 0]} />
          ))}
          <Ball r={0.045} c="#ffffff" p={[0, 0.3, 0]} />
        </>,
        [0, 0, 0.2],
      );
    case 'propeller':
      return at(
        <group position={[0, -0.04, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Toon color={accent} />
          </mesh>
          {/* Panels in alternating colours, and a peak. */}
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
              <sphereGeometry args={[0.203, 10, 10, 0, Math.PI / 4, 0, Math.PI / 2]} />
              <Toon color="#ffe066" />
            </mesh>
          ))}
          <Box w={0.2} h={0.02} d={0.14} c={accent} p={[0, 0, -0.22]} />
          <Cyl rt={0.012} rb={0.012} h={0.12} c="#333" p={[0, 0.24, 0]} />
          <group ref={rig.spin} position={[0, 0.3, 0]}>
            <Box w={0.42} h={0.015} d={0.07} c="#ff4d4d" p={[0.1, 0, 0]} />
            <Box w={0.42} h={0.015} d={0.07} c="#4da3ff" p={[-0.1, 0, 0]} />
            <Ball r={0.025} c="#ffe066" />
          </group>
        </group>,
      );
    case 'tophat':
      return at(
        <>
          <Cyl rt={0.24} rb={0.24} h={0.03} c="#16161c" />
          <Cyl rt={0.15} rb={0.15} h={0.32} c="#16161c" p={[0, 0.17, 0]} />
          <Cyl rt={0.155} rb={0.155} h={0.06} c={accent} p={[0, 0.05, 0]} />
          {/* A playing card tucked in the band. */}
          <Box w={0.06} h={0.085} d={0.005} c="#ffffff" p={[0.08, 0.1, -0.14]} r={[0, 0.5, 0.2]} />
        </>,
        [0.1, 0, -0.1],
      );
    case 'cone':
      return at(
        <>
          <Box w={0.34} h={0.04} d={0.34} c="#ff7a1a" />
          <Cone r={0.15} h={0.42} c="#ff7a1a" p={[0, 0.22, 0]} />
          <Cyl rt={0.1} rb={0.12} h={0.07} c="#ffffff" p={[0, 0.2, 0]} />
          <Cyl rt={0.055} rb={0.07} h={0.05} c="#ffffff" p={[0, 0.32, 0]} />
        </>,
        [0, 0, -0.12],
      );
    case 'crown':
      return at(
        <>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.17, 0.16, 0.12, 16, 1, true]} />
            <Toon color="#ffc93b" side={DOUBLE} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <group key={i}>
              <Cone r={0.04} h={0.1} c="#ffc93b" p={[Math.sin(i * 1.047) * 0.16, 0.16, Math.cos(i * 1.047) * 0.16]} seg={6} />
              <Ball r={0.018} c="#ffe8a0" p={[Math.sin(i * 1.047) * 0.16, 0.22, Math.cos(i * 1.047) * 0.16]} />
            </group>
          ))}
          <Ball r={0.032} c="#ff3355" p={[0, 0.07, -0.17]} e="#ff1a40" ei={0.4} />
          <Ball r={0.024} c="#3aa0ff" p={[-0.12, 0.07, -0.12]} e="#1a70ff" ei={0.4} />
          <Ball r={0.024} c="#3ad17a" p={[0.12, 0.07, -0.12]} e="#1ab060" ei={0.4} />
        </>,
      );
    case 'catears':
      return at(
        <>
          <Ring r={0.21} t={0.018} c={accent} arc={Math.PI} p={[0, -0.12, 0]} />
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.13, 0.05, 0]} rotation={[0, 0, -side * 0.3]}>
              <Cone r={0.08} h={0.16} c="#2b2b33" s={[1, 1, 0.45]} />
              <Cone r={0.05} h={0.1} c="#ff9ec7" p={[0, -0.02, -0.025]} s={[1, 1, 0.3]} />
            </group>
          ))}
        </>,
      );
    case 'beanie':
      return at(
        <group position={[0, -0.06, 0]}>
          <mesh castShadow scale={[1, 1.15, 1]}>
            <sphereGeometry args={[0.21, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Toon color={accent} fur />
          </mesh>
          <Ring r={0.205} t={0.045} c="#f4efe6" rot={[Math.PI / 2, 0, 0]} f />
          <Ball r={0.07} c="#f4efe6" p={[0, 0.26, 0]} f />
        </group>,
        [0.05, 0, 0.12],
      );
    case 'cowboy':
      return at(
        <>
          {/* Brim curled up at the sides, a pinched crown and a band. */}
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.85, 0.25]} castShadow>
            <torusGeometry args={[0.24, 0.07, 8, 24]} />
            <Toon color="#9a6634" />
          </mesh>
          <Cyl rt={0.25} rb={0.25} h={0.02} c="#9a6634" seg={24} s={[1, 1, 0.85]} />
          <Cyl rt={0.12} rb={0.15} h={0.2} c="#a8703a" p={[0, 0.1, 0]} s={[1, 1, 0.85]} />
          <Box w={0.04} h={0.06} d={0.22} c="#8a5a2c" p={[0, 0.2, 0]} />
          <Cyl rt={0.152} rb={0.152} h={0.04} c={accent} p={[0, 0.03, 0]} s={[1, 1, 0.85]} />
        </>,
        [-0.05, 0, 0.06],
      );
    case 'halo':
      return at(
        <Ring r={0.17} t={0.028} c="#ffd23a" e="#ffb800" ei={1.2} p={[0, 0.16, 0]} rot={[Math.PI / 2 - 0.4, 0, 0]} f={false} />,
      );
    default:
      return null;
  }
}

// ------------------------------------------------------------------ face

export function Face({ face, fit }: { face: FaceId; fit: Fit }): ReactNode {
  const [ey, ez, ex, er] = fit.eye;
  const L = Math.max(er * 2.5, 0.12);
  switch (face) {
    case 'shades':
    case 'hearts': {
      const hearts = face === 'hearts';
      const bridge = 2 * ex - L;
      return (
        <group position={[0, ey, ez]}>
          {(ex > 0 ? [-1, 1] : [0]).map((side) => (
            <group key={side} position={[side * ex, 0, 0]}>
              {hearts ? (
                <group scale={[L, L, L]}>
                  <Ball r={0.3} c="#ff4f8b" e="#ff2f6b" ei={0.35} p={[-0.2, 0.08, 0]} s={[1, 1, 0.35]} />
                  <Ball r={0.3} c="#ff4f8b" e="#ff2f6b" ei={0.35} p={[0.2, 0.08, 0]} s={[1, 1, 0.35]} />
                  <Cone r={0.42} h={0.55} c="#ff4f8b" p={[0, -0.25, 0]} rot={[0, 0, Math.PI]} s={[1, 1, 0.3]} seg={4} />
                </group>
              ) : (
                <>
                  <Box w={L * (ex > 0 ? 1 : 1.6)} h={L * 0.72} d={0.03} c="#121419" />
                  <Box w={L * 0.12} h={L * 0.38} d={0.005} c="#ffffff" p={[-L * 0.2, L * 0.08, -0.017]} r={[0, 0, -0.5]} />
                </>
              )}
            </group>
          ))}
          {bridge > 0 && <Box w={bridge + 0.02} h={0.022} d={0.02} c={hearts ? '#ff4f8b' : '#121419'} p={[0, L * 0.15, 0]} />}
          {/* Arms back to the ears. */}
          {[-1, 1].map((side) => (
            <Box key={side} w={0.015} h={0.02} d={0.24} c={hearts ? '#ff4f8b' : '#121419'} p={[side * (ex + L * (ex > 0 ? 0.5 : 0.8)), L * 0.15, 0.12]} />
          ))}
        </group>
      );
    }
    case 'monocle':
      return (
        <group position={[ex, ey, ez - 0.005]}>
          <Ring r={er * 1.2} t={0.012} c="#e0b440" />
          <mesh>
            <circleGeometry args={[er * 1.2, 20]} />
            <meshBasicMaterial color="#cfefff" transparent opacity={0.3} />
          </mesh>
          <Glint r={er * 0.2} p={[er * 0.45, er * 0.45, -0.01]} />
          {/* The chain, dangling. */}
          {[0, 1, 2, 3, 4].map((i) => (
            <Ball key={i} r={0.008} c="#e0b440" p={[er * 1.1 + i * 0.012, -er * 1.2 - i * 0.04, 0.01 + i * 0.015]} f={false} />
          ))}
        </group>
      );
    case 'moustache': {
      const [my, mz] = fit.mouth;
      return (
        <group position={[0, my, mz - 0.02]}>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Ball r={0.05} c="#3b2416" p={[side * 0.055, 0, 0]} s={[1.6, 0.7, 0.8]} rot={[0, 0, side * 0.25]} f />
              <Ring r={0.025} t={0.014} c="#3b2416" p={[side * 0.13, 0.025, 0]} rot={[0, 0, side > 0 ? -0.8 : Math.PI - 2.3]} arc={Math.PI * 1.4} f />
            </group>
          ))}
        </group>
      );
    }
    case 'clown': {
      const [ny, nz] = fit.nose;
      return (
        <group position={[0, ny, nz - 0.03]}>
          <Ball r={0.06} c="#ff2a2a" e="#ff1010" ei={0.3} f={false} />
          <Glint r={0.014} p={[0.02, 0.025, -0.052]} />
        </group>
      );
    }
    default:
      return null;
  }
}

/** Hat and face gear, inside a character's head group. */
export function HeadGear({ hat, face, fit, accent, rig }: { hat: HatId; face: FaceId; fit: Fit; accent: string; rig: Rig }) {
  return (
    <FurZone.Provider value={false}>
      <Hat hat={hat} fit={fit} accent={accent} rig={rig} />
      <Face face={face} fit={fit} />
    </FurZone.Provider>
  );
}

// ------------------------------------------------------------------ outfits

/** An open cylinder band: skirts, capes, briefs. `arc` around the back when less than a full turn. */
export function Band({ rt, rb, h, c, p, arc = Math.PI * 2, f }: { rt: number; rb: number; h: number; c: string; p: V3; arc?: number; f?: boolean }) {
  return (
    <mesh position={p} castShadow>
      <cylinderGeometry args={[rt, rb, h, 28, 1, true, -arc / 2, arc]} />
      <Toon color={c} side={DOUBLE} fur={f} />
    </mesh>
  );
}

export function BodyGear({ outfit, fit, accent }: { outfit: OutfitId; fit: Fit; accent: string }): ReactNode {
  if (fit.own?.includes(outfit)) return null;
  const [ny, nz, nr] = fit.neck;
  const [wy, wz, wr] = fit.waist;
  let piece: ReactNode = null;
  switch (outfit) {
    case 'bowtie':
      piece = (
        <group position={[0, ny - 0.03, nz - nr - 0.03]}>
          {[-1, 1].map((side) => (
            <Cone key={side} r={0.06} h={0.11} c="#e0303f" p={[side * 0.055, 0, 0]} rot={[0, 0, side * Math.PI / 2]} s={[1, 1, 0.5]} />
          ))}
          {[-1, 1].map((side) => (
            <Ball key={side} r={0.012} c="#ffffff" p={[side * 0.07, 0.015, -0.03]} />
          ))}
          <Ball r={0.032} c="#c41f2e" s={[1, 1, 0.8]} />
        </group>
      );
      break;
    case 'dogtag':
      piece = (
        <group position={[0, ny, nz]}>
          <Ring r={nr + 0.01} t={0.014} c="#c9ccd1" rot={[Math.PI / 2 + 0.3, 0, 0]} />
          <group position={[0, -0.1, -nr - 0.02]}>
            <Ring r={0.015} t={0.006} c="#c9ccd1" p={[0, 0.06, 0]} />
            <Cyl rt={0.055} rb={0.055} h={0.012} c="#d8b45a" r={[Math.PI / 2, 0, 0]} />
            <Ball r={0.012} c="#7a5a20" p={[0, 0, -0.008]} s={[1.6, 1, 0.3]} />
            <Glint r={0.008} p={[0.025, 0.025, -0.01]} />
          </group>
        </group>
      );
      break;
    case 'cape': {
      const bottom = Math.max(wy - 0.3, -0.78);
      const h = ny - bottom;
      piece = (
        <>
          <Band rt={nr + 0.03} rb={wr + 0.14} h={h} c={accent} p={[0, ny - h / 2, nz + 0.02]} arc={Math.PI * 0.95} />
          <Ball r={0.035} c="#ffc93b" p={[0, ny - 0.02, nz - nr - 0.02]} />
        </>
      );
      break;
    }
    case 'tutu':
      piece = (
        <group position={[0, wy, wz]}>
          <Band rt={wr * 0.98} rb={wr + 0.22} h={0.13} c="#ff9ec7" p={[0, 0, 0]} />
          <Band rt={wr} rb={wr + 0.28} h={0.14} c="#ffd0e4" p={[0, -0.05, 0]} />
          <Ring r={wr + 0.005} t={0.025} c="#ff6fae" rot={[Math.PI / 2, 0, 0]} p={[0, 0.06, 0]} />
        </group>
      );
      break;
    case 'briefs':
      piece = (
        <group position={[0, wy, wz]}>
          <Band rt={wr + 0.015} rb={wr * 0.8} h={0.2} c="#f6f4ee" p={[0, -0.11, 0]} />
          <Ring r={wr + 0.015} t={0.03} c={accent} rot={[Math.PI / 2, 0, 0]} />
          {/* Little hearts on the front. */}
          {[-0.08, 0.06].map((x, i) => (
            <Ball key={x} r={0.025} c="#ff4f6e" p={[x, -0.08 - i * 0.04, -wr - 0.005]} s={[1, 1, 0.3]} />
          ))}
        </group>
      );
      break;
    case 'floatie':
      piece = (
        <group position={[0, wy, wz]}>
          {Array.from({ length: 8 }, (_, i) => (
            <Ring key={i} r={wr + 0.11} t={0.1} c={i % 2 ? '#ffffff' : '#ff5a6e'} arc={Math.PI / 4 + 0.01} rot={[Math.PI / 2, 0, (i * Math.PI) / 4]} />
          ))}
          {/* A rubber duck head on the front. */}
          <group position={[0, 0.12, -wr - 0.12]}>
            <Ball r={0.09} c="#ffd93b" />
            <Cone r={0.04} h={0.07} c="#ff8c1a" p={[0, -0.01, -0.1]} rot={[-Math.PI / 2, 0, 0]} s={[1.4, 1, 0.6]} />
            <Ball r={0.015} c="#15161c" p={[-0.04, 0.03, -0.075]} />
            <Ball r={0.015} c="#15161c" p={[0.04, 0.03, -0.075]} />
          </group>
        </group>
      );
      break;
    default:
      return null;
  }
  return <FurZone.Provider value={false}>{piece}</FurZone.Provider>;
}
