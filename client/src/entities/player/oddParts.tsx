import { useContext } from 'react';
import * as THREE from 'three';
import { Toon, patchFur, toonGradient } from '../../scene/toon';
import { FurZone } from './parts';
import { ball, blob, merge, once, place, tube, type P3 } from './oddGeo';
import { eyeTex } from './oddTex';

// Parts shared by the oddballs (oddballs.tsx): a mesh for a cached sculpted geometry, the
// pigeons' iridescent neck material, glossy eyes and procedurally posed hands.

/** A cached geometry with the painterly material. `vc` uses the geometry's vertex colours. */
export function Sculpt({
  g,
  c = '#ffffff',
  map,
  vc,
  f,
  p,
  r,
  s,
  side,
  shadow = true,
}: {
  g: THREE.BufferGeometry;
  c?: string;
  map?: THREE.Texture | null;
  vc?: boolean;
  f?: boolean;
  p?: P3;
  r?: P3;
  s?: P3 | number;
  side?: THREE.Side;
  shadow?: boolean;
}) {
  const zone = useContext(FurZone);
  return (
    <mesh geometry={g} position={p as [number, number, number]} rotation={r as [number, number, number]} scale={s as [number, number, number]} castShadow={shadow}>
      <Toon color={c} map={map} vertexColors={vc} fur={f ?? zone} side={side} />
    </mesh>
  );
}

// ------------------------------------------------------------------ iridescent neck

/**
 * A pigeon's neck sheen: on top of the fur shading, the lower head (local y below ~0.24) shifts
 * from green facing you to violet at grazing angles, so it shimmers as the bird turns.
 */
function patchSheen(shader: THREE.WebGLProgramParametersWithUniforms): void {
  patchFur(shader);
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `{
      float mask = 1.0 - smoothstep(0.17, 0.25, vFurPos.y);
      mask *= smoothstep(-0.06, 0.02, vFurPos.y);
      vec3 sv = normalize(vViewPosition);
      float ndv = clamp(dot(sv, normal), 0.0, 1.0);
      float k = clamp(1.0 - ndv + 0.35 * sin(vFurPos.y * 38.0 + vFurPos.x * 20.0), 0.0, 1.0);
      vec3 irid = mix(vec3(0.16, 0.62, 0.42), vec3(0.62, 0.24, 0.72), smoothstep(0.2, 0.8, k));
      outgoingLight = mix(outgoingLight, outgoingLight * 0.55 + irid * (0.3 + 0.35 * (1.0 - ndv)), mask * 0.85);
    }
    #include <opaque_fragment>`,
  );
}
const SHEEN_KEY = () => 'odd-sheen';

export function SheenMesh({ g, map }: { g: THREE.BufferGeometry; map?: THREE.Texture }) {
  return (
    <mesh geometry={g} castShadow>
      <meshToonMaterial color="#ffffff" vertexColors map={map ?? null} gradientMap={toonGradient()} onBeforeCompile={patchSheen} customProgramCacheKey={SHEEN_KEY} />
    </mesh>
  );
}

// ------------------------------------------------------------------ eyes

/** A unit sphere whose front (-Z) carries planar UVs, for an eye texture. */
function eyeBall(): THREE.BufferGeometry {
  return once('eyeball', () => {
    const g = new THREE.SphereGeometry(1, 24, 16);
    const p = g.attributes.position!;
    const uv = g.attributes.uv!;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getX(i) * 0.5, 0.5 + p.getY(i) * 0.5);
    return g;
  });
}

const glintGeo = () => once('glints', () => merge([ball(0.17, [0.32, 0.34, -0.93], 1, 8), ball(0.08, [-0.28, -0.3, -0.95], 1, 6)]));

/**
 * A glossy eye looking along -Z of its group: a textured ball, two unlit glints, and optionally
 * a lid (a shell of `lidC` drooping `lid` of the way down) with a dark lash line, and a ring of
 * bare skin round it.
 */
