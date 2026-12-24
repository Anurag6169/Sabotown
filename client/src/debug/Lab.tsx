import { useEffect, useMemo, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CHARACTERS, signatureOf, weaponOf, WEAPONS, MoveMode, type CharacterId } from '@sabotown/shared';
import * as config from '../config';
import { Lighting } from '../scene/Lighting';
import { Toon } from '../scene/toon';
import { GROUND } from '../scene/palette';
import { AvatarBody, kickDust, useAvatarParts } from '../entities/player/Avatars';
import { Dust } from '../entities/Dust';
import { applyGlow, collectGlow, poseAvatar } from '../entities/player/pose';

// Dev-only pose lab (http://localhost:5173/?lab): a row of characters holding weapons, posed by
// the exact code the game uses (entities/player/pose.ts), with no server. For checking holds,
// throws and reloads on every character, and for screenshots.
//
// URL params (all optional):
//   chars=pidge,hoss,lumpy | all     characters (ids), default a mixed six
//   weapon=own | blaster | bajra …   own = each character's signature (else the Blaster)
//   aim=1  run=1  air=1  slide=1     pose toggles
//   speed=7  dir=0                   run speed (m/s) and direction (rad off facing, + right)
//   pitch=0.3                        aim pitch, rad
//   angle=0.8                        turn everyone, rad (0 = facing the camera)
//   view=front | shoulder | side     camera (shoulder: the third-person camera behind `focus`)
//   focus=0  zoom=1                  which character the shoulder view follows; front-view zoom
//   fire=0.08                        throw/shoot once, then freeze this long after it
//   reload=0.5                       start a reload, then freeze this long into it
//   hat=crown face=shades outfit=cape
// Keys: F fire (hold for auto), R reload, A aim, W run, J air, Space jump (twice: double), C slide, H hit, Z zap,
// ↑/↓ pitch, ←/→ angle, V view, P freeze, N step 1/60 s, S slow motion.
// window.__lab: { set(partial), fire(), reload(), jump(), hit(), freeze(on), step(seconds), state }.

const params = new URLSearchParams(location.search);
const num = (k: string, d: number) => (params.has(k) ? Number(params.get(k)) : d);
const flag = (k: string) => params.get(k) === '1' || params.get(k) === 'true';
const ALL = CHARACTERS.map((c) => c.id) as CharacterId[];
const charsParam = params.get('chars');
const initialChars: CharacterId[] =
  charsParam === 'all' ? ALL : charsParam ? (charsParam.split(',').filter((c) => ALL.includes(c as CharacterId)) as CharacterId[]) : ['pidge', 'dumpling', 'hoss', 'purrcival', 'lumpy', 'stripes'];

const lab = {
  t: 0,
  frozen: false,
  slow: false,
  pendingStep: 0,
  weapon: params.get('weapon') ?? 'own',
  aiming: flag('aim'),
  run: flag('run'),
  air: flag('air'),
  slide: flag('slide'),
  speed: num('speed', 7),
  dir: num('dir', 0),
  /** A scripted jump: height above the ground (m) and vertical speed (m/s); jumping when > 0. */
  jumpY: 0,
  vy: 0,
  jumps: 0,
  pitch: num('pitch', 0),
  angle: num('angle', 0),
  view: params.get('view') ?? 'front',
  focus: num('focus', 0),
  zoom: num('zoom', 1),
  zapped: false,
  hits: 0,
  fireCount: 0,
  fireAt: -10,
  autoFire: false,
  lastAuto: -10,
  reloadStart: -10,
  frames: 0,
};
type Lab = typeof lab;

const weaponFor = (c: CharacterId) => (lab.weapon === 'own' ? (signatureOf(c)?.id ?? 'blaster') : lab.weapon);

function fire() {
  lab.fireCount++;
  lab.fireAt = lab.t;
  spawnMarkers();
}
/** Jump (or double jump in the air), with the game's jump speeds and gravity. */
function jump() {
  if (lab.jumpY <= 0) {
    lab.jumpY = 1e-3;
    lab.vy = 6.9;
    lab.jumps = 1;
  } else if (lab.jumps === 1) {
    lab.vy = 6.6;
    lab.jumps = 2;
  }
}
function reload() {
  lab.reloadStart = lab.t; // each character reloads for its own weapon's reload time
}

// ------------------------------------------------------------------ markers: where throws leave

