/* Mục sơ bộ: bảng hoạt tải, cân bằng tải, thép đã chọn phải qua được mục tính riêng */
const test = require('node:test'), assert = require('node:assert/strict'), KC = require('../js/engine.js');
for (const f of ['load', 'steel', 'wall', 'found', 'house']) require(`../js/engine-${f}.js`);
const MAU = { loai: 'nha', phong: 'o', p: 1.5, gp: 1.3, gf: 1.5, ngf: 1.3, gv: 0, mai: 'I3', L1: 4.5, nx: 3, L2: 5, ny: 2, n: 4, h1: 4.5, ht: 3.4, dp: 'auto', edge: 'fix', tb: 3.3, tg: 1.8, zone: 'II', terr: 'B', conc: 'B25', steel: 'CB400-V', ssteel: 'CB240-T', sls: 'CB300-T', psi: 1.2, red: 'no', found: 'don', Rn: 150, Df: 1.5, Pc: 400, Dp: 250, size: 'auto' };
const gan = (a, b, e = 1e-6, m) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${m || ''} ${a} ≠ ${b}`);
const CA = { 'nhà phố': {}, 'nhà ống': { L1: 4, nx: 4, L2: 5, ny: 1 }, 'văn phòng': { loai: 'vp', phong: 'lv', p: 2, gv: 1, tb: 1.8, tg: 0, L1: 8, nx: 3, L2: 8, ny: 2, n: 6, conc: 'B30', found: 'coc', Dp: 350, Pc: 1000 }, 'trường học': { loai: 'th', phong: 'hoc', p: 2, L1: 4, nx: 5, L2: 7.5, ny: 2, n: 3 }, 'một ô': { nx: 1, ny: 1, n: 1, L1: 6, L2: 6 }, 'siêu thị': { loai: 'tm', phong: 'ban', p: 5, tg: 0, L1: 8, nx: 2, L2: 8, ny: 2, n: 2, found: 'coc', Dp: 350, Pc: 1000 } };
const KQ = Object.fromEntries(Object.entries(CA).map(([k, o]) => [k, { i: { ...MAU, ...o }, R: KC.house({ ...MAU, ...o }) }]));

test('Sơ bộ: hoạt tải theo Bảng 4 TCVN 2737:2023', () => {
  const B = { A1: [1.5, 2], A2: [3], B1: [2], B2: [2], B3: [2], B4: [3], 'C1.1': [2], 'C1.2': [2], 'C1.3': [3], 'C1.4': [3], 'C2.1': [4], 'C2.2': [4], C3: [4], C4: [4], D1: [4], D2: [5] };
  for (const [k, h] of Object.entries(KC.HOUSE)) for (const r of h.r) assert.ok(B[r[2]].includes(r[3]), `${k} ${r}`);
  assert.deepEqual(Object.values(KC.ROOF).map(r => r[1]), [0.3, 0.7, 1.5, 4]);
});
test('Sơ bộ: hệ số giảm hoạt tải 6.7, 6.8', () => {
  gan(KC.houseLive('A1', 36), 0.4 + 0.6 / 2); gan(KC.houseLive('A1', 9), 1); gan(KC.houseLive('C1.1', 144), 0.5 + 0.5 / 2); gan(KC.houseLive('D2', 30), 1); gan(KC.houseLive('B1', 36, 4), 0.4 + 0.3 / 2);
});
test('Sơ bộ: khung một nhịp ngàm chân, so với công thức đóng', () => {
  // khung cổng chân ngàm, tải đều q, độ cứng tỉ đối k = (Ib/L)/(Ic/h): M góc = qL²/(6(k+2)), M chân = nửa trị đó
  const L = 6, h = 4, EIb = 3e4, EIc = 2e4, q = 10, F = KC.houseFrame({ L, nx: 1, hs: [h], EIb, EIc: [EIc, EIc] }), k = EIb / L / (EIc / h), S = F.solve({ b: [[0, 0, { s: [[0, L, q, q]], p: [] }]] }); gan(Math.abs(S.Ma[0]), q * L * L / (6 * (k + 2)) * 1, 1e-9); gan(Math.abs(S.Md[0]), q * L * L / (12 * (k + 2)), 1e-9);
  // lực ngang H ở đỉnh: cắt mỗi cột H/2, tổng mô men đầu cột = H·h
  const W = F.solve({ H: [12] }); gan(Math.abs(W.Mt[0] + W.Md[0] + W.Mt[1] + W.Md[1]), 12 * h, 1e-9);
});
test('Sơ bộ: tải sàn chia về dầm đủ diện tích', () => { for (const [a, c] of [[4, 5], [5, 4], [3, 9], [6, 6]]) { const A = (x, y) => KC.houseStrip(x, y).s.reduce((t, s) => t + (s[1] - s[0]) * (s[2] + s[3]) / 2, 0); gan(2 * A(a, c) + 2 * A(c, a), a * c, 1e-9); } });
test('Sơ bộ: tổng lực dọc chân cột bằng tổng tĩnh tải của nhà', () => {
  const i = { ...MAU, nx: 2, ny: 2, dp: 'no', zone: 'no', found: 'no' }, o = KC.house(i).out, s = o.s, N = id => { const q = o.C.find(c => c.id === id); return q.L.filter(c => c.t === 0).reduce((m, c) => Math.max(m, c.N), 0); }; // G + Q
  const san = o.g1 + 1.3 * i.p, mai = o.g1 + 1.3 * 0.7, A = 4 * i.L1 * i.L2, H = i.h1 + 3 * i.ht, dam = (b, h, tuong, tang) => 1.1 * (25 * b * (h - s.hs) / 1e6 + (tang ? tuong * (i.ht - h / 1e3) : 0));
  let T = A * (3 * san + mai) + 1.1 * 25 * H * (s.g[0] * s.g[1] + 8 * s.e[0] * s.e[1]) / 1e6; for (const [t, k] of [[1, 3], [0, 1]]) T += k * (2 * i.L1 * dam(s.b1, s.h1, i.tg, t) + 4 * i.L1 * dam(s.b1, s.h1, i.tb, t) + 2 * i.L2 * dam(s.b2, s.h2, i.tg, t) + 4 * i.L2 * dam(s.b2, s.h2, i.tb, t));
  gan(N('g') + 2 * N('a') + 2 * N('b') + 4 * N('c'), T, 0.004); // chất ô cờ có thể cho N lớn hơn chất đầy ở cột góc
});
for (const [ten, { i, R }] of Object.entries(KQ)) test(`Sơ bộ, ${ten}: tự chọn tiết diện đạt, thép qua được mục tính riêng`, () => {
  const o = R.out; assert.ok(R.ok, JSON.stringify(R.checks.filter(c => !c.ok)));
  assert.ok(KC.slab(o.slab.v).ok); assert.ok(o.slab.v.gf * 1 === i.gf + i.gv);
  for (const q of Object.values(o.B)) {
    assert.ok(KC.beam(q.T.v).ok, q.name + ' gối'); assert.ok(KC.beam(q.B.v).ok, q.name + ' nhịp'); gan(q.T.v.M, Math.max(q.U.Mg, 1)); assert.ok(q.B.v.M >= q.U.Mh - 1e-9 && q.B.v.M >= q.U.Mt - 1e-9); assert.ok(q.s1 <= 200 && q.s2 <= 250 && q.s1 <= q.s2);
    // hai thanh góc phải chịu được đường bao ngoài đoạn tăng cường, tính theo cánh tay đòn 0,9h0
    const T = q.T.v, h0 = q.h - 20 - q.dsw - T.d1 / 2; if (T.n1 + T.n2 > 2) q.U.X.forEach((x, k) => { const xa = x - q.U.X[0]; if (xa >= q.ltop && xa <= q.Ln / 2) assert.ok(-q.U.lo[k] <= 2 * KC.area(T.d1) * KC.STEEL[T.steel].Rs * 0.9 * h0 / 1e6 + 1e-6, `${q.name} x = ${xa}`); });
  }
  for (const q of o.C) { const v = { ...q.fit.v, fast: true, sel: null }; assert.ok(KC.column({ ...v, combos: q.L.map(c => ({ N: c.N, Mx: c.Mx, My: c.My })) }).ratio <= 1.005, q.name + ' với mọi tổ hợp'); const a = KC.column({ ...v, combos: v.combos.slice(0, 2) }), b = KC.column({ ...v, fast: false, combos: v.combos.slice(0, 2) }); gan(a.ratio, b.ratio, 2e-3, 'dò nhanh'); }
  for (const q of o.Fd) { const M = KC[q.k === 'don' ? 'footing' : 'pile'](q.v); for (const c of M.checks.filter(c => q.k === 'don' ? /Chọc thủng|Thép phương|Cắt phương/.test(c.name) : /đài|vật liệu/.test(c.name))) assert.ok(c.ok, `${q.name}: ${c.name}`); }
});
test('Sơ bộ: thép móng đủ cho mọi tổ hợp tính toán', () => {
  const { i, R } = KQ['nhà phố']; for (const q of R.out.Fd) { const c = R.out.C.find(k => k.id === q.id), s = q.s; for (const u of c.u) { const p = (u.N / s / s + 6 * (u.Mx + u.My) / s ** 3); assert.ok(p <= q.v.n * (q.v.N / s / s + 6 * (q.v.Ml + q.v.Mb) / s ** 3) * 1.005 + 0.5); assert.ok(u.N <= q.v.n * q.v.N * 1.005); } for (const b of c.base) assert.ok(b.N / s / s + 20 * i.Df <= i.Rn * 1.0001); }
});
test('Sơ bộ: phản lực đầu cọc khớp mục Cọc', () => { for (const q of KQ['văn phòng'].R.out.Fd) if (!q.one) { const M = KC.pile(q.v); gan(M.out.Nmax ?? M.out.Pmax ?? q.P, q.P, 0.01, q.name); } });
test('Sơ bộ: tải tăng thì nội lực tăng, nhập tay giữ nguyên tiết diện', () => {
  const T = { size: 'man', dp: 'no', hs: 120, b1: 250, d1h: 450, b2: 250, d2h: 500, bp: 200, hp: 350, cg1: 400, cg2: 400, cb1: 400, cb2: 400 }, a = KC.house({ ...MAU, ...T }), b = KC.house({ ...MAU, ...T, p: 4 }), c = KC.house({ ...MAU, ...T, zone: 'V' }); assert.equal(a.out.s.h1, 450); assert.ok(b.out.B.y.U.Mg > a.out.B.y.U.Mg && b.out.C[0].rows[0].N > a.out.C[0].rows[0].N); assert.ok(c.out.C[0].rows[0].Mx > a.out.C[0].rows[0].Mx);
  assert.ok(KC.house({ ...MAU, p: 1 }).warns.some(w => /nhỏ hơn mức tối thiểu/.test(w)));
});
