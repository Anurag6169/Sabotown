---
name: playtest
description: How to run, inspect and test Sabotown in a real browser with the Playwright MCP or Playwright tests. Use when verifying a change works in-game, testing multiplayer with several clients, taking screenshots of the scene, or writing automated game tests.
---

# Playtesting Sabotown

## The canvas problem
Everything in the game is drawn in one WebGL `<canvas>`, so there are no DOM elements
to inspect for players, traps or bullets. To let tests see game state, the client
exposes a debug hook in dev builds only:

```ts
// client/src/debug/testHook.ts (dev only)
window.__sabotown = {
  getState,      // conn, code, myId, phase, crate, items, roster, player (predicted), players (server), feed…
  skipPhase, spawnItem, teleport, unprotect,   // sent to the server as `dev` messages
  aimAt, worldToScreen,                        // local camera helpers
};
```
It lives in `client/src/debug/testHook.ts`; extend it when a feature adds state tests need. Never ship it in production builds
(guard with `import.meta.env.DEV`). The server obeys `dev` messages only when started with
`SABOTOWN_DEV=1` (`pnpm dev` does this through `server/dev.env`).

## Automated smoke tests
`pnpm e2e` runs `e2e/*.spec.ts` with `@playwright/test`, in the installed Edge
(`PW_CHANNEL=chrome` for Chrome). It starts the game server (with `SABOTOWN_DEV=1`) and the
client, or reuses ones already running on :2567 and :5173. Each test collects page errors and HTTP >= 400
responses and fails on any. Click `canvas[data-engine]` (the game canvas, not the stats
panels) to get pointer lock, which works in headless Edge.

## Manual check with the Playwright MCP
1. Start both servers with `pnpm dev` (game server :2567, client :5173).
2. Open the client URL with the Playwright MCP browser.
3. Read state with `window.__sabotown.getState()` (evaluate JS), not by guessing from pixels.
4. Take a screenshot to confirm rendering (blank/black canvas = WebGL or load error;
   check the console messages).
5. Use keyboard/mouse actions for movement/shooting only when testing controls;
   otherwise use the test helpers.

## WebGL in headless Chromium
Headless Chromium may have no GPU. Launch with software GL if the canvas is blank:
`--use-angle=swiftshader --enable-unsafe-swiftshader`. Software GL is slow:
judge correctness, not FPS, in headless runs.

## Multiplayer testing
- Open 2-4 browser **contexts** (`browser.newContext()`; separate contexts = separate players).
  `e2e/online.spec.ts` has `makeRoom` (host creates through the UI, guest joins by code) and
  `startFight`.
- Assert all clients agree on `getState()` (phase, positions within tolerance, scores).
  `player` is the local prediction; `players` is the latest server state of everyone.
- Wait with `waitForFunction`/`expect.poll`, not fixed sleeps: state arrives 30 times a second.
- Software WebGL draws two pages at well under 12 fps. Colyseus Predict sends at most 5
  inputs per frame, so the game runs in slow motion there: check direction and agreement,
  not exact distances. Playwright runs 2 workers for the same reason.
- Server-side rules are faster to test without browsers: `server/src/match.test.ts` drives
  `Match` directly, `server/src/room.test.ts` uses real SDK clients against `boot()`.
- Simulate lag with `server.simulateLatency(ms)` (Colyseus) or `COLYSEUS_LATENCY`.
  Test at ~150 ms and with jitter.

## Before inviting friends
- [ ] Full loop runs 5+ rounds with 4 clients without errors in console
- [ ] Rejoin after refresh works (or fails gracefully)
- [ ] 60 FPS on a mid laptop in a real (non-headless) browser, checked with `<StatsGl />`
- [ ] Production build (`vite build` + preview) works, not just dev
