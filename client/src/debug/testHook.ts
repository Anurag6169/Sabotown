import * as THREE from 'three';
import { EYE_HEIGHT, type ItemId } from '@sabotown/shared';
import { CAMERA_OFFSET } from '../config';
import { input } from '../systems/input';
import { net, send } from '../net/connection';
import { renderedPosition } from '../entities/player/Avatars';
import { isZapped } from '../systems/zap';
import { aimView } from '../systems/aim';
import { lastArc } from '../entities/AimArc';
import { previewPose } from '../ui/CharacterPreview';
import { useGame, type ConnStatus, type CrateSlot, type MatchPhase, type NetItem, type RosterEntry } from '../stores/game';

// Everything is drawn in one WebGL canvas, so tests read game state from here (playtest skill).
// The dev helpers ask the server to set up a situation (skip a timer, put a trap somewhere);
// the server accepts them only when it runs with SABOTOWN_DEV=1. Dev builds only.

const _seen = new THREE.Vector3();
const splatLog = { on: false, list: [] as { w: string; by: string; p: number[]; hit: string }[] };

/** Per-frame values written by systems. Mutated in place, never React state. */
export const debugView = {
  player: { x: 0, y: 0, z: 0, grounded: false },
  renderer: null as THREE.WebGLRenderer | null,
  camera: null as THREE.Camera | null,
  scene: null as THREE.Scene | null,
};

export interface SabotownTestState {
  ready: boolean;
  conn: ConnStatus;
  error: string | null;
  code: string;
  myId: string;
  hostId: string;
  phase: MatchPhase;
  round: number;
  secondsLeft: number;
  crate: CrateSlot[];
  items: NetItem[];
  roster: RosterEntry[];
  winner: string | null;
  practice: boolean;
  botLevel: string;
  /** The local player as drawn (predicted), plus HUD values. */
  player: {
    x: number;
    y: number;
    z: number;
    grounded: boolean;
    hp: number;
    alive: boolean;
    ammo: number;
    reloading: boolean;
    weapon: string;
    /** An egg struck the local player at least once (yolk on screen). */
    yolked: boolean;
  };
  /** Every player's latest server state. */
  players: {
    id: string;
    name: string;
    hp: number;
    alive: boolean;
    x: number;
    y: number;
    z: number;
    /** MoveMode: 0 ground, 1 air, 2 slide, 3 wall-run. */
    mode: number;
    character: string;
    hat: string;
    face: string;
    outfit: string;
    /** Where this page draws them right now (others are drawn a little in the past), or null. */
    seen: { x: number; y: number; z: number } | null;
    /** This page shows them being zapped by a ray gun (systems/zap.ts). */
    zapped: boolean;
  }[];
  feed: string[];
  drawCalls: number;
}

export interface SabotownTestHook {
  getState: () => SabotownTestState;
  /** Ends the current phase now, as if its timer ran out (server dev op). */
  skipPhase: () => void;
  /** Places an item through the normal placement rules (server dev op). */
  spawnItem: (itemId: ItemId, ownerId: string, x: number, z: number) => void;
  /** Moves the local player's capsule centre to (x, y, z) (server dev op). */
  teleport: (x: number, y: number, z: number) => void;
  /** Ends everyone's spawn protection (server dev op). */
  unprotect: () => void;
  /** Turns the local player's camera so the crosshair points at a world point. */
  aimAt: (x: number, y: number, z: number) => void;
  /** Page coordinates (CSS px) of a world point, for driving the mouse in tests. */
  worldToScreen: (x: number, y: number, z: number) => { x: number; y: number } | null;
  /** Holds the lobby's character preview still at an angle (radians, 0 = facing the camera); null rocks it again. */
  previewAngle: (radians: number | null) => void;
  /** What the lobby preview's character is made of: meshes (each one a draw call) and triangles. */
  previewStats: () => { meshes: number; triangles: number } | null;
  /** Holds (true) or lets go of (false) the right mouse button: scope in, as in a fight with the mouse locked. */
  aim: (on: boolean) => void;
  /** The scope now: whether aiming, the eased blend, the camera's FOV, mouse look scale, and the throw arc's predicted end. */
  aimInfo: () => {
    aiming: boolean;
    blend: number;
    fov: number;
    lookScale: number;
    arc: { x: number; y: number; z: number; nx: number; ny: number; nz: number; struck: boolean; playerId: string | null; time: number; points: number } | null;
  };
  /** Like aimAt, for the camera as it is now (scoped in or not). */
  aimAtScoped: (x: number, y: number, z: number) => void;
  /** Projectile impacts the server reported since the first call (recording starts then). */
  splats: () => { w: string; by: string; p: number[]; hit: string }[];
}

declare global {
  interface Window {
    __sabotown?: SabotownTestHook;
  }
}

