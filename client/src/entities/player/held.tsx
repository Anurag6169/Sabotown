import * as THREE from 'three';
import { RAINBOW } from '@sabotown/shared';
import { Toon } from '../../scene/toon';
import { CigaretteModel, SwordModel, SyringeModel } from '../Projectiles';

// The weapons as held in a hand (holds.ts says how each is held). Every model is built with the
// centre of its grip at the origin, so the hand ball wraps it, and points along -Z (the lollipop
// and the sword stand up along +Y). pose.ts places the group at the hand every frame.

/** The Blaster: a chunky toy pistol with an orange safety tip. Shots leave the barrel's tip. */
export function BlasterModel() {
  return (
    <group>
      {/* Slide and frame. */}
      <mesh position={[0, 0.1, -0.16]} castShadow>
        <boxGeometry args={[0.1, 0.12, 0.44]} />
        <Toon color="#3b4252" gloss={0.8} />
      </mesh>
      <mesh position={[0, 0.17, -0.18]}>
        <boxGeometry args={[0.07, 0.03, 0.36]} />
        <Toon color="#566074" gloss={0.8} />
      </mesh>
      {/* Sights. */}
      <mesh position={[0, 0.2, -0.34]}>
        <boxGeometry args={[0.02, 0.035, 0.03]} />
        <Toon color="#ffb347" gloss={0.3} />
      </mesh>
      <mesh position={[0, 0.2, 0.02]}>
        <boxGeometry args={[0.05, 0.03, 0.025]} />
        <Toon color="#2a2f3a" gloss={0.8} />
      </mesh>
      {/* Barrel and the orange tip. */}
      <mesh position={[0, 0.1, -0.44]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.16, 12]} />
        <Toon color="#2a2f3a" gloss={0.8} />
      </mesh>
      <mesh position={[0, 0.1, -0.53]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.042, 0.042, 0.04, 12]} />
        <Toon color="#ff8c1a" gloss={0.3} />
      </mesh>
      {/* Grip (the hand wraps this), trigger guard and trigger. */}
      <mesh rotation={[0.22, 0, 0]} castShadow>
        <boxGeometry args={[0.075, 0.19, 0.09]} />
        <Toon color="#7a4a2b" gloss={0.3} />
      </mesh>
      {/* The magazine in the grip, its base plate showing: pose.ts drops it out on a reload and
          the left hand slaps a new one in (named so pose.ts can find it). */}
      <group name="mag" rotation={[0.22, 0, 0]}>
        <mesh position={[0, -0.04, 0]}>
          <boxGeometry args={[0.06, 0.14, 0.07]} />
          <Toon color="#566074" gloss={0.8} />
        </mesh>
        <mesh position={[0, -0.105, 0]}>
          <boxGeometry args={[0.085, 0.025, 0.1]} />
          <Toon color="#2a2f3a" gloss={0.8} />
        </mesh>
      </group>
      <mesh position={[0, 0.02, -0.1]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.045, 0.01, 6, 12, Math.PI]} />
        <Toon color="#2a2f3a" gloss={0.8} />
      </mesh>
      <mesh position={[0, 0.03, -0.09]} rotation={[0.3, 0, 0]}>
        <boxGeometry args={[0.012, 0.04, 0.012]} />
        <Toon color="#c9ced8" gloss={0.8} />
      </mesh>
      {/* Hammer at the back. */}
      <mesh position={[0, 0.17, 0.07]} rotation={[-0.5, 0, 0]}>
        <boxGeometry args={[0.025, 0.05, 0.02]} />
        <Toon color="#2a2f3a" gloss={0.8} />
      </mesh>
    </group>
  );
}

/**
 * The Clucker: a rubber chicken held by a pistol grip, beak forward. Eggs come out of the beak.
 * `squash` is the group pose.ts squeezes when it lays one.
 */
