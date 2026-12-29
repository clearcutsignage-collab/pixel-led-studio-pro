// Procedural effects. Each is a pure function of pixel + time, so export is repeatable.
const mod = (a, n) => ((a % n) + n) % n;
const hash = (a, b = 0) => mod(Math.sin(a * 127.1 + b * 311.7) * 43758.5453, 1);
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const dim = (c, k) => c.map((v) => v * Math.max(0, Math.min(1, k)));
// Cyclic palette lookup, k in turns.
const pal = (cols, k) => {
  const p = mod(k, 1) * cols.length, i = Math.floor(p), f = p - i, a = cols[i % cols.length], b = cols[(i + 1) % cols.length];
  return a.map((v, n) => v + (b[n] - v) * f);
};
const wave = (x) => 0.5 + 0.5 * Math.sin(x * Math.PI * 2);
const tail = (c, head, n) => { const d = mod(head - c.s, c.len); return d < n ? 1 - d / n : 0; };

// c: {x,y,u,v,s,len,a (axis 0..1),t,z (scale),cols}
export const EFFECTS = {
  solid: (c) => c.cols[0],
  gradient: (c) => pal(c.cols, c.a * c.z - c.t * 0.25),
  breathing: (c) => dim(c.cols[0], wave(c.t * 0.5)),
  strobe: (c) => dim(c.cols[0], mod(c.t * 4, 1) < 0.4 ? 1 : 0),
  smoothFade: (c) => pal(c.cols, c.t * 0.25),
  chase: (c) => dim(c.cols[0], mod(c.t * 30 - c.s, c.len) < 2 * c.z ? 1 : 0),
  doubleDot: (c) => { const h = c.t * 30; return mod(h - c.s, c.len / 2) < 2 * c.z ? pal(c.cols, mod(h - c.s, c.len) < c.len / 2 ? 0 : 1 / c.cols.length) : [0, 0, 0]; },
  cometTail: (c) => dim(c.cols[0], tail(c, c.t * 30, 16 * c.z)),
  collision: (c) => { const n = 10 * c.z, a = tail(c, c.t * 30, n), d = mod(c.s - (c.len - c.t * 30), c.len), b = d < n ? 1 - d / n : 0; return a > b ? dim(c.cols[0], a) : dim(c.cols[1 % c.cols.length], b); },
  marchingAnts: (c) => mod(c.s - c.t * 12, 6 * c.z) < 3 * c.z ? c.cols[0] : [0, 0, 0],
  marquee: (c) => { const k = Math.floor(mod(c.s / (2 * c.z) - Math.floor(c.t * 8), 3)); return k ? dim(c.cols[1 % c.cols.length], 0.15) : c.cols[0]; },
  fire: (c) => { const n = noise(c.x / (5 * c.z), c.y / (5 * c.z) + c.t * 4), k = n * 0.9 + c.v - 0.35; return [255 * Math.min(1, k * 1.8), 200 * Math.max(0, k - 0.35), 120 * Math.max(0, k - 0.85)]; },
  waterRipple: (c) => pal(c.cols, wave(Math.hypot(c.x - 20, c.y - 10) / (12 * c.z) - c.t) * 0.6),
  aurora: (c) => dim(pal(c.cols, noise(c.u * 3 / c.z + c.t * 0.3, c.v * 2)), 0.25 + noise(c.u * 6 / c.z, c.v * 3 - c.t * 0.5)),
  galaxy: (c) => { const h = hash(c.x, c.y); return h > 0.94 ? dim([255, 255, 255], wave(c.t + h * 17)) : dim(pal(c.cols, noise(c.x / (20 * c.z) + c.t * 0.2, c.y / (20 * c.z))), 0.35); },
  matrix: (c) => { const n = 20 * c.z, d = mod(c.t * (8 + hash(c.x) * 14) + hash(c.x, 1) * 60 - c.y, n + 8); return d < 1 ? [200, 255, 200] : dim([0, 255, 70], d < n ? 1 - d / n : 0); },
  rainbowSpiral: (c) => hsv(Math.atan2(c.v - 0.5, c.u - 0.5) / 6.283 + Math.hypot(c.u - 0.5, c.v - 0.5) * c.z - c.t * 0.4),
  plasma: (c) => hsv((Math.sin(c.x / (8 * c.z) + c.t) + Math.sin(c.y / (6 * c.z) - c.t * 1.3) + Math.sin((c.x + c.y) / (10 * c.z))) / 4),
  lightning: (c) => { const f = Math.floor(c.t * 10), bolt = noise(c.y / (4 * c.z), f * 7.3); return hash(f) > 0.55 && Math.abs(c.u - bolt) < 0.04 ? [255, 255, 255] : dim(c.cols[0], noise(c.x / 3, c.y / 3 + f * 9) > 0.8 ? 0.8 : 0.05); },
  equalizer: (c) => { const b = Math.floor(c.x / (4 * c.z)), h = 0.15 + 0.85 * noise(b * 3.1, c.t * 5); return 1 - c.v < h ? pal(c.cols, (1 - c.v) * 0.66) : [0, 0, 0]; },
  scanner: (c) => dim(c.cols[0], 1 - Math.abs(c.a - (1 - Math.abs(mod(c.t * 0.6, 2) - 1))) * 8 / c.z),
};
function hsv(h) { return [5, 3, 1].map((n) => { const k = mod(n + h * 6, 6); return 255 * (1 - Math.max(0, Math.min(k, 4 - k, 1))); }); }

// Plugin slot: the user's snippet draws on a canvas, which is then clipped by the mask.
let custom = null;
export function loadScript(code) { custom = new Function('ctx', 'w', 'h', 't', 'colors', code); }

const scratch = document.createElement('canvas'), sg = scratch.getContext('2d', { willReadFrequently: true });
export function paintLayer(out, pixels, cfg, t, w, h) {
  if (!pixels.length) return;
  const time = t * cfg.speed, cols = cfg.colors.map(hex);
  let img;
  if (cfg.fx === 'custom') {
    scratch.width = w; scratch.height = h;
    sg.save(); try { custom?.(sg, w, h, time, cfg.colors); } catch (e) { console.warn(e); } sg.restore();
    img = sg.getImageData(0, 0, w, h).data;
  }
  for (const p of pixels) {
    let rgb;
    if (img) { const k = img[p.i * 4 + 3] / 255; rgb = [0, 1, 2].map((n) => img[p.i * 4 + n] * k); }
    else {
      const rev = cfg.dir === 'reverse' || cfg.dir === 'up';
      const axis = cfg.dir === 'down' || cfg.dir === 'up' ? p.v : p.u;
      const along = p.len - 1 - p.s;
      rgb = EFFECTS[cfg.fx]({ ...p, s: rev ? along : p.s, a: rev ? 1 - axis : axis, t: time, z: cfg.scale, cols });
    }
    for (let n = 0; n < 3; n++) out[p.i * 4 + n] = rgb[n] * cfg.bright;
  }
}
