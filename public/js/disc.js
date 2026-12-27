// Simple player: a record that really turns, with the album cover on its label, or the cover alone.
export const deckHtml = (view, inner, attrs = '') => (view === 'vinyl'
  ? `<div class="pf-disc"><div class="pf-disc-r"><span class="pf-disc-l" ${attrs}>${inner}</span></div></div>`
  : `<div class="pf-big" ${attrs}>${inner}</div>`);

// Starts and stops the record like a real one: 33⅓ turns a minute (200° a second), with a short run-up.
// Returns turn(true or false).
export function record(box) {
  const el = box?.querySelector('.pf-disc-r');
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  let on = false; let rate = 0; let angle = 0; let last = 0; let raf = 0;
  const step = (t) => {
    const dt = last ? Math.min(100, t - last) : 0; last = t;
    rate = on ? Math.min(1, rate + dt / 700) : Math.max(0, rate - dt / 900);
    angle = (angle + rate * dt * 0.2) % 360;
    el.style.rotate = `${angle.toFixed(2)}deg`;
    raf = (on || rate) && el.isConnected ? requestAnimationFrame(step) : 0;
    if (!raf) last = 0;
  };
  return (next) => { on = next; if (on && !raf) raf = requestAnimationFrame(step); };
}
