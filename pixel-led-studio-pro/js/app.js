import { buildMask } from './mask.js';
import { EFFECTS, paintLayer, loadScript } from './effects.js';
import { framesAt, totalDuration } from './timeline.js';
import { record, download } from './exporter.js';

const $ = (q) => document.querySelector(q);
const layer = (fx, ...colors) => ({ fx, speed: 1, scale: 1, dir: 'forward', bright: 1, colors });
let state = {
  w: 128, h: 64, text: 'OPEN', font: 'Arial Black', size: 36, spacing: 2, bold: true, mask: null,
  mode: 'dual', borderPx: 1, trans: 0.5,
  border: layer('chase', '#ffffff', '#00aaff'), fill: layer('gradient', '#ff0040', '#ffb000', '#8000ff'),
  programs: [],
  script: "ctx.fillStyle = colors[0];\nconst x = (t * 40) % w;\nctx.fillRect(x, 0, 8, h);",
};
const canvas = $('#led'), g = canvas.getContext('2d');
let image = null, mask, cache = new Map(), busy = false, past = [], future = [], saved;

const say = (msg) => { $('#status').textContent = msg; };
const loadImage = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read that mask image.')); i.src = src; });

function maskFor(borderPx, mode) {
  const key = `${borderPx}${mode}`;
  if (!cache.has(key)) cache.set(key, buildMask({ ...state, borderPx, mode }, image));
  return cache.get(key);
}
function lookPixels(look, t) {
  const img = g.createImageData(state.w, state.h), d = img.data;
  for (let i = 3; i < d.length; i += 4) d[i] = 255; // opaque pure black = LED off
  mask = maskFor(state.borderPx, state.mode);
  paintLayer(d, mask.fill, look.fill, t, state.w, state.h);
  paintLayer(d, mask.border, look.border, t, state.w, state.h);
  return img;
}
const mix = (a, b, k) => { for (let i = 0; i < a.data.length; i++) a.data[i] += (b.data[i] - a.data[i]) * k; return a; };
function frame(t, sequence) {
  if (!sequence || !state.programs.length) return lookPixels(state, t);
  const [a, b] = framesAt(state.programs, t, state.trans);
  const img = lookPixels(a.look, t);
  return b ? mix(img, lookPixels(b.look, t), b.weight) : img;
}

async function refresh() {
  image = state.mask ? await loadImage(state.mask) : null;
  cache = new Map();
  canvas.width = state.w; canvas.height = state.h;
  const box = $('#stage'), k = Math.max(1, Math.floor(Math.min((box.clientWidth - 32) / state.w, (box.clientHeight - 60) / state.h))) ;
  canvas.style.width = `${state.w * k}px`; canvas.style.height = `${state.h * k}px`;
  $('#gridlay').style.backgroundSize = `${k}px ${k}px`;
  $('#gridlay').hidden = !$('#grid').checked || k < 3;
}
const get = (path) => path.split('.').reduce((o, k) => o[k], state);
function syncUI() {
  buildLayers();
  document.querySelectorAll('[data-k]').forEach((el) => { el[el.type === 'checkbox' ? 'checked' : 'value'] = get(el.dataset.k); });
  $('#script').value = state.script;
  $('#queue').innerHTML = state.programs.map((p, i) => `<li>${p.border.fx} / ${p.fill.fx}, ${p.dur}s
    <button data-act="edit" data-i="${i}">Edit</button><button data-act="up" data-i="${i}">Up</button><button data-act="del" data-i="${i}">Remove</button></li>`).join('');
}
function buildLayers() {
  const opts = (list) => list.map((v) => `<option>${v}</option>`).join('');
  const range = (k, label, min, max) => `<label>${label}<input type="range" data-k="${k}" min="${min}" max="${max}" step="0.05"></label>`;
  $('#layers').innerHTML = ['border', 'fill'].map((n) => `<h2>${n === 'border' ? 'Outer border' : 'Inner fill'}</h2>
    <label>Effect<select data-k="${n}.fx">${opts([...Object.keys(EFFECTS), 'custom'])}</select></label>
    <label>Direction<select data-k="${n}.dir">${opts(['forward', 'reverse', 'down', 'up'])}</select></label>
    ${range(`${n}.speed`, 'Speed', 0, 4)}${range(`${n}.scale`, 'Scale', 0.25, 4)}${range(`${n}.bright`, 'Brightness', 0, 1)}
    <div>${state[n].colors.map((_, i) => `<input type="color" aria-label="Color ${i + 1}" data-k="${n}.colors.${i}">`).join('')}
    <button data-color="${n}" data-d="1">Add color</button><button data-color="${n}" data-d="-1">Remove</button></div>`).join('');
}

