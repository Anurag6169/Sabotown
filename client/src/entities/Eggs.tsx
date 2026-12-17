import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { stepProjectile, weaponOf, type Projectile, type ProjectileWeapon, type WeaponId } from '@sabotown/shared';
import { net } from '../net/connection';
import { useGame } from '../stores/game';
import { now } from '../systems/time';
import { Toon } from '../scene/toon';

// The chicken gun's eggs, drawn on the client (docs/features/weapons/design.md). The server
// decides every hit; clients fly their own copy of each egg from its launch message, and the
// shooter starts theirs at once (a guess the server's launch then claims). Impacts come from
// the server's splat message: a yolk splat on walls and floors, a chick hatching from eggs that
// land on the floor, a burst on players, and yolk on the screen of whoever was struck.
// Everything is pooled: no mounting per shot (r3f-conventions).

const EGG_POOL = 24;
const SPLAT_POOL = 24;
const CHICK_POOL = 8;
const BURST_POOL = 8;
const SPLAT_S = 5;
const CHICK_S = 2.6;
const BURST_S = 0.35;
/** A local egg nobody claimed or splatted is dropped after this long, s. */
const ORPHAN_S = 4;

interface EggSlot {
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
}

interface FxSlot {
  until: number;
  start: number;
  mesh: THREE.Group | null;
  dx: number;
  dz: number;
}

const eggs: EggSlot[] = Array.from({ length: EGG_POOL }, () => ({
  active: false,
  id: 0,
  mine: false,
  landed: false,
  proj: { id: 0, ownerId: '', weaponId: 'chickenGun', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0 },
  bornAt: 0,
  spin: 0,
  mesh: null,
}));
const fx = (n: number): FxSlot[] => Array.from({ length: n }, () => ({ until: 0, start: 0, mesh: null, dx: 0, dz: 0 }));
const splats = fx(SPLAT_POOL);
const chicks = fx(CHICK_POOL);
const bursts = fx(BURST_POOL);
const next = { egg: 0, splat: 0, chick: 0, burst: 0 };

function take<T>(pool: T[], key: keyof typeof next): T {
  const slot = pool[next[key] % pool.length]!;
  next[key] = (next[key] + 1) % pool.length;
  return slot;
}

function launchEgg(id: number, ownerId: string, weaponId: WeaponId, p: readonly number[], v: readonly number[], mine: boolean) {
  const e = take(eggs, 'egg');
  e.active = true;
  e.id = id;
  e.mine = mine;
  e.landed = false;
  e.bornAt = now();
  e.spin = Math.random() * Math.PI * 2;
  Object.assign(e.proj, { id, ownerId, weaponId, x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], age: 0 });
  if (e.mesh) {
    e.mesh.visible = true;
    e.mesh.position.set(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0);
  }
}

/** The shooter's own egg, launched the moment they fire. */
export function launchLocalEgg(ownerId: string, weaponId: WeaponId, p: readonly number[], v: readonly number[]): void {
  launchEgg(0, ownerId, weaponId, p, v, true);
}

/** The server launched an egg: fly a copy, or claim our own guess for it. */
export function onEggMessage(m: { id: number; by: string; w: WeaponId; p: number[]; v: number[] }, myId: string): void {
  if (m.by === myId) {
    const guess = oldestUnclaimed();
    if (guess) {
      guess.id = m.id;
      return;
    }
  }
  launchEgg(m.id, m.by, m.w, m.p, m.v, m.by === myId);
}

function oldestUnclaimed(): EggSlot | null {
  let best: EggSlot | null = null;
  for (const e of eggs) if (e.active && e.mine && e.id === 0 && (!best || e.bornAt < best.bornAt)) best = e;
  return best;
}

const _n = new THREE.Vector3();
const _t = new THREE.Vector3();

