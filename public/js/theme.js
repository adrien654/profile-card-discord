// Light/dark theme shared by the password page and the dashboard (same switch as the portfolio).
// Loaded synchronously in <head> so the page never flashes the wrong theme.
(() => {
  const root = document.documentElement;
  const saved = (() => { try { return localStorage.getItem('theme'); } catch { return null; } })();
  root.dataset.i18n = 'wait'; // the page appears once it is in the right language (i18n.js), or after 1.5 s
  setTimeout(() => { delete root.dataset.i18n; }, 1500);
  root.dataset.theme = saved === 'light' ? 'light' : 'dark'; // dark until the light theme is chosen
  // ---------------- background, second colour and icon chosen by the owner (dashboard › Settings › Dashboard) ----------------
  // A copy is kept in this browser, so that the sign-in page matches and nothing flashes.
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const lum = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const mix = (a, b, t) => { const x = rgb(a); const y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const valid = (c) => /^#[0-9a-f]{6}$/i.test(c || '');
  const isDark = (c) => lum(c) < 0.18;
  let own = {}; try { own = JSON.parse(localStorage.getItem('crm')) || {}; } catch {}
  // Every surface and text of the dashboard, worked out from one background. A middle tone is pushed a little further
  // away from its text, so that everything stays readable.
  function palette(c) {
    const dark = isDark(c); const to = dark ? '#ffffff' : '#000000'; const away = dark ? '#000000' : '#ffffff';
    let bg = c; for (let t = 0; t <= 1 && ratio(to, bg) < (dark ? 12 : 14); t += 0.03) bg = mix(c, away, t);
    const s = (k) => mix(bg, to, k); const s3 = s(dark ? 0.1 : 0.085);
    const read = (k) => { let v = s(k); for (let t = k; t <= 1 && ratio(v, s3) < 4.6; t += 0.03) v = s(t); return v; };
    return {
      bg, side: dark ? mix(bg, '#000000', 0.22) : s(0.035), surface: dark ? s(0.03) : mix(bg, '#ffffff', 0.6), 'surface-2': s(dark ? 0.05 : 0.035), 'surface-3': s3,
      edge: s(dark ? 0.09 : 0.11), 'edge-2': s(dark ? 0.21 : 0.23), text: s(0.91), muted: read(0.64), faint: read(0.54), track: s(dark ? 0.26 : 0.32),
    };
  }
  const PAGE = { bg: 'page-bg', surface: 'card-bg', text: 'text-main', muted: 'text-muted', 'edge-2': 'line' }; // the same colours on the sign-in page
  function paint() {
    const dark = root.dataset.theme === 'dark'; const to = dark ? '#ffffff' : '#000000';
    const set = (name, c) => { if (c) root.style.setProperty('--' + name, c); else root.style.removeProperty('--' + name); };
    // The chosen background goes with the theme it belongs to; the sun / moon button still switches to the other one.
    const p = palette(valid(own.bg) && isDark(own.bg) === dark ? own.bg : dark ? '#171a20' : '#ffffff');
    const mine = valid(own.bg) && isDark(own.bg) === dark;
    for (const k of Object.keys(p)) { set(k, mine && p[k]); if (PAGE[k]) set(PAGE[k], mine && p[k]); }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.bg);
    // The second colour, darkened or lightened just enough to be read. White, black and greys simply take the colour of the text.
    let a = valid(own.accent) ? own.accent : '';
    if (a && ratio(a, p['surface-3']) < 4.6) { const [lo, , hi] = rgb(a).sort((x, y) => x - y); if (hi - lo < 24) a = ''; else for (let t = 0; t <= 1 && ratio(a, p['surface-3']) < 4.6; t += 0.04) a = mix(own.accent, to, t); }
    set('accent', a); set('accent-2', a && (ratio(a, to) < 1.35 ? mix(a, p.bg, 0.14) : mix(a, to, 0.18))); set('on-accent', a && (ratio('#ffffff', a) >= ratio('#14171d', a) ? '#ffffff' : '#14171d'));
  }
  function icon() {
    const link = document.querySelector('link[rel="icon"]'); if (!link) return;
    const key = /^[a-z0-9]{20}\.(png|jpg|webp|gif)$/.test(own.icon || '') ? own.icon : '';
    link.removeAttribute('type'); link.href = key ? `/m/${key}` : '/favicon.svg';
    document.querySelectorAll('.mark, .logo').forEach((el) => { el.dataset.text ??= el.textContent; el.classList.toggle('has-icon', !!key); if (key) el.innerHTML = `<img src="/m/${key}" alt="">`; else el.textContent = el.dataset.text; });
  }
  const setTheme = (name) => { root.dataset.theme = name; try { localStorage.setItem('theme', name); } catch {} document.querySelectorAll('.theme-toggle').forEach(sync); };
  window.cardLook = (next) => {
    const moved = 'bg' in own && next.bg !== own.bg;
    own = { icon: next.icon, accent: next.accent, bg: next.bg }; try { localStorage.setItem('crm', JSON.stringify(own)); } catch {}
    if (moved) setTheme(!next.bg || isDark(next.bg) ? 'dark' : 'light');
    paint(); icon();
  };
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
        setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
        paint();
      });
    }
  });
})();
