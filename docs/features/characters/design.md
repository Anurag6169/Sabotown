# Characters

**Status:** in progress · **Updated:** 2026-12-17 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

Silly playable characters and hats, picked in the lobby. They are pure looks: every character has the same body to the game, so the pick is about showing off and laughing at each other. Serves *Readable mess* (each friend is recognisable at a glance) and the party tone. User request: "funny character customization".

## Art style: painted toybox
- Chunky toy figures built from simple shapes (balls, boxes, cylinders, cones), no model files.
- **Soft painterly shading** ([D-014](../../GDD.md#decisions), replacing D-011's cel bands and ink outlines): a soft light-to-shadow ramp and a pale sky-coloured rim light on every surface, so figures sit in the [open-air world](../art/design.md) and still read against it.
- Saturated flat colours; big googly eyes; nothing realistic.
- Every character wears one piece in its **player colour** (scarf, chest panel, tabard, shirt, sneakers, plume) so teams and the scoreboard match.
- Exaggerated poses beat smooth animation: lean, squash, flail.

## Rules
1. Six characters, all original:
   | Character | Look |
   |---|---|
   | Clucky | A grown adult in a chicken suit: plump white body, comb, beak, wing arms, tail feathers |
   | Bolt | Tin-can robot: box body and head, glowing cyan visor, antenna that wobbles, blinky chest lights |
   | Nana | A walking banana with sneakers and white cartoon gloves |
   | Sir Dent | A knight whose helmet is a dented bucket; plume and tabard in player colour |
   | Zib | One-eyed green alien tourist in a spotty shirt, two bobbing antennae |
   | Spike | Cool cactus with sunglasses, a flower on top and a scarf |
2. Six hats on top of any character: none, party hat, propeller cap (spins faster in the air), top hat, traffic cone, crown.
3. Players pick in the lobby, with a turning preview of themselves. Everyone sees everyone's pick. The pick is remembered for next time.
4. New players start as a different character per join slot, with no hat.
5. Characters can be changed in any phase; it never changes the rules or the hitbox.
6. **Animation** is procedural from movement: run cycle and bob from speed, lean into a sprint, tuck legs and flail arms in the air, lean back on slides, tilt off the wall on wall-runs, squash on landing, white flash when hit. The gun arm always points where the gun points.

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| Characters | 6 | — | can you tell who's who across the arena? |
| Hats | 6 | — | — |
| Hitbox | same capsule for all, 1.8 × 0.35 m | m | does a big-looking character feel unfair to shoot? |

## Edge cases
- An unknown character or hat sent to the server is refused with an error and nothing changes.
- Two friends can pick the same character; the player colour tells them apart.

## Open questions
- More characters, outfits and emotes later; unlocks are out of scope.
