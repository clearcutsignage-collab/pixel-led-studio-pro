// Records the raw canvas at native resolution. The grid is a separate element, so it is never captured.
export async function record({ canvas, render, duration, fps, format, loop, onProgress }) {
  const types = format === 'mp4' ? ['video/mp4;codecs=avc1', 'video/mp4'] : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mimeType = types.find((m) => MediaRecorder.isTypeSupported(m));
  if (!mimeType) throw new Error(`This browser cannot record ${format.toUpperCase()}. Choose the other format.`);
  const stream = canvas.captureStream(0), [track] = stream.getVideoTracks();
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 16e6 }), chunks = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  const stopped = new Promise((res, rej) => { rec.onstop = res; rec.onerror = () => rej(new Error('Recording failed.')); });
  const total = Math.round(duration * fps), fade = Math.min(1, duration / 4);
  render(0); rec.start();
  const start = performance.now();
  for (let n = 0; n < total; n++) {
    const t = n / fps;
    // Loop: blend the tail into the frames that lead up to t = 0.
    const k = loop ? Math.max(0, (t - (duration - fade)) / fade) : 0;
    render(t, k, t - duration);
    (track.requestFrame ? track : stream).requestFrame?.();
    onProgress((n + 1) / total, t);
    await new Promise((r) => setTimeout(r, Math.max(0, start + ((n + 1) * 1000) / fps - performance.now())));
  }
  rec.stop(); await stopped; track.stop();
  download(new Blob(chunks, { type: mimeType }), `pixel-led_${canvas.width}x${canvas.height}_${fps}fps.${format}`);
}
export function download(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
