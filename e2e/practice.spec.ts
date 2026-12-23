import { expect, test, type Page } from '@playwright/test';

// Single-player practice: one browser, the server plays the bots (docs/features/bots).

const waitFor = (page: Page, check: string, arg?: unknown, timeout = 10_000) =>
  page.waitForFunction(new Function('arg', `const s = window.__sabotown.getState(); return ${check};`) as never, arg, { timeout });

test('practice vs bots: pick how many and how good, then they grab, place and fight', async ({ browser }) => {
  const errors: string[] = [];
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  await page.goto('/?gfx=low');
  await page.evaluate(() => localStorage.removeItem('sabotown.practice'));
  await page.waitForFunction(() => window.__sabotown?.getState().ready === true, null, { timeout: 30_000 });
  await page.getByLabel('Your name').fill('Solo');
  await page.getByRole('button', { name: 'Practice vs bots' }).click();

  // Three bots by default, each with a look; no room code to share.
  await waitFor(page, "s.conn === 'connected' && s.roster.filter((r) => r.bot).length === 3");
  await expect(page.getByText('Room code')).toHaveCount(0);
  await expect(page.locator('.bot-tag')).toHaveCount(3);

  // Two bots, hard.
  await page.getByRole('group', { name: 'Bots' }).getByRole('button', { name: '2', exact: true }).click();
  await page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name: 'Hard' }).click();
  await waitFor(page, "s.roster.length === 3 && s.botLevel === 'hard'");

  // Start: the bots grab from the crate by themselves.
  await page.getByRole('button', { name: 'Start match' }).click();
  await waitFor(page, "s.phase === 'pick'");
  await waitFor(page, 's.crate.filter((c) => c.takenBy && c.takenBy !== s.myId).length === 2');
  await page.evaluate(() => window.__sabotown!.skipPhase()); // we never grabbed: we get a leftover
  await waitFor(page, "s.phase === 'place'");
  // ...and place what they hold.
  await waitFor(page, 's.items.filter((i) => i.ownerId !== s.myId).length === 2');
  await page.evaluate(() => window.__sabotown!.skipPhase());
  await waitFor(page, "s.phase === 'fight'");

  // In the fight they move and shoot: someone gets hurt or killed.
  const start = await page.evaluate(() => window.__sabotown!.getState().players.map((p) => [p.name, p.x, p.z] as const));
  await waitFor(page, 's.players.some((p) => p.hp < 100 || !p.alive)', undefined, 30_000);
  const end = await page.evaluate(() => window.__sabotown!.getState().players.map((p) => [p.name, p.x, p.z] as const));
  const moved = end.filter(([name, x, z]) => {
    const s = start.find((q) => q[0] === name);
    return s && Math.hypot(x - s[1], z - s[2]) > 1;
  });
  expect(moved.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  await context.close();
});
