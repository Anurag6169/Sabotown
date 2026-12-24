import { useFrame } from '@react-three/fiber';
import type { ReactNode } from 'react';
import * as THREE from 'three';
import { RAINBOW, stepProjectile, weaponOf, type Projectile, type ProjectileWeapon, type WeaponId } from '@sabotown/shared';
import { net } from '../net/connection';
import { useGame, type ScreenFx } from '../stores/game';
import { now } from '../systems/time';
import { Toon } from '../scene/toon';
import { celFxMaterial, puffGeometry } from '../scene/fx';
import { heldTip, noteAim } from './player/heldTips';

// Everything thrown or lobbed, drawn on the client (docs/features/weapons/design.md): eggs,
// rainbow water bombs, bajra grains, swords, snot, ears, syringes, camera flashes and
// cigarettes. The server decides every hit; clients fly their own copy of each projectile from
// its launch message, and the shooter starts theirs at once (a guess the server's launch then
// claims). Impacts come from the server's splat message: a decal on walls and floors, a chick
// for eggs on the floor, swords and syringes left stuck where they land, smoke clouds, bursts on
// players, and an effect on the screen of whoever was struck.
// Everything is pooled: no mounting per shot (r3f-conventions).

type ProjectileId = 'chickenGun' | 'lollipop' | 'bajra' | 'sword' | 'snot' | 'ears' | 'syringe' | 'phone' | 'cigarette';

/** Slots per kind of projectile: enough for a few players firing at once. */
const POOL: Record<ProjectileId, number> = {
  chickenGun: 24,
  lollipop: 20,
  bajra: 40,
  sword: 4,
  snot: 14,
  ears: 8,
  syringe: 16,
  phone: 8,
  cigarette: 8,
};
const SPLAT_POOL = 24;
const PAINT_POOL = 24;
const CHICK_POOL = 8;
const BURST_POOL = 12;
const STUCK_POOL = 8;
const SMOKE_POOL = 6;
const SPLAT_S = 5;
const CHICK_S = 2.6;
const BURST_S = 0.35;
const STUCK_S = 5;
/** How long a cigarette's smoke cloud hangs in the air, s. */
export const SMOKE_CLOUD_S = 4.5;
/** A local projectile nobody claimed or splatted is dropped after this long, s. */
const ORPHAN_S = 4;

/** How long each screen effect lasts on the victim, s. */
export const SCREEN_FX_S: Record<ScreenFx['kind'], number> = {
  yolk: 1.5,
  paint: 1.6,
  snot: 2.2,
  flash: 1.1,
  dizzy: 1.6,
  smoke: 2.5,
};

const SNOT = '#8fd14f';

interface Slot {
  active: boolean;
  /** Server id; 0 while it is the shooter's own guess not yet claimed by a launch message. */
  id: number;
  mine: boolean;
  /** Flew into something locally; hidden, waiting for the server's splat. */
  landed: boolean;
  proj: Projectile;
  bornAt: number;
  spin: number;
  mesh: THREE.Group | null;
  /** Tinted parts (the water bomb's colour). */
  tint: THREE.MeshToonMaterial | null;
  /**
   * Drawn offset from the simulated path at launch: the projectile starts at the thrower's held
   * item (player/heldTips) and blends onto its real path over LAUNCH_BLEND_S. Visual only.
   */
  off: THREE.Vector3;
  /** 0: offset not taken yet; 1: blending; 2: done (or no tip). */
  blend: number;
}

/** How long a projectile takes to slide from the hand onto its simulated path, s. */
const LAUNCH_BLEND_S = 0.11;

interface FxSlot {
  until: number;
  start: number;
  mesh: THREE.Group | null;
  dx: number;
  dz: number;
  tint: THREE.MeshBasicMaterial[];
  kind: string;
}

const KINDS = Object.keys(POOL) as ProjectileId[];
const slots = Object.fromEntries(
  KINDS.map((k) => [
    k,
    Array.from({ length: POOL[k] }, (): Slot => ({
      active: false,
      id: 0,
      mine: false,
      landed: false,
      proj: { id: 0, ownerId: '', weaponId: k, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0 },
      bornAt: 0,
      spin: 0,
      mesh: null,
      tint: null,
      off: new THREE.Vector3(),
      blend: 0,
    })),
  ]),
) as Record<ProjectileId, Slot[]>;
const allSlots = () => KINDS.flatMap((k) => slots[k]);

