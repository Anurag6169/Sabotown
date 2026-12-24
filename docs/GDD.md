# Sabotown — Game Design Document

**Version:** 0.22 · **Updated:** 2026-12-24 · [Features](#feature-index) · [Decisions](#decisions) · [Change log](#change-log) · [Architecture](ARCHITECTURE.md)

## Summary
A browser 3D party shooter for 2–4 friends. Every round each player grabs an item from a crate, places it in the arena, then everyone fights in the arena they just booby-trapped. Traps stay for the whole match, so the arena gets more ridiculous every round. First to 15 points wins; most points come from kills, and the best ones come from your own trap.

| | |
|---|---|
| Genre and camera | Arena party shooter; third-person over-the-shoulder in fights, free overhead camera while placing [ASSUMPTION] |
| Audience | Friend groups goofing around on Discord; casual, not competitive |
| Platforms and input | Desktop browser (Chrome, Edge, Firefox), mouse and keyboard |
| Session | Match of ~10–15 min (≤12 rounds of ~90 s) |
| Engine | React Three Fiber + drei, Rapier physics (shared movement step on server and client), Colyseus 0.18 server (authoritative), Vite + TypeScript monorepo |
| Scope | Friends prototype, no deadline; MVP = 2–4 players, 1 arena, 1 weapon, 5 traps |
| References | Ultimate Chicken Horse (everyone places one item per round, points race); slapstick ragdoll party games (deaths are the comedy) |

## Pillars
1. **Everyone builds the problem.** The only hazards are the ones players placed; the base arena is plain. Rules out pre-made level hazards and random events.
2. **Chaos over fairness.** Traps hurt everyone, including their owner, and knockback is huge. Rules out ranked play and tight competitive balance.
3. **Short rounds, fast comebacks.** Fights last ≤60 s and death costs 3 s. Rules out loadouts, long menus and elimination waits.
4. **Readable mess.** With 30+ items placed, every trap is still recognisable at a glance by shape and danger colour. Rules out realistic art and dark lighting.

## Core loop
```
pick an item → place it → fight through everyone's traps → score → arena is nastier → next round
```
- **Seconds:** sprint, slide and wall-run ([movement](features/movement/design.md)); shoot, dodge, get launched ([combat](features/combat/design.md)); trigger and avoid [traps](features/traps/design.md).
- **Minutes:** one round = pick → place → fight → score ([round flow](features/round-flow/design.md)).
- **Session:** first to 15 points; the arena layout is the match's story.

## Feature index

| Feature | Status | Scope | Summary | Docs |
|---|---|---|---|---|
| Round flow | in progress | MVP | Pick 10 s → place 20 s → fight 60 s → score 5 s; first to 15 points | [design](features/round-flow/design.md) |
| Traps | in progress | MVP | 5 hazards + 2 utilities, grid placement, persist all match, hurt everyone | [design](features/traps/design.md) |
| Combat | in progress | MVP | 100 HP, one hitscan blaster, big knockback, 3 s respawn | [design](features/combat/design.md) |
| Movement | in progress | MVP | Titanfall-style: auto-sprint, slide, slide-hop, double jump, wall-run, wall-jump, mantle | [design](features/movement/design.md) |
| Arena | idea | MVP | One ~40 × 40 m plain arena with 4 spawn zones, low cover, 4 m wall-run walls, two towers and a fall-off edge | — |
| Lobby | in progress | MVP | Create a room, share a 4-letter code, friends join, host starts | [design](features/lobby/design.md) |
| Practice bots | in progress | MVP | Single-player practice: you against 1–3 server-played bots at Easy, Normal or Hard, in a full match | [design](features/bots/design.md) |
| Netcode | in progress | MVP | Server runs everything incl. movement; clients send inputs, predict their own moves, draw others 80 ms back | [design](features/netcode/design.md) |
| HUD | idea | MVP | Health, ammo, phase timer, scoreboard, kill feed | — |
| Audio | idea | MVP | Silly SFX for shots, hits, explosions and deaths | — |
| Ragdolls | idea | later | Physics ragdoll on death | — |
| Characters | in progress | MVP | 18 silly toybox characters (12 animals) with a wardrobe of hats, face pieces and outfits, picked in the lobby; looks only, same hitbox | [design](features/characters/design.md) |
| Wacky weapons | in progress | MVP | Loadout of silly guns: Blaster, the Clucker (chicken gun lobbing eggs) and the Zap-O-Matic (ray gun with a clinging beam) for everyone, plus a signature weapon for eight characters (lollipop, bajra, thrown sword, snot, ears, syringes, selfie flash, cigarette) | [design](features/weapons/design.md) |
| Art direction | in progress | MVP | Painterly open-air look: soft shading, big sky, warm sun, blue haze, wind-swept grass, cliffs and hills beyond the arena | [design](features/art/design.md) |
| Game modes | idea | later | More modes beyond arena brawl | — |
| More content | idea | later | More arenas, weapons and traps | — |

## Milestones
1. **M1, single-player greybox (done):** round flow, combat, landmine + spinning blade + bounce pad, against 3 dummy targets that wander · done when: a 5-round match runs with traps persisting between rounds and the scoreboard matching every kill.
2. **M2, multiplayer:** lobby, netcode · done when: 4 browser clients finish a match together with the server deciding every hit.
3. **M3, MVP content:** all traps, arena, HUD, audio · done when: friends play a full match without help.

## Decisions

| ID | Date | Decision | Alternatives considered | Why | Affects |
|---|---|---|---|---|---|
| D-001 | 2026-12-17 | Arena brawl: everyone fights in the shared trap arena | race to a goal with guns (closer to UCH) | user's choice; shooting is the core verb, no goal to design around | [round flow](features/round-flow/design.md) |
| D-002 | 2026-12-17 | React Three Fiber + Rapier + Colyseus | Babylon.js; plain three.js; PlayroomKit (host-run) | user wants three.js and to learn; server-side hit checks won't be outgrown | all |
| D-003 | 2026-12-17 | Build the loop single-player (M1) before any netcode | multiplayer from day one | if the loop isn't fun alone, networking won't fix it, and reworking is cheaper | milestones |
| D-004 | 2026-12-17 | Traps detect hits with plain geometry on capsule positions (`shared/src/trapLogic.ts`), not Rapier sensors | Rapier sensor colliders with intersection events | Rapier doesn't report kinematic-vs-fixed sensor contacts by default; pure functions are unit-testable and can run on the server in M2 | [traps](features/traps/implementation.md) |
| D-005 | 2026-12-17 | In M1, three dummies stand in for friends: they pick, place and score like players but only wander in fights (superseded by D-007) | player-only rounds; bots that shoot | the crate, first-come picks, trap-kill scoring and the scoreboard need other owners to mean anything | [round flow](features/round-flow/implementation.md) |
| D-006 | 2026-12-17 | The server moves every player (Rapier on the server); clients predict their own movement and reconcile, using Colyseus 0.18's input queue, `Predict` reconciler and rewind | clients move themselves and report positions; server moves only on suspicion | user's choice; knockback and traps are the game, so the server must own positions; Colyseus 0.18 ships prediction and rewind | [netcode](features/netcode/design.md) |
| D-007 | 2026-12-17 | Online rooms are humans only; the M1 dummies are removed (practice rooms excepted by D-016) | keep dummies to fill empty slots | user's choice; 2 players are enough to test, and bots would need their own AI work | [lobby](features/lobby/design.md) |
| D-008 | 2026-12-17 | Movement is one shared step on `rapier3d-compat` 0.21 that moves a single "mover" capsule per call; players don't collide with each other | a full shared Rapier world with every player body; player-player blocking | each player's step is then a pure function of (state, input), which replay needs; walking through friends costs little in a chaos game | [netcode](features/netcode/implementation.md) |
| D-009 | 2026-12-17 | Titanfall 2-style movement (slides, wall-runs, double jump) with gravity 20, in the shared server-authoritative step | keep walk-and-jump; client-side movement for responsiveness | user's request; movement skill makes fights fun before new weapons; keeping it in the shared step keeps prediction and server authority (D-006) | [movement](features/movement/design.md) |
| D-010 | 2026-12-17 | Art style "toybox": characters and hats built from primitives in code, saturated flat colours, one player-colour piece each | Kenney/Quaternius model packs; custom Blender models | no asset pipeline needed yet, every look is easy to tweak, and it stays original; can be swapped for models once the user picks a style | [characters](features/characters/design.md) |
| D-011 | 2026-12-17 | Cel-shaded graphics: one three-band toon gradient on every surface plus dark pixel-width ink outlines (drei `Outlines`); keeps D-010's primitive characters | smooth toybox plastic; post-process edge-detect outlines | user's choice; per-mesh outlines need no post-processing pass and stay crisp at any distance | [characters](features/characters/design.md) |
| D-012 | 2026-12-17 | Players choose a gun loadout (lobby, between rounds, or while dead) | placeable gun pedestals; guns as crate picks instead of a trap; random gun each spawn | user's choice | [weapons](features/weapons/design.md) |
| D-013 | 2026-12-17 | Projectiles are simulated on the server and announced by launch and impact messages; clients fly their own copy with the shared step | sync every projectile in the room state | eggs fly a predictable arc, so two messages per egg replace 30 patches a second; same step on both sides keeps the drawn egg on the server's path | [weapons](features/weapons/implementation.md) |
| D-014 | 2026-12-17 | (Shading superseded by D-017.) Painterly open-air look (the feel of Breath of the Wild, all content original) replaces D-011's hard cel shading: soft toon gradient plus rim light, no ink outlines, gradient sky, blue distance haze, instanced wind grass, landscape beyond the arena, bloom and warm grade on High | keep cel shading; realistic PBR | user's choice; soft light and haze make the arena feel like a place, and danger colours still pop against greens and stone | [art](features/art/design.md), [characters](features/characters/design.md) |
| D-015 | 2026-12-18 | Eight characters get a signature weapon that only they can use; choosing the character equips it, and the shared guns stay open to all | anyone can pick any weapon; signatures replace the shared guns | user listed each weapon with its character ("related to the characters"); exclusivity makes the character choice matter | [weapons](features/weapons/design.md) |
| D-016 | 2026-12-24 | A single-player practice mode with bots played by the server, in a private room of their own; friends' rooms stay humans only | bots filling empty slots in friends' rooms; client-side bots in an offline match | user's request; server bots reuse every rule, hit check and trap unchanged, and a separate room keeps friends' matches human | [bots](features/bots/design.md) |
| D-017 | 2026-12-24 | One art style, cel shading with bits of realism, replaces D-014's soft painterly shading; reworked step by step, starting with the shared shader (two flat sun tones, banded cast shadows, crisp rim, optional gloss), then ink outlines on characters, held weapons and traps only (inverted hull), then materials (gloss with a mirrored horizon on metal, brush variation on flat colour), then nature (leafy canopies, patchy hills, faceted boulders, glossy lake), then sky and atmosphere (cel clouds, cirrus, sun-warmed and valley haze), then effects (cel fire and smoke that break up, star muzzle flashes), then one final colour grade (warm lights, cool lifted shadows) shared by both qualities; Low keeps the palette but drops the per-pixel extras | keep the painterly soft ramp; full PBR realism | user's choice ("zelda-esque cell shading with bits of realism"); one shared shader moves every surface at once; all content stays original | [art](features/art/design.md) |

## Open questions
- **Assumptions to confirm:** third-person fight camera; overhead placing camera; traps hurt their owner; every number marked `[ASSUMPTION]` in the feature notes.
- **Risks:**
  - *Is fighting in a full arena fun, or just random?* Find out in M1 with 5+ rounds of traps.
  - *Arena clutter* by round 10 (40 items). Watch frame rate and readability in M1; the bomb and item cap are the levers.
  - *Netcode for hitscan* on a home-region server. Test at 150 ms simulated lag in M2 (not done yet).
  - *Bundle size:* Rapier 0.21's compat build inlines its WASM; the client bundle is 5.9 MB (2.1 MB gzipped).

## Change log
**0.22 (2026-12-24):** [characters](features/characters/design.md) and [weapons](features/weapons/design.md): natural movement animation (speed-matched gait, legs that turn to strafe, lean and bank on springs, takeoff stretch, fall-scaled landings, double-jump kick, a proper slide with dust), throws that follow through with a swoosh, and two-handed gun reloads.
**0.21 (2026-12-24):** [art direction](features/art/design.md) step 7, the last: one colour grade, warm highlights, cool lifted shadows, a soft S-curve and richer colour, the same on High and Low (D-017 updated).
**0.20 (2026-12-24):** [art direction](features/art/design.md) step 6: cel effects, a landmine fireball, smoke that breaks up, star muzzle flashes, shard bursts; Low graphics drops the costly extras so software rendering stays quick (D-017 updated).
**0.19 (2026-12-24):** [art direction](features/art/design.md) step 5: sky and atmosphere, cel-shaded clouds with silver linings, painted cirrus, haze that warms toward the sun, mist in the valleys (D-017 updated).
**0.18 (2026-12-24):** [art direction](features/art/design.md) step 4: nature, leafy cel canopies that sway, lush and dry hill patches, faceted boulders, a glossy lake (D-017 updated).
**0.17 (2026-12-24):** [art direction](features/art/design.md) step 3: materials, gloss and a mirrored horizon on metal and plastic, brush variation on untextured surfaces (D-017 updated).
**0.16 (2026-12-24):** [art direction](features/art/design.md) step 2: ink outlines on characters, held weapons and traps (D-017 updated).
**0.15 (2026-12-24):** [art direction](features/art/design.md): cel shading with bits of realism (step 1, the shared shader and light balance); D-017 logged.
**0.14 (2026-12-24):** [practice bots](features/bots/design.md): single-player practice against 1–3 bots with three difficulty levels; D-016 logged.
**0.13 (2026-12-24):** [wacky weapons](features/weapons/design.md): right-mouse scope with a throw arc, camera kick, per-weapon hold, fire and reload animations; [characters](features/characters/design.md): all 18 rebuilt as detailed sculpted figures, wardrobe redone.
**0.12 (2026-12-18):** [wacky weapons](features/weapons/design.md): signature weapons for Dumpling, Pidge, Purrcival, Noodle, Mitts, Dr. Coo, Hoss and Stripes, with pellets and screen effects; D-015 logged.
**0.11 (2026-12-18):** [characters](features/characters/design.md): seven more (Pidge, Dr. Coo, Hoss, Gerald, Purrcival, Lumpy, Stripes); Meowl gets a true cat's face.
**0.10 (2026-12-18):** [characters](features/characters/design.md): five animal characters (Pugsy, Noodle, Mitts, Dumpling, Meowl), face and outfit slots, more hats, fur shading and more detail on every character.
**0.9 (2026-12-17):** [wacky weapons](features/weapons/design.md): the Zap-O-Matic ray gun, a held beam that clings to players near the crosshair.
**0.8 (2026-12-17):** [art direction](features/art/design.md) in progress: painterly open-air look replaces cel shading (D-014).
**0.7 (2026-12-17):** [wacky weapons](features/weapons/design.md) in progress: loadouts and the Clucker chicken gun; D-012, D-013 logged.
**0.6 (2026-12-17):** cel-shaded graphics chosen by the user (D-011): toon shading and ink outlines on everything.
**0.5 (2026-12-17):** [movement](features/movement/design.md) and [characters](features/characters/design.md) in progress; wall-run walls and towers added to the arena; bounce pad and mine lift raised for gravity 20; weapons and game modes listed as ideas; D-009, D-010 logged.
**0.1 (2026-12-17):** first draft; round flow, traps and combat designed.
**0.4 (2026-12-17):** M2 multiplayer in progress: [lobby](features/lobby/design.md) and [netcode](features/netcode/design.md) built on Colyseus 0.18; rules moved to the server; D-006, D-007, D-008 logged.
**0.3 (2026-12-17):** [round flow](features/round-flow/implementation.md) and the first three [traps](features/traps/implementation.md) in progress; D-004, D-005 logged.
**0.2 (2026-12-17):** starter monorepo; [combat](features/combat/implementation.md) in progress; [architecture](ARCHITECTURE.md) added.
