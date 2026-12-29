// Program queue: decides which looks are on screen at time t.
export const totalDuration = (list) => list.reduce((a, p) => a + p.dur, 0);

/** Returns [{look, weight}]; two entries during a crossfade into the next program. */
export function framesAt(list, t, trans) {
  const total = totalDuration(list);
  let x = ((t % total) + total) % total, i = 0;
  while (x >= list[i].dur) x -= list[i++].dur;
  const p = list[i], f = Math.min(trans, p.dur), left = p.dur - x;
  if (list.length < 2 || left >= f) return [{ look: p, weight: 1 }];
  const k = left / f, next = list[(i + 1) % list.length];
  return [{ look: p, weight: k }, { look: next, weight: 1 - k }];
}
