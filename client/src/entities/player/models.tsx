import type { ReactNode } from 'react';
import type { CharacterId } from '@sabotown/shared';
import { Toon } from '../../scene/toon';
import { Dumpling, Meowl, Mitts, Noodle, Pugsy } from './critters';
import { BodyGear, HeadGear, type Fit } from './gear';
import { DrCoo, Gerald, Hoss, Lumpy, Pidge, Purrcival, Stripes } from './oddballs';
import { Arm, Ball, Box, Cone, Curve, Cyl, Eye, FurZone, Glint, Leg, Ring, Scarf, type ModelProps, type V3 } from './parts';

export { useRig, type Rig } from './parts';

// The characters' looks (docs/features/characters/design.md): toybox figures built from
// primitives, painterly-shaded, no model files. Every character is the same 1.8 m capsule to the
// game; these meshes are drawn around it. Origin = capsule centre, feet at y = -0.9, facing -Z.
//
// Each model places the rig's joints (legs, arms, head, and optionally tail, pop and breathe)
// where its body needs them; Avatars.tsx animates them. The right arm holds the gun forward; the
// gun itself is drawn by Avatars at the muzzle so shots line up with every character. Each model
// also says where worn gear fits (gear.tsx); the animals live in critters.tsx and oddballs.tsx.

// ------------------------------------------------------------------ Clucky

const CLUCKY_FIT: Fit = {
  hatY: 0.28,
  eye: [0.07, -0.27, 0.1, 0.06],
  nose: [-0.02, -0.4],
  mouth: [-0.1, -0.27],
  neck: [0.3, 0, 0.21],
  waist: [-0.36, 0, 0.37],
};

function Clucky({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <FurZone.Provider value>
      {/* Bird legs with three toes. */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.14, -0.4, 0]}>
          <Cyl rt={0.045} rb={0.04} h={0.42} c="#f2a03d" p={[0, -0.21, 0]} f={false} />
          {[-0.5, 0, 0.5].map((a) => (
            <Cyl key={a} rt={0.025} rb={0.02} h={0.16} c="#f2a03d" p={[Math.sin(a) * 0.07, -0.45, -Math.cos(a) * 0.07]} r={[Math.PI / 2, 0, -a]} f={false} />
          ))}
        </group>
      ))}
      {/* Plump suit body, a fluffy chest and a tail of white feathers. */}
      <Ball r={0.42} c="#f7f3e8" p={[0, -0.12, 0]} s={[1, 1.1, 1]} />
      {[-0.1, 0, 0.1].map((x, i) => (
        <Ball key={x} r={0.09} c="#ffffff" p={[x, 0.08 - (i % 2) * 0.05, -0.36]} s={[1, 1.2, 0.5]} />
      ))}
      <Cone r={0.08} h={0.3} c="#f7f3e8" p={[0, 0.0, 0.42]} rot={[1.1, 0, 0]} />
      <Cone r={0.08} h={0.28} c="#f7f3e8" p={[0.12, -0.04, 0.4]} rot={[1.2, 0, -0.3]} />
      <Cone r={0.08} h={0.28} c="#f7f3e8" p={[-0.12, -0.04, 0.4]} rot={[1.2, 0, 0.3]} />
      {/* The costume's zip, because it is a costume. */}
      <Box w={0.02} h={0.5} d={0.01} c="#c9c2b0" p={[0, -0.2, -0.455]} f={false} />
      <Box w={0.04} h={0.05} d={0.015} c="#b0a890" p={[0, 0.04, -0.455]} f={false} />
      <Scarf y={0.3} r={0.2} accent={accent} />
      {/* Wings are the arms, with layered feather tips. */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.42, 0.12, 0]}>
          <Ball r={0.2} c="#efe9da" p={[0, -0.16, 0]} s={[0.35, 1, 0.8]} />
          {[-0.06, 0, 0.06].map((z) => (
            <Ball key={z} r={0.06} c="#e4dcc8" p={[0, -0.34, z]} s={[0.4, 1, 0.6]} />
          ))}
        </group>
      ))}
      <group ref={rig.head} position={[0, 0.55, 0]}>
        <Ball r={0.25} c="#f7f3e8" />
        <Cone r={0.08} h={0.2} c="#ffa62b" p={[0, -0.02, -0.3]} rot={[-Math.PI / 2, 0, 0]} f={false} />
        <Box w={0.12} h={0.008} d={0.12} c="#c97a12" p={[0, -0.025, -0.3]} f={false} />
        <Ball r={0.05} c="#e8433a" p={[0, -0.12, -0.24]} s={[1, 1.4, 1]} f={false} />
        <Ball r={0.06} c="#e8433a" p={[0, 0.26, -0.06]} f={false} />
        <Ball r={0.07} c="#e8433a" p={[0, 0.28, 0.04]} f={false} />
        <Ball r={0.06} c="#e8433a" p={[0, 0.25, 0.13]} f={false} />
        <Eye p={[-0.1, 0.07, -0.2]} r={0.06} iris="#6a4a1a" />
        <Eye p={[0.1, 0.07, -0.2]} r={0.06} iris="#6a4a1a" />
        {/* Stern eyebrows: it takes this very seriously. */}
        <Box w={0.08} h={0.015} d={0.02} c="#5a4a3a" p={[-0.1, 0.15, -0.23]} r={[0, 0, -0.25]} f={false} />
        <Box w={0.08} h={0.015} d={0.02} c="#5a4a3a" p={[0.1, 0.15, -0.23]} r={[0, 0, 0.25]} f={false} />
        <HeadGear hat={hat} face={face} fit={CLUCKY_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={CLUCKY_FIT} accent={accent} />
    </FurZone.Provider>
  );
}

