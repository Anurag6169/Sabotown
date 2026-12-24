import * as THREE from 'three';
import { tagGloss } from '../../scene/toon';

// Painted surface detail for the oddballs (oddballs.tsx), drawn once on canvases: feathers,
// scaly bird skin, denim, ribbed knit, lab-coat cotton, brushed steel, chainmail, a knitted scarf,
// eyes and Dr. Coo's name badge. Most are "detail maps": near-white with darker lines, multiplied
// by the mesh's colour (material or vertex colours), so one map serves many colours.

const cache = new Map<string, THREE.CanvasTexture>();

/** A seeded random, so every texture is the same on every machine. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function paint(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = true): THREE.CanvasTexture {
  let t = cache.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  tagGloss(key, t);
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}

/** Draws on a tile three times across each edge so marks that cross the edge wrap seamlessly. */
function wrapDraw(w: number, h: number, x: number, y: number, fn: (x: number, y: number) => void) {
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) fn(x + dx, y + dy);
}

/** Small overlapping feathers in rows (pigeon head, neck and feathered hands). U around, V up. */
export function featherTex(): THREE.CanvasTexture {
  return paint('feather', 256, 256, (g, w, h) => {
    g.fillStyle = '#f2f2f2';
    g.fillRect(0, 0, w, h);
    const r = rng(7);
    const rows = 22;
    const cols = 18;
    // Draw from the top row down so lower feathers overlap upper ones (feathers point down).
    for (let j = rows; j >= -1; j--) {
      for (let i = 0; i < cols; i++) {
        const x = ((i + (j % 2) * 0.5) / cols) * w + (r() - 0.5) * 4;
        const y = (j / rows) * h;
        const fw = (w / cols) * 0.62;
        const fh = (h / rows) * 1.25;
        const shade = 225 + Math.floor(r() * 30);
        wrapDraw(w, h, x, y, (px, py) => {
          // Canvas y runs down while V runs up: a feather hangs toward lower V = larger canvas y.
          const grd = g.createLinearGradient(px, py, px, py + fh);
          grd.addColorStop(0, `rgb(${shade},${shade},${shade})`);
          grd.addColorStop(0.8, `rgb(${shade - 25},${shade - 25},${shade - 22})`);
          grd.addColorStop(1, `rgb(${shade - 55},${shade - 55},${shade - 50})`);
          g.fillStyle = grd;
          g.beginPath();
          g.ellipse(px, py + fh * 0.45, fw, fh * 0.55, 0, 0, Math.PI * 2);
          g.fill();
        });
      }
    }
  });
}

/** Long feathers side by side with a shaft down each (finger feathers). U along, V across. */
export function quillTex(): THREE.CanvasTexture {
  return paint('quill', 128, 128, (g, w, h) => {
    g.fillStyle = '#eeeeee';
    g.fillRect(0, 0, w, h);
    const r = rng(3);
    for (let k = 0; k < 6; k++) {
      const y = (k / 6) * h;
      g.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.06})`;
      g.fillRect(0, y, w, 2);
    }
    for (let k = 0; k < 40; k++) {
      g.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.06})`;
      g.lineWidth = 1;
      const y = r() * h;
      g.beginPath();
      g.moveTo(r() * w, y);
      g.lineTo(r() * w, y + (r() - 0.5) * 10);
      g.stroke();
    }
  });
}

/** Bird-leg scutes: rows of plates along the toe or leg (U along), with dark gaps. */
export function scaleTex(): THREE.CanvasTexture {
  return paint('scales', 128, 128, (g, w, h) => {
    g.fillStyle = '#f4f0f0';
    g.fillRect(0, 0, w, h);
    const r = rng(11);
    const rows = 8;
    for (let i = 0; i < rows; i++) {
      const x = (i / rows) * w;
      g.fillStyle = 'rgba(70,10,20,0.35)';
      g.fillRect(x, 0, 2, h);
      for (let k = 0; k < 4; k++) {
        const y = ((k + (i % 2) * 0.5) / 4) * h;
        g.fillStyle = 'rgba(70,10,20,0.22)';
        g.fillRect(x, y, w / rows, 1.5);
      }
      g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.2})`;
      g.fillRect(x + 4, 0, 3, h);
    }
  });
}

/** Denim twill, coloured, with seams down both sides of a leg tube (V = 0.25 and 0.75). */
export function denimTex(): THREE.CanvasTexture {
  return paint('denim', 256, 256, (g, w, h) => {
    g.fillStyle = '#5d7fb0';
    g.fillRect(0, 0, w, h);
    const r = rng(5);
    // Diagonal twill.
    g.lineWidth = 1.2;
    for (let k = -h; k < w + h; k += 4) {
      g.strokeStyle = `rgba(20,35,70,${0.25 + r() * 0.15})`;
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + h, h);
      g.stroke();
    }
    // Pale weft flecks and faded patches.
    for (let k = 0; k < 900; k++) {
      g.fillStyle = `rgba(230,238,250,${0.1 + r() * 0.25})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1);
    }
    for (let k = 0; k < 14; k++) {
      const x = r() * w;
      const y = r() * h;
      const grd = g.createRadialGradient(x, y, 0, x, y, 30);
      grd.addColorStop(0, 'rgba(200,215,240,0.18)');
      grd.addColorStop(1, 'rgba(200,215,240,0)');
      g.fillStyle = grd;
      g.fillRect(x - 30, y - 30, 60, 60);
    }
    // Side seams with orange double stitching.
    for (const v of [0.25, 0.75]) {
      const y = v * h;
      g.fillStyle = 'rgba(20,30,60,0.55)';
      g.fillRect(0, y - 1, w, 2);
      g.fillStyle = '#e0a04a';
      for (let x = 0; x < w; x += 7) {
        g.fillRect(x, y - 5, 4, 1.5);
        g.fillRect(x + 2, y + 4, 4, 1.5);
      }
    }
  });
}

