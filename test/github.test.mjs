// Linked GitHub account: reading the data, choosing projects, what visitors receive. Run: npm test
import './github-mock.mjs';
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { githubData } from '../src/github.js';
import { defaultProfile, parseGithub, pickRepos, sanitizeProfile } from '../public/js/schema.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(path.join(os.tmpdir(), 'card-github-'));
const PORT = 50000 + (process.pid % 9000);
const B = `http://localhost:${PORT}`;
let server; let cookie = '';
const get = async (url, own) => { const r = await fetch(B + url, { headers: own ? { cookie } : {} }); return { status: r.status, json: await r.json().catch(() => null) }; };
const link = async (github, on = true) => {
  const { profile } = (await get('/api/me', true)).json;
  Object.assign(profile.github, github); profile.card.items.find((i) => i.k === 'github').on = on;
  const r = await fetch(B + '/api/profile', { method: 'PUT', headers: { origin: B, cookie }, body: JSON.stringify({ profile }) });
  assert.equal(r.status, 200);
};
const names = (r) => r.json.repos.map((x) => x.name);

before(async () => {
  const mock = pathToFileURL(path.join(root, 'test/github-mock.mjs')).href;
  server = spawn(process.execPath, ['--import', mock, path.join(root, 'dev/server.mjs')], { env: { ...process.env, PORT: String(PORT), DEV_DATA_DIR: dir, OWNER_PASSWORD: 'a-test-password', HASH_SALT: 'salt' }, stdio: ['ignore', 'pipe', 'ignore'] });
  await once(server.stdout, 'data');
  const r = await fetch(B + '/api/auth/login', { method: 'POST', headers: { origin: B }, body: JSON.stringify({ password: 'a-test-password' }) });
  cookie = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
});
after(async () => { server.kill(); await once(server, 'exit'); rmSync(dir, { recursive: true, force: true }); });

test('GitHub: accepted or refused account names', () => {
  for (const s of ['octo-test', '@octo-test', 'https://github.com/octo-test', 'github.com/octo-test/project?tab=x']) assert.equal(parseGithub(s), 'octo-test', s);
  for (const s of ['', 'two words', '-x', '../etc', 'a'.repeat(40), 'https://example.test/octo', null]) assert.equal(parseGithub(s), '', String(s));
});

test('GitHub: projects and calendar', async () => {
  const d = await githubData('octo-test');
  assert.deepEqual(d.repos.map((r) => r.name), ['fresh', 'famous', 'medium', 'copy']); // never a private project
  assert.deepEqual([d.graph.from, d.graph.levels.length, d.graph.levels.slice(0, 6), d.graph.total], ['2026-01-04', 300, '012340', 1205]);
  assert.deepEqual(d.graph.counts.slice(0, 6), [0, 1200, 2, 3, 4, 0]);
});

test('GitHub: fallbacks and failures', async () => {
  const d = await githubData('limited'); // API refused: projects of the public page
  assert.deepEqual([d.pinned, d.repos], [true, [{ name: 'showcase', desc: 'One & two <three>', url: 'https://github.com/octo-test/showcase', lang: 'Rust', stars: 1200, fork: false, at: '' }]]);
  assert.equal((await githubData('organisation')).graph, null);
  await assert.rejects(githubData('unknown'), { status: 404 });
  await assert.rejects(githubData('broken'), { status: 500 });
});

test('GitHub: choice and order of the projects', async () => {
  const { repos } = await githubData('octo-test');
  const pick = (o) => pickRepos(repos, { ...defaultProfile().github, ...o }).map((r) => r.name);
  assert.deepEqual(pick({}), ['famous', 'medium', 'fresh']);
  assert.deepEqual(pick({ sort: 'recent', max: 2 }), ['fresh', 'medium']);
  assert.deepEqual(pick({ forks: true, hidden: ['famous'] }), ['copy', 'medium', 'fresh']);
  const old = defaultProfile('x'); delete old.github; old.card.items = old.card.items.filter((i) => i.k !== 'github');
  assert.deepEqual(sanitizeProfile(old).card.items.slice(-2).map((i) => i.k), ['github', 'views']); // card saved before this option
});

test('GitHub: a visitor only receives what the card shows', async () => {
  await link({ user: 'octo-test', hidden: ['medium'] });
  assert.deepEqual(names(await get('/api/github/octo-test')), ['famous', 'fresh']);
  assert.equal((await get('/api/public/me')).json.profile.github.hidden.length, 0);
  assert.equal((await get('/api/github/limited')).status, 404);
  assert.equal((await get('/api/github/octo-test?all=1')).status, 404);
  assert.equal((await get('/api/github/octo-test?all=1', true)).json.repos.length, 4);
  assert.equal((await get('/api/github/unknown?all=1', true)).status, 404);
  assert.equal((await get('/api/github/broken?all=1', true)).status, 502);
  await link({ graph: false, repos: false });
  assert.deepEqual((await get('/api/github/octo-test')).json, { user: 'octo-test', repos: [], graph: null });
  await link({ graph: true }, false); // removed from the card
  assert.equal((await get('/api/github/octo-test')).status, 404);
  assert.equal((await get('/api/public/me')).json.profile.github.user, '');
});
