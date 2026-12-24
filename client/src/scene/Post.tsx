import { useMemo } from 'react';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { isHighQuality } from '../systems/graphics';
import { GradeEffect } from './grade';

// Post-processing: bloom, colour grade, vignette (docs/features/art/design.md). High quality only.
//
// The composer switches the renderer's own tone mapping off while mounted, so the scene
// reaches it in linear HDR; bloom works on that, then <ToneMapping> applies ACES and the
// shared grade (scene/grade.ts) follows. On low quality the renderer's CustomToneMapping does
// ACES + the same grade inside every material, so both qualities match in colour.

export function Post() {
  const grade = useMemo(() => new GradeEffect(), []);
  if (!isHighQuality()) return null;
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur luminanceThreshold={0.9} luminanceSmoothing={0.35} intensity={0.45} radius={0.75} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <primitive object={grade} />
      <Vignette offset={0.35} darkness={0.32} />
    </EffectComposer>
  );
}
