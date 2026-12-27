// Discord account (sign-in, badges, tag, status) and whole Spotify playlist. Run: npm test
import { ID, ALONE, live, calls } from './discord-mock.mjs';
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { presence, serverTag, readAccount, loginUrl } from '../src/discord.js';
import { sanitizeProfile, parseSpotifyTracks, parseDiscordId, discordAge, discordLevels, DISCORD_STEPS } from '../public/js/schema.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(path.join(os.tmpdir(), 'card-discord-'));
const PORT = 40000 + (process.pid % 9000);
const B = `http://localhost:${PORT}`;
let server; let cookie = ''; let who = '';
const get = async (url, own) => { const r = await fetch(B + url, { headers: own ? { cookie } : {}, redirect: 'manual' }); const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {} return { status: r.status, text, json, to: r.headers.get('location'), set: r.headers.getSetCookie() }; };
const edit = async (fn) => {
  const { profile } = (await get('/api/me', true)).json; fn(profile);
  const r = await fetch(B + '/api/profile', { method: 'PUT', headers: { origin: B, cookie }, body: JSON.stringify({ profile }) });
  assert.equal(r.status, 200); return (await r.json()).profile;
};
const item = (p, k) => p.card.items.find((i) => i.k === k);

before(async () => {
  const mock = pathToFileURL(path.join(root, 'test/discord-mock.mjs')).href;
  server = spawn(process.execPath, ['--import', mock, path.join(root, 'dev/server.mjs')], { env: { ...process.env, PORT: String(PORT), DEV_DATA_DIR: dir, OWNER_PASSWORD: 'test-password', HASH_SALT: 'salt', DISCORD_CLIENT_ID: '123', DISCORD_CLIENT_SECRET: 'test-secret', SPOTIFY_CLIENT_ID: 'id', SPOTIFY_CLIENT_SECRET: 'secret' }, stdio: ['ignore', 'pipe', 'ignore'] });
  await once(server.stdout, 'data');
  const r = await fetch(B + '/api/auth/login', { method: 'POST', headers: { origin: B }, body: JSON.stringify({ password: 'test-password' }) });
  cookie = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  who = (await get('/api/me', true)).json.user.username;
});
after(async () => { server.kill(); await once(server, 'exit'); rmSync(dir, { recursive: true, force: true }); });

test('Discord: user ID and account age', () => {
  for (const s of [ID, ` ${ID} `, `https://discord.com/users/${ID}`]) assert.equal(parseDiscordId(s), ID);
  for (const s of ['', 'nova', '123', ID + ID, 'https://discord.gg/abc', null]) assert.equal(parseDiscordId(s), '');
  assert.equal(discordAge(ID), 10); // account from 2015
  const recent = String((BigInt(Date.now() - 400 * 864e5 - 1420070400000) << 22n)); assert.equal(discordAge(recent), 1); assert.equal(discordAge(''), 0);
});

test('Discord: checked data, place of the new elements', () => {
  const d = sanitizeProfile({ discord: { id: 'x" onload', name: 'N'.repeat(90), flags: -4, nitro: 9, tag: { text: 'MUCHTOOLONG', guild: '1', badge: '../x' }, levels: { time: 99, nitro: -1, boost: '3', other: 5 } } }).discord;
  assert.deepEqual([d.id, d.name.length, d.flags, d.nitro, d.tag], ['', 40, 0, 3, { text: '', guild: '', badge: '' }]);
  assert.deepEqual(d.levels, { nitro: 0, boost: 3, gift: 0, time: DISCORD_STEPS.time.length, variety: 0, stream: 0 });
  // card saved before version 1.6
  const keys = sanitizeProfile({ card: { items: [{ k: 'avatar', on: true }, { k: 'badges', on: true }, { k: 'bio', on: false }, { k: 'github', on: true }] } }).card.items.map((i) => i.k);
  assert.equal(keys.indexOf('discord'), keys.indexOf('badges') + 1); assert.equal(keys.indexOf('activity'), keys.indexOf('bio') + 1);
});

