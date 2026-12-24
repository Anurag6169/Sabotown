import { isHighQuality } from '../systems/graphics';
import { installAtmosphere } from './atmosphere';
import { FOG_FAR, FOG_NEAR, HORIZON, SUN_COLOR, SUN_DIRECTION } from './palette';

// Sun, sky fill, fog and background. Owned by the sky/lighting work (docs/features/art/design.md).
//
// One warm golden sun with soft shadows, a sky-blue / grass-green hemisphere for bounce fill,
// and a cool ambient so shadowed sides read as pale blue, never black. The fog matches the
// horizon, so the far landscape fades into blue haze (aerial perspective).

/**
 * Sun brightness. With cel shading (scene/toon.tsx) the sun lights only the lit tone; the shadow
 * tone is the fill below, tuned to sit at about half the lit tone and lean cool.
 */
const SUN_INTENSITY = 1.7;
/** Sky above / grass below: the soft bounce fill. */
const HEMI_SKY = '#cfe4ff';
const HEMI_GROUND = '#86a85a';
const HEMI_INTENSITY = 1.45;
/** Cool lift so cast shadows stay blue-ish. */
const AMBIENT_COLOR = '#9fb2ff';
const AMBIENT_INTENSITY = 0.45;

/** Distance from the arena centre to the sun (just has to clear everything it lights). */
const SUN_DISTANCE = 60;
/** Half-size of the shadow camera: the 40 x 40 m arena plus a margin. */
const SHADOW_EXTENT = 26;

// Sun-warmed and valley haze in every fogged shader; must run before the first compile.
installAtmosphere();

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
        shadow-radius={isHighQuality() ? 2 : 1}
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
