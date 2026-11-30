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
// Repair 30 November: a rejected entry is answered from the source and left in place.
const p7 = { shop: 'north', id: 'P7', locale: 'en-GB', currency: 'GBP' };
const k7 = productKey(p7);
const product7 = { id: 'P7', name: 'Blue mug', price_pence: 2200, currency: 'GBP', revision: 2 };
const source7 = { findProduct: async () => product7 };
const rejected = [];
const rc7 = readCard(productKey, classify, cache, source7, { inc(why) { rejected.push(why); } }, envelopeFor);
for (const [label, bytes] of [
  ['schema 2 entry', JSON.stringify({ schema: 2, context: p7, kind: 'product', product: { ...product7, price: '£22.00' } })],
  ['schema 1, price as text', JSON.stringify({ schema: 1, context: p7, kind: 'product', product: { id: 'P7', name: 'Blue mug', price: '£22.00', currency: 'GBP', revision: 2 } })],
  ['another shop\'s card', JSON.stringify({ schema: 1, context: { ...p7, shop: 'south' }, kind: 'product', product: { ...product7, price_pence: 1800 } })],
]) {
  store.set(k7, bytes); const before = sets.length;
  const r = await rc7(p7);
  assert.equal(r.kind, 'product'); assert.equal(r.product.price_pence, 2200);
  assert.equal(store.get(k7), bytes); assert.equal(sets.length, before);
  console.log(`${label} | rejected as: ${rejected.at(-1)} | answered from source: ${r.product.price_pence} | entry left in place: true`);
}
store.delete(k7); await rc7(p7); assert.equal(sets.at(-1)[0], k7); assert.equal(sets.at(-1)[1], 30);
console.log('miss | saved with ttl', sets.at(-1)[1]);
console.log('ok');
