// Public GitHub data of one account: its repositories and its contribution calendar. No key is needed.
// Servers share their address with others, so GitHub's API can refuse (60 requests an hour per address): the
// repositories put forward on the public profile page are then used. The optional GITHUB_TOKEN secret avoids that.
const get = async (url, headers = {}) => {
  const r = await fetch(url, { headers: { 'user-agent': 'profile-card', ...headers }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw Object.assign(new Error('github'), { status: r.status });
  return r;
};
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };
const plain = (html) => html.replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, e) => ENT[e]).replace(/\s+/g, ' ').trim();
const count = (s) => Math.round(parseFloat(s.replace(/,/g, '')) * (/k$/i.test(s) ? 1e3 : 1)) || 0; // "1,234" or "17.6k"

async function reposFromApi(login, token) {
  const url = `https://api.github.com/users/${login}/repos?per_page=100&sort=pushed`;
  const accept = { accept: 'application/vnd.github+json' };
  const r = await get(url, token ? { ...accept, authorization: 'Bearer ' + token } : accept)
    .catch((e) => { if (token && e.status === 401) return get(url, accept); throw e; }); // expired token
  return (await r.json()).filter((x) => !x.private).map((x) => ({
    name: String(x.name).slice(0, 100), desc: String(x.description || '').slice(0, 200), url: `https://github.com/${x.full_name}`,
    lang: String(x.language || '').slice(0, 40), stars: x.stargazers_count || 0, fork: !!x.fork, at: String(x.pushed_at || '').slice(0, 10),
  }));
}
export function parsePinned(html) {
  return html.split('pinned-item-list-item-content').slice(1).map((b) => {
    const link = /href="\/([\w-]+\/([\w.-]+))"/.exec(b);
    return link && {
      name: link[2], desc: plain(/pinned-item-desc[^>]*>([\s\S]*?)<\/p>/.exec(b)?.[1] || '').slice(0, 200), url: `https://github.com/${link[1]}`,
      lang: plain(/programmingLanguage">([^<]*)/.exec(b)?.[1] || ''), stars: count(/aria-label="stars?"[\s\S]*?<\/svg>\s*([\d.,]+k?)/i.exec(b)?.[1] || '0'), fork: /Forked from/.test(b), at: '',
    };
  }).filter(Boolean);
}
// One digit (0 to 4) and one number per day, from the oldest to today.
export function parseCalendar(html) {
  const numbers = new Map([...html.matchAll(/<tool-tip[^>]* for="([^"]+)"[^>]*>\s*([\d,]+) contribution/g)].map((m) => [m[1], count(m[2])]));
  const days = [...html.matchAll(/<td[^>]*data-date="[^>]*>/g)].map(([td]) => ({
    date: /data-date="(\d{4}-\d\d-\d\d)"/.exec(td)?.[1] || '', level: /data-level="([0-4])"/.exec(td)?.[1] || '0', n: numbers.get(/ id="([^"]+)"/.exec(td)?.[1]) || 0,
  })).filter((d) => d.date).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!days.length) return null;
  const total = count(/([\d,]+)\s+contributions?\s+in the last year/.exec(html)?.[1] || '0') || days.reduce((n, d) => n + d.n, 0);
  return { total, from: days[0].date, levels: days.map((d) => d.level).join(''), counts: days.map((d) => d.n) };
}

// repos or graph is null when that part could not be read; pinned: only the repositories of the profile page.
export async function githubData(login, token = '') {
  const [repos, graph] = await Promise.allSettled([
    reposFromApi(login, token), get(`https://github.com/users/${login}/contributions`).then((r) => r.text()).then(parseCalendar),
  ]);
  const out = { user: login, repos: repos.value || null, graph: graph.value || null, pinned: false };
  if (!out.repos && repos.reason?.status !== 404) {
    const list = await get(`https://github.com/${login}`).then((r) => r.text()).then(parsePinned).catch(() => []);
    if (list.length) Object.assign(out, { repos: list, pinned: true });
  }
  if (!out.repos && !out.graph) throw Object.assign(new Error('github'), { status: repos.reason?.status || 0 });
  return out;
}
