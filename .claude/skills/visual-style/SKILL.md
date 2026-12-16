---
name: visual-style
description: Sabotown's art direction and post-processing rules (@react-three/postprocessing). Use when adding models, materials, lighting, colors, visual effects (explosions, muzzle flash, hit flash), bloom/outline/pixelation, or anything about how the game looks.
---

# Visual style for Sabotown

## Look: cel-shaded "toybox" (D-010, D-011, docs/features/characters/design.md)
- **Cel shading everywhere:** use `<Toon color=…/>` from `client/src/scene/toon.tsx`
  (MeshToonMaterial with the shared three-band `toonGradient()`), never
  `meshStandardMaterial`. Put `<Ink />` inside every solid mesh bigger than ~6 cm
  (`<Ink thickness={INK_THICK} />` for arena pieces). drei `Outlines` thickness is in
  **screen pixels** when `screenspace` is false (the default), not metres.
- Lighting for toon: ambient ~0.7 + one strong sun ~2.8 with `shadow-normalBias` (toon
  bands make shadow acne very visible). Hemisphere light only as a faint tint.
- Chunky toy figures built from primitives in code (balls, boxes, cylinders, cones),
  saturated flat colors, big googly eyes.
  Silly and original: never copy a known game's characters or look.
- Characters live in `client/src/entities/player/models.tsx` and place a shared `Rig`
  (legs, arms, head, spin); `Avatars.tsx` poses them procedurally. A new character must fit
  the 1.8 m capsule (feet at y = -0.9, facing -Z), wear one piece in the player color, and
  leave the gun to `Avatars` (it sits at `MUZZLE_OFFSET`).
- Exaggerated poses beat smooth animation: lean, squash on landing, flail in the air.
- Model files (Kenney/Quaternius packs, Mixamo animations) only if the user picks a
  different style later. Keep models < 5k triangles (players < 10k).
- Glowing bits: `<Toon emissive=… />` (emissiveIntensity > 1) for bloom later.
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