test('Discord: Nitro and boosts move up with time', () => {
  const ago = (months, days = 0) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - months); d.setUTCDate(1 + days); return d.toISOString().slice(0, 10); };
  const lv = (nitro, boost, levels = {}) => { const d = sanitizeProfile({ discord: { since: { nitro, boost }, levels } }).discord; const l = discordLevels(d); return [l.nitro, l.boost]; };
  assert.deepEqual(lv(ago(0), ago(0)), [0, 1]); assert.deepEqual(lv(ago(1), ago(2)), [1, 2]); assert.deepEqual(lv(ago(24), ago(24)), [5, 9]); assert.deepEqual(lv(ago(100), ago(100)), [8, 9]);
  assert.deepEqual(lv('', '', { nitro: 3, boost: 4 }), [3, 4]); // levels chosen before dates existed
  for (const bad of ['2031-01-01', '1999-01-01', '2024-13-40', 'yesterday', '"><b>', 5]) assert.equal(sanitizeProfile({ discord: { since: { nitro: bad } } }).discord.since.nitro, '');
});

test('Discord: status, activities and safe pictures', () => {
  const d = presence(live());
  assert.deepEqual([d.status, d.name, d.flags, d.tag.text], ['dnd', 'Nova', 4194368, 'TEST']);
  assert.ok(!JSON.stringify(d).includes('A test')); // the custom status is not an activity
  assert.deepEqual(d.activities.map((a) => [a.kind, a.name, a.state, a.image]), [['game', 'Made-up game', 'In a team', 'https://cdn.discordapp.com/app-assets/356875221078245376/356875221078245377.png?size=160'], ['music', 'Spotify', 'One, Two', `https://i.scdn.co/image/${'ab'.repeat(20)}`]]);
  for (const large_image of ['mp:"><script>', 'https://elsewhere.test/x.png', 'spotify:../../x', '12']) assert.equal(presence({ activities: [{ type: 0, name: 'x', application_id: ID, assets: { large_image } }] }).activities[0].image, '');
  assert.equal(presence({ activities: [{ type: 0, name: 'x', assets: { large_image: 'mp:external/a_b/https/site.test/i.png' } }] }).activities[0].image, 'https://media.discordapp.net/external/a_b/https/site.test/i.png');
  assert.equal(serverTag({ tag: 'ABCD', identity_enabled: false, identity_guild_id: ID }).text, '');
});

test('Discord: account read, access given back at once', async () => {
  const env = { DISCORD_CLIENT_ID: '123', DISCORD_CLIENT_SECRET: 'test-secret' }; const url = new URL('https://card.test/api/discord/callback');
  const u = new URL(loginUrl(env, url, 'state')); assert.deepEqual([u.host, u.searchParams.get('scope'), u.searchParams.get('redirect_uri'), u.searchParams.get('state')], ['discord.com', 'identify', 'https://card.test/api/discord/callback', 'state']); assert.ok(!u.href.includes('secret'));
  const a = await readAccount(env, url, 'good'); assert.deepEqual([a.id, a.flags, a.tag.text, 'nitro' in a], [ID, 4194368, 'TEST', false]); // Discord keeps Nitro for its partners
  assert.ok(calls.includes('https://discord.com/api/v10/oauth2/token/revoke')); // no access kept
  await assert.rejects(readAccount(env, url, 'bad'), { status: 400 });
});

test('Discord: sign-in kept for the owner and protected', async () => {
  assert.equal((await get('/api/discord/login')).to, '/admin'); assert.equal((await get('/api/discord/callback?code=good&state=x')).to, '/admin');
  const go = await get('/api/discord/login', true); const state = new URL(go.to).searchParams.get('state'); const own = cookie;
  assert.match(go.set[0], /HttpOnly; SameSite=Lax; Max-Age=600/);
  const back = async (q, c = `${own}; ${go.set[0].split(';')[0]}`) => { cookie = c; const r = await get('/api/discord/callback?' + q, true); cookie = own; return r.to; };
  assert.equal(await back(`code=good&state=${state}`, own), '/dashboard?discord=expired#discord'); // without the cookie
  assert.equal(await back('code=good&state=other'), '/dashboard?discord=expired#discord');
  assert.equal(await back(`error=access_denied&state=${state}`), '/dashboard?discord=refused#discord');
  assert.equal(await back(`code=bad&state=${state}`), '/dashboard?discord=failed#discord');
  assert.equal((await get('/api/me', true)).json.profile.discord.id, '');
  assert.equal(await back(`code=good&state=${state}`), '/dashboard?discord=ok#discord');
  const { discord } = (await get('/api/me', true)).json.profile;
  assert.deepEqual([discord.id, discord.name, discord.flags, discord.tag.text], [ID, 'Nova', 4194368, 'TEST']);
});

