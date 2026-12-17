import {
  BOUNCE_PAD,
  FIGHT_S,
  HIT_KNOCKBACK,
  PLAYER_RADIUS,
  KILL_CREDIT_WINDOW_S,
  KILL_PLANE_Y,
  LANDMINE,
  M1_ITEM_POOL,
  MIN_PLAYERS_TO_START,
  PICK_S,
  PLACE_S,
  PLAYER_HP,
  RESPAWN_DELAY_S,
  SCORE_S,
  SHOT_ORIGIN_TOLERANCE,
  SPAWN_POINTS,
  SPAWN_PROTECTION_S,
  SPINNING_BLADE,
  addWithCap,
  bladeAngle,
  bladeContact,
  checkPlacement,
  eyeOf,
  footprint,
  landmineDamage,
  landmineTriggered,
  matchOutcome,
  muzzleOf,
  onBouncePad,
  pointsForDeath,
  resolveBeam,
  resolveShot,
  rollCrate,
  MoveMode,
  CAPSULE_HALF_HEIGHT,
  aimPoint,
  isWeaponId,
  lobVelocity,
  splashDamage,
  canUseWeapon,
  CHARACTERS,
  pelletVelocity,
  signatureOf,
  stepProjectile,
  weaponOf,
  type Projectile,
  type ProjectileHit,
  type ProjectileWeapon,
  type WeaponId,
  defaultCharacter,
  isCharacterId,
  isFaceId,
  isHatId,
  isOutfitId,
  resetMovement,
  stepMove,
  survivalPoints,
  syncTraps,
  type Credit,
  type ItemId,
  type MoveCommand,
  type PlacedItem,
  type Rotation,
  type ShotTarget,
  type SimWorld,
  type Vec3Like,
} from '@sabotown/shared';
import { CrateSlot, Item, Player, type ArenaState } from './schema';

// The match rules, server side (docs/features/round-flow, traps, combat design notes).
// Ported from the M1 client systems (round.ts, fighters.ts, trapRuntime.ts, shooting.ts).
// No sockets here: the room feeds in inputs and messages and passes the hooks below, so the
// whole match runs in unit tests.

/** A resolved hitscan shot or beam tick, for clients to draw (tracer or beam). */
export interface ShotEvent {
  by: string;
  weaponId: string;
  /** The muzzle. */
  from: Vec3Like;
  /** Where it ended: a player, a wall or its range. */
  to: Vec3Like;
  hitId: string | null;
  /** Unit crosshair direction: beams leave the gun along it, then bend to `to`. */
  aim: Vec3Like;
}

export interface MatchHooks {
  feed(text: string): void;
  shot(shot: ShotEvent): void;
  /** A projectile (egg) was launched; clients fly their own copy. */
  projectile(p: Projectile): void;
  /** A projectile struck something or popped. */
  splat(p: Projectile, hit: ProjectileHit): void;
  /** Where `shooterId` saw `targetId` when firing (lag compensation); live position if unknown. */
  seenPosition(shooterId: string, target: Player, out: Vec3Like): Vec3Like;
}

/** Server-only per-player state (never synced). */
interface Life {
  respawnAt: number;
  protectedUntil: number;
  lastHit: (Credit & { at: number }) | null;
  diedThisFight: boolean;
  nextShotAt: number;
  reloadEndsAt: number;
}

interface TrapRuntime {
  chainAt: number;
  cooldown: Map<string, number>;
}

export interface ShotRequest {
  /** Camera position and unit look direction when the shot was fired. */
  cx: number;
  cy: number;
  cz: number;
  dx: number;
  dy: number;
  dz: number;
}

const HIDDEN_Y = -50;
/** Fire-rate slack for network jitter: shots may arrive this much early. */
const FIRE_SLACK_S = 0.1;

const finite = (...v: number[]) => v.every((n) => Number.isFinite(n));

export class Match {
  /** Seconds since the room started, advanced only by step(). */
  time = 0;
  phaseEndsAt = 0;
  fightStartedAt = 0;
  private itemUid = 1;
  private readonly life = new Map<string, Life>();
  private readonly traps = new Map<number, TrapRuntime>();
  private readonly _p = { x: 0, y: 0, z: 0 };
  private readonly _q = { x: 0, y: 0, z: 0 };