export function ChickenGunModel({ squash }: { squash?: React.Ref<THREE.Group> }) {
  return (
    <group>
      <group ref={squash} position={[0, 0.14, -0.06]}>
        <mesh scale={[0.75, 0.8, 1.25]} castShadow>
          <sphereGeometry args={[0.14, 14, 10]} />
          <Toon color="#ffe066" gloss={0.3} />
        </mesh>
        <mesh position={[0, 0.1, -0.2]} castShadow>
          <sphereGeometry args={[0.085, 12, 10]} />
          <Toon color="#ffe066" gloss={0.3} />
        </mesh>
        {/* Floppy comb, wide-open beak, startled eyes, a wing flap on each side. */}
        <mesh position={[0, 0.19, -0.2]} scale={[0.5, 1, 1.4]}>
          <sphereGeometry args={[0.05, 8, 6]} />
          <Toon color="#e8433a" gloss={0.3} />
        </mesh>
        <mesh position={[0, 0.12, -0.31]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.04, 0.08, 8]} />
          <Toon color="#ff8c1a" gloss={0.3} />
        </mesh>
        <mesh position={[0, 0.08, -0.3]} rotation={[-Math.PI / 2 - 0.4, 0, 0]}>
          <coneGeometry args={[0.035, 0.07, 8]} />
          <Toon color="#e07010" gloss={0.3} />
        </mesh>
        <mesh position={[0, 0.03, -0.25]} scale={[0.6, 1.3, 0.6]}>
          <sphereGeometry args={[0.025, 8, 6]} />
          <Toon color="#e8433a" gloss={0.3} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.05, 0.13, -0.26]}>
              <sphereGeometry args={[0.022, 8, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[s * 0.052, 0.13, -0.278]}>
              <sphereGeometry args={[0.011, 6, 6]} />
              <meshBasicMaterial color="#15161c" />
            </mesh>
            <mesh position={[s * 0.1, 0.0, 0.0]} rotation={[0.3, 0, s * 0.4]} scale={[0.35, 0.7, 1.1]}>
              <sphereGeometry args={[0.09, 10, 8]} />
              <Toon color="#f5d24a" gloss={0.3} />
            </mesh>
          </group>
        ))}
        {/* Limp little feet dangling at the back. */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.04, -0.06, 0.2]} rotation={[0.8, 0, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.12, 5]} />
            <Toon color="#ff8c1a" gloss={0.3} />
          </mesh>
        ))}
      </group>
      {/* Grip. */}
      <mesh rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[0.07, 0.18, 0.08]} />
        <Toon color="#6b4a2b" gloss={0.3} />
      </mesh>
    </group>
  );
}

/**
 * The Zap-O-Matic: a retro ray gun with a bulbous chrome body, red rings and fins, a little glass
 * dome and a glowing emitter tip, where the beam starts.
 */
export function RayGunModel() {
  return (
    <group position={[0, 0.13, -0.08]}>
      <mesh position={[0, 0.02, 0.03]} scale={[0.75, 0.75, 1.3]} castShadow>
        <sphereGeometry args={[0.12, 16, 12]} />
        <Toon color="#d8dee6" gloss={0.8} />
      </mesh>
      <mesh position={[0, 0.02, -0.19]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[0.065, 0.26, 14]} />
        <Toon color="#d8dee6" gloss={0.8} />
      </mesh>
      {[0.075, 0.062, 0.05].map((r, i) => (
        <mesh key={r} position={[0, 0.02, -0.1 - i * 0.07]}>
          <torusGeometry args={[r, 0.014, 8, 20]} />
          <Toon color="#e8433a" gloss={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0.02, -0.33]}>
        <sphereGeometry args={[0.032, 10, 8]} />
        <Toon color="#e4c4ff" emissive="#b45cff" emissiveIntensity={2.5} />
      </mesh>
      <mesh position={[0, 0.11, 0]}>
        <sphereGeometry args={[0.045, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Toon color="#9be7ff" gloss={0.6} />
      </mesh>
      <mesh position={[0, 0.12, 0.13]} rotation={[0.5, 0, 0]} castShadow>
        <boxGeometry args={[0.015, 0.1, 0.12]} />
        <Toon color="#e8433a" gloss={0.3} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.1, -0.01, 0.14]} rotation={[0, 0, side * 0.5]}>
          <boxGeometry args={[0.1, 0.015, 0.11]} />
          <Toon color="#e8433a" gloss={0.3} />
        </mesh>
      ))}
      <mesh position={[0, -0.13, 0.08]} rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[0.06, 0.17, 0.07]} />
        <Toon color="#3b4252" gloss={0.8} />
      </mesh>
    </group>
  );
}

let swirl: THREE.CanvasTexture | null = null;

