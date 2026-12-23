import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BodyGear, HeadGear, type Fit } from './gear';
import type { ModelProps } from './parts';
import { G, Shine, Wobble } from './toysParts';
import { CONE, CYL, SPHERE_LO, SPHERE_MID, dent, extrude, geo, merge, revolve, roundRect, tube, type Piece, type V2, type V3 } from './toysGeo';
import { hoseTex, tinTex } from './toysTex';

// Bolt: a wind-up tin robot. Rounded tin boxes with pressed panels, rivets, scratches, a real
// dent and a patch; a glowing visor whose eyes blink; a springy antenna; a chest panel in the
// player's colour with blinking lights, a gauge and a grille; flexible hose limbs with gripping
// claws; chunky treaded boots; and a wind-up key that keeps turning.

const STEEL = '#a9bccd';
const STEEL_LIGHT = '#c3d2df';
const DARK = '#3a4452';
const DARKER = '#252c36';
const BRASS = '#d8b45a';

export const BOLT_FIT: Fit = {
  hatY: 0.21,
  hatS: 1.12,
  eye: [0.04, -0.245, 0.09, 0.06],
  nose: [-0.04, -0.24],
  mouth: [-0.09, -0.24],
  neck: [0.36, 0, 0.09],
  waist: [-0.34, 0, 0.42],
};

const torso = () =>
  geo('bolt:torso', () => {
    const g = new RoundedBoxGeometry(0.66, 0.62, 0.44, 4, 0.07);
    // A dent in the belly, lower left.
    return dent(g, [-0.2, -0.22, -0.22], 0.12, 0.035);
  });
const headBox = () => geo('bolt:head', () => new RoundedBoxGeometry(0.5, 0.4, 0.42, 4, 0.08));
const panel = () => geo('bolt:panel', () => new RoundedBoxGeometry(0.36, 0.26, 0.04, 3, 0.015));
const ribbed = (key: string, r: number, len: number, ribs: number) =>
  geo(`bolt:${key}`, () => {
    const prof: V2[] = [];
    for (let i = 0; i <= ribs * 4; i++) {
      const y = -(i / (ribs * 4)) * len;
      prof.push([r * (1 + 0.12 * Math.cos((i / 4) * Math.PI * 2)), y]);
    }
    prof.reverse();
    return revolve(prof, { segs: 16, n: ribs * 8 });
  });

/** Rivets, the panel's frame, a gauge, the grille and the patch: all the hardware in one mesh. */
const hardware = () =>
  geo('bolt:hardware', () => {
    const P: Piece[] = [];
    const z = -0.222;
    // Frame round the chest panel.
    P.push({ g: extrude(roundRect(0.4, 0.3, 0.03), 0.012, 0.004), p: [0, 0.0, z - 0.004], c: DARK });
    // A lightning bolt stamped on the panel.
    const bolt = new THREE.Shape();
    ([[0.03, 0.1], [-0.05, -0.01], [0.0, -0.01], [-0.03, -0.1], [0.06, 0.02], [0.01, 0.02], [0.04, 0.1]] as V2[]).forEach(([x, y], i) => (i ? bolt.lineTo(x, y) : bolt.moveTo(x, y)));
    P.push({ g: extrude(bolt, 0.008, 0.004), p: [0, 0.0, z - 0.03], c: '#fff6dc' });
    // Speaker grille slots under it.
    for (let i = 0; i < 4; i++) P.push({ g: extrude(roundRect(0.2, 0.014, 0.007), 0.006, 0.002), p: [0, -0.2 - i * 0.03, z - 0.002], c: DARKER });
    // Gauge: a brass ring, a pale face and a red needle.
    P.push({ g: new THREE.TorusGeometry(0.035, 0.008, 6, 18), p: [0.2, 0.19, z - 0.005], c: BRASS });
    P.push({ g: new THREE.CylinderGeometry(0.034, 0.034, 0.006, 18), p: [0.2, 0.19, z - 0.002], r: [Math.PI / 2, 0, 0], c: '#f3ecd2' });
    P.push({ g: CYL(), p: [0.21, 0.2, z - 0.008], r: [0, 0, -0.8], s: [0.003, 0.03, 0.003], c: '#d23a30' });
    // A riveted patch on the right side.
    P.push({ g: extrude(roundRect(0.16, 0.13, 0.02), 0.008, 0.003), p: [0.334, -0.12, 0.04], r: [0, -Math.PI / 2, 0.12], c: '#b9a98a' });
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      P.push({ g: SPHERE_LO(), p: [0.342, -0.12 + b * 0.05 + a * 0.01, 0.04 + a * 0.065], s: 0.011, c: '#8c7d62' });
    }
    // LED bezels.
    for (const x of [-0.2, -0.13, -0.06]) P.push({ g: new THREE.TorusGeometry(0.022, 0.007, 6, 14), p: [x, 0.19, z - 0.004], c: DARK });
    // Shoulder sockets and a hip plate.
    for (const s of [-1, 1]) P.push({ g: new THREE.CylinderGeometry(0.085, 0.085, 0.03, 18), p: [s * 0.33, 0.14, 0], r: [0, 0, Math.PI / 2], c: DARK });
    P.push({ g: extrude(roundRect(0.5, 0.06, 0.02), 0.03, 0.006), p: [0, -0.33, -0.2], c: DARK });
    return merge(P);
  });

