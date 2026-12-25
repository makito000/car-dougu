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
// UDS: hex values as listed publicly (Wikipedia "Unified Diagnostic Services" table, 2026-09;
// iso14229-1 crate response/code.rs; py-uds docs service list). Both sources agreed on every value.
const refSid = '10 11 14 19 22 23 24 27 28 29 2A 2C 2E 2F 31 34 35 36 37 38 3D 3E 83 84 85 86 87';
const refNrc = '10 11 12 13 14 21 22 24 25 26 31 33 34 35 36 37 38 39 3A 50 51 52 53 54 55 56 57 58 59 5A 5B 5C 5D 70 71 72 73 78 7E 7F 81 82 83 84 85 86 87 88 89 8A 8B 8C 8D 8F 90 91 92 93 94';
const hx2 = a => a.map(x => x[0].toString(16).toUpperCase().padStart(2, '0')).join(' ');
eq('UDS SID list = public list', hx2(C.udsServices), refSid);
eq('UDS NRC list = public list', hx2(C.udsNrcs), refNrc);
const nm = (l, v) => l.find(x => x[0] === v)[1];
eq('SID 0x27 name', nm(C.udsServices, 0x27), 'SecurityAccess');
eq('SID 0x31 name', nm(C.udsServices, 0x31), 'RoutineControl');
eq('SID 0x3E name', nm(C.udsServices, 0x3E), 'TesterPresent');
eq('NRC 0x31 name', nm(C.udsNrcs, 0x31), 'requestOutOfRange');
eq('NRC 0x33 name', nm(C.udsNrcs, 0x33), 'securityAccessDenied');
eq('NRC 0x7F name', nm(C.udsNrcs, 0x7F), 'serviceNotSupportedInActiveSession');
eq('NRC 0x8E undefined', C.nrcOf(0x8E), null);
eq('NRC 0xF5 maker specific', C.nrcOf(0xF5)[1], 'vehicleManufacturerSpecific');
const u1 = C.udsDecode([0x7F, 0x22, 0x31]);
eq('decode 7F 22 31', u1.kind + ' ' + u1.service[1] + ' ' + u1.nrc[1], 'negative ReadDataByIdentifier requestOutOfRange');
eq('decode 62 F1 90 (positive)', C.udsDecode([0x62, 0xF1, 0x90]).kind + ' ' + C.udsDecode([0x62]).service[1], 'positive ReadDataByIdentifier');
eq('decode C5 (positive 0x85)', C.udsDecode([0xC5]).service[1], 'ControlDTCSetting');
eq('decode 10 03 (request)', C.udsDecode([0x10, 0x03]).kind, 'request');
eq('decode 7F 31 (short)', C.udsDecode([0x7F, 0x31]).kind, 'neg-short');
eq('decode AA unknown', C.udsDecode([0xAA]).kind, 'unknown');
// CAN bus load: Davis, Burns, Bril, Lukkien, "CAN schedulability analysis: Refuted, revisited and revised",
// Real-Time Systems 35 (2007), Eq. 1-3 and Sec. 1.4 (7-byte, 11-bit ID, 125 kbit/s -> 125 bits, 1 ms).
eq('CAN std 8B worst = 135 bits', C.canFrameBits(8, false), 135);
eq('CAN ext 8B worst = 160 bits', C.canFrameBits(8, true), 160);
eq('CAN std 7B worst = 125 bits (paper 1.4)', C.canFrameBits(7, false), 125);
eq('CAN std 7B @125k = 1 ms (paper 1.4)', C.busLoad([{ ext: false, dlc: 7, periodMs: 10 }], 125000).rows[0].timeWorst, 0.001);
let simp = true; for (let s = 0; s <= 8; s++) if (C.canFrameBits(s, false) !== 55 + 10 * s || C.canFrameBits(s, true) !== 80 + 10 * s) simp = false;
eq('CAN Eq.1 = Eq.2 (55+10s) / Eq.3 (80+10s) for DLC 0-8', simp, true);
eq('CAN std 8B no stuffing = 111 bits', C.canFrameBits(8, false, false), 111);
eq('CAN DLC clipped to 8', C.canFrameBits(15, false), 135);
const bl = C.busLoad([{ ext: false, dlc: 8, periodMs: 10 }, { ext: true, dlc: 8, periodMs: 20, count: 2 }], 500000);
eq('bus load 500k', +(bl.worst * 100).toFixed(6), 2.7 + 3.2);
console.log(fail ? `${fail} FAILED` : 'ALL PASSED');
process.exit(fail ? 1 : 0);
