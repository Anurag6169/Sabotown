import { isHighQuality } from '../systems/graphics';
import { FOG_FAR, FOG_NEAR, HORIZON, SUN_COLOR, SUN_DIRECTION } from './palette';

// Sun, sky fill, fog and background. Owned by the sky/lighting work (docs/features/art/design.md).
//
// One warm golden sun with soft shadows, a sky-blue / grass-green hemisphere for bounce fill,
// and a cool ambient so shadowed sides read as pale blue, never black. The fog matches the
// horizon, so the far landscape fades into blue haze (aerial perspective).

/** Sun brightness, tuned for the <Toon> ramp (its shadow side is already ~58% bright). */
const SUN_INTENSITY = 2.3;
/** Sky above / grass below: the soft bounce fill. */
const HEMI_SKY = '#cfe4ff';
const HEMI_GROUND = '#86a85a';
const HEMI_INTENSITY = 0.95;
/** Cool lift so cast shadows stay blue-ish. */
const AMBIENT_COLOR = '#a9c4ff';
const AMBIENT_INTENSITY = 0.35;

/** Distance from the arena centre to the sun (just has to clear everything it lights). */
const SUN_DISTANCE = 60;
/** Half-size of the shadow camera: the 40 x 40 m arena plus a margin. */
const SHADOW_EXTENT = 26;

const sunPosition = SUN_DIRECTION.clone().multiplyScalar(SUN_DISTANCE).toArray();

export function Lighting() {
  const mapSize = isHighQuality() ? 2048 : 1024;
  return (
    <>
      <color attach="background" args={[HORIZON]} />
      <fog attach="fog" args={[HORIZON, FOG_NEAR, FOG_FAR]} />
      <hemisphereLight args={[HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY]} />
      <ambientLight color={AMBIENT_COLOR} intensity={AMBIENT_INTENSITY} />
      <directionalLight
        position={sunPosition}
        color={SUN_COLOR}
        intensity={SUN_INTENSITY}
        castShadow
        shadow-mapSize={[mapSize, mapSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
        shadow-radius={isHighQuality() ? 4 : 1}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-camera-near={1}
        shadow-camera-far={SUN_DISTANCE * 2.2}
      />
    </>
  );
}