/** The visor band, mouth grille, ear discs with bolts and the neck socket on the head. */
const headHardware = () =>
  geo('bolt:headHardware', () => {
    const P: Piece[] = [];
    P.push({ g: extrude(roundRect(0.42, 0.16, 0.06), 0.03, 0.008), p: [0, 0.04, -0.207], c: DARKER });
    for (let i = 0; i < 5; i++) P.push({ g: extrude(roundRect(0.016, 0.06, 0.008), 0.01, 0.003), p: [-0.06 + i * 0.03, -0.11, -0.212], c: DARK });
    P.push({ g: extrude(roundRect(0.18, 0.09, 0.03), 0.008, 0.003), p: [0, -0.11, -0.207], c: '#56616f' });
    for (const s of [-1, 1]) {
      P.push({ g: new THREE.CylinderGeometry(0.085, 0.09, 0.05, 20), p: [s * 0.265, 0.0, 0], r: [0, 0, Math.PI / 2], c: '#56616f' });
      P.push({ g: new THREE.CylinderGeometry(0.03, 0.03, 0.04, 6), p: [s * 0.295, 0.0, 0], r: [0, 0, Math.PI / 2], c: BRASS });
      // Little ear fins.
      for (const k of [-1, 0, 1]) P.push({ g: extrude(roundRect(0.012, 0.1, 0.005), 0.05, 0.003), p: [s * 0.29, 0, k * 0.035], r: [0, Math.PI / 2, 0], c: DARK });
    }
    return merge(P);
  });

/** The springy antenna: a coil, a stalk and a red bulb with a bezel. */
const antenna = () =>
  geo('bolt:antenna', () => {
    const coil: V3[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2 * 4;
      coil.push([Math.cos(a) * 0.025, 0.01 + (i / 40) * 0.1, Math.sin(a) * 0.025]);
    }
    return merge([
      { g: new THREE.CylinderGeometry(0.045, 0.055, 0.03, 16), c: DARK },
      { g: tube(coil, 0.007, { seg: 80, radial: 5, caps: false }), c: '#c9a24a' },
      { g: CYL(), p: [0, 0.22, 0], s: [0.01, 0.24, 0.01], c: DARKER },
      { g: new THREE.TorusGeometry(0.03, 0.01, 6, 14), p: [0, 0.335, 0], r: [Math.PI / 2, 0, 0], c: DARK },
    ]);
  });

