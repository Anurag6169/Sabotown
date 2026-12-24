import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import type { SabotownTestState } from '../client/src/debug/testHook';

// Browser tests for online play (M2): two browser contexts are two friends in one room.
// Helpers on window.__sabotown read state and ask the dev server (SABOTOWN_DEV=1) to set up a
// situation; the assertions check what the server and both clients then do by themselves.

const getState = (page: Page): Promise<SabotownTestState> => page.evaluate(() => window.__sabotown!.getState());
const waitFor = (page: Page, check: string, arg?: unknown, timeout = 8000) =>
  page.waitForFunction(new Function('arg', `const s = window.__sabotown.getState(); return ${check};`) as never, arg, { timeout });
// Phase changes mount and unmount whole scenes (the lobby preview's own WebGL view closes): with two
// software-rendered browsers on one CPU that alone can stall a page for several seconds.
const phaseIs = (page: Page, phase: string, timeout = 15_000) => waitFor(page, 's.phase === arg', phase, timeout);

/** Every page a test opened; closed after it so idle game pages don't eat later tests' frames. */
const openContexts: BrowserContext[] = [];
test.afterEach(async () => {
  await Promise.all(openContexts.splice(0).map((c) => c.close()));
});

async function openGame(browser: Browser, errors: string[]) {
  const context = await browser.newContext();
  openContexts.push(context);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  await page.goto('/?gfx=low'); // software WebGL: skip grass, clouds and post-processing
  await page.waitForFunction(() => window.__sabotown?.getState().ready === true, null, { timeout: 30_000 });
  return page;
}

/** Host creates a room through the UI; the guest joins with the code. */
async function makeRoom(browser: Browser, errors: string[]) {
  const host = await openGame(browser, errors);
  await host.getByLabel('Your name').fill('Hana');
  await host.getByRole('button', { name: 'Create room' }).click();
  await waitFor(host, "s.conn === 'connected'");
  const { code } = await getState(host);
  expect(code).toMatch(/^[A-Z]{4}$/);

  const guest = await openGame(browser, errors);
  await guest.getByLabel('Your name').fill('Gus');
  await guest.getByPlaceholder('CODE').fill(code);
  await guest.getByRole('button', { name: 'Join' }).click();
  await waitFor(guest, "s.conn === 'connected'");
  await waitFor(host, 's.roster.length === 2');
  return { host, guest, code };
}

/** Host starts; both skip to the first fight and stand on the floor. */
async function startFight(host: Page, guest: Page, setup?: () => Promise<void>) {
  await host.getByRole('button', { name: 'Start match' }).click();
  await phaseIs(guest, 'pick');
  await host.evaluate(() => window.__sabotown!.skipPhase()); // pick → place
  await phaseIs(host, 'place');
  if (setup) await setup();
  await host.evaluate(() => window.__sabotown!.skipPhase()); // place → fight
  await phaseIs(host, 'fight');
  await phaseIs(guest, 'fight');
  for (const page of [host, guest]) await waitFor(page, 's.player.grounded && s.player.alive', undefined, 15_000); // same stall as phaseIs
}

/** Clicks the canvas to take the mouse (fights only), as a player would. */
async function lockMouse(page: Page) {
  await page.locator('canvas[data-engine]').click();
  await waitFor(page, 'document.pointerLockElement !== null');
}

/** Waits until `page` draws the player called `name` within 0.3 m of (x, z): aim at what you see. */
const seesAt = (page: Page, name: string, x: number, z: number) =>
  waitFor(page, 's.players.some((q) => q.name === arg.name && q.seen && Math.hypot(q.seen.x - arg.x, q.seen.z - arg.z) < 0.3)', { name, x, z });

const teleport = (page: Page, x: number, z: number, y = 1) =>
  page.evaluate(([px, py, pz]) => window.__sabotown!.teleport(px!, py!, pz!), [x, y, z]);

