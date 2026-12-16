import { useEffect, useState } from 'react';
import { BLASTER_MAGAZINE } from '@sabotown/shared';
import { KILL_FEED_LIFETIME_S } from '../config';
import { useGame } from '../stores/game';
import { now } from '../systems/time';

// Plain HTML over the canvas (r3f-conventions: HUD is not inside <Canvas>).
export function Hud() {
  const ready = useGame((s) => s.ready);
  const locked = useGame((s) => s.locked);
  const hp = useGame((s) => s.hp);
  const alive = useGame((s) => s.alive);
  const ammo = useGame((s) => s.ammo);
  const reloading = useGame((s) => s.reloading);
  const score = useGame((s) => s.score);
  const feed = useGame((s) => s.feed);

  // Re-render once a second so old kill-feed lines drop off.
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const t = now();

  return (
    <div className="hud">
      {locked && alive && <div className="crosshair" />}

      <div className="score">Score {score}</div>

      <div className="feed">
        {feed
          .filter((f) => t - f.at < KILL_FEED_LIFETIME_S)
          .map((f) => (
            <div key={f.id}>{f.text}</div>
          ))}
      </div>

      <div className="stats">
        <div>
          <small>HEALTH</small>
          {hp}
        </div>
        <div>
          <small>AMMO</small>
          {reloading ? 'Reloading…' : `${ammo} / ${BLASTER_MAGAZINE}`}
        </div>
      </div>

      {!alive && <div className="dead">Respawning…</div>}

      {!locked && (
        <div className="overlay">
          <div>
            <h1>Sabotown</h1>
            <p>{ready ? 'Click to play' : 'Loading…'}</p>
            <p>WASD move · Space jump · Mouse aim · Hold left click shoot · R reload · Esc pause</p>
          </div>
        </div>
      )}
    </div>
  );
}