  constructor(
    readonly state: ArenaState,
    readonly sim: SimWorld,
    readonly hooks: MatchHooks,
    private readonly random: () => number = Math.random,
  ) {
    state.phase = 'lobby';
  }

  // ---------------------------------------------------------------- players

  addPlayer(id: string, name: string): Player {
    const used = new Set([...this.state.players.values()].map((p) => p.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    const p = new Player();
    p.name = name;
    p.slot = slot;
    p.character = defaultCharacter(slot);
    p.hat = 'none';
    p.face = 'none';
    p.outfit = 'none';
    p.weapon = 'blaster';
    p.hp = PLAYER_HP;
    p.alive = true;
    p.ammo = weaponOf(p.weapon).magazine;
    p.holding = '';
    this.state.players.set(id, p);
    this.life.set(id, { respawnAt: 0, protectedUntil: 0, lastHit: null, diedThisFight: false, nextShotAt: 0, reloadEndsAt: 0 });
    this.park(p);
    if (!this.state.hostId) this.state.hostId = id;
    return p;
  }

  removePlayer(id: string): void {
    const p = this.state.players.get(id);
    if (!p) return;
    // Free their crate pick so it can become someone's leftover.
    for (const slot of this.state.crate) if (slot.takenBy === id) slot.takenBy = '';
    this.state.players.delete(id);
    this.life.delete(id);
    if (this.state.hostId === id) this.state.hostId = this.state.players.keys().next().value ?? '';
  }

  /**
   * Changes a player's looks: any of character, hat, face and outfit. Any phase: it never changes
   * the rules. Checks every part first, so a bad part changes nothing. Returns an error or null.
   */
  customize(id: string, look: { character?: unknown; hat?: unknown; face?: unknown; outfit?: unknown }): string | null {
    const p = this.state.players.get(id);
    if (!p) return 'Not in this room';
    const { character, hat, face, outfit } = look ?? {};
    if (character !== undefined && !isCharacterId(character)) return 'Unknown character';
    if (hat !== undefined && !isHatId(hat)) return 'Unknown hat';
    if (face !== undefined && !isFaceId(face)) return 'Unknown face';
    if (outfit !== undefined && !isOutfitId(outfit)) return 'Unknown outfit';
    if (character !== undefined && character !== p.character) {
      p.character = character;
      // A character's signature weapon comes with it (weapons rule 5); another character's
      // signature goes. Mid-fight while alive only a weapon you can't use any more is swapped.
      const sig = signatureOf(character);
      const free = !(this.inFight() && p.alive);
      if (!canUseWeapon(p.weapon, character)) this.equip(p, sig?.id ?? 'blaster');
      else if (sig && free) this.equip(p, sig.id);
    }
    if (hat !== undefined) p.hat = hat;
    if (face !== undefined) p.face = face;
    if (outfit !== undefined) p.outfit = outfit;
    return null;
  }

  /**
   * Picks a player's gun (weapons rule 1): any time except while alive in a fight, so a swap
   * happens in the lobby, between rounds or while waiting to respawn. Returns an error or null.
   */
  setWeapon(id: string, weapon: unknown): string | null {
    const p = this.state.players.get(id);
    if (!p) return 'Not in this room';
    if (!isWeaponId(weapon)) return 'Unknown weapon';
    if (this.inFight() && p.alive) return 'Change guns between rounds or while respawning';
    if (!canUseWeapon(weapon, p.character)) return `Only ${CHARACTERS.find((c) => c.id === weaponOf(weapon).character)?.name ?? 'its owner'} can use that`;
    this.equip(p, weapon);
    return null;
  }

  private equip(p: Player, weapon: string): void {
    p.weapon = weapon;
    p.ammo = weaponOf(weapon).magazine;
    p.reloading = false;
  }

  private spawnPoint(p: Player): readonly [number, number, number] {
    return SPAWN_POINTS[p.slot % SPAWN_POINTS.length] ?? [0, 1, 0];
  }

  private teleport(p: Player, x: number, y: number, z: number): void {
    resetMovement(p, x, y, z);
  }

  /** At the spawn point, full health, standing still (outside fights). */
  private park(p: Player): void {
    const s = this.spawnPoint(p);
    this.teleport(p, s[0], s[1], s[2]);
    p.yaw = Math.atan2(s[0], s[2]);
    p.hp = PLAYER_HP;
    p.alive = true;
    p.active = false;
  }

  private spawn(id: string, p: Player): void {
    const life = this.life.get(id);
    if (!life) return;
    this.park(p);
    p.active = true;
    p.ammo = weaponOf(p.weapon).magazine;
    p.reloading = false;
    life.respawnAt = 0;
    life.lastHit = null;
    life.protectedUntil = this.time + SPAWN_PROTECTION_S;
  }

  // ---------------------------------------------------------------- phases

  /** Host starts (or restarts) the match. Returns why not, or null when started. */
  start(by: string): string | null {
    const s = this.state;
    if (by !== s.hostId) return 'Only the host can start';
    if (s.phase !== 'lobby' && s.phase !== 'matchOver') return 'Match already running';
    if (s.players.size < MIN_PLAYERS_TO_START) return `Need at least ${MIN_PLAYERS_TO_START} players`;
    s.items.clear();
    syncTraps(this.sim, []);
    this.traps.clear();
    for (const p of s.players.values()) {
      p.score = 0;
      p.roundPoints = 0;
    }
    s.round = 0;
    s.winner = '';
    this.enterPick();
    return null;
  }

  private setPhase(phase: string, seconds: number): void {
    this.state.phase = phase;
    this.phaseEndsAt = this.time + seconds;
    this.state.secondsLeft = Math.ceil(seconds);
  }

  private enterPick(): void {
    const s = this.state;
    s.round += 1;
    s.crate.clear();
    rollCrate(s.players.size + 2, M1_ITEM_POOL, this.random).forEach((itemId, i) => {
      const slot = new CrateSlot();
      slot.uid = i;
      slot.itemId = itemId;
      slot.takenBy = '';
      s.crate.push(slot);
    });
    for (const p of s.players.values()) {
      p.holding = '';
      this.park(p);
    }
    this.setPhase('pick', PICK_S);
  }

  /** First come, first served. */
  grab(id: string, slotUid: number): boolean {
    const p = this.state.players.get(id);
    if (!p || this.state.phase !== 'pick' || p.holding) return false;
    const slot = this.state.crate.find((c) => c.uid === slotUid);
    if (!slot || slot.takenBy) return false;
    slot.takenBy = id;
    p.holding = slot.itemId;
    return true;
  }

  private enterPlace(): void {
    // Anyone empty-handed gets a random leftover (round flow rule 3).
    for (const [id, p] of this.state.players) {
      if (p.holding) continue;
      const free = this.state.crate.filter((c) => !c.takenBy);
      const pick = free[Math.floor(this.random() * free.length)];
      if (pick) this.grab(id, pick.uid);
      else if (free.length === 0) break;
    }
    // grab() only works during pick, so set the phase after handing out leftovers.
    this.setPhase('place', PLACE_S);
  }

  place(id: string, x: number, z: number, rot: number): boolean {
    const p = this.state.players.get(id);
    if (!p || this.state.phase !== 'place' || !p.holding || !finite(x, z)) return false;
    const r = (Math.trunc(rot) & 3) as Rotation;
    if (!this.placeItem(p.holding as ItemId, id, x, z, r)) return false;
    p.holding = '';
    return true;
  }

  /** Adds an item if the spot is valid (also used by tests). */
  placeItem(itemId: ItemId, ownerId: string, x: number, z: number, rot: Rotation): boolean {
    const items = this.items();
    if (!checkPlacement(itemId, x, z, rot, items).ok) return false;
    const next = addWithCap(items, { uid: this.itemUid++, itemId, ownerId, x, z, rot, round: this.state.round });
    // addWithCap may drop the oldest; mirror its result into the synced array.
    const keep = new Set(next.map((i) => i.uid));
    for (let i = this.state.items.length - 1; i >= 0; i--) {
      const it = this.state.items[i];
      if (it && !keep.has(it.uid)) {
        this.state.items.splice(i, 1);
        this.traps.delete(it.uid);
      }
    }
    const added = next[next.length - 1]!;
    const item = new Item();
    item.uid = added.uid;
    item.itemId = added.itemId;
    item.ownerId = added.ownerId;
    item.x = added.x;
    item.z = added.z;
    item.rot = added.rot;
    item.round = added.round;
    item.exploded = false;
    this.state.items.push(item);
    syncTraps(this.sim, this.items());
    return true;
  }

  items(): PlacedItem[] {
    return this.state.items.map((i) => ({
      uid: i.uid,
      itemId: i.itemId as ItemId,
      ownerId: i.ownerId,
      x: i.x,
      z: i.z,
      rot: i.rot as Rotation,
      round: i.round,
    }));
  }

  private enterFight(): void {
    this.projectiles.length = 0;
    // Items not placed in time are lost (round flow rule 4).
    for (const [id, p] of this.state.players) {
      p.holding = '';
      p.roundPoints = 0;
      this.spawn(id, p);
      const life = this.life.get(id);
      if (life) {
        life.diedThisFight = false;
        life.nextShotAt = 0;
        life.reloadEndsAt = 0;
      }
    }
    // Mines re-arm, cooldowns clear (traps rule 5).
    this.fightStartedAt = this.time;
    this.traps.clear();
    for (const item of this.state.items) item.exploded = false;
    this.setPhase('fight', FIGHT_S);
  }

  private enterScore(): void {
    this.projectiles.length = 0;
    const died = new Set([...this.life].filter(([, l]) => l.diedThisFight).map(([id]) => id));
    this.addPoints(survivalPoints([...this.state.players.keys()], died));
    for (const p of this.state.players.values()) p.active = false;
    this.setPhase('score', SCORE_S);
  }

  private afterScore(): void {
    const scores = Object.fromEntries([...this.state.players].map(([id, p]) => [id, p.score]));
    const outcome = matchOutcome(scores, this.state.round);
    if (outcome.over) {
      this.state.winner = outcome.winner;
      this.state.phase = 'matchOver';
      this.state.secondsLeft = 0;
      for (const p of this.state.players.values()) this.park(p);
    } else {
      this.enterPick();
    }
  }

  /** Ends the current phase now (timer ran out, everyone is done, or a test skips it). */
  advance(): void {
    switch (this.state.phase) {
      case 'pick':
        return this.enterPlace();
      case 'place':
        return this.enterFight();
      case 'fight':
        return this.enterScore();
      case 'score':
        return this.afterScore();
      default:
        return;
    }
  }

  /** Back to the lobby when too few players are left to play. */
  backToLobby(): void {
    this.state.phase = 'lobby';
    this.state.secondsLeft = 0;
    this.state.crate.clear();
    for (const p of this.state.players.values()) {
      p.holding = '';
      this.park(p);
    }
  }

  private addPoints(deltas: readonly (readonly [string, number])[]): void {
    for (const [id, d] of deltas) {
      const p = this.state.players.get(id);
      if (!p) continue;
      p.score += d;
      p.roundPoints += d;
    }
  }

  // ---------------------------------------------------------------- the tick

  /** Movement for one input of one player. */
  applyInput(id: string, cmd: MoveCommand, dt: number): void {
    const p = this.state.players.get(id);
    if (!p) return;
    if (Number.isFinite(cmd.yaw)) p.yaw = Math.fround(cmd.yaw);
    stepMove(this.sim, p, cmd, dt);
  }

  /** Everything after movement, once per tick. */
  step(dt: number): void {
    this.time += dt;
    const s = this.state;
    if (s.phase === 'fight') {
      this.stepProjectiles(dt);
      this.stepTraps();
      for (const [id, p] of s.players) this.stepLife(id, p);
    }
    if (s.phase === 'pick' && [...s.players.values()].every((p) => p.holding)) this.advance();
    else if (s.phase === 'place' && [...s.players.values()].every((p) => !p.holding)) this.advance();
    else if (s.phase !== 'lobby' && s.phase !== 'matchOver' && this.time >= this.phaseEndsAt) this.advance();
    const left = Math.max(0, Math.ceil(this.phaseEndsAt - this.time));
    if (s.secondsLeft !== left && s.phase !== 'lobby' && s.phase !== 'matchOver') s.secondsLeft = left;
  }

  private stepLife(id: string, p: Player): void {
    const life = this.life.get(id);
    if (!life) return;
    if (p.alive && p.y < KILL_PLANE_Y) {
      const recent = life.lastHit && this.time - life.lastHit.at <= KILL_CREDIT_WINDOW_S ? life.lastHit : null;
      this.kill(id, p, recent ? { by: recent.by, kind: recent.kind } : null, true);
    }
    if (!p.alive && this.time >= life.respawnAt) this.spawn(id, p);
    if (p.reloading && this.time >= life.reloadEndsAt) {
      p.reloading = false;
      p.ammo = weaponOf(p.weapon).magazine;
    }
  }

  // ---------------------------------------------------------------- damage

  private inFight = () => this.state.phase === 'fight';

  /** `push` is horizontal knockback velocity, `lift` an upward speed. */
  damage(id: string, amount: number, credit: Credit, pushX = 0, pushZ = 0, lift = 0): void {
    const p = this.state.players.get(id);
    const life = this.life.get(id);
    if (!p || !life || !p.alive || !this.inFight() || this.time < life.protectedUntil) return;
    p.hp -= amount;
    p.hits = (p.hits + 1) & 0xffff;
    life.lastHit = { ...credit, at: this.time };
    p.kx = Math.fround(p.kx + pushX);
    p.kz = Math.fround(p.kz + pushZ);
    if (lift > 0) {
      p.vy = Math.fround(Math.max(p.vy, 0) + lift);
      p.grounded = false;
      p.mode = MoveMode.AIR; // knocked into the air: no slide or wall-run
    }
    if (p.hp <= 0) this.kill(id, p, credit, false);
  }

  private launch(id: string, p: Player, speed: number, credit: Credit): void {
    const life = this.life.get(id);
    if (!life || !p.alive) return;
    p.vy = Math.fround(speed);
    p.grounded = false;
    p.mode = MoveMode.AIR;
    p.airJumps = 1;
    life.lastHit = { ...credit, at: this.time };
  }

  private kill(id: string, p: Player, credit: Credit | null, fell: boolean): void {
    const life = this.life.get(id);
    if (!life || !p.alive) return;
    p.hp = 0;
    p.alive = false;
    p.active = false;
    life.respawnAt = this.time + RESPAWN_DELAY_S;
    life.diedThisFight = true;
    this.addPoints(pointsForDeath(id, credit));
    this.hooks.feed(this.deathMessage(id, credit, fell));
    this.teleport(p, p.x, HIDDEN_Y, p.z);
  }

  private nameOf = (id: string) => this.state.players.get(id)?.name ?? 'Someone';

  private deathMessage(victim: string, credit: Credit | null, fell: boolean): string {
    const v = this.nameOf(victim);
    if (!credit) return fell ? `${v} fell off the arena` : `${v} died`;
    if (credit.by === victim) return `${v} fell for their own trap (−1)`;
    const by = this.nameOf(credit.by);
    if (fell) return `${by} knocked ${v} off the arena`;
    if (credit.kind !== 'weapon') return `${by}'s trap got ${v}`;
    return `${by} ${weaponOf(this.state.players.get(credit.by)?.weapon ?? '').verb} ${v}`;
  }

  // ---------------------------------------------------------------- weapons

  reload(id: string): void {
    const p = this.state.players.get(id);
    const life = this.life.get(id);
    const w = weaponOf(p?.weapon ?? '');
    if (!p || !life || !p.alive || !this.inFight() || p.reloading || p.ammo >= w.magazine) return;
    p.reloading = true;
    life.reloadEndsAt = this.time + w.reloadS;
  }

  /** A client fired. The server checks rate, ammo and origin, then decides the hit. */
  shoot(id: string, req: ShotRequest): boolean {
    const p = this.state.players.get(id);
    const life = this.life.get(id);
    if (!p || !life || !p.alive || !this.inFight() || p.reloading || p.ammo <= 0) return false;
    if (!finite(req.cx, req.cy, req.cz, req.dx, req.dy, req.dz)) return false;
    if (this.time < life.nextShotAt - FIRE_SLACK_S) return false;
    const eye = eyeOf(p, this._p);
    if (Math.hypot(req.cx - eye.x, req.cy - eye.y, req.cz - eye.z) > SHOT_ORIGIN_TOLERANCE) return false;
    const len = Math.hypot(req.dx, req.dy, req.dz);
    if (len < 1e-6) return false;

    const weapon = weaponOf(p.weapon);
    life.nextShotAt = Math.max(this.time, life.nextShotAt) + 1 / weapon.fireRate;
    p.ammo -= 1;
    if (p.ammo === 0) this.reload(id);
    life.protectedUntil = 0; // shooting ends spawn protection (combat rule 5)

    const targets: ShotTarget[] = [];
    for (const [tid, t] of this.state.players) {
      if (tid === id || !t.alive) continue;
      const seen = this.hooks.seenPosition(id, t, { x: 0, y: 0, z: 0 });
      targets.push({ id: tid, x: seen.x, y: seen.y, z: seen.z });
    }
    const muzzle = muzzleOf(p, p.yaw, this._q, weapon.muzzle);
    const camDir = { x: req.dx / len, y: req.dy / len, z: req.dz / len };
    if (weapon.kind === 'projectile') {
      this.lobProjectile(id, weapon, { x: req.cx, y: req.cy, z: req.cz }, camDir, muzzle, targets);
      return true;
    }
    const camera = { x: req.cx, y: req.cy, z: req.cz };
    const shot =
      weapon.kind === 'beam'
        ? resolveBeam(this.sim, id, camera, camDir, muzzle, weapon, targets)
        : resolveShot(this.sim, id, camera, camDir, muzzle, weapon.range, targets);
    if (!shot) return true;
    this.hooks.shot({ by: id, weaponId: weapon.id, from: muzzle, to: shot.end, hitId: shot.hitId, aim: camDir });
    if (shot.hitId) {
      const h = Math.hypot(shot.dir.x, shot.dir.z) || 1;
      this.damage(
        shot.hitId,
        shot.headshot ? weapon.damageHead : weapon.damageBody,
        { by: id, kind: 'weapon' },
        (shot.dir.x / h) * weapon.knockback,
        (shot.dir.z / h) * weapon.knockback,
      );
    }
    return true;
  }

  // ---------------------------------------------------------------- projectiles

  private readonly projectiles: Projectile[] = [];
  private nextProjectileId = 1;

  /** Lobs a projectile from the muzzle so its arc passes through what the crosshair points at. */
  private lobProjectile(id: string, w: ProjectileWeapon, camera: Vec3Like, camDir: Vec3Like, muzzle: Vec3Like, targets: ShotTarget[]): void {
    const aim = aimPoint(this.sim, id, camera, camDir, w.aimRange, targets, { x: 0, y: 0, z: 0 });
    const base = lobVelocity(muzzle, aim, w.speed, w.gravity, { x: 0, y: 0, z: 0 });
    const n = w.pellets ?? 1;
    for (let i = 0; i < n; i++) {
      const v = pelletVelocity(base, i, n, w.spread ?? 0, { x: 0, y: 0, z: 0 });
      const proj: Projectile = {
        id: this.nextProjectileId++,
        ownerId: id,
        weaponId: w.id as WeaponId,
        x: muzzle.x,
        y: muzzle.y,
        z: muzzle.z,
        vx: v.x,
        vy: v.y,
        vz: v.z,
        age: 0,
      };
      this.projectiles.push(proj);
      this.hooks.projectile(proj);
    }
  }

  /** Flies every projectile one step against live positions (no rewind: they're visible). */
  private stepProjectiles(dt: number): void {
    if (this.projectiles.length === 0) return;
    const targets: ShotTarget[] = [];
    for (const [tid, t] of this.state.players) if (t.alive) targets.push({ id: tid, x: t.x, y: t.y, z: t.z });
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i]!;
      const w = weaponOf(proj.weaponId) as ProjectileWeapon;
      const hit = stepProjectile(this.sim, proj, w, dt, targets);
      if (!hit) continue;
      this.projectiles.splice(i, 1);
      this.hooks.splat(proj, hit);
      if (hit.nx === 0 && hit.ny === 0 && hit.nz === 0 && !hit.playerId) continue; // popped mid-air
      this.impact(proj, w, hit);
    }
  }

