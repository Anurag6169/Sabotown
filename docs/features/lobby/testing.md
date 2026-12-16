# Lobby: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Creating a room gives a 4-letter code, and a second browser joins with it. *(`e2e/online.spec.ts` › a friend joins by code; `server/src/room.test.ts` › creates a room)*
- [x] Only the host sees Start match; the guest sees "Waiting for the host". *(`e2e/online.spec.ts` › a friend joins by code)*
- [x] A start request from anyone but the host is refused, and a single player can't start. *(`server/src/match.test.ts` › lobby; `server/src/room.test.ts` › only the host can start)*
- [x] A running room refuses new players. *(`server/src/room.test.ts` › the room locks once started)*
- [x] A wrong code shows "No room with that code". *(`e2e/online.spec.ts` › a wrong code)*
- [x] When the host leaves, the next player becomes host; a freed colour slot is reused. *(`server/src/match.test.ts` › gives players free slots)*
- [x] Names are cleaned of symbols. *(`server/src/room.test.ts` › creates a room)*
- [x] If one of two players leaves mid-match, the other is sent back to the lobby and the room unlocks. *(`e2e/online.spec.ts` › if the friend leaves; `server/src/room.test.ts`)*
- [ ] Four players fill a room and a fifth is refused. *(not proven: tests use two players)*

## Playtest checks
1. `pnpm dev`; in one browser window create a room, in a private window join it with the code.
2. Read the code aloud to a friend on voice chat: can they type it first time?

## History
- 2026-12-17: criteria written.
