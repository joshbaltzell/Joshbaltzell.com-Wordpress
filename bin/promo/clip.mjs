/* Records the clip: sets up the stage, plays the toy (or moves over the pictures) one frame at a time, and pipes
 * the frames to ffmpeg. */
import { spawn } from 'node:child_process';
import { openBrowser } from './browser.mjs';
import { finalUrl } from './site.mjs';
import { stagePage, W, H, BAND, creditHigh } from './stage.mjs';
import { sentences } from './text.mjs';

const FPS = 30, SCALE = 2, END = 2.7, MOST = 20, LEAST = 10;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reading = (s) => clamp(s.length / 18 + .9, 2.8, 8);
class Done extends Error {}

/* ---- what to say, and when ---- */
export function captionsFor(p, recipe) {
  const list = recipe?.captions
    ? recipe.captions.map((c) => (typeof c === 'string' ? { text: c } : c)).map((c) => ({ text: c.text, long: c.seconds || reading(c.text) }))
    : [];
  if (!list.length) {
    let room = MOST - END - 1;
    // The post's own words: its excerpt, a sentence at a time, without the "A toy." it may open with. On the Books
    // page the second line is the one that says what the clip is showing.
    let words = sentences(p.excerpt.replace(/^(a|an) (toy|game)\. /i, ''));
    const how = p.books && p.blocks.flatMap((b) => sentences(b.text)).find((s) => /^click a (book|spine)/i.test(s));
    if (how) words = [words[0], how].filter(Boolean);
    for (const s of words) {
      const long = reading(s);
      if (s.length > 180 || list.length === 3 || long > room) break;
      list.push({ text: s, long }); room -= long;
    }
    if (!list.length) list.push({ text: p.title, long: 7.5 });
  }
  const total = list.reduce((n, c) => n + c.long, 0), least = recipe?.seconds ? recipe.seconds - END : LEAST - END;
  if (total < least) list.at(-1).long += least - total;
  let at = 0;
  for (const c of list) { c.at = at; at += c.long; c.to = at; }
  if (at + END > MOST) throw new Error(`The captions add up to ${(at + END).toFixed(1)} seconds with the end card; the most is ${MOST}.`);
  return { captions: list.map(({ text, at, to }) => ({ text, at, to })), end: at, seconds: Math.round((at + END) * FPS) / FPS };
}

// Slow moves over the pictures: across the first, in on the second, and so on. One picture gets three looks.
function picturesFor(p, end) {
  const pics = [...new Map([p.featured, ...p.pictures].filter(Boolean).map((x) => [x.src, x])).values()].slice(0, 4);
  if (!pics.length) return [];
  const many = pics.length > 1 ? pics : [pics[0], pics[0], pics[0]], n = Math.min(many.length, Math.max(1, Math.floor(end / 2.6))), each = end / n;
  const MOVES = [[{ x: .12, y: .5, z: 1 }, { x: .88, y: .5, z: 1.06 }], [{ x: .72, y: .3, z: 1.75 }, { x: .4, y: .42, z: 1.5 }], [{ x: .3, y: .5, z: 1.3 }, { x: .5, y: .5, z: 1 }], [{ x: .8, y: .5, z: 1.05 }, { x: .2, y: .5, z: 1.1 }]];
  return many.slice(0, n).map((x, i) => ({ src: x.src, at: i * each, to: i === n - 1 ? end + 1 : (i + 1) * each + .7, a: MOVES[i][0], b: MOVES[i][1] }));
}

export function sceneFor(p, recipe) {
  if (recipe?.url) return { kind: 'toy', src: new URL(recipe.url, p.site).href, name: p.title, keys: [], hint: '', alt: '' };
  if (p.books) return { kind: 'books', src: `${p.site}/books/`, name: p.title, keys: [], hint: '', alt: '' };
  if (recipe?.toy !== undefined) {
    const t = typeof recipe.toy === 'number' ? p.toys[recipe.toy - 1] : p.toys.find((x) => x.id === recipe.toy);
    if (!t) throw new Error(`The recipe asks for toy "${recipe.toy}", but the page has ${p.toys.length ? p.toys.map((x, i) => `${i + 1} (${x.id || x.name})`).join(', ') : 'none'}.`);
    return { kind: 'toy', ...t };
  }
  if (p.toy) return { kind: 'toy', ...p.toy };
  if (p.toys[0]) return { kind: 'toy', ...p.toys[0] };
  return { kind: 'pictures' };
}

