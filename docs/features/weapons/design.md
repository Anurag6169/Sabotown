# Wacky weapons

**Status:** in progress · **Updated:** 2026-12-24 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

Silly guns that each change how a fight plays: the Blaster, the Clucker (chicken gun) and the Zap-O-Matic (ray gun) for everyone, plus one signature weapon per character for eight of the animals. Every gun is a joke you can still win with. Serves *Chaos over fairness*. User request: "wacky guns … chicken gun which shoots eggs, ray guns, normal guns, futuristic guns, really weird guns". The base rules for health, hits and kills are in [combat](../combat/design.md).

## Rules
1. **Loadout** ([D-012](../../GDD.md#decisions)): each player picks one gun. You can change it in the lobby, between rounds (pick, place and score phases), or while dead waiting to respawn (keys 1–9 or the buttons); never while alive in a fight. A change refills the magazine.
2. Everyone starts with the **Blaster**: the hitscan gun from [combat](../combat/design.md).
3. **The Clucker** (chicken gun): a rubber chicken that lays eggs out of its beak.
   - Eggs are real projectiles you can see: they fly in an arc aimed so they come down where the crosshair points, and can be dodged.
   - A **direct hit** does big damage and splatters **yolk over the victim's screen** for a moment.
   - Every egg **splashes** when it lands: smaller damage to anyone nearby, falling off with distance, including the shooter (chaos).
   - Eggs that land on the floor **hatch a chick** that waddles off and vanishes. It does nothing, it's just funny.
4. **The Zap-O-Matic** (ray gun): a retro ray gun with fins and rings.
   - Hold the trigger for a **beam**: a wobbly glowing ray with rings rippling along it. It checks for hits several times a second; every tick does a little damage and a little push, so the damage comes from keeping it on someone.
   - The beam is a **noodle**: when it would miss, it bends to **cling to the player nearest the crosshair** inside a small cone, as long as they're in range and nothing solid is in the way. Clinging ticks count as body hits; headshots need real aim.
   - Zapped players flicker and jitter like a cartoon electrocution.
   - Short range: the beam fizzles out at its end.
5. **Signature weapons** ([D-015](../../GDD.md#decisions)): eight characters each own one weapon tied to who they are. Only that character can pick it, and choosing the character equips it (mid-fight while alive, only a weapon the new character can't use is swapped, for the Blaster). The shared guns stay open to everyone. User request: "Each of these weapons are related to the characters mentioned". All are thrown projectiles, like eggs:
   | Character | Weapon | What it does |
   |---|---|---|
   | Dumpling | **Rainbow Pop** | A giant rainbow lollipop, its swirl bigger than Dumpling's head, flinging water bombs that cycle through the six rainbow colours; each splashes its colour on walls and on the victim's screen |
   | Pidge | **Bajra Handful** | A handful of millet grains thrown in a fan of 9 pellets, a short-range shotgun |
   | Purrcival | **Excalipurr** | Throws the sword it holds, end over end, for one big hit; the sword sticks in walls and Purrcival is empty-pawed until it "fetches another" (reload) |
   | Noodle | **Sinus Cannon** | Sneezes green snot from the tip of its long nose; slimes walls and drips down the victim's screen |
   | Mitts | **Ear Yeet** | Throws both its own ears (2 pellets); its head is bare until they grow back (reload) |
   | Dr. Coo | **Booster Shots** | Rapid, fast, flat syringe darts that stick in walls; a hit makes the victim's view wobble dizzily |
   | Hoss | **Selfie Flash** | Fires a phone flash: a fast blob of light that bursts on impact and whites out the victim's screen |
   | Stripes | **Ash Flick** | Lobs a lit cigarette that bursts into a lingering smoke cloud, and a victim's screen fogs over |
6. **Screen effects:** a direct hit from a weapon with one covers the victim's screen for a moment: yolk (Clucker), paint, snot, flash, dizzy or smoke.
7. **Aiming** (user request: "scope ins for weapons being thrown"): hold the right mouse button to scope in. The view zooms and the camera tucks in tighter over the right shoulder; mouse look slows by the same ratio as the zoom. Thrown weapons also show their **throw arc**: soft dots in the weapon's colour flowing from the hand to where the throw will land, a splash-sized ring at the landing spot, and a pulsing marker when it will hit a player directly. Pellet weapons (Bajra, Ear Yeet) draw each pellet's path. The arc is the real flight: same start, aim and step as the server. The crosshair closes in while scoped and turns orange when the arc ends on a player; the Blaster adds a light scope ring. Aiming stops on release, death, unlocking the mouse or the fight ending.
8. **Feel:** firing kicks the camera (guns tip up, throws punch forward); visual only, shots still go where the crosshair points. Every weapon has its own **hold, fire and reload animation** on the character (lollipop flick and lick, grain scatter, overhand sword throw, sneeze, ear yank, dart flick, phone flash, cigarette flick). Throws still leave on the click (no wind-up delay), so the character is posed at the release and follows through: the arm stretches out and carries on down and across, the chest turns through, the body lunges and settles, and a cel **swoosh** draws the wind-up path (over the head, out wide or round the wrist) for 0.17 s. Gun reloads take **both hands**: the Blaster's magazine drops out of the grip, the left hand fetches a new one from the hip, slaps it in and racks the slide; the Clucker gets two eggs stuffed into its back; the Zap-O-Matic has its cell swapped at the back. Each beat (magazine seated, slide racked, egg in) jolts the gun. While aiming, guns come up with the off hand on the barrel and throwers cock their arm with the off arm pointing at the target. A thrown item leaves from the tip of what the character holds and joins its real path within a blink.
9. Kills by any gun are weapon kills (+1, [round flow](../round-flow/design.md)); each weapon's feed verb: "blasted", "egged", "zapped", "splashed", "peppered", "skewered", "sneezed on", "eared", "vaccinated", "posted", "smoked".

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| Clucker fire rate | 2.5 | eggs/s | — |
| Clucker magazine / reload | 6 / 2 | eggs / s | — |
| Egg speed / gravity | 30 / 14 | m/s, m/s² | too easy to dodge at range? |
| Egg radius | 0.12 | m | — |
| Egg lifetime | 3 | s | — |
| Direct hit | 35 | HP | 3 eggs to kill: Clucker vs Blaster balance |
| Splash radius | 1.8 | m | — |
| Splash damage | 20 at the centre → 5 at the edge | HP | self-damage too punishing? |
| Knockback | 6 direct / up to 6 splash | m/s | — |
| Aim range (arc solved up to) | 60 | m | — |
| Yolk on screen | 1.5 | s | annoying-funny or just annoying? |
| Zap-O-Matic tick rate | 12 | ticks/s | — |
| Zap-O-Matic damage per tick | 5 body / 8 head | HP | 20 body ticks (1.7 s) to kill: Zap-O-Matic vs Blaster balance |
| Zap-O-Matic charge / recharge | 36 ticks (3 s of beam) / 2 | ticks / s | — |
| Zap-O-Matic range | 20 | m | too short to be useful? |
| Zap-O-Matic cling cone | 8 | ° from the crosshair | too sticky at close range? |
| Zap-O-Matic knockback | 1.2 per tick | m/s | enough to shove someone into a trap? |
| Scope zoom | Blaster 1.8, Zap-O-Matic 1.35, throws 1.06–1.3 | × | — |
| Scope ease in/out | 0.15 | s | snappy enough? |

Signature weapons [ASSUMPTION] (all starting guesses; player HP is 100):

| Weapon | Fire rate /s | Magazine / reload s | Speed m/s / gravity m/s² | Direct HP | Splash (radius m: centre → edge HP) | Knockback m/s | Pellets (spread) | Screen | Watch in playtests |
|---|---|---|---|---|---|---|---|---|---|
| Rainbow Pop | 4 | 14 / 2.2 | 26 / 12 | 18 | 1.6: 10 → 3 | 3 | 1 | paint 1.6 s | spammy? |
| Bajra Handful | 1.4 | 5 / 2 | 30 / 9 | 9 per grain | — | 1 | 9 (6°) | — | 81 HP point blank: too strong close up? |
| Excalipurr | 1 | 1 / 1.3 | 34 / 6 | 55 | — | 9 | 1 | — | two hits kill: too swingy? |
| Sinus Cannon | 3 | 10 / 2.5 | 22 / 16 | 22 | 1.2: 8 → 2 | 2 | 1 | snot 2.2 s | snot too blinding? |
| Ear Yeet | 1.5 | 1 / 1.1 | 28 / 10 | 24 per ear | — | 4 | 2 (2.5°) | — | — |
| Booster Shots | 5 | 8 / 2 | 50 / 3 | 14 | — | 1 | 1 | dizzy 1.6 s | dizziness nauseating? |
| Selfie Flash | 2 | 6 / 2.5 | 60 / 0.5 | 16 | 2: 8 → 2 | 1 | 1 | flash 1.1 s | — |
| Ash Flick | 1.5 | 4 / 2.4 | 24 / 14 | 25 | 2.5: 12 → 4 | 2 | 1 | smoke 2.5 s; cloud lingers 4.5 s | cloud a real cover tool? |

## Edge cases
- A target out of reach of the arc gets a 45° lob toward it.
- Eggs can't hit their own shooter directly, only splash them.
- Eggs in the air when a fight ends are gone.
- Changing gun while alive in a fight is refused with a message.
- Pellets (bajra grains, ears) fan out in a fixed pattern, not at random, so every screen draws them on the same paths; each pellet hits on its own.
- Changing character to one with a signature in the lobby, between rounds or while dead equips it; changing to another character drops a signature that isn't theirs.
- The beam clings to one player at a time: the one nearest the crosshair. Cover between the gun and that player stops the cling, and the beam ends at the wall.

## Open questions
- Next guns (ideas from the user): futuristic guns, "really weird" guns.
- [ASSUMPTION] Signature weapons are exclusive to their character and auto-equipped (the user said each is "related to" its character); every number in the signature table.
- [ASSUMPTION] Smoke clouds only block sight; they do no damage over time.
- [ASSUMPTION] Splash hurts the shooter; [ASSUMPTION] no headshots for eggs.
- [ASSUMPTION] The Zap-O-Matic's noodle clinging (the user asked for "ray guns" with no details); [ASSUMPTION] another player standing in the bent beam's path isn't hit.
