// A second program that builds north's keys: the price updater, in Node.
// It reads the test vectors that keys.py wrote and checks every key matches.
// Run: node keys.mjs   (after python3 keys.py)
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LOCALES = new Set(['en-GB', 'fr-FR']), CURRENCIES = new Set(['GBP', 'EUR']);
const AUDIENCES = new Set(['public', 'trade']), SORT_FIELDS = new Set(['price', 'name']);
const part = (v, allowed) => {
  const ok = allowed instanceof Set ? allowed.has(v) : typeof v === 'string' && allowed.test(v);
  if (!ok) throw new Error(`not a valid key part: ${JSON.stringify(v)}`);
  return v;
};

const cardKey = ([shop, product, locale, currency, audience]) => ['card', 'v1', part(shop, SLUG), part(product, SLUG),
  part(locale, LOCALES), part(currency, CURRENCIES), part(audience, AUDIENCES)].join(':');

function pence(text) {
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error(`not a price: ${text}`);
  const [whole, frac = ''] = text.split('.');
  const p = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  if (p <= 0) throw new Error(`not a price: ${text}`);
  return p;
}
function parseListQuery(qs) {
  let under = null, sort = [], page = 1, size = 24;
  for (const [name, value] of new URLSearchParams(qs)) {
    if (name === 'under') under = pence(value);
    else if (name === 'sort') sort.push(part(value, SORT_FIELDS));
    else if (name === 'page') page = Number(value);
    else if (name === 'size') size = Number(value);
  }
  return { under, sort: sort.length ? sort : ['price'], page, size };
}
const listKey = ([shop, locale, currency, qs]) => {
  const q = parseListQuery(qs);
  return ['list', 'v1', part(shop, SLUG), part(locale, LOCALES), part(currency, CURRENCIES),
    `under=${q.under ?? 'any'}`, `sort=${q.sort.join(',')}`, `page=${q.page}`, `size=${q.size}`].join(':');
};
const canonicalJson = parts => {
  for (const p of parts) if (!(typeof p === 'string' || Number.isSafeInteger(p))) throw new TypeError(`bad part ${p}`);
  return JSON.stringify(parts);
};
const searchKey = ([shop, locale, currency, term, tag, page]) => ['search', 'v1', part(shop, SLUG),
  part(locale, LOCALES), part(currency, CURRENCIES),
  createHash('sha256').update(canonicalJson([term, tag, page]), 'utf8').digest('hex')].join(':');

const build = { card: cardKey, list: listKey, search: searchKey };
const vectors = JSON.parse(readFileSync(new URL('./vectors.json', import.meta.url), 'utf8'));
let failures = 0;
for (const v of vectors) {
  const got = build[v.kind](v.args);
  const ok = got === v.key;
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${v.kind} ${JSON.stringify(v.args)}${ok ? '' : `\n     python ${v.key}\n     node   ${got}`}`);
}
console.log(`${vectors.length - failures} of ${vectors.length} vectors match`);

// What goes wrong without a pinned encoding: the same parts, default encoders.
console.log('node JSON.stringify:', JSON.stringify(['café crème', '{tasse}', 1]), JSON.stringify([2100.0]));
console.log('encodeURIComponent("mug (blue)"):', encodeURIComponent('mug (blue)'));