const fx = (n: number): FxSlot[] => Array.from({ length: n }, () => ({ until: 0, start: 0, mesh: null, dx: 0, dz: 0, tint: [], kind: '' }));
const splats = fx(SPLAT_POOL);
const paints = fx(PAINT_POOL);
const chicks = fx(CHICK_POOL);
const bursts = fx(BURST_POOL);
const stuck = fx(STUCK_POOL);
const smokes = fx(SMOKE_POOL);
/** A smoke cloud's puffs: x, y, z, radius. */
const SMOKE_PUFFS = [
  [0, 0.3, 0, 0.7],
  [0.6, 0.2, 0.2, 0.55],
  [-0.5, 0.25, -0.3, 0.6],
  [0.1, 0.8, -0.2, 0.5],
  [-0.2, 0.15, 0.6, 0.5],
  [0.3, 0.6, -0.6, 0.45],
] as const;
/** Cel smoke (scene/fx.tsx): pale lit tops, cool grey shade; it breaks up instead of fading. */
const smokeFx = smokes.map(() => SMOKE_PUFFS.map((_, k) => celFxMaterial(k % 2 ? '#d9d9e0' : '#ececf0', '#9a9cab')));
const cursor = new Map<unknown, number>();

function take<T>(pool: T[]): T {
  const i = cursor.get(pool) ?? 0;
  cursor.set(pool, (i + 1) % pool.length);
  return pool[i % pool.length]!;
}

const isProjectileId = (w: string): w is ProjectileId => Object.prototype.hasOwnProperty.call(POOL, w);
/** A water bomb's colour: the next colour of the rainbow per projectile. */
const rainbow = (id: number) => RAINBOW[((id % RAINBOW.length) + RAINBOW.length) % RAINBOW.length]!;
let localColour = 0;

function launch(id: number, ownerId: string, weaponId: WeaponId, p: readonly number[], v: readonly number[], mine: boolean) {
  if (!isProjectileId(weaponId)) return;
  const e = take(slots[weaponId]);
  e.active = true;
  e.id = id;
  e.mine = mine;
  e.landed = false;
  e.bornAt = now();
  e.spin = Math.random() * Math.PI * 2;
  e.blend = 0;
  if (!mine || id === 0) noteAim(ownerId, v[0] ?? 0, v[1] ?? 0, v[2] ?? -1);
  Object.assign(e.proj, { id, ownerId, weaponId, x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], age: 0 });
  e.tint?.color.set(rainbow(id || localColour++));
  if (e.mesh) {
    e.mesh.visible = true;
    e.mesh.position.set(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0);
  }
}

/** The shooter's own projectile, launched the moment they fire. */
export function launchLocalProjectile(ownerId: string, weaponId: WeaponId, p: readonly number[], v: readonly number[]): void {
  launch(0, ownerId, weaponId, p, v, true);
}

/** The server launched a projectile: fly a copy, or claim our own guess for it. */
export function onLaunchMessage(m: { id: number; by: string; w: WeaponId; p: number[]; v: number[] }, myId: string): void {
  if (m.by === myId && isProjectileId(m.w)) {
    const guess = oldestUnclaimed(m.w);
    if (guess) {
      guess.id = m.id;
      guess.tint?.color.set(rainbow(m.id));
      return;
    }
  }
  launch(m.id, m.by, m.w, m.p, m.v, m.by === myId);
}

function oldestUnclaimed(w: ProjectileId): Slot | null {
  let best: Slot | null = null;
  for (const e of slots[w]) if (e.active && e.mine && e.id === 0 && (!best || e.bornAt < best.bornAt)) best = e;
  return best;
}

const _n = new THREE.Vector3();
const _t = new THREE.Vector3();