// History: snapshot after every committed change.
function commit() {
  const now = JSON.stringify(state);
  if (now === saved) return;
  past.push(saved); if (past.length > 50) past.shift();
  saved = now; future = [];
}
async function restore(json) {
  state = JSON.parse(json); saved = json;
  try { loadScript(state.script); } catch (e) { say(`Script error: ${e.message}`); }
  syncUI(); await refresh();
}
const undo = () => past.length && (future.push(saved), restore(past.pop()));
const redo = () => future.length && (past.push(saved), restore(future.pop()));

document.addEventListener('input', (e) => {
  const path = e.target.dataset.k; if (!path) return;
  const keys = path.split('.'), last = keys.pop(), obj = keys.reduce((o, k) => o[k], state), el = e.target;
  let v = el.type === 'checkbox' ? el.checked : ['number', 'range'].includes(el.type) ? Number(el.value) : el.value;
  if (last === 'w' || last === 'h') v = Math.max(8, Math.min(1920, Math.round(v) || 8));
  obj[last] = v;
  if (keys.length === 0) refresh();
});
document.addEventListener('change', (e) => { if (e.target.dataset.k) commit(); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.toggle) { $(`#${b.dataset.toggle}`).classList.toggle('closed'); refresh(); }
  if (b.dataset.color) {
    const c = state[b.dataset.color].colors;
    if (b.dataset.d === '1' && c.length < 6) c.push('#00ff66'); else if (b.dataset.d === '-1' && c.length > 1) c.pop();
    syncUI(); commit();
  }
  if (b.dataset.act) {
    const i = Number(b.dataset.i), list = state.programs;
    if (b.dataset.act === 'del') list.splice(i, 1);
    if (b.dataset.act === 'up' && i) [list[i - 1], list[i]] = [list[i], list[i - 1]];
    if (b.dataset.act === 'edit') Object.assign(state, structuredClone({ border: list[i].border, fill: list[i].fill }));
    syncUI(); commit();
  }
});
$('#add').onclick = () => {
  state.programs.push({ dur: Math.max(1, Number($('#pdur').value) || 5), ...structuredClone({ border: state.border, fill: state.fill }) });
  syncUI(); commit();
};
$('#preset').onchange = (e) => {
  if (!e.target.value) return;
  [state.w, state.h] = e.target.value.split('x').map(Number);
  state.size = Math.round(state.h * 0.56);
  syncUI(); refresh(); commit();
};
$('#grid').onchange = refresh;
$('#apply').onclick = () => {
  try { loadScript($('#script').value); state.script = $('#script').value; commit(); say('Script applied.'); }
  catch (e) { say(`Script error: ${e.message}`); }
};
$('#maskfile').onchange = (e) => {
  const file = e.target.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = async () => { state.mask = r.result; await refresh(); commit(); };
  r.readAsDataURL(file); e.target.value = '';
};
$('#clearmask').onclick = () => { state.mask = null; refresh(); commit(); };
$('#undo').onclick = undo; $('#redo').onclick = redo;
$('#save').onclick = () => download(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), 'led-project.json');
$('#load').onchange = async (e) => {
  const file = e.target.files[0]; if (!file) return;
  e.target.value = '';
  try {
    const data = JSON.parse(await file.text());
    if (!data.border || !data.fill || !data.w) throw new Error('not a Pixel LED Studio project');
    if (data.script !== state.script && !confirm('This project contains a custom script. Load and run it only if you trust the file. Continue?')) return;
    await restore(JSON.stringify({ ...state, ...data })); past = []; future = [];
  } catch (err) { say(`Could not load: ${err.message}`); }
};
$('#export').onclick = async () => {
  if (busy) return;
  const seq = $('#xmode').value === 'seq';
  if (seq && !state.programs.length) return say('Add at least one program first.');
  const duration = seq ? totalDuration(state.programs) : Math.max(3, Math.min(60, Number($('#xdur').value) || 10));
  busy = true; $('main').inert = $('header').inert = true;
  try {
    await record({
      canvas, duration, fps: Number($('#fps').value), format: $('#format').value, loop: $('#loop').checked,
      render: (t, k = 0, from = 0) => { const img = frame(t, seq); g.putImageData(k ? mix(img, frame(from, seq), k) : img, 0, 0); },
      onProgress: (p, t) => { $('#bar').value = p; say(`Recording ${t.toFixed(1)}s of ${duration}s. Keep this tab visible.`); },
    });
    say('Video downloaded.');
  } catch (e) { say(e.message); }
  busy = false; $('main').inert = $('header').inert = false;
};
window.addEventListener('resize', () => !busy && refresh());

const t0 = performance.now();
function tick(now) {
  if (!busy && mask !== null) g.putImageData(frame(Math.max(0, now - t0) / 1000, $('#playseq').checked), 0, 0);
  requestAnimationFrame(tick);
}
saved = JSON.stringify(state);
restore(saved).then(() => requestAnimationFrame(tick));
