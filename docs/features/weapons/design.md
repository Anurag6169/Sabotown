# Wacky weapons

**Status:** in progress · **Updated:** 2026-12-17 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

Silly guns that each change how a fight plays, starting with the chicken gun. Every gun is a joke you can still win with. Serves *Chaos over fairness*. User request: "wacky guns … chicken gun which shoots eggs, ray guns, normal guns, futuristic guns, really weird guns". The base rules for health, hits and kills are in [combat](../combat/design.md).

## Rules
1. **Loadout** ([D-012](../../GDD.md#decisions)): each player picks one gun. You can change it in the lobby, between rounds (pick, place and score phases), or while dead waiting to respawn (keys 1–9 or the buttons); never while alive in a fight. A change refills the magazine.
2. Everyone starts with the **Blaster**: the hitscan gun from [combat](../combat/design.md).
3. **The Clucker** (chicken gun): a rubber chicken that lays eggs out of its beak.
   - Eggs are real projectiles you can see: they fly in an arc aimed so they come down where the crosshair points, and can be dodged.
   - A **direct hit** does big damage and splatters **yolk over the victim's screen** for a moment.
   - Every egg **splashes** when it lands: smaller damage to anyone nearby, falling off with distance, including the shooter (chaos).
   - Eggs that land on the floor **hatch a chick** that waddles off and vanishes. It does nothing, it's just funny.
4. Kills by any gun are weapon kills (+1, [round flow](../round-flow/design.md)); the feed says "egged" for the Clucker.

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

## Edge cases
- A target out of reach of the arc gets a 45° lob toward it.
- Eggs can't hit their own shooter directly, only splash them.
- Eggs in the air when a fight ends are gone.
- Changing gun while alive in a fight is refused with a message.

## Open questions
- Next guns (ideas from the user): ray gun, futuristic guns, "really weird" guns.
- [ASSUMPTION] Splash hurts the shooter; [ASSUMPTION] no headshots for eggs.
