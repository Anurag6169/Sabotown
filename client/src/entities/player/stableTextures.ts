import * as THREE from 'three';

// Painted textures for the stable characters (stable.tsx), drawn once on canvases and shared:
// tiger stripes and face markings, irises, fabrics (nappy print, polo piqué, rib knit, terry
// cloth). Fabric textures are near-white so the player's colour multiplies through them.

const cache = new Map<string, THREE.CanvasTexture>();

function tex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false): THREE.CanvasTexture {
  let t = cache.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}

/** A repeatable pseudo-random sequence (same picture every time). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * A tapered brush stroke along a polyline: widest in the middle, pointed at both ends (or only
 * at the end when `blunt`).
 */
function stroke(g: CanvasRenderingContext2D, pts: [number, number][], width: number, blunt = false) {
  const n = pts.length;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const t = i / (n - 1);
    const w = (width / 2) * (blunt ? Math.sqrt(1 - t) * 1.1 : Math.sin(Math.PI * t) ** 0.7);
    const p = pts[i]!;
    left.push([p[0] - dy * w, p[1] + dx * w]);
    right.push([p[0] + dy * w, p[1] - dx * w]);
  }
  g.beginPath();
  g.moveTo(...left[0]!);
  for (const p of left.slice(1)) g.lineTo(...p);
  for (const p of right.reverse()) g.lineTo(...p);
  g.closePath();
  g.fill();
}

/** Points along a wavy line from (x0, y0) to (x1, y1). */
function wavy(x0: number, y0: number, x1: number, y1: number, amp: number, freq: number, phase: number, n = 14): [number, number][] {
  const out: [number, number][] = [];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l = Math.hypot(dx, dy) || 1;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const o = Math.sin(t * freq * Math.PI + phase) * amp;
    out.push([x0 + dx * t - (dy / l) * o, y0 + dy * t + (dx / l) * o]);
  }
  return out;
}

// ------------------------------------------------------------------ eyes

/**
 * An iris painted in polar form for a sphere cap (top of the canvas = centre of the pupil,
 * bottom = the rim of the iris; across = around). `pupil` is the pupil's share of the radius.
 */
export function irisTexture(kind: 'horse' | 'human' | 'tiger'): THREE.CanvasTexture {
  return tex(`iris-${kind}`, 128, 64, (g, w, h) => {
    const look = {
      horse: { inner: '#5a3420', outer: '#2a160c', pupil: 0.55, ring: '#120a06' },
      human: { inner: '#8a7a3a', outer: '#4e3a22', pupil: 0.32, ring: '#20160e' },
      tiger: { inner: '#f6c44a', outer: '#d9871c', pupil: 0.36, ring: '#3a2008' },
    }[kind];
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, look.inner);
    grad.addColorStop(0.75, look.outer);
    grad.addColorStop(1, look.ring);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    // Radial streaks.
    const r = rng(kind.length * 7);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,240,200,0.18)' : 'rgba(0,0,0,0.16)';
      const x = r() * w;
      g.fillRect(x, h * look.pupil, 1 + r() * 2, h * (0.3 + r() * 0.6));
    }
    g.fillStyle = look.ring;
    g.fillRect(0, h * 0.9, w, h * 0.1);
    // The pupil, with a soft edge.
    const pg = g.createLinearGradient(0, 0, 0, h * look.pupil + 4);
    pg.addColorStop(0, '#060505');
    pg.addColorStop(0.85, '#0a0807');
    pg.addColorStop(1, 'rgba(10,8,7,0)');
    g.fillStyle = pg;
    g.fillRect(0, 0, w, h * look.pupil + 4);
  });
}

// ------------------------------------------------------------------ tiger

const ORANGE = '#e8892a';
const ORANGE_DEEP = '#c9661c';
const CREAM = '#fbf3e4';
const INK = '#1c1512';

/**
 * Tiger torso, cylindrical: u around the body (0.5 = the spine at the back, 0 / 1 = the middle
 * of the front), v up (0 = hips, 1 = shoulders). Stripes come from the spine round the sides
 * and taper out before the cream belly.
 */