  /** Direct hit on one player, splash on everyone else nearby (the owner too: chaos). */
  private impact(proj: Projectile, w: ProjectileWeapon, hit: ProjectileHit): void {
    const credit: Credit = { by: proj.ownerId, kind: 'weapon' };
    if (hit.playerId) {
      const h = Math.hypot(proj.vx, proj.vz) || 1;
      this.damage(hit.playerId, w.damageDirect, credit, (proj.vx / h) * w.knockback, (proj.vz / h) * w.knockback);
    }
    for (const [tid, t] of this.state.players) {
      if (tid === hit.playerId || !t.alive) continue;
      // Distance to the capsule's core segment, minus its radius: the body, not the centre.
      const cy = Math.max(t.y - CAPSULE_HALF_HEIGHT, Math.min(t.y + CAPSULE_HALF_HEIGHT, hit.y));
      const dx = t.x - hit.x;
      const dz = t.z - hit.z;
      const dist = Math.max(0, Math.hypot(dx, cy - hit.y, dz) - PLAYER_RADIUS);
      const dmg = splashDamage(w, dist);
      if (dmg <= 0) continue;
      const h = Math.hypot(dx, dz) || 1;
      const push = w.knockback * (dmg / (w.splashCentre || 1));
      this.damage(tid, dmg, credit, (dx / h) * push, (dz / h) * push);
    }
  }

