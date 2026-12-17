import * as THREE from 'three';
import { ARENA_SIZE, SPAWN_POINTS } from '@sabotown/shared';
import { isHighQuality } from '../../systems/graphics';
import { GROUND } from '../palette';
import { css, eachPixel, fbm, hex, makeCanvas, mix, rng, scale, tileNoise, toTexture, type RGB } from './paint';

// Painted arena textures (docs/features/art/design.md, "Painted materials"): soft brushy colour,
// never photo detail. Each is painted once on first use and cached for the app's lifetime (the
// arena never unmounts for long, so they are not disposed).
//
// World scale (UVs in arena/geometry.ts assume these):
// - grass: the whole 40 x 40 m plateau top, not repeated
// - soil:  8 m wide x SOIL_DEPTH tall, repeats sideways
// - stone: 4 x 4 m, repeats sideways; the top rows are the mossy cap
// - rock:  3 x 3 m, repeats both ways
// - wood:  an atlas of a square crate panel, a 2:1 panel and a plain beam strip

/** How deep the visible plateau slab goes below the walkable top (m). Visual only. */
export const SOIL_DEPTH = 3;
export const SOIL_TILE = 8;
export const STONE_TILE = 4;
export const ROCK_TILE = 3;

const hi = () => isHighQuality();
const cache = new Map<string, THREE.Texture>();
function cached(key: string, make: () => THREE.Texture): THREE.Texture {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
}

const smooth = THREE.MathUtils.smoothstep;

// ---------------------------------------------------------------------------------------------
// Grass ground

/** Worn dirt trails across the plateau, as world (x, z) control points. */
const TRAILS: [number, number][][] = [
  [[-15, -15], [-12, -7], [-6, -5], [-1, -1], [3, 3], [9, 3], [12, 9], [15, 15]],
  [[15, -15], [10, -11], [7, -5], [2, -4], [-3, 3], [-9, 5], [-11, 11], [-15, 15]],
];

function catmull(p: [number, number][], steps: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)]!;
    const p1 = p[i]!;
    const p2 = p[i + 1]!;
    const p3 = p[Math.min(p.length - 1, i + 2)]!;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(p[p.length - 1]!);
  return out;
}

/** Short grass-blade strokes in a handful of tones (batched per tone: few canvas calls). */
function grassStrokes(ctx: CanvasRenderingContext2D, size: number, count: number, tones: RGB[], rand: () => number) {
  const len = size / 240;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1, size / 900);
  for (let t = 0; t < tones.length; t++) {
    ctx.strokeStyle = css(tones[t]!, 0.32);
    ctx.beginPath();
    for (let i = 0; i < count / tones.length; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const a = -Math.PI / 2 + (rand() - 0.5) * 1.6;
      const l = len * (0.5 + rand());
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
    ctx.stroke();
  }
}

