/* Reads one published post or page from the site: only GET requests, only what a visitor could read. */
import { decode, plain, sentences } from './text.mjs';

export const LIVE = 'https://www.joshbaltzell.com', LOCAL = 'http://localhost:10058';
const OURS = /^(www\.)?joshbaltzell\.com$|^localhost$|^127\.0\.0\.1$/;

export function siteFrom(value) {
  if (!value) return LIVE;
  if (value === 'local') return LOCAL;
  if (value === 'live') return LIVE;
  let u; try { u = new URL(value); } catch { throw new Error(`--site takes "live", "local" or an address, not "${value}".`); }
  if (!/^https?:$/.test(u.protocol) || !OURS.test(u.hostname)) throw new Error(`--site only takes joshbaltzell.com or this computer, not "${value}".`);
  return u.hostname === 'joshbaltzell.com' ? LIVE : u.origin;
}

// A slug is letters, digits and hyphens. Anything else can't be one, and never reaches a path or an address.
export function slugFrom(input) {
  let s = String(input || '').trim(), site = null;
  if (/^https?:\/\//i.test(s)) {
    const u = new URL(s);
    site = siteFrom(u.origin);
    s = u.pathname.split('/').filter(Boolean).pop() || '';
    if (!s) throw new Error('That is the home page. Give the address of one post or page.');
  }
  s = s.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) || s.length > 200) throw new Error(`"${input}" isn't a slug. Use the last part of the post's address, such as a-patch-of-sky, or the whole address.`);
  return { slug: s, site };
}

async function get(url, type) {
  let r;
  try { r = await fetch(url, { headers: { 'user-agent': 'promo-maker' }, signal: AbortSignal.timeout(30000) }); }
  catch (e) { throw new Error(`Couldn't reach ${new URL(url).origin}${/localhost|127/.test(url) ? ' (is Local running?)' : ''}: ${e.cause?.code || e.message}`); }
  if (!r.ok) throw new Error(`${url} answered ${r.status}.`);
  return type === 'json' ? r.json() : r.text();
}

const attr = (tag, name) => { const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag); return m ? decode(m[1] ?? m[2] ?? '') : ''; };

export async function readPost(site, slug) {
  let post = null;
  for (const type of ['posts', 'pages']) {
    const list = await get(`${site}/wp-json/wp/v2/${type}?slug=${slug}&_embed=1`, 'json');
    if (Array.isArray(list) && list[0]) { post = list[0]; break; }
  }
  if (!post) throw new Error(`No published post or page called "${slug}" on ${site}. Drafts can't be read.`);
  const html = post.content.rendered, here = (u) => { try { return new URL(u, site + '/').href; } catch { return ''; } }, ours = (u) => { try { return new URL(u).origin === new URL(site).origin; } catch { return false; } };

  const toys = [...html.matchAll(/<figure class="game[\s\S]*?<\/figure>/g)].map(([f]) => {
    const src = here(attr(/<iframe[^>]*>/.exec(f)?.[0] || '', 'src'));
    return {
      name: plain(/game__name">([\s\S]*?)<span/.exec(f)?.[1] || ''), src, id: /\/toys\/([a-z0-9-]+)\//.exec(src)?.[1] || '',
      keys: [...f.matchAll(/<kbd[^>]*>([\s\S]*?)<\/kbd>/g)].map((m) => plain(m[1])), hint: plain(/game__keys">([\s\S]*?)<\/figcaption>/.exec(f)?.[1] || ''),
      alt: attr(/<img[^>]*>/.exec(f)?.[0] || '', 'alt'),
    };
  }).filter((t) => ours(t.src));

  const rest = html.replace(/<figure class="game[\s\S]*?<\/figure>/g, '');
  const captions = [...rest.matchAll(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/g)].map((m) => plain(m[1]));
  const pictures = [...rest.matchAll(/<img[^>]*>/g)].map(([t]) => ({ src: here(attr(t, 'src')), alt: attr(t, 'alt') })).filter((p) => ours(p.src));
  const media = post._embedded?.['wp:featuredmedia']?.[0];
  const featured = media?.source_url && ours(here(media.source_url)) ? { src: here(media.media_details?.sizes?.['1536x1536']?.source_url || media.source_url), alt: decode(media.alt_text || '') } : null;

  const prose = rest.replace(/<(figure|details|form|script|style|aside|table|nav)\b[\s\S]*?<\/\1>/g, '').replace(/<span class="sure[^>]*>[\s\S]*?<\/span>/g, '').replace(/<a class="heading-link"[\s\S]*?<\/a>/g, '');
  const blocks = [...prose.matchAll(/<(p|h[2-4]|li)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => ({ tag: m[1], text: plain(m[2]) })).filter((b) => b.text);

  const terms = (post._embedded?.['wp:term'] || []).flat(), meta = post.meta || {};
  const credits = [...new Set(captions.flatMap((c) => sentences(c)).filter((s) => /^(image|images|photo|photos|picture|moon|art|artwork|music|map|data|video|illustration)[^:.]{0,40}:/i.test(s)))];
  if (meta.credit_name) credits.push(`Started from: ${plain(meta.credit_name)}.`);
  const play = meta.toy_play_url ? here(meta.toy_play_url) : '';

  return {
    slug, site, type: post.type, link: `${LIVE}/${slug}/`, title: plain(post.title.rendered) || slug,
    excerpt: plain(post.excerpt?.rendered || ''), blocks, toys, pictures, featured, credits,
    books: slug === 'books' && post.type === 'page',
    isToy: terms.some((t) => t.taxonomy === 'category' && t.slug === 'toys'), kind: meta.toy_type || '',
    toy: play && ours(play) ? { name: plain(post.title.rendered), src: play, id: slug, keys: [...String(meta.toy_controls || '').matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]), hint: plain(meta.toy_controls || ''), alt: featured?.alt || '' } : null,
  };
}

// Where a /play/ address ends up, so the stage can be put on the same site as the toy.
export async function finalUrl(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  await r.body?.cancel();
  if (!r.ok) throw new Error(`The toy at ${url} answered ${r.status}.`);
  return r.url;
}
