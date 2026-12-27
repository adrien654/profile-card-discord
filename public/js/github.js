// GitHub block: contribution calendar and repositories of the linked account, read by the server (/api/github).
import { pickRepos } from './schema.js';
import { svg, APPS, LINK_ICONS, UI } from './icons.js';
import { tr, lang } from './i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const REL = 'noopener noreferrer';
const nf = (n) => new Intl.NumberFormat(lang(), { notation: n >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n);
// Language colours used by GitHub.
const COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', HTML: '#e34c26', CSS: '#663399', SCSS: '#c6538c', Java: '#b07219', C: '#555555',
  'C++': '#f34b7d', 'C#': '#178600', Go: '#00ADD8', Rust: '#dea584', PHP: '#4F5D95', Ruby: '#701516', Swift: '#F05138', Kotlin: '#A97BFF', Dart: '#00B4AB',
  Shell: '#89e051', PowerShell: '#012456', Lua: '#000080', Vue: '#41b883', Svelte: '#ff3e00', Astro: '#ff5a03', 'Jupyter Notebook': '#DA5B0B', R: '#198CE7',
  Haskell: '#5e5086', Elixir: '#6e4a7e', Scala: '#c22d40', Zig: '#ec915c', Nix: '#7e7eff', Dockerfile: '#384d54', Makefile: '#427819', GDScript: '#355570',
};

const contributions = (n) => tr(n ? `Contributions: ${nf(n)}` : 'No contributions');
const year = (n) => tr(`Contributions in the last year: ${nf(n)}`);

// Weeks are columns, days are rows starting on Sunday, as on GitHub.
const STEP = 13;
function calendarHtml(g) {
  const from = new Date(g.from + 'T00:00:00Z');
  const lead = from.getUTCDay();
  const cols = Math.ceil((lead + g.levels.length) / 7);
  const cells = [...g.levels].map((l, i) => `<rect class="l${l}" data-d="${i}" x="${Math.floor((lead + i) / 7) * STEP}" y="${((lead + i) % 7) * STEP}" width="10" height="10" rx="2"/>`).join('');
  const month = new Intl.DateTimeFormat(lang(), { month: 'short', timeZone: 'UTC' });
  const months = []; let last = -1; let col = -9;
  for (let c = 0; c < cols - 1; c++) {
    const d = new Date(+from + (c * 7 - lead + 6) * 864e5); // last day of the week
    const m = d.getUTCMonth();
    // One month out of two is left out when the calendar is narrow (class alt, see profile.css).
    if (m !== last && c - col >= 3) { months.push(`<span${months.length % 2 ? ' class="alt"' : ''} style="left:${((c / cols) * 100).toFixed(2)}%">${esc(month.format(d))}</span>`); col = c; }
    last = m;
  }
  return `<div class="pf-gh-cal"><div class="pf-gh-months" aria-hidden="true">${months.join('')}</div>
    <svg viewBox="0 0 ${cols * STEP - 3} ${7 * STEP - 3}" role="img" aria-label="${esc(year(g.total))}">${cells}</svg>
    <p class="pf-gh-cap" aria-hidden="true"><span data-gh-cap>${esc(year(g.total))}</span><span class="pf-gh-key">${esc(tr('Less'))}${[0, 1, 2, 3, 4].map((l) => `<i class="l${l}"></i>`).join('')}${esc(tr('More'))}</span></p></div>`;
}
const repoHtml = (r) => `<li><a href="${esc(r.url)}" target="_blank" rel="${REL}"><span class="pf-gh-t"><b>${esc(r.name)}</b>${r.desc ? `<small>${esc(r.desc)}</small>` : ''}</span>
  <span class="pf-gh-m">${r.lang ? `<span><i style="background:${COLORS[r.lang] || '#8b949e'}"></i>${esc(r.lang)}</span>` : ''}${r.stars ? `<span aria-label="${esc(tr(`Stars: ${nf(r.stars)}`))}">${svg(LINK_ICONS.star)}${nf(r.stars)}</span>` : ''}</span></a></li>`;

// Answers kept for the page's lifetime: the dashboard preview redraws the card at every change.
const memo = new Map();
export function loadGithub(user, all) {
  const k = `${user.toLowerCase()}${all ? '?all=1' : ''}`;
  if (!memo.has(k)) {
    const entry = { data: null };
    entry.ready = fetch(`/api/github/${k}`).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.error || 'GitHub is not responding right now.'), { status: r.status });
      return (entry.data = j);
    }).catch((e) => { memo.delete(k); throw e; });
    memo.set(k, entry);
  }
  return memo.get(k);
}

export function mountGithub(box, gh, signal, preview) {
  const wide = box.dataset.ghBox === 'wide';
  const head = `<div class="pf-gh-head">${svg(APPS.github)}<strong>${esc(gh.user)}</strong>
    <a href="https://github.com/${esc(gh.user)}" target="_blank" rel="${REL}" aria-label="${esc(tr('Open on GitHub'))} : ${esc(gh.user)}" data-tip="${esc(tr('Open on GitHub'))}">${svg(UI.external)}</a></div>`;
  const wrap = (body, cls = '') => { box.innerHTML = `<div class="pf-gh gh-${gh.color}${wide ? ' wide' : ''}${cls}">${head}${body}</div>`; };
  const draw = (j) => {
    if (signal.aborted) return;
    const g = gh.graph && j.graph;
    const repos = !gh.repos ? [] : preview ? pickRepos(j.repos || [], gh) : j.repos || [];
    wrap(`${g ? calendarHtml(g) : ''}${repos.length ? `<ul class="pf-gh-list">${repos.map(repoHtml).join('')}</ul>` : ''}`);
    if (!g) return;
    // The caption names the day under the mouse or the finger.
    const cap = box.querySelector('[data-gh-cap]');
    const day = new Intl.DateTimeFormat(lang(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    const cal = box.querySelector('.pf-gh-cal svg');
    cal.addEventListener('pointerover', (e) => {
      const i = e.target.dataset?.d;
      cap.textContent = i === undefined ? year(g.total) : `${contributions(g.counts[i])} · ${day.format(new Date(Date.parse(g.from) + i * 864e5))}`;
    }, { signal });
    cal.addEventListener('pointerleave', () => { cap.textContent = year(g.total); }, { signal });
  };
  const entry = loadGithub(gh.user, preview);
  if (entry.data) { draw(entry.data); return; }
  wrap(`${gh.graph ? '<div class="pf-gh-wait cal"></div>' : ''}${gh.repos ? '<div class="pf-gh-wait"></div>'.repeat(Math.min(gh.max, wide ? 12 : 4)) : ''}`, ' is-loading');
  entry.ready.then(draw).catch(() => { if (!signal.aborted) wrap(''); }); // no answer: the link to the profile stays
}
