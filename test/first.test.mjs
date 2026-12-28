// A brand new card: visible from the first sign-in, before anything is changed; any password length. Run: npm test
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../public/js/schema.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(path.join(os.tmpdir(), 'card-first-'));
const PORT = 30000 + (process.pid % 9000);
const B = `http://localhost:${PORT}`;
let server;
const home = () => fetch(B + '/', { redirect: 'manual' });
const login = (password) => fetch(B + '/api/auth/login', { method: 'POST', headers: { origin: B }, body: JSON.stringify({ password }) });

before(async () => {
  server = spawn(process.execPath, [path.join(root, 'dev/server.mjs')], { env: { ...process.env, PORT: String(PORT), DEV_DATA_DIR: dir, OWNER_PASSWORD: 'abc', HASH_SALT: 'salt' }, stdio: ['ignore', 'pipe', 'ignore'] });
  await once(server.stdout, 'data');
});
after(async () => { server.kill(); await once(server, 'exit'); rmSync(dir, { recursive: true, force: true }); });

test('new card: sign-in page first, then the card for everyone from the first sign-in', async () => {
  assert.equal((await login('')).status, 401);
  assert.equal((await home()).headers.get('location'), '/admin');
  assert.equal((await login('abc')).status, 200);
  assert.equal((await home()).status, 200);
});

test('updates: one version number, a file GitHub can run, nothing for strangers', async () => {
  assert.equal(JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version, VERSION);
  assert.ok(readFileSync(path.join(root, `docs/releases/v${VERSION}.md`), 'utf8').includes(`v${VERSION}.zip`));
  const file = await (await fetch(B + '/auto-update.yml')).text();
  assert.ok(file.includes('contents: write') && !file.includes('\t') && !/uses:/.test(file)); // no code from anyone else
  assert.equal((await fetch(B + '/api/update')).status, 401);
});

test('sign-in: a wrong password is refused, however short the right one is', async () => {
  const codes = []; for (let i = 0; i < 5; i++) codes.push((await login('wrong')).status);
  assert.ok(codes.every((c) => c === 401));
});