// ------------------------------------------------------------------ Bolt

const BOLT_FIT: Fit = {
  hatY: 0.19,
  eye: [0.03, -0.24, 0.1, 0.06],
  nose: [-0.04, -0.22],
  mouth: [-0.08, -0.22],
  neck: [0.27, 0, 0.11],
  waist: [-0.32, 0, 0.38],
};

/** Rivets at the corners of a face of a box. */
function Rivets({ w, h, z, y = 0 }: { w: number; h: number; z: number; y?: number }) {
  return (
    <>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sy) => <Ball key={`${sx}${sy}`} r={0.018} c="#7d8a99" p={[(sx * w) / 2, y + (sy * h) / 2, z]} />),
      )}
    </>
  );
}

function Bolt({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.legL : rig.legR} position={[side * 0.15, -0.42, 0]}>
          <Box w={0.16} h={0.4} d={0.18} c="#5a6573" p={[0, -0.2, 0]} />
          <Cyl rt={0.07} rb={0.07} h={0.18} c="#3e4855" p={[0, -0.2, 0]} r={[0, 0, Math.PI / 2]} />
          <Box w={0.2} h={0.1} d={0.3} c="#2c3440" p={[0, -0.43, -0.04]} />
        </group>
      ))}
      <Box w={0.64} h={0.62} d={0.42} c="#9fb4c7" p={[0, -0.08, 0]} />
      {/* Chest panel in the player's colour, blinky lights, a speaker grille and rivets. */}
      <Box w={0.34} h={0.24} d={0.04} c={accent} p={[0, -0.02, -0.22]} />
      <Rivets w={0.3} h={0.2} z={-0.245} y={-0.02} />
      <Ball r={0.03} c="#ff4d4d" e="#ff2020" p={[-0.2, 0.15, -0.22]} />
      <Ball r={0.03} c="#4dff88" e="#20ff60" p={[-0.12, 0.15, -0.22]} />
      <Ball r={0.03} c="#ffd34d" e="#ffb020" p={[-0.04, 0.15, -0.22]} />
      {[-0.22, -0.26, -0.3].map((y) => (
        <Box key={y} w={0.22} h={0.015} d={0.02} c="#5a6573" p={[0, y, -0.215]} />
      ))}
      <Rivets w={0.58} h={0.56} z={-0.215} y={-0.08} />
      {/* A dent, a patch and a wind-up key on the back. */}
      <Ball r={0.07} c="#8ea2b5" p={[0.2, -0.25, -0.2]} s={[1, 1, 0.3]} />
      <Box w={0.12} h={0.1} d={0.01} c="#b5c4d2" p={[-0.2, -0.28, -0.214]} r={[0, 0, 0.2]} />
      <group position={[0, 0.0, 0.22]}>
        <Cyl rt={0.02} rb={0.02} h={0.1} c="#c9a24a" r={[Math.PI / 2, 0, 0]} p={[0, 0, 0.05]} />
        <Box w={0.2} h={0.08} d={0.02} c="#d8b45a" p={[0, 0, 0.1]} />
      </group>
      <Cyl rt={0.08} rb={0.1} h={0.1} c="#5a6573" p={[0, 0.27, 0]} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.38, 0.14, 0]}>
          <Ball r={0.07} c="#5a6573" />
          <Cyl rt={0.06} rb={0.06} h={0.42} c="#5a6573" p={[0, -0.21, 0]} />
          <Box w={0.14} h={0.12} d={0.08} c="#2c3440" p={[0, -0.44, 0]} />
          <Box w={0.04} h={0.08} d={0.06} c="#2c3440" p={[0.05, -0.52, 0]} />
          <Box w={0.04} h={0.08} d={0.06} c="#2c3440" p={[-0.05, -0.52, 0]} />
        </group>
      ))}
      <group ref={rig.head} position={[0, 0.52, 0]}>
        <Box w={0.46} h={0.38} d={0.4} c="#b9cad9" />
        <Box w={0.38} h={0.14} d={0.03} c="#2c3440" p={[0, 0.03, -0.2]} />
        <Box w={0.36} h={0.1} d={0.04} c="#0d2b3a" e="#28e0ff" p={[0, 0.03, -0.21]} />
        {/* Little mouth grille. */}
        {[-0.06, -0.02, 0.02, 0.06].map((x) => (
          <Box key={x} w={0.02} h={0.05} d={0.02} c="#5a6573" p={[x, -0.11, -0.205]} />
        ))}
        <Rivets w={0.4} h={0.32} z={-0.205} />
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.26, 0, 0]}>
            <Cyl rt={0.07} rb={0.07} h={0.06} c="#5a6573" r={[0, 0, Math.PI / 2]} />
            <Box w={0.065} h={0.012} d={0.08} c="#2c3440" p={[side * 0.03, 0, 0]} r={[0.6, 0, 0]} />
          </group>
        ))}
        <group ref={rig.spin} position={[0.1, 0.19, 0]}>
          <Cyl rt={0.012} rb={0.012} h={0.26} c="#2c3440" p={[0, 0.13, 0]} />
          <Ball r={0.045} c="#ff4d4d" e="#ff3030" p={[0, 0.28, 0]} />
        </group>
        <HeadGear hat={hat} face={face} fit={BOLT_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={BOLT_FIT} accent={accent} />
    </>
  );
}

