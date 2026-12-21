/* The page that gets recorded: a caption band, the thing being shown under it, a credit line, and an end card.
 * It is served to our own Chrome only, at an address on the toy's site so the two can talk to each other. */
import { readFileSync } from 'node:fs';
import { esc } from './text.mjs';

const FONTS = new URL('../../wp-content/themes/jb-toybox/assets/fonts/', import.meta.url);
const font = (family, file) => {
  try { return `@font-face{font-family:"${family}";font-weight:200 800;src:url(data:font/woff2;base64,${readFileSync(new URL(file, FONTS)).toString('base64')}) format("woff2")}`; } catch { return ''; }
};
export const W = 540, H = 675, BAND = 150;
// The credit line's height: long credits take two lines.
export const creditHigh = (s) => (!s ? 0 : s.length > 78 ? 42 : 26);

/* Runs inside the stage page. */
function stage(d) {
  const $ = (s) => document.querySelector(s), clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
  const cap = $('#cap'), end = $('#end'), tap = $('#tap'), frame = $('iframe'), shots = [...document.querySelectorAll('.shot')];
  // The largest type that fits its box.
  const fit = (el, box, max, min) => { for (let s = max; s >= min; s -= .5) { el.style.fontSize = s + 'px'; if (el.scrollHeight <= box.clientHeight && el.scrollWidth <= box.clientWidth) return; } };
  const caps = d.captions.map((c) => { const p = document.createElement('p'); p.textContent = c.text; cap.append(p); return p; });
  const S = window.S = {
    ready: Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => i.remove()))]).then(() => {
      fit($('#credit'), { clientHeight: $('#credit').clientHeight, clientWidth: 540 }, 13.5, 9);
      caps.forEach((p) => { fit(p, { clientHeight: 126, clientWidth: 492 }, 32, 17); });
      const t = $('#end h1'); fit(t, { clientHeight: 176, clientWidth: 476 }, 54, 20);
      return true;
    }),
    pictures: () => shots.filter((s) => s.querySelector('img')).length,
    draw(t) {
      caps.forEach((p, i) => { const c = d.captions[i]; p.style.opacity = Math.min(i ? smooth((t - c.at) / .3) : 1, i === caps.length - 1 ? 1 : smooth((c.to - t) / .3)); });
      end.style.opacity = d.end === null ? 0 : smooth((t - d.end) / .5);
      shots.forEach((s, i) => {
        const m = d.shots[i], u = clamp((t - m.at) / (m.to - m.at)), e = u * .7 + smooth(u) * .3, at = (k) => m.a[k] + (m.b[k] - m.a[k]) * e;
        s.style.opacity = i ? smooth((t - m.at) / .7) : 1;
        const im = s.querySelector('img'); if (!im) return;
        // The picture always covers the box; x and y (0 to 1) say which part shows, z how far in.
        const bw = s.clientWidth, bh = s.clientHeight, k = Math.max(bw / im.naturalWidth, bh / im.naturalHeight) * at('z'), w = im.naturalWidth * k, h = im.naturalHeight * k;
        im.style.width = im.naturalWidth + 'px'; im.style.transform = `translate(${-(w - bw) * at('x')}px,${-(h - bh) * at('y')}px) scale(${k})`;
      });
    },
    async step(t, ms) { if (frame) for (let i = 0; i < 2; i++) await frame.contentWindow.__promo?.step(ms / 2); S.draw(t); },
    tap(x, y, u) { tap.style.opacity = u > 0 && u < 1 ? Math.min(1, u * 5, (1 - u) * 2.5) : 0; tap.style.transform = `translate(${x}px,${y}px) scale(${1.25 - .45 * Math.min(1, u * 2)})`; },
    // Where something in the toy is, in stage pixels. "text=Start" finds a button by its words.
    find(sel) {
      const w = frame.contentWindow, D = w.document, all = sel.startsWith('text=')
        ? S.buttons().filter((b) => b.text.toLowerCase() === sel.slice(5).trim().toLowerCase()).map((b) => b.el)
        : [...D.querySelectorAll(sel)];
      const el = all.find((e) => e.getClientRects().length); if (!el) return null;
      let r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > w.innerHeight || r.left < 0 || r.right > w.innerWidth) { el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); for (let o = frame.parentElement; o; o = o.parentElement) o.scrollTop = o.scrollLeft = 0; r = el.getBoundingClientRect(); }
      return S.toStage(r);
    },
    toStage(r) { const f = frame.getBoundingClientRect(), k = f.width / frame.offsetWidth; return { x: f.left + (r.left + r.width / 2) * k, y: f.top + (r.top + r.height / 2) * k, w: r.width * k, h: r.height * k }; },
    // Buttons that can be seen and pressed right now (not ones under a panel).
    buttons() {
      const w = frame.contentWindow, D = w.document;
      const PRESS = 'button,[role=button],input[type=button],input[type=submit],a:not([href]),a[href^="#"]', hand = (e) => w.getComputedStyle(e).cursor === 'pointer';
      // Also anything that shows a hand when pointed at, for toys that make buttons out of plain boxes.
      const loose = [...D.body.querySelectorAll('div,li,span,label,article')].slice(0, 1500).filter((e) => hand(e) && !hand(e.parentElement) && !e.closest(PRESS) && !e.querySelector(PRESS + ',input'));
      return [...D.querySelectorAll(PRESS), ...loose].map((el) => {
        const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, over = D.elementFromPoint(cx, cy);
        const bg = w.getComputedStyle(el).backgroundColor.match(/[\d.]+/g) || [], [cr, cg, cb] = bg.map(Number);
        const main = /primary|cta|btn--play/i.test(el.className) || (bg.length && bg[3] !== '0' && Math.max(cr, cg, cb) - Math.min(cr, cg, cb) > 90); // the coloured one
        const chosen = el.matches('[aria-pressed=true],[aria-selected=true],[aria-current],[role=tab]');
        return { el, r, main, chosen, text: (el.innerText || el.value || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim(), ok: r.width > 8 && r.height > 8 && !el.disabled && over && (el === over || el.contains(over)) };
      }).filter((b) => b.ok);
    },
    // What the toy offers a visitor, for playing it without a recipe.
    look() {
      const D = frame.contentWindow.document, w = frame.contentWindow;
      const box = (el) => S.toStage(el.getBoundingClientRect()), seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 20 && r.height > 4 && r.top >= 0 && r.bottom <= w.innerHeight; };
      // The play area: big, and not behind a panel.
      const open = (c) => { const r = c.getBoundingClientRect(), o = D.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width > w.innerWidth * .35 && r.height > 120 && o && (c === o || c.contains(o)); };
      const cv = [...D.querySelectorAll('canvas,svg')].filter(open).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
      return { buttons: S.buttons().map((b) => ({ text: b.text, main: b.main, chosen: b.chosen, ...S.toStage(b.r) })), sliders: [...D.querySelectorAll('input[type=range]')].filter((e) => seen(e) && !e.disabled && !/vol|sound|mute/i.test(`${e.id} ${e.name} ${e.getAttribute('aria-label')} ${e.labels?.[0]?.textContent}`)).map((e) => ({ ...box(e), at: (e.value - (e.min || 0)) / ((e.max || 100) - (e.min || 0)) })), canvas: cv ? box(cv) : null, tall: D.documentElement.scrollHeight, high: w.innerHeight };
    },
  };
}