export function grassTexture(): THREE.Texture {
  return cached('grass', () => {
    const size = hi() ? 2048 : 1024;
    const rand = rng(1234);
    const ground = hex(GROUND);
    const dark = hex('#4c7a2a');
    const light = hex('#8fb44d');
    const dry = hex('#a9b057');

    // 1. Soft mottled base, painted small then scaled up (smooth, low-frequency patches).
    const n = 384;
    const [base, bctx] = makeCanvas(n, n);
    eachPixel(bctx, n, n, (u, v, d, i) => {
      const big = fbm(u, v, 5, 5, 4, 11);
      const patch = fbm(u, v, 3, 3, 3, 23);
      const fine = tileNoise(u, v, 40, 40, 31);
      let c = big < 0.5 ? mix(dark, ground, smooth(big, 0.3, 0.5)) : mix(ground, light, smooth(big, 0.5, 0.72));
      c = mix(c, dry, smooth(patch, 0.58, 0.75) * 0.55);
      c = scale(c, 0.95 + fine * 0.1);
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = 255;
    });
    const [canvas, ctx] = makeCanvas(size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(base, 0, 0, size, size);

    // 2. Brushy blade strokes, a little lighter and darker than the base.
    const tones = [scale(dark, 0.9), dark, scale(ground, 0.92), ground, scale(light, 1.05), light, dry, hex('#b9cf6a')];
    grassStrokes(ctx, size, (size * size) / 110, tones, rand);

    // 3. Worn dirt trails and bare patches at the spawns, stamped as soft blobs.
    const toPx = (w: number) => ((w + ARENA_SIZE / 2) / ARENA_SIZE) * size;
    const mPx = size / ARENA_SIZE;
    const dirt = hex('#9b8253');
    const dirtDark = hex('#7d6642');
    const stamp = (wx: number, wz: number, r: number, alpha: number, col: RGB) => {
      const x = toPx(wx);
      const y = toPx(wz);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * mPx);
      g.addColorStop(0, css(col, alpha));
      g.addColorStop(0.55, css(col, alpha * 0.75));
      g.addColorStop(1, css(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * mPx, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const trail of TRAILS) {
      const pts = catmull(trail, 24);
      for (let i = 0; i < pts.length; i++) {
        const [x, z] = pts[i]!;
        const wobble = tileNoise(i / pts.length, 0.5, 9, 1, 77);
        stamp(x + (rand() - 0.5) * 0.4, z + (rand() - 0.5) * 0.4, 0.4 + wobble * 0.55, 0.17, rand() < 0.5 ? dirt : dirtDark);
      }
    }
    for (const s of SPAWN_POINTS) {
      for (let k = 0; k < 10; k++) {
        const a = rand() * Math.PI * 2;
        const r = rand() * 1.6;
        stamp(s[0] + Math.cos(a) * r, s[2] + Math.sin(a) * r, 0.9 + rand() * 0.9, 0.16, dirt);
      }
    }
    // A few lone bare patches.
    for (let k = 0; k < 14; k++) {
      stamp((rand() - 0.5) * 34, (rand() - 0.5) * 34, 0.4 + rand() * 0.7, 0.18, rand() < 0.5 ? dirt : dirtDark);
    }

    // 4. Grass creeping back over the dirt edges, then tiny pebbles and flowers.
    grassStrokes(ctx, size, (size * size) / 500, tones, rand);
    const dot = (col: string, count: number, r: number) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const x = rand() * size;
        const y = rand() * size;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r * (0.6 + rand() * 0.6), 0, Math.PI * 2);
      }
      ctx.fill();
    };
    const px = size / 1024;
    dot('rgba(245,242,225,0.7)', 110, 1.4 * px);
    dot('rgba(255,214,90,0.75)', 140, 1.4 * px);
    dot('rgba(200,170,230,0.6)', 60, 1.3 * px);
    dot('rgba(150,140,115,0.45)', 250, 1.1 * px);

    // 5. Darker trodden rim right at the drop, so the edge reads.
    const rim = 0.5 * mPx;
    const edge = css(hex('#4a5a2a'), 0.35);
    const clear = css(hex('#4a5a2a'), 0);
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
      [0, 0, rim, 0, 0, 0, rim, size],
      [size, 0, size - rim, 0, size - rim, 0, rim, size],
      [0, 0, 0, rim, 0, 0, size, rim],
      [0, size, 0, size - rim, 0, size - rim, size, rim],
    ] as const) {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, edge);
      g.addColorStop(1, clear);
      ctx.fillStyle = g;
      ctx.fillRect(rx, ry, rw, rh);
    }

    return toTexture(canvas, false);
  });
}

// ---------------------------------------------------------------------------------------------
// Soil: the plateau slab's sides (grass lip, earth, then rock)

export function soilTexture(): THREE.Texture {
  return cached('soil', () => {
    const w = hi() ? 512 : 256;
    const h = Math.round((w * SOIL_DEPTH) / SOIL_TILE);
    const [canvas, ctx] = makeCanvas(w, h);
    const grass = hex('#5d8a32');
    const grassDark = hex('#3f6a26');
    const earth = hex('#6e5236');
    const earthDark = hex('#54402b');
    const rockA = hex('#8e8572');
    const rockB = hex('#746b5b');
    eachPixel(ctx, w, h, (u, v, d, i) => {
      // v: 0 at the top edge (y = 0), 1 at the bottom of the slab.
      const lip = 0.07 + 0.05 * tileNoise(u, 0, 24, 1, 5) + 0.03 * tileNoise(u, 0, 90, 1, 6);
      const soilEnd = 0.32 + 0.08 * tileNoise(u, 0, 10, 1, 7);
      const n = fbm(u, v, 8, 3, 3, 9);
      let c: RGB;
      if (v < lip) c = mix(grass, grassDark, v / lip);
      else if (v < soilEnd) c = mix(earth, earthDark, n);
      else {
        const strata = 0.5 + 0.5 * Math.sin((v * 9 + n * 1.5) * Math.PI * 2);
        c = mix(rockA, rockB, strata * 0.6 + n * 0.4);
        c = mix(c, earthDark, 0.5 * (1 - smooth(v, soilEnd, soilEnd + 0.08)));
      }
      c = scale(c, (0.88 + 0.2 * tileNoise(u, v, 60, 20, 13)) * (1 - 0.25 * smooth(v, 0.6, 1)));
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = 255;
    });
    return toTexture(canvas, true);
  });
}

