import { createServer } from './app';

// Sabotown game server. `pnpm dev` here (or from the repo root) runs it on :2567.
const port = Number(process.env.PORT ?? 2567);
await createServer().listen(port);
console.log(`Sabotown server listening on ws://localhost:${port}`);
