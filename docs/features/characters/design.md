# Characters

**Status:** in progress · **Updated:** 2026-12-24 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

Silly playable characters and hats, picked in the lobby. They are pure looks: every character has the same body to the game, so the pick is about showing off and laughing at each other. Serves *Readable mess* (each friend is recognisable at a glance) and the party tone. User requests: "funny character customization"; then "more character designs and customizations … 5 more … graphics more in depth and detailed", with five funny animal photos as reference (a pug in underpants, a long-nosed borzoi, a kitten throwing its ears, a round pink-bellied puppy, a cat-owl). The five animals are original toy figures inspired by those photos. A second set of photos (2026-12-18: a pigeon in a tracksuit, a pigeon doctor, a horse in a nappy taking a selfie, a kitten knight, a grey waiting blob, a tiger sitting like a man, a horse with a human face) inspired seven more, and the request to give Meowl a true cat's face. The grey blob is our own design rather than a copy of the sculpture in the photo.

## Art style: painted toybox
- Chunky toy figures, still made in code with no model files. Since 2026-12-24 (user: "the character designs are very amateurish, make them more in depth and detailed") each body, head and paw is one smooth sculpted shape with blended features (lids, jowls, toes, creases), painted textures (fur masks, stripes, feather scallops, peel speckles, fabric knit and stitching) and baked shading in the creases, instead of a stack of primitives.
- **Soft painterly shading** ([D-014](../../GDD.md#decisions), replacing D-011's cel bands and ink outlines): a soft light-to-shadow ramp and a pale sky-coloured rim light on every surface, so figures sit in the [open-air world](../art/design.md) and still read against it.
- Saturated flat colours; big glossy cartoon eyes (iris, pupil and two glints); nothing realistic.
- **Detail:** every figure has small touches that reward a close look (Bolt's rivets and wind-up key, Clucky's costume zip, Nana's ripeness speckles, Sir Dent's bucket handle, Zib's holiday camera, Spike's ribs). Furry and feathery characters get **fur shading**: a fine painted mottle and a soft light fringe on the silhouette.
- Every character wears one piece in its **player colour** (scarf, chest panel, tabard, shirt, sneakers, plume) so teams and the scoreboard match.
- Exaggerated poses beat smooth animation: lean, squash, flail.

## Rules
1. Eighteen characters, all original:
   | Character | Look |
   |---|---|
   | Clucky | A grown adult in a chicken suit: plump white body, comb, beak, wing arms, tail feathers |
   | Bolt | Tin-can robot: box body and head, glowing cyan visor, antenna that wobbles, blinky chest lights |
   | Nana | A walking banana with sneakers and white cartoon gloves |
   | Sir Dent | A knight whose helmet is a dented bucket; plume and tabard in player colour |
   | Zib | One-eyed green alien tourist in a spotty shirt, two bobbing antennae |
   | Spike | Cool cactus with sunglasses, a flower on top and a scarf |
   | Pugsy | A grumpy, smug pug in underpants (player colour) and a dog tag; corkscrew tail |
   | Noodle | A borzoi with an absurdly long snout that arrives before the rest of him; bandana in player colour |
   | Mitts | A big-eyed tabby kitten whose **ears pop off when hit** and land back on its head; scarf in player colour |
   | Dumpling | A round sleeping puppy, mostly pink belly (which breathes); collar and dummy in player colour |
   | Meowl | A real cat's face (almond amber eyes with slit pupils, whisker pads, tabby stripes) on an owl's body; speckled wings with player-colour tips |
   | Pidge | A realistic street pigeon head (small round head, thick neck with a green-and-purple sheen, thin dark beak with a white cere, orange eyes) on a body in a zip-up tracksuit top and jeans; the chest chevron's top stripe is the player colour |
   | Dr. Coo | The same realistic pigeon head on a doctor: lab coat, stethoscope, name badge, tie in player colour |
   | Hoss | A horse in a nappy (tabs in player colour), holding a phone up in front for a mirror selfie |
   | Gerald | A dark horse with a disturbingly human face (worried brows, tired eyes, toothy grimace), in a polo shirt in player colour |
   | Purrcival | A fluffy kitten in plate armour holding a sword upright in front, blade above the ears; cape in player colour and a pink bow |
   | Lumpy | A soft, patient grey lump with a tiny head and a drooping snout, hands clasped on the belly; scarf in player colour |
   | Stripes | A big striped tiger built like your uncle at a barbecue; sweatband and wristbands in player colour |
2. **Wardrobe:** on top of any character, a hat, a face piece and an outfit, each optional:
   - Hats (10): none, party hat, propeller cap (spins faster in the air), top hat, traffic cone, crown, cat ears, beanie, cowboy hat, halo.
   - Face (6): nothing, shades, heart specs, monocle, moustache, clown nose.
   - Outfit (7): nothing, bow tie, dog tag, cape (player colour), tutu, briefs, floatie (with a rubber duck).
   Every piece fits every character. A piece a character already has built in (Pugsy's briefs and dog tag, Purrcival's cape) changes nothing; picked shades or heart specs replace Spike's own sunglasses.
3. Players pick in the lobby's dressing room: a preview of themselves on a little lit stage, rocking side to side; arrows beside it step through the characters; tabs for Character, Hat, Face and Outfit; a *Surprise me* button picks a random look. Everyone sees everyone's pick. The whole look is remembered for next time.
4. New players start as a different character per join slot, with no hat.
5. Characters can be changed in any phase; it never changes the hitbox. Eight characters come with a **signature weapon** only they can use, equipped when they're chosen ([weapons](../weapons/design.md) rule 5).
6. **Animation** is procedural from movement (`entities/player/locomotion.ts`): a gait driven by distance travelled (stride grows with speed, so feet don't skate) blending idle → walk → run, with legs that lift into the body as they swing, a bob twice a stride, a sway over the standing leg and a counter-twisting chest; legs turn toward the direction of travel, so strafing steps sideways and backpedalling steps back; the body leans with acceleration and banks into turns on springs that overshoot and settle; idle breathing. In the air: a stretch at takeoff, knees up rising, legs reaching down and arms up falling, a bicycle kick on the double jump, and a landing squash scaled by the fall. Slides drop and lean back with the lead leg out front, the other folded, the free hand dragging the ground and the head held level, leaving a dust trail; hard landings kick up dust too. Wall-runs tilt off the wall with the free hand on it. White flash when hit. The gun arm reaches from the shoulder to the aim with the weapon in the character's own fist, swinging out so it never clips the body or head; firing, reloading and aiming have per-weapon motions ([weapons](../weapons/design.md) rules 7–8).
7. **Posed arms:** Hoss and Purrcival hold their left arm in a fixed pose, so the phone and the sword stay where the photos have them; Lumpy's left hand rests on its belly and its right arm holds the gun.
8. **Quirks:** tails wag (faster at a run), Dumpling's belly breathes, Mitts's ears hop off and flip when it's hit. In the lobby preview the ears pop every few seconds to show off.

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| Characters | 18 | — | can you tell who's who across the arena? |
| Stride | 1.4 m + 0.2 m per m/s, per two steps | m | feet skating at sprint speed? |
| Leg swing / lift | 0.45 rad, 5 cm walking; 1.0 rad, 13 cm running | — | — |
| Lean | 0.14 rad at a run, +0.018 rad per m/s² of acceleration; bank 0.012 rad per (rad/s × m/s) | — | does the bank hide the crosshair? |
| Slide | lean back 0.5 rad, drop 30 cm | — | — |
| Landing squash | 4 % + 1.8 % per m/s of fall, at most 30 % | — | — |
| Hats | 10 | — | — |
| Face pieces | 6 | — | — |
| Outfits | 7 | — | does a cape or floatie make anyone harder to read? |
| Ear pop: flight time | 0.65 | s | long enough to notice, short enough to not look broken |
| Ear pop: height | 0.55 | m | — |
| Fur mottle / scale / fringe | 0.16 / 70 / 0.4 | — / per m / — | fur reads as fur, not noise, at fight distance |
| Triangle budget | 40k per bare character | triangles | frame rate with 4 players on Low |
| Hitbox | same capsule for all, 1.8 × 0.35 m | m | does a big-looking character feel unfair to shoot? |

## Edge cases
- An unknown character, hat, face or outfit sent to the server is refused with an error and nothing changes, even if other parts of the same request were fine.
- Noodle's snout and other parts (capes, floaties) stick out past the hitbox; shots that only touch them miss.
- Two friends can pick the same character; the player colour tells them apart.

## Open questions
- Emotes and colour variants per character later; unlocks are out of scope.
- [ASSUMPTION] Mitts throws its ears only when hit; should it also throw them on a kill or an emote?