/** Ribbed knit (hems, cuffs, collars): stripes across U. */
export function ribTex(): THREE.CanvasTexture {
  return paint('rib', 128, 32, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 4) {
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(x, 0, 1.6, h);
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.fillRect(x + 2, 0, 1, h);
    }
  });
}

/**
 * The tracksuit top's body (U around from the back, V up from the hem): a ribbed hem band,
 * side seams, a sheen, a stitched yoke and a little seed emblem on the left chest. Detail map.
 */
export function trackTex(): THREE.CanvasTexture {
  return paint('track', 512, 256, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    const r = rng(17);
    for (let k = 0; k < 2500; k++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.05})`;
      g.fillRect(r() * w, r() * h, 1, 2 + r() * 3);
    }
    // Hem band (bottom 10%) and collar rib (top 12%). Canvas y is flipped against V.
    const band = (y0: number, y1: number) => {
      for (let x = 0; x < w; x += 4) {
        g.fillStyle = 'rgba(0,0,0,0.2)';
        g.fillRect(x, y0, 1.5, y1 - y0);
      }
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(0, y0, w, 2);
      g.fillRect(0, y1 - 2, w, 2);
    };
    band(h * 0.9, h);
    band(0, h * 0.12);
    // Side seams (θ = ±π/2 → u = 0.25, 0.75) and a back yoke seam.
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (const u of [0.25, 0.75]) g.fillRect(u * w - 1, h * 0.12, 2, h * 0.78);
    g.beginPath();
    g.strokeStyle = 'rgba(0,0,0,0.22)';
    g.lineWidth = 2;
    g.moveTo(w * 0.85, h * 0.3);
    g.quadraticCurveTo(w, h * 0.38, w * 1.0, h * 0.38);
    g.moveTo(0, h * 0.38);
    g.quadraticCurveTo(0, h * 0.38, w * 0.15, h * 0.3);
    g.stroke();
    // Seed emblem, left chest (θ ≈ 0.62π → u ≈ 0.31... the left is θ > π, u ≈ 0.6).
    const ex = w * 0.6;
    const ey = h * 0.33;
    g.fillStyle = '#ffffff';
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(ex, ey, 7, 11, 0.5, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(ex - 4, ey + 6);
    g.quadraticCurveTo(ex, ey, ex + 3, ey - 8);
    g.stroke();
  });
}

/** Lab-coat cotton: a soft weave and faint creases. Detail map, U around, V up. */
export function cottonTex(): THREE.CanvasTexture {
  return paint('cotton', 256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    const r = rng(23);
    for (let k = 0; k < 3000; k++) {
      g.fillStyle = `rgba(60,70,90,${r() * 0.05})`;
      g.fillRect(r() * w, r() * h, 1, 1);
    }
    // Long soft vertical creases.
    for (let k = 0; k < 16; k++) {
      const x = r() * w;
      const grd = g.createLinearGradient(x - 6, 0, x + 6, 0);
      grd.addColorStop(0, 'rgba(80,95,120,0)');
      grd.addColorStop(0.5, `rgba(80,95,120,${0.02 + r() * 0.03})`);
      grd.addColorStop(1, 'rgba(80,95,120,0)');
      g.fillStyle = grd;
      g.fillRect(x - 6, 0, 12, h);
    }
  });
}

/** Brushed steel: fine horizontal streaks, a few scratches and dings. Detail map. */
export function steelTex(): THREE.CanvasTexture {
  return paint('steel', 256, 256, (g, w, h) => {
    g.fillStyle = '#f4f6fa';
    g.fillRect(0, 0, w, h);
    const r = rng(31);
    for (let k = 0; k < 500; k++) {
      const y = r() * h;
      g.fillStyle = r() < 0.5 ? `rgba(70,80,100,${r() * 0.09})` : `rgba(255,255,255,${r() * 0.5})`;
      g.fillRect(r() * w - 40, y, 40 + r() * 160, 1);
    }
    g.lineWidth = 1;
    for (let k = 0; k < 26; k++) {
      g.strokeStyle = `rgba(40,45,60,${0.12 + r() * 0.15})`;
      const x = r() * w;
      const y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 18);
      g.stroke();
    }
    for (let k = 0; k < 10; k++) {
      const x = r() * w;
      const y = r() * h;
      const grd = g.createRadialGradient(x, y, 0, x, y, 6);
      grd.addColorStop(0, 'rgba(50,55,70,0.25)');
      grd.addColorStop(1, 'rgba(50,55,70,0)');
      g.fillStyle = grd;
      g.fillRect(x - 6, y - 6, 12, 12);
    }
  });
}

/** Chainmail: rows of interlinked rings. Detail map; tile it. */
export function mailTex(): THREE.CanvasTexture {
  return paint('mail', 128, 128, (g, w, h) => {
    g.fillStyle = '#3a3d44';
    g.fillRect(0, 0, w, h);
    const n = 8;
    const s = w / n;
    for (let j = -1; j <= n; j++)
      for (let i = -1; i <= n; i++) {
        const x = (i + (j % 2 ? 0.5 : 0)) * s;
        const y = j * s * 0.75;
        g.lineWidth = s * 0.22;
        g.strokeStyle = '#c9ced8';
        g.beginPath();
        g.ellipse(x, y, s * 0.42, s * 0.36, 0, 0, Math.PI * 2);
        g.stroke();
        g.lineWidth = s * 0.07;
        g.strokeStyle = '#ffffff';
        g.beginPath();
        g.ellipse(x, y, s * 0.42, s * 0.36, 0, Math.PI * 1.1, Math.PI * 1.6);
        g.stroke();
      }
  });
}

/** Knitted stitches (columns of Vs): Lumpy's scarf. Detail map, U along, V across. */
export function knitTex(): THREE.CanvasTexture {
  return paint('knit', 128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    const n = 8;
    const s = h / n;
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < n; j++) {
        const x = (i / 16) * w;
        const y = j * s;
        g.fillStyle = 'rgba(0,0,0,0.2)';
        g.beginPath();
        g.ellipse(x + w / 32, y + s * 0.28, w / 40, s * 0.3, 0.6, 0, Math.PI * 2);
        g.ellipse(x + w / 32, y + s * 0.72, w / 40, s * 0.3, -0.6, 0, Math.PI * 2);
        g.fill();
      }
  });
}

/**
 * An eye drawn flat, for a sphere with planar UVs facing -Z: sclera, iris (radial streaks and a
 * dark rim), pupil (round or a slit). Cached per look.
 */
export function eyeTex(iris: string, opts: { sclera?: string; pupil?: number; rim?: string; irisR?: number } = {}): THREE.CanvasTexture {
  const { sclera = '#fbfaf6', pupil = 0.45, rim = '#1d1416', irisR = 0.36 } = opts;
  return paint(
    `eye${iris}${sclera}${pupil}${rim}${irisR}`,
    128,
    128,
    (g, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      g.fillStyle = sclera;
      g.fillRect(0, 0, w, h);
      const R = w * irisR;
      const grd = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, R);
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(0.25, iris);
      grd.addColorStop(0.85, iris);
      grd.addColorStop(1, rim);
      g.fillStyle = grd;
      g.beginPath();
      g.arc(cx, cy, R, 0, Math.PI * 2);
      g.fill();
      const r = rng(41);
      for (let k = 0; k < 60; k++) {
        const a = r() * Math.PI * 2;
        g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.18)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * R * 0.45, cy + Math.sin(a) * R * 0.45);
        g.lineTo(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92);
        g.stroke();
      }
      g.fillStyle = '#0b0a0c';
      g.beginPath();
      g.arc(cx, cy, R * pupil, 0, Math.PI * 2);
      g.fill();
    },
    false,
  );
}

/** Dr. Coo's hospital ID: a blue header, a little photo of a pigeon and a name. */
export function badgeTex(): THREE.CanvasTexture {
  return paint(
    'badge',
    256,
    160,
    (g, w, h) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#2a5bd1';
      g.fillRect(0, 0, w, 40);
      g.fillStyle = '#ffffff';
      g.font = 'bold 22px sans-serif';
      g.fillText('SABOTOWN GENERAL', 14, 28);
      // Photo: a grey pigeon head on blue.
      g.fillStyle = '#9fc4ea';
      g.fillRect(14, 52, 72, 92);
      g.fillStyle = '#6f7889';
      g.beginPath();
      g.ellipse(50, 92, 22, 24, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#4f8a72';
      g.fillRect(36, 112, 30, 32);
      g.fillStyle = '#f07a1a';
      g.beginPath();
      g.arc(42, 86, 4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2b2628';
      g.beginPath();
      g.moveTo(28, 96);
      g.lineTo(16, 100);
      g.lineTo(28, 101);
      g.fill();
      g.fillStyle = '#16203a';
      g.font = 'bold 34px sans-serif';
      g.fillText('DR. COO', 98, 92);
      g.font = '18px sans-serif';
      g.fillStyle = '#4a5468';
      g.fillText('Pigeonology', 100, 120);
      g.fillStyle = '#2a5bd1';
      g.fillRect(98, 132, 140, 6);
    },
    false,
  );
}
