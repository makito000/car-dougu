// Official vectors: AUTOSAR FO PRS E2E Protocol R24-11 (sections 6.5.5 onward)
const C = require('./core.js');
let fail = 0, n = 0;
const H = s => s.trim().split(/\s+/).map(x => parseInt(x, 16));
const hx = a => a.map(x => x.toString(16).padStart(2, '0')).join(' ');
function t(name, prof, cfg, len, counter, expect) {
  n++;
  const r = C.e2e[prof].protect(new Array(len).fill(0), cfg, counter);
  const ok = hx(r.data) === hx(H(expect)) && C.e2e[prof].check(r.data, cfg).ok;
  if (!ok) { fail++; console.log('FAIL', name, '\n  got ', hx(r.data), '\n  want', hx(H(expect))); }
}
const p1 = m => ({ dataId: 0x123, mode: m, crcOff: 0, cntOff: 8, nibOff: 12 });
[['both',0,'cc 00'],['both',1,'91 01'],['alt',0,'ce 00'],['alt',1,'02 01'],['low',0,'ce 00'],['low',1,'93 01'],['nibble',0,'2a 10'],['nibble',1,'77 11']]
  .forEach(([m,c,e]) => t('P01 '+m+' '+c, 'p01', p1(m), 8, c, e + ' 00 00 00 00 00 00'));
const ids = [...Array(16)].map((_, i) => i + 1);
[[0,'0e'],[1,'1b'],[2,'98'],[3,'31'],[4,'0d'],[5,'18'],[6,'9b'],[7,'65'],[8,'08'],[9,'1d'],[10,'9e'],[11,'37'],[12,'0b'],[13,'1e'],[14,'9d'],[15,'cd']]
  .forEach(([c,e]) => t('P02 c'+c, 'p02', { idList: ids }, 8, c, e + ' ' + c.toString(16).padStart(2,'0') + ' 00 00 00 00 00 00'));
t('P04 off0', 'p04', { dataId: 0x0a0b0c0d, offset: 0 }, 16, 0, '00 10 00 00 0a 0b 0c 0d 86 2b 05 56 00 00 00 00');
t('P04 off8', 'p04', { dataId: 0x0a0b0c0d, offset: 8 }, 24, 0, '00 00 00 00 00 00 00 00 00 18 00 00 0a 0b 0c 0d 69 d7 50 2e 00 00 00 00');
t('P05 off0', 'p05', { dataId: 0x1234, offset: 0 }, 8, 0, '1c ca 00 00 00 00 00 00');
t('P05 off8', 'p05', { dataId: 0x1234, offset: 8 }, 16, 0, '00 00 00 00 00 00 00 00 28 91 00 00 00 00 00 00');
t('P06 off0', 'p06', { dataId: 0x1234, offset: 0 }, 8, 0, 'b1 55 00 08 00 00 00 00');
t('P06 off8', 'p06', { dataId: 0x1234, offset: 8 }, 16, 0, '00 00 00 00 00 00 00 00 4e b7 00 10 00 00 00 00');
t('P07 off0', 'p07', { dataId: 0x0a0b0c0d, offset: 0 }, 24, 0, '1f b2 e7 37 fc ed bc d9 00 00 00 18 00 00 00 00 0a 0b 0c 0d 00 00 00 00');
t('P07 off8', 'p07', { dataId: 0x0a0b0c0d, offset: 8 }, 32, 0, '00 00 00 00 00 00 00 00 17 f7 c8 17 32 38 65 a8 00 00 00 20 00 00 00 00 0a 0b 0c 0d 00 00 00 00');
console.log(`${n - fail}/${n} official vectors passed`);
process.exit(fail ? 1 : 0);
