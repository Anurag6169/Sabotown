import { useEffect, useState } from 'react';
import { graphics, setGraphicsQuality } from '../systems/graphics';
import {
  CHARACTERS,
  FACES,
  HATS,
  OUTFITS,
  BOT_LEVELS,
  ITEMS,
  MAX_BOTS,
  MAX_PLAYERS,
  MIN_PLAYERS_TO_START,
  NAME_MAX_LENGTH,
  weaponsFor,
  WIN_SCORE,
  isBotLevel,
  isCharacterId,
  isFaceId,
  isHatId,
  isOutfitId,
  type BotLevel,
  type ItemId,
  weaponOf,
} from '@sabotown/shared';
import { KILL_FEED_LIFETIME_S } from '../config';
import { createPractice, createRoom, joinRoom, leaveRoom, send } from '../net/connection';
import { colorOf, nameOf, useGame } from '../stores/game';
import { now } from '../systems/time';
import { CharacterPreview } from './CharacterPreview';
import { SCREEN_FX_S } from '../entities/Projectiles';
import { useAimHud } from '../systems/aim';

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

/** The item the local player holds this round, if any. */
const useMyHolding = () => useGame((s) => s.roster.find((r) => r.id === s.myId)?.holding ?? null);

export function Hud() {
  const conn = useGame((s) => s.conn);
  const phase = useGame((s) => s.phase);
  const t = useTicker(250);
  if (conn !== 'connected') return <Connect />;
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
      {(phase === 'pick' || phase === 'place' || phase === 'score') && <Loadout corner />}
      <ScreenEffects t={t} />
    </div>
  );
}

const RULES = (
  <>
    <p>Each round: grab an item, place it in the arena, then fight through everyone's traps.</p>
    <p>
      First to {WIN_SCORE} points wins. Weapon kill +1 · your trap kills someone +2 · your own trap gets you −1 · survive
      a fight +1
    </p>
  </>
);

const savedName = () => localStorage.getItem('sabotown.name') ?? '';

const PRACTICE_KEY = 'sabotown.practice';
const LEVEL_LABEL: Record<BotLevel, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

/** Bot count and skill from last time (practice mode). */
function savedPractice(): { bots: number; level: BotLevel } {
  try {
    const v = JSON.parse(localStorage.getItem(PRACTICE_KEY) ?? '{}') as Record<string, unknown>;
    const bots = typeof v.bots === 'number' && v.bots >= 1 && v.bots <= MAX_BOTS ? Math.round(v.bots) : MAX_BOTS;
    return { bots, level: isBotLevel(v.level) ? v.level : 'normal' };
  } catch {
    return { bots: MAX_BOTS, level: 'normal' };
  }
}

function savePractice(p: Partial<{ bots: number; level: BotLevel }>): void {
  localStorage.setItem(PRACTICE_KEY, JSON.stringify({ ...savedPractice(), ...p }));
}

/** Not in a room yet: pick a name, then practise against bots, create a room or join one by code. */
function Connect() {
  const conn = useGame((s) => s.conn);
  const error = useGame((s) => s.error);
  const ready = useGame((s) => s.ready);
  const [name, setName] = useState(savedName);
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('room') ?? '');
  const busy = conn === 'connecting' || !ready;
  const remember = () => localStorage.setItem('sabotown.name', name.trim());
  return (
    <div className="hud">
      <div className="overlay interactive">
        <div className="connect">
          <h1>Sabotown</h1>
          {RULES}
          <label>
            Your name
            <input
              name="name"
              value={name}
              maxLength={NAME_MAX_LENGTH}
              placeholder="Player"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className="row">
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                remember();
                void createRoom(name);
              }}
            >
              Create room
            </button>
            <button
              disabled={busy}
              onClick={() => {
                remember();
                const p = savedPractice();
                void createPractice(name, p.bots, p.level);
              }}
            >
              Practice vs bots
            </button>
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              remember();
              void joinRoom(code, name);
            }}
          >
            <input
              name="code"
              value={code}
              maxLength={4}
              placeholder="CODE"
              className="code"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
            <button type="submit" disabled={busy || code.trim().length !== 4}>
              Join
            </button>
          </form>
          {!ready && <p className="small">Loading…</p>}
          {conn === 'connecting' && <p className="small">Connecting…</p>}
          {error && <p className="error">{error}</p>}
          <p className="small">WASD move · Space jump (twice to double jump) · C slide · run along walls · mouse look · hold left click shoot · hold right click aim · R reload · Esc frees the mouse</p>
          <GraphicsPicker />
        </div>
      </div>
    </div>
  );
}

