# Movement

**Status:** in progress · **Updated:** 2026-12-17 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

Fast, momentum-driven movement in the style of Titanfall 2: sprint, slide, slide-hop, wall-run, wall-jump, double jump and pull up over ledges. Moving well should feel like a skill of its own and a way to escape your own traps. Serves *Chaos over fairness* (everyone flies around the arena they rigged) and *Short rounds, fast comebacks* (you're back in the fight in seconds). User request, reference: "Titanfall 2 movement explained in 2 min" (Mokeysniper).

## Rules
1. **Run and sprint.** Holding forward sprints automatically; strafing and backpedalling are slower. There is no sprint key.
2. **Momentum.** Speed carries between moves. The ground slows you quickly when you let go; the air barely slows you, and steering in the air turns you without braking.
3. **Slide.** Crouch (C or Shift) while running fast starts a slide: a burst of extra speed, then a long, slow glide. The burst only comes once every 2 s, so spamming slide doesn't stack. Crouching while slow just walks slowly.
4. **Slide-hop.** Jumping out of a slide keeps all its speed. Landing while still holding crouch slides again, so a chain of slide-hops stays fast.
5. **Jump and double jump.** One jump from the ground, plus one double jump in the air. The double jump can turn your momentum toward where you're steering. A jump a moment after running off a ledge still counts as a ground jump (coyote time).
6. **Wall-run.** In the air, moving fast and holding forward next to a wall, you run along it: gravity barely pulls, and you speed up toward wall-run speed in the direction you face. It ends when you let go of forward, slow down, leave the wall, or after 1.75 s.
7. **Wall-jump.** Jump during a wall-run to kick off the wall, outward and up. It gives the double jump back, so wall-to-wall chains work. The same wall can't be grabbed again for a moment.
8. **Mantle.** Moving forward in the air into a ledge you can almost reach pulls you up onto it.
9. **Hits still shove.** Knockback from shots and traps is added on top of your own speed and fades on its own; a launch (bounce pad, mine) cancels slides and wall-runs.
10. The camera tilts away from the wall on wall-runs, drops on slides and widens its view as you speed up.

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| Gravity | 20 | m/s² | jumps feel floaty or heavy? |
| Run (strafe / back) speed | 7 | m/s | — |
| Sprint speed | 10 | m/s | can you outrun a blade? |
| Crouch walk speed | 3.5 | m/s | — |
| Ground accel / friction | 12 / 8 | per s | stops feel snappy, not icy |
| Stop speed | 3 | m/s | — |
| Air accel | 3 | per s | air strafing too strong? |
| Max horizontal speed | 18 | m/s | chains that break the arena |
| Jump height | 1.2 | m | — |
| Double jump height | 1.1 | m | — |
| Coyote time | 0.12 | s | — |
| Slide: min start speed / boost / boost cooldown | 7.5 / +3 / 2 | m/s, m/s, s | slide spam |
| Slide friction / ends below | 0.6 / 5 | per s, m/s | slides too long? |
| Wall-run: min speed / target speed / accel | 5 / 11 / 8 | m/s, m/s, m/s² | — |
| Wall-run gravity | 15 % | of gravity | — |
| Wall-run max time | 1.75 | s | — |
| Wall-run reach | 0.35 | m beyond the body | grabbing walls you didn't mean to |
| Wall-jump out / up | 7 / 7.5 | m/s | — |
| Wall re-grab delay | 0.3 | s | — |
| Mantle lift | 7.5 | m/s up | — |
| Camera FOV | 70 → 82 | ° from run to top speed | motion sickness |
| Camera wall-run tilt / slide drop | 0.14 rad / 0.45 m | — | — |

## Edge cases
- Wall-runs only stick to near-vertical surfaces met at a glancing angle; running straight at a wall doesn't start one.
- Collisions never add speed: hitting a wall keeps only the part of your speed that slides along it.
- Bumping a ceiling stops upward speed.
- Dead or outside fights, movement is frozen.

## Open questions
- [ASSUMPTION] No sprint key and no toggle crouch; C, Shift both slide. Ctrl isn't used because Ctrl+W closes the browser tab.
- [ASSUMPTION] No slide-jump speed cap besides the 18 m/s max: is bunny-hopping too strong?
- Does the 40 × 40 m arena need more and longer wall-run walls once people learn the moves?
