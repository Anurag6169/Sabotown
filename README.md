# Sabotown

A browser 3D party shooter for 2–4 friends: every round each player places a trap in the arena, then everyone fights through the mess. Design: [docs/GDD.md](docs/GDD.md).

## Run it

Needs Node 22+ and pnpm 10.

```bash
pnpm install
pnpm dev          # http://localhost:5173
```

Click the game to lock the mouse. WASD move · Space jump · mouse aim · hold left click to shoot · R reload · Esc to release the mouse.

## Checks

```bash
pnpm typecheck    # TypeScript, all packages
pnpm test         # unit tests (vitest)
pnpm e2e          # browser smoke tests (Playwright, uses installed Edge; PW_CHANNEL=chrome for Chrome)
pnpm build        # production build of the client
```

## Layout

```
client/   the game (Vite + React Three Fiber + Rapier)
shared/   gameplay numbers, items and physics tags, shared with the server from M2
e2e/      Playwright smoke tests
docs/     design doc, feature notes, architecture
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the code fits together.
