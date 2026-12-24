---
name: visual-style
description: Sabotown's art direction and post-processing rules (@react-three/postprocessing). Use when adding models, materials, lighting, colors, visual effects (explosions, muzzle flash, hit flash), bloom/outline/pixelation, or anything about how the game looks.
---

# Visual style for Sabotown

## Look: open-air world, cel shading with bits of realism (D-014, D-017, docs/features/art/design.md)
- The feel of a bright open-world adventure (soft paint, big sky, warm sun, blue haze, wind
  grass) with **all-original content**: never copy another game's characters, symbols,
  architecture or assets.
- **Materials:** use `<Toon color=… />` or `makeToon(params, gloss)` from
  `client/src/scene/toon.tsx` (MeshToonMaterial whose sun light `patchRim` replaces with cel
  shading: two flat tones split by a crisp line, banded cast shadows, a crisp rim on sunlit
  silhouettes), never `meshStandardMaterial`. `Toon` takes `map` and `vertexColors` for painted
  surfaces and `gloss` (0-1) for shiny things (a hard highlight plus a mirrored sky/ground
  horizon): metal about 0.8, plastic 0.3. A painted texture can carry its own gloss: add its name
  to `SURFACE_GLOSS` and make it through a `paint()` that calls `tagGloss`. A custom
  `onBeforeCompile` must call `patchRim` (with `.call(this, shader)` to keep `gloss`) and use its
  own `customProgramCacheKey`.
- **Ink outlines:** characters, held weapons and placed traps sit inside `<Ink>` from
  `client/src/scene/ink.tsx` (an inverted-hull line in the part's darkened colour); the arena and
  nature get none. A solid lit part is outlined unless its material is transparent, double-sided
  or has `userData.noInk`. On Low only `<Ink low>` groups (traps) are outlined.
- **Effects:** fire, smoke and dust use `celFxMaterial` from `client/src/scene/fx.tsx` (two
  flat tones, break up via `uProgress` instead of fading); `<Explosion>` for blasts.
- **Low graphics:** keep per-pixel extras (noise, extra fog code, outlines on detailed models) High
  only: e2e tests run on software WebGL and time out when Low gets heavier.
- **Fog:** `scene/atmosphere.ts` rewrites three's fog chunks (sun-warmed and valley haze). A
  custom shader that takes fog must use `#include <fog_vertex>` after `mvPosition` is set.
- **One key light:** each directional light draws its own light/shadow line, so a scene has one
  sun (or key) and fills it with hemisphere and ambient light, never extra directional fills.
- **Shared colours:** sky, fog/haze, sun direction and grass colours live in
  `client/src/scene/palette.ts`; read them, never hardcode copies.
- **Scene pieces:** `scene/Lighting.tsx` (sun, fill, fog, background), `scene/Sky.tsx` (dome,
  sun glow, clouds), `scene/Nature.tsx` (grass, cliffs, hills, trees), `scene/Arena.tsx`
  (playable ground and cover), `scene/Post.tsx` (bloom, grade, vignette).
- **Quality:** `isHighQuality()` from `client/src/systems/graphics.ts` (`?gfx=low|high`,
  saved in localStorage). Low: no grass, clouds, bloom or vignette, smaller shadow map (the colour grade stays).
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
| `ToneMapping` | ACES, then the shared grade (`GradeEffect` from `scene/grade.ts`). |
| Colour grade | One grade only, in `scene/grade.ts`: tune its constants, never stack `HueSaturation`/`BrightnessContrast` on top. On Low the renderer's `CustomToneMapping` runs the same grade (set by `gradedRenderer` in each Canvas `onCreated`), so a new Canvas must call it too, and custom shaders must `#include <tonemapping_fragment>`. |
| `Pixelation` | Optional "retro" mode toggle, not default. |

Not by default: depth of field, SSAO, motion blur, chromatic aberration (costly or makes
aiming harder). Ask before adding them.

## Performance budget
- Post-processing must be switchable via a "Graphics: Low / High" setting.
- Low: no post-processing passes (the grade runs in tone mapping), no grass or clouds, dpr 1.
- Hook into drei `<PerformanceMonitor>` to drop to Low automatically.
- Set `multisampling` on `<EffectComposer>` deliberately (0 on Low).

## Feedback effects (the comedy)
- Every hit: short white flash on the victim's material, small screen shake for the shooter.
- Explosions: `<Explosion>` (cel fireball, smoke that breaks up, shock ring) + sound. Exaggerate knockback.
- Deaths: ragdoll + a silly sound. Funny beats realistic.