const keyGeo = () =>
  geo('bolt:key', () => {
    const wing = new THREE.Shape();
    wing.absarc(0, 0, 0.05, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.022, 0, Math.PI * 2, true);
    wing.holes.push(hole);
    const w = extrude(wing, 0.018, 0.005);
    return merge([
      { g: CYL(), p: [0, 0, 0.05], r: [Math.PI / 2, 0, 0], s: [0.018, 0.1, 0.018], c: BRASS },
      { g: w, p: [-0.06, 0, 0.11], c: BRASS },
      { g: w, p: [0.06, 0, 0.11], c: BRASS },
      { g: SPHERE_MID(), p: [0, 0, 0.11], s: [0.03, 0.03, 0.02], c: '#c9a24a' },
    ]);
  });

/** A gripping claw at the end of a hose arm: wrist collar, palm, two hooked fingers and a thumb. */
const claw = (side: number, fist: boolean) =>
  geo(`bolt:claw:${side}:${fist}`, () => {
    const P: Piece[] = [];
    P.push({ g: new THREE.CylinderGeometry(0.065, 0.06, 0.05, 16), p: [0, -0.02, 0], c: DARK });
    P.push({ g: new RoundedBoxGeometry(0.09, 0.08, 0.13, 2, 0.025), p: [fist ? side * 0.03 : 0, -0.075, 0], c: '#56616f' });
    const chain = (start: V3, angles: number[], lens: number[], thick: number) => {
      let [x, y] = [start[0], start[1]];
      angles.forEach((deg, i) => {
        const a = (deg * Math.PI) / 180;
        const dx = Math.cos(a) * lens[i]! * side;
        const dy = Math.sin(a) * lens[i]!;
        P.push({ g: SPHERE_LO(), p: [x, y, start[2]], s: thick * 1.25, c: BRASS });
        P.push({ g: CYL(), p: [x + dx / 2, y + dy / 2, start[2]], r: [0, 0, Math.atan2(dy, dx) - Math.PI / 2], s: [thick, lens[i]!, thick], c: DARK });
        x += dx;
        y += dy;
      });
      const last = (angles[angles.length - 1]! * Math.PI) / 180;
      P.push({ g: CONE(), p: [x + Math.cos(last) * side * 0.012, y + Math.sin(last) * 0.012, start[2]], r: [0, 0, Math.atan2(Math.sin(last), Math.cos(last) * side) - Math.PI / 2], s: [thick * 1.1, 0.035, thick * 1.1], c: '#8a96a4' });
    };
    if (fist) {
      for (const z of [-0.035, 0.035]) chain([side * 0.06, -0.1, z], [-80, -165, -230], [0.05, 0.05, 0.035], 0.016);
      chain([-side * 0.03, -0.06, -0.055], [-120, -60, -20], [0.04, 0.04, 0.03], 0.017);
    } else {
      for (const z of [-0.035, 0.035]) chain([side * 0.015, -0.11, z], [-95, -115, -140], [0.05, 0.045, 0.03], 0.016);
      chain([-side * 0.035, -0.09, -0.05], [-120, -95, -60], [0.04, 0.04, 0.03], 0.017);
    }
    return merge(P);
  });

const boot = () =>
  geo('bolt:boot', () =>
    merge([
      { g: new RoundedBoxGeometry(0.22, 0.13, 0.32, 3, 0.04), p: [0, -0.04, -0.04], c: '#46515f' },
      { g: new RoundedBoxGeometry(0.235, 0.05, 0.34, 2, 0.015), p: [0, -0.105, -0.04], c: DARKER },
      { g: new RoundedBoxGeometry(0.2, 0.06, 0.1, 2, 0.025), p: [0, -0.03, -0.17], c: '#7b8794' },
      ...[-0.12, -0.04, 0.04, 0.12].map((z) => ({ g: new THREE.BoxGeometry(0.24, 0.012, 0.025), p: [0, -0.126, z - 0.04] as V3, c: '#1a1f26' })),
      { g: new THREE.TorusGeometry(0.075, 0.018, 6, 18), p: [0, 0.03, 0.0], r: [Math.PI / 2, 0, 0], c: BRASS },
    ]),
  );

