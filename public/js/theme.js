// Light/dark theme shared by the password page and the dashboard (same switch as the portfolio).
// Loaded synchronously in <head> so the page never flashes the wrong theme.
(() => {
  const root = document.documentElement;
  const saved = (() => { try { return localStorage.getItem('theme'); } catch { return null; } })();
  root.dataset.i18n = 'wait'; // the page appears once it is in the right language (i18n.js), or after 1.5 s
  setTimeout(() => { delete root.dataset.i18n; }, 1500);
  root.dataset.theme = saved === 'light' || saved === 'dark' ? saved : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; // first visit: the system's theme
  // ---------------- colours and icon chosen by the owner (dashboard › Settings › Dashboard) ----------------
  // A copy is kept in this browser, so that the sign-in page matches and nothing flashes.
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const lum = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const mix = (a, b, t) => { const x = rgb(a); const y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const valid = (c) => /^#[0-9a-f]{6}$/i.test(c || '');
  let own = {}; try { own = JSON.parse(localStorage.getItem('crm')) || {}; } catch {}
  function paint() {
    const dark = root.dataset.theme === 'dark'; const back = dark ? '#262c38' : '#e3e8f1'; const to = dark ? '#ffffff' : '#000000';
    // The chosen colour, darkened or lightened just enough to be read on this theme.
    const readable = (c) => { let k = c; for (let t = 0; t <= 1 && ratio(k, back) < 4.6; t += 0.04) k = mix(c, to, t); return k; };
    const on = (c) => (ratio('#ffffff', c) >= ratio('#101a33', c) ? '#ffffff' : '#101a33');
    const set = (name, c) => { if (c) root.style.setProperty(name, c); else root.style.removeProperty(name); };
    const a = valid(own.a) && readable(own.a); const b = valid(own.b) && readable(own.b);
    set('--accent', a); set('--accent-2', a && mix(a, to, 0.16)); set('--on-accent', a && on(a)); set('--second', b); set('--on-second', b && on(b));
  }
  function icon() {
    const link = document.querySelector('link[rel="icon"]'); if (!link) return;
    const key = /^[a-z0-9]{20}\.(png|jpg|webp|gif)$/.test(own.icon || '') ? own.icon : '';
    link.removeAttribute('type'); link.href = key ? `/m/${key}` : '/favicon.svg';
    document.querySelectorAll('.mark, .logo').forEach((el) => { el.dataset.text ??= el.textContent; el.classList.toggle('has-icon', !!key); if (key) el.innerHTML = `<img src="/m/${key}" alt="">`; else el.textContent = el.dataset.text; });
  }
  window.cardLook = (next) => { own = { icon: next.icon, a: next.a, b: next.b }; try { localStorage.setItem('crm', JSON.stringify(own)); } catch {} paint(); icon(); };
  paint(); icon();
  document.addEventListener('DOMContentLoaded', icon);
  const sync = (btn) => {
    const dark = root.dataset.theme === 'dark';
    btn.setAttribute('aria-pressed', String(dark));
    btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  };
  const SUN = '<svg class="theme-sun" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>';
  const MOON = '<svg class="theme-moon" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M20.8 15.2A9 9 0 0 1 8.8 3.2a9 9 0 1 0 12 12Z"/></svg>';
  document.addEventListener('DOMContentLoaded', () => {
    for (const btn of document.querySelectorAll('.theme-toggle')) {
      btn.innerHTML = `${SUN}${MOON}<span class="theme-thumb" aria-hidden="true"></span>`;
      sync(btn);
      btn.addEventListener('click', () => {
        root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem('theme', root.dataset.theme); } catch {}
        document.querySelectorAll('.theme-toggle').forEach(sync);
        paint();
      });
    }
  });
})();
