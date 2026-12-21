/* A headless Chrome driven over its debugging port, with no packages.
 *
 * Nothing recorded here can change the site: every request that isn't a GET is refused before it leaves, the
 * analytics hosts and the book cover host are refused outright, and navigator.sendBeacon is a stub. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// Visitor counting, and pictures that belong to other people (book covers).
const REFUSED = ['google-analytics.com', 'analytics.google.com', 'googletagmanager.com', 'doubleclick.net', 'covers.openlibrary.org', 'archive.org'];
const refusedHost = (h) => REFUSED.some((r) => h === r || h.endsWith('.' + r));

/* Runs in every frame before the page's own scripts. Time is a queue: until __promo.hold() the queue follows the
 * real clock, and after it time only moves when __promo.step(ms) is called, so a slow screenshot never makes a
 * jerky clip. Covers performance.now, Date, timers, animation frames, CSS and Web Animations, and audio time. */
function clock() {
  if (window.__promo) return;
  navigator.sendBeacon = () => true;
  const realTimeout = window.setTimeout.bind(window), realNow = performance.now.bind(performance), RealDate = Date;
  const start = RealDate.now(), zero = realNow();
  let now = zero, held = false, id = 1, frames = [], timers = [];
  const seen = new WeakSet();
  const call = (f, a) => { try { if (typeof f === 'function') f(...a); else (0, eval)(String(f)); } catch (e) { realTimeout(() => { throw e; }); } };
  performance.now = () => now;
  const wall = () => Math.round(start + now - zero);
  window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(wall()); } static now() { return wall(); } };
  const add = (f, ms, every, a) => { const n = ++id; ms = Math.max(0, +ms || 0); timers.push({ n, at: now + ms, f, a, every: every ? Math.max(4, ms) : 0 }); return n; };
  window.setTimeout = (f, ms, ...a) => add(f, ms, false, a);
  window.setInterval = (f, ms, ...a) => add(f, ms, true, a);
  window.clearTimeout = window.clearInterval = (n) => { timers = timers.filter((t) => t.n !== n); };
  window.requestAnimationFrame = (f) => { const n = ++id; frames.push([n, f]); return n; };
  window.cancelAnimationFrame = (n) => { frames = frames.filter((x) => x[0] !== n); };
  window.requestIdleCallback = (f) => add(() => f({ didTimeout: false, timeRemaining: () => 10 }), 1, false, []);
  window.cancelIdleCallback = window.clearTimeout;
  const Audio = window.BaseAudioContext;
  if (Audio) Object.defineProperty(Audio.prototype, 'currentTime', { get() { return this.__t0 === undefined ? ((this.__t0 = now), 0) : (now - this.__t0) / 1000; } });
  function animations(ms) {
    if (!document.getAnimations) return;
    for (const x of document.getAnimations()) {
      if (x.playState === 'finished' || x.playState === 'idle' || (x.timeline && x.timeline !== document.timeline)) continue;
      if (!seen.has(x)) { if (x.playState === 'paused') continue; seen.add(x); const t = +x.currentTime || 0; x.pause(); x.currentTime = t > 40 ? t : 0; continue; }
      const end = x.effect ? x.effect.getComputedTiming().endTime : 0, next = (+x.currentTime || 0) + ms;
      if (next >= end) { try { x.finish(); } catch { x.cancel(); } } else x.currentTime = next;
    }
  }
  function advance(ms) {
    const to = now + ms;
    for (let i = 0; i < 2000; i++) {
      let next = null;
      for (const t of timers) if (t.at <= to && (!next || t.at < next.at)) next = t;
      if (!next) break;
      now = Math.max(now, next.at);
      if (next.every) next.at = now + next.every; else timers.splice(timers.indexOf(next), 1);
      call(next.f, next.a);
    }
    now = to;
    const run = frames; frames = [];
    run.forEach((x) => call(x[1], [now]));
  }
  (function follow() { if (held) return; advance(Math.max(0, realNow() - now)); realTimeout(follow, 12); })();
  window.__promo = {
    hold() { held = true; animations(0); },
    // Resolves after promise callbacks have run, so an animation one of them starts is caught at its first frame.
    async step(ms) { animations(ms); advance(ms); animations(0); for (let i = 0; i < 6; i++) await null; animations(0); },
  };
}