const VISOR_EYE = () => geo('bolt:visorEye', () => extrude(roundRect(0.075, 0.05, 0.024), 0.01, 0.004));
const LED = () => geo('bolt:led', () => new THREE.SphereGeometry(0.018, 12, 8));

export function Bolt({ rig, accent, hat, face, outfit }: ModelProps) {
  const leds = useRef<(THREE.Mesh | null)[]>([]);
  const eyes = useRef<THREE.Group>(null);
  const key = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    // Lights blink in a little sequence; the visor eyes blink every few seconds.
    leds.current.forEach((m, i) => {
      const mat = m?.material as THREE.MeshToonMaterial | undefined;
      if (mat) mat.emissiveIntensity = Math.sin(t * (2.2 + i * 1.3) + i * 2) > -0.2 ? 2.2 : 0.15;
    });
    if (eyes.current) eyes.current.scale.y = t % 3.7 < 0.12 ? 0.15 : 1;
    if (key.current) key.current.rotation.z += dt * 1.5;
  });
  return (
    <>
      {/* Hose legs into treaded boots. */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.16, -0.42, 0]}>
          <G g={SPHERE_MID()} c={DARK} s={0.075} />
          <G g={ribbed('leg', 0.06, 0.3, 6)} c="#7d8996" map={hoseTex()} />
          <group position={[0, -0.36, 0]}>
            <G g={boot()} vc />
          </group>
        </group>
      ))}
      <G g={torso()} c={STEEL} map={tinTex()} />
      <G g={hardware()} vc shadow={false} />
      {/* Chest panel in the player's colour, with three blinking lights. */}
      <G g={panel()} c={accent} p={[0, 0.0, -0.232]} />
      {['#ff4d4d', '#4dff88', '#ffd34d'].map((c, i) => (
        <G key={c} mref={(m: THREE.Mesh | null) => void (leds.current[i] = m)} g={LED()} c={c} e={c} ei={2} p={[-0.2 + i * 0.07, 0.19, -0.228]} shadow={false} />
      ))}
      <group ref={key} position={[0, 0.02, 0.22]} scale={1.4}>
        <G g={keyGeo()} vc />
      </group>
      <G g={ribbed('neck', 0.075, 0.1, 3)} c="#6d7986" map={hoseTex()} p={[0, 0.36, 0]} />
      {/* Hose arms with claws. */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.4, 0.14, 0]}>
          <G g={SPHERE_MID()} c={STEEL_LIGHT} s={0.08} map={tinTex()} />
          <G g={ribbed('arm', 0.05, 0.32, 7)} c="#7d8996" map={hoseTex()} p={[0, -0.03, 0]} />
          <group position={[0, -0.36, 0]} scale={1.3}>
            <G g={claw(side, side > 0)} vc />
            {side > 0 && <group ref={rig.handR} position={[0, -0.11, 0]} />}
          </group>
        </group>
      ))}
      <group ref={rig.head} position={[0, 0.58, 0]}>
        <G g={headBox()} c={STEEL_LIGHT} map={tinTex()} />
        <G g={headHardware()} vc shadow={false} />
        {/* Glowing visor eyes. */}
        <group ref={eyes} position={[0, 0.04, -0.232]}>
          {[-1, 1].map((s) => (
            <G key={s} g={VISOR_EYE()} c="#bff6ff" e="#28e0ff" ei={2.2} p={[s * 0.09, 0, 0]} shadow={false} />
          ))}
        </group>
        <Shine g={SPHERE_LO()} p={[-0.16, 0.085, -0.24]} s={[0.03, 0.012, 0.004]} />
        <group ref={rig.spin} position={[0.12, 0.2, 0.02]}>
          <Wobble gain={0.05} k={90} d={5} max={0.8}>
            <G g={antenna()} vc />
            <G g={SPHERE_MID()} c="#ff6a5a" e="#ff2a20" ei={1.6} p={[0, 0.36, 0]} s={0.045} />
          </Wobble>
        </group>
        <HeadGear hat={hat} face={face} fit={BOLT_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={BOLT_FIT} accent={accent} />
    </>
  );
}
