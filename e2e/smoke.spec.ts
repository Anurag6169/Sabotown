import { expect, test, type Page } from '@playwright/test';
import type { SabotownTestState } from '../client/src/debug/testHook';

// Browser tests for the M1 loop. Helpers on window.__sabotown set up a situation (skip a timer,
// put a trap somewhere, move someone); the assertions check what the game then does by itself.

const getState = (page: Page): Promise<SabotownTestState> => page.evaluate(() => window.__sabotown!.getState());
const skipPhase = (page: Page) => page.evaluate(() => window.__sabotown!.skipPhase());
const phaseIs = (page: Page, phase: string, timeout = 5000) =>
  page.waitForFunction((p) => window.__sabotown!.getState().phase === p, phase, { timeout });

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
}

/** Starts a match and skips straight into the first fight, with dummies standing still. */
async function startFight(page: Page, setup?: () => Promise<void>) {
  await page.evaluate(() => {
    window.__sabotown!.freezeDummies(true);
    window.__sabotown!.startMatch();
  });
  await skipPhase(page); // pick → place
  if (setup) await setup();
  await skipPhase(page); // place → fight
  await phaseIs(page, 'fight');
  await page.waitForFunction(() => window.__sabotown!.getState().player.grounded, null, { timeout: 5000 });
}

/** Puts a trap in the arena through the normal placement rules. */
async function spawnItem(page: Page, itemId: string, owner: string, x: number, z: number) {
  const ok = await page.evaluate(
    ([i, o, px, pz]) => window.__sabotown!.spawnItem(i as never, o as string, px as number, pz as number),
    [itemId, owner, x, z] as const,
  );
  expect(ok).toBe(true);
}

/** Waits out spawn protection (1.5 s) and landmine arming (1 s). */
const waitForArming = (page: Page) => page.waitForTimeout(1700);

const teleportPlayer = (page: Page, x: number, z: number, y = 1) =>
  page.evaluate(([px, py, pz]) => window.__sabotown!.teleport('you', px!, py!, pz!), [x, y, z]);

test('lobby → pick: the crate shows one card per fighter plus two', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  expect((await getState(page)).phase).toBe('lobby');
  await page.screenshot({ path: 'test-results/lobby.png' });
  await page.getByRole('button', { name: 'Start match' }).click();
  await phaseIs(page, 'pick');
  const state = await getState(page);
  expect(state.round).toBe(1);
  expect(state.crate).toHaveLength(6);
  await expect(page.locator('.card')).toHaveCount(6);
  expect(state.drawCalls).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/pick.png' });
  expect(errors).toEqual([]);
});

test('pick ends early once everyone has grabbed an item', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  await page.getByRole('button', { name: 'Start match' }).click();
  await page.locator('.card:not([disabled])').first().click();
  expect((await getState(page)).holding.you).toBeTruthy();
  // Dummies grab within 6 s; the 10 s pick timer must not be needed.
  await phaseIs(page, 'place', 7000);
  const state = await getState(page);
  expect(state.timeLeft).toBeGreaterThan(10); // place phase is 20 s
  expect(Object.values(state.holding).filter(Boolean)).toHaveLength(4);
  expect(errors).toEqual([]);
});

test('clicking a valid spot in the place phase places the held item', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  await page.getByRole('button', { name: 'Start match' }).click();
  await page.locator('.card:not([disabled])').first().click();
  await skipPhase(page); // → place
  const held = (await getState(page)).holding.you;
  const spot = await page.evaluate(() => window.__sabotown!.worldToScreen(10, 0, 0));
  await page.mouse.move(spot!.x, spot!.y);
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'test-results/place-ghost.png' });
  await page.mouse.down();
  await page.mouse.up();
  const state = await getState(page);
  const mine = state.items.find((i) => i.ownerId === 'you');
  expect(mine?.itemId).toBe(held);
  expect(mine?.x).toBeCloseTo(10, 0);
  expect(mine?.z).toBeCloseTo(0, 0);
  expect(state.holding.you).toBeFalsy();
  expect(errors).toEqual([]);
});

test('clicking a spawn ring does not place the item', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  await page.getByRole('button', { name: 'Start match' }).click();
  await page.locator('.card:not([disabled])').first().click();
  await skipPhase(page); // → place
  const spot = await page.evaluate(() => window.__sabotown!.worldToScreen(14, 0, 14));
  await page.mouse.click(spot!.x, spot!.y);
  const state = await getState(page);
  expect(state.items.filter((i) => i.ownerId === 'you')).toHaveLength(0);
  expect(state.holding.you).toBeTruthy();
  expect(errors).toEqual([]);
});