test('a friend joins by code; only the host can start; both enter the pick phase', async ({ browser }) => {
  const errors: string[] = [];
  const { host, guest, code } = await makeRoom(browser, errors);
  await expect(host.locator('.room-code')).toHaveText(code);
  await expect(guest.getByText('Waiting for the host to start')).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Start match' })).toHaveCount(0);
  await host.screenshot({ path: 'test-results/online-lobby.png' });

  await host.getByRole('button', { name: 'Start match' }).click();
  await phaseIs(host, 'pick');
  await phaseIs(guest, 'pick');
  await expect(guest.locator('.card')).toHaveCount(4); // 2 players + 2
  expect((await getState(guest)).drawCalls).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('a wrong code shows an error instead of joining', async ({ browser }) => {
  const errors: string[] = [];
  const page = await openGame(browser, errors);
  await page.getByPlaceholder('CODE').fill('ZZZZ');
  await page.getByRole('button', { name: 'Join' }).click();
  await expect(page.getByText('No room with that code')).toBeVisible();
  // The failed join is reported by the SDK as a console error; nothing else may fail.
  expect(errors.filter((e) => !/ZZZZ|not found|matchmake/i.test(e))).toEqual([]);
});

test('both players grab and place items; the fight starts with both traps in the arena', async ({ browser }) => {
  const errors: string[] = [];
  const { host, guest } = await makeRoom(browser, errors);
  await host.getByRole('button', { name: 'Start match' }).click();
  await phaseIs(guest, 'pick');
  // Different cards, so neither has to wait for the other's pick to arrive.
  await host.locator('.card').first().click();
  await guest.locator('.card').last().click();
  // Pick ends early once everyone holds an item.
  await phaseIs(host, 'place');
  await phaseIs(guest, 'place');

  const holding = 's.roster.find((r) => r.id === s.myId)?.holding';
  // Spots valid for every item, even a 4 × 4 m blade (clear of cover and spawn rings).
  for (const [page, x, z] of [[host, -6, 10], [guest, 6, 14]] as const) {
    await waitFor(page, `!!${holding}`); // the ghost needs the held item
    const spot = await page.evaluate(([px, pz]) => window.__sabotown!.worldToScreen(px!, 0, pz!), [x, z]);
    await page.mouse.move(spot!.x, spot!.y);
    await page.waitForTimeout(100);
    await page.mouse.click(spot!.x, spot!.y);
    await waitFor(page, `!${holding}`); // the server placed it
  }
  await phaseIs(host, 'fight');
  await waitFor(guest, 's.items.length === 2');
  await guest.screenshot({ path: 'test-results/online-fight.png' });
  expect(errors).toEqual([]);
});

test('W walks the local player at once, the server agrees, and the friend sees it', async ({ browser }) => {
  const errors: string[] = [];
  const { host, guest } = await makeRoom(browser, errors);
  await startFight(host, guest);
  await lockMouse(host);
  const before = await getState(host);
  const hostId = before.myId;
  const start = before.player;
  await host.keyboard.down('KeyW');
  await host.waitForTimeout(1000);
  await host.keyboard.up('KeyW');

  // Spawned at (-14, -14) facing the centre, so W heads toward +x, +z.
  // Software-rendered test browsers draw under 12 fps, where Predict's 5-steps-per-frame cap
  // slows the game down, so only the direction and a minimum distance are checked.
  const after = await getState(host);
  expect(after.player.x - start.x).toBeGreaterThan(0.5);
  expect(after.player.z - start.z).toBeGreaterThan(0.5);
  // Once the last inputs arrive, the server, the host's prediction and the guest's copy agree.
  // (Software rendering is slow, so the last inputs can trail the key release.)
  await expect
    .poll(async () => {
      const h = await getState(host);
      const server = h.players.find((p) => p.id === hostId)!;
      const seen = (await getState(guest)).players.find((p) => p.id === hostId)!;
      return Math.max(Math.hypot(server.x - h.player.x, server.z - h.player.z), Math.hypot(seen.x - server.x, seen.z - server.z));
    }, { timeout: 5000 })
    .toBeLessThan(0.3);
  expect(errors).toEqual([]);
});

test('shots are decided by the server and hurt the friend', async ({ browser }) => {
  const errors: string[] = [];
  const { host, guest } = await makeRoom(browser, errors);
  await startFight(host, guest);
  await teleport(host, 4, 6);
  await teleport(guest, 4, -4);
  await host.evaluate(() => window.__sabotown!.unprotect());
  await waitFor(host, 'Math.abs(s.player.z - 6) < 0.2 && s.player.grounded');
  await seesAt(host, 'Gus', 4, -4);
  await lockMouse(host);
  await host.evaluate(() => window.__sabotown!.aimAt(4, 1.1, -4));
  await host.mouse.down();
  await host.waitForTimeout(250);
  await host.mouse.up();

  await waitFor(guest, 's.player.hp < 100');
  const g = await getState(guest);
  expect(g.player.hp % 20).toBe(0); // body 20, head 40
  await waitFor(host, 's.player.ammo < 12'); // the server's ammo count reaches the shooter a moment later
  expect(errors).toEqual([]);
});

test("stepping on your own landmine costs a point, and both players see it in the feed", async ({ browser }) => {
  const errors: string[] = [];
  const { host, guest } = await makeRoom(browser, errors);
  const guestId = (await getState(guest)).myId;
  await startFight(host, guest, async () => {
    await host.evaluate(([id]) => window.__sabotown!.spawnItem('landmine', id!, 10, 0), [guestId]);
    await waitFor(host, 's.items.length === 1');
  });
  await guest.waitForTimeout(1700); // spawn protection 1.5 s, arming 1 s
  await teleport(guest, 10, 0);

  await waitFor(guest, '!s.player.alive');
  await waitFor(host, 's.roster.find((r) => r.id === arg).score === -1', guestId);
  for (const page of [host, guest]) await waitFor(page, "s.feed.some((t) => t.includes('own trap'))");
  await waitFor(guest, 's.items[0].exploded');
  // Respawns after 3 s.
  await waitFor(guest, 's.player.alive', undefined, 5000);
  expect(errors).toEqual([]);
});

test('if the friend leaves mid-match, the host is sent back to the lobby', async ({ browser }) => {
  const errors: string[] = [];
  const { host, guest } = await makeRoom(browser, errors);
  await host.getByRole('button', { name: 'Start match' }).click();
  await phaseIs(guest, 'pick');
  await guest.close();
  await phaseIs(host, 'lobby');
  await waitFor(host, 's.roster.length === 1');
  await expect(host.getByRole('button', { name: /Waiting for 1 more/ })).toBeDisabled();
  expect(errors).toEqual([]);
});

test('a look picked in the lobby is what the friend sees', async ({ browser }) => {
  const errors: string[] = [];
  const { host, guest } = await makeRoom(browser, errors);
  const guestId = (await getState(guest)).myId;
  const wardrobe = (tab: string, item: string) =>
    guest.getByRole('tab', { name: tab }).click().then(() => guest.getByRole('group', { name: tab }).getByRole('button', { name: item }).click());
  await wardrobe('Character', 'Mitts');
  await expect(guest.getByRole('button', { name: 'Mitts' })).toHaveClass(/chosen/);
  await wardrobe('Hat', 'Crown');
  await wardrobe('Face', 'Shades');
  await wardrobe('Outfit', 'Briefs');
  const seen = "((r) => r && r.character === 'mitts' && r.hat === 'crown' && r.face === 'shades' && r.outfit === 'briefs')(s.roster.find((r) => r.id === arg))";
  await waitFor(host, seen, guestId);
  // The arrows beside the preview step through the characters.
  await guest.getByRole('button', { name: 'Next character' }).click();
  await waitFor(host, "s.roster.find((r) => r.id === arg)?.character === 'dumpling'", guestId);
  // Remembered for next time.
  const saved = JSON.parse((await guest.evaluate(() => localStorage.getItem('sabotown.look'))) ?? '{}');
  expect(saved).toEqual({ character: 'dumpling', hat: 'crown', face: 'shades', outfit: 'briefs' });
  expect(errors).toEqual([]);
});

test('sprinting then pressing C slides, on the server too', async ({ browser }) => {
  const errors: string[] = [];
  const { host, guest } = await makeRoom(browser, errors);
  await startFight(host, guest);
  await teleport(host, 10, 2);
  await waitFor(host, 'Math.abs(s.player.z - 2) < 0.2 && s.player.grounded');
  await lockMouse(host);
  await host.evaluate(() => window.__sabotown!.aimAt(10, 1.5, -14)); // face -Z down an open lane
  const hostId = (await getState(host)).myId;
  await host.keyboard.down('KeyW');
  await host.waitForTimeout(1500);
  await host.keyboard.down('KeyC');
  await expect
    .poll(async () => (await getState(host)).players.find((p) => p.id === hostId)?.mode, { timeout: 5000, intervals: [50] })
    .toBe(2);
  await host.keyboard.up('KeyC');
  await host.keyboard.up('KeyW');
  expect(errors).toEqual([]);
});

test('the chicken gun lobs an egg that hits the friend and yolks their screen', async ({ browser }) => {
  const errors: string[] = [];
  const { host, guest } = await makeRoom(browser, errors);
  await host.getByRole('group', { name: 'Gun' }).getByRole('button', { name: /The Clucker/ }).click();
  await waitFor(host, "s.player.weapon === 'chickenGun'");
  await startFight(host, guest);
  await teleport(host, 4, 6);
  await teleport(guest, 4, -4);
  await host.evaluate(() => window.__sabotown!.unprotect());
  await waitFor(host, 'Math.abs(s.player.z - 6) < 0.2 && s.player.grounded');
  await seesAt(host, 'Gus', 4, -4);
  await lockMouse(host);
  await host.evaluate(() => window.__sabotown!.aimAt(4, 1.1, -4));
  await host.mouse.down();
  await host.waitForTimeout(150);
  await host.mouse.up();

  await waitFor(guest, 's.player.hp < 100');
  await waitFor(guest, 's.player.yolked');
  expect((await getState(host)).player.ammo).toBeLessThan(6);
  expect(errors).toEqual([]);
});

test('the ray gun beam clings to a friend beside the crosshair and zaps them', async ({ browser }) => {
  const errors: string[] = [];
  const { host, guest } = await makeRoom(browser, errors);
  await host.getByRole('group', { name: 'Gun' }).getByRole('button', { name: /Zap-O-Matic/ }).click();
  await waitFor(host, "s.player.weapon === 'rayGun'");
  await startFight(host, guest);
  await teleport(host, 4, 6);
  await teleport(guest, 4, -4);
  await host.evaluate(() => window.__sabotown!.unprotect());
  await waitFor(host, 'Math.abs(s.player.z - 6) < 0.2 && s.player.grounded');
  await seesAt(host, 'Gus', 4, -4);
  await lockMouse(host);
  // 0.8 m to the side of the friend: a straight ray misses, so only the clinging beam can hit.
  await host.evaluate(() => window.__sabotown!.aimAt(4.8, 1.1, -4));
  await host.mouse.down();
  await waitFor(host, "s.players.some((q) => q.name === 'Gus' && q.zapped)");
  await waitFor(guest, 's.player.hp < 100');
  await waitFor(host, 's.player.ammo <= 33'); // holding the trigger keeps the beam ticking
  await host.mouse.up();

  expect(errors).toEqual([]);
});