// ---------------------------------------------------------------------------------------------
// Stone: weathered, mossy ruin blocks for the 4 m wall-run walls

export function stoneTexture(): THREE.Texture {
  return cached('stone', () => {
    const s = hi() ? 1024 : 512;
    const [canvas, ctx] = makeCanvas(s, s);
    const rand = rng(4242);
    const mortar = hex('#857d6e');
    const stone = hex('#bdb3a0');
    ctx.fillStyle = css(mortar);
    ctx.fillRect(0, 0, s, s);

    // Courses of big hand-cut blocks, 45-70 cm tall, 70-160 cm long, staggered, tiling sideways.
    const heights: number[] = [];
    let sumH = 0;
    while (sumH < STONE_TILE - 0.3) {
      const hm = 0.45 + rand() * 0.25;
      heights.push(hm);
      sumH += hm;
    }
    const gap = s * 0.005;
    const mPx = s / STONE_TILE;
    let y = 0;
    for (const hm of heights) {
      const rowH = (hm * STONE_TILE * mPx) / sumH;
      const widths: number[] = [];
      let total = 0;
      while (total < STONE_TILE - 0.7) {
        const wdt = 0.7 + rand() * 0.9;
        widths.push(wdt);
        total += wdt;
      }
      const k = STONE_TILE / total;
      let x = rand() * s;
      for (const wm of widths) {
        const wpx = wm * k * mPx;
        const tone = 0.88 + rand() * 0.18;
        const warm = (rand() - 0.3) * 16;
        const col: RGB = [stone[0] * tone + warm, stone[1] * tone + warm * 0.5, stone[2] * tone - warm * 0.3];
        const y0 = y + gap;
        const hpx = rowH - gap * 2;
        const j = () => (rand() - 0.5) * gap * 3;
        const corners = [j(), j(), j(), j(), j(), j(), j(), j()];
        for (const off of [-s, 0, s]) {
          const x0 = x + off + gap;
          const bw = wpx - gap * 2;
          if (x0 > s || x0 + bw < 0) continue;
          const g = ctx.createLinearGradient(0, y0, 0, y0 + hpx);
          g.addColorStop(0, css(scale(col, 1.08)));
          g.addColorStop(0.2, css(col));
          g.addColorStop(0.85, css(col));
          g.addColorStop(1, css(scale(col, 0.86)));
          ctx.fillStyle = g;
          // Slightly irregular, worn outline.
          const c = gap * 2.5;
          ctx.beginPath();
          ctx.moveTo(x0 + c + corners[0]!, y0 + corners[1]!);
          ctx.lineTo(x0 + bw - c + corners[2]!, y0 + corners[3]!);
          ctx.quadraticCurveTo(x0 + bw, y0, x0 + bw + corners[4]!, y0 + c);
          ctx.lineTo(x0 + bw + corners[5]!, y0 + hpx - c);
          ctx.quadraticCurveTo(x0 + bw, y0 + hpx, x0 + bw - c, y0 + hpx + corners[6]!);
          ctx.lineTo(x0 + c, y0 + hpx + corners[7]!);
          ctx.quadraticCurveTo(x0, y0 + hpx, x0 + corners[0]!, y0 + hpx - c);
          ctx.lineTo(x0 + corners[2]!, y0 + c);
          ctx.quadraticCurveTo(x0, y0, x0 + c + corners[0]!, y0 + corners[1]!);
          ctx.fill();
        }
        x += wpx;
      }
      y += rowH;
    }

    // A few jagged cracks.
    ctx.strokeStyle = css(scale(mortar, 0.8), 0.6);
    ctx.lineWidth = Math.max(1, s / 600);
    for (let c = 0; c < 9; c++) {
      let cx = rand() * s;
      let cy = rand() * s;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let k = 0; k < 6; k++) {
        cx += (rand() - 0.5) * s * 0.04;
        cy += rand() * s * 0.03;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Weathering, rain streaks, moss cap with drips, moss in patches, damp base.
    const moss = hex('#6d8f37');
    const mossLight = hex('#93b04c');
    const damp = hex('#5f6a4a');
    eachPixel(ctx, s, s, (u, v, d, i) => {
      // v: 0 at the top of the wall, 1 at the ground.
      let c: RGB = [d[i]!, d[i + 1]!, d[i + 2]!];
      const brush = fbm(u, v, 6, 6, 4, 101);
      c = scale(c, 0.88 + brush * 0.22);
      const streak = tileNoise(u, v, 70, 3, 55);
      c = scale(c, 1 - 0.14 * smooth(streak, 0.55, 0.85) * (1 - v * 0.6));
      const drip = 0.12 + 0.1 * fbm(u, 0, 9, 1, 3, 71) + 0.12 * smooth(tileNoise(u, 0, 60, 1, 73), 0.6, 1);
      const cap = 1 - smooth(v, drip * 0.55, drip);
      const patch = smooth(fbm(u, v, 7, 7, 3, 81), 0.62, 0.78) * 0.8;
      const m = Math.max(cap, patch);
      if (m > 0) c = mix(c, mix(moss, mossLight, tileNoise(u, v, 50, 50, 91)), m * 0.92);
      c = mix(c, damp, smooth(v, 0.8, 1) * 0.45);
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
    });
    return toTexture(canvas, true);
  });
}

// ---------------------------------------------------------------------------------------------
// Rock: sun-bleached sandy stone for the towers (layered, with faceted chunks)

export function rockTexture(): THREE.Texture {
  return cached('rock', () => {
    const s = hi() ? 512 : 256;
    const [canvas, ctx] = makeCanvas(s, s);
    const bleached = hex('#e2d4b2');
    const sand = hex('#cbb387');
    const shade = hex('#a48c66');
    const crack = hex('#9a8463');
    // Tileable Voronoi chunks, wider than tall (layered rock).
    const gx = 4;
    const gy = 7;
    const rand = rng(777);
    const pts: [number, number, number][] = [];
    for (let j = 0; j < gy; j++) for (let k = 0; k < gx; k++) pts.push([(k + 0.15 + rand() * 0.7) / gx, (j + 0.15 + rand() * 0.7) / gy, rand()]);
    eachPixel(ctx, s, s, (u, v, d, i) => {
      const warpU = u + (fbm(u, v, 4, 4, 3, 5) - 0.5) * 0.08;
      const warpV = v + (fbm(u, v, 4, 4, 3, 6) - 0.5) * 0.05;
      const cx = Math.floor(warpU * gx);
      const cy = Math.floor(warpV * gy);
      let f1 = 9;
      let f2 = 9;
      let id = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ix = cx + dx;
          const iy = cy + dy;
          const p = pts[(((iy % gy) + gy) % gy) * gx + (((ix % gx) + gx) % gx)]!;
          const px = p[0] + Math.floor(ix / gx);
          const py = p[1] + Math.floor(iy / gy);
          const ddx = (warpU - px) * gx;
          const ddy = (warpV - py) * gy * 0.6;
          const dist = Math.sqrt(ddx * ddx + ddy * ddy);
          if (dist < f1) {
            f2 = f1;
            f1 = dist;
            id = p[2];
          } else if (dist < f2) f2 = dist;
        }
      }
      const strata = 0.5 + 0.5 * Math.sin((warpV * 11 + fbm(u, v, 3, 3, 2, 9) * 2) * Math.PI * 2);
      let c = mix(sand, bleached, id * 0.7 + strata * 0.3);
      c = mix(c, shade, smooth(fbm(u, v, 5, 5, 4, 12), 0.55, 0.8) * 0.5);
      // Each chunk lit a little from the top: lighter upper edge, darker lower side.
      c = scale(c, 0.9 + 0.12 * tileNoise(u, v, 40, 40, 14));
      const edge = f2 - f1;
      c = mix(c, crack, (1 - smooth(edge, 0.015, 0.07)) * 0.7);
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = 255;
    });
    const t = toTexture(canvas, true);
    t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

// ---------------------------------------------------------------------------------------------
// Wood: crate / barricade atlas

/** Atlas regions as [vMin, vMax] (texture v; v = 1 is the canvas top). */
export const WOOD_SQUARE: [number, number] = [0.5, 1];
export const WOOD_WIDE: [number, number] = [0.25, 0.5];
export const WOOD_BEAM: [number, number] = [0, 0.25];

export function woodTexture(): THREE.Texture {
  return cached('wood', () => {
    const w = hi() ? 512 : 256;
    const h = w * 2;
    const [canvas, ctx] = makeCanvas(w, h);
    const rand = rng(99);
    const plank = hex('#b9844b');
    const frame = hex('#7b522e');
    const gapCol = hex('#3f2a19');
    const u = w / 512; // pixel scale

    const panel = (y0: number, ph: number, planks: number) => {
      // Planks.
      const plH = ph / planks;
      for (let p = 0; p < planks; p++) {
        ctx.fillStyle = css(scale(plank, 0.86 + rand() * 0.22));
        ctx.fillRect(0, y0 + p * plH, w, plH);
        ctx.fillStyle = css(gapCol, 0.9);
        ctx.fillRect(0, y0 + p * plH, w, 3 * u);
      }
      // Diagonal brace.
      const b = 30 * u;
      const fw = 30 * u;
      ctx.save();
      ctx.beginPath();
      ctx.rect(fw, y0 + fw, w - fw * 2, ph - fw * 2);
      ctx.clip();
      ctx.translate(w / 2, y0 + ph / 2);
      ctx.rotate(-Math.atan2(ph - fw * 2, w - fw * 2));
      const len = Math.hypot(w, ph);
      ctx.fillStyle = css(gapCol, 0.55);
      ctx.fillRect(-len / 2, -b / 2 - 3 * u, len, b + 6 * u);
      ctx.fillStyle = css(scale(frame, 1.08));
      ctx.fillRect(-len / 2, -b / 2, len, b);
      ctx.restore();
      // Frame.
      ctx.fillStyle = css(frame);
      ctx.fillRect(0, y0, w, fw);
      ctx.fillRect(0, y0 + ph - fw, w, fw);
      ctx.fillRect(0, y0, fw, ph);
      ctx.fillRect(w - fw, y0, fw, ph);
      ctx.strokeStyle = css(gapCol, 0.85);
      ctx.lineWidth = 3 * u;
      ctx.strokeRect(fw, y0 + fw, w - fw * 2, ph - fw * 2);
      ctx.strokeRect(1.5 * u, y0 + 1.5 * u, w - 3 * u, ph - 3 * u);
      // Nails.
      ctx.fillStyle = css(hex('#3a3430'));
      for (const [nx, ny] of [
        [fw / 2, y0 + fw / 2],
        [w - fw / 2, y0 + fw / 2],
        [fw / 2, y0 + ph - fw / 2],
        [w - fw / 2, y0 + ph - fw / 2],
      ] as const) {
        ctx.beginPath();
        ctx.arc(nx, ny, 4 * u, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    panel(0, w, 8); // square, v 0.5..1
    panel(w, w / 2, 4); // 2:1, v 0.25..0.5
    // Beam strip, v 0..0.25: two long boards.
    for (let p = 0; p < 2; p++) {
      ctx.fillStyle = css(scale(frame, 0.95 + p * 0.1));
      ctx.fillRect(0, w * 1.5 + (p * w) / 4, w, w / 4);
      ctx.fillStyle = css(gapCol, 0.8);
      ctx.fillRect(0, w * 1.5 + (p * w) / 4, w, 3 * u);
    }

    // Grain and brushy variation over everything.
    eachPixel(ctx, w, h, (x, y, d, i) => {
      const grain = tileNoise(x, y, 3, 220, 61) * 0.6 + tileNoise(x, y, 9, 500, 62) * 0.4;
      const f = 0.86 + grain * 0.22 + (fbm(x, y, 4, 8, 2, 63) - 0.5) * 0.1;
      d[i] = d[i]! * f;
      d[i + 1] = d[i + 1]! * f;
      d[i + 2] = d[i + 2]! * f;
    });
    return toTexture(canvas, false);
  });
}

// ---------------------------------------------------------------------------------------------
// Spawn circle: a soft painted ring (white; the material tints it)

export function spawnRingTexture(): THREE.Texture {
  return cached('spawn', () => {
    const s = 256;
    const [canvas, ctx] = makeCanvas(s, s);
    eachPixel(ctx, s, s, (u, v, d, i) => {
      const dx = u * 2 - 1;
      const dy = v * 2 - 1;
      const r = Math.sqrt(dx * dx + dy * dy);
      const ang = Math.atan2(dy, dx) / (Math.PI * 2) + 0.5;
      const brush = 0.7 + 0.3 * tileNoise(ang, 0, 24, 1, 3);
      const ring = Math.exp(-(((r - 0.93) / 0.035) ** 2)) * brush;
      const inner = Math.exp(-(((r - 0.78) / 0.015) ** 2)) * 0.35 * (tileNoise(ang, 0, 40, 1, 4) > 0.45 ? 1 : 0.15);
      const fill = r < 0.93 ? 0.07 + 0.05 * smooth(r, 0.4, 0.93) : 0;
      const a = Math.min(1, ring + inner + fill) * (r < 1 ? 1 : 0);
      d[i] = 255;
      d[i + 1] = 255;
      d[i + 2] = 255;
      d[i + 3] = a * 255;
    });
    const t = toTexture(canvas, false);
    t.anisotropy = 4;
    return t;
  });
}
