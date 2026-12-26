// Kiểm thử cột tròn, vách, thép, tổ hợp, động đất, móng cọc bằng lời giải độc lập
const test = require('node:test'), assert = require('node:assert');
const K = require('../js/engine.js'); for (const m of ['load', 'steel', 'wall', 'found']) require(`../js/engine-${m}.js`);
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), `${m} được ${a}, mong đợi ${b}`), A = d => Math.PI * d * d / 4;
const chk = (R, n) => { const c = R.checks.find(q => q.name === n); assert.ok(c, `thiếu kiểm tra "${n}" trong: ${R.checks.map(q => q.name).join(', ')}`); return c; };

test('Cột tròn: điểm giới hạn nằm trên nghiệm lưới thớ 2D', () => {
  const o = { sec: 'C', b: 500, h: 1, L: 0.5, c: 25, psx: 1, psy: 1, kl: 0.8, conc: 'B25', gb: 1, steel: 'CB400-V', nb: 10, nx: 3, ny: 3, d: 20, dsw: 8, s: 200, combos: [{ N: 1200, Mx: 150, My: 0 }] };
  const r = K.column(o), q = r.out.res[0], bars = r.out.bars, cap = q.cap, H = 500, N0 = 160;
  assert.equal(bars.length, 10); for (const p of bars) near(Math.hypot(p.x, p.y), 250 - 25 - 8 - 10, 1e-9);
  // dò c bằng lưới để có cùng N rồi so mô men
  const at = c => { let N = 0, M = 0; const eu = c > H ? 0.0035 - 0.0015 * (c - H) / c : 0.0035; for (let a = 0; a < N0; a++) for (let b = 0; b < N0; b++) { const x = -250 + (a + .5) * H / N0, y = -250 + (b + .5) * H / N0; if (x * x + y * y > 62500) continue; const e = eu * (1 - (250 - y) / c); if (e > 0) { const F = 14.5 * Math.min(1, e / 0.0015) * (H / N0) ** 2; N += F; M += F * y; } } for (const p of bars) { const e = eu * (1 - (250 - p.y) / c), F = Math.max(-350, Math.min(350, 2e5 * e)) * p.A; N += F; M += F * p.y; } return { N, M }; };
  let lo = 40, hi = 900; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; at(m).N < cap.N ? lo = m : hi = m; } near(at(lo).M, Math.hypot(cap.Mx, cap.My), 0.015, 'Mu cột tròn');
});

test('Vách: nén ngoài mặt phẳng và tương tác tính tay', () => {
  const i = { tw: 250, lw: 3000, hs: 3.3, psi: 1, lc: 500, nb: 8, db: 20, dv: 12, sv: 200, dh: 10, sh: 200, c: 25, conc: 'B30', steel: 'CB400-V', ssteel: 'CB300-V', gb: 1, eq: 'no', Hw: 30, ns: 9, combos: [{ N: 4000, M: 2000, Q: 600 }] };
  const r = K.wall(i), As = r.out.As, phi = 0.9 - 0.07 * (13.2 - 10) / 5; assert.equal(r.out.bars.length, 16 + 2 * (Math.round(2000 / 200) - 1)); near(As, 16 * A(20) + 18 * A(12), 1e-9); near(r.out.Nu, phi * (17 * 250 * 3000 + 350 * As) / 1e3, 1e-9);
  // nội lực giới hạn gần đúng với khối ứng suất chữ nhật 0,8c: sai khác nhỏ so với mô hình song tuyến
  const cap = r.out.res[0].cap; let best = 1e9; for (let c = 100; c < 4000; c += 1) { let N = 17 * 250 * Math.min(3000, 0.8 * c), M = N * (1500 - Math.min(3000, 0.8 * c) / 2); for (const b of r.out.bars) { const e = 0.0035 * (1 - (1500 - b.y) / c), F = Math.max(-350, Math.min(350, 2e5 * e)) * b.A; N += F; M += F * b.y; } const d = Math.abs(M / N - cap.Mx / cap.N); if (d < best) { best = d; i.Nr = N; } } near(cap.N, i.Nr, 0.03, 'N giới hạn');
});

test('Thép: φ nén đúng tâm khớp bảng', () => { for (const [l, k, v] of [[1, 'b', 0.948], [1, 'c', 0.901], [2, 'a', 0.881], [3, 'b', 0.643], [4, 'c', 0.397]]) near(K.phiC(l, k), v, 0.012, `φ(${l}, ${k})`); });
test('Thép: đặc trưng chữ I và dầm đơn giản tính tay', () => {
  const s = K.iSec(400, 200, 8, 13); near(s.A, 2 * 200 * 13 + 374 * 8, 1e-12); near(s.Ix, 8 * 374 ** 3 / 12 + 2 * (200 * 13 ** 3 / 12 + 200 * 13 * 193.5 ** 2), 1e-12);
  const g = Object.keys(K.GRADE)[0], r = K.steelBeam({ h: 400, b: 200, tw: 8, tf: 13, make: 'r', grade: g, M: 150, Q: 100, gc: 1, L: 6, brace: 'full', load: 'q', at: 'top', lef: 3, qn: 25, Pn: 10, fu: 250, sch: 'ss' });
  near(r.out.sg, 150e6 / s.Wx, 1e-9); near(r.out.ta, 100e3 * (200 * 13 * 193.5 + 8 * 187 ** 2 / 2) / (s.Ix * 8), 1e-9); near(r.out.fm, 5 * 25 * 6000 ** 4 / (384 * 206000 * s.Ix) + 10e3 * 6000 ** 3 / (48 * 206000 * s.Ix), 1e-3);
});
test('Liên kết: nhóm bu lông chịu mô men và đường hàn góc', () => {
  const g = Object.keys(K.GRADE)[0], o = { grade: g, t: 12, t2: 12, gc: 1, N: 0, Q: 120, M: 20, kind: 'cut', cls: '8.8', d: 20, nx: 2, ny: 3, sx: 80, sy: 70, e: 45, ns: 1 };
  const r = K.joint(o), J = 6 * 40 ** 2 + 4 * 70 ** 2; near(Math.max(...r.out.P.map(p => p.F)), Math.hypot(20e6 * 70 / J, 120e3 / 6 + 20e6 * 40 / J), 1e-9);
  near(chk(r, 'Cắt bu lông').ratio, Math.hypot(20e6 * 70 / J, 120e3 / 6 + 20e6 * 40 / J) / (332 * 314 * 0.9), 1e-9);
  const w = K.joint({ ...o, kind: 'weld', we: 'E46 (N46)', auto: 'no', kf: 6, lw: 210, sides: 2, M: 0, N: 0, Q: 150 }); near(w.out.weld.t * w.out.weld.A, 150e3, 1e-9); assert.ok([1680, 2400].some(a => Math.abs(w.out.weld.A - a) < 1e-9), String(w.out.weld.A));
});

