// Discord: sign-in (OAuth2, "identify" only) and live presence.
// Sign-in reads the account once (name, public badges, server tag); the access is given back at once and no token is
// kept. Nitro is not among them: Discord only tells it to approved partners (scope identify.premium). Presence comes from Lanyard (lanyard.rest), which sees the status of people who join its server.
const API = 'https://discord.com/api/v10';
const LANYARD = 'https://api.lanyard.rest/v1/users/';
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const flake = (v) => /^\d{15,22}$/.test(String(v || ''));

// { text, guild, badge } of the server tag shown next to the name on Discord.
export function serverTag(g) {
  if (!g?.tag || g.identity_enabled === false || !flake(g.identity_guild_id)) return { text: '', guild: '', badge: '' };
  return { text: text(g.tag, 8), guild: String(g.identity_guild_id), badge: /^[0-9a-f_]{8,40}$/.test(g.badge || '') ? g.badge : '' };
}
export const account = (u) => ({ id: flake(u.id) ? String(u.id) : '', name: text(u.global_name || u.display_name || u.username, 40), flags: Number.isSafeInteger(u.public_flags) && u.public_flags > 0 ? u.public_flags : 0, tag: serverTag(u.primary_guild) });

export function loginUrl(env, url, state) {
  const q = new URLSearchParams({ response_type: 'code', client_id: env.DISCORD_CLIENT_ID, scope: 'identify', redirect_uri: `${url.origin}/api/discord/callback`, state });
  return `https://discord.com/oauth2/authorize?${q}`;
}
export async function readAccount(env, url, code) {
  const post = (path, body) => fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: 'Basic ' + btoa(`${env.DISCORD_CLIENT_ID}:${env.DISCORD_CLIENT_SECRET}`) }, body: new URLSearchParams(body), signal: AbortSignal.timeout(8000) });
  const r = await post('/oauth2/token', { grant_type: 'authorization_code', code, redirect_uri: `${url.origin}/api/discord/callback` });
  if (!r.ok) throw Object.assign(new Error('discord token'), { status: r.status });
  const { access_token: token } = await r.json();
  const me = await fetch(API + '/users/@me', { headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(8000) });
  await post('/oauth2/token/revoke', { token, token_type_hint: 'access_token' }).catch(() => {});
  if (!me.ok) throw Object.assign(new Error('discord user'), { status: me.status });
  return account(await me.json());
}

// Pictures of activities: only Discord's and Spotify's own servers.
function picture(a) {
  const v = String(a.assets?.large_image || a.assets?.small_image || '');
  if (/^spotify:[0-9a-f]{40}$/.test(v)) return `https://i.scdn.co/image/${v.slice(8)}`;
  if (/^mp:[\w./:%?=&~+-]+$/.test(v)) return `https://media.discordapp.net/${v.slice(3)}`;
  if (/^\d{15,22}$/.test(v) && flake(a.application_id)) return `https://cdn.discordapp.com/app-assets/${a.application_id}/${v}.png?size=128`;
  return '';
}
const KIND = { 0: 'game', 1: 'stream', 2: 'music', 3: 'watch', 5: 'game' };
export function presence(d) {
  const list = (Array.isArray(d.activities) ? d.activities : []).slice(0, 8); const out = [];
  // The custom status (type 4) is a note, not an activity: it is left out.
  for (const a of list) {
    if (!KIND[a.type] || !a.name) continue;
    const time = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
    out.push({ kind: KIND[a.type], name: text(a.name, 80), details: text(a.details, 120), state: text(a.type === 2 ? String(a.state || '').replaceAll('; ', ', ') : a.state, 120), image: picture(a), app: [a.application_id, a.official_game_id].find(flake) || '', start: time(a.timestamps?.start), end: time(a.timestamps?.end) });
  }
  return { status: ['online', 'idle', 'dnd'].includes(d.discord_status) ? d.discord_status : 'offline', activities: out.slice(0, 3), ...account(d.discord_user || {}) };
}
// The official icon of a game: most games send no picture with their activity.
export async function readIcon(app) {
  const r = await fetch(`${API}/applications/${app}/rpc`, { signal: AbortSignal.timeout(5000) });
  if (r.status === 404) return '';
  if (!r.ok) throw Object.assign(new Error('discord icon'), { status: r.status });
  const { icon } = await r.json();
  return /^(a_)?[0-9a-f]{32}$/.test(icon || '') ? `https://cdn.discordapp.com/app-icons/${app}/${icon}.png?size=128` : '';
}
// null: this person has not joined Lanyard's server. icon(app): gives the icon of a game.
export async function readPresence(id, icon) {
  const r = await fetch(LANYARD + id, { headers: { 'user-agent': 'profile-card' }, signal: AbortSignal.timeout(6000) });
  if (r.status === 404) return null;
  if (!r.ok) throw Object.assign(new Error('lanyard'), { status: r.status });
  const j = await r.json();
  if (!j.success) return null;
  const d = presence(j.data);
  await Promise.all(d.activities.map(async (a) => { if (!a.image && a.app) a.image = await icon(a.app).catch(() => ''); delete a.app; }));
  return d;
}
