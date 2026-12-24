# Art direction

**Status:** in progress · **Updated:** 2026-12-24 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

How Sabotown looks. User request: graphics "like Zelda Breath of the Wild" (reference: the 2017 Switch presentation trailer), replacing the hard cel-shaded look ([D-014](../../GDD.md#decisions)); then (2026-12-24) "zelda-esque cel shading with bits of realism", one consistent art style, reworked step by step ([D-017](../../GDD.md#decisions)). We match the *feel* of that open-air painterly style with our own original content: no Nintendo characters, symbols, architecture or assets. Serves *Readable mess*: a bright, clear world where every trap still pops.

## The look
1. **Cel shading with bits of realism.** The sun paints two flat tones split by a crisp line: a lit tone and a cool shadow tone at about half its brightness (the sky and bounce fill, never black). Cast shadows snap to the same two tones. Realism comes in small doses: inside the lit tone surfaces still turn gently with the light so forms read as solid, painted textures and baked crease shading stay, and shiny things (`gloss`) get a hard-edged highlight. A crisp rim of light catches sunlit silhouettes (not the ground). All lit surfaces use `<Toon>` (`client/src/scene/toon.tsx`).
2. **Ink outlines on actors.** Characters, held weapons and placed traps get a thin ink line round their silhouette and where one part crosses another; the arena, cover and nature don't, so anything that can move or hurt you pops off the background. Each line is its part's own colour darkened toward a warm near-black ink, and it thins with distance. Thin double-sided cloth (capes, skirts) and tiny bits go without. Wrap a group in `<Ink>` (`client/src/scene/ink.tsx`). High only for characters (see Quality levels).
3. **Big open sky.** A tall gradient sky (deep blue overhead → pale blue-white at the horizon), a warm sun with a glow, and soft drifting cumulus clouds. Clouds are cel shaded: a sunlit white and a cool shade split by a crisp, scalloped line, a deeper underside and a crisp silver lining. Thin painted cirrus wisps streak the high sky (High only). Sky and haze warm toward the sun together, so the horizon has no seam.
4. **Aerial perspective.** Distance fades into a pale blue haze (fog matched to the horizon colour), so the far landscape reads as layers of blue. Two touches of realism (`client/src/scene/atmosphere.ts`): the haze turns golden looking toward the sun, and a thicker mist sits in the low ground under the plateau, so the drop reads as deep.
5. **Warm sunlight.** One strong, slightly golden sun casting soft shadows, with a sky-blue fill from above and a green-ish bounce from the grass below.
6. **Lush grass.** The arena is a grassy plateau: dense short grass that sways in the wind in waves, with a few flowers. Grass is visual only (it never blocks shots or movement).
7. **Painted materials.** Surfaces carry gentle low-frequency colour variation (brushy noise), not photo textures: weathered stone for walls, warm wood for low cover, sun-bleached rock for towers. Untextured surfaces get a soft brush variation in brightness (High only), so flat colour reads as painted. **Shiny things** (metal, armour, plastic, glass) get `gloss`: a hard sun highlight plus a mirrored horizon, a lighter sky band over a darker ground band split by a crisp line, so metal reads as metal on any shape. Steel, tin, galvanised, mail and leather textures carry their gloss themselves (`SURFACE_GLOSS` in `toon.tsx`).
8. **A world beyond the edge.** Under and around the arena: the plateau's rocky cliffs dropping away, rolling hills and mountains fading into haze, scattered round-canopy trees. The fall-off edge must stay obvious. Nature is cel shaded like everything else: tree canopies shade as one soft mass with a leafy, broken light/shadow edge, a soft rim and a gentle sway; the hills carry big lush and dry grass patches; boulders are chunky flat facets; the lake is glossy and mirrors the sky (`client/src/scene/nature/natureShaders.ts`).
9. **Cel effects.** Fire, smoke and dust are two flat tones split by a crisp, scalloped line, never soft gradients, and they end by breaking up (a noise pattern eats them away with a crisp, charred edge) instead of fading. A landmine goes off as a glowing yellow-orange fireball, then smoke puffs that rise and break apart, and a shock ring on the ground. Muzzle flashes are spiky cartoon stars that flicker; impact bursts are faceted shards (`client/src/scene/fx.tsx`).
10. **Post-processing.** Soft bloom on bright things (sun, sky glow, glowing trap parts) and a light vignette, High only.
11. **Colour grade.** One sunny storybook grade over everything (`scene/grade.ts`): warm highlights, shadows lifted toward a cool blue-violet so they never go black, a soft S-curve, and richer colour (more for dull colours, so the sky and haze gain blue without the grass going neon). High runs it as a post pass; Low runs the same code inside every material's tone mapping, so both qualities have the same colours.

## Readability rules (they beat beauty)
- Traps keep their danger colours (red/orange) and must stand out against green grass.
- Players stay saturated, and their player colour stays visible.
- Grass is short enough (≤ 25 cm) that landmines, pads and feet stay visible.
- The placement grid shows only while placing.

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| Grass height | 15–25 | cm | hides landmines? |
| Fog | starts ~60 m, fully hazy ~300 m (the camera far plane) | m | arena far side washed out? |
| Light/shadow line | at cos 0.08 between surface and sun, anti-aliased | — | does the line crawl on curved shapes? |
| Shadow tone | about half the lit tone, cool | — | too dark to read faces in shadow? |
| Rim light strength | 0.32, crisp, from fresnel 0.68 | — | — |
| Gloss | steel 0.9, tin 0.75, galvanised 0.55, mail 0.45, leather 0.3; weapon metal 0.8, plastic 0.3; horizon bands ×1.15 sky / ×0.58 ground at full gloss | — | does armour look dirty in the ground band? |
| Brush variation | ±6 %, 5 blotches per metre, fading out from 15 m to 40 m | — | blotchy faces up close? |
| Canopy leaf breakup | 0.5 normal tilt, 3.4 clumps per canopy metre; rim 0.12; sway 6 cm at the top | — | trees look camouflage-patterned? |
| Hill patches | ±20 % brightness, about 22 m across; dry tint in some patches | — | — |
| Sun-warmed haze | toward the sun: up to 60 % of the way to #f7dfb4, falloff power 3 | — | — |
| Valley mist | up to 40 %, below 22 m under the arena (full at 50 m), from 30 m away | — | does the drop still look dangerous? |
| Cirrus | opacity 0.2, above 8° (High only) | — | — |
| Colour grade | shadows +7 % toward #4b5a92; highlights tinted toward #ffeccb by up to 30 % (brightness kept); S-curve 0.18; saturation +12 %, plus up to +18 % for dull colours | — | danger orange still pops against the greens? |
| Ink line width | 0.6 % of screen height near, thinning to 45 % of that from 6 m to 40 m | — | lines too heavy on small characters far away? |
| Frame rate target | 60 at 1080p on a mid laptop (high), 30+ on software rendering (low) | fps | — |

## Quality levels
- **High:** everything above.
- **Low** (`?gfx=low`, used by tests): same palette, sky, lighting, gloss, effects and colour grade, but no grass, no clouds, no bloom or vignette and cheaper shadows; and none of the per-pixel extras that software rendering feels: no ink lines on characters (traps keep theirs), no brush variation, no leafy canopies or hill patches, no sun-warmed or valley haze, no cirrus.

## Open questions
- Day/night or weather? Not now.