/** Lays a flat decal on a surface. */
function decal(pool: FxSlot[], x: number, y: number, z: number, nx: number, ny: number, nz: number, colour?: string): FxSlot {
  const s = take(pool);
  const t = now();
  s.start = t;
  s.until = t + SPLAT_S;
  if (colour) for (const m of s.tint) m.color.set(colour);
  if (s.mesh) {
    _n.set(nx, ny, nz);
    s.mesh.position.set(x, y, z).addScaledVector(_n, 0.02);
    _t.copy(s.mesh.position).add(_n);
    s.mesh.lookAt(_t);
    s.mesh.rotateZ(Math.random() * Math.PI * 2);
  }
  return s;
}

function burst(x: number, y: number, z: number, colour: string, size = 1) {
  const b = take(bursts);
  const t = now();
  b.start = t;
  b.until = t + BURST_S;
  b.dx = size;
  for (const m of b.tint) m.color.set(colour);
  b.mesh?.position.set(x, y, z);
}

/** The server's impact: remove the projectile and play what it does to what it struck. */
export function onSplatMessage(m: { id: number; by: string; w?: WeaponId; p: number[]; n: number[]; hit: string }, myId: string): void {
  const w = (m.w && isProjectileId(m.w) ? m.w : null) ?? 'chickenGun';
  let slot = slots[w].find((e) => e.active && e.id === m.id) ?? null;
  if (!slot && m.by === myId) slot = oldestUnclaimed(w);
  const vel = slot ? _t.set(slot.proj.vx, slot.proj.vy, slot.proj.vz).clone() : null;
  if (slot) {
    slot.active = false;
    if (slot.mesh) slot.mesh.visible = false;
  }
  const [x = 0, y = 0, z = 0] = m.p;
  const [nx = 0, ny = 0, nz = 0] = m.n;
  const t = now();
  const colour = w === 'lollipop' ? rainbow(m.id) : w === 'snot' ? SNOT : w === 'phone' ? '#ffffff' : w === 'cigarette' ? '#9a9aa2' : w === 'bajra' ? '#a8905e' : '#ffb703';
  const weapon = weaponOf(w) as ProjectileWeapon;

  // Cigarettes burst into smoke wherever they land.
  if (w === 'cigarette') {
    const c = take(smokes);
    c.start = t;
    c.until = t + SMOKE_CLOUD_S;
    c.mesh?.position.set(x, y, z);
  }
  if (w === 'phone') burst(x, y, z, '#ffffff', 2.4);

  if (m.hit) {
    burst(x, y, z, colour, w === 'bajra' ? 0.25 : 1);
    if (m.hit === myId && weapon.screen) {
      useGame.getState().set({ screenFx: { kind: weapon.screen, colour, at: t }, ...(weapon.screen === 'yolk' ? { yolkedAt: t } : {}) });
    }
    return;
  }
  if (nx === 0 && ny === 0 && nz === 0) return; // popped in mid-air
  switch (w) {
    case 'chickenGun':
      decal(splats, x, y, z, nx, ny, nz);
      if (ny > 0.7) hatch(x, y, z);
      break;
    case 'lollipop':
    case 'snot':
      decal(paints, x, y, z, nx, ny, nz, colour);
      break;
    case 'sword':
    case 'syringe': {
      // Left stuck where it landed, at the angle it flew in.
      const s = take(stuck);
      s.start = t;
      s.until = t + STUCK_S;
      s.kind = w;
      if (s.mesh) {
        s.mesh.position.set(x, y, z);
        if (vel && vel.lengthSq() > 1e-6) s.mesh.lookAt(_n.set(x, y, z).add(vel));
        for (const child of s.mesh.children) child.visible = child.name === w;
      }
      break;
    }
    default:
      burst(x, y, z, colour, w === 'bajra' ? 0.2 : 0.8);
  }
}

function hatch(x: number, y: number, z: number) {
  const c = take(chicks);
  const t = now();
  c.start = t;
  c.until = t + CHICK_S;
  const a = Math.random() * Math.PI * 2;
  c.dx = Math.sin(a);
  c.dz = Math.cos(a);
  if (c.mesh) {
    c.mesh.position.set(x, y, z);
    c.mesh.rotation.set(0, a + Math.PI, 0);
  }
}