  // ---------------------------------------------------------------- traps

  private runtimeOf(uid: number): TrapRuntime {
    let rt = this.traps.get(uid);
    if (!rt) {
      rt = { chainAt: 0, cooldown: new Map() };
      this.traps.set(uid, rt);
    }
    return rt;
  }

  private stepTraps(): void {
    for (const item of this.state.items) {
      const rt = this.runtimeOf(item.uid);
      if (item.itemId === 'landmine') this.stepLandmine(item, rt);
      else if (item.itemId === 'spinningBlade') this.stepBlade(item, rt);
      else if (item.itemId === 'bouncePad') this.stepPad(item, rt);
    }
  }

  private stepLandmine(item: Item, rt: TrapRuntime): void {
    if (item.exploded || this.time < this.fightStartedAt + LANDMINE.armDelayS) return;
    let boom = rt.chainAt > 0 && this.time >= rt.chainAt;
    if (!boom) {
      for (const p of this.state.players.values()) {
        if (p.alive && landmineTriggered(item.x, item.z, p)) {
          boom = true;
          break;
        }
      }
    }
    if (!boom) return;

    item.exploded = true;
    for (const [id, p] of this.state.players) {
      if (!p.alive) continue;
      const dmg = landmineDamage(item.x, item.z, p);
      if (dmg <= 0) continue;
      let dx = p.x - item.x;
      let dz = p.z - item.z;
      const d = Math.hypot(dx, dz);
      if (d < 1e-3) {
        dx = 0;
        dz = 1;
      } else {
        dx /= d;
        dz /= d;
      }
      this.damage(id, dmg, { by: item.ownerId, kind: 'trap' }, dx * LANDMINE.knockback, dz * LANDMINE.knockback, LANDMINE.lift);
    }
    // Chain reaction: armed mines in the blast go off shortly after (traps edge cases).
    for (const other of this.state.items) {
      if (other.itemId !== 'landmine' || other.uid === item.uid || other.exploded) continue;
      const ort = this.runtimeOf(other.uid);
      if (!ort.chainAt && Math.hypot(other.x - item.x, other.z - item.z) <= LANDMINE.blastRadius) {
        ort.chainAt = this.time + LANDMINE.chainDelayS;
      }
    }
  }