export function tigerBodyTexture(): THREE.CanvasTexture {
  return tex(
    'tiger-body',
    512,
    512,
    (g, w, h) => {
      // Orange, deeper along the spine, cream belly at the front (u near 0 and 1).
      const across = g.createLinearGradient(0, 0, w, 0);
      across.addColorStop(0, CREAM);
      across.addColorStop(0.13, CREAM);
      across.addColorStop(0.22, ORANGE);
      across.addColorStop(0.5, ORANGE_DEEP);
      across.addColorStop(0.78, ORANGE);
      across.addColorStop(0.87, CREAM);
      across.addColorStop(1, CREAM);
      g.fillStyle = across;
      g.fillRect(0, 0, w, h);
      // Soft brushy variation.
      const r = rng(11);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = r() > 0.5 ? 'rgba(255,220,170,0.07)' : 'rgba(120,50,10,0.06)';
        g.beginPath();
        g.ellipse(r() * w, r() * h, 4 + r() * 10, 2 + r() * 4, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = INK;
      // Pairs of stripes from the spine (x = w/2) out to each side, wavy and forked.
      const rows = 9;
      for (let k = 0; k < rows; k++) {
        const y = h * (0.06 + (k / (rows - 1)) * 0.9) + (r() - 0.5) * 12;
        for (const side of [-1, 1]) {
          const len = w * (0.22 + r() * 0.1);
          const tilt = (r() - 0.3) * 40;
          const pts = wavy(w / 2 + side * 6, y, w / 2 + side * len, y + tilt, 5 + r() * 5, 1.5, r() * 6, 16);
          stroke(g, pts, 10 + r() * 7);
          // A short fork off some stripes.
          if (r() > 0.45) {
            const at = pts[Math.floor(pts.length * (0.45 + r() * 0.2))]!;
            stroke(g, wavy(at[0], at[1], at[0] + side * len * 0.35, at[1] + 14 + r() * 10, 3, 1, 0, 8), 7);
          }
        }
        // Small dashes between rows on the flanks.
        for (const side of [-1, 1]) {
          const x = w / 2 + side * w * (0.12 + r() * 0.14);
          stroke(g, wavy(x, y + 22, x + side * 30, y + 26, 2, 1, 0, 6), 5);
        }
      }
      // Wrap: copy the left half's seam region is unneeded (the seam is in the cream belly).
    },
    true,
  );
}

/**
 * Tiger head, spherical around the head's centre: u around (0.5 = the face, 0.75 = his right
 * side), v down from the crown (0) to the chin (1).
 */
export function tigerHeadTexture(): THREE.CanvasTexture {
  return tex('tiger-head', 512, 256, (g, w, h) => {
    g.fillStyle = ORANGE;
    g.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,220,170,0.08)' : 'rgba(120,50,10,0.06)';
      g.beginPath();
      g.ellipse(r() * w, r() * h, 3 + r() * 8, 2 + r() * 3, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    const cx = w / 2;
    // Cream: muzzle, chin and cheek ruffs (below the eyes), and patches above the eyes.
    g.fillStyle = CREAM;
    g.beginPath();
    g.ellipse(cx, h * 0.8, w * 0.2, h * 0.32, 0, 0, Math.PI * 2);
    g.fill();
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(cx + s * w * 0.15, h * 0.68, w * 0.1, h * 0.17, s * 0.3, 0, Math.PI * 2);
      g.fill();
      // Eyebrow patches.
      g.beginPath();
      g.ellipse(cx + s * w * 0.065, h * 0.36, w * 0.032, h * 0.035, s * -0.4, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = INK;
    // Forehead: a stack of short wavy bars over the brow, like a frown of stripes.
    for (let k = 0; k < 4; k++) {
      const y = h * (0.12 + k * 0.055);
      const half = w * (0.025 + k * 0.006);
      stroke(g, wavy(cx - half, y + 5, cx + half, y + 5, 2, 1, k, 8), 6 + k);
    }
    for (const s of [-1, 1]) {
      // Bars curving up from above the eyes towards the ears.
      for (let k = 0; k < 3; k++) stroke(g, wavy(cx + s * w * (0.04 + k * 0.012), h * (0.3 - k * 0.07), cx + s * w * (0.11 + k * 0.02), h * (0.22 - k * 0.07), 3, 1, k, 8), 7);
      // Cheek stripes reaching into the ruff.
      for (let k = 0; k < 3; k++) {
        const y = h * (0.5 + k * 0.08);
        stroke(g, wavy(cx + s * w * 0.3, y, cx + s * w * (0.16 + k * 0.01), y + 6, 4, 1, k, 10), 9 - k);
      }
      // Side of the head and back: longer stripes.
      for (let k = 0; k < 4; k++) {
        const x = cx + s * w * (0.32 + k * 0.045);
        stroke(g, wavy(x, h * 0.08, x + s * 10, h * 0.55, 6, 1.4, k, 12), 10);
      }
      // Black line at the eye's outer corner.
      stroke(g, wavy(cx + s * w * 0.1, h * 0.44, cx + s * w * 0.15, h * 0.47, 1, 1, 0, 6), 5);
    }
    // Back of the head.
    for (let k = 0; k < 5; k++) {
      const x = (k / 5) * w * 0.3 - w * 0.12;
      for (const off of [0, w]) stroke(g, wavy(off + x, h * 0.05, off + x + 8, h * 0.45, 5, 1, k, 10), 11);
    }
    // Whisker dots on the cream pads.
    g.fillStyle = '#3a2a22';
    for (const s of [-1, 1])
      for (let row = 0; row < 3; row++)
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.arc(cx + s * (w * 0.03 + k * 7), h * (0.66 + row * 0.035) + k * 1.5, 1.6, 0, Math.PI * 2);
          g.fill();
        }
  });
}

/** Tiger limbs: u around (0.5 = the outside of the limb), v along. Broken rings outside, cream inside. */
export function tigerLimbTexture(): THREE.CanvasTexture {
  return tex(
    'tiger-limb',
    256,
    256,
    (g, w, h) => {
      const across = g.createLinearGradient(0, 0, w, 0);
      across.addColorStop(0, CREAM);
      across.addColorStop(0.18, '#f3c58a');
      across.addColorStop(0.3, ORANGE);
      across.addColorStop(0.7, ORANGE);
      across.addColorStop(0.82, '#f3c58a');
      across.addColorStop(1, CREAM);
      g.fillStyle = across;
      g.fillRect(0, 0, w, h);
      g.fillStyle = INK;
      const r = rng(23);
      for (let k = 0; k < 6; k++) {
        const y = h * (0.1 + k * 0.15) + (r() - 0.5) * 8;
        stroke(g, wavy(w * 0.22, y + 6, w * 0.78, y - 4, 4, 1.2, r() * 6, 14), 11);
      }
    },
    true,
  );
}

/** Tiger tail: rings along it (v), a black tip. */
export function tigerTailTexture(): THREE.CanvasTexture {
  return tex(
    'tiger-tail',
    128,
    512,
    (g, w, h) => {
      g.fillStyle = ORANGE;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(251,243,228,0.7)';
      g.fillRect(0, 0, w * 0.18, h);
      g.fillRect(w * 0.82, 0, w * 0.18, h);
      g.fillStyle = INK;
      // The tip is at the top (v = 1).
      for (let k = 0; k < 7; k++) {
        const y = h * (0.17 + k * 0.105);
        const ww = 24 - k * 2.2;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * 0.08 + k) * 5);
        for (let x = w; x >= 0; x -= 8) g.lineTo(x, y + ww + Math.sin(x * 0.07 + k * 2) * 5);
        g.fill();
      }
      g.fillRect(0, 0, w, h * 0.12);
    },
    true,
  );
}