export function installTestHook(): void {
  if (!import.meta.env.DEV) return;
  (window as unknown as { __sabotownView: typeof debugView }).__sabotownView = debugView;
  window.__sabotown = {
    getState: () => {
      const g = useGame.getState();
      const players: SabotownTestState['players'] = [];
      for (const [id, p] of net.players) players.push({
          id,
          name: p.name,
          hp: p.hp,
          alive: p.alive,
          x: p.x,
          y: p.y,
          z: p.z,
          mode: p.mode,
          character: p.character,
          hat: p.hat,
          face: p.face,
          outfit: p.outfit,
          seen: renderedPosition(id, _seen) && { x: _seen.x, y: _seen.y, z: _seen.z },
          zapped: isZapped(id),
        });
      return {
        ready: g.ready,
        conn: g.conn,
        error: g.error,
        code: g.code,
        myId: g.myId,
        hostId: g.hostId,
        phase: g.phase,
        round: g.round,
        secondsLeft: g.secondsLeft,
        crate: g.crate,
        items: g.items,
        roster: g.roster,
        winner: g.winner,
        practice: g.practice,
        botLevel: g.botLevel,
        player: {
          ...debugView.player,
          hp: g.hp,
          alive: g.alive,
          ammo: g.ammo,
          reloading: g.reloading,
          weapon: g.weapon,
          yolked: g.yolkedAt > 0,
        },
        players,
        feed: g.feed.map((f) => f.text),
        drawCalls: debugView.renderer?.info.render.calls ?? 0,
      };
    },
    skipPhase: () => send('dev', { op: 'skip' }),
    spawnItem: (itemId, ownerId, x, z) => send('dev', { op: 'spawnItem', itemId, ownerId, x, z }),
    teleport: (x, y, z) => send('dev', { op: 'teleport', x, y, z }),
    unprotect: () => send('dev', { op: 'unprotect' }),
    aimAt: (x, y, z) => {
      // The camera sits behind the shoulder and moves with the aim, so converge in a few passes.
      const q = new THREE.Quaternion();
      const e = new THREE.Euler(0, 0, 0, 'YXZ');
      const cam = new THREE.Vector3();
      const p = debugView.player;
      for (let i = 0; i < 8; i++) {
        q.setFromEuler(e.set(input.pitch, input.yaw, 0));
        cam.set(CAMERA_OFFSET[0], CAMERA_OFFSET[1], CAMERA_OFFSET[2]).applyQuaternion(q);
        cam.add(new THREE.Vector3(p.x, p.y + EYE_HEIGHT, p.z));
        const dx = x - cam.x;
        const dy = y - cam.y;
        const dz = z - cam.z;
        input.yaw = Math.atan2(-dx, -dz);
        input.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      }
    },
    previewAngle: (radians) => {
      previewPose.angle = radians;
    },
    previewStats: () => {
      const root = previewPose.root;
      if (!root) return null;
      let meshes = 0;
      let triangles = 0;
      root.traverseVisible((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        meshes++;
        const g = m.geometry;
        triangles += (g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3;
      });
      return { meshes, triangles: Math.round(triangles) };
    },
    aim: (on) => {
      input.aimHeld = on;
    },
    aimInfo: () => ({
      aiming: input.aiming,
      blend: aimView.blend,
      fov: aimView.fov,
      lookScale: input.lookScale,
      arc: lastArc.visible
        ? { x: lastArc.x, y: lastArc.y, z: lastArc.z, nx: lastArc.nx, ny: lastArc.ny, nz: lastArc.nz, struck: lastArc.struck, playerId: lastArc.playerId, time: lastArc.time, points: lastArc.count }
        : null,
    }),
    aimAtScoped: (x, y, z) => {
      const q = new THREE.Quaternion();
      const e = new THREE.Euler(0, 0, 0, 'YXZ');
      const cam = new THREE.Vector3();
      const p = debugView.player;
      const o = aimView.offset;
      for (let i = 0; i < 8; i++) {
        q.setFromEuler(e.set(input.pitch, input.yaw, 0));
        cam.set(o[0], o[1], o[2]).applyQuaternion(q);
        cam.add(new THREE.Vector3(p.x, p.y + EYE_HEIGHT, p.z));
        const dx = x - cam.x;
        const dy = y - cam.y;
        const dz = z - cam.z;
        input.yaw = Math.atan2(-dx, -dz);
        input.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      }
    },
    splats: () => {
      if (!splatLog.on && net.room) {
        splatLog.on = true;
        net.room.onMessage('splat', (m: { w: string; by: string; p: number[]; hit: string }) => {
          splatLog.list.push({ w: m.w, by: m.by, p: m.p, hit: m.hit });
        });
      }
      return splatLog.list;
    },
    worldToScreen: (x, y, z) => {
      const { camera, renderer } = debugView;
      if (!camera || !renderer) return null;
      const v = new THREE.Vector3(x, y, z).project(camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
    },
  };
}