/** Low / High graphics. Changing it reloads the page, so it only shows before joining a room. */
function GraphicsPicker() {
  const q = graphics.quality;
  return (
    <p className="small gfx" role="group" aria-label="Graphics">
      Graphics{' '}
      {(['high', 'low'] as const).map((v) => (
        <button key={v} className={q === v ? 'picked' : ''} aria-pressed={q === v} onClick={() => q !== v && setGraphicsQuality(v)}>
          {v === 'high' ? 'High' : 'Low'}
        </button>
      ))}
    </p>
  );
}

/** In a room, before the match: share the code, wait for friends, host starts. */
function Lobby() {
  const code = useGame((s) => s.code);
  const roster = useGame((s) => s.roster);
  const hostId = useGame((s) => s.hostId);
  const myId = useGame((s) => s.myId);
  const practice = useGame((s) => s.practice);
  const isHost = hostId === myId;
  const enough = roster.length >= MIN_PLAYERS_TO_START;
  return (
    <div className="overlay interactive">
      <div className="lobby">
        <div className="connect">
          <h1>Sabotown</h1>
          {practice ? (
            <>
              <p>
                <b>Practice</b> against bots
              </p>
              <BotSettings />
            </>
          ) : (
            <>
              <p>
                Room code <b className="room-code">{code}</b>
              </p>
              <p className="small">Friends join with this code ({roster.length}/{MAX_PLAYERS} players)</p>
            </>
          )}
          <ul className="players">
            {roster.map((r) => (
              <li key={r.id}>
                <span className="swatch" style={{ background: r.color }} />
                {r.name}
                <em> {CHARACTERS.find((c) => c.id === r.character)?.name}</em>
                {r.bot && <em className="bot-tag"> · bot</em>}
                {r.id === hostId && !practice && <em> · host</em>}
                {r.id === myId && <em> (you)</em>}
              </li>
            ))}
          </ul>
          {RULES}
          <p className="small">WASD move · Space jump / double jump · C or Shift slide · run along walls · left click shoot · right click aim · R reload</p>
          {isHost ? (
            <button className="primary" disabled={!enough} onClick={() => send('start')}>
              {enough ? 'Start match' : `Waiting for ${MIN_PLAYERS_TO_START - roster.length} more…`}
            </button>
          ) : (
            <p>Waiting for the host to start…</p>
          )}
          <p>
            <button onClick={() => void leaveRoom()}>Leave room</button>
          </p>
        </div>
        <DressingRoom />
      </div>
    </div>
  );
}

/** Practice only: how many bots and how good they are. Saved for next time. */
function BotSettings() {
  const bots = useGame((s) => s.roster.filter((r) => r.bot).length);
  const level = useGame((s) => s.botLevel);
  return (
    <div className="bot-settings">
      <p className="small gfx" role="group" aria-label="Bots">
        Bots{' '}
        {Array.from({ length: MAX_BOTS }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            className={bots === n ? 'picked' : ''}
            aria-pressed={bots === n}
            onClick={() => {
              savePractice({ bots: n });
              send('bots', { count: n });
            }}
          >
            {n}
          </button>
        ))}
      </p>
      <p className="small gfx" role="group" aria-label="Difficulty">
        Difficulty{' '}
        {BOT_LEVELS.map((l) => (
          <button
            key={l}
            className={level === l ? 'picked' : ''}
            aria-pressed={level === l}
            onClick={() => {
              savePractice({ level: l });
              send('bots', { level: l });
            }}
          >
            {LEVEL_LABEL[l]}
          </button>
        ))}
      </p>
    </div>
  );
}

const LOOK_KEY = 'sabotown.look';

/** The saved look from last time, sent once on joining a room. Unknown parts are dropped. */
function savedLook(): Partial<Record<'character' | 'hat' | 'face' | 'outfit', string>> {
  try {
    const v = JSON.parse(localStorage.getItem(LOOK_KEY) ?? '{}') as Record<string, unknown>;
    return {
      character: isCharacterId(v.character) ? v.character : undefined,
      hat: isHatId(v.hat) ? v.hat : undefined,
      face: isFaceId(v.face) ? v.face : undefined,
      outfit: isOutfitId(v.outfit) ? v.outfit : undefined,
    };
  } catch {
    return {};
  }
}

