// Builds hard-edged pixel masks from text or an uploaded image.
export function buildMask(s, image) {
  const { w, h } = s, c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d', { willReadFrequently: true });
  if (image) {
    const k = Math.min(w / image.width, h / image.height), iw = image.width * k, ih = image.height * k;
    g.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);
  } else {
    g.font = `${s.bold ? 'bold ' : ''}${s.size}px "${s.font}"`;
    g.letterSpacing = `${s.spacing}px`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.fillText(s.text, w / 2 + s.spacing / 2, h / 2);
  }
  const a = g.getImageData(0, 0, w, h).data;
  const inside = Uint8Array.from({ length: w * h }, (_, i) => a[i * 4 + 3] > 127 ? 1 : 0);
  const N4 = (i) => [i % w ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w];
  const isIn = (i) => i >= 0 && i < w * h && inside[i];
  const edge = (i) => inside[i] && N4(i).some((n) => !isIn(n));

  // Walk each contour so chases can travel along it (s = position, len = contour length).
  const info = new Map();
  for (let start = 0; start < w * h; start++) {
    if (!edge(start) || info.has(start)) continue;
    const path = [];
    for (let i = start; i !== undefined;) {
      path.push(i); info.set(i, null);
      const x = i % w;
      i = [-w, 1, w, -1, -w + 1, w + 1, w - 1, -w - 1]
        .filter((d) => { const nx = x + ((d + w + 1) % w) - 1; return nx >= 0 && nx < w; })
        .map((d) => i + d).find((n) => n >= 0 && n < w * h && edge(n) && !info.has(n));
    }
    path.forEach((i, n) => info.set(i, { s: n, len: path.length }));
  }
  // Grow the border inward to the chosen width.
  let front = [...info.keys()];
  for (let d = 1; d < s.borderPx; d++) {
    const next = [];
    for (const i of front) for (const n of N4(i)) if (isIn(n) && !info.has(n)) { info.set(n, info.get(i)); next.push(n); }
    front = next;
  }
  const border = [], fill = [];
  for (let i = 0; i < w * h; i++) {
    if (!inside[i]) continue;
    const x = i % w, y = (i / w) | 0, p = { i, x, y, u: x / w, v: y / h, s: 0, len: 1, ...info.get(i) };
    if (s.mode !== 'fill' && info.has(i)) border.push(p);
    else if (s.mode !== 'border') fill.push(p);
  }
  return { border, fill };
}
