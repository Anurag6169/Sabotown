import { defineConfig } from '@playwright/test';

// Smoke tests drive the real game in a browser (see .claude/skills/playtest).
// Uses an installed browser: PW_CHANNEL=chrome or msedge (default msedge, present on Windows).
export default defineConfig({
  testDir: 'e2e',
  // Software rendering on the CPU is slow (a few frames a second): generous per-test time.
  timeout: 90_000,
  // Each test drives two software-rendered browsers (two friends); more at once starves frames.
  workers: 2,
  use: {
    baseURL: 'http://localhost:5173',
    channel: process.env.PW_CHANNEL ?? 'msedge',
    viewport: { width: 1280, height: 720 },
    // Software WebGL so the canvas renders on machines and CI runners without a GPU.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  // The game server runs with SABOTOWN_DEV=1 so tests can use the dev helpers (skip, teleport…).
  webServer: [
    {
      command: 'pnpm --filter @sabotown/server start',
      port: 2567,
      env: { SABOTOWN_DEV: '1' },
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: 'pnpm dev:client',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
