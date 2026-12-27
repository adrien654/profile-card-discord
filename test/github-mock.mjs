// Fake GitHub for the tests, loaded before the server (node --import): nothing leaves the computer.
const day = (i) => new Date(Date.UTC(2026, 0, 4) + i * 864e5).toISOString().slice(0, 10);
export const calendar = (n) => `<h2>\n 1,205\n contributions\n in the last year</h2><table>${Array.from({ length: n }, (_, i) => `<td tabindex="0" data-date="${day(i)}" id="day-${i}" data-level="${i % 5}" class="ContributionCalendar-day"></td>\n<tool-tip id="t${i}" for="day-${i}" popover="manual">${i % 5 ? `${i === 1 ? '1,200' : i} contribution${i === 1 ? '' : 's'}` : 'No contributions'} on January 4th.</tool-tip>`).join('')}</table>`;
export const pinned = '<div class="pinned-item-list-item-content"><a data-x="{&quot;a&quot;:1}" href="/octo-test/showcase" class="Link"><span>showcase</span></a><p class="pinned-item-desc color-fg-muted">\n One &amp; two <b>&lt;three&gt;</b>\n</p><span itemprop="programmingLanguage">Rust</span><svg aria-label="stars" role="img"><path d="M8"/></svg>\n 1.2k\n</div>';
const repo = (name, stars, at, more = {}) => ({ name, full_name: 'octo-test/' + name, description: 'Project ' + name, language: 'Rust', stargazers_count: stars, fork: false, private: false, pushed_at: at + 'T10:00:00Z', ...more });
export const repos = [repo('fresh', 1, '2026-12-01'), repo('famous', 90, '2026-01-01'), repo('medium', 9, '2026-06-01'), repo('copy', 500, '2026-05-01', { fork: true }), repo('secret', 7, '2026-05-01', { private: true })];

const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input?.url || input);
  if (!/^https:\/\/(api\.)?github\.com\//.test(url)) return real(input, init);
  const user = /github\.com\/(?:users\/)?([\w-]+)/.exec(url)[1];
  if (user === 'unknown') return new Response('', { status: 404 });
  if (user === 'broken') return new Response('', { status: 500 });
  if (url.startsWith('https://api.')) return user === 'limited' ? new Response('', { status: 403 }) : Response.json(repos);
  if (url.endsWith('/contributions')) return user === 'organisation' ? new Response('', { status: 404 }) : new Response(calendar(300));
  return new Response(pinned);
};
