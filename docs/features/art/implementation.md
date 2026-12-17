# Art direction: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
Everything is built in code, with no model or image files. Lit surfaces share one material recipe: `MeshToonMaterial` with a soft 32-pixel light ramp (`toonGradient`), and a pale sky-coloured rim light that `patchRim` adds through `onBeforeCompile`. Painted surfaces get their look from two sources: canvas textures drawn once at start-up (ground, stone, rock, wood), or per-vertex colours baked when the geometry is built (cliffs, hills, mountains). Grass and flowers are instanced and their wind runs in the vertex shader. Static scenery is built once with `useMemo` and kept to a handful of draw calls; nothing outside the arena casts shadows. Sky, fog, sun and grass colours come from one shared palette, so the haze always matches the horizon. Quality is read once at start-up (`isHighQuality()`): low drops the grass, flowers, clouds and post-processing and uses smaller shadow maps, textures and meshes.

## Code map
| File / module | Role in this feature |
|---|---|
| `client/src/scene/toon.tsx` | `toonGradient`, `patchRim`, `makeToon`, `<Toon>` (takes `map` and `vertexColors`) |
| `client/src/scene/palette.ts` | sky, horizon and fog colours, fog range, sun direction and colour, grass colours |
| `client/src/systems/graphics.ts` | `graphics.quality` from `?gfx=` or localStorage, `isHighQuality`, `setGraphicsQuality` |
| `client/src/scene/Lighting.tsx` | background, linear fog, hemisphere and ambient fill, the sun and its shadow camera |
| `client/src/scene/Sky.tsx` | gradient sky dome with the sun disc and halo, following the camera; instanced clouds (high) |
| `client/src/scene/Post.tsx` | bloom, ACES tone mapping, saturation, contrast and vignette (high) |
| `client/src/scene/Nature.tsx`, `scene/nature/` | `Grass` (instanced blades and flowers with wind, high); `Landscape` (cliffs, hills, lake, mountains, instanced trees and boulders); `terrain.ts` builds the geometry; `noise.ts` is the seeded random and noise |
| `client/src/scene/Arena.tsx`, `scene/arena/` | painted ground and soil band, cover by type, grid while placing, spawn rings; `textures.ts` paints the canvases; `geometry.ts` classifies cover and builds metre-scaled UVs; `paint.ts` has the helpers |
| `client/src/ui/Hud.tsx` | `GraphicsPicker` (Low / High) on the connect screen |

## Data and config
- **Cover types** come from the collision boxes in `shared/src/arena.ts`, and each visual box is exactly its collider: height ≥ 4 m is a stone ruin, a footprint of at least 2.5 × 2.5 m is a rock tower, and anything else is wood.
- **Quality** is set by `?gfx=low|high` (it wins), else the saved `sabotown.gfx` in localStorage, else high. Changing it reloads the page, so the picker only shows before joining a room.
- **Fog vs far plane:** the camera's far plane is 300 m (`App.tsx`). The fog is full at `FOG_FAR`, the sky dome sits inside the far plane, and the mountains (out to about 270 m) bake their own haze from `HORIZON` instead of using fog.

## Deviations from design
- None known.

## History
- 2026-12-17: painterly look implemented (sky, lighting, post, grass and landscape, arena restyle).
