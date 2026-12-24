import * as THREE from 'three';
import { tagGloss } from '../../scene/toon';

// Painted surfaces for the toybox characters (models.tsx, gear.tsx): canvas textures drawn once
// and cached, used as <Toon map=…>. Lathe-style UVs: u around (0.5 = front), v up, so a canvas's
// top row is the top of the shape and its horizontal middle faces forward.
// Greyscale textures are multiplied by a colour (the player's colour for accent pieces).

type Draw = (g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number) => void;

const texs = new Map<string, THREE.CanvasTexture>();

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Seeded random numbers, so textures look the same every time. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A canvas texture drawn once per key. */
export function paint(key: string, w: number, h: number, draw: Draw, repeat = true): THREE.CanvasTexture {
  let t = texs.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h, rng(hash(key)));
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  tagGloss(key, t);
  texs.set(key, t);
  return t;
}

/** Soft, low-contrast blotches of colour: the painted look. Wraps horizontally. */
export function mottle(g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, colors: string[], n: number, rMin: number, rMax: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = rMin + rnd() * (rMax - rMin);
    const col = colors[Math.floor(rnd() * colors.length)]!;
    for (const ox of [-w, 0, w]) {
      if (x + ox + r < 0 || x + ox - r > w) continue;
      const gr = g.createRadialGradient(x + ox, y, 0, x + ox, y, r);
      const n = parseInt(col.slice(1), 16);
      const rgb = `${n >> 16},${(n >> 8) & 255},${n & 255}`;
      gr.addColorStop(0, `rgba(${rgb},1)`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.globalAlpha = alpha;
      g.fillStyle = gr;
      g.fillRect(x + ox - r, y - r, r * 2, r * 2);
    }
  }
  g.globalAlpha = 1;
}

/** A vertical gradient over the whole canvas. */
export function vgrad(g: CanvasRenderingContext2D, w: number, h: number, stops: [number, string][]) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  for (const [t, c] of stops) gr.addColorStop(t, c);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
}

/** A dashed stitch line. */
export function stitches(g: CanvasRenderingContext2D, pts: [number, number][], color: string, width: number, dash: number) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.setLineDash([dash, dash * 0.8]);
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.restore();
}

/** Knitted rib: soft vertical ribs with little v-stitches, greyscale (multiply by a colour). */
export function knitTex(): THREE.CanvasTexture {
  return paint('knit', 256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    const cols = 16;
    const rows = 22;
    const cw = w / cols;
    const rh = h / rows;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const x = c * cw;
        const y = r * rh;
        for (const side of [-1, 1]) {
          const gr = g.createLinearGradient(x + cw / 2, y, x + cw / 2 + side * cw * 0.5, y + rh);
          gr.addColorStop(0, '#ffffff');
          gr.addColorStop(1, '#b9b9b9');
          g.fillStyle = gr;
          g.beginPath();
          g.ellipse(x + cw / 2 + side * cw * 0.22, y + rh * 0.55, cw * 0.24, rh * 0.62, side * 0.5, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.fillStyle = 'rgba(90,90,90,0.35)';
      g.fillRect(c * cw - 0.75, 0, 1.5, h);
    }
  });
}

/** A woven cloth: fine crosshatch and soft mottling, greyscale. */
export function clothTex(): THREE.CanvasTexture {
  return paint('cloth', 256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#f4f4f4';
    g.fillRect(0, 0, w, h);
    mottle(g, w, h, rnd, ['#ffffff', '#d8d8d8'], 30, 20, 60, 0.35);
    g.globalAlpha = 0.12;
    g.fillStyle = '#000000';
    for (let i = 0; i < w; i += 4) g.fillRect(i, 0, 1, h);
    for (let i = 0; i < h; i += 4) g.fillRect(0, i, w, 1);
    g.globalAlpha = 1;
  });
}

/**
 * An eyeball: white with a coloured iris (darker rim, lighter below, fine streaks) and a pupil,
 * facing the front (u = 0.75 on a THREE.SphereGeometry). `ir` is the iris radius as a share of
 * the eye, `pr` the pupil's share of the iris; `slit` for a cat's pupil.
 */
