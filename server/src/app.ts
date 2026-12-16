import { defineRoom, defineServer } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ArenaRoom } from './ArenaRoom';

/** The server definition, without listening: index.ts listens, tests boot it on their own port. */
export const createServer = () =>
  defineServer({
    transport: new WebSocketTransport(),
    rooms: {
      arena: defineRoom(ArenaRoom),
    },
  });
