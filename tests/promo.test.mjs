/* node --test tests/promo.test.mjs
 * bin/promo.mjs against a small pretend site, words only (no Chrome, no ffmpeg, no network). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { slugFrom, siteFrom } from '../bin/promo/site.mjs';
import { xLength, worries, plain } from '../bin/promo/text.mjs';
import { checkRecipe, recipeFor } from '../bin/promo/recipe.mjs';

const CLI = new URL('../bin/promo.mjs', import.meta.url).pathname;
const run = (args, env = {}) => new Promise((ok) => {
  const c = spawn(process.execPath, [CLI, ...args], { env: { ...process.env, ...env } });
  let out = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
  c.on('close', (code) => ok({ code, out }));
});
const TITLE = `Bob's "odd" $(touch PWNED) \`touch PWNED\` ../../etc ; rm -rf x <script>alert(1)</script>`;
const enc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

test('slugs and sites', () => {
  assert.equal(slugFrom('https://www.joshbaltzell.com/a-patch-of-sky/?x=1').slug, 'a-patch-of-sky');
  assert.equal(slugFrom('beat-drop').slug, 'beat-drop');
  for (const bad of ['../etc/passwd', 'a/b', 'a b', '$(x)', '', '-x', 'a--b', 'https://www.joshbaltzell.com/', 'https://evil.example/post/']) assert.throws(() => slugFrom(bad), bad);
  assert.equal(siteFrom('local'), 'http://localhost:10058');
  assert.throws(() => siteFrom('https://joshbaltzell.com.evil.example'));
});
test('counting for X', () => {
  assert.equal(xLength('Hello. https://www.joshbaltzell.com/a-very-long-address-indeed/'), 7 + 23);
  assert.equal(xLength('“It’s” — ok'), 11);
  assert.equal(xLength('日本'), 4);
});
test('worries', () => {
  const p = { title: 'T', excerpt: 'About 300,000 galaxies.', blocks: [], credits: [] };
  assert.deepEqual(worries('About 300,000 galaxies.', p), []);
  assert.equal(worries('Thrilled! 41 galaxies 🚀', p).length, 3);
  assert.equal(plain('a\u001b[31m\n<b>b</b>\u202e'), 'a [31m b');
});
test('recipes', () => {
  assert.ok(recipeFor('a-patch-of-sky')); assert.equal(recipeFor('no-such-post'), null);
  assert.throws(() => checkRecipe({ colour: 'red' }, 'r'), /colour/);
  assert.throws(() => checkRecipe({ url: '//evil.example/x' }, 'r'));
  assert.throws(() => checkRecipe({ steps: [{ jump: 1 }] }, 'r'), /step 1/);
});
test('the command', async (t) => {
  const seen = [];
  const server = createServer((q, r) => {
    seen.push(q.method);
    const u = new URL(q.url, 'http://x'), odd = u.pathname.endsWith('/posts') && u.searchParams.get('slug') === 'odd-title';
    r.writeHead(200, { 'content-type': 'application/json' });
    r.end(JSON.stringify(odd ? [{ type: 'post', slug: '../../escape', title: { rendered: enc(TITLE) }, excerpt: { rendered: `<p>${enc(TITLE)}</p>` }, content: { rendered: '<p>Plain words.</p>' }, meta: {} }] : []));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const site = `http://127.0.0.1:${server.address().port}`, out = mkdtempSync(join(tmpdir(), 'promo-test-'));
  t.after(() => { server.close(); rmSync(out, { recursive: true, force: true }); });

  let r = await run(['no-such-post', '--site', site, '--out', out, '--no-clip']);
  assert.equal(r.code, 1); assert.match(r.out, /No published post or page called "no-such-post"/); assert.deepEqual(readdirSync(out), []);
  r = await run(['../../x', '--site', site, '--out', out, '--no-clip']);
  assert.equal(r.code, 1); assert.match(r.out, /isn't a slug/);
  r = await run(['odd-title', '--site', site, '--out', out], { FFMPEG: '/nowhere/ffmpeg' });
  assert.equal(r.code, 1); assert.match(r.out, /doesn't run/); assert.deepEqual(readdirSync(out), []);

  r = await run(['odd-title', '--site', site, '--out', out, '--no-clip']);
  assert.equal(r.code, 0, r.out);
  const [dir, ...more] = readdirSync(out); assert.match(dir, /^\d{4}-\d\d-\d\d-odd-title$/); assert.deepEqual(more, []);
  assert.match(readFileSync(join(out, dir, 'post.md'), 'utf8'), /Bob's "odd" \$\(touch PWNED\)/);
  assert.ok(!existsSync('PWNED') && !existsSync(join(out, dir, 'PWNED')));

  writeFileSync(join(out, dir, 'post.md'), 'edited by hand');
  r = await run(['odd-title', '--site', site, '--out', out, '--no-clip']);
  assert.equal(r.code, 1); assert.match(r.out, /already there/); assert.equal(readFileSync(join(out, dir, 'post.md'), 'utf8'), 'edited by hand');
  r = await run(['odd-title', '--site', site, '--out', out, '--no-clip', '--force']);
  assert.equal(r.code, 0); assert.notEqual(readFileSync(join(out, dir, 'post.md'), 'utf8'), 'edited by hand');
  // No claude on PATH: it says so and falls back.
  r = await run(['odd-title', '--site', site, '--out', out, '--no-clip', '--force', '--claude'], { PATH: '/nowhere' });
  assert.equal(r.code, 0); assert.match(r.out, /isn't installed/);
  assert.ok(seen.every((m) => m === 'GET'));
});