export function eyeTex(iris: string, ir = 0.62, pr = 0.5, slit = false, sclera = '#ffffff'): THREE.CanvasTexture {
  return paint(`eye:${iris}:${ir}:${pr}:${slit}:${sclera}`, 256, 128, (g, w, h) => {
    g.fillStyle = sclera;
    g.fillRect(0, 0, w, h);
    const cx = w * 0.75;
    const cy = h * 0.5;
    // A faint shadow under the lid at the top of the eyeball.
    const top = g.createLinearGradient(0, 0, 0, h * 0.5);
    top.addColorStop(0, 'rgba(120,110,130,0.45)');
    top.addColorStop(1, 'rgba(120,110,130,0)');
    g.fillStyle = top;
    g.fillRect(0, 0, w, h * 0.5);
    const R = (Math.asin(Math.min(0.95, ir)) / Math.PI) * h;
    const col = new THREE.Color(iris);
    const dark = col.clone().multiplyScalar(0.45).getStyle();
    const light = col.clone().lerp(new THREE.Color('#ffffff'), 0.35).getStyle();
    const gr = g.createRadialGradient(cx, cy + R * 0.35, R * 0.1, cx, cy, R);
    gr.addColorStop(0, light);
    gr.addColorStop(0.55, iris);
    gr.addColorStop(0.88, dark);
    gr.addColorStop(1, '#151118');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fill();
    // Streaks.
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 1;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * R * pr * 0.9, cy + Math.sin(a) * R * pr * 0.9);
      g.lineTo(cx + Math.cos(a) * R * 0.85, cy + Math.sin(a) * R * 0.85);
      g.stroke();
    }
    g.fillStyle = '#0b0a0e';
    g.beginPath();
    if (slit) g.ellipse(cx, cy, R * pr * 0.35, R * 0.92, 0, 0, Math.PI * 2);
    else g.arc(cx, cy, R * pr, 0, Math.PI * 2);
    g.fill();
  }, false);
}

/** Rubber sole tread and sidewall: greyscale with a darker band of grooves. */
export function soleTex(): THREE.CanvasTexture {
  return paint('sole', 128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8c8c8';
    for (let x = 0; x < w; x += 8) g.fillRect(x, h * 0.55, 3, h * 0.45);
    g.fillStyle = '#9a9a9a';
    g.fillRect(0, h * 0.5, w, 3);
  });
}

// ------------------------------------------------------------------ Clucky

/** The chicken suit's plush: warm white, soft rows of feather scallops, stitched side seams. */
export function plushTex(): THREE.CanvasTexture {
  return paint('plush', 512, 512, (g, w, h, rnd) => {
    vgrad(g, w, h, [[0, '#ffffff'], [0.6, '#fbf8f0'], [1, '#efe8d8']]);
    mottle(g, w, h, rnd, ['#ffffff', '#f1e9d8'], 50, 30, 90, 0.35);
    // Feather scallops, offset row by row, fainter towards the bottom.
    for (let row = 0; row < 14; row++) {
      const y = 40 + row * 30;
      const off = (row % 2) * 16;
      g.strokeStyle = `rgba(170,150,120,${0.22 - row * 0.008})`;
      g.lineWidth = 2;
      for (let x = -32 + off; x < w + 32; x += 32) {
        g.beginPath();
        g.arc(x, y, 15, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      }
    }
    // Side seams with stitches (the suit is sewn from panels).
    for (const x of [w * 0.25, w * 0.75, 0]) {
      g.fillStyle = 'rgba(150,130,100,0.35)';
      g.fillRect(x - 1.5, 0, 3, h);
      stitches(g, [[x + 6, 0], [x + 6, h]], 'rgba(140,120,90,0.55)', 2, 7);
      stitches(g, [[x - 6, 0], [x - 6, h]], 'rgba(140,120,90,0.55)', 2, 7);
    }
  });
}

/** A feather: a darker shaft up the middle, soft barbs, a slightly darker tip. Planar UVs. */
export function featherTex(): THREE.CanvasTexture {
  return paint('feather', 128, 256, (g, w, h) => {
    vgrad(g, w, h, [[0, '#e9e1cf'], [0.35, '#ffffff'], [1, '#f4efe4']]);
    g.strokeStyle = 'rgba(160,145,120,0.35)';
    g.lineWidth = 1.5;
    for (let y = -40; y < h; y += 9) {
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(w / 2, y + 30);
        g.quadraticCurveTo(w / 2 + s * w * 0.25, y + 12, w / 2 + s * w * 0.5, y);
        g.stroke();
      }
    }
    g.fillStyle = 'rgba(150,130,100,0.7)';
    g.fillRect(w / 2 - 2, 0, 4, h);
  });
}