// ------------------------------------------------------------------ Nana

const NANA_FIT: Fit = {
  hatY: 0.28,
  eye: [0.0, -0.27, 0.1, 0.065],
  nose: [-0.05, -0.22],
  mouth: [-0.07, -0.24],
  neck: [0.3, -0.03, 0.15],
  waist: [-0.2, -0.08, 0.29],
};

/** Nana's body: balls along a forward-bowing arc, from the bottom tip up to the head. */
const BANANA: { r: number; p: V3 }[] = [];
for (let i = 0; i <= 22; i++) {
  const t = i / 22;
  const y = -0.66 + t * 1.12;
  const z = 0.16 - Math.sin(t * Math.PI) * 0.2 - t * 0.12;
  const r = 0.1 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.17 + t * 0.04;
  BANANA.push({ r, p: [0, y, z] });
}
/** Brown ripeness speckles on the peel. */
const SPECKLES: V3[] = [];
for (let i = 0; i < 9; i++) {
  const b = BANANA[3 + ((i * 5) % 15)]!;
  const a = -1.2 + ((i * 1.7) % 2.4);
  SPECKLES.push([Math.sin(a) * b.r, b.p[1] + (i % 3) * 0.02, b.p[2] - Math.cos(a) * b.r * 0.98]);
}