/** Everything off (between fights, leaving a room). */
export function clearProjectiles(): void {
  for (const e of allSlots()) {
    e.active = false;
    if (e.mesh) e.mesh.visible = false;
  }
  for (const s of [...splats, ...paints, ...chicks, ...bursts, ...stuck, ...smokes]) {
    s.until = 0;
    if (s.mesh) s.mesh.visible = false;
  }
}

const NO_TARGETS: never[] = [];
const _tip = { x: 0, y: 0, z: 0 };
const _v = new THREE.Vector3();

/** How each kind tumbles in flight. */
function pose(e: Slot, dt: number) {
  const m = e.mesh!;
  const w = e.proj.weaponId as ProjectileId;
  _v.set(e.proj.vx, e.proj.vy, e.proj.vz);
  switch (w) {
    case 'sword':
    case 'ears':
      // End over end, around the axis across the flight.
      e.spin += dt * (w === 'sword' ? 18 : 12);
      m.lookAt(_t.copy(m.position).add(_v.setY(0)));
      m.rotateX(e.spin);
      break;
    case 'syringe':
    case 'cigarette':
      // Point along the flight.
      m.lookAt(_t.copy(m.position).add(_v));
      if (w === 'cigarette') m.rotateZ((e.spin += dt * 8));
      break;
    case 'snot': {
      // Wobble like jelly.
      e.spin += dt * 20;
      const k = Math.sin(e.spin) * 0.15;
      m.scale.set(1 + k, 1 - k, 1 + k);
      break;
    }
    case 'phone':
      m.scale.setScalar(1 + Math.sin((e.spin += dt * 40)) * 0.15);
      break;
    default:
      e.spin += dt * 14;
      m.rotation.set(e.spin, e.spin * 0.6, 0);
  }
}