/* ---- playing it ---- */
const KEYS = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13, Escape: 27, Tab: 9, Backspace: 8, Delete: 46, Shift: 16, Space: 32, '+': 187, '-': 189, '=': 187, '/': 191 };
const TEXT = { Enter: '\r', Space: ' ' };
const CODES = { '-': 'Minus', '=': 'Equal', '+': 'Equal', '/': 'Slash' };   // punctuation whose code isn't its character
function keyEvent(name) {
  const key = name === 'Space' || name === ' ' ? ' ' : name, code = KEYS[name === ' ' ? 'Space' : name] ?? (/^[a-z0-9]$/i.test(name) ? name.toUpperCase().charCodeAt(0) : 0);
  if (!code) throw new Error(`No key called "${name}".`);
  return { key, code: name === ' ' ? 'Space' : CODES[name] ?? (/^[a-z]$/i.test(name) ? 'Key' + name.toUpperCase() : /^\d$/.test(name) ? 'Digit' + name : name), windowsVirtualKeyCode: code, text: TEXT[name] ?? (name.length === 1 ? name : undefined) };
}

function player(br, screen, advance) {
  const { send, evaluate } = br, call = (f, ...a) => evaluate(`S.${f}(${a.map((x) => JSON.stringify(x)).join(',')})`);
  const mouse = (type, x, y, more = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' || more.up ? 0 : 1, clickCount: type === 'mouseMoved' ? 0 : 1, ...more });
  const point = async (to) => {
    if (Array.isArray(to)) return { x: screen.x + to[0] * screen.w, y: screen.y + to[1] * screen.h };
    const r = await call('find', to); if (!r) throw new Error(`Nothing on screen matches "${to}".`); return r;
  };
  let marks = true;
  const tap = (...a) => (marks ? call('tap', ...a) : null);
  const P = {
    call,
    wait: (s) => advance(s),
    async clickAt({ x, y }) {
      await mouse('mouseMoved', x, y, { button: 'none', up: true });
      await advance(.3, (u) => tap(x, y, u / 2));
      await mouse('mousePressed', x, y); await advance(.07, (u) => tap(x, y, .5 + u * .12)); await mouse('mouseReleased', x, y);
      await advance(.25, (u) => tap(x, y, .62 + u * .38));
    },
    click: async (to) => P.clickAt(await point(to)),
    async press(name, hold = .08) {
      const k = keyEvent(name);
      await send('Input.dispatchKeyEvent', { type: k.text ? 'keyDown' : 'rawKeyDown', ...k });
      try { await advance(hold); } finally { await send('Input.dispatchKeyEvent', { type: 'keyUp', ...k, text: undefined }); }
    },
    async drag(points, seconds = 1.2) {
      const at = []; for (const q of points) at.push(q.x === undefined ? await point(q) : q);
      const path = (u) => { const n = (at.length - 1) * Math.min(.9999, u), i = Math.floor(n), e = n - i; return { x: at[i].x + (at[i + 1].x - at[i].x) * e, y: at[i].y + (at[i + 1].y - at[i].y) * e }; };
      await mouse('mouseMoved', at[0].x, at[0].y, { button: 'none', up: true }); await mouse('mousePressed', at[0].x, at[0].y);
      try { await advance(seconds, async (u) => { const q = path(u); await mouse('mouseMoved', q.x, q.y); await tap(q.x, q.y, .5); }); }
      finally { await mouse('mouseReleased', at.at(-1).x, at.at(-1).y); }
      await advance(.2, (u) => tap(at.at(-1).x, at.at(-1).y, .6 + u * .4));
    },
    async wheel(by, to = [.5, .5], seconds = 1.5) {
      const q = await point(to), n = Math.max(1, Math.round(seconds * FPS)); let left = n;
      await advance(seconds, async () => { if (left-- > 0) await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: q.x, y: q.y, deltaX: 0, deltaY: by / n }); });
    },
    async scroll(by, seconds = 1.5) {
      const y0 = await evaluate(`document.querySelector('iframe').contentWindow.scrollY`);
      await advance(seconds, (u) => evaluate(`document.querySelector('iframe').contentWindow.scrollTo({top:${y0 + by * (u * u * (3 - 2 * u))},behavior:'instant'})`));
    },
    async run(steps) {
      for (const s of steps || []) {
        if (s.wait !== undefined) await P.wait(s.wait);
        else if (s.click !== undefined) { marks = !s.quiet; try { await P.click(s.click); } finally { marks = true; } }
        else if (s.key !== undefined) for (let i = 0; i < (s.times || 1); i++) { await P.press(s.key, s.hold); if (s.times > 1) await P.wait(s.gap ?? .4); }
        else if (s.drag !== undefined) await P.drag(s.drag, s.seconds);
        else if (s.wheel !== undefined) await P.wheel(s.wheel, s.at, s.seconds);
        else if (s.scroll !== undefined) await P.scroll(s.scroll, s.seconds);
      }
    },
  };
  return P;
}

