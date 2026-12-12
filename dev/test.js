const C = require('./core.js');
let fail = 0;
const eq = (name, a, b) => { const ok = a === b; if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name + (ok ? '' : ` got ${a} want ${b}`)); };

C.selfTest().forEach(t => eq('CRC check ' + t.name, t.ok, true));
eq('parseHex', JSON.stringify(C.parseHex('0x12 ab,CD')), '[18,171,205]');
eq('parseHex odd', C.parseHex('123'), null);

const T = 64;
const dec = (data, s, l, o, sg = false) => C.decode(data, C.positions(s, l, o, T), sg);
const d = a => { const x = new Array(8).fill(0); a.forEach((v, i) => x[i] = v); return x; };
eq('intel 0/8', dec(d([0xAB]), 0, 8, 'intel'), 0xABn);
eq('intel 0/16', dec(d([0x12, 0x34]), 0, 16, 'intel'), 0x3412n);
eq('moto 7/16', dec(d([0x12, 0x34]), 7, 16, 'motorola'), 0x1234n);
eq('moto 3/8', dec(d([0x0A, 0xB0]), 3, 8, 'motorola'), 0xABn);
eq('intel 4/8 cross', dec(d([0xB0, 0x0A]), 4, 8, 'intel'), 0xABn);
eq('signed -1', dec(d([0xFF]), 0, 8, 'intel', true), -1n);
eq('signed -128 moto', dec(d([0x80]), 7, 8, 'motorola', true), -128n);
eq('out of range', C.positions(60, 8, 'intel', T), null);
eq('moto out of range', C.positions(63, 16, 'motorola', T), null);

// roundtrip
let rt = true;
for (let k = 0; k < 2000; k++) {
  const o = Math.random() < .5 ? 'intel' : 'motorola', len = 1 + Math.floor(Math.random() * 32), s = Math.floor(Math.random() * 64), sg = Math.random() < .5;
  const pos = C.positions(s, len, o, T); if (!pos) continue;
  const [lo, hi] = C.rawRange(len, sg); const span = hi - lo + 1n;
  const v = lo + BigInt(Math.floor(Math.random() * Number(span > 1000000n ? 1000000n : span)));
  const bg = Array.from({ length: 8 }, () => Math.floor(Math.random() * 256));
  const e = C.encode(bg, pos, v);
  if (C.decode(e, pos, sg) !== v) { rt = false; console.log(o, s, len, v); break; }
  const set = new Set(pos);
  for (let p = 0; p < 64; p++) if (!set.has(p) && (((e[p >> 3] >> (p & 7)) & 1) !== ((bg[p >> 3] >> (p & 7)) & 1))) { rt = false; console.log('touched', p); break; }
}
eq('encode/decode roundtrip + no side effects', rt, true);
eq('physToRaw', C.physToRaw(100, 0.25, -50, 12, false).raw, 600n);
eq('physToRaw clip', C.physToRaw(1e9, 1, 0, 8, false).clipped, true);

const bt = C.bitTiming(80e6, 500e3, 0.8);
eq('bt best sp', bt[0].sp, 0.8);
eq('bt best n', bt[0].n, 80);
eq('bt exact', bt.every(r => 80e6 / (r.brp * r.n) === 500e3), true);
const bt2 = C.bitTiming(40e6, 2e6, 0.75, { nMin: 5 });
eq('bt fd 2M', bt2[0].n === 20 && bt2[0].sp === 0.75, true);
console.log(fail ? `${fail} FAILED` : 'ALL PASSED');
process.exit(fail ? 1 : 0);