/** The dressing room's tabs: what each one picks from. */
const WARDROBE = [
  { slot: 'character', label: 'Character', options: CHARACTERS },
  { slot: 'hat', label: 'Hat', options: HATS },
  { slot: 'face', label: 'Face', options: FACES },
  { slot: 'outfit', label: 'Outfit', options: OUTFITS },
] as const;
type Slot = (typeof WARDROBE)[number]['slot'];

const pickRandom = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** Pick a character and what they wear; the server stores it, every player sees it. */
function DressingRoom() {
  const me = useGame((s) => s.roster.find((r) => r.id === s.myId));
  const [tab, setTab] = useState<Slot>('character');
  useEffect(() => {
    const look = Object.fromEntries(Object.entries(savedLook()).filter(([, v]) => v));
    if (Object.keys(look).length) send('customize', look);
  }, []);
  if (!me) return null;
  const choose = (look: Partial<Record<Slot, string>>) => {
    send('customize', look);
    const current = { character: me.character, hat: me.hat, face: me.face, outfit: me.outfit };
    localStorage.setItem(LOOK_KEY, JSON.stringify({ ...current, ...look }));
  };
  const step = (by: number) => {
    const i = CHARACTERS.findIndex((c) => c.id === me.character);
    choose({ character: CHARACTERS[(i + by + CHARACTERS.length) % CHARACTERS.length]!.id });
  };
  const surprise = () =>
    choose({
      character: pickRandom(CHARACTERS).id,
      hat: pickRandom(HATS).id,
      face: pickRandom(FACES).id,
      outfit: pickRandom(OUTFITS).id,
    });
  const info = CHARACTERS.find((c) => c.id === me.character);
  const shelf = WARDROBE.find((w) => w.slot === tab)!;
  return (
    <div className="dressing">
      <div className="stage">
        <button className="arrow" aria-label="Previous character" onClick={() => step(-1)}>
          ‹
        </button>
        <CharacterPreview character={me.character} hat={me.hat} face={me.face} outfit={me.outfit} accent={me.color} />
        <button className="arrow" aria-label="Next character" onClick={() => step(1)}>
          ›
        </button>
      </div>
      <p className="char-name">{info?.name}</p>
      <p className="small blurb">{info?.blurb}</p>
      <div className="tabs" role="tablist" aria-label="Wardrobe">
        {WARDROBE.map((w) => (
          <button key={w.slot} role="tab" aria-selected={w.slot === tab} className={w.slot === tab ? 'chosen' : ''} onClick={() => setTab(w.slot)}>
            {w.label}
          </button>
        ))}
        <button className="surprise" onClick={surprise} title="Random look">
          🎲 Surprise me
        </button>
      </div>
      <div className="choices" role="group" aria-label={shelf.label}>
        {shelf.options.map((o) => (
          <button key={o.id} className={o.id === me[shelf.slot] ? 'chosen' : ''} onClick={() => choose({ [shelf.slot]: o.id })}>
            {o.name}
          </button>
        ))}
      </div>
      <Loadout />
    </div>
  );
}

/** Choose your gun (weapons rule 1): in the lobby, between rounds, or with keys 1–9 while dead. */
function Loadout({ corner = false }: { corner?: boolean }) {
  const weapon = useGame((s) => s.weapon);
  const character = useGame((s) => s.roster.find((r) => r.id === s.myId)?.character ?? '');
  const info = weaponOf(weapon);
  return (
    <div className={corner ? 'loadout corner interactive' : 'loadout'}>
      <div className="choices" role="group" aria-label="Gun">
        {weaponsFor(character).map((w, i) => (
          <button
            key={w.id}
            className={(w.id === weapon ? 'chosen' : '') + (w.character ? ' signature' : '')}
            title={w.character ? 'Signature weapon' : undefined}
            onClick={() => send('loadout', { weapon: w.id })}
          >
            {i + 1} · {w.name}
            {w.character ? ' ★' : ''}
          </button>
        ))}
      </div>
      <p className="small blurb">{info.blurb}</p>
    </div>
  );
}

/**
 * What a direct hit does to your screen (weapons rule 6): egg yolk dripping, a splash of
 * rainbow paint, snot, a white camera flash, smoke haze, or the whole view wobbling (dizzy).
 */
function ScreenEffects({ t }: { t: number }) {
  const fx = useGame((s) => s.screenFx);
  const live = fx && t - fx.at <= SCREEN_FX_S[fx.kind] ? fx : null;
  const dizzy = live?.kind === 'dizzy';
  useEffect(() => {
    document.body.classList.toggle('dizzy', dizzy);
    return () => document.body.classList.remove('dizzy');
  }, [dizzy]);
  if (!live || live.kind === 'dizzy') return null;
  return (
    <div
      key={live.at}
      className={live.kind === 'yolk' ? 'yolk' : `screen-fx fx-${live.kind}`}
      style={{ animationDuration: `${SCREEN_FX_S[live.kind]}s`, ['--c' as string]: live.colour }}
    />
  );
}

