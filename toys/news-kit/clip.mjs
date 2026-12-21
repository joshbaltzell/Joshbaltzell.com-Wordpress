#!/usr/bin/env node
/* Make a toy's share image and looping clip, with no packages: Chrome (headless) draws the share card frame by
 * frame, ffmpeg joins the frames.
 *
 *   node news-kit/clip.mjs <toy folder> [scenario] [--dark] [--out dir]
 *   node news-kit/clip.mjs news-agent-shoppers "agents=40&mode=split"
 *
 * Run it from toys/. Writes <out>/<toy>[-dark].png (1200 × 630, for the post's featured image and share card)
 * and <out>/<toy>[-dark].mp4 (6 seconds, loops without a seam, for X, LinkedIn and Instagram). <out> defaults
 * to clips/.
 */
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, rm, mkdtemp } from 'node:fs/promises';
import { spawn, execFileSync } from 'node:child_process';
import { join, extname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : d; };
const plain = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1] === '--out'));
const [toy, scenario = ''] = plain;
if (!toy) { console.error('Usage: node news-kit/clip.mjs <toy folder> [scenario] [--dark] [--out dir]'); process.exit(1); }
const dark = flag('--dark');
const out = resolve(opt('--out', 'clips'));
const name = toy.replace(/\/$/, '') + (dark ? '-dark' : '');
const FPS = 30;
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const root = resolve('.');
const server = createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = join(root, path);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  let body;
  try { body = await readFile(file); } catch { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const profile = await mkdtemp(join(tmpdir(), 'nk-chrome-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((ok, fail) => {
  let buf = '';
  chrome.stderr.on('data', (d) => { buf += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(buf); if (m) ok(m[1]); });
  chrome.on('exit', () => fail(new Error('Chrome exited: ' + buf)));
});
const debugPort = new URL(wsUrl).port;
const target = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })).json();

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const waiting = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
const send = (method, params = {}) => new Promise((ok, fail) => {
  const id = ++seq;
  waiting.set(id, (m) => (m.error ? fail(new Error(method + ': ' + m.error.message)) : ok(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};

try {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/${toy.replace(/\/$/, '')}/index.html${scenario ? '?' + scenario : ''}` });
  for (let i = 0; i < 100; i++) {
    if (await evaluate('!!(window.NewsKit && NewsKit.current && document.readyState === "complete")').catch(() => false)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await evaluate('document.fonts.ready.then(() => true)');
  const loop = await evaluate('NewsKit.current.loop');
  if (!loop) throw new Error('This toy has no scene (load ../news-kit/scene.js and return `scene` from model()).');

  const frames = await mkdtemp(join(tmpdir(), 'nk-frames-'));
  const total = Math.round(loop * FPS);
  for (let f = 0; f < total; f++) {
    const url = await evaluate(`NewsKit.current.frame(${f / FPS})`);
    await writeFile(join(frames, String(f).padStart(4, '0') + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    if (f % 30 === 0) process.stdout.write(`frame ${f}/${total}\r`);
  }
  await mkdir(out, { recursive: true });
  const poster = await evaluate('NewsKit.current.frame(1.7)');
  await writeFile(join(out, name + '.png'), Buffer.from(poster.split(',')[1], 'base64'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(frames, '%04d.png'),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', join(out, name + '.mp4')]);
  await rm(frames, { recursive: true, force: true });
  console.log(`Wrote ${join(out, name + '.png')} and ${join(out, name + '.mp4')}`);
} finally {
  ws.close();
  chrome.kill();
  server.close();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