/* Playing a toy with no recipe: press what starts it, then do what its own key hints and controls suggest. */
const START = /^(▶|►|⏵)?\s*(tap to |click to |press )?(play|start|begin|go|new game|new run|play now|let['’]?s go|enter|continue|skip( intro| tutorial)?|got it|ok(ay)?|close|dismiss|launch|deploy|run|drop in|clock in|open (up|shop))\b/i;
const NEVER = /share|copy|reset|restart|clear|delete|remove|mute|sound|music|pause|stop|settings|options|help|about|source|full ?screen|full page|download|save|export|import|load|quit|exit|back|undo|menu|how to|credits|\bx\b|×/i;
async function autoStart(P) {
  const pressed = new Map();
  for (let i = 0; i < 4; i++) {
    const { buttons } = await P.call('look'), b = buttons.find((x) => START.test(x.text) && !NEVER.test(x.text) && x.text.length < 40 && !pressed.has(x.text));
    if (!b) break;
    pressed.set(b.text, 1); await P.clickAt(b); await P.wait(.9);
  }
  return [...pressed.keys()];
}
async function autoPlay(P, scene, used, screen) {
  const hint = scene.hint, has = (...k) => k.some((x) => scene.keys.some((y) => y.toLowerCase() === x.toLowerCase()));
  const moves = has('WASD', '←', '→', 'A') && /\b(move|steer|drive|turn|dash|thrust|aim)/i.test(hint), acts = /space\]?[^·|]*(shoot|fire|flip|jump|play a note|putt|work|dash)/i.test(hint);
  const arrows = has('←', '→', '↑', '↓'), turn = ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowLeft'], letters = { ArrowRight: 'd', ArrowUp: 'w', ArrowLeft: 'a', ArrowDown: 's' };
  let i = 0, slid = 0; const count = new Map();
  await P.wait(.4);
  for (;;) {
    const L = await P.call('look');
    // The coloured button is the one the toy wants pressed. When it is spent, whichever other has been pressed least.
    const n = (x) => count.get(x.text) || 0, open = L.buttons.filter((x) => /[a-z0-9$]/i.test(x.text) && x.text.length < 60 && !x.chosen && !NEVER.test(x.text));
    const b = open.filter((x) => (x.main || START.test(x.text)) && n(x) < 2).sort((x, y) => n(x) - n(y))[0] || open.filter((x) => n(x) < 1).sort((x, y) => Math.abs(x.x - screen.w / 2) - Math.abs(y.x - screen.w / 2))[0];
    // A panel over the play area wants an answer before anything else works.
    if ((moves || acts) && !L.canvas && b) { count.set(b.text, n(b) + 1); await P.clickAt(b); await P.wait(.8); }
    else if (moves) {
      const k = turn[i % turn.length];
      await P.press(arrows ? k : letters[k], .5 + (i % 3) * .2);
      if (acts || i % 4 === 3) await P.press('Space');
    } else if (acts) { await P.press('Space'); await P.wait(.75); }
    else {
      if (L.sliders.length && slid < 3 && (i % 2 === 0 || !b)) {
        const s = L.sliders[slid % L.sliders.length], from = s.x - s.w / 2 + 8 + (s.w - 16) * s.at, to = s.x - s.w / 2 + s.w * (s.at > .5 ? .25 : .75);
        slid++; await P.drag([{ x: from, y: s.y }, { x: to, y: s.y }], 1.1); await P.wait(.8);
      } else if (b && !(i === 0 && used.includes(b.text)) && !(/(click|tap|drag)/i.test(hint) && L.canvas && i % 2)) { count.set(b.text, (count.get(b.text) || 0) + 1); await P.clickAt(b); await P.wait(1.5); }
      else if (/drag/i.test(hint) && L.canvas) { const c = L.canvas; await P.drag([{ x: c.x, y: c.y }, { x: c.x + c.w * (i % 2 ? .22 : -.22), y: c.y + c.h * .12 }], 1.2); await P.wait(1); }
      else if (/(click|tap)/i.test(hint) && L.canvas) { const c = L.canvas, g = [[0, 0], [.18, -.1], [-.2, .12], [.1, .2], [-.12, -.2]][i % 5]; await P.clickAt({ x: c.x + c.w * g[0], y: c.y + c.h * g[1] }); await P.wait(.9); }
      else await P.wait(1.5);
    }
    i++;
  }
}

/* The Books page: a book with no cover picture (those belong to their publishers) comes off the shelf and goes back. */
const PICK = `(() => { const D = document.querySelector('iframe').contentWindow.document;
  const b = [...D.querySelectorAll('.book:not([data-cover])')].filter((b) => +b.dataset.year && +b.dataset.pages).sort((a, b) => b.querySelector('.book__inside').textContent.length - a.querySelector('.book__inside').textContent.length)[0];
  if (!b) return null; const a = b.querySelector('.book__link'); a.id = 'promo-book'; const r = b.getBoundingClientRect(); return { top: r.top + D.defaultView.scrollY, title: b.dataset.title, by: b.querySelector('.book__by')?.textContent || '' }; })()`;

export async function recordClip({ p, recipe, ffmpeg, out, say = () => {} }) {
  const plan = captionsFor(p, recipe), scene = sceneFor(p, recipe), theme = recipe?.theme || 'light', credit = recipe?.credit ?? p.credits.join(' ');
  const shots = scene.kind === 'pictures' ? picturesFor(p, plan.end) : null;
  const src = scene.src ? await finalUrl(scene.src) : null;
  if (src && new URL(src).origin !== new URL(p.site).origin) throw new Error(`The toy is served from ${new URL(src).origin}, not from the site, so it can't be recorded.`);
  // Toys get the room an article gives them (720 tall), a little narrower than the screen it was drawn for.
  const high = H - BAND - creditHigh(credit), width = src ? recipe?.width || (scene.kind === 'books' ? W : Math.round(W * 720 / high)) : 0;
  const notes = [], br = await openBrowser({ width: W, height: H, scale: SCALE, theme });
  let enc;
  try {
    const stageUrl = p.site + '/promo-stage-not-a-page/';
    br.serve(stageUrl, stagePage({ src, width, shots, captions: plan.captions, credit, end: plan.end, title: recipe?.end?.title || p.title, line: recipe?.end?.line || p.link.replace(/^https:\/\/www\.|\/$/g, ''), image: p.featured?.src, theme }));
    await br.send('Page.navigate', { url: stageUrl });
    for (let i = 0; ; i++) { if (await br.evaluate('!!window.S && document.readyState === "complete"').catch(() => false)) break; if (i > 300) throw new Error('The page did not finish loading in 30 seconds.'); await sleep(100); }
    await br.evaluate('S.ready');
    await br.quiet(600, 15000);
    if (shots && !await br.evaluate('S.pictures()')) notes.push('The post has no pictures that could be used, so the clip is only words. Think about whether it needs a clip.');
    if (src) {
      const css = `html{scroll-behavior:auto!important;scrollbar-width:none}*{user-select:none!important;-webkit-user-select:none!important}#wpadminbar{display:none!important}${recipe?.hide ? `${recipe.hide}{opacity:0!important}` : ''}`;
      await br.evaluate(`(async () => { const w = document.querySelector('iframe').contentWindow, s = w.document.createElement('style'); s.textContent = ${JSON.stringify(css)}; w.document.head.append(s); await w.document.fonts.ready; w.focus(); w.__promo.hold(); })()`);
    }

    /* Time moves only here. Nothing is captured until `rolling`. */
    let t = 0, frame = 0, rolling = false, patience = 45000, still = null, last = null;
    const total = Math.round(plan.seconds * FPS), stillAt = Math.min(total - 1, Math.round((recipe?.still ?? plan.end * .62) * FPS));
    const advance = async (seconds, each) => {
      const n = Math.max(1, Math.round(seconds * FPS));
      for (let i = 1; i <= n; i++) {
        if (rolling && frame >= total) throw new Done();
        if (each) await each(i / n);
        await br.evaluate(`S.step(${t}, ${1000 / FPS})`);
        // Whatever the last step asked for (map tiles, say) has to be here before the picture is taken.
        if (br.loading() && patience > 0) { const s = Date.now(); await br.quiet(0, 2000); patience -= Date.now() - s; await br.evaluate(`S.step(${t}, 0)`); }
        if (!rolling) continue;
        last = await br.shot();
        if (frame === stillAt) still = last;
        if (!enc.stdin.write(last)) await Promise.race([new Promise((r) => enc.stdin.once('drain', r)), enc.done]);
        if (enc.failed) throw enc.failed;
        frame++; t = frame / FPS;
        if (frame % 60 === 0) say(`frame ${frame} of ${total}`);
      }
    };
    const P = player(br, { x: 0, y: BAND, w: W, h: high }, advance);

    let used = [], book = null;
    if (src) {
      await P.wait(1);
      if (scene.kind === 'books') {
        book = await br.evaluate(PICK); if (!book) throw new Error('Every book on the page has a cover picture, so there is none to open in the clip.');
        await br.evaluate(`document.querySelector('iframe').contentWindow.scrollTo({top:${Math.max(0, book.top + 400)},behavior:'instant'})`); await P.wait(.3);
      } else if (recipe?.before || recipe?.steps) await P.run(recipe.before);
      else used = await autoStart(P);
      await br.quiet(300, 8000); await P.wait(.1);
    }

    enc = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'png', '-framerate', String(FPS), '-i', '-', '-an',
      '-vf', 'scale=1080:1350:out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', String(FPS),
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], { stdio: ['pipe', 'ignore', 'pipe'] });
    let err = ''; enc.stderr.on('data', (d) => { err += d; }); enc.stdin.on('error', () => {});
    enc.done = new Promise((r) => { enc.on('error', (e) => { enc.failed = e; r(); }); enc.on('close', (code) => { if (code) enc.failed = new Error('ffmpeg stopped: ' + err.slice(-400)); r(); }); });
    rolling = true;
    try {
      if (scene.kind === 'books') {
        await P.scroll(-560, 3); await P.wait(.2); await P.click('#promo-book');
        await P.wait(Math.max(3, plan.end - 7)); await P.click('.book-open__close'); await P.wait(99);
      } else if (src && (recipe?.steps || recipe?.before)) { await P.run(recipe.steps); await P.wait(99); }
      else if (src) await autoPlay(P, scene, used, { w: W });
      else await P.wait(99);
    } catch (e) { if (!(e instanceof Done)) throw e; }
    enc.stdin.end(); await enc.done; if (enc.failed) throw enc.failed;

    if (br.stats.errors.length) notes.push(`The page had a script error while recording (${br.stats.errors[0]}). Watch the clip closely.`);
    if (br.stats.failed.length) notes.push(`${br.stats.failed.length} thing(s) the page asked for didn't load. Watch for gaps.`);
    return { seconds: total / FPS, plan, scene, book, credit, still, stillAt: stillAt / FPS, card: last, notes, refused: br.stats.refused };
  } finally {
    if (enc && enc.exitCode === null && !enc.failed) enc.kill('SIGKILL');
    await br.close();
  }
}