export function Projectiles() {
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = now();
    const sim = net.sim;
    if (useGame.getState().phase !== 'fight') {
      if (allSlots().some((e) => e.active)) clearProjectiles();
    }
    for (const e of allSlots()) {
      if (!e.active || !e.mesh) continue;
      if (t - e.bornAt > ORPHAN_S) {
        e.active = false;
        e.mesh.visible = false;
        continue;
      }
      if (e.landed || !sim) continue;
      // Walls and floors stop the drawn projectile at once; players only when the server says so.
      const hit = stepProjectile(sim, e.proj, weaponOf(e.proj.weaponId) as ProjectileWeapon, dt, NO_TARGETS);
      e.mesh.position.set(e.proj.x, e.proj.y, e.proj.z);
      if (e.blend === 0) {
        // First frame: leave from the item in the thrower's hand, as drawn this frame.
        e.blend = heldTip(e.proj.ownerId, _tip) ? 1 : 2;
        if (e.blend === 1) e.off.set(_tip.x - e.proj.x, _tip.y - e.proj.y, _tip.z - e.proj.z);
        if (e.off.lengthSq() > 9) e.blend = 2; // too far to be the same throw
      }
      if (e.blend === 1) {
        const u = (t - e.bornAt) / LAUNCH_BLEND_S;
        if (u >= 1) e.blend = 2;
        else {
          const k = 1 - u * u * (3 - 2 * u);
          e.mesh.position.addScaledVector(e.off, k);
        }
      }
      pose(e, dt);
      if (hit) {
        e.landed = true;
        e.mesh.visible = false;
      }
    }
    for (const s of [...splats, ...paints]) {
      if (!s.mesh) continue;
      s.mesh.visible = t < s.until;
      if (!s.mesh.visible) continue;
      const grow = Math.min(1, (t - s.start) / 0.08);
      const fade = Math.min(1, (s.until - t) / 0.6);
      s.mesh.scale.setScalar(grow * fade);
    }
    for (const c of chicks) {
      if (!c.mesh) continue;
      c.mesh.visible = t < c.until;
      if (!c.mesh.visible) continue;
      const age = t - c.start;
      // Pop out of the egg, waddle off, then poof.
      const hatchK = Math.min(1, age / 0.25);
      c.mesh.scale.setScalar(hatchK * Math.min(1, (c.until - t) / 0.2));
      if (age > 0.3) {
        c.mesh.position.x += c.dx * 1.4 * dt;
        c.mesh.position.z += c.dz * 1.4 * dt;
      }
      const body = c.mesh.children[0];
      if (body) {
        body.position.y = Math.abs(Math.sin(age * 14)) * 0.06;
        body.rotation.z = Math.sin(age * 14) * 0.25;
      }
    }
    for (const b of bursts) {
      if (!b.mesh) continue;
      b.mesh.visible = t < b.until;
      if (!b.mesh.visible) continue;
      const k = (t - b.start) / BURST_S;
      b.mesh.scale.setScalar((0.3 + k * 1.2) * b.dx);
      b.mesh.rotation.y += dt * 6;
    }
    for (const s of stuck) {
      if (!s.mesh) continue;
      s.mesh.visible = t < s.until;
      if (!s.mesh.visible) continue;
      // A little wobble on landing, then still; shrink away at the end.
      const age = t - s.start;
      const wob = Math.exp(-age * 8) * Math.sin(age * 60) * 0.12;
      const inner = s.mesh.getObjectByName(s.kind);
      if (inner) inner.rotation.x = wob;
      s.mesh.scale.setScalar(Math.min(1, (s.until - t) / 0.3));
    }
    smokes.forEach((c, ci) => {
      if (!c.mesh) return;
      c.mesh.visible = t < c.until;
      if (!c.mesh.visible) return;
      // Billows out fast, drifts up, breaks away puff by puff.
      const age = t - c.start;
      const k = Math.min(1, age / 0.5);
      c.mesh.scale.setScalar(0.3 + k * 0.9 + age * 0.06);
      c.mesh.position.y += dt * 0.15;
      c.mesh.rotation.y += dt * 0.3;
      const fade = Math.min(1, (c.until - t) / 1.5);
      smokeFx[ci]!.forEach((m, k) => (m.uniforms.uProgress.value = THREE.MathUtils.clamp((1 - fade) * 1.25 - k * 0.04, 0, 1)));
    });
  });

  return (
    <>
      {KINDS.map((k) =>
        slots[k].map((e, i) => (
          <group key={`${k}${i}`} ref={(g) => void (e.mesh = g)} visible={false}>
            <ProjectileModel kind={k} slot={e} />
          </group>
        )),
      )}
      {splats.map((s, i) => (
        <group key={`s${i}`} ref={(g) => void (s.mesh = g)} visible={false}>
          <mesh scale={[1.15, 0.85, 1]}>
            <circleGeometry args={[0.42, 9]} />
            <meshBasicMaterial color="#fff8e6" polygonOffset polygonOffsetFactor={-2} />
          </mesh>
          <mesh position={[0.05, 0.03, 0.005]}>
            <circleGeometry args={[0.16, 16]} />
            <meshBasicMaterial color="#ffb703" polygonOffset polygonOffsetFactor={-3} />
          </mesh>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[Math.cos(k * 2.1) * 0.5, Math.sin(k * 2.1) * 0.42, 0]}>
              <circleGeometry args={[0.07, 7]} />
              <meshBasicMaterial color="#fff8e6" polygonOffset polygonOffsetFactor={-2} />
            </mesh>
          ))}
        </group>
      ))}
      {paints.map((s, i) => (
        <group key={`p${i}`} ref={(g) => void (s.mesh = g)} visible={false}>
          {[
            [0, 0, 0.36],
            [0.42, 0.1, 0.1],
            [-0.3, 0.3, 0.08],
            [-0.2, -0.38, 0.11],
            [0.25, -0.3, 0.06],
          ].map(([px, py, r], k) => (
            <mesh key={k} position={[px!, py!, 0]} scale={k === 0 ? [1.2, 0.9, 1] : 1}>
              <circleGeometry args={[r!, 14]} />
              <meshBasicMaterial ref={(m) => void (m && !s.tint.includes(m) && s.tint.push(m))} color="#ffffff" transparent opacity={0.85} polygonOffset polygonOffsetFactor={-2} />
            </mesh>
          ))}
        </group>
      ))}
      {chicks.map((c, i) => (
        <group key={`c${i}`} ref={(g) => void (c.mesh = g)} visible={false}>
          <Chick />
        </group>
      ))}
      {bursts.map((b, i) => (
        <group key={`b${i}`} ref={(g) => void (b.mesh = g)} visible={false}>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <mesh key={k} position={[Math.cos(k * 1.05) * 0.3, Math.sin(k * 2.3) * 0.15, Math.sin(k * 1.05) * 0.3]}>
              {/* Faceted shards: cel bursts are hard-edged, not round. */}
              <octahedronGeometry args={[k % 2 ? 0.08 : 0.11, 0]} />
              <meshBasicMaterial ref={(m) => void (m && !b.tint.includes(m) && b.tint.push(m))} color="#ffb703" />
            </mesh>
          ))}
        </group>
      ))}
      {stuck.map((s, i) => (
        <group key={`k${i}`} ref={(g) => void (s.mesh = g)} visible={false}>
          {/* Pushed back so the tip is buried in what it hit. */}
          <group name="sword" position={[0, 0, -0.25]}>
            <SwordModel />
          </group>
          <group name="syringe" position={[0, 0, -0.08]}>
            <SyringeModel />
          </group>
        </group>
      ))}
      {smokes.map((c, i) => (
        <group key={`m${i}`} ref={(g) => void (c.mesh = g)} visible={false}>
          {SMOKE_PUFFS.map(([px, py, pz, r], k) => (
            <mesh key={k} position={[px, py, pz]} scale={r} geometry={puffGeometry} material={smokeFx[i]![k]} />
          ))}
        </group>
      ))}
    </>
  );
}

