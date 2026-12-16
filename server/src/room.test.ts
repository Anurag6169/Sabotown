import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { boot, type ColyseusTestServer } from '@colyseus/testing';
import type { Room as SDKRoom } from '@colyseus/sdk';
import { PLAYER_HP, BLASTER_DAMAGE_BODY } from '@sabotown/shared';
import { createServer } from './app';
import type { ArenaRoom } from './ArenaRoom';

process.env.SABOTOWN_DEV = '1';

let colyseus: ColyseusTestServer;
beforeAll(async () => {
  colyseus = await boot(createServer(), 2568);
});
afterAll(async () => {
  await colyseus.shutdown();
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(cond: () => boolean, ms = 3000) {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timed out');
    await sleep(20);
  }
}

describe('ArenaRoom over the network', () => {
  let ann: SDKRoom;
  let bob: SDKRoom;
  let room: ArenaRoom;

  it('creates a room with a 4-letter code that friends join by code', async () => {
    ann = await colyseus.sdk.create('arena', { name: 'Ann<script>' });
    expect(ann.roomId).toMatch(/^[A-Z]{4}$/);
    bob = await colyseus.sdk.joinById(ann.roomId, { name: 'Bob' });
    room = colyseus.getRoomById(ann.roomId) as ArenaRoom;
    await until(() => ann.state.players?.size === 2);
    expect(room.state.players.get(ann.sessionId)?.name).toBe('Annscript');
    expect(room.state.hostId).toBe(ann.sessionId);
  });

  it('only the host can start; the room locks once started', async () => {
    bob.send('start');
    expect((await bob.waitForMessage('error')).text).toMatch(/host/);
    ann.send('start');
    await until(() => ann.state.phase === 'pick');
    expect(room.locked).toBe(true);
    await expect(colyseus.sdk.joinById(ann.roomId, { name: 'Late' })).rejects.toThrow();
  });

  it('grabbing and placing over messages drives the phases', async () => {
    ann.send('grab', { slot: 0 });
    bob.send('grab', { slot: 1 });
    await until(() => ann.state.phase === 'place');
    ann.send('place', { x: 10, z: 0, rot: 0 });
    bob.send('place', { x: -10, z: 0, rot: 1 });
    await until(() => ann.state.phase === 'fight');
    expect(ann.state.items.length).toBe(2);
  });

  it('inputs move the player on the server', async () => {
    const me = room.state.players.get(ann.sessionId)!;
    room.match.debugTeleport(ann.sessionId, 0, 0.9, 10);
    const input = ann.input<{ f: number; yaw: number }>({ mode: 'reliable' });
    for (let i = 0; i < 30; i++) {
      input.data.f = 1;
      input.data.yaw = 0;
      input.send();
      await sleep(5);
    }
    await until(() => me.z < 8);
    expect(Math.abs(me.x)).toBeLessThan(0.01);
  });

  it('the server decides hits and tells everyone about the shot', async () => {
    // x = 4 is clear of cover and of the traps placed at x = ±10.
    room.match.debugTeleport(ann.sessionId, 4, 0.9, 6);
    room.match.debugTeleport(bob.sessionId, 4, 0.9, -2);
    ann.send('dev', { op: 'unprotect' });
    // Like a real client, keep sending inputs so the server has a fresh view to rewind to.
    const input = ann.input<{ f: number; yaw: number }>({ mode: 'reliable' });
    input.data.f = 0;
    for (let i = 0; i < 20; i++) {
      input.send();
      await sleep(16);
    }
    const shot = bob.waitForMessage('shot');
    ann.send('shoot', { cx: 4, cy: 1.5, cz: 8, dx: 0, dy: -0.05, dz: -1 });
    expect((await shot).by).toBe(ann.sessionId);
    await until(() => bob.state.players.get(bob.sessionId)?.hp === PLAYER_HP - BLASTER_DAMAGE_BODY);
  });

  it('when one of two players leaves mid-match, the room goes back to the lobby', async () => {
    await bob.leave();
    await until(() => ann.state.phase === 'lobby');
    expect(room.locked).toBe(false);
    await ann.leave();
  });
});