/** The lollipop's rainbow swirl: six colour arms spiralling in, with a white candy line. */
function swirlTexture(): THREE.CanvasTexture {
  if (swirl) return swirl;
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const R = n / 2;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, n, n);
  for (let k = 0; k < RAINBOW.length; k++) {
    g.fillStyle = RAINBOW[k]!;
    for (let t = 0; t <= 1; t += 0.002) {
      const a = t * Math.PI * 5 + (k * Math.PI * 2) / RAINBOW.length;
      const r = t * R;
      g.beginPath();
      g.arc(R + Math.cos(a) * r, R + Math.sin(a) * r, 4 + t * R * 0.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.strokeStyle = '#ffffffcc';
  g.lineWidth = 3;
  g.beginPath();
  for (let t = 0; t <= 1; t += 0.004) {
    const a = t * Math.PI * 5 + Math.PI / 6;
    const r = t * R;
    if (t === 0) g.moveTo(R, R);
    else g.lineTo(R + Math.cos(a) * r, R + Math.sin(a) * r);
  }
  g.stroke();
  swirl = new THREE.CanvasTexture(c);
  swirl.colorSpace = THREE.SRGBColorSpace;
  return swirl;
}

/** How big the lollipop's swirl is, m: bigger than Dumpling's head, on purpose. */
const LOLLIPOP_R = 0.34;

/** Dumpling's Rainbow Pop, held at the bottom of its stick, the giant swirl up top. */
function LollipopModel() {
  return (
    <group>
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.58, 8]} />
        <Toon color="#fbf7f0" gloss={0.3} />
      </mesh>
      {/* A ribbon bow under the candy. */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.045, 0.46, 0]} rotation={[0, 0, s * 1.2]} scale={[1, 0.5, 0.35]}>
          <coneGeometry args={[0.05, 0.1, 8]} />
          <Toon color="#ff6fae" gloss={0.3} />
        </mesh>
      ))}
      <group position={[0, 0.5 + LOLLIPOP_R, 0]}>
        {[1, -1].map((side) => (
          <mesh key={side} position={[0, 0, side * -0.031]} rotation={[0, side > 0 ? Math.PI : 0, 0]}>
            <circleGeometry args={[LOLLIPOP_R, 48]} />
            <Toon color="#ffffff" map={swirlTexture()} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[LOLLIPOP_R, LOLLIPOP_R, 0.06, 48, 1, true]} />
          <Toon color="#ff9fcf" side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[LOLLIPOP_R * 0.4, LOLLIPOP_R * 0.45, -0.035]}>
          <circleGeometry args={[LOLLIPOP_R * 0.12, 12]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.7} />
        </mesh>
      </group>
    </group>
  );
}

/** Pidge's handful of bajra: pearl millet heaped on the open palm (pose.ts lifts it onto the hand). */
const GRAINS: [number, number, number][] = Array.from({ length: 26 }, (_, i) => {
  const a = i * 2.4;
  const r = 0.085 * Math.sqrt((i + 0.5) / 26);
  return [Math.cos(a) * r, (0.085 - r) * 0.7, Math.sin(a) * r];
});
function BajraModel() {
  return (
    <group>
      {GRAINS.map((p, i) => (
        <mesh key={i} position={p} castShadow={i % 4 === 0}>
          <sphereGeometry args={[0.019, 6, 5]} />
          <Toon color={i % 3 ? '#b9a46a' : i % 2 ? '#9c9a74' : '#cdb57a'} />
        </mesh>
      ))}
    </group>
  );
}

/** Hoss's phone (anyone else holds a copy): back to the target, camera lens and flash. */
function PhoneModel() {
  return (
    <group position={[0, 0.06, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.1, 0.19, 0.016]} />
        <Toon color="#2a2d36" gloss={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.0085]}>
        <boxGeometry args={[0.09, 0.17, 0.002]} />
        <Toon color="#7fd0ff" emissive="#4ab0ff" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[-0.025, 0.065, -0.01]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.014, 0.014, 0.006, 12]} />
        <Toon color="#15161c" gloss={0.6} />
      </mesh>
      <mesh position={[0.0, 0.065, -0.01]}>
        <sphereGeometry args={[0.008, 8, 6]} />
        <Toon color="#fff6c8" emissive="#fff0a0" emissiveIntensity={2} />
      </mesh>
    </group>
  );
}

/** The item in a player's right hand for their weapon (holds.ts), or nothing. */
export function HeldModel({ weapon, squash }: { weapon: string; squash?: React.Ref<THREE.Group> }) {
  switch (weapon) {
    case 'chickenGun':
      return <ChickenGunModel squash={squash} />;
    case 'rayGun':
      return <RayGunModel />;
    case 'lollipop':
      return <LollipopModel />;
    case 'bajra':
      return <BajraModel />;
    case 'phone':
      return <PhoneModel />;
    case 'syringe':
      // Held like a dart by the back of the barrel, needle forward; a touch bigger so it reads.
      return (
        <group scale={1.3}>
          <group rotation={[0, Math.PI, 0]} position={[0, 0, -0.07]}>
            <SyringeModel />
          </group>
        </group>
      );
    case 'cigarette':
      // Pinched near the filter, the lit end forward.
      return (
        <group rotation={[0, Math.PI, 0]} position={[0, 0, -0.15]}>
          <CigaretteModel lit />
        </group>
      );
    case 'sword':
      // Upright, the hand on the grip.
      return (
        <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 0]}>
          <SwordModel />
        </group>
      );
    case 'snot':
    case 'ears':
      return null;
    default:
      return <BlasterModel />;
  }
}
