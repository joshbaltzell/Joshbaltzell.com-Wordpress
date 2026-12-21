/* content/promo/<slug>.json: how to record one post better than the automatic way. */
import { readFileSync, existsSync } from 'node:fs';

const DIR = new URL('../../content/promo/', import.meta.url);
const STEP = { wait: [], click: ['quiet'], key: ['hold', 'times', 'gap'], drag: ['seconds'], wheel: ['at', 'seconds'], scroll: ['seconds'] };
const num = (v) => typeof v === 'number' && Number.isFinite(v), spot = (v) => typeof v === 'string' || (Array.isArray(v) && v.length === 2 && v.every(num));
const CHECK = {
  captions: (v) => Array.isArray(v) && v.length > 0 && v.every((c) => typeof c === 'string' || (c && typeof c.text === 'string' && (c.seconds === undefined || num(c.seconds)))),
  toy: (v) => typeof v === 'string' || num(v), url: (v) => typeof v === 'string' && /^\/(?!\/)[^\\]*$/.test(v),
  theme: (v) => v === 'light' || v === 'dark', width: (v) => num(v) && v >= 320 && v <= 1600, seconds: (v) => num(v) && v >= 10 && v <= 20,
  still: (v) => num(v) && v >= 0, credit: (v) => typeof v === 'string', hide: (v) => typeof v === 'string' && !/[{}]/.test(v),
  before: Array.isArray, steps: Array.isArray, end: (v) => v && typeof v === 'object', note: (v) => typeof v === 'string',
};
export function checkRecipe(r, name) {
  const bad = (m) => { throw new Error(`${name}: ${m}`); };
  if (!r || typeof r !== 'object' || Array.isArray(r)) bad('it should be one { … } block.');
  for (const [k, v] of Object.entries(r)) { if (!CHECK[k]) bad(`"${k}" isn't something a recipe can say. It can say: ${Object.keys(CHECK).join(', ')}.`); if (!CHECK[k](v)) bad(`"${k}" has a value that doesn't work (see docs/promo.md).`); }
  for (const list of ['before', 'steps']) (r[list] || []).forEach((s, i) => {
    const kind = Object.keys(STEP).find((k) => s && s[k] !== undefined), at = `step ${i + 1} of "${list}"`;
    if (!kind) bad(`${at} should have one of: ${Object.keys(STEP).join(', ')}.`);
    const odd = Object.keys(s).find((k) => k !== kind && !STEP[kind].includes(k)); if (odd) bad(`${at} has "${odd}", which "${kind}" doesn't use.`);
    const v = s[kind], ok = kind === 'click' ? spot(v) : kind === 'key' ? typeof v === 'string' : kind === 'drag' ? Array.isArray(v) && v.length > 1 && v.every(spot) : num(v);
    if (!ok) bad(`${at}: "${kind}" has a value that doesn't work.`);
  });
  return r;
}
// The slug has been checked already (letters, digits, hyphens), so it can't leave the folder.
export function recipeFor(slug) {
  const file = new URL(`${slug}.json`, DIR);
  if (!existsSync(file)) return null;
  let r; try { r = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new Error(`content/promo/${slug}.json isn't valid JSON: ${e.message}`); }
  return checkRecipe(r, `content/promo/${slug}.json`);
}