// ------------------------------------------------------------------ models
// Thrown things point along +Z (Object3D.lookAt faces +Z at the target).

function ProjectileModel({ kind, slot }: { kind: ProjectileId; slot: Slot }): ReactNode {
  switch (kind) {
    case 'chickenGun':
      return (
        <mesh scale={[1, 1.3, 1]} castShadow>
          <sphereGeometry args={[0.12, 14, 10]} />
          <Toon color="#fff4dc" />
        </mesh>
      );
    case 'lollipop':
      // A wobbling water bomb in this shot's rainbow colour, with a shine.
      return (
        <>
          <mesh castShadow>
            <sphereGeometry args={[0.14, 16, 12]} />
            <meshToonMaterial ref={(m) => void (slot.tint = m)} color="#3aa0ff" transparent opacity={0.85} />
          </mesh>
          <mesh position={[0.05, 0.06, -0.08]}>
            <sphereGeometry args={[0.035, 8, 6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </>
      );
    case 'bajra':
      return (
        <mesh scale={[1, 0.8, 1.2]}>
          <sphereGeometry args={[0.035, 8, 6]} />
          <Toon color="#c9a24a" />
        </mesh>
      );
    case 'sword':
      return <SwordModel />;
    case 'snot':
      return (
        <>
          <mesh scale={[1, 0.85, 1.25]} castShadow>
            <sphereGeometry args={[0.11, 14, 10]} />
            <meshToonMaterial color={SNOT} transparent opacity={0.9} />
          </mesh>
          <mesh position={[0.03, 0.05, -0.05]}>
            <sphereGeometry args={[0.03, 8, 6]} />
            <meshBasicMaterial color="#e8ffd0" />
          </mesh>
          <mesh position={[0, -0.03, 0.14]} scale={[0.6, 0.6, 1.4]}>
            <sphereGeometry args={[0.05, 8, 6]} />
            <meshToonMaterial color={SNOT} transparent opacity={0.9} />
          </mesh>
        </>
      );
    case 'ears':
      return (
        <group>
          <mesh scale={[1, 1, 0.5]} castShadow>
            <coneGeometry args={[0.11, 0.2, 12]} />
            <Toon color="#9c8873" fur />
          </mesh>
          <mesh position={[0, -0.02, -0.035]} scale={[1, 1, 0.3]}>
            <coneGeometry args={[0.07, 0.13, 12]} />
            <Toon color="#e8a3a0" />
          </mesh>
        </group>
      );
    case 'syringe':
      return <SyringeModel />;
    case 'phone':
      // A camera flash: a hot white orb with a soft halo.
      return (
        <>
          <mesh>
            <sphereGeometry args={[0.12, 14, 10]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.28, 14, 10]} />
            <meshBasicMaterial color="#fff6c8" transparent opacity={0.35} depthWrite={false} />
          </mesh>
        </>
      );
    case 'cigarette':
      return <CigaretteModel lit />;
  }
}

/** Purrcival's sword: blade along +Z, grip and gold crossguard at the back. */
export function SwordModel() {
  return (
    <group>
      <mesh position={[0, 0, 0.32]} castShadow>
        <boxGeometry args={[0.012, 0.06, 0.7]} />
        <Toon color="#e4e8ee" />
      </mesh>
      <mesh position={[0, 0, 0.7]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.22]}>
        <coneGeometry args={[0.03, 0.08, 4]} />
        <Toon color="#e4e8ee" />
      </mesh>
      <mesh position={[0, 0, -0.04]}>
        <boxGeometry args={[0.03, 0.2, 0.025]} />
        <Toon color="#d8b45a" />
      </mesh>
      <mesh position={[0, 0, -0.12]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.13, 8]} />
        <Toon color="#5a3a22" />
      </mesh>
      <mesh position={[0, 0, -0.19]}>
        <sphereGeometry args={[0.025, 8, 6]} />
        <Toon color="#d8b45a" />
      </mesh>
    </group>
  );
}