test('Tổ hợp: 2 tải tạm thời, tính tay', () => {
  const C = (name, type, N, Mx, gf) => ({ name, type, N, Mx, My: 0, Q: 0, gf }), cs = [C('TT', 'G', 1000, 50, 1.1), C('HT', 'Q', 300, 20, 1.3), C('G', 'W', 100, 80, 2.1)], r = K.combos(cs, { gn: 1, fav: true, sign: true });
  near(Math.max(...r.uls.map(v => v.N)), 1100 + Math.max(390 + 0.9 * 210, 210 + 0.9 * 390), 1e-12); near(Math.max(...r.uls.map(v => v.Mx)), 55 + 168 + 0.9 * 26, 1e-12); near(Math.min(...r.uls.map(v => v.Mx)), 45 - 168, 1e-12);
  assert.ok(r.uls.every(v => Math.abs(v.N - v.terms.reduce((s, [c, x]) => s + c.N * x, 0)) < 1e-9)); near(Math.max(...r.sls.map(v => v.N)), 1000 + 300 + 0.9 * 100, 1e-12);
});
test('Động đất: phổ thiết kế và phân bố lực tầng', () => {
  const sp = [1.15, 0.2, 0.6, 2]; near(K.sdT(0.4, 0.1, sp, 3.9), 0.1 * 1.15 * 2.5 / 3.9, 1e-12); near(K.sdT(1.2, 0.1, sp, 3.9), 0.1 * 1.15 * 2.5 / 3.9 / 2, 1e-12); near(K.sdT(0, 0.1, sp, 3.9), 0.1 * 1.15 * 2 / 3, 1e-12); near(K.sdT(3, 0.1, sp, 3.9), 0.02, 1e-12, 'không nhỏ hơn β·ag');
  const r = K.seismic({ spec: 2, soil: 'C', agR: 0.08, gI: 1, q: 3.9, ct: 0.075, T1: 0, psi: 0.24, levels: Array.from({ length: 5 }, () => ({ h: 3.6, G: 5000, Q: 1000 })) }), T = 0.075 * 18 ** 0.75; near(r.out.T1, T, 1e-12); near(r.out.st.reduce((s, l) => s + l.F, 0), r.out.Fb, 1e-9); near(r.out.st[4].F / r.out.st[0].F, 5, 1e-9); near(r.out.st[0].V, r.out.Fb, 1e-9);
  assert.equal(K.specOf('Hồ Chí Minh'), '2'); assert.equal(K.specOf('Hà Nội'), '1');
});

test('Cọc chịu tải ngang: khớp nghiệm Reese và Matlock (nền tăng tuyến tính)', () => {
  const EI = 1000, k = 1000, T = (EI / k) ** 0.2; let p = K.winkler({ L: 10 * T, EI, ks: z => k * z, H: 1, M: 0 }); near(p[0].y * EI / T ** 3, 2.435, 0.01); near(Math.max(...p.map(q => Math.abs(q.M))) / T, 0.772, 0.01);
  p = K.winkler({ L: 10 * T, EI, ks: z => k * z, H: 1, M: 0, fixed: true }); near(p[0].y * EI / T ** 3, 0.928, 0.01); near(Math.abs(p[0].M) / T, 0.93, 0.01);
});
test('Cọc chịu tải ngang: nền đều khớp nghiệm Hetényi', () => { const EI = 1000, k = 1000, b = (k / (4 * EI)) ** 0.25, p = K.winkler({ L: 12 / b, EI, ks: () => k, H: 1, M: 0, np: 400 }); near(p[0].y, 2 * b / k, 0.01); near(Math.max(...p.map(q => Math.abs(q.M))), 0.3224 / b, 0.01); });
test('Lún khối quy ước: nền đồng nhất so với tích phân dày', () => {
  const o = { shape: 'sq', D: 400, L: 20, top: 2, nx: 3, ny: 3, sx: 1.2, sy: 1.2, N: 9000, conc: 'B30', nu: 0.35, Su: 10, layers: [{ name: '1', t: 60, g: 10, E: 20 }] }, r = K.settle(o), B = 2 * 1.2 + 0.4 + 2 * (0.6 - 0.2); near(r.out.B, B, 1e-12); near(r.out.p, 9000 / B / B, 1e-12);
  const H = r.out.zs - 22, n = 4000; let s = 0; for (let k = 0; k < n; k++) s += 0.8 * 4 * K.kCorner(B / 2, B / 2, (k + .5) * H / n) * r.out.p * H / n / 20000; near(r.out.rows.reduce((a, q) => a + q.ds, 0) / 100, s, 0.03);
});