function Nana({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      <Leg x={-0.12} legRef={rig.legL} c="#3b2a1d" foot={accent} len={0.36} />
      <Leg x={0.12} legRef={rig.legR} c="#3b2a1d" foot={accent} len={0.36} />
      {/* One long curved banana: overlapping balls along an arc, fat in the middle. */}
      {BANANA.map((b, i) => (
        <Ball key={i} r={b.r} c="#ffd93b" p={b.p} />
      ))}
      {/* Peel ridges down the front and ripeness speckles. */}
      {[-1, 1].map((side) => (
        <Box key={side} w={0.012} h={0.7} d={0.012} c="#e6b822" p={[side * 0.17, -0.15, -0.24]} r={[0.12, 0, 0]} />
      ))}
      {SPECKLES.map((p, i) => (
        <Ball key={i} r={0.016 + (i % 3) * 0.006} c="#7a5a2a" p={p} s={[1, 1, 0.35]} />
      ))}
      <Cone r={0.07} h={0.16} c="#6b4a2b" p={[0, -0.72, 0.16]} rot={[Math.PI - 0.5, 0, 0]} />
      <Arm x={-0.3} y={0.05} armRef={rig.armL} c="#3b2a1d" hand="#ffffff" len={0.36} />
      <Arm x={0.3} y={0.05} armRef={rig.armR} c="#3b2a1d" hand="#ffffff" len={0.36} />
      <group ref={rig.head} position={[0, 0.42, 0.02]}>
        <Ball r={0.17} c="#ffd93b" p={[0, 0.06, 0.02]} />
        <Cyl rt={0.05} rb={0.09} h={0.2} c="#ffd93b" p={[0, 0.24, 0.06]} r={[0.4, 0, 0]} />
        <Cyl rt={0.05} rb={0.05} h={0.07} c="#6b4a2b" p={[0, 0.36, 0.11]} r={[0.4, 0, 0]} />
        <Eye p={[-0.1, 0.0, -0.2]} r={0.065} iris="#3b6fd1" />
        <Eye p={[0.1, 0.0, -0.2]} r={0.065} iris="#3b6fd1" />
        <Curve r={0.06} p={[0, -0.09, -0.23]} t={0.012} c="#3b2a1d" />
        <Ball r={0.035} c="#ffab6b" p={[-0.16, -0.06, -0.15]} s={[1, 0.7, 0.4]} />
        <Ball r={0.035} c="#ffab6b" p={[0.16, -0.06, -0.15]} s={[1, 0.7, 0.4]} />
        <HeadGear hat={hat} face={face} fit={NANA_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={NANA_FIT} accent={accent} />
    </>
  );
}

// ------------------------------------------------------------------ Sir Dent

const SIRDENT_FIT: Fit = {
  hatY: 0.21,
  eye: [0.03, -0.29, 0.09, 0.06],
  nose: [-0.05, -0.27],
  mouth: [-0.1, -0.27],
  neck: [0.24, 0, 0.21],
  waist: [-0.3, 0, 0.35],
};

function SirDent({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      <Leg x={-0.14} legRef={rig.legL} c="#8f99a6" foot="#5d6672" />
      <Leg x={0.14} legRef={rig.legR} c="#8f99a6" foot="#5d6672" />
      <Cyl rt={0.3} rb={0.34} h={0.62} c="#b8c0cc" p={[0, -0.1, 0]} seg={10} />
      {/* A belt with a big buckle. */}
      <Cyl rt={0.335} rb={0.34} h={0.06} c="#6b4a2b" p={[0, -0.32, 0]} seg={10} />
      <Box w={0.08} h={0.07} d={0.02} c="#e0b440" p={[0, -0.32, -0.34]} />
      {/* Tabard in the player's colour, with a wonky cross. */}
      <Box w={0.42} h={0.6} d={0.04} c={accent} p={[0, -0.12, -0.31]} />
      <Box w={0.06} h={0.3} d={0.02} c="#fff3d6" p={[0, -0.08, -0.34]} r={[0, 0, 0.08]} />
      <Box w={0.22} h={0.06} d={0.02} c="#fff3d6" p={[0, -0.02, -0.34]} r={[0, 0, 0.08]} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.34, 0.2, 0]}>
          <Ball r={0.13} c="#a3acb8" />
          <Ring r={0.11} t={0.015} c="#7d8794" rot={[Math.PI / 2, 0, 0]} p={[0, 0.04, 0]} />
        </group>
      ))}
      <Arm x={-0.38} y={0.16} armRef={rig.armL} c="#8f99a6" hand="#5d6672" />
      <Arm x={0.38} y={0.16} armRef={rig.armR} c="#8f99a6" hand="#5d6672" />
      <group ref={rig.head} position={[0, 0.5, 0]}>
        {/* The bucket helmet, slightly dented and slightly crooked, handle and all. */}
        <group rotation={[0, 0, 0.08]}>
          <Cyl rt={0.22} rb={0.27} h={0.42} c="#c7ced8" seg={14} />
          {[-0.12, 0.12].map((y) => (
            <Cyl key={y} rt={0.245 - y * 0.25} rb={0.25 - y * 0.25} h={0.02} c="#a9b2be" p={[0, y, 0]} seg={14} />
          ))}
          <Box w={0.3} h={0.04} d={0.05} c="#1b1f2a" p={[0, 0.03, -0.25]} />
          <Box w={0.04} h={0.16} d={0.05} c="#1b1f2a" p={[0, -0.05, -0.25]} />
          {/* Breathing holes. */}
          {[-0.08, -0.04, 0.04, 0.08].map((x) => (
            <Ball key={x} r={0.012} c="#1b1f2a" p={[x, -0.12, -0.255]} />
          ))}
          <Ball r={0.06} c="#9aa3af" p={[0.18, 0.1, -0.14]} s={[1, 1, 0.4]} />
          <Cyl rt={0.23} rb={0.23} h={0.03} c="#9aa3af" p={[0, 0.2, 0]} seg={14} />
          <Ring r={0.25} t={0.012} c="#8a929e" arc={Math.PI} p={[0, 0.02, 0]} rot={[0, 0, 0]} />
          {/* Plume, also the player's colour. */}
          {hat === 'none' && (
            <group position={[0, 0.22, 0.05]}>
              <Ball r={0.09} c={accent} p={[0, 0.06, 0]} f />
              <Ball r={0.08} c={accent} p={[0, 0.12, 0.1]} f />
              <Ball r={0.07} c={accent} p={[0, 0.12, 0.2]} f />
              <Ball r={0.05} c={accent} p={[0, 0.08, 0.28]} f />
            </group>
          )}
          <HeadGear hat={hat} face={face} fit={SIRDENT_FIT} accent={accent} rig={rig} />
        </group>
      </group>
      <BodyGear outfit={outfit} fit={SIRDENT_FIT} accent={accent} />
    </>
  );
}

