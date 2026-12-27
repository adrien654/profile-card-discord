// Discord: sign-in (OAuth2, "identify" only) and live presence.
// Sign-in reads the account once (name, public badges, Nitro, server tag); the access is given back at once and no
// token is kept. Presence comes from Lanyard (lanyard.rest), which sees the status of people who join its server.
const API = 'https://discord.com/api/v10';
const LANYARD = 'https://api.lanyard.rest/v1/users/';
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const flake = (v) => /^\d{15,22}$/.test(String(v || ''));

// { text, guild, badge } of the server tag shown next to the name on Discord.
export function serverTag(g) {
  if (!g?.tag || g.identity_enabled === false || !flake(g.identity_guild_id)) return { text: '', guild: '', badge: '' };
  return { text: text(g.tag, 8), guild: String(g.identity_guild_id), badge: /^[0-9a-f_]{8,40}$/.test(g.badge || '') ? g.badge : '' };
}
export const account = (u) => ({ id: flake(u.id) ? String(u.id) : '', name: text(u.global_name || u.display_name || u.username, 40), flags: Number(u.public_flags) || 0, tag: serverTag(u.primary_guild) });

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
  const u = await me.json();
  return { ...account(u), nitro: [0, 1, 2, 3].includes(u.premium_type) ? u.premium_type : 0 };
}

// Pictures of activities: only Discord's and Spotify's own servers.
function picture(a) {
  const v = String(a.assets?.large_image || a.assets?.small_image || '');
  if (/^spotify:[0-9a-f]{40}$/.test(v)) return `https://i.scdn.co/image/${v.slice(8)}`;
  if (/^mp:[\w./:%?=&~+-]+$/.test(v)) return `https://media.discordapp.net/${v.slice(3)}`;
  if (/^\d{15,22}$/.test(v) && flake(a.application_id)) return `https://cdn.discordapp.com/app-assets/${a.application_id}/${v}.png?size=160`;
  return '';
}
const KIND = { 0: 'game', 1: 'stream', 2: 'music', 3: 'watch', 5: 'game' };
export function presence(d) {
  const list = (Array.isArray(d.activities) ? d.activities : []).slice(0, 8); const out = [];
  const custom = list.find((a) => a.type === 4);
  const note = custom && { text: text(custom.state, 128), emoji: custom.emoji?.id && flake(custom.emoji.id) ? '' : text(custom.emoji?.name, 8), image: flake(custom.emoji?.id) ? `https://cdn.discordapp.com/emojis/${custom.emoji.id}.webp?size=44` : '' };
  for (const a of list) {
    if (!KIND[a.type] || !a.name) continue;
    const time = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
    out.push({ kind: KIND[a.type], name: text(a.name, 80), details: text(a.details, 120), state: text(a.type === 2 ? String(a.state || '').replaceAll('; ', ', ') : a.state, 120), image: picture(a), start: time(a.timestamps?.start), end: time(a.timestamps?.end) });
  }
  return { status: ['online', 'idle', 'dnd'].includes(d.discord_status) ? d.discord_status : 'offline', note: note && (note.text || note.emoji || note.image) ? note : null, activities: out.slice(0, 3), ...account(d.discord_user || {}) };
}
// null: this person has not joined Lanyard's server.
export async function readPresence(id) {
  const r = await fetch(LANYARD + id, { headers: { 'user-agent': 'profile-card' }, signal: AbortSignal.timeout(6000) });
  if (r.status === 404) return null;
  if (!r.ok) throw Object.assign(new Error('lanyard'), { status: r.status });
  const j = await r.json();
  return j.success ? presence(j.data) : null;
}