function PhaseBanner({ t }: { t: number }) {
  const phase = useGame((s) => s.phase);
  const round = useGame((s) => s.round);
  const secondsLeft = useGame((s) => s.secondsLeft);
  void t;
  return (
    <div className="banner">
      Round {round} · {PHASE_LABEL[phase] ?? phase} · {secondsLeft}s
    </div>
  );
}

function Scoreboard() {
  const roster = useGame((s) => s.roster);
  const myId = useGame((s) => s.myId);
  const sorted = [...roster].sort((a, b) => b.score - a.score);
  return (
    <div className="scoreboard">
      {sorted.map((f) => (
        <div key={f.id} className={f.id === myId ? 'me' : undefined}>
          <span className="swatch" style={{ background: f.color }} />
          {f.name}
          <b>{f.score}</b>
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
  const mine = useMyHolding();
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
            onClick={() => send('grab', { slot: slot.uid })}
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
  const mine = useMyHolding();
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
  const weapon = useGame((s) => s.weapon);
  const myCharacter = useGame((s) => s.roster.find((r) => r.id === s.myId)?.character ?? '');
  return (
    <>
      {locked && alive && <Scope kind={weaponOf(weapon).kind} />}
      <div className="stats">
        <div>
          <small>HEALTH</small>
          {hp}
        </div>
        <div>
          <small>{weaponOf(weapon).name.toUpperCase()}</small>
          {reloading ? (weaponOf(weapon).kind === 'beam' ? 'Recharging…' : 'Reloading…') : `${ammo} / ${weaponOf(weapon).magazine}`}
        </div>
      </div>
      {!alive && (
        <div className="dead">
          Respawning…
          <div className="small">Change gun: {weaponsFor(myCharacter).map((w, i) => `${i + 1} ${w.name}`).join(' · ')}</div>
        </div>
      )}
      {alive && !locked && (
        <div className="overlay">
          <div>
            <h1>Fight!</h1>
            <p>Click to grab the mouse</p>
            <p className="small">Right mouse: aim</p>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * The crosshair, and the scope while the right button is held: the crosshair's ticks close in,
 * the edges soften into a vignette, and the Blaster gets a light scope ring. The ticks warm up
 * when a scoped throw's arc ends on a player.
 */
function Scope({ kind }: { kind: string }) {
  const aiming = useAimHud((s) => s.aiming);
  const onTarget = useAimHud((s) => s.onTarget);
  return (
    <>
      <div className={`scope-vignette${aiming ? ' on' : ''}`} />
      {kind === 'hitscan' && <div className={`scope-ring${aiming ? ' on' : ''}`} />}
      <div className={`crosshair kind-${kind}${aiming ? ' scoped' : ''}${onTarget ? ' on-target' : ''}`}>
        <i />
        <i />
        <i />
        <i />
      </div>
    </>
  );
}

function RoundSummary() {
  const roster = useGame((s) => s.roster);
  const sorted = [...roster].sort((a, b) => b.score - a.score);
  return (
    <div className="summary">
      <h2>Round over</h2>
      <table>
        <tbody>
          {sorted.map((f) => {
            const pts = f.roundPoints;
            return (
              <tr key={f.id}>
                <td>
                  <span className="swatch" style={{ background: f.color }} />
                  {f.name}
                </td>
                <td className={pts < 0 ? 'neg' : 'pos'}>{pts >= 0 ? `+${pts}` : pts}</td>
                <td>
                  <b>{f.score}</b>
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
  const myId = useGame((s) => s.myId);
  const isHost = useGame((s) => s.hostId === s.myId);
  const practice = useGame((s) => s.practice);
  return (
    <div className="overlay interactive">
      <div>
        <h1>{winner === myId ? 'You win!' : `${nameOf(winner ?? '')} wins`}</h1>
        {practice && isHost && <BotSettings />}
        {isHost ? (
          <button className="primary" onClick={() => send('start')}>
            Play again
          </button>
        ) : (
          <p>Waiting for the host to start another match…</p>
        )}
        <p>
          <button onClick={() => void leaveRoom()}>Leave room</button>
        </p>
      </div>
    </div>
  );
}
