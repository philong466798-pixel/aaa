// Kiểm thử đọc DXF, chuyển mã chữ và nhận dạng bản vẽ
const test = require('node:test'), assert = require('node:assert'); require('../js/engine.js');
const C = require('../js/dxf.js'), D = require('../js/detect.js'), d = (...a) => a.join('\r\n') + '\r\n', near = (a, b, t = 1e-6) => assert.ok(Math.abs(a - b) <= t, `${a} khác ${b}`);
const ent = (...a) => C.read(d(0, 'SECTION', 2, 'ENTITIES', ...a, 0, 'ENDSEC', 0, 'EOF')).pages[0];

test('DXF: cung bulge nửa đường tròn', () => { const s = ent(0, 'LWPOLYLINE', 8, 0, 90, 2, 70, 0, 10, 0, 20, 0, 42, 1, 10, 10, 20, 0).groups[0].subs[0]; let L = 0; for (let k = 2; k < s.length; k += 2) { near(Math.hypot(s[k] - 5, s[k + 1]), 5, 1e-9); L += Math.hypot(s[k] - s[k - 2], s[k + 1] - s[k - 1]); } assert.ok(s[Math.floor(s.length / 4) * 2 + 1] < 0, 'bulge dương đi ngược chiều kim đồng hồ'); near(L, 5 * Math.PI, 0.05); });
test('DXF: khối lồng nhau, xoay, tỉ lệ, mảng', () => {
  const t = d(0, 'SECTION', 2, 'BLOCKS', 0, 'BLOCK', 2, 'A', 10, 1, 20, 0, 0, 'LINE', 8, 0, 10, 1, 20, 0, 11, 2, 21, 0, 0, 'ENDBLK', 0, 'BLOCK', 2, 'B', 10, 0, 20, 0, 0, 'INSERT', 8, 0, 2, 'A', 10, 5, 20, 0, 0, 'ENDBLK', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES', 0, 'INSERT', 8, 'L1', 2, 'B', 10, 100, 20, 0, 41, 2, 42, 2, 50, 90, 70, 2, 44, 10, 0, 'ENDSEC', 0, 'EOF');
  const g = C.read(t).pages[0].groups; assert.equal(g.length, 1); assert.equal(g[0].layer, 'L1'); assert.equal(g[0].subs.length, 2); g[0].subs[0].forEach((v, k) => near(v, [100, 10, 100, 12][k])); g[0].subs[1].forEach((v, k) => near(v, [100, 20, 100, 22][k]));
});
test('DXF: chữ, ký hiệu, định dạng MTEXT', () => { assert.equal(C.special('3%%c20 \\U+0110%%p0.000'), '3Ø20 Đ±0.000'); assert.equal(C.mtext('{\\fArial|b0|i0;\\H2.5x;D\\H0.7x;\\S1/2;}\\P300x600'), 'D1/2\n300x600'); const p = ent(0, 'MTEXT', 8, 0, 10, 0, 20, 100, 40, 10, 71, 1, 1, 'A\\PB'); near(p.texts[0].y, 90); near(p.texts[1].y, 90 - 16.2); });
test('DXF: kích thước, đơn vị, thực thể chưa hỗ trợ', () => { const t = C.read(d(0, 'SECTION', 2, 'HEADER', 9, '$INSUNITS', 70, 6, 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES', 0, 'DIMENSION', 8, 0, 70, 32, 10, 0, 20, 5, 11, 3, 21, 5, 13, 0, 23, 0, 14, 6, 24, 0, 42, 6, 0, 'REGION', 8, 0, 0, 'ENDSEC', 0, 'EOF')); assert.equal(t.unit, 1000); assert.equal(t.pages[0].dims[0].v, 6); assert.equal(t.pages[0].skip.REGION, 1); });
test('DXF: báo lỗi rõ khi không phải DXF hoặc là bản nhị phân', () => { assert.throws(() => C.read('xin chào\nkhông phải\n'), /DXF/); assert.throws(() => C.decode(new TextEncoder().encode('AutoCAD Binary DXF\r\n\x1a\0').buffer), /nhị phân/); });

test('Chuyển mã VNI và TCVN3', () => {
  assert.equal(D.vni('MAËT CAÉT 1-1'), 'MẶT CẮT 1-1'); assert.equal(D.vni('beâ toâng coát theùp daàm söôøn'), 'bê tông cốt thép dầm sườn'); assert.equal(D.vni('ñöôøng kính'), 'đường kính');
  assert.equal(D.tcvn3('®­êng kÝnh thÐp dÇm'), 'đường kính thép dầm'); assert.equal(D.tcvn3('3Ø20'), '3Ø20'); const T = [{ s: 'dầm Ø20', font: 'x' }, { s: 'à', font: 'x' }]; D.recode(T); assert.equal(T[0].s, 'dầm Ø20');
});
const S = C.read(C.sample()).pages[0], g = []; for (const q of S.groups) for (const s of q.subs) for (let k = 0; k + 3 < s.length; k += 2) g.push(s[k], s[k + 1], s[k + 2], s[k + 3]); const R = D.scan(S.texts, S.dots, { segs: g });
test('Nhận dạng tiết diện dầm và cột trên bản vẽ mẫu', () => {
  const [a, b, c] = R.secs; assert.deepEqual([a.b, a.h, a.top, a.bot, a.stir], [250, 500, [[2, 20], [2, 18]], [[2, 18]], { d: 8, s: 100 }]); assert.deepEqual([b.top, b.bot], [[[2, 20]], [[4, 20]]]); assert.deepEqual([c.kind, c.b, c.h, c.nx, c.ny, c.total, c.d], ['cot', 400, 400, 4, 4, 12, 20]); near(a.k, 1 / 4, 1e-3);
  assert.deepEqual(R.axes.map(x => `${x.n}=${x.v}`), ['1–2=6000', '2–3=6000', '3–4=6000', 'A–B=5400', 'B–C=3000']); assert.equal(R.slabs[0].h, 120); assert.deepEqual(R.cover, { 'dầm': 25, 'cột': 25, 'sàn': 15 });
});
test('Soát ghi chú: tìm đủ 5 lỗi cài sẵn, không báo thừa', () => { const m = R.notes.map(n => n.msg); assert.equal(m.length, 5, m.join('\n')); for (const k of [/Rbt của B25 ghi 1,2/, /2737:1995/, /D2 ghi nhiều/, /18200/, /Thống kê thép số 3.*Ø10/]) assert.ok(m.some(x => k.test(x)), String(k)); });
test('Soát giữa các tờ', () => { const x = D.cross([{ page: 1, r: { axes: [{ n: 'A–B', v: 8000 }], mats: [], names: [] } }, { page: 2, r: { axes: [{ n: 'A–B', v: 8500 }], mats: [], names: [{ name: 'D1', b: 200, h: 400 }] } }, { page: 3, r: { axes: [], mats: [], names: [{ name: 'D1', b: 200, h: 500 }] } }]); assert.equal(x.length, 2); });

test('Soát tên trục, chiều cao tầng và nhãn tầng', () => {
  const t = (s, x, y, rot = 0, h = 10) => ({ s, x, y, h, w: s.length * h * 0.6, rot, font: 'a' });
  const khung = (T, cao) => [t('A', 0, 0), t('B', 800, 0), t('C', 1100, 0), t('A', 1900, 0), t('8000', 380, 40), t('3000', 930, 40), t('8000', 1480, 40), t('+22.000', 2200, 200), t('+25.600', 2200, 560), t('+28.900', 2200, 920), t('3600', 2150, 370, Math.PI / 2), t(cao, 2150, 730, Math.PI / 2), ...T.map((n, k) => t('T' + n, -100, 190 + 360 * k))];
  const a = D.scan(khung([6, 7, 8], '3600')), b = D.scan(khung([7, 8, 9], '3300')), m = a.notes.map(n => n.msg); assert.equal(m.length, 2, m.join('\n')); assert.match(m.join('|'), /trục "A" ở vị trí 4 phải là "D"/); assert.match(m.join('|'), /Kích thước đứng ghi 3.600 mm.*chênh 3.300 mm/); assert.equal(b.notes.length, 1);
  assert.deepEqual(a.axes.map(e => e.n), ['A–B', 'B–C', 'C–D']); const x = D.cross([{ page: 5, r: a }, { page: 12, r: b }]); assert.equal(x.length, 1); assert.match(x[0].msg, /tầng 7 = \+22,000 \(tờ 12\) và \+25,600 \(tờ 5\); tầng 8/);
});

test('Bản vẽ ghi đúng thì không báo; mỗi lỗi cài thêm đều bị bắt', () => {
  const t = (s, x, y, rot = 0, h = 10) => ({ s, x, y, h, w: s.length * h * 0.6, rot, font: 'a' }), V = Math.PI / 2;
  // cột 220×300 ghi tổng 8Ø16, phóng 4 lần; mặt bằng 1:1 TL 1/100
  const ve = ({ truc = 'C', rs = 350, k = 4 } = {}) => { const g = [], dots = [], X = 3000, B = 220 * k, H = 300 * k; for (const [a, b, c, d] of [[0, 0, B, 0], [B, 0, B, H], [B, H, 0, H], [0, H, 0, 0]]) g.push(X + a, b, X + c, d);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== 1 || j !== 1) dots.push({ x: X + B * (0.15 + 0.35 * i), y: H * (0.12 + 0.38 * j), r: 8 * k });
    const T = [t('220', X + B / 2 - 60, -200, 0, 60), t('300', X - 200, H / 2, V, 60), t('8Ø16', X + B + 100, H, 0, 60), t('Ø6a150', X + B + 100, H / 2, 0, 60), t('MẶT CẮT C1-C1', X + B / 2 - 250, -400, 0, 60), t('TL: 1/25', X + B / 2 - 150, -520, 0, 60),
      t('4500', 2070, 6000, 0, 200), t('4200', 6420, 6000, 0, 200), t('4500', 10770, 6000, 0, 200), t('TL: 1/100', 6000, 4600, 0, 200), t('A', -3000, 7900, 0, 200), t('B', -3000, 11900, 0, 200), t(truc, -3000, 15900, 0, 200), t('4000', -1500, 9700, V, 200), t('4000', -1500, 13700, V, 200),
      t('S1 (h=120)', 3000, 9000, 0, 200), t(`Thép Ø<10: CB240-T, Rs = 210 MPa; Ø≥10: CB400-V, Rs = ${rs} MPa.`, 0, 20000, 0, 200)]; return D.scan(T, dots, { segs: g }); };
  const r = ve(); assert.deepEqual(r.notes, []); assert.equal(r.secs[0].kind, 'cot'); assert.deepEqual([r.secs[0].nx, r.secs[0].ny, r.secs[0].total, r.secs[0].d], [3, 3, 8, 16]); assert.equal(r.slabs[0].h, 120); assert.equal(r.mats.filter(m => /Rs/.test(m.what)).length, 2);
  for (const [o, re] of [[{ truc: 'A' }, /vị trí 3 phải là "C"/], [{ rs: 365 }, /Rs của CB400-V ghi 365/], [{ k: 2.2 }, /khoảng 1\/45, ghi TL 1\/25/]]) { const m = ve(o).notes.map(n => n.msg); assert.equal(m.length, 1, m.join('\n')); assert.match(m[0], re); }
});
