import { expect, test, type Page } from '@playwright/test';
import type { SabotownTestState } from '../client/src/debug/testHook';

const getState = (page: Page) => page.evaluate(() => window.__sabotown!.getState());

async function openGame(page: Page, errors: string[]) {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    // Failed requests are reported with their URL by the response listener below.
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  await page.goto('/');
  await page.waitForFunction(() => window.__sabotown?.getState().ready === true, null, { timeout: 30_000 });
  // Wait until the player has landed on the arena floor.
  await page.waitForFunction(() => window.__sabotown!.getState().player.grounded, null, { timeout: 10_000 });
}

test('the arena loads and renders without errors', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  const state: SabotownTestState = await getState(page);
  expect(state.dummies).toHaveLength(3);
  expect(state.player.alive).toBe(true);
  expect(state.drawCalls).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/arena.png' });
  expect(errors).toEqual([]);
});

test('holding W walks the player forward', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  const before = await getState(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1000);
  await page.keyboard.up('KeyW');
  const after = await getState(page);
  // The player spawns facing the arena centre; walk speed 6 m/s, so ~1 s of walking covers several metres.
  const moved = Math.hypot(after.player.x - before.player.x, after.player.z - before.player.z);
  const toCentre = (p: { x: number; z: number }) => Math.hypot(p.x, p.z);
  expect(moved).toBeGreaterThan(3);
  expect(toCentre(before.player) - toCentre(after.player)).toBeGreaterThan(3);
  expect(errors).toEqual([]);
});

test('space jumps and the player lands again', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  const groundY = (await getState(page)).player.y;
  await page.keyboard.press('Space');
  await page.waitForFunction((y) => window.__sabotown!.getState().player.y > y + 0.5, groundY, { timeout: 2000 });
  await page.waitForFunction(() => window.__sabotown!.getState().player.grounded, null, { timeout: 3000 });
  expect(errors).toEqual([]);
});

test('holding the mouse fires the blaster on the fire clock', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  await page.locator('canvas[data-engine]').click();
  await page.waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 3000 });
  await page.mouse.down();
  await page.waitForTimeout(1000);
  await page.mouse.up();
  const { player } = await getState(page);
  // 5 shots/s: about 5-6 shots in 1 s of holding (12-round magazine).
  expect(12 - player.ammo).toBeGreaterThanOrEqual(4);
  expect(12 - player.ammo).toBeLessThanOrEqual(7);
  await page.screenshot({ path: 'test-results/shooting.png' });
  expect(errors).toEqual([]);
});
