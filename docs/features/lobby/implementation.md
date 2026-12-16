# Lobby: implementation

**Updated:** 2026-12-17 · [Design](design.md) · [Testing](testing.md)

## Approach
One Colyseus room type, `arena`, per match. The room sets its own `roomId` to a free 4-letter code in `onCreate`, so friends join with `client.joinById(code)` and no lookup table is needed. Host, roster and phase are part of the synced state; the HUD shows a connect screen until the client is in a room, then the lobby. Shared conventions are in [architecture](../../ARCHITECTURE.md).

## Code map
| File / module | Role in this feature |
|---|---|
| `server/src/ArenaRoom.ts` | room code (`uniqueCode`), `maxClients`, name cleaning, join/leave, lock while playing, back to lobby under 2 players |
| `server/src/match.ts` | `addPlayer` (free slot, first is host), `removePlayer` (host passes on), `start` (host only, ≥ 2 players), `backToLobby` |
| `client/src/net/connection.ts` | `createRoom`, `joinRoom`, `leaveRoom`, friendly join errors |
| `client/src/ui/Hud.tsx` | `Connect` (name, create, join by code; `?room=CODE` pre-fills it), `Lobby` (code, players, Start), match-over Play again |

## Data and config
- **Config constants** (`shared/src/constants.ts`): `MAX_PLAYERS`, `MIN_PLAYERS_TO_START`, `ROOM_CODE_LENGTH`, `NAME_MAX_LENGTH`, `PLAYER_COLORS` (by join slot).
- **Persistence:** the last name typed is kept in `localStorage` (`sabotown.name`).

## Deviations from design
- Round flow's edge cases don't hold online yet: a leaver's score leaves with them (their items stay), and nobody can join mid-match.

## History
- 2026-12-17: implemented (M2).
