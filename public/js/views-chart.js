// The views curve of the dashboard: a smooth line that passes through every day and never dips below zero.
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 5, 10].map((k) => k * p).find((k) => k >= v - 1e-9); };
// Monotone cubic curve (Fritsch and Carlson): no bump between two days that the numbers do not show.
export function curvePath(pts) {
  const n = pts.length; const s = []; const m = [];
  for (let i = 0; i < n - 1; i++) s.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : (s[i - 1] + s[i]) / 2);
  for (let i = 0; i < n - 1; i++) { if (!s[i]) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / s[i]; const b = m[i + 1] / s[i]; const q = a * a + b * b; if (q > 9) { m[i] = (3 * a * s[i]) / Math.sqrt(q); m[i + 1] = (3 * b * s[i]) / Math.sqrt(q); } }
  const f = (v) => +v.toFixed(3); let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) { const h = (pts[i + 1][0] - pts[i][0]) / 3; d += `C${f(pts[i][0] + h)} ${f(pts[i][1] + m[i] * h)} ${f(pts[i + 1][0] - h)} ${f(pts[i + 1][1] - m[i + 1] * h)} ${f(pts[i + 1][0])} ${f(pts[i + 1][1])}`; }
  return d;
}
// days: [{ day, n }] · label: name of the chart · date(day) and num(n): text
export function chartHtml(days, { label, date, num }) {
  const max = Math.max(1, ...days.map((d) => d.n)); const step = Math.max(1, nice(max / 4)); const top = Math.ceil(max / step) * step;
  const x = (i) => (i / (days.length - 1)) * 100; const y = (n) => 100 - (n / top) * 100; const line = curvePath(days.map((d, i) => [x(i), y(d.n)]));
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step); const every = Math.ceil((days.length - 1) / 6); const dates = days.map((d, i) => i).filter((i) => (days.length - 1 - i) % every === 0);
  return `<div class="chart"><div class="chart-y" aria-hidden="true">${ticks.map((t) => `<span style="bottom:${(t / top) * 100}%">${num(t)}</span>`).join('')}</div>
    <div class="chart-plot" data-chart tabindex="0" role="img" aria-label="${label}">${ticks.map((t) => `<i class="chart-grid" style="bottom:${(t / top) * 100}%"></i>`).join('')}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="chart-area" d="${line}L100 100L0 100Z"/><path class="chart-line" d="${line}"/></svg>
      <div class="chart-at" hidden><i></i><b></b><span></span></div></div>
    <div class="chart-x" aria-hidden="true">${dates.map((i, k) => `<span${(dates.length - 1 - k) % 2 ? ' class="alt"' : ''} style="inset-inline-start:${x(i)}%">${date(days[i].day)}</span>`).join('')}</div></div>`;
}
// Shows the day under the mouse, the finger or the arrow keys.
export function wireChart(plot, days, { date, num }) {
  if (!plot) return;
  const at = plot.querySelector('.chart-at'); const [bar, dot, tip] = at.children; const path = plot.querySelector('.chart-line'); let now = -1;
  const nums = [...path.getAttribute('d').matchAll(/-?[\d.]+ (-?[\d.]+)(?=C|$)/g)].map((m) => +m[1]);
  const show = (i) => { now = Math.max(0, Math.min(days.length - 1, i)); const x = (now / (days.length - 1)) * 100; at.hidden = false; bar.style.left = dot.style.left = `${x}%`; dot.style.top = `${nums[now]}%`; tip.textContent = `${date(days[now].day)} : ${num(days[now].n)}`; tip.style.left = `clamp(0px, calc(${x}% - ${tip.offsetWidth / 2}px), calc(100% - ${tip.offsetWidth}px))`; };
  const hide = () => { at.hidden = true; now = -1; };
  const move = (e) => { const r = plot.getBoundingClientRect(); show(Math.round(((e.clientX - r.left) / r.width) * (days.length - 1))); };
  plot.addEventListener('pointermove', move); plot.addEventListener('pointerdown', move); plot.addEventListener('pointerleave', hide); plot.addEventListener('blur', hide);
  plot.addEventListener('focus', () => { if (now < 0 && plot.matches(':focus-visible')) show(days.length - 1); });
  plot.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1, Home: -999, End: 999 }[e.key]; if (!k || e.altKey) return; e.preventDefault(); show((now < 0 ? days.length - 1 : now) + k); });
}