export async function openBrowser({ width, height, scale, theme }) {
  if (!existsSync(CHROME)) throw new Error(`Chrome isn't at ${CHROME}. Install Google Chrome, or set CHROME to its program file.`);
  const profile = await mkdtemp(join(tmpdir(), 'promo-chrome-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--hide-scrollbars', '--mute-audio',
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-sync', '--disable-extensions',
    '--autoplay-policy=no-user-gesture-required', '--disable-features=IsolateOrigins,site-per-process,Translate', '--disable-site-isolation-trials',
    '--host-resolver-rules=' + REFUSED.flatMap((h) => [`MAP ${h} ~NOTFOUND`, `MAP *.${h} ~NOTFOUND`]).join(','),
    `--window-size=${width},${height}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let ws;
  const close = async () => {
    try { ws?.close(); } catch {}
    if (chrome.exitCode === null && chrome.signalCode === null) { const gone = new Promise((r) => chrome.once('exit', r)); chrome.kill(); await Promise.race([gone, new Promise((r) => setTimeout(r, 4000))]); }
    if (chrome.exitCode === null && chrome.signalCode === null) chrome.kill('SIGKILL');
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  };
  try {
    const url = await new Promise((ok, fail) => {
      let buf = '';
      const late = setTimeout(() => fail(new Error('Chrome did not start within 30 seconds.')), 30000);
      chrome.stderr.on('data', (d) => { buf += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(buf); if (m) { clearTimeout(late); ok(m[1]); } });
      chrome.on('error', fail);
      chrome.on('exit', () => { clearTimeout(late); fail(new Error('Chrome closed before it was ready: ' + buf.slice(-400))); });
    });
    const port = new URL(url).port;
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, fail) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', () => fail(new Error('Could not talk to Chrome.')), { once: true }); });
  } catch (e) { await close(); throw e; }

  let seq = 0;
  const waiting = new Map(), on = {}, inflight = new Map(), stats = { refused: [], failed: [], errors: [] }, served = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); } else on[m.method]?.(m.params);
  });
  ws.addEventListener('close', () => { for (const f of waiting.values()) f({ error: { message: 'Chrome closed' } }); waiting.clear(); });
  const send = (method, params = {}) => new Promise((ok, fail) => {
    const id = ++seq;
    waiting.set(id, (m) => (m.error ? fail(new Error(method + ': ' + m.error.message)) : ok(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };

  on['Fetch.requestPaused'] = ({ requestId, request }) => {
    const u = new URL(request.url), quiet = () => {};
    if (served.has(request.url)) {
      send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/html; charset=utf-8' }], body: Buffer.from(served.get(request.url)).toString('base64') }).catch(quiet);
    } else if (request.method !== 'GET' || refusedHost(u.hostname)) {
      stats.refused.push(`${request.method} ${u.origin}${u.pathname}`);
      send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(quiet);
    } else send('Fetch.continueRequest', { requestId }).catch(quiet);
  };
  on['Network.requestWillBeSent'] = ({ requestId, type }) => { if (!['EventSource', 'WebSocket', 'Media', 'Ping'].includes(type)) inflight.set(requestId, Date.now()); };
  on['Network.loadingFinished'] = ({ requestId }) => inflight.delete(requestId);
  on['Network.loadingFailed'] = ({ requestId, errorText, blockedReason }) => { inflight.delete(requestId); if (errorText !== 'net::ERR_ABORTED' && !/BLOCKED_BY_CLIENT|NAME_NOT/.test(errorText) && !blockedReason) stats.failed.push(errorText); };
  on['Runtime.exceptionThrown'] = ({ exceptionDetails: d }) => stats.errors.push((d.exception?.description || d.text).split('\n')[0].slice(0, 200));
  on['Page.javascriptDialogOpening'] = () => send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
  // All of this is in place before anything loads.
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${clock})()` });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });

  // Wait (in real time) until nothing has been loading for `calm` ms, or `max` ms have passed.
  const quiet = async (calm = 400, max = 15000) => {
    const end = Date.now() + max; let since = Date.now();
    while (Date.now() < end) {
      for (const [k, t] of inflight) if (Date.now() - t > 20000) inflight.delete(k);
      if (inflight.size) since = Date.now(); else if (Date.now() - since >= calm) return true;
      await new Promise((r) => setTimeout(r, calm ? 25 : 4));
    }
    return false;
  };
  return {
    send, evaluate, quiet, close, stats,
    loading: () => inflight.size,
    serve: (url, html) => served.set(url, html),
    async shot() { return Buffer.from((await send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data, 'base64'); },
  };
}
