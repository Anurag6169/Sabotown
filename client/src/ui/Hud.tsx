import { useEffect, useState } from 'react';
import { BLASTER_MAGAZINE, ITEMS, WIN_SCORE, type ItemId } from '@sabotown/shared';
import { KILL_FEED_LIFETIME_S } from '../config';
import { useGame } from '../stores/game';
import { grab, startMatch } from '../systems/round';
import { PLAYER_ID, ROSTER, colorOf, nameOf } from '../systems/roster';
import { now } from '../systems/time';

// Plain HTML over the canvas (r3f-conventions: HUD is not inside <Canvas>).

const ITEM_BLURB: Partial<Record<ItemId, string>> = {
  landmine: 'Blows up when stepped on. Hurts everyone nearby.',
  spinningBlade: 'Waist-high spinning bar. Jump it or get cut.',
  bouncePad: 'Launches whoever steps on it sky-high.',
};

const PHASE_LABEL: Record<string, string> = {
  pick: 'Pick an item',
  place: 'Place it',
  fight: 'Fight!',
  score: 'Round over',
};

/** Re-renders on an interval so timers and the kill feed stay current. */
function useTicker(ms: number): number {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now();
}

export function Hud() {
  const phase = useGame((s) => s.phase);
  const t = useTicker(250);
  return (
    <div className="hud">
      {phase === 'lobby' && <Lobby />}
      {phase !== 'lobby' && phase !== 'matchOver' && <PhaseBanner t={t} />}
      {phase !== 'lobby' && <Scoreboard />}
      <KillFeed t={t} />
      {phase === 'pick' && <PickPanel />}
      {phase === 'place' && <PlaceHint />}
      {phase === 'fight' && <FightHud />}
      {phase === 'score' && <RoundSummary />}
      {phase === 'matchOver' && <MatchOver />}
    </div>
  );
}

function Lobby() {
  const ready = useGame((s) => s.ready);
  return (
    <div className="overlay interactive">
      <div>
        <h1>Sabotown</h1>
        <p>Each round: grab an item, place it in the arena, then fight through everyone's traps.</p>
        <p>
          First to {WIN_SCORE} points wins. Weapon kill +1 · your trap kills someone +2 · your own trap gets you −1 ·
          survive a fight +1
        </p>
        <button className="primary" disabled={!ready} onClick={startMatch}>
          {ready ? 'Start match' : 'Loading…'}
        </button>
        <p className="small">WASD move · Space jump · mouse aim · hold left click shoot · R reload · Esc frees the mouse</p>
      </div>
    </div>
  );
}

function PhaseBanner({ t }: { t: number }) {
  const phase = useGame((s) => s.phase);
  const round = useGame((s) => s.round);
  const endsAt = useGame((s) => s.phaseEndsAt);
  return (
    <div className="banner">
      Round {round} · {PHASE_LABEL[phase] ?? phase} · {Math.max(0, Math.ceil(endsAt - t))}s
    </div>
  );
}

function Scoreboard() {
  const scores = useGame((s) => s.scores);
  const sorted = [...ROSTER].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));
  return (
    <div className="scoreboard">
      {sorted.map((f) => (
        <div key={f.id} className={f.id === PLAYER_ID ? 'me' : undefined}>
          <span className="swatch" style={{ background: f.color }} />
          {f.name}
          <b>{scores[f.id] ?? 0}</b>
        </div>
      ))}
    </div>
  );
}

function KillFeed({ t }: { t: number }) {
  const feed = useGame((s) => s.feed);
  return (
    <div className="feed">
      {feed
        .filter((f) => t - f.at < KILL_FEED_LIFETIME_S)
        .map((f) => (
          <div key={f.id}>{f.text}</div>
        ))}
    </div>
  );
}

function PickPanel() {
  const crate = useGame((s) => s.crate);
  const mine = useGame((s) => s.holding[PLAYER_ID]);
  return (
    <div className="pick interactive">
      <p>{mine ? `You grabbed the ${ITEMS[mine].name.toLowerCase()}. Waiting for the others…` : 'Grab one, first come first served'}</p>
      <div className="cards">
        {crate.map((slot) => (
          <button
            key={slot.uid}
            className="card"
            data-item={slot.itemId}
            disabled={!!slot.takenBy || !!mine}
            onClick={() => grab(PLAYER_ID, slot.uid)}
            style={slot.takenBy ? { borderColor: colorOf(slot.takenBy) } : undefined}
          >
            <strong>{ITEMS[slot.itemId].name}</strong>
            <span>{ITEM_BLURB[slot.itemId]}</span>
            {slot.takenBy && <em style={{ color: colorOf(slot.takenBy) }}>{nameOf(slot.takenBy)}</em>}
          </button>
        ))}
      </div>
    </div>
  );
}

function PlaceHint() {
  const mine = useGame((s) => s.holding[PLAYER_ID]);
  return (
    <div className="hint">
      {mine
        ? `Place your ${ITEMS[mine].name.toLowerCase()}: click a green spot · Q/E or wheel to rotate · not near spawn rings`
        : 'Placed! Waiting for the others…'}
    </div>
  );
}

function FightHud() {
  const locked = useGame((s) => s.locked);
  const hp = useGame((s) => s.hp);
  const alive = useGame((s) => s.alive);
  const ammo = useGame((s) => s.ammo);
  const reloading = useGame((s) => s.reloading);
  return (
    <>
      {locked && alive && <div className="crosshair" />}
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
      {alive && !locked && (
        <div className="overlay">
          <div>
            <h1>Fight!</h1>
            <p>Click to grab the mouse</p>
          </div>
        </div>
      )}
    </>
  );
}

function RoundSummary() {
  const roundPoints = useGame((s) => s.roundPoints);
  const scores = useGame((s) => s.scores);
  const sorted = [...ROSTER].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));
  return (
    <div className="summary">
      <h2>Round over</h2>
      <table>
        <tbody>
          {sorted.map((f) => {
            const pts = roundPoints[f.id] ?? 0;
            return (
              <tr key={f.id}>
                <td>
                  <span className="swatch" style={{ background: f.color }} />
                  {f.name}
                </td>
                <td className={pts < 0 ? 'neg' : 'pos'}>{pts >= 0 ? `+${pts}` : pts}</td>
                <td>
                  <b>{scores[f.id] ?? 0}</b>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function MatchOver() {
  const winner = useGame((s) => s.winner);
  return (
    <div className="overlay interactive">
      <div>
        <h1>{winner === PLAYER_ID ? 'You win!' : `${nameOf(winner ?? '')} wins`}</h1>
        <button className="primary" onClick={startMatch}>
          Play again
        </button>
      </div>
    </div>
  );
}
