# Practice bots

**Status:** in progress · **Updated:** 2026-12-24 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

A single-player practice mode: you against 1–3 bots in a full match, so you can learn the movement, the weapons and the traps without friends online. User request: "a single player mode where we can practice with bots" ([D-016](../../GDD.md#decisions)). Serves *Short rounds, fast comebacks*: a match is one click away.

## Rules
1. On the start screen, **Practice vs bots** opens a private room with you and the bots. Friends can't join it and it has no code to share.
2. In the lobby you pick **how many bots** (1–3) and **how good** (Easy, Normal, Hard), and dress up as usual. You start the match; you can change bots again on the match-over screen. The choice is remembered for next time.
3. Bots are ordinary players to the rules: same health, hitbox, weapons, scoring, traps and respawns, and the server checks their shots like anyone's.
4. Each bot gets a silly name (Bonkers, Wobble, Sir Clank…), a character nobody else has, sometimes a hat, and either its character's signature weapon or a random gun it may use. The lobby and roster mark them "bot".
5. **Pick and place:** a bot takes a random crate item after a short think, then places it at a random valid spot inside the arena.
6. **Fight:** it's every player for themselves; a bot fights whoever is nearest, preferring someone it can see and leaning slightly toward you. It strafes at its weapon's favourite range, closes in on targets behind cover, wanders when it sees no one, hops low cover and steers round walls, keeps away from live mines and blades and from the arena's edge, and jumps now and then.
7. **Shooting:** a bot fires only at someone it can see, after a reaction delay, in bursts with pauses, with aim error that wobbles slowly (so it misses in streaks, not at random). Better bots react faster, aim tighter, lead moving targets with slow shots and sometimes go for the head. No bot fires in the first seconds of a fight.

## Numbers
| Name | Easy | Normal | Hard | Unit | What to watch in playtests |
|---|---|---|---|---|---|
| Reaction delay | 0.9 | 0.5 | 0.25 | s | — |
| Holds fire after a fight starts | 4 | 3 | 2 | s | still spawn-killed? |
| Aim error (typical) | 0.11 | 0.055 | 0.025 | rad | Easy too easy? Hard unfair? |
| Lead on slow shots | 0 | 0.5 | 0.9 | share | — |
| Burst / pause | 0.7 / 1.1 | 1.1 / 0.55 | 1.8 / 0.25 | s | — |
| Turn speed | 3.5 | 7 | 14 | rad/s | — |
| Headshot attempts | 0 | 10 | 30 | % of shots | — |
| Crate think time | 4 | 2.5 | 1.2 | s (× 0.4–1.4) | — |
| Bots in a room | 1–3 (3 by default) | | | bots | — |
| Sight range | 45 | | | m | — |

[ASSUMPTION] All skill numbers are first guesses; in a simulated 60 s fight of 3 bots and an idle player they score about 2–5 kills (Easy), 9–10 (Normal) and 14–15 (Hard).

## Edge cases
- Leaving a practice room closes it; the bots go with it.
- Bot count and difficulty can only change in the lobby or after a match.
- Bots don't know about spawn protection; their shots at a protected player do nothing, as for anyone.
- Bots don't use wall-runs, slides or mantles on purpose.

## Open questions
- Should bots ever team up against the leader, or only against you on Hard?
