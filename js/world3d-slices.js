// V_87: long work in slices. The world is built by generators that `yield` between steps, so the opening screen
// keeps moving and no single task freezes the page. A yielded number is how far the work is (0 to 1).

/** All at once (tests). */
export function runNow(work) {
  let r = work.next();
  while (!r.done) r = work.next();
  return r.value;
}

/** Let the browser draw and answer, then go on. Not a frame callback: those stop in a hidden tab. */
export function nextTask() {
  return new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => { port1.close(); done(); };
    port2.postMessage(0);
  });
}

/** Up to `ms` of work at a time. */
export async function runSliced(work, { ms = 24, onProgress = null, rest = nextTask, now = () => performance.now() } = {}) {
  let from = now();
  for (;;) {
    const r = work.next();
    if (r.done) return r.value;
    if (typeof r.value === 'number') onProgress?.(r.value);
    if (now() - from < ms) continue;
    await rest();
    from = now();
  }
}
