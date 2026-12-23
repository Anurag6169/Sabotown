# Practice bots: implementation

**Updated:** 2026-12-24 · [Design](design.md) · [Testing](testing.md)

## Approach
A practice room is an `ArenaRoom` created with `{ practice: true, bots, level }`: one client at most, private, with the human as host. `BotDriver` (`server/src/bots.ts`) adds each bot as a plain `Player` (flag `bot`) through `Match.addPlayer`, then every server tick, before `match.step`, it builds a `MoveCommand` per bot and feeds it to `match.applyInput`, and calls `match.grab`, `match.place`, `match.shoot` and `match.reload` like the room's message handlers do. So movement, hits, traps and scoring need no bot-specific code, and the client draws bots like remote players. Sight checks use `castSolid` on the shared sim; shots leave from the bot's eye, which passes the server's origin check. Bots get no lag compensation (no input stamps), so they're hit where they really are. Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `shared/src/constants.ts` | `BOT_LEVELS`, `BotLevel`, `isBotLevel`, `MAX_BOTS` |
| `server/src/bots.ts` | `BotDriver` (add, remove, setLevel, step), `BOT_SKILL` per level, `BOT_NAMES`, `preferredRange` |
| `server/src/ArenaRoom.ts` | practice option, `bots` message (count, level; host only, between matches), `fillBots`, bot step in the fixed tick |
| `server/src/schema.ts` | `Player.bot`, `ArenaState.practice`, `ArenaState.botLevel` |
| `client/src/net/connection.ts` | `createPractice` |
| `client/src/net/mirror.ts`, `client/src/stores/game.ts` | `RosterEntry.bot`, `practice`, `botLevel` |
| `client/src/ui/Hud.tsx` | *Practice vs bots* button, `BotSettings` (lobby and match over), "bot" tags; saved choice in `localStorage` `sabotown.practice` |

## Data and config
- **Messages:** `bots {count?, level?}` (client → server).
- **Config constants:** skill numbers live in `BOT_SKILL` in `server/src/bots.ts`.

## Deviations from design
- None known.

## History
- 2026-12-24: implemented.