test('a 5-round match keeps every placed trap and scores survival', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  await page.evaluate(() => window.__sabotown!.freezeDummies(true));
  await page.getByRole('button', { name: 'Start match' }).click();
  const placedUids: number[] = [];
  for (let round = 1; round <= 5; round++) {
    await phaseIs(page, 'pick');
    expect((await getState(page)).round).toBe(round);
    await page.locator('.card:not([disabled])').first().click();
    await skipPhase(page); // → place
    const spot = await page.evaluate((r) => window.__sabotown!.worldToScreen(-9 + (r - 1) * 4.5, 0, -11.5), round);
    await page.mouse.click(spot!.x, spot!.y);
    const mine = (await getState(page)).items.find((i) => i.ownerId === 'you' && i.round === round);
    expect(mine, `round ${round} item`).toBeTruthy();
    placedUids.push(mine!.uid);
    await skipPhase(page); // → fight
    await skipPhase(page); // → score
    await phaseIs(page, 'score');
    await skipPhase(page); // → next round
  }
  await phaseIs(page, 'pick');
  const state = await getState(page);
  expect(state.round).toBe(6);
  expect(state.items.map((i) => i.uid)).toEqual(expect.arrayContaining(placedUids));
  // Frozen at their spawns (no traps within 3 m), nobody died: +1 survival each round.
  expect(state.scores).toEqual({ you: 5, 'dummy-1': 5, 'dummy-2': 5, 'dummy-3': 5 });
  expect(errors).toEqual([]);
});

test('stepping on your own landmine kills you for −1', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  await startFight(page, () => spawnItem(page, 'landmine', 'you', 0, -8));
  await waitForArming(page);
  await teleportPlayer(page, 0, -8);
  await page.waitForFunction(() => !window.__sabotown!.getState().player.alive, null, { timeout: 2000 });
  const state = await getState(page);
  expect(state.scores.you).toBe(-1);
  expect(state.feed.join('\n')).toContain('own trap');
  await page.screenshot({ path: 'test-results/landmine.png' });
  // Respawn after 3 s at full health.
  await page.waitForFunction(() => window.__sabotown!.getState().player.alive, null, { timeout: 4500 });
  expect((await getState(page)).player.hp).toBe(100);
  expect(errors).toEqual([]);
});

test("someone else's landmine gives its owner +2", async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  await startFight(page, () => spawnItem(page, 'landmine', 'dummy-1', 5, -8));
  await waitForArming(page);
  await teleportPlayer(page, 5, -8);
  await page.waitForFunction(() => !window.__sabotown!.getState().player.alive, null, { timeout: 2000 });
  const state = await getState(page);
  expect(state.scores['dummy-1']).toBe(2);
  expect(state.scores.you).toBe(0);
  expect(errors).toEqual([]);
});

test('a bounce pad launches the player high', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  await startFight(page, () => spawnItem(page, 'bouncePad', 'dummy-2', 6, 8));
  await waitForArming(page);
  await teleportPlayer(page, 6, 8, 1.5);
  await page.waitForFunction(() => window.__sabotown!.getState().player.y > 6, null, { timeout: 2000 });
  // Launched, not hurt.
  expect((await getState(page)).player.hp).toBe(100);
  expect(errors).toEqual([]);
});

test('the spinning blade cuts for 40 and knocks the player back', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  await startFight(page, () => spawnItem(page, 'spinningBlade', 'dummy-3', -10, 8));
  await waitForArming(page);
  await teleportPlayer(page, -8.8, 8);
  await page.waitForFunction(() => window.__sabotown!.getState().player.hp < 100, null, { timeout: 1500 });
  await page.waitForTimeout(600);
  const state = await getState(page);
  expect([60, 20]).toContain(state.player.hp);
  // Knockback pushed the player out past the blade's reach (2 m + capsule radius).
  expect(Math.hypot(state.player.x + 10, state.player.z - 8)).toBeGreaterThan(2.35);
  expect(errors).toEqual([]);
});

test('in a fight, W walks, Space jumps and holding the mouse fires', async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  await startFight(page);
  const before = await getState(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1000);
  await page.keyboard.up('KeyW');
  const after = await getState(page);
  // The player spawns facing the arena centre; walk speed 6 m/s.
  const toCentre = (p: { x: number; z: number }) => Math.hypot(p.x, p.z);
  expect(toCentre(before.player) - toCentre(after.player)).toBeGreaterThan(3);

  const groundY = after.player.y;
  await page.keyboard.press('Space');
  await page.waitForFunction((y) => window.__sabotown!.getState().player.y > y + 0.5, groundY, { timeout: 2000 });
  await page.waitForFunction(() => window.__sabotown!.getState().player.grounded, null, { timeout: 3000 });

  await page.locator('canvas[data-engine]').click();
  await page.waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 3000 });
  await page.mouse.down();
  await page.waitForTimeout(1000);
  await page.mouse.up();
  const { player } = await getState(page);
  // 5 shots/s: about 5-6 shots in 1 s of holding (12-round magazine).
  expect(12 - player.ammo).toBeGreaterThanOrEqual(4);
  expect(12 - player.ammo).toBeLessThanOrEqual(7);
  await page.screenshot({ path: 'test-results/fight.png' });
  expect(errors).toEqual([]);
});
