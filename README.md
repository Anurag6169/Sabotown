# Sabotown

A browser 3D party shooter for 2–4 friends: every round each player places a trap in the arena, then everyone fights through the mess. Design: [docs/GDD.md](docs/GDD.md).

## Run it

Needs Node 22+ and pnpm 10.

```bash
pnpm install
pnpm dev          # game server on :2567 and the client on http://localhost:5173
```

Type a name and **Create room**; friends type the 4-letter code and **Join**. The host starts once 2–4 players are in.
To play with friends on your network, run `pnpm dev:server` and `pnpm dev:client --host`, then share `http://<your-ip>:5173`.

In a fight, click the game to lock the mouse. WASD move (holding W sprints) · Space jump, again in the air to double jump · C or Shift slide · jump at a wall while running to wall-run, jump again to wall-jump · mouse aim · hold left click to shoot · R reload · Esc to release the mouse. Pick your character and hat in the lobby.

## Checks

```bash
pnpm typecheck    # TypeScript, all packages
pnpm test         # unit tests (vitest): rules, movement sim, server match and room
pnpm e2e          # browser tests, two players per test (Playwright, installed Edge; PW_CHANNEL=chrome for Chrome)
pnpm build        # production build of the client
```

## Layout

```
client/   the game in the browser (Vite + React Three Fiber): drawing, input, prediction
server/   the Colyseus game server: rooms and every match rule
shared/   gameplay numbers, rules and the movement sim, used by both
e2e/      Playwright tests with two browsers
docs/     design doc, feature notes, architecture
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the code fits together.