/** The server's impact: remove the egg and play the splat for what it struck. */
export function onSplatMessage(m: { id: number; by: string; p: number[]; n: number[]; hit: string }, myId: string): void {
  let egg = eggs.find((e) => e.active && e.id === m.id) ?? null;
  if (!egg && m.by === myId) egg = oldestUnclaimed();
  if (egg) {
    egg.active = false;
    if (egg.mesh) egg.mesh.visible = false;
  }
  const [x = 0, y = 0, z = 0] = m.p;
  const [nx = 0, ny = 0, nz = 0] = m.n;
  const t = now();
  if (m.hit) {
    const b = take(bursts, 'burst');
    b.start = t;
    b.until = t + BURST_S;
    b.mesh?.position.set(x, y, z);
    if (m.hit === myId) useGame.getState().set({ yolkedAt: t });
    return;
  }
  if (nx === 0 && ny === 0 && nz === 0) return; // popped in mid-air
  const s = take(splats, 'splat');
  s.start = t;
  s.until = t + SPLAT_S;
  if (s.mesh) {
    _n.set(nx, ny, nz);
    s.mesh.position.set(x, y, z).addScaledVector(_n, 0.02);
    _t.copy(s.mesh.position).add(_n);
    s.mesh.lookAt(_t);
    s.mesh.rotateZ(Math.random() * Math.PI * 2);
  }
  // Eggs that land on the floor hatch.
  if (ny > 0.7) {
    const c = take(chicks, 'chick');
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
}

/** Everything off (between fights, leaving a room). */
export function clearEggs(): void {
  for (const e of eggs) {
    e.active = false;
    if (e.mesh) e.mesh.visible = false;
  }
  for (const s of [...splats, ...chicks, ...bursts]) {
    s.until = 0;
    if (s.mesh) s.mesh.visible = false;
  }
}

const NO_TARGETS: never[] = [];

export function Eggs() {
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = now();
    const sim = net.sim;
    if (useGame.getState().phase !== 'fight') {
      if (eggs.some((e) => e.active)) clearEggs();
    }
    for (const e of eggs) {
      if (!e.active || !e.mesh) continue;
      if (t - e.bornAt > ORPHAN_S) {
        e.active = false;
        e.mesh.visible = false;
        continue;
      }
      if (e.landed || !sim) continue;
      // Walls and floors stop the drawn egg at once; players only when the server says so.
      const hit = stepProjectile(sim, e.proj, weaponOf(e.proj.weaponId) as ProjectileWeapon, dt, NO_TARGETS);
      e.mesh.position.set(e.proj.x, e.proj.y, e.proj.z);
      e.spin += dt * 14;
      e.mesh.rotation.set(e.spin, e.spin * 0.6, 0);
      if (hit) {
        e.landed = true;
        e.mesh.visible = false;
      }
    }
    for (const s of splats) {
      if (!s.mesh) continue;
      s.mesh.visible = t < s.until;
      if (!s.mesh.visible) continue;
      const age = t - s.start;
      const grow = Math.min(1, age / 0.08);
      const fade = Math.min(1, (s.until - t) / 0.6);
      s.mesh.scale.setScalar(grow * fade);
    }
    for (const c of chicks) {
      if (!c.mesh) continue;
      c.mesh.visible = t < c.until;
      if (!c.mesh.visible) continue;
      const age = t - c.start;
      // Pop out of the egg, waddle off, then poof.
      const hatch = Math.min(1, age / 0.25);
      const left = c.until - t;
      c.mesh.scale.setScalar(hatch * Math.min(1, left / 0.2));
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
      b.mesh.scale.setScalar(0.3 + k * 1.2);
      b.mesh.rotation.y += dt * 6;
    }
  });

  return (
    <>
      {eggs.map((e, i) => (
        <group key={`e${i}`} ref={(g) => void (e.mesh = g)} visible={false}>
          <mesh scale={[1, 1.3, 1]} castShadow>
            <sphereGeometry args={[0.12, 14, 10]} />
            <Toon color="#fff4dc" />
          </mesh>
        </group>
      ))}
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
      {chicks.map((c, i) => (
        <group key={`c${i}`} ref={(g) => void (c.mesh = g)} visible={false}>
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
        </group>
      ))}
      {bursts.map((b, i) => (
        <group key={`b${i}`} ref={(g) => void (b.mesh = g)} visible={false}>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <mesh key={k} position={[Math.cos(k * 1.05) * 0.3, Math.sin(k * 2.3) * 0.15, Math.sin(k * 1.05) * 0.3]}>
              <sphereGeometry args={[k % 2 ? 0.07 : 0.1, 8, 6]} />
              <meshBasicMaterial color={k % 2 ? '#ffb703' : '#fff8e6'} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}