/** Dr. Coo's syringe: needle along +Z, a barrel of something suspicious, a plunger. */
export function SyringeModel() {
  return (
    <group>
      <mesh position={[0, 0, 0.17]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.12, 4]} />
        <meshBasicMaterial color="#d9dde3" />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.2, 10]} />
        <meshToonMaterial color="#eaf6ff" transparent opacity={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.14, 10]} />
        <Toon color="#5ad1c8" emissive="#2a9a90" emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0, 0, -0.11]}>
        <boxGeometry args={[0.08, 0.015, 0.012]} />
        <Toon color="#d9dde3" />
      </mesh>
      <mesh position={[0, 0, -0.15]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.08, 6]} />
        <Toon color="#d9dde3" />
      </mesh>
      <mesh position={[0, 0, -0.19]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.01, 10]} />
        <Toon color="#d9dde3" />
      </mesh>
    </group>
  );
}

/** A cigarette along +Z: filter at the back, glowing ember at the front. */
export function CigaretteModel({ lit = false }: { lit?: boolean }) {
  // Cartoon-sized: a real one (13 cm) vanishes at arena distances.
  return (
    <group scale={2.4}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 0.13, 8]} />
        <Toon color="#f4f1ea" />
      </mesh>
      <mesh position={[0, 0, -0.085]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0125, 0.0125, 0.04, 8]} />
        <Toon color="#d98b3a" />
      </mesh>
      <mesh position={[0, 0, 0.068]}>
        <sphereGeometry args={[0.013, 8, 6]} />
        <Toon color="#ff5a1a" emissive="#ff3a00" emissiveIntensity={lit ? 3 : 2} />
      </mesh>
    </group>
  );
}

function Chick() {
  return (
    <group>
      <mesh position={[0, 0.12, 0]} castShadow>
        <sphereGeometry args={[0.12, 12, 10]} />
        <Toon color="#ffd93b" />
      </mesh>
      <mesh position={[0, 0.27, -0.04]}>
        <sphereGeometry args={[0.08, 12, 10]} />
        <Toon color="#ffe36b" />
      </mesh>
      <mesh position={[0, 0.26, -0.13]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.025, 0.06, 6]} />
        <Toon color="#ff8c1a" />
      </mesh>
      <mesh position={[-0.035, 0.3, -0.1]}>
        <sphereGeometry args={[0.015, 6, 6]} />
        <meshBasicMaterial color="#15161c" />
      </mesh>
      <mesh position={[0.035, 0.3, -0.1]}>
        <sphereGeometry args={[0.015, 6, 6]} />
        <meshBasicMaterial color="#15161c" />
      </mesh>
      {/* Leftover shell on its bum. */}
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.13, 0.1, 0.1, 8, 1, true]} />
        <meshBasicMaterial color="#fff4dc" side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
