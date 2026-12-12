const Core = (() => {
  // ---------- CRC (parameterized, Rocksoft model, width 8..64) ----------
  const revN = (v, w) => { let r = 0n; for (let i = 0n; i < BigInt(w); i++) { r = (r << 1n) | (v & 1n); v >>= 1n; } return r; };
  // AUTOSAR-style call: start/isFirst semantics of Crc_CalculateCRCxx
  function crcAS(bytes, p, start, first) {
    const W = BigInt(p.width), mask = (1n << W) - 1n, top = 1n << (W - 1n), poly = BigInt(p.poly) & mask, xo = BigInt(p.xorout) & mask;
    let reg;
    if (first) reg = BigInt(p.init) & mask;
    else { const s = (BigInt(start) ^ xo) & mask; reg = p.refout ? revN(s, p.width) : s; }
    for (const b0 of bytes) {
      const b = p.refin ? revN(BigInt(b0), 8) : BigInt(b0);
      reg ^= b << (W - 8n);
      for (let i = 0; i < 8; i++) reg = (reg & top) ? ((reg << 1n) ^ poly) & mask : (reg << 1n) & mask;
    }
    if (p.refout) reg = revN(reg, p.width);
    return (reg ^ xo) & mask;
  }
  function crc(bytes, p) { return crcAS(bytes, p, 0n, true); }
  function crcOld(bytes, p) {
    const W = BigInt(p.width), mask = (1n << W) - 1n, top = 1n << (W - 1n), poly = BigInt(p.poly) & mask;
    let reg = BigInt(p.init) & mask;
    for (const b0 of bytes) {
      const b = p.refin ? revN(BigInt(b0), 8) : BigInt(b0);
      reg ^= b << (W - 8n);
      for (let i = 0; i < 8; i++) reg = (reg & top) ? ((reg << 1n) ^ poly) & mask : (reg << 1n) & mask;
    }
    if (p.refout) reg = revN(reg, p.width);
    return (reg ^ BigInt(p.xorout)) & mask;
  }
  const presets = [
    { id: 'j1850', name: 'CRC8 SAE J1850', use: 'E2E Profile 1 / 11', width: 8, poly: '0x1D', init: '0xFF', refin: false, refout: false, xorout: '0xFF', check: '0x4B' },
    { id: 'h2f', name: 'CRC8H2F', use: 'E2E Profile 2 / 22', width: 8, poly: '0x2F', init: '0xFF', refin: false, refout: false, xorout: '0xFF', check: '0xDF' },
    { id: 'ccitt', name: 'CRC16 CCITT-FALSE', use: 'E2E Profile 5 / 6', width: 16, poly: '0x1021', init: '0xFFFF', refin: false, refout: false, xorout: '0x0000', check: '0x29B1' },
    { id: 'arc', name: 'CRC16 ARC', use: 'AUTOSAR Crc 16bit ARC', width: 16, poly: '0x8005', init: '0x0000', refin: true, refout: true, xorout: '0x0000', check: '0xBB3D' },
    { id: 'crc32', name: 'CRC32 (IEEE 802.3)', use: 'イーサネット, ZIP など', width: 32, poly: '0x04C11DB7', init: '0xFFFFFFFF', refin: true, refout: true, xorout: '0xFFFFFFFF', check: '0xCBF43926' },
    { id: 'p4', name: 'CRC32P4', use: 'E2E Profile 4 / 44', width: 32, poly: '0xF4ACFB13', init: '0xFFFFFFFF', refin: true, refout: true, xorout: '0xFFFFFFFF', check: '0x1697D06A' },
    { id: 'crc64', name: 'CRC64 (ECMA-182)', use: 'E2E Profile 7', width: 64, poly: '0x42F0E1EBA9EA3693', init: '0xFFFFFFFFFFFFFFFF', refin: true, refout: true, xorout: '0xFFFFFFFFFFFFFFFF', check: '0x995DC9BBDF1939FA' },
  ];
  const ascii = s => Array.from(new TextEncoder().encode(s));
  function parseHex(s) {
    const t = s.replace(/0x/gi, '').replace(/[\s,:;_-]+/g, '');
    if (t.length === 0) return [];
    if (!/^[0-9a-f]+$/i.test(t) || t.length % 2) return null;
    const out = []; for (let i = 0; i < t.length; i += 2) out.push(parseInt(t.slice(i, i + 2), 16)); return out;
  }
  const hex = (v, w) => '0x' + v.toString(16).toUpperCase().padStart(Math.ceil(w / 4), '0');
  function selfTest() { return presets.map(p => ({ name: p.name, ok: crc(ascii('123456789'), p) === BigInt(p.check) })); }

  // ---------- Signal bit layout (DBC convention) ----------
  // Returns bit positions LSB-first, or null if out of range.
  function positions(start, len, order, totalBits) {
    const list = [];
    if (order === 'intel') { for (let i = 0; i < len; i++) list.push(start + i); }
    else { let pos = start; for (let i = 0; i < len; i++) { list.push(pos); pos = (pos % 8 === 0) ? pos + 15 : pos - 1; } list.reverse(); }
    return list.every(p => p >= 0 && p < totalBits) ? list : null;
  }
  const getBit = (d, p) => (d[p >> 3] >> (p & 7)) & 1;
  function decode(data, pos, signed) {
    let raw = 0n; pos.forEach((p, i) => { if (getBit(data, p)) raw |= 1n << BigInt(i); });
    const L = BigInt(pos.length);
    if (signed && pos.length > 0 && (raw >> (L - 1n)) & 1n) raw -= 1n << L;
    return raw;
  }
  function encode(data, pos, raw) {
    const L = BigInt(pos.length), u = ((raw % (1n << L)) + (1n << L)) % (1n << L);
    const d = data.slice();
    pos.forEach((p, i) => { const b = Number((u >> BigInt(i)) & 1n); d[p >> 3] = b ? d[p >> 3] | (1 << (p & 7)) : d[p >> 3] & ~(1 << (p & 7)); });
    return d;
  }
  function rawRange(len, signed) {
    const L = BigInt(len);
    return signed ? [-(1n << (L - 1n)), (1n << (L - 1n)) - 1n] : [0n, (1n << L) - 1n];
  }
  function physToRaw(phys, factor, offset, len, signed) {
    const r = BigInt(Math.round((phys - offset) / factor));
    const [lo, hi] = rawRange(len, signed);
    return { raw: r < lo ? lo : r > hi ? hi : r, clipped: r < lo || r > hi };
  }

  // ---------- CAN bit timing ----------
  function bitTiming(clkHz, rate, sp, o = {}) {
    const nMin = o.nMin ?? 8, nMax = o.nMax ?? 80, brpMax = o.brpMax ?? 64, t1Max = o.t1Max ?? 256, t2Max = o.t2Max ?? 128;
    const res = [];
    for (let brp = 1; brp <= brpMax; brp++) {
      if (clkHz % (brp * rate) !== 0) continue;
      const n = clkHz / (brp * rate);
      if (n < nMin || n > nMax) continue;
      let t1 = Math.round(n * sp) - 1;
      t1 = Math.max(1, Math.min(t1, n - 2, t1Max));
      const t2 = n - 1 - t1;
      if (t2 < 1 || t2 > t2Max) continue;
      res.push({ brp, n, tq: brp / clkHz, prop_seg1: t1, seg2: t2, sjw: t2, sp: (1 + t1) / n });
    }
    res.sort((a, b) => Math.abs(a.sp - sp) - Math.abs(b.sp - sp) || b.n - a.n);
    return res;
  }

  // ---------- AUTOSAR E2E ----------
  const P = id => presets.find(x => x.id === id);
  const C8 = (b, s, f) => Number(crcAS(b, P('j1850'), BigInt(s), f));
  const H2F = (b, s, f) => Number(crcAS(b, P('h2f'), BigInt(s), f));
  const C16 = (b, s, f) => Number(crcAS(b, P('ccitt'), BigInt(s), f));
  const be = (d, o, n) => { let v = 0n; for (let i = 0; i < n; i++) v = (v << 8n) | BigInt(d[o + i]); return v; };
  const putBe = (d, o, n, v) => { v = BigInt(v); for (let i = n - 1; i >= 0; i--) { d[o + i] = Number(v & 0xFFn); v >>= 8n; } };
  const nib = (d, bit) => (d[bit >> 3] >> (bit & 7)) & 0xF;
  const putNib = (d, bit, v) => { const sh = bit & 7; d[bit >> 3] = (d[bit >> 3] & ~(0xF << sh)) | ((v & 0xF) << sh); };

  // Profile 1. cfg: {dataId, mode:'both'|'alt'|'low'|'nibble', crcOff, cntOff, nibOff} offsets in bits
  function p01crc(d, cfg, counter) {
    const lo = cfg.dataId & 0xFF, hi = (cfg.dataId >> 8) & 0xFF;
    let c;
    if (cfg.mode === 'both') { c = C8([lo], 0xFF, false); c = C8([hi], c, false); }
    else if (cfg.mode === 'alt') c = C8([counter % 2 === 0 ? lo : hi], 0xFF, false);
    else if (cfg.mode === 'low') c = C8([lo], 0xFF, false);
    else { c = C8([lo], 0xFF, false); c = C8([0], c, false); }
    const cb = cfg.crcOff >> 3;
    if (cb > 0) { c = C8(d.slice(0, cb), c, false); c = C8(d.slice(cb + 1), c, false); }
    else c = C8(d.slice(1), c, false);
    return c ^ 0xFF;
  }
  function p01(d0, cfg, counter) {
    const d = d0.slice();
    putNib(d, cfg.cntOff, counter);
    if (cfg.mode === 'nibble') putNib(d, cfg.nibOff, (cfg.dataId >> 8) & 0xF);
    const c = p01crc(d, cfg, counter);
    d[cfg.crcOff >> 3] = c;
    return { data: d, crc: c, crcWidth: 8 };
  }
  function p01check(d, cfg) {
    const counter = nib(d, cfg.cntOff), c = p01crc(d, cfg, counter), rx = d[cfg.crcOff >> 3];
    const nibOk = cfg.mode !== 'nibble' || nib(d, cfg.nibOff) === ((cfg.dataId >> 8) & 0xF);
    return { ok: c === rx && nibOk, expected: c, received: rx, counter, crcWidth: 8, note: nibOk ? '' : 'Data IDのニブルが一致しません' };
  }

  // Profile 2. cfg: {idList:[16 bytes]}; CRC byte0, counter low nibble byte1
  function p02crc(d, cfg, counter) { let c = H2F(d.slice(1), 0xFF, true); return H2F([cfg.idList[counter & 0xF]], c, false); }
  function p02(d0, cfg, counter) { const d = d0.slice(); putNib(d, 8, counter); const c = p02crc(d, cfg, counter & 0xF); d[0] = c; return { data: d, crc: c, crcWidth: 8 }; }
  function p02check(d, cfg) { const counter = nib(d, 8), c = p02crc(d, cfg, counter); return { ok: c === d[0], expected: c, received: d[0], counter, crcWidth: 8 }; }

  // Profile 4. cfg: {dataId (32bit), offset (bytes)}; header BE: len(2) cnt(2) id(4) crc(4)
  function p04crc(d, o) { const p4 = P('p4'); let c = crcAS(d.slice(0, o + 8), p4, 0n, true); return crcAS(d.slice(o + 12), p4, c, false); }
  function p04(d0, cfg, counter) {
    const d = d0.slice(), o = cfg.offset;
    putBe(d, o, 2, d.length); putBe(d, o + 2, 2, counter & 0xFFFF); putBe(d, o + 4, 4, cfg.dataId >>> 0);
    const c = p04crc(d, o); putBe(d, o + 8, 4, c); return { data: d, crc: c, crcWidth: 32 };
  }
  function p04check(d, cfg) {
    const o = cfg.offset, c = p04crc(d, o), rx = be(d, o + 8, 4), len = Number(be(d, o, 2)), id = Number(be(d, o + 4, 4));
    const notes = []; if (len !== d.length) notes.push(`Lengthフィールド(${len})が実際の長さ(${d.length})と違います`); if (id !== (cfg.dataId >>> 0)) notes.push('Data IDが設定値と違います');
    return { ok: c === rx && !notes.length, expected: c, received: rx, counter: Number(be(d, o + 2, 2)), crcWidth: 32, note: notes.join(' / ') };
  }

  // CRC over data excluding the CRC field [o, o+w): prefix Data[0..o) first (if any), then Data[o+w..)
  function skipCrc(d, o, w, fn, start) {
    if (o > 0) { const c = fn(d.slice(0, o), start, true); return fn(d.slice(o + w), c, false); }
    return fn(d.slice(w), start, true);
  }
  // Profile 5. cfg {dataId, offset(bytes)}: CRC16 little-endian at o, counter at o+2. DataID low then high.
  function p05crc(d, cfg) { const o = cfg.offset; let c = skipCrc(d, o, 2, C16, 0xFFFF); c = C16([cfg.dataId & 0xFF], c, false); return C16([(cfg.dataId >> 8) & 0xFF], c, false); }
  function p05(d0, cfg, counter) { const d = d0.slice(), o = cfg.offset; d[o + 2] = counter & 0xFF; const c = p05crc(d, cfg); d[o] = c & 0xFF; d[o + 1] = c >> 8; return { data: d, crc: c, crcWidth: 16 }; }
  function p05check(d, cfg) { const o = cfg.offset, c = p05crc(d, cfg), rx = d[o] | (d[o + 1] << 8); return { ok: c === rx, expected: c, received: rx, counter: d[o + 2], crcWidth: 16 }; }

  // Profile 6. header BE at o: CRC(2) Length(2) counter(1). DataID high then low.
  function p06crc(d, cfg) { const o = cfg.offset; let c = skipCrc(d, o, 2, C16, 0xFFFF); c = C16([(cfg.dataId >> 8) & 0xFF], c, false); return C16([cfg.dataId & 0xFF], c, false); }
  function p06(d0, cfg, counter) { const d = d0.slice(), o = cfg.offset; putBe(d, o + 2, 2, d.length); d[o + 4] = counter & 0xFF; const c = p06crc(d, cfg); putBe(d, o, 2, c); return { data: d, crc: c, crcWidth: 16 }; }
  function p06check(d, cfg) { const o = cfg.offset, c = p06crc(d, cfg), rx = Number(be(d, o, 2)), len = Number(be(d, o + 2, 2)); const note = len !== d.length ? `Lengthフィールド(${len})が実際の長さ(${d.length})と違います` : ''; return { ok: c === rx && !note, expected: c, received: rx, counter: d[o + 4], crcWidth: 16, note }; }

  // Profile 7. header BE at o: CRC(8) Length(4) Counter(4) DataID(4)
  const C64 = (b, s, f) => crcAS(b, P('crc64'), BigInt(s), f);
  function p07crc(d, cfg) { return skipCrc(d, cfg.offset, 8, C64, 0n); }
  function p07(d0, cfg, counter) { const d = d0.slice(), o = cfg.offset; putBe(d, o + 8, 4, d.length); putBe(d, o + 12, 4, counter >>> 0); putBe(d, o + 16, 4, cfg.dataId >>> 0); const c = p07crc(d, cfg); putBe(d, o, 8, c); return { data: d, crc: c, crcWidth: 64 }; }
  function p07check(d, cfg) { const o = cfg.offset, c = p07crc(d, cfg), rx = be(d, o, 8), len = Number(be(d, o + 8, 4)), id = Number(be(d, o + 16, 4)); const n = []; if (len !== d.length) n.push(`Lengthフィールド(${len})が実際の長さ(${d.length})と違います`); if (id !== (cfg.dataId >>> 0)) n.push('Data IDが設定値と違います'); return { ok: c === rx && !n.length, expected: c, received: rx, counter: Number(be(d, o + 12, 4)), crcWidth: 64, note: n.join(' / ') }; }

  const e2e = {
    p01: { protect: p01, check: p01check, hdr: 2 }, p02: { protect: p02, check: p02check, hdr: 2 },
    p04: { protect: p04, check: p04check, hdr: 12 }, p05: { protect: p05, check: p05check, hdr: 3 },
    p06: { protect: p06, check: p06check, hdr: 5 }, p07: { protect: p07, check: p07check, hdr: 20 },
  };

  return { e2e, crcAS, crc, presets, ascii, parseHex, hex, selfTest, positions, decode, encode, rawRange, physToRaw, bitTiming };
})();
if (typeof module !== 'undefined') module.exports = Core;