/** Scaly bird legs (the costume's tights): orange with soft rings. */
export function scalyTex(): THREE.CanvasTexture {
  return paint('scaly', 128, 256, (g, w, h, rnd) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    mottle(g, w, h, rnd, ['#f2e0c8', '#ffffff'], 20, 10, 30, 0.5);
    g.strokeStyle = 'rgba(150,80,10,0.35)';
    g.lineWidth = 2;
    for (let y = 8; y < h; y += 14) {
      for (let x = (y / 14) % 2 ? 0 : 12; x < w + 24; x += 24) {
        g.beginPath();
        g.arc(x, y, 12, 0.1 * Math.PI, 0.9 * Math.PI);
        g.stroke();
      }
    }
  });
}

// ------------------------------------------------------------------ Bolt

/**
 * A tin panel, one per box face: brushed streaks, a pressed border with rivets in the corners,
 * scratches and a little rust. Near-white, so a colour tints it.
 */
export function tinTex(): THREE.CanvasTexture {
  return paint('tin', 256, 256, (g, w, h, rnd) => {
    vgrad(g, w, h, [[0, '#ffffff'], [1, '#e2e6ea']]);
    mottle(g, w, h, rnd, ['#ffffff', '#d9dee4'], 20, 30, 80, 0.5);
    // Brushed streaks.
    for (let i = 0; i < 160; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(120,130,140,0.12)';
      g.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 60, 1);
    }
    // Pressed border: a dark seam with a light edge inside it.
    g.strokeStyle = 'rgba(70,80,95,0.55)';
    g.lineWidth = 3;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 2;
    g.strokeRect(18, 18, w - 36, h - 36);
    // Rivets.
    for (const x of [8, w - 8]) {
      for (const y of [8, h / 2, h - 8]) {
        const gr = g.createRadialGradient(x - 1.5, y - 1.5, 0.5, x, y, 6);
        gr.addColorStop(0, '#ffffff');
        gr.addColorStop(0.6, '#a9b3bd');
        gr.addColorStop(1, '#5c6672');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, y, 5.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Scratches.
    g.strokeStyle = 'rgba(80,90,100,0.35)';
    g.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      const x = 30 + rnd() * (w - 60);
      const y = 30 + rnd() * (h - 60);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 50, y + (rnd() - 0.5) * 20);
      g.stroke();
    }
    // Rust streaks running down from a rivet.
    for (let i = 0; i < 2; i++) {
      const x = rnd() < 0.5 ? 8 : w - 8;
      const gr = g.createLinearGradient(0, 12, 0, 70);
      gr.addColorStop(0, 'rgba(160,80,30,0.45)');
      gr.addColorStop(1, 'rgba(160,80,30,0)');
      g.fillStyle = gr;
      g.fillRect(x - 2 - rnd() * 2, 12, 3, 60);
    }
  });
}

/** Ribbed hose: soft horizontal ridges, greyscale. */
export function hoseTex(): THREE.CanvasTexture {
  return paint('hose', 64, 128, (g, w, h) => {
    for (let y = 0; y < h; y += 16) {
      const gr = g.createLinearGradient(0, y, 0, y + 16);
      gr.addColorStop(0, '#8a8f96');
      gr.addColorStop(0.35, '#ffffff');
      gr.addColorStop(0.7, '#c9ced4');
      gr.addColorStop(1, '#7c828a');
      g.fillStyle = gr;
      g.fillRect(0, y, w, 16);
    }
  });
}

// ------------------------------------------------------------------ Nana

