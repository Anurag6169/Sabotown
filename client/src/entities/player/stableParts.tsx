import { useContext } from 'react';
import * as THREE from 'three';
import { Toon } from '../../scene/toon';
import { FurZone } from './parts';
import { geo, type V3 } from './stableSculpt';
import { irisTexture } from './stableTextures';

// React pieces shared by the stable characters (stable.tsx): a mesh for a sculpted geometry and
// a detailed eye with lids, lashes and glints.

/** A mesh with a shared geometry and the painterly material. Fur follows the FurZone. */
export function SM({
  g,
  c,
  p,
  r,
  s,
  map,
  f,
  e,
  ei,
  side,
  shadow = true,
}: {
  g: THREE.BufferGeometry;
  c: string;
  p?: V3;
  r?: V3;
  s?: V3 | number;
  map?: THREE.Texture | null;
  f?: boolean;
  e?: string;
  ei?: number;
  side?: THREE.Side;
  shadow?: boolean;
}) {
  const zone = useContext(FurZone);
  return (
    <mesh geometry={g} position={p} rotation={r} scale={s} castShadow={shadow}>
      <Toon color={c} map={map} vertexColors={!!g.getAttribute('color')} fur={f ?? zone} emissive={e} emissiveIntensity={ei} side={side} />
    </mesh>
  );
}

/** An unlit spot of light (glossy eyes, noses, hooves). */
export function Shine({ g, p, s, r, o = 1 }: { g: THREE.BufferGeometry; p: V3; s?: V3 | number; r?: V3; o?: number }) {
  return (
    <mesh geometry={g} position={p} scale={s} rotation={r}>
      <meshBasicMaterial color="#ffffff" transparent={o < 1} opacity={o} />
    </mesh>
  );
}

const ball = (seg = 20) => geo(`ball${seg}`, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)));
export const unitBall = ball;

/** Spherical caps for the eye: the iris (around -Z), and lids (top or bottom halves). */
const irisCap = (size: number) =>
  geo(`iris${size}`, () => new THREE.SphereGeometry(1.012, 22, 5, 0, Math.PI * 2, 0, size).rotateX(-Math.PI / 2));
const lidCap = (bottom: boolean) =>
  geo(`lid${bottom}`, () =>
    bottom ? new THREE.SphereGeometry(1, 20, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2) : new THREE.SphereGeometry(1, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  );
/** The lash line: half a ring along the front of the upper lid's edge. */
const lash = (thick: number) =>
  geo(`lash${thick}`, () => {
    const g = new THREE.TorusGeometry(1, thick, 5, 16, Math.PI);
    // Turn the half ring to lie in XZ across the front (-Z), and thicken its middle.
    g.rotateZ(Math.PI).rotateX(Math.PI / 2);
    return g;
  });

export interface EyeProps {
  p: V3;
  /** Which way the eye faces (Euler), from looking along -Z. */
  rot?: V3;
  r: number;
  kind: 'horse' | 'human' | 'tiger';
  /** Iris size (angle of the cap, rad). */
  iris?: number;
  /** Where the iris looks (small Euler offsets). */
  look?: V3;
  /** Height of the upper lid's edge at the front, as a share of the radius (1 = wide open). */
  upper?: number;
  /** Height of the lower lid's edge (-1 = no lower lid). */
  lower?: number;
  /** Slant of the upper lid (rad): + droops the outer corner (worried on the left eye, mirror for the right). */
  slant?: number;
  lid: string;
  lowerLid?: string;
  lashC?: string;
  white?: string;
}

/** A glossy eye: eyeball, painted iris, upper and lower lids, a lash line and two glints. */
export function StableEye({ p, rot, r, kind, iris = 0.62, look = [0, 0, 0], upper = 0.6, lower = -0.75, slant = 0, lid, lowerLid, lashC = '#1a1210', white = '#f8f4ec' }: EyeProps) {
  const lidR = 1.07;
  return (
    <group position={p} rotation={rot} scale={r}>
      <SM g={ball(16)} c={white} f={false} shadow={false} />
      <group rotation={look}>
        <SM g={irisCap(iris)} c="#ffffff" map={irisTexture(kind)} f={false} shadow={false} />
        <Shine g={ball(8)} p={[0.32, 0.36, -0.93]} s={0.16} />
        <Shine g={ball(8)} p={[-0.25, -0.3, -0.98]} s={0.07} />
      </group>
      <group rotation={[0, 0, slant]}>
        <group rotation={[Math.asin(Math.max(-0.99, Math.min(0.99, upper))), 0, 0]}>
          <SM g={lidCap(false)} c={lid} s={lidR} shadow={false} />
          <SM g={lash(0.07)} c={lashC} s={lidR} f={false} shadow={false} />
        </group>
      </group>
      {lower > -0.99 && (
        <group rotation={[Math.asin(Math.max(-0.99, Math.min(0.99, lower))), 0, 0]}>
          <SM g={lidCap(true)} c={lowerLid ?? lid} s={[lidR * 0.99, lidR * 0.99, lidR * 0.99]} shadow={false} />
        </group>
      )}
    </group>
  );
}
