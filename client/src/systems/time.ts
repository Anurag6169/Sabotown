/** Game time in seconds. One clock for every timer (respawns, reloads, flashes, kill feed). */
export const now = (): number => performance.now() / 1000;
