#!/usr/bin/env node
/* Makes a folder of promotion material for one published post or page: a clip, a still and a draft to edit.
 * It never posts, uploads, signs in or sends anything. See docs/promo.md. */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const USAGE = `Usage: node bin/promo.mjs <slug or address> [options]

  --site <live|local>   where to read the post (live is the default)
  --out <folder>        where to put the new folder (~/Documents/joshbaltzell-promo)
  --claude              let the local claude command draft the words
  --no-clip             only write post.md
  --force               replace the folder if it is already there`;

function findFfmpeg() {
  if (process.env.FFMPEG) { if (spawnSync(process.env.FFMPEG, ['-version']).status === 0) return process.env.FFMPEG; throw new Error(`FFMPEG is set to ${process.env.FFMPEG}, which doesn't run.`); }
  for (const f of ['/opt/homebrew/bin/ffmpeg', 'ffmpeg']) if (spawnSync(f, ['-version'], { stdio: 'ignore' }).status === 0) return f;
  throw new Error("ffmpeg isn't installed, and the clip needs it. Install it with: brew install ffmpeg. Or use --no-clip for the words alone.");
}

async function main() {
  if (!(+process.versions.node.split('.')[0] >= 22)) throw new Error(`This needs Node 22 or newer (this is ${process.versions.node}).`);
  let args;
  try { args = parseArgs({ allowPositionals: true, options: { site: { type: 'string' }, out: { type: 'string' }, claude: { type: 'boolean' }, 'no-clip': { type: 'boolean' }, force: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } }); }
  catch (e) { throw new Error(`${e.message}\n\n${USAGE}`); }
  const { values: o, positionals } = args;
  if (o.help) { console.log(USAGE); return; }
  if (positionals.length !== 1) throw new Error(USAGE);

  const { siteFrom, slugFrom, readPost, LIVE } = await import('./promo/site.mjs');
  const { plainDraft, postMd, worries } = await import('./promo/text.mjs');
  const { recipeFor } = await import('./promo/recipe.mjs');
  const { recordClip } = await import('./promo/clip.mjs');
  const began = Date.now(), say = (s) => console.log(s);
  const { slug, site: from } = slugFrom(positionals[0]), site = o.site ? siteFrom(o.site) : from || LIVE;
  const recipe = recipeFor(slug), ffmpeg = o['no-clip'] ? null : findFfmpeg();
  const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const root = resolve(o.out || join(homedir(), 'Documents', 'joshbaltzell-promo')), dir = join(root, `${day}-${slug}`);
  if (existsSync(dir) && !o.force) throw new Error(`${dir} is already there. Move it, or use --force to replace it.`);

  say(`Reading ${slug} from ${site}`);
  const p = await readPost(site, slug);
  await mkdir(root, { recursive: true });
  const work = await mkdtemp(join(root, '.making-')); // the finished folder appears all at once, or not at all
  const stop = () => { rm(work, { recursive: true, force: true }).finally(() => process.exit(130)); };
  process.once('SIGINT', stop);
  try {
    let draft = o.claude ? await (await import('./promo/claude.mjs')).claudeDraft(p, say) : null;
    draft ||= plainDraft(p);

    let r = null;
    if (ffmpeg) {
      say(`Recording the clip${recipe ? ` with content/promo/${slug}.json` : ''} (a minute or two)`);
      r = await recordClip({ p, recipe, ffmpeg, out: join(work, 'clip.mp4'), say: (s) => process.stdout.isTTY && process.stdout.write(`  ${s}   \r`) });
      await writeFile(join(work, 'still.png'), r.still); await writeFile(join(work, 'card.png'), r.card);
    }

    const notes = ['Watch the clip to the end. Every caption is true, readable, and still says what the page says.', 'Every fact and number in the draft is on the page, and it sounds like you.', 'No employer or client is named.'];
    if (p.credits.length) notes.push(`The credits are right and complete: ${p.credits.join(' ')}`);
    else notes.push('Nobody else needs a credit. (No image credit was found on the page.)');
    if (r) {
      notes.push('The alt text says what the clip shows, and the still has a description in place of the bracket.', ...r.notes);
      const frozen = stillness(ffmpeg, join(work, 'clip.mp4'), r.plan.end);
      if (frozen > 3.5) notes.push(`Nothing moves for ${frozen.toFixed(1)} seconds in the clip. A recipe in content/promo/${slug}.json would help.`);
      if (r.scene.kind === 'toy' && !recipe) notes.push('The toy was played automatically, not by a person. If it looks aimless or stuck, write a recipe.');
    }
    notes.push(...worries([draft.linkedin, draft.short, draft.x].join('\n'), p), `The link opens signed out, and shows the right share card: ${p.link}`);
    await writeFile(join(work, 'post.md'), r ? postMd({ p, draft, clip: { seconds: r.seconds, ...altFor(p, r) }, local: site !== LIVE, notes }) : postMd({ p, draft, clip: null, local: site !== LIVE, notes: notes.slice(1) }));

    if (existsSync(dir)) await rm(dir, { recursive: true });
    await rename(work, dir);
    if (r) say(`Refused while recording: ${r.refused.length ? [...new Set(r.refused)].slice(0, 4).join(', ') : 'nothing'}`);
    say(`Done in ${Math.round((Date.now() - began) / 1000)} seconds: ${dir}\nIt is a draft. Nothing was posted.`);
  } finally { process.removeListener('SIGINT', stop); await rm(work, { recursive: true, force: true }); }
}

// The longest stretch before the end card with no movement, by ffmpeg's own measure.
function stillness(ffmpeg, file, end) {
  const { stderr } = spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-t', String(end), '-vf', 'crop=1080:900:0:320,freezedetect=n=0.0006:d=1', '-an', '-f', 'null', '-'], { encoding: 'utf8' });
  const starts = [...stderr.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => +m[1]), ends = [...stderr.matchAll(/freeze_end: ([\d.]+)/g)].map((m) => +m[1]);
  return Math.max(0, ...starts.map((s, i) => (ends[i] ?? end) - s));
}

function altFor(p, r) {
  const said = r.plan.captions.map((c) => `“${c.text}”`).join(' Then: '), stop = (s) => s.replace(/[.\s]*$/, '.');
  const what = r.scene.kind === 'books' ? `Silent video of a bookshelf on a web page. The view moves up the shelf, a tap lands on a spine (${r.book.title}${r.book.by ? `, ${r.book.by}` : ''}), and the book comes off the shelf, turns round and opens. It closes and goes back.`
    : r.scene.kind === 'toy' ? `Silent video of ${r.scene.name} being played.${r.scene.alt ? ` ${stop(r.scene.alt)}` : ''}`
    : `Silent video of slow moves over ${p.featured || p.pictures.length ? 'pictures from the post' : 'a plain card'}.${p.featured?.alt ? ` ${stop(p.featured.alt)}` : ''}`;
  const now = r.plan.captions.find((c) => r.stillAt >= c.at && r.stillAt < c.to)?.text;
  return {
    alt: `${what} Words on screen: ${said} It ends on a card with the title, ${p.title}, and the address.${r.credit ? ` Credit on screen: ${r.credit}` : ''}`,
    stillAlt: `(describe what the picture shows)${now ? ` Text: “${now}”` : ''}${r.credit ? ` ${r.credit}` : ''}`,
  };
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
