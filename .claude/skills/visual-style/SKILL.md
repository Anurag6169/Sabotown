---
name: visual-style
description: Sabotown's art direction and post-processing rules (@react-three/postprocessing). Use when adding models, materials, lighting, colors, visual effects (explosions, muzzle flash, hit flash), bloom/outline/pixelation, or anything about how the game looks.
---

# Visual style for Sabotown

## Look
- Goofy low-poly "slop game": chunky shapes, saturated flat colors, readable silhouettes.
- Assets: Kenney and Quaternius packs, Mixamo animations. Keep models < 5k triangles (players < 10k).
- Materials: `MeshStandardMaterial` with flat colors or small texture atlases. Use `flatShading` if it fits.
- Readability beats beauty: a player must be able to see every trap at a glance.
  - Traps get a bright danger color (orange/red) or a visible outline.
  - Each player has a strong team/player color on body or hat.

## Lighting
- One directional "sun" with shadows + hemisphere/ambient fill. Keep shadow map ≤ 2048
  and the shadow camera tight around the arena.
- Bake or fake where possible; avoid many real-time point lights (each one costs).

## Post-processing
Use `@react-three/postprocessing` (`<EffectComposer>`), mounted once at the scene root.
Allowed effects:
| Effect | Use |
|---|---|
| `Bloom` (`mipmapBlur`, `luminanceThreshold` ≈ 1) | Only things that should glow: explosions, muzzle flash, trap lights. Make them glow with `emissive` + `emissiveIntensity > 1` and `toneMapped={false}`, so normal surfaces don't bloom. |
| `Outline` (with `<Selection>`/`<Select>`) | Trap ghost preview while placing, and highlighted/hovered items. |
| `Vignette` | Subtle, plus a red pulse when hurt. |
| `ToneMapping` | Keep colors consistent. |
| `Pixelation` | Optional "retro" mode toggle, not default. |

Not by default: depth of field, SSAO, motion blur, chromatic aberration (costly or makes
aiming harder). Ask before adding them.

## Performance budget
- Post-processing must be switchable via a "Graphics: Low / High" setting.
- Low: no bloom, no outline (use a colored material instead), dpr 1.
- Hook into drei `<PerformanceMonitor>` to drop to Low automatically.
- Set `multisampling` on `<EffectComposer>` deliberately (0 on Low).

## Feedback effects (the comedy)
- Every hit: short white flash on the victim's material, small screen shake for the shooter.
- Explosions: pooled particle burst + bloom flash + sound. Exaggerate knockback.
- Deaths: ragdoll + a silly sound. Funny beats realistic.