// ------------------------------------------------------------------ Zib

const ZIB_FIT: Fit = {
  hatY: 0.27,
  eye: [0.03, -0.44, 0, 0.15],
  nose: [-0.08, -0.33],
  mouth: [-0.13, -0.3],
  neck: [0.12, 0, 0.1],
  waist: [-0.3, 0, 0.34],
};

function Zib({ rig, accent, hat, face, outfit }: ModelProps) {
  return (
    <>
      <Leg x={-0.13} legRef={rig.legL} c="#6ccf72" foot="#3e8a44" len={0.38} />
      <Leg x={0.13} legRef={rig.legR} c="#6ccf72" foot="#3e8a44" len={0.38} />
      <Ball r={0.3} c="#7ee081" p={[0, -0.25, 0]} s={[1, 1.15, 0.95]} />
      {/* Tourist shirt in the player's colour, with flowers, a collar and buttons. */}
      <Cyl rt={0.26} rb={0.33} h={0.36} c={accent} p={[0, -0.12, 0]} seg={20} />
      {[
        [-0.14, -0.05, -0.27],
        [0.1, -0.18, -0.29],
        [0.18, 0.02, -0.23],
        [-0.2, -0.22, -0.25],
      ].map((p, i) => (
        <group key={i} position={p as V3}>
          {[0, 1, 2, 3, 4].map((k) => (
            <Ball key={k} r={0.022} c="#fff3d6" p={[Math.sin(k * 1.26) * 0.025, Math.cos(k * 1.26) * 0.025, 0]} s={[1, 1, 0.4]} />
          ))}
          <Ball r={0.015} c="#ffd34d" p={[0, 0, -0.005]} />
        </group>
      ))}
      {[0.02, -0.08, -0.18].map((y) => (
        <Ball key={y} r={0.015} c="#ffffff" p={[0.02, y, -0.29 - y * 0.08]} />
      ))}
      <Cone r={0.08} h={0.08} c={accent} p={[-0.07, 0.07, -0.19]} rot={[-1.3, 0, 0.4]} seg={3} />
      <Cone r={0.08} h={0.08} c={accent} p={[0.07, 0.07, -0.19]} rot={[-1.3, 0, -0.4]} seg={3} />
      {/* The camera on a strap, for holiday snaps. */}
      <Ring r={0.22} t={0.01} c="#2a2a30" rot={[Math.PI / 2 + 0.6, 0, 0]} p={[0, 0.0, -0.04]} />
      <group position={[0, -0.2, -0.34]}>
        <Box w={0.14} h={0.09} d={0.05} c="#2a2a30" />
        <Cyl rt={0.03} rb={0.03} h={0.04} c="#15161c" r={[Math.PI / 2, 0, 0]} p={[0, 0, -0.04]} />
        <Glint r={0.01} p={[0.01, 0.01, -0.062]} />
        <Box w={0.03} h={0.015} d={0.02} c="#c9ccd1" p={[0.045, 0.05, 0]} />
      </group>
      <Arm x={-0.32} y={0.0} armRef={rig.armL} c="#6ccf72" hand="#7ee081" len={0.4} />
      <Arm x={0.32} y={0.0} armRef={rig.armR} c="#6ccf72" hand="#7ee081" len={0.4} />
      <Cyl rt={0.07} rb={0.09} h={0.16} c="#6ccf72" p={[0, 0.12, 0]} />
      <group ref={rig.head} position={[0, 0.48, 0]}>
        <Ball r={0.32} c="#7ee081" s={[1.1, 0.9, 1]} />
        {/* Darker skin spots. */}
        {[
          [-0.24, 0.12, -0.12],
          [0.27, 0.05, -0.06],
          [0.12, 0.22, 0.1],
          [-0.18, -0.08, 0.2],
        ].map((p, i) => (
          <Ball key={i} r={0.035} c="#5fbf65" p={p as V3} s={[1, 1, 0.4]} rot={[0, Math.atan2(p[0]!, p[2]!), 0]} />
        ))}
        {/* One big eye with a lid. */}
        <Eye p={[0, 0.03, -0.22]} r={0.15} iris="#b04ad6" ir={0.6} lid={0.08} lidC="#6ccf72" />
        <Curve r={0.07} p={[0, -0.15, -0.27]} t={0.012} c="#2f5c33" />
        <group ref={rig.spin}>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.14, 0.24, 0]} rotation={[0, 0, -side * 0.35]}>
              <Cyl rt={0.015} rb={0.015} h={0.26} c="#6ccf72" p={[0, 0.13, 0]} />
              <Ball r={0.05} c="#ff7ae0" e="#ff40c0" p={[0, 0.28, 0]} />
            </group>
          ))}
        </group>
        <HeadGear hat={hat} face={face} fit={ZIB_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={ZIB_FIT} accent={accent} />
    </>
  );
}

