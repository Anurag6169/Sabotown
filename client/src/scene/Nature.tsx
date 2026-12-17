import { isHighQuality } from '../systems/graphics';
import { Grass } from './nature/Grass';
import { Landscape } from './nature/Landscape';

// Grass, flowers, the plateau's cliffs and the distant landscape (docs/features/art/design.md).
// High quality adds the grass and flowers on the plateau and denser scenery; low keeps the
// landscape with fewer trees and rocks. About 9 draw calls in total, none casting shadows.
export function Nature() {
  const high = isHighQuality();
  return (
    <>
      <Landscape high={high} />
      {high && <Grass />}
    </>
  );
}
