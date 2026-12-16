# Round flow

**Status:** in progress · **Updated:** 2026-12-17 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

A match is a run of short rounds. Each round everyone adds one item to the arena, then fights in it, so the arena (and the joke) builds up. Serves *Everyone builds the problem* and *Short rounds, fast comebacks*.

## Rules
1. A match starts when the host presses Start with 2–4 players in the room.
2. Each round has four phases in order: **Pick → Place → Fight → Score**.
3. **Pick:** a crate shows `players + 2` random items from the [traps](../traps/design.md) list. Players click to grab one, first come first served. When the timer ends, anyone empty-handed gets a random leftover.
4. **Place:** everyone places their item at the same time, and sees the others' ghosts moving. An item not placed when the timer ends is lost.
5. **Fight:** all players spawn at once. It ends when the timer runs out. Deaths respawn (see [combat](../combat/design.md)).
6. **Score:** the round's points are shown and added, then the next round starts.
7. Points (per fight):
   - kill an enemy with your weapon: **+1**
   - an enemy dies to a trap you placed: **+2**
   - you die to your own trap: **−1**
   - survive the whole fight without dying: **+1**
8. The match ends at the end of a round where someone has **≥ 15** points, or after round **12**. Highest score wins; a tie plays one extra round between the tied players.
9. Placed items stay for the whole match (unless a bomb removes them).

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| Players | 2–4 | players | — |
| Crate size | players + 2 | items | does anyone always get stuck with junk? |
| Pick time | 10 [ASSUMPTION] | s | idle waiting after everyone picked |
| Place time | 20 [ASSUMPTION] | s | people rushing or bored |
| Fight time | 60 [ASSUMPTION] | s | fights ending before or long after the fun |
| Score screen | 5 | s | — |
| Win score | 15 [ASSUMPTION] | points | match length; target 10–15 min |
| Max rounds | 12 | rounds | — |
| Weapon kill | +1 | points | — |
| Trap kill (owner) | +2 | points | is trap placement worth more than aim? |
| Own-trap death | −1 | points | — |
| Survival bonus | +1 | points | does it make people hide? |

## Edge cases
- If everyone has picked, skip the rest of the pick timer; same for place once all have placed.
- A player who leaves mid-match keeps their score; their placed items stay.
- A player who joins mid-match waits for the next Pick phase and starts at 0.
- Kill credit when several things hit a victim: see [combat](../combat/design.md).

## Open questions
- [ASSUMPTION] Pick is first-come instead of a fixed order (UCH style). Change to "lowest score picks first" if leaders hog the best items.

## History
- 2026-12-17: designed.
- 2026-12-17: in progress; single-player loop with 3 dummies standing in for friends (M1, [D-005](../../GDD.md#decisions)).
