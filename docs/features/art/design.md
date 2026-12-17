# Art direction

**Status:** in progress · **Updated:** 2026-12-17 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

How Sabotown looks. User request: graphics "like Zelda Breath of the Wild" (reference: the 2017 Switch presentation trailer), replacing the hard cel-shaded look ([D-014](../../GDD.md#decisions)). We match the *feel* of that open-air painterly style with our own original content: no Nintendo characters, symbols, architecture or assets. Serves *Readable mess*: a bright, clear world where every trap still pops.

## The look
1. **Painterly shading.** Soft two-tone light: a bright, slightly cool shadow side, a soft step to full sunlight, and a warm rim of light on silhouettes. No ink outlines. All lit surfaces use `<Toon>` (`client/src/scene/toon.tsx`).
2. **Big open sky.** A tall gradient sky (deep blue overhead → pale blue-white at the horizon), a warm sun with a glow, and soft drifting cumulus clouds.
3. **Aerial perspective.** Distance fades into a pale blue haze (fog matched to the horizon colour), so the far landscape reads as layers of blue.
4. **Warm sunlight.** One strong, slightly golden sun casting soft shadows, with a sky-blue fill from above and a green-ish bounce from the grass below.
5. **Lush grass.** The arena is a grassy plateau: dense short grass that sways in the wind in waves, with a few flowers. Grass is visual only (it never blocks shots or movement).
6. **Painted materials.** Surfaces carry gentle low-frequency colour variation (brushy noise), not photo textures: weathered stone for walls, warm wood for low cover, sun-bleached rock for towers.
7. **A world beyond the edge.** Under and around the arena: the plateau's rocky cliffs dropping away, rolling hills and mountains fading into haze, scattered round-canopy trees. The fall-off edge must stay obvious.
8. **Post-processing.** Soft bloom on bright things (sun, sky glow, glowing trap parts), a gentle warm colour grade with a little more saturation, a light vignette.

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
| Rim light strength | 0.35 | — | — |
| Frame rate target | 60 at 1080p on a mid laptop (high), 30+ on software rendering (low) | fps | — |

## Quality levels
- **High:** everything above.
- **Low** (`?gfx=low`, used by tests): same palette, sky and lighting, but no grass, no clouds, no post-processing and cheaper shadows.

## Open questions
- Day/night or weather? Not now.