// ------------------------------------------------------------------ fabrics

/**
 * Hoss's nappy, cylindrical (u around: 0 / 1 the front, 0.5 the back; v up): soft quilting, a
 * pastel front panel printed with little horseshoes and stars, and the yellow wetness line.
 */
export function nappyTexture(): THREE.CanvasTexture {
  return tex(
    'nappy',
    512,
    256,
    (g, w, h) => {
      g.fillStyle = '#fbfaf6';
      g.fillRect(0, 0, w, h);
      // Diamond quilting.
      g.strokeStyle = 'rgba(150,160,185,0.28)';
      g.lineWidth = 2;
      for (let x = -h; x < w + h; x += 26) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + h, h);
        g.moveTo(x, h);
        g.lineTo(x + h, 0);
        g.stroke();
      }
      // Front panel (wraps the seam at u = 0).
      for (const x0 of [-w * 0.16, w * 0.84]) {
        g.fillStyle = '#d9ecfb';
        g.beginPath();
        g.roundRect(x0, h * 0.42, w * 0.32, h * 0.46, 18);
        g.fill();
        const r = rng(3);
        for (let i = 0; i < 16; i++) {
          const x = x0 + 14 + r() * (w * 0.32 - 28);
          const y = h * 0.47 + r() * h * 0.36;
          if (i % 2) {
            // Horseshoe.
            g.strokeStyle = '#f0a64a';
            g.lineWidth = 3.5;
            g.beginPath();
            g.arc(x, y, 6, Math.PI * 0.85, Math.PI * 2.15, true);
            g.stroke();
          } else {
            g.fillStyle = '#7fb2e5';
            g.beginPath();
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
              const rr = k % 2 ? 3 : 7;
              g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
            }
            g.fill();
          }
        }
      }
      // Wetness indicator down the middle of the front.
      for (const x of [0, w]) {
        g.fillStyle = '#f3d45a';
        g.fillRect(x - 3, h * 0.88, 6, h * 0.12);
        g.fillRect(x - 3, h * 0.25, 6, h * 0.17);
      }
    },
    true,
  );
}

/** Polo-shirt piqué: a fine waffle knit, near-white so the player's colour shows through. */
export function piqueTexture(): THREE.CanvasTexture {
  const t = tex(
    'pique',
    128,
    128,
    (g, w, h) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4)
        for (let x = (y / 4) % 2 ? 2 : 0; x < w; x += 4) {
          g.fillStyle = 'rgba(0,0,0,0.09)';
          g.fillRect(x, y, 2, 2);
        }
    },
    true,
  );
  t.repeat.set(8, 8);
  return t;
}

/** Rib knit (collars, cuffs, waistbands): fine vertical ribs. */
export function ribTexture(): THREE.CanvasTexture {
  const t = tex(
    'rib',
    64,
    16,
    (g, w, h) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.16)';
      for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 1.5, h);
    },
    true,
  );
  t.repeat.set(6, 1);
  return t;
}

/** Terry cloth (sweatbands): little loops of thread. */
export function terryTexture(): THREE.CanvasTexture {
  const t = tex(
    'terry',
    128,
    64,
    (g, w, h) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, w, h);
      const r = rng(9);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.5)';
        g.beginPath();
        g.arc(r() * w, r() * h, 0.8 + r() * 1.4, 0, Math.PI * 2);
        g.fill();
      }
      // A woven stripe along each edge.
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.fillRect(0, 4, w, 5);
      g.fillRect(0, h - 9, w, 5);
    },
    true,
  );
  t.repeat.set(4, 1);
  return t;
}