// ------------------------------------------------------------------ Spike

const SPIKE_FIT: Fit = {
  hatY: 0.26,
  eye: [0.05, -0.28, 0.09, 0.06],
  nose: [-0.04, -0.27],
  mouth: [-0.09, -0.26],
  neck: [0.22, 0, 0.3],
  waist: [-0.36, 0, 0.31],
};

/** Cactus spikes: little cones poking out, at a few fixed spots. */
const SPIKES: { p: V3; r: V3 }[] = [];
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2 + (i % 2) * 0.3;
  const y = -0.45 + (i % 5) * 0.2;
  SPIKES.push({ p: [Math.sin(a) * 0.31, y, Math.cos(a) * 0.31], r: [Math.cos(a) * 1.57, 0, -Math.sin(a) * 1.57] });
}

function Spike({ rig, accent, hat, face, outfit }: ModelProps) {
  // Picked shades or heart specs replace the built-in sunglasses, and then you see its eyes.
  const ownShades = face !== 'shades' && face !== 'hearts';
  return (
    <>
      <Leg x={-0.13} legRef={rig.legL} c="#2f7d3a" foot="#7a4a2a" len={0.3} />
      <Leg x={0.13} legRef={rig.legR} c="#2f7d3a" foot="#7a4a2a" len={0.3} />
      <mesh position={[0, -0.05, 0]} castShadow>
        <capsuleGeometry args={[0.3, 0.6, 8, 20]} />
        <Toon color="#3fa34d" />
      </mesh>
      {/* Ribs running up the body. */}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return <Ball key={i} r={0.06} c="#4bb55a" p={[Math.sin(a) * 0.27, -0.05, Math.cos(a) * 0.27]} s={[1, 9, 1]} />;
      })}
      {SPIKES.map((s, i) => (
        <Cone key={i} r={0.025} h={0.1} c="#e8f5c8" p={s.p} rot={s.r} seg={5} />
      ))}
      <Scarf y={0.22} r={0.29} accent={accent} />
      {/* Cactus arms, bent up. */}
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? rig.armL : rig.armR} position={[side * 0.32, 0.0, 0]}>
          <Cyl rt={0.1} rb={0.1} h={0.2} c="#3fa34d" p={[side * 0.08, 0, 0]} r={[0, 0, Math.PI / 2]} />
          <mesh position={[side * 0.18, -0.12, 0]} castShadow>
            <capsuleGeometry args={[0.1, 0.18, 6, 14]} />
            <Toon color="#3fa34d" />
          </mesh>
          <Cone r={0.02} h={0.08} c="#e8f5c8" p={[side * 0.28, -0.1, 0]} rot={[0, 0, -side * 1.57]} seg={5} />
        </group>
      ))}
      <group ref={rig.head} position={[0, 0.45, 0]}>
        <Ball r={0.27} c="#3fa34d" />
        {[0, 1, 2, 3].map((i) => (
          <Cone key={i} r={0.02} h={0.08} c="#e8f5c8" p={[Math.sin(i * 1.57 + 0.8) * 0.26, 0.08, Math.cos(i * 1.57 + 0.8) * 0.26]} rot={[Math.cos(i * 1.57 + 0.8) * 1.4, 0, -Math.sin(i * 1.57 + 0.8) * 1.4]} seg={5} />
        ))}
        {ownShades ? (
          <>
            {/* Too-cool sunglasses. */}
            <Box w={0.16} h={0.09} d={0.04} c="#111318" p={[-0.09, 0.05, -0.25]} />
            <Box w={0.16} h={0.09} d={0.04} c="#111318" p={[0.09, 0.05, -0.25]} />
            <Box w={0.38} h={0.025} d={0.03} c="#111318" p={[0, 0.08, -0.24]} />
            <Box w={0.03} h={0.07} d={0.005} c="#ffffff" p={[-0.12, 0.05, -0.272]} r={[0, 0, -0.5]} />
          </>
        ) : (
          <>
            <Eye p={[-0.09, 0.05, -0.2]} r={0.06} />
            <Eye p={[0.09, 0.05, -0.2]} r={0.06} />
          </>
        )}
        <Box w={0.1} h={0.025} d={0.02} c="#1d4f25" p={[0.04, -0.1, -0.25]} r={[0, 0, -0.2]} />
        {hat === 'none' && (
          <group position={[0, 0.27, 0]}>
            <Ball r={0.06} c="#ffd34d" />
            {[0, 1, 2, 3, 4].map((i) => (
              <Ball key={i} r={0.06} c="#ff7aa8" p={[Math.sin(i * 1.26) * 0.08, 0, Math.cos(i * 1.26) * 0.08]} s={[1, 0.5, 1]} />
            ))}
          </group>
        )}
        <HeadGear hat={hat} face={face} fit={SPIKE_FIT} accent={accent} rig={rig} />
      </group>
      <BodyGear outfit={outfit} fit={SPIKE_FIT} accent={accent} />
    </>
  );
}

// ------------------------------------------------------------------ all of them

const MODELS: Record<CharacterId, (p: ModelProps) => ReactNode> = {
  clucky: Clucky,
  bolt: Bolt,
  nana: Nana,
  sirdent: SirDent,
  zib: Zib,
  spike: Spike,
  pugsy: Pugsy,
  noodle: Noodle,
  mitts: Mitts,
  dumpling: Dumpling,
  meowl: Meowl,
  pidge: Pidge,
  drcoo: DrCoo,
  hoss: Hoss,
  gerald: Gerald,
  purrcival: Purrcival,
  lumpy: Lumpy,
  stripes: Stripes,
};

export function CharacterModel({ character, ...props }: ModelProps & { character: CharacterId }) {
  const Model = MODELS[character] ?? Clucky;
  return <Model {...props} />;
}