/**
 * Banana peel along a whole banana (v = 0 the bottom tip, 1 the stem): green-tinged near the stem,
 * brown at the tip, darker ridges at u = k/5, fine streaks and ripeness speckles (kept off the
 * face, at the front of the upper part).
 */
export function peelTex(): THREE.CanvasTexture {
  return paint('peel', 512, 512, (g, w, h, rnd) => {
    vgrad(g, w, h, [[0, '#cfe07a'], [0.12, '#fbe466'], [0.3, '#ffe04a'], [0.85, '#ffd93b'], [0.97, '#e8b02c'], [1, '#5a3a1e']]);
    mottle(g, w, h, rnd, ['#fff08a', '#f2c531'], 40, 30, 90, 0.35);
    // Fine lengthwise streaks.
    for (let i = 0; i < 140; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,250,200,0.25)' : 'rgba(200,150,30,0.12)';
      g.fillRect(rnd() * w, rnd() * h, 1.5, 30 + rnd() * 90);
    }
    // Ridges.
    for (let k = 0; k <= 5; k++) {
      const x = (k / 5) * w;
      const gr = g.createLinearGradient(x - 10, 0, x + 10, 0);
      gr.addColorStop(0, 'rgba(190,140,20,0)');
      gr.addColorStop(0.5, 'rgba(190,140,20,0.55)');
      gr.addColorStop(1, 'rgba(190,140,20,0)');
      g.fillStyle = gr;
      g.fillRect(x - 10, 0, 20, h);
    }
    // Ripeness speckles, avoiding the face.
    for (let i = 0; i < 70; i++) {
      const x = rnd() * w;
      const y = h * (0.12 + rnd() * 0.8);
      if (Math.abs(x - w / 2) < w * 0.16 && y < h * 0.42) continue;
      const r = 1.5 + rnd() * 4;
      g.fillStyle = `rgba(${90 + rnd() * 30},${55 + rnd() * 20},20,${0.5 + rnd() * 0.4})`;
      g.beginPath();
      g.ellipse(x, y, r, r * (1 + rnd()), 0, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// ------------------------------------------------------------------ Sir Dent

/** Galvanised bucket: crystalline spangle in soft greys, a few scuffs and a rust freckle. */
export function galvTex(): THREE.CanvasTexture {
  return paint('galv', 512, 256, (g, w, h, rnd) => {
    g.fillStyle = '#d3d9e0';
    g.fillRect(0, 0, w, h);
    // Spangle: overlapping irregular crystals in slightly different greys.
    for (let i = 0; i < 260; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 8 + rnd() * 22;
      const v = 175 + Math.floor(rnd() * 70);
      g.fillStyle = `rgba(${v},${v + 3},${v + 6},0.55)`;
      g.beginPath();
      const n = 5 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + rnd() * 0.5;
        const rr = r * (0.6 + rnd() * 0.5);
        if (k) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.fill();
    }
    g.strokeStyle = 'rgba(90,95,105,0.3)';
    for (let i = 0; i < 14; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      g.lineWidth = 1 + rnd();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 12);
      g.stroke();
    }
    mottle(g, w, h, rnd, ['#b4794a'], 3, 6, 14, 0.5);
  });
}

/** Polished plate armour: soft vertical sheen bands and faint hammer marks. */
export function steelTex(): THREE.CanvasTexture {
  return paint('steel', 256, 256, (g, w, h, rnd) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#b4bcc6');
    gr.addColorStop(0.28, '#ffffff');
    gr.addColorStop(0.42, '#a9b2bd');
    gr.addColorStop(0.68, '#e8ecf1');
    gr.addColorStop(1, '#b4bcc6');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    mottle(g, w, h, rnd, ['#ffffff', '#c6ccd4'], 40, 6, 16, 0.35);
  });
}

/** Chain mail: rows of little interlocking rings, greyscale. */
export function mailTex(): THREE.CanvasTexture {
  return paint('mail', 128, 128, (g, w, h) => {
    g.fillStyle = '#5c636c';
    g.fillRect(0, 0, w, h);
    g.lineWidth = 2.2;
    for (let y = 0; y < h + 8; y += 8) {
      for (let x = (y / 8) % 2 ? 4 : 0; x < w + 8; x += 8) {
        g.strokeStyle = '#d8dde3';
        g.beginPath();
        g.ellipse(x, y, 4.2, 3.4, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
  });
}

// ------------------------------------------------------------------ Zib

/** Alien skin: green with a paler front, darker spots of a few sizes (none on the face). */
export function zibSkinTex(): THREE.CanvasTexture {
  return paint('zibSkin', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#7ee081';
    g.fillRect(0, 0, w, h);
    const front = g.createLinearGradient(0, 0, w, 0);
    front.addColorStop(0.25, 'rgba(200,255,190,0)');
    front.addColorStop(0.5, 'rgba(200,255,190,0.55)');
    front.addColorStop(0.75, 'rgba(200,255,190,0)');
    g.fillStyle = front;
    g.fillRect(0, 0, w, h);
    mottle(g, w, h, rnd, ['#6fd375', '#93ea8f'], 40, 20, 70, 0.4);
    for (let i = 0; i < 60; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      if (Math.abs(x - w / 2) < w * 0.17 && y > h * 0.3 && y < h * 0.85) continue;
      const r = 3 + rnd() * rnd() * 16;
      g.fillStyle = `rgba(60,150,70,${0.45 + rnd() * 0.3})`;
      g.beginPath();
      g.ellipse(x, y, r * 1.2, r, rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** A loud holiday shirt in the player's colour: cream flowers and darker leaves. */
export function shirtTex(accent: string): THREE.CanvasTexture {
  return paint(`shirt:${accent}`, 256, 256, (g, w, h, rnd) => {
    g.fillStyle = accent;
    g.fillRect(0, 0, w, h);
    const dark = new THREE.Color(accent);
    dark.convertLinearToSRGB();
    const leaf = `rgba(${Math.round(dark.r * 150)},${Math.round(dark.g * 150)},${Math.round(dark.b * 150)},0.75)`;
    const spots: [number, number][] = [];
    for (let i = 0; i < 9; i++) spots.push([rnd() * w, rnd() * h]);
    for (const [x, y] of spots) {
      for (let k = 0; k < 3; k++) {
        const a = rnd() * Math.PI * 2;
        for (const ox of [-w, 0, w]) {
          for (const oy of [-h, 0, h]) {
            g.save();
            g.translate(x + ox + Math.cos(a) * 18, y + oy + Math.sin(a) * 18);
            g.rotate(a);
            g.fillStyle = leaf;
            g.beginPath();
            g.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
        }
      }
    }
    for (const [x, y] of spots) {
      for (const ox of [-w, 0, w]) {
        for (const oy of [-h, 0, h]) {
          g.fillStyle = '#fff4dc';
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2;
            g.beginPath();
            g.ellipse(x + ox + Math.cos(a) * 9, y + oy + Math.sin(a) * 9, 9, 6, a, 0, Math.PI * 2);
            g.fill();
          }
          g.fillStyle = '#ffc93b';
          g.beginPath();
          g.arc(x + ox, y + oy, 4.5, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  });
}

// ------------------------------------------------------------------ Spike

/**
 * Cactus skin for `ribs` ribs (crests at u = (k + 0.5) / ribs): light crests, dark grooves,
 * fine vertical streaks and fuzzy white areoles along the crests.
 */
export function cactusTex(ribs: number): THREE.CanvasTexture {
  return paint(`cactus:${ribs}`, 512, 512, (g, w, h, rnd) => {
    const cw = w / ribs;
    for (let k = 0; k < ribs; k++) {
      const gr = g.createLinearGradient(k * cw, 0, (k + 1) * cw, 0);
      gr.addColorStop(0, '#2f7a38');
      gr.addColorStop(0.5, '#5cc064');
      gr.addColorStop(1, '#2f7a38');
      g.fillStyle = gr;
      g.fillRect(k * cw, 0, cw, h);
    }
    mottle(g, w, h, rnd, ['#4aa852', '#6ccf70', '#3f9446'], 40, 20, 60, 0.3);
    for (let i = 0; i < 200; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(160,230,150,0.25)' : 'rgba(20,70,30,0.2)';
      g.fillRect(rnd() * w, rnd() * h, 1.2, 20 + rnd() * 60);
    }
    for (let k = 0; k < ribs; k++) {
      const x = (k + 0.5) * cw;
      for (let y = 14 + (k % 2) * 16; y < h; y += 32) {
        const gr = g.createRadialGradient(x, y, 0, x, y, 6);
        gr.addColorStop(0, 'rgba(255,252,235,1)');
        gr.addColorStop(1, 'rgba(255,252,235,0)');
        g.fillStyle = gr;
        g.fillRect(x - 6, y - 6, 12, 12);
      }
    }
  });
}

/** Tooled boot leather: warm brown, darker toward the sole, a stitched curl on the shaft. */
export function leatherTex(): THREE.CanvasTexture {
  return paint('leather', 256, 256, (g, w, h, rnd) => {
    vgrad(g, w, h, [[0, '#ffffff'], [0.7, '#e9dccd'], [1, '#bda58c']]);
    mottle(g, w, h, rnd, ['#ffffff', '#d8c3aa'], 40, 10, 40, 0.4);
    g.strokeStyle = 'rgba(90,50,20,0.55)';
    g.lineWidth = 3;
    for (const x of [w * 0.25, w * 0.75]) {
      g.beginPath();
      g.moveTo(x, h * 0.05);
      g.bezierCurveTo(x - 30, h * 0.2, x + 30, h * 0.3, x, h * 0.45);
      g.stroke();
    }
    stitches(g, [[0, h * 0.5], [w, h * 0.5]], 'rgba(250,230,190,0.8)', 2, 6);
  });
}

// ------------------------------------------------------------------ wardrobe (gear.tsx)

/** Paper party-hat stripes spiralling round, white and yellow on the player's colour. */
export function partyTex(accent: string): THREE.CanvasTexture {
  return paint(`party:${accent}`, 256, 256, (g, w, h) => {
    g.fillStyle = accent;
    g.fillRect(0, 0, w, h);
    for (let i = -4; i < 8; i++) {
      g.fillStyle = i % 2 ? '#ffe066' : '#ffffff';
      g.beginPath();
      g.moveTo(i * 48, h);
      g.lineTo(i * 48 + 18, h);
      g.lineTo(i * 48 + 18 + 120, 0);
      g.lineTo(i * 48 + 120, 0);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 30; i++) {
      g.beginPath();
      g.arc((i * 53) % w, (i * 97) % h, 3, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** Felt: soft, fine fibres and gentle mottling, greyscale. */
export function feltTex(): THREE.CanvasTexture {
  return paint('felt', 256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#f2f2f2';
    g.fillRect(0, 0, w, h);
    mottle(g, w, h, rnd, ['#ffffff', '#d4d4d4'], 40, 15, 50, 0.45);
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.08)';
      const x = rnd() * w;
      const y = rnd() * h;
      const a = rnd() * Math.PI;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
      g.stroke();
    }
  });
}

/** Stripes around a ring: `n` segments alternating two colours (floaties, barber stripes). */
export function ringStripeTex(a: string, b: string, n: number): THREE.CanvasTexture {
  return paint(`ringStripe:${a}:${b}:${n}`, 256, 32, (g, w, h) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? b : a;
      g.fillRect((i / n) * w, 0, w / n + 1, h);
    }
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(0,0,0,0.08)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    gr.addColorStop(1, 'rgba(0,0,0,0.08)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

/** White polka dots on a colour. */
export function dotsTex(base: string): THREE.CanvasTexture {
  return paint(`dots:${base}`, 128, 128, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        g.beginPath();
        g.arc(x * 32 + (y % 2) * 16 + 8, y * 32 + 16, 5, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

/** Ermine fur: white with little black tails. */
export function ermineTex(): THREE.CanvasTexture {
  return paint('ermine', 256, 64, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#15161a';
    for (let i = 0; i < 10; i++) {
      const x = (i + 0.5) * (w / 10);
      const y = h * (i % 2 ? 0.35 : 0.65);
      g.beginPath();
      g.moveTo(x, y - 7);
      g.quadraticCurveTo(x + 4, y + 2, x, y + 8);
      g.quadraticCurveTo(x - 4, y + 2, x, y - 7);
      g.fill();
    }
  });
}
