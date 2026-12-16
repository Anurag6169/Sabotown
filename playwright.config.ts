import { defineConfig } from '@playwright/test';

// Smoke tests drive the real game in a browser (see .claude/skills/playtest).
// Uses an installed browser: PW_CHANNEL=chrome or msedge (default msedge, present on Windows).
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:5173',
    channel: process.env.PW_CHANNEL ?? 'msedge',
    viewport: { width: 1280, height: 720 },
    // Software WebGL so the canvas renders on machines and CI runners without a GPU.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
