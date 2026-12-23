# Lobby

**Status:** in progress · **Updated:** 2026-12-17 · [GDD](../../GDD.md) · [Implementation](implementation.md) · [Testing](testing.md)

How friends get into the same match: one of them creates a room and reads out a short code, the others type it in. No accounts, no server browser. Serves *Short rounds, fast comebacks*: from link to first round in under a minute.

## Rules
1. A player types a name (blank becomes "Player") and either **creates a room**, **joins one by code**, or starts **practice vs bots** ([bots](../bots/design.md)).
2. Creating a room gives it a **4-letter code** (letters only, no I or O). The code is the room's id.
3. A room holds **2–4 players**, humans only ([D-007](../../GDD.md#decisions)). The first player in is the **host**; if the host leaves, the next player in becomes host.
4. The lobby shows the code, everyone in the room with their colour, and who is host. Only the host sees **Start match**, enabled once 2 players are in.
5. While a match runs the room is **locked**: new players can't join. It unlocks back in the lobby and on the match-over screen.
6. On the match-over screen the host can start another match with the same players.
7. If players leave mid-match and fewer than 2 remain, everyone goes back to the lobby.

## Numbers
| Name | Value | Unit | What to watch in playtests |
|---|---|---|---|
| Players per room | 2–4 | players | — |
| Room code length | 4 | letters | codes misheard over voice chat |
| Name length | 16 | characters | — |

## Edge cases
- A wrong or expired code shows "No room with that code"; a full or running room shows "That room is full or already playing".
- Names keep letters, digits, spaces, `_` and `-` only.
- Losing the connection drops you back to the connect screen with "Disconnected from the room".

## Open questions
- [ASSUMPTION] No mid-match joining; late friends wait for the match-over screen. Round flow's "joins mid-match and waits for the next pick" is not built.
- [ASSUMPTION] No reconnect after a drop; a dropped player rejoins as new, with 0 points.

## History
- 2026-12-17: designed and built (M2).
