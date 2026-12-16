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
  getState: () => ({ phase, round, players: [{ id, pos, hp, score }], traps: [...] }),
  // helpers for tests, e.g. teleport(id, pos), forcePhase(phase), spawnTrap(type, pos)
};
```
It lives in `client/src/debug/testHook.ts`; extend it when a feature adds state tests need. Never ship it in production builds
(guard with `import.meta.env.DEV`).

## Automated smoke tests
`pnpm e2e` runs `e2e/*.spec.ts` with `@playwright/test` against `pnpm dev`, in the installed
Edge (`PW_CHANNEL=chrome` for Chrome). Each test collects page errors and HTTP >= 400
responses and fails on any. Click `canvas[data-engine]` (the game canvas, not the stats
panels) to get pointer lock, which works in headless Edge.

## Manual check with the Playwright MCP
1. Start the dev server(s) (client via Vite; server once multiplayer exists).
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
- Open 2-4 browser contexts (separate tabs/contexts = separate players).
- Player 1 creates a room, read the room code from the UI, others join with it.
- Assert all clients agree on `getState()` (phase, positions within tolerance, scores).
- Simulate lag: Chrome DevTools network throttling, or an artificial delay option in
  the server/client dev config. Test at ~150 ms and with jitter.

## Before inviting friends
- [ ] Full loop runs 5+ rounds with 4 clients without errors in console
- [ ] Rejoin after refresh works (or fails gracefully)
- [ ] 60 FPS on a mid laptop in a real (non-headless) browser, checked with `<StatsGl />`
- [ ] Production build (`vite build` + preview) works, not just dev