interface Marker {
  mesh: THREE.Mesh | null;
  p: THREE.Vector3;
  v: THREE.Vector3;
  g: number;
  until: number;
}
const markers: Marker[] = Array.from({ length: 60 }, () => ({ mesh: null, p: new THREE.Vector3(), v: new THREE.Vector3(), g: 0, until: 0 }));
let markerCursor = 0;
const tips: { tip: THREE.Vector3; yaw: number; weapon: string }[] = [];
const states: { character: string; state: ReturnType<typeof useAvatarParts>['state'] }[] = [];
function spawnMarkers() {
  for (const s of tips) {
    const w = weaponOf(s.weapon);
    const m = markers[markerCursor++ % markers.length]!;
    const speed = w.kind === 'projectile' ? w.speed : 60;
    m.p.copy(s.tip);
    m.v.set(-Math.sin(s.yaw) * Math.cos(lab.pitch), Math.sin(lab.pitch), -Math.cos(s.yaw) * Math.cos(lab.pitch)).multiplyScalar(speed * 0.25);
    m.g = w.kind === 'projectile' ? w.gravity * 0.25 : 0;
    m.until = lab.t + 0.6;
  }
}

function Markers() {
  useFrame(() => {
    for (const m of markers) {
      if (!m.mesh) continue;
      m.mesh.visible = lab.t < m.until;
      if (m.mesh.visible) m.mesh.position.copy(m.p);
    }
  });
  return (
    <>
      {markers.map((m, i) => (
        <mesh key={i} ref={(x) => void (m.mesh = x)} visible={false}>
          <sphereGeometry args={[0.03, 8, 6]} />
          <meshBasicMaterial color="#ff2fd0" toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

// ------------------------------------------------------------------ clock and camera

/** Runs before the avatars: advances the lab clock, auto-fire, URL-scripted freezes. */
function Director() {
  const camera = useThree((s) => s.camera);
  useFrame((_, delta) => {
    lab.frames++;
    let dt = lab.frozen ? 0 : Math.min(delta, 0.1) * (lab.slow ? 0.2 : 1);
    if (lab.pendingStep > 0) {
      dt = Math.min(1 / 60, lab.pendingStep);
      lab.pendingStep -= dt;
      if (lab.pendingStep <= 1e-6) {
        lab.pendingStep = 0;
        lab.frozen = true;
      }
    }
    lab.t += dt;
    if (lab.jumpY > 0) {
      lab.vy -= 20 * dt;
      lab.jumpY += lab.vy * dt;
      if (lab.jumpY <= 0) {
        lab.jumpY = 0;
        lab.jumps = 0;
      }
    }
    if (lab.frames === 40) {
      // Scripted by the URL: one throw (or a reload), then freeze that long after it.
      if (params.has('fire')) {
        fire();
        lab.pendingStep = Math.max(1e-4, num('fire', 0.1));
      } else if (params.has('reload')) {
        reload();
        lab.pendingStep = Math.max(1e-4, num('reload', 0.5));
      }
    }
    if (lab.autoFire) {
      const rate = Math.max(...initialChars.map((c) => weaponOf(weaponFor(c)).fireRate));
      if (lab.t - lab.lastAuto >= 1 / rate) {
        lab.lastAuto = lab.t;
        fire();
      }
    }
    for (const m of markers) {
      if (lab.t >= m.until) continue;
      m.v.y -= m.g * dt;
      m.p.addScaledVector(m.v, dt);
    }
    // Camera.
    const n = initialChars.length;
    const cam = camera as THREE.PerspectiveCamera;
    if (lab.view === 'shoulder') {
      const i = Math.min(n - 1, Math.max(0, lab.focus));
      const x = (i - (n - 1) / 2) * SPACING;
      const yaw = lab.angle + Math.PI;
      const eye = new THREE.Vector3(x, config_eye(), 0);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(lab.pitch, yaw, 0, 'YXZ'));
      const w = weaponFor(initialChars[i]!);
      const off = lab.aiming ? aimOffset(w) : config.CAMERA_OFFSET;
      cam.position.copy(eye).add(new THREE.Vector3(off[0], off[1], off[2]).applyQuaternion(q));
      cam.quaternion.copy(q);
      cam.fov = lab.aiming ? aimFov(w) : config.CAMERA_BASE_FOV;
    } else if (lab.view === 'side') {
      cam.position.set(8 / lab.zoom, 0.4, 0);
      cam.lookAt(0, 0, 0);
      cam.fov = 30;
    } else {
      const span = Math.max(1.6, n * SPACING);
      cam.position.set(0, 0.3, -(span * 1.15 + 1.2) / lab.zoom);
      cam.lookAt(0, 0.05, 0);
      cam.fov = 30;
    }
    cam.updateProjectionMatrix();
  }, -1);
  return null;
}
const config_eye = () => 0.6;
/** The scoped camera (config AIM_*), as FightControls uses it for this weapon. */
function aimOffset(weapon: string): readonly number[] {
  return config.AIM_CAMERA_OFFSET[weaponOf(weapon).kind];
}
function aimFov(weapon: string): number {
  const zoom = config.AIM_ZOOM[weapon] ?? config.AIM_ZOOM_BY_KIND[weaponOf(weapon).kind];
  return (2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(config.CAMERA_BASE_FOV) / 2) / zoom) * 180) / Math.PI;
}

const SPACING = 1.5;

// ------------------------------------------------------------------ one character

function LabAvatar({ character, index, look }: { character: CharacterId; index: number; look: { hat: string; face: string; outfit: string } }) {
  const a = useAvatarParts();
  const weapon = weaponFor(character);
  const entry = useMemo(
    () => ({ character, hat: look.hat, face: look.face, outfit: look.outfit, color: ['#e8433a', '#3aa0ff', '#4cd964', '#ffb703'][index % 4]!, weapon }),
    [character, look, index, weapon],
  ) as Parameters<typeof AvatarBody>[0]['entry'];
  const key = `${character}|${look.hat}|${look.face}|${look.outfit}|${weapon}`;
  useEffect(() => {
    if (a.refs.body.current) collectGlow(a.refs.body.current, a.glow);
  }, [key, a]);
  useFrame((_, delta) => {
    const parts = a.resolve();
    if (!parts) return;
    const n = initialChars.length;
    parts.root.visible = true;
    parts.root.position.set((index - (n - 1) / 2) * SPACING, lab.jumpY, 0);
    // Facing the front camera at angle 0 (characters face -Z, the camera sits at -Z).
    parts.root.rotation.y = lab.angle + (lab.view === 'shoulder' ? Math.PI : 0);
    const inp = a.poseInput;
    const dt = lab.frozen && lab.pendingStep <= 0 ? 0 : Math.min(delta, 0.1) * (lab.slow ? 0.2 : 1);
    inp.t = lab.t;
    inp.dt = lab.pendingStep > 0 ? Math.min(1 / 60, dt) : dt;
    const airborne = lab.air || lab.jumpY > 0;
    inp.speed = lab.run || lab.slide ? (lab.slide ? Math.max(lab.speed, 10) : lab.speed) : 0;
    inp.forward = inp.speed * Math.cos(lab.dir);
    inp.right = inp.speed * Math.sin(lab.dir);
    inp.vy = lab.jumpY > 0 ? lab.vy : 0;
    inp.yaw = parts.root.rotation.y;
    inp.mode = airborne ? MoveMode.AIR : lab.slide ? MoveMode.SLIDE : MoveMode.GROUND;
    inp.grounded = !airborne;
    inp.wallSide = 0;
    inp.pitch = lab.pitch;
    inp.weapon = weapon;
    const reloadS = weaponOf(weapon).reloadS;
    const rs = lab.reloadStart;
    inp.reloading = lab.t >= rs && lab.t < rs + reloadS;
    // Signature throws with a one-shot magazine reload straight after (Excalipurr, Ear Yeet).
    if (weaponOf(weapon).magazine === 1 && lab.t - lab.fireAt < reloadS && lab.t >= lab.fireAt) inp.reloading = lab.t - lab.fireAt > 0.05 || inp.reloading;
    inp.fireCount = lab.fireCount;
    inp.fireAt = lab.fireAt;
    inp.aiming = lab.aiming;
    inp.hits = lab.hits;
    inp.zapped = lab.zapped;
    inp.hat = look.hat;
    poseAvatar(parts, a.state, inp, key);
    kickDust(a.state.loco, parts.root.position, 0, lab.slide ? -inp.speed : 0, inp.dt, a.dustAcc);
    applyGlow(a.state, a.glow, lab.t, lab.zapped);
    tips[index] = { tip: a.state.tipWorld, yaw: parts.root.rotation.y, weapon };
    states[index] = { character, state: a.state };
  });
  return <AvatarBody entry={entry} parts={a.refs} name={`lab-${character}`} />;
}

// ------------------------------------------------------------------ page

function Panel({ chars }: { chars: CharacterId[] }) {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((x) => x + 1), 250);
    return () => clearInterval(id);
  }, []);
  const row = (k: string, v: unknown) => (
    <div key={k}>
      <b>{k}</b> {String(v)}
    </div>
  );
  return (
    <div id="lab-panel" style={{ position: 'fixed', top: 8, left: 8, padding: '8px 10px', background: '#0009', color: '#fff', font: '12px monospace', borderRadius: 6, lineHeight: 1.5 }}>
      <div>POSE LAB · {chars.join(', ')}</div>
      {row('weapon', lab.weapon)}
      {row('t', lab.t.toFixed(3) + (lab.frozen ? ' (frozen)' : lab.slow ? ' (slow)' : ''))}
      {row('aim/run/air/slide', `${+lab.aiming}${+lab.run}${+lab.air}${+lab.slide}`)}
      {row('pitch/angle/view', `${lab.pitch.toFixed(2)} ${lab.angle.toFixed(2)} ${lab.view}`)}
      <select value={lab.weapon} onChange={(e) => void (lab.weapon = e.target.value)} style={{ marginTop: 4 }}>
        <option value="own">own (signature)</option>
        {WEAPONS.map((w) => (
          <option key={w.id} value={w.id}>
            {w.id}
          </option>
        ))}
      </select>
      <div style={{ opacity: 0.7, marginTop: 4 }}>F fire · R reload · A aim · W run · J air · C slide · H hit · Z zap · ↑↓ pitch · ←→ angle · V view · P freeze · N step · S slow</div>
    </div>
  );
}

