import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { isHighQuality } from '../systems/graphics';

// Post-processing: bloom, colour grade, vignette (docs/features/art/design.md). High quality only.
//
// The composer switches the renderer's own tone mapping off while mounted, so the scene
// reaches it in linear HDR; bloom works on that, then <ToneMapping> applies the same ACES
// curve the renderer uses on low quality (R3F's default), so both qualities match in colour.
// The grade is gentle: a little more saturation and contrast, and a soft vignette.

export function Post() {
  if (!isHighQuality()) return null;
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur luminanceThreshold={0.9} luminanceSmoothing={0.35} intensity={0.45} radius={0.75} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <HueSaturation saturation={0.12} />
      <BrightnessContrast brightness={0.02} contrast={0.06} />
      <Vignette offset={0.35} darkness={0.35} />
    </EffectComposer>
  );
}
