# Art direction: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] The game still plays end to end with the new scene on low quality (software WebGL). *(`e2e/online.spec.ts`: every test opens `/?gfx=low`)*
- [ ] On high: gradient sky, sun glow, clouds, blue haze, wind grass with flowers, cliffs, hills, trees and mountains all show, with no console errors. *(not proven: checked by eye from screenshots on 2026-12-17)*
- [ ] Traps stay readable in the grass: the landmine, bounce pad and spinning blade are visible from the fight camera and the build camera. *(not proven: checked by eye from screenshots on 2026-12-17)*
- [ ] The placement grid shows only while placing. *(not proven: checked by eye from screenshots on 2026-12-17)*
- [ ] 60 fps at 1080p on high on a mid laptop. *(not proven: one hardware-GPU run hit the 180 fps display cap; no mid-laptop run yet)*

## Playtest checks
1. Fight on high for a round: does the grass ever hide a landmine or a friend's feet?
2. From the build camera, is the fall-off edge obvious?
3. Does the haze make the far side of the arena or the mountains look washed out?
4. Low vs high on the same machine: does low still look like the same world?

## History
- 2026-12-17: criteria written.
