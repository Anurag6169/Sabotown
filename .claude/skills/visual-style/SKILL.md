---
name: visual-style
description: Sabotown's art direction and post-processing rules (@react-three/postprocessing). Use when adding models, materials, lighting, colors, visual effects (explosions, muzzle flash, hit flash), bloom/outline/pixelation, or anything about how the game looks.
---

# Visual style for Sabotown

## Look: painterly open-air (D-014, docs/features/art/design.md)
- The feel of a bright open-world adventure (soft paint, big sky, warm sun, blue haze, wind
  grass) with **all-original content**: never copy another game's characters, symbols,
  architecture or assets.
- **Materials:** use `<Toon color=… />` or `makeToon(params)` from `client/src/scene/toon.tsx`
  (MeshToonMaterial with the soft shared `toonGradient()` plus a pale rim light patched in by
  `patchRim`), never `meshStandardMaterial`. `Toon` takes `map` and `vertexColors` for
  painted surfaces. No ink outlines. A custom `onBeforeCompile` must call `patchRim` and use
  its own `customProgramCacheKey`.
- **Shared colours:** sky, fog/haze, sun direction and grass colours live in
  `client/src/scene/palette.ts`; read them, never hardcode copies.
- **Scene pieces:** `scene/Lighting.tsx` (sun, fill, fog, background), `scene/Sky.tsx` (dome,
  sun glow, clouds), `scene/Nature.tsx` (grass, cliffs, hills, trees), `scene/Arena.tsx`
  (playable ground and cover), `scene/Post.tsx` (bloom, grade, vignette).
- **Quality:** `isHighQuality()` from `client/src/systems/graphics.ts` (`?gfx=low|high`,
  saved in localStorage). Low: no grass, clouds or post-processing, smaller shadow map.
  e2e runs on low.
- Toon shading still needs `shadow-normalBias` on the sun to avoid acne.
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
- Glowing bits: `<Toon emissive=… />` (emissiveIntensity > 1) so Bloom picks them up.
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
| `Vignette` | Subtle, plus a red pulse when hurt. |
| `ToneMapping` | Keep colors consistent. |
| `Pixelation` | Optional "retro" mode toggle, not default. |

Not by default: depth of field, SSAO, motion blur, chromatic aberration (costly or makes
aiming harder). Ask before adding them.

## Performance budget
- Post-processing must be switchable via a "Graphics: Low / High" setting.
- Low: no post-processing, no grass or clouds, dpr 1.
- Hook into drei `<PerformanceMonitor>` to drop to Low automatically.
- Set `multisampling` on `<EffectComposer>` deliberately (0 on Low).

## Feedback effects (the comedy)
- Every hit: short white flash on the victim's material, small screen shake for the shooter.
- Explosions: pooled particle burst + bloom flash + sound. Exaggerate knockback.
- Deaths: ragdoll + a silly sound. Funny beats realistic.