test('Discord: what visitors receive', async () => {
  await edit((p) => { p.discord.id = ID; p.discord.levels.time = 4; p.discord.since.nitro = '2020-02-03'; });
  assert.ok(!(await get('/')).text.includes('2020-02-03')); assert.equal((await get('/api/public/' + who)).json.profile.discord.levels.nitro, 8); // the date stays on the server
  const page = await get('/'); assert.ok(!page.text.includes(ID) && !page.text.includes('Nova')); // the user ID stays on the server
  const pub = (await get('/api/public/' + who)).json.profile.discord; assert.deepEqual([pub.on, pub.id, pub.age, pub.levels.time, pub.tag.text], [true, '', 10, 4, 'TEST']);
  let d = (await get('/api/discord')).json; assert.deepEqual([d.status, d.tag.text, d.activities.length, 'id' in d, 'name' in d, d.flags], ['dnd', 'TEST', 2, false, false, 4194368]);
  // badges and tag changed on Discord: the card follows by itself, nothing else is touched
  await edit((p) => { p.discord.flags = 0; p.discord.tag = { text: '', guild: '', badge: '' }; p.bio = 'untouched'; }); await get('/api/discord'); await new Promise((r) => setTimeout(r, 100));
  const kept = (await get('/api/me', true)).json.profile; assert.deepEqual([kept.discord.flags, kept.discord.tag.text, kept.discord.levels.time, kept.bio], [4194368, 'TEST', 4, 'untouched']);
  await edit((p) => { p.discord.status = false; p.discord.tagOn = false; item(p, 'activity').on = false; item(p, 'discord').on = false; });
  assert.deepEqual((await get('/api/discord')).json, { off: true });
  const hidden = (await get('/api/public/' + who)).json.profile.discord; assert.deepEqual([hidden.flags, hidden.nitro, hidden.levels.time, hidden.tag.text], [0, 0, 0, '']);
  await edit((p) => { item(p, 'activity').on = true; }); d = (await get('/api/discord')).json; assert.deepEqual([d.status, d.tag, d.activities.length], ['', null, 2]);
  assert.equal((await get('/api/discord?all')).status, 404); assert.equal((await get('/api/discord?all', true)).json.status, 'dnd');
  assert.equal((await get('/api/discord/account/' + ID)).status, 401); assert.deepEqual((await get('/api/discord/account/' + ALONE, true)).json, { off: true });
  await edit((p) => { p.discord.id = ''; }); assert.deepEqual((await get('/api/discord')).json, { off: true }); assert.equal((await get('/api/public/' + who)).json.profile.discord.on, undefined);
});

test('Spotify: the whole playlist, or its 30 public tracks if the API refuses', async () => {
  const id = 'A'.repeat(22); await edit((p) => { p.spotify = { type: 'playlist', id, compact: false, view: 'vinyl' }; });
  const all = (await get('/api/spotify/playlist/' + id)).json; assert.deepEqual([all.tracks.length, all.total, all.tracks.at(-1).title, new Set(all.tracks.map((t) => t.id)).size], [75, 75, 'Track 75', 75]);
  const no = 'R'.repeat(22); const few = (await get('/api/spotify/playlist/' + no, true)).json; assert.deepEqual([few.source, few.refused, few.tracks.length, few.total], ['pages', 403, 30, 35]);
  assert.equal((await get('/api/me', true)).json.profile.spotify.view, 'vinyl');
  // tracks pasted by the owner
  const ids = Array.from({ length: 35 }, (_, i) => String(i + 1).padStart(22, 'T')); const text = ids.map((x) => `https://open.spotify.com/track/${x}`).join('\n');
  assert.deepEqual(parseSpotifyTracks(text + '\n' + text + ' spotify:track:court'), ids);
  assert.equal((await get('/api/spotify/tracks?ids=' + ids[34])).status, 404); assert.equal((await get('/api/spotify/tracks?ids=../x', true)).status, 400); assert.equal((await get('/api/spotify/tracks?ids=' + ids.slice(0, 31), true)).status, 400);
  await edit((p) => { p.spotify = { type: 'playlist', id: no, tracks: ids }; }); assert.deepEqual((await get('/api/public/' + who)).json.profile.spotify.tracks, ids);
  const rest = (await get('/api/spotify/tracks?ids=' + ids.slice(30))).json; assert.deepEqual(rest.tracks.map((x) => x.title), ['Track 31', 'Track 32', 'Track 33', 'Track 34', 'Track 35']);
  assert.equal((await get('/api/spotify/tracks?ids=' + 'X'.repeat(22))).status, 404);
});