  private stepBlade(item: Item, rt: TrapRuntime): void {
    const angle = bladeAngle(this.time - this.fightStartedAt);
    for (const [id, p] of this.state.players) {
      if (!p.alive || this.time < (rt.cooldown.get(id) ?? 0)) continue;
      if (!bladeContact(item.x, item.z, angle, p)) continue;
      rt.cooldown.set(id, this.time + SPINNING_BLADE.perPlayerCooldownS);
      let dx = p.x - item.x;
      let dz = p.z - item.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d;
      dz /= d;
      this.damage(id, SPINNING_BLADE.damage, { by: item.ownerId, kind: 'trap' }, dx * SPINNING_BLADE.knockback, dz * SPINNING_BLADE.knockback);
    }
  }

  private stepPad(item: Item, rt: TrapRuntime): void {
    const size = footprint(item.itemId as ItemId, item.rot as Rotation);
    for (const [id, p] of this.state.players) {
      if (!p.alive || p.vy > 0.5 || this.time < (rt.cooldown.get(id) ?? 0)) continue;
      if (!onBouncePad(item.x, item.z, size, p)) continue;
      rt.cooldown.set(id, this.time + BOUNCE_PAD.cooldownS);
      this.launch(id, p, BOUNCE_PAD.launchSpeed, { by: item.ownerId, kind: 'trap' });
    }
  }

  // ---------------------------------------------------------------- test helpers

  /** Dev/test only: moves a player instantly. */
  debugTeleport(id: string, x: number, y: number, z: number): void {
    const p = this.state.players.get(id);
    if (p) this.teleport(p, x, y, z);
  }

  /** Dev/test only: ends spawn protection now. */
  debugUnprotect(id: string): void {
    const life = this.life.get(id);
    if (life) life.protectedUntil = 0;
  }
}
