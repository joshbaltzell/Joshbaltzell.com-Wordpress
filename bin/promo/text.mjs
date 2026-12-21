/* Words: reading them out of HTML, and putting the post draft together. */
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', middot: '·', times: '×', deg: '°', rarr: '→', larr: '←', nearr: '↗', copy: '©' };
export const decode = (s) => String(s).replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
});
// One line of plain text: no tags, no control characters, nothing that turns text round.
export const plain = (s) => decode(String(s).replace(/<[^>]*>/g, '')).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
export function sentences(s) {
  const out = [];
  for (const x of new Intl.Segmenter('en', { granularity: 'sentence' }).segment(s)) {
    const t = x.segment.trim(); if (!t) continue;
    // A scrap ("A toy.") belongs with what follows it.
    if (out.length && out.at(-1).length < 14) out[out.length - 1] += ' ' + t; else out.push(t);
  }
  return out;
}

const URLS = /\bhttps?:\/\/\S+|\b(?:[a-z0-9-]+\.)+(?:com|org|net|edu|gov|io|ai|dev|app|co)\b(?:\/\S*)?/gi;
// How X counts: a link is 23, most Latin text is 1 a character, everything else is 2.
export function xLength(s) {
  let n = 0;
  const bare = s.normalize('NFC').replace(URLS, () => { n += 23; return ''; });
  for (const ch of bare) { const c = ch.codePointAt(0); n += c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247) ? 1 : 2; }
  return n;
}
export const xPost = (text, link) => `${text.trim()}\n\n${link}`;

const LEANS = /^(for example|also|but|and|so|then|it|its|they|them|he|she|these|those|this|that|here|there|to tell|hold on)\b/i; // sentences that need the one before

/* The plain draft: the post's own sentences, in its own order, nothing added but where things are. */
export function plainDraft(p) {
  const intro = sentences(p.excerpt), paras = p.blocks.filter((b) => b.tag === 'p' && !/[:]$/.test(b.text)).map((b) => b.text);
  const lead = p.excerpt || paras.shift() || p.title;
  const body = [];
  let size = lead.length;
  for (const t of paras) {
    if (body.length === 3) break;
    if (t.length > 420 || lead.includes(t) || (!body.length && LEANS.test(t))) { if (body.length) break; continue; }
    if (size + t.length > 800) break;
    body.push(t); size += t.length;
  }
  const foot = [...p.credits, 'Link in the first comment.'].join(' ');
  let x = '';
  for (const s of intro.length ? intro : sentences(lead)) { const next = x ? x + ' ' + s : s; if (xLength(xPost(next, p.link)) > 280) break; x = next; }
  return { by: 'plain', linkedin: [lead, ...body, foot].join('\n\n'), short: [lead, foot].join('\n\n'), x: x || p.title };
}

// Words that shouldn't be in a draft, and numbers the page doesn't have.
export function worries(text, p) {
  const out = [], page = [p.title, p.excerpt, ...p.blocks.map((b) => b.text), ...p.credits].join(' ');
  if (/\p{Extended_Pictographic}/u.test(text.replace(/[©®™↗→←]/g, ''))) out.push('It has an emoji.');
  const hype = text.match(/\b(excited|thrilled|proud|game.?chang\w+|revolution\w+|amazing|incredible|unlock\w*|unleash\w*|stunning|must-(?:see|read)|agree\?|thoughts\?|delve|seamless\w*|discover how|cutting.edge)\b/gi);
  if (hype) out.push(`Words you may not want: ${[...new Set(hype.map((w) => w.toLowerCase()))].join(', ')}.`);
  const known = new Set(page.match(/\d[\d,.]*\d|\d/g) || []);
  const odd = [...new Set((text.replace(URLS, '').match(/\d[\d,.]*\d|\d/g) || []).filter((n) => !known.has(n)))];
  if (odd.length) out.push(`Numbers that aren't on the page: ${odd.join(', ')}.`);
  return out;
}

export function postMd({ p, draft, clip, local, notes }) {
  const x = xPost(draft.x, p.link), n = xLength(x);
  const by = draft.by === 'claude' ? 'Claude wrote it from the page.' : "It is put together from the page's own sentences.";
  return `# LinkedIn: ${p.title}

DRAFT, not posted. ${by} Read it and change it before you use it.

When: (pick a day)
${clip ? `Attach: \`clip.mp4\` (${clip.seconds.toFixed(1)} seconds, no sound). \`still.png\` is a frame from it, for a thumbnail or a picture post. \`card.png\` is the end card.` : 'Attach: nothing was recorded (--no-clip).'}

## Post (recommended)

${draft.linkedin}

## First comment

${p.title}: ${p.link}

## Shorter alternative

${draft.short}

## X

${x}

(${n} of 280 characters, counting the link as 23.${n > 280 ? ' TOO LONG: cut it before posting.' : ''})

${clip ? `## Alt text / video description

${clip.alt}

For \`still.png\`: ${clip.stillAlt}

` : ''}## Check before posting

${notes.map((s) => `- [ ] ${s}`).join('\n')}${local ? '\n- [ ] This was made from the copy of the site in Local. Check that the live page says the same.' : ''}
`;
}
