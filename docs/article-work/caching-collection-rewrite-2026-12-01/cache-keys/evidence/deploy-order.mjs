// Search request orders for Figure 9: six requests from old (o) and new (n) servers with
// one expiry (X). Keeps orders where one key shows both £2,000 and an error, saving over
// builds every time, and the version in the key builds fewer times than leaving it.
// Usage: node deploy-order.mjs 6
function sim(order, policy) {
  const store = new Map(); const out = [];
  for (const s of order) {
    if (s === 'X') { store.clear(); continue; }
    const mine = s === 'n' ? 2 : 1, key = policy === 'key' ? mine : 0, f = store.get(key);
    let built = false, ok = true, kind;
    if (!f) { built = true; store.set(key, mine); kind='fill'; }
    else if (policy === 'none') { if (f !== mine) { ok = false; kind = mine === 1 ? '2000' : 'err'; } else kind='hit'; }
    else if (f === mine) kind='hit';
    else if (policy === 'over') { built = true; store.set(key, mine); }
    else built = true;
    out.push({ built, ok, kind });
  }
  return out;
}
const res = [];
const reqs = ['o','n'];
const N = +process.argv[2]; for (let m = 0; m < (1<<N); m++) for (let x = 1; x < N; x++) {
  const o = [...Array(N)].map((_, i) => reqs[(m >> i) & 1]);
  const order = [...o.slice(0, x), 'X', ...o.slice(x)];
  const r = Object.fromEntries(['none','over','leave','key'].map(p => [p, sim(order, p)]));
  const none = r.none.map(z => z.kind);
  if (!none.includes('2000') || !none.includes('err')) continue;
  const b = p => r[p].filter(z => z.built).length;
  res.push([order.join(''), none.join(','), b('over'), b('leave'), b('key')]);
}
const all = res.filter(r => r[2] === r[0].replace("X","").length && r[4] < r[3]); all.sort((a,b)=> (a[4]-b[4]) || ((b[3]-b[4])-(a[3]-a[4]))); console.log(all.slice(0,8).map(r=>r.join("  ")).join("\n")); process.exit();
console.log(res.slice(0, 15).map(r => r.join('  ')).join('\n'));