/* d: { src, width, shots, captions, credit, end, title, line, image, theme } */
export function stagePage(d) {
  const credit = creditHigh(d.credit), high = H - BAND - credit, k = d.width ? W / d.width : 1;
  const data = JSON.stringify({ captions: d.captions, end: d.end, shots: d.shots || [] }).replace(/</g, '\\u003c');
  const body = d.src
    ? `<iframe src="${esc(d.src)}" allow="autoplay; fullscreen" style="width:${d.width}px;height:${high / k}px;transform:scale(${k})"></iframe>`
    : d.shots.map((s) => `<div class="shot"><img src="${esc(s.src)}" alt=""></div>`).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>stage</title><link rel="icon" href="data:,"><style>
${font('Bricolage Grotesque', 'BricolageGrotesque-latin-opsz-wght.woff2')}${font('Atkinson Hyperlegible Next', 'AtkinsonHyperlegibleNext-latin-wght.woff2')}
*{box-sizing:border-box;margin:0}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#141810}
#cap{position:absolute;inset:0 0 auto;height:${BAND}px;background:#141810;color:#fdfefa}
#cap p{position:absolute;left:24px;width:492px;top:50%;translate:0 -50%;font:700 32px/1.17 "Bricolage Grotesque",system-ui;text-wrap:balance;opacity:0}
#screen{position:absolute;left:0;top:${BAND}px;width:${W}px;height:${high}px;overflow:hidden;background:${d.theme === 'dark' ? '#141810' : '#f3f6f4'}}
iframe{border:0;display:block;transform-origin:0 0}.shot{position:absolute;inset:0;overflow:hidden;opacity:0}.shot img{position:absolute;left:0;top:0;transform-origin:0 0;max-width:none}
#credit{position:absolute;inset:auto 0 0;height:${credit}px;padding:0 24px;background:#141810;color:#c9d0c4;font:500 13.5px/1.3 "Atkinson Hyperlegible Next",system-ui;display:flex;align-items:center;overflow:hidden}
#credit span{text-wrap:balance}
#tap{position:absolute;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;background:rgb(255 255 255/.55);border:3px solid #141810;opacity:0;pointer-events:none}
#end{position:absolute;inset:0;color:#1b2013;opacity:0;pointer-events:none;display:flex;flex-direction:column}
#end .pic{height:330px;overflow:hidden}#end .pic img{width:100%;height:100%;object-fit:cover;display:block}
#end .words{flex:1;background:#f3f6f4;padding:0 32px;display:flex;flex-direction:column;justify-content:center;gap:18px;border-top:8px solid #ff5a22}
#end h1{font:700 54px/1.04 "Bricolage Grotesque",system-ui;letter-spacing:-.02em;text-wrap:balance;width:476px}#end p{font:500 21px/1.3 "Atkinson Hyperlegible Next",system-ui;color:#555d4a;overflow-wrap:anywhere}
</style><div id="screen">${body}</div><div id="cap"></div><div id="credit"><span>${esc(d.credit || '')}</span></div><div id="tap"></div>
<div id="end"><div class="pic"${d.image ? ' style="background:#141810"' : ''}>${d.image ? `<img src="${esc(d.image)}" alt="">` : ''}</div><div class="words"><h1>${esc(d.title)}</h1><p>${esc(d.line)}</p></div></div>
<script>(${stage})(${data})</script></html>`;
}
