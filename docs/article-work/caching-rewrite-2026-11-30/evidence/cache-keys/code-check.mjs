import assert from 'node:assert';
import fs from 'node:fs';
const src = fs.readFileSync(process.argv[2], 'utf8');
const grab = name => { const m = src.match(new RegExp('const ' + name + ' = `([\\s\\S]*?)`;\\n')); return m[1].replace(/\\`/g, '`').replace(/\\\$/g, '$'); };
const listKey = new Function(grab('listKeyCode') + '; return listKey;')();
const base = { locale: 'en-GB', currency: 'GBP', maxPricePence: 2100, sort: 'price_asc', page: 1, pageSize: 24, projection: 'card' };
console.log(listKey({ ...base, shop: 'north' }));
new Function('assert', 'listKey', grab('listKeyTest'))(assert, listKey);
assert.throws(() => listKey({ ...base, shop: 'north', page: '1' }));
assert.throws(() => listKey({ ...base, shop: 'north', maxPricePence: 2100.5 }));
const classify = new Function(grab('classifyCode') + '; return classify;')();
const want = { shop: 'north', id: 'P99', locale: 'en-GB', currency: 'GBP' };
const ctx = JSON.stringify(want);
console.log(classify(null, want).kind, classify('{bad', want).kind,
  classify(`{"schema":1,"context":${ctx},"kind":"not-found"}`, want).kind,
  classify(`{"schema":1,"context":{"shop":"south","id":"P99","locale":"en-GB","currency":"GBP"},"kind":"not-found"}`, want).kind,
  classify(`{"schema":1,"context":${ctx},"kind":"product","product":{"id":"P99","name":"x","price_pence":0,"currency":"GBP","revision":1}}`, want).kind,
  classify(`{"schema":1,"context":${ctx},"kind":"product","product":{"id":"P99","name":"x","price":"£22.00","currency":"GBP","revision":2}}`, want).kind);
// readCard with stubs
const readCard = new Function('productKey','classify','cache','source','rejectedEntries','envelopeFor', grab('readCode') + '; return readCard;');
const store = new Map(); const sets = [];
const cache = { get: async k => store.get(k) ?? null, set: async (k, v, o) => { sets.push([k, o.ttlSeconds]); store.set(k, v); } };
const envelopeFor = (w, kind, product) => JSON.stringify({ schema: 1, context: w, kind, ...(product ? { product } : {}) });
const productKey = w => `product:v1:${w.shop}:${w.id}:${w.locale}:${w.currency}`;
let mode = 'timeout';
const source = { findProduct: async () => { if (mode === 'timeout') throw new Error('timeout'); return null; } };
const rc = readCard(productKey, classify, cache, source, { inc() {} }, envelopeFor);
await assert.rejects(rc(want)); assert.equal(sets.length, 0);
mode = 'absent'; console.log((await rc(want)).kind, sets); console.log((await rc(want)).kind, sets.length);
console.log('ok');