export function Lab() {
  const look = useMemo(() => ({ hat: params.get('hat') ?? 'none', face: params.get('face') ?? 'none', outfit: params.get('outfit') ?? 'none' }), []);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.repeat && e.code !== 'KeyF') return;
      switch (e.code) {
        case 'KeyF':
          if (!e.repeat) fire();
          lab.autoFire = true;
          break;
        case 'KeyR':
          reload();
          break;
        case 'Space':
          jump();
          break;
        case 'KeyA':
          lab.aiming = !lab.aiming;
          break;
        case 'KeyW':
          lab.run = !lab.run;
          break;
        case 'KeyJ':
          lab.air = !lab.air;
          break;
        case 'KeyC':
          lab.slide = !lab.slide;
          break;
        case 'KeyH':
          lab.hits++;
          break;
        case 'KeyZ':
          lab.zapped = !lab.zapped;
          break;
        case 'ArrowUp':
          lab.pitch = Math.min(0.9, lab.pitch + 0.1);
          break;
        case 'ArrowDown':
          lab.pitch = Math.max(-1.2, lab.pitch - 0.1);
          break;
        case 'ArrowLeft':
          lab.angle -= 0.2;
          break;
        case 'ArrowRight':
          lab.angle += 0.2;
          break;
        case 'KeyV':
          lab.view = lab.view === 'front' ? 'shoulder' : lab.view === 'shoulder' ? 'side' : 'front';
          break;
        case 'KeyP':
          lab.frozen = !lab.frozen;
          break;
        case 'KeyN':
          lab.pendingStep = 1 / 60;
          break;
        case 'KeyS':
          lab.slow = !lab.slow;
          break;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'KeyF') lab.autoFire = false;
    };
    window.addEventListener('keydown', keys);
    window.addEventListener('keyup', up);
    (window as unknown as { __lab: unknown }).__lab = {
      state: lab,
      set: (p: Partial<Lab>) => {
        Object.assign(lab, p);
      },
      fire,
      reload,
      jump,
      hit: () => void lab.hits++,
      freeze: (on: boolean) => void (lab.frozen = on),
      step: (s: number) => void (lab.pendingStep = s),
      /** What the hold system measured on each character's rig. */
      calib: () =>
        states.map(({ character, state }) => {
          const c = state.calib;
          const arm = (a: NonNullable<typeof c>['armR']) => a && { len: +a.len.toFixed(3), w: +a.w.toFixed(3), embed: a.embed, shoulder: a.shoulder.toArray().map((v) => +v.toFixed(2)), hand: a.hand.toArray().map((v) => +v.toFixed(2)), handObj: !!a.handObj };
          return c && { character, posedL: c.posedL, torso: c.torso.length, head: c.head.length, held: !!c.heldObj, pop: !!c.popObj, handRadius: +c.handRadius.toFixed(3), nose: c.nose.toArray().map((v) => +v.toFixed(2)), armR: arm(c.armR), armL: arm(c.armL) };
        }),
    };
    return () => {
      window.removeEventListener('keydown', keys);
      window.removeEventListener('keyup', up);
    };
  }, []);
  // Re-render when the weapon select changes (the held item model depends on it).
  const [weaponKey, setWeaponKey] = useState(lab.weapon);
  useEffect(() => {
    const id = setInterval(() => {
      if (lab.weapon !== weaponKey) setWeaponKey(lab.weapon);
    }, 100);
    return () => clearInterval(id);
  }, [weaponKey]);
  return (
    <>
      <Canvas shadows="percentage" dpr={[1, 1.5]} camera={{ fov: 30, near: 0.05, far: 300, position: [0, 0.3, -8] }} style={{ position: 'fixed', inset: 0 }}>
        <Director />
        <Lighting />
        <mesh rotation-x={-Math.PI / 2} position={[0, -0.9, 0]} receiveShadow>
          <circleGeometry args={[30, 48]} />
          <Toon color={`#${GROUND.getHexString()}`} />
        </mesh>
        {initialChars.map((c, i) => (
          <LabAvatar key={`${c}-${i}-${weaponKey}`} character={c} index={i} look={look} />
        ))}
        <Markers />
        <Dust />
      </Canvas>
      <Panel chars={initialChars} />
    </>
  );
}