export function OddEye({
  p,
  rot,
  r,
  iris,
  irisR,
  pupil,
  sclera,
  lid = 0,
  lidLow = 0,
  lidC = '#888888',
  lash = '#1c1416',
  ringC,
  ringT = 0.18,
}: {
  p: P3;
  rot?: P3;
  r: number;
  iris: string;
  irisR?: number;
  pupil?: number;
  sclera?: string;
  lid?: number;
  lidLow?: number;
  lidC?: string;
  lash?: string;
  ringC?: string;
  ringT?: number;
}) {
  return (
    <group position={p as [number, number, number]} rotation={rot as [number, number, number]}>
      <mesh geometry={eyeBall()} scale={r}>
        <Toon color="#ffffff" map={eyeTex(iris, { sclera, irisR, pupil })} />
      </mesh>
      <mesh geometry={glintGeo()} scale={r}>
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {lid > 0 && (
        <group rotation={[Math.asin(1 - 2 * lid), 0, 0]}>
          <mesh scale={r * 1.07}>
            <sphereGeometry args={[1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Toon color={lidC} side={THREE.DoubleSide} />
          </mesh>
          <mesh scale={r * 1.07} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1, 0.07, 6, 24, Math.PI]} />
            <Toon color={lash} />
          </mesh>
        </group>
      )}
      {lidLow > 0 && (
        <group rotation={[Math.PI + Math.asin(1 - 2 * lidLow), 0, 0]}>
          <mesh scale={r * 1.05}>
            <sphereGeometry args={[1, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Toon color={lidC} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
      {ringC && (
        <mesh position={[0, 0, -r * 0.45]} scale={[r, r, r * 0.6]}>
          <torusGeometry args={[0.92, ringT, 8, 24]} />
          <Toon color={ringC} />
        </mesh>
      )}
    </group>
  );
}

// ------------------------------------------------------------------ hands

/** One finger: where it starts (in hand space), its segment lengths, curl per joint and radius. */
export interface Finger {
  /** Knuckle position. */
  at: P3;
  len: readonly [number, number, number];
  /** Bend at each joint toward the palm (radians). */
  curl: readonly [number, number, number];
  r: number;
  /** Spread: turn away from straight down, about X (toward -Z is negative). */
  splay?: number;
}

/**
 * A hand hanging from the wrist at the origin, fingers down (-Y), palm facing -X, thumb toward -Z.
 * Returns the merged geometry and the grip centre (where a held thing's handle goes).
 */
export function handGeo(spec: {
  palm: P3;
  fingers: readonly Finger[];
  thumb: readonly P3[];
  thumbR: number;
  flat?: number;
  /** Extra parts (cuff, claws...) merged in. */
  extra?: THREE.BufferGeometry[];
  palmShape?: (d: THREE.Vector3) => number;
}): { g: THREE.BufferGeometry; grip: P3 } {
  const [pw, pl, pt] = spec.palm;
  const parts: THREE.BufferGeometry[] = [place(blob([pt, pl / 2, pw], { nu: 16, nv: 10, shape: spec.palmShape }), [0, -pl / 2, 0])];
  const loops: THREE.Vector3[] = [];
  spec.fingers.forEach((f, i) => {
    const pts: P3[] = [[f.at[0], f.at[1] + f.r * 1.2, f.at[2]], f.at];
    let d = new THREE.Vector3(0, -1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), f.splay ?? 0);
    const cur = new THREE.Vector3(...f.at);
    const pts3 = [cur.clone()];
    for (let k = 0; k < 3; k++) {
      d = d.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), -f.curl[k]!);
      cur.addScaledVector(d, f.len[k]!);
      pts.push([cur.x, cur.y, cur.z]);
      pts3.push(cur.clone());
    }
    if (i === 1 || (spec.fingers.length < 3 && i === 0)) loops.push(...pts3);
    parts.push(tube(pts, (t) => f.r * (1 - 0.25 * t), { around: 8, along: 9, flat: spec.flat ?? 1 }));
  });
  parts.push(tube(spec.thumb, (t) => spec.thumbR * (1 - 0.2 * t), { around: 8, along: 9 }));
  if (spec.extra) parts.push(...spec.extra);
  const c = loops.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, loops.length));
  return { g: merge(parts), grip: [c.x, c.y, 0] };
}

/** A gripping fist (fingers wrapped round a handle running along Z). Sizes scale with `k`. */
export function fistSpec(k = 1, fat = 1): Parameters<typeof handGeo>[0] {
  const r = 0.0105 * k * fat;
  const zs = [-0.024, -0.008, 0.008, 0.023];
  const lens = [1, 1.08, 1.02, 0.85];
  return {
    palm: [0.032 * k, 0.05 * k, 0.017 * k * fat],
    fingers: zs.map((z, i) => ({
      at: [0.002 * k, -0.05 * k, z * k] as P3,
      len: [0.022 * k * lens[i]!, 0.017 * k * lens[i]!, 0.013 * k * lens[i]!] as const,
      curl: [1.45, 1.55, 1.2] as const,
      r,
    })),
    thumb: [
      [-0.012 * k, -0.012 * k, -0.026 * k],
      [-0.022 * k, -0.035 * k, -0.04 * k],
      [-0.03 * k, -0.06 * k, -0.03 * k],
      [-0.032 * k, -0.07 * k, -0.012 * k],
    ],
    thumbR: r * 1.12,
  };
}
