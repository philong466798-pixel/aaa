// Kiểm thử lõi tính toán bằng lời giải độc lập. Chạy: node --test tests/
const test = require('node:test'), assert = require('node:assert');
const K = require('../js/engine.js');
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), `${m} được ${a}, mong đợi ${b}`);
const A = d => Math.PI * d * d / 4;

test('Uốn cốt đơn: As thiết kế trả lại đúng M', () => {
  for (const M of [50e6, 120e6, 200e6]) {
    const p = { b: 250, h0: 450, a2: 40, Rb: 14.5, Rs: 350, Rsc: 350 };
    const d = K.flexDesign({ M, ...p }), As = d.As;
    const x = 350 * As / (14.5 * 250); near(14.5 * 250 * x * (450 - x / 2), M, 1e-9);
    near(K.flexCap({ As, ...p }).Mu, M, 1e-9);
  }
});
test('Uốn cốt kép và chữ T: thiết kế và kiểm tra khớp nhau', () => {
  const p = { b: 220, h0: 440, a2: 40, Rb: 11.5, Rs: 350, Rsc: 350 };
  const d = K.flexDesign({ M: 260e6, ...p }); assert.ok(d.As2 > 0);
  near(K.flexCap({ As: d.As, As2: d.As2, ...p }).Mu, 260e6, 1e-6);
  const t = { b: 250, bf: 1000, hf: 80, h0: 450, a2: 40, Rb: 14.5, Rs: 435, Rsc: 400 };
  for (const M of [300e6, 550e6]) { const q = K.flexDesign({ M, ...t }); near(K.flexCap({ As: q.As, ...t }).Mu, M, 1e-6); assert.equal(q.web, M > q.Mf); }
});
test('ξR theo TCVN 5574:2018', () => { near(K.xiR(350), 0.533, 2e-3); near(K.xiR(260), 0.583, 2e-3); near(K.xiR(435), 0.493, 2e-3); });

test('Cắt: đối chiếu cực tiểu giải tích khi q = 0', () => {
  // Qb + Qsw nhỏ nhất tại C = h0·sqrt(1,5Rbt·b/(0,75qsw)), giới hạn [h0; 2h0]
  const b = 250, h0 = 450, Rbt = 1.05, qsw = 170 * 2 * A(8) / 150;
  let C = Math.sqrt(1.5 * Rbt * b * h0 * h0 / (0.75 * qsw)); C = Math.min(2 * h0, Math.max(h0, C));
  const cap = 1.5 * Rbt * b * h0 * h0 / C + 0.75 * qsw * C;
  // ngoài 2h0: Qsw giữ nguyên, Qb giảm tới 0,5Rbt·b·h0 tại C = 3h0
  const far = 0.5 * Rbt * b * h0 + 1.5 * qsw * h0;
  near(K.shearCheck({ Q: 100e3, b, h0, Rbt, qsw }).ratio, 100e3 / Math.min(cap, far), 1e-3);
});

// Lời giải thớ lưới 2D độc lập (tiết diện phẳng)
function gridN(b, h, bars, Rb, Rs, Rsc, th, c) {
  const s = Math.sin(th), k = Math.cos(th), vm = b / 2 * s + h / 2 * k, H = 2 * vm; let et = 0.0035;
  if (c > H) et = 0.0035 - 0.0015 * (c - H) / c; let N = 0, Mx = 0, My = 0; const n = 200;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = -b / 2 + (i + .5) * b / n, y = -h / 2 + (j + .5) * h / n, e = et * (1 - (vm - x * s - y * k) / c);
    if (e > 0) { const F = Rb * Math.min(1, e / 0.0015) * b * h / n / n; N += F; Mx += F * y; My += F * x; }
  }
  for (const p of bars) { const e = et * (1 - (vm - p.x * s - p.y * k) / c), F = Math.max(-Rs, Math.min(Rsc, 2e5 * e)) * p.A; N += F; Mx += F * p.y; My += F * p.x; }
  return { N, Mx, My };
}
test('Cột: tích phân dải khớp lưới thớ 2D, cả nén xiên', () => {
  const b = 300, h = 500, bars = K.colBars(b, h, 45, 3, 4, 22), sec = K.colSection({ b, h, Rb: 14.5, Rs: 350, Rsc: 350, bars });
  for (const th of [0, 0.3, 0.9, Math.PI / 2]) for (const c of [150, 300, 500, 900]) {
    const a = sec(th, c), g = gridN(b, h, bars, 14.5, 350, 350, th, c);
    assert.ok(Math.abs(a.N - g.N) < 12e3 && Math.abs(a.Mx - g.Mx) < 2.5e6 && Math.abs(a.My - g.My) < 2.5e6, `${th} ${c} ${JSON.stringify([a, g])}`);
  }
});
test('Cột: nén đúng tâm và kéo đúng tâm', () => {
  const b = 400, h = 400, bars = K.colBars(b, h, 45, 3, 3, 20), As = 8 * A(20), sec = K.colSection({ b, h, Rb: 14.5, Rs: 350, Rsc: 350, bars });
  const H = Math.hypot(b, h);
  near(K.colRay(sec, H, 1e6, 0, 0).N, 14.5 * b * h + 350 * As, 2e-3);
  near(K.colRay(sec, H, -1e5, 0, 0).N, -350 * As, 5e-3);
});
test('Cột: nén lệch tâm phẳng so với phương pháp nội lực giới hạn 8.1.2.4 (lệch < 6 %)', () => {
  const b = 300, h = 500, a = 45, h0 = 455, As = 3 * A(22), Rb = 14.5, Rs = 350;
  const bars = K.colBars(b, h, a, 3, 2, 22), sec = K.colSection({ b, h, Rb, Rs, Rsc: Rs, bars });
  for (const N of [400e3, 700e3, 1000e3, 1500e3, 2000e3]) {
    let x = N / (Rb * b); const xr = K.xiR(Rs);
    if (x > xr * h0) x = (N + Rs * As * (1 + xr) / (1 - xr) - Rs * As) / (Rb * b + 2 * Rs * As / (h0 * (1 - xr)));
    const Mu = Rb * b * x * (h0 - x / 2) + Rs * As * (h0 - a) - N * (h0 - a) / 2;
    const r = K.colRay(sec, Math.hypot(b, h), N, Mu, 0); near(r.util, 1, 0.06, `N=${N}`);
  }
});
test('Cột: đối xứng khi đổi vai trò b-h và Mx-My', () => {
  const o = { conc: 'B25', steel: 'CB400-V', gb: 1, c: 25, dsw: 8, d: 20, s: 200, L: 3.6, kl: 0.8 };
  const r1 = K.column({ ...o, b: 300, h: 500, nx: 2, ny: 4, psx: 0.7, psy: 0.9, combos: [{ N: 1500, Mx: 120, My: 40 }] });
  const r2 = K.column({ ...o, b: 500, h: 300, nx: 4, ny: 2, psx: 0.9, psy: 0.7, combos: [{ N: 1500, Mx: 40, My: 120 }] });
  near(r1.checks[0].ratio, r2.checks[0].ratio, 2e-3);
});

test('TTGH2: vùng nén chữ nhật đã nứt theo nghiệm bậc hai', () => {
  const s = { b: 250, h: 500, As: 1000, As2: 0, a: 50, a2: 40 }, al = 15, r = K.cracked(s, al, al);
  const m = al * 1000 / 250, x = -m + Math.sqrt(m * m + 2 * m * 450); near(r.x, x, 1e-6); near(r.I, 250 * x ** 3 / 3 + al * 1000 * (450 - x) ** 2, 1e-6);
});
test('TTGH2: chưa nứt, không thép trở về tiết diện chữ nhật', () => {
  const u = K.uncracked({ b: 200, h: 400, As: 0, As2: 0, a: 40, a2: 40 }, 7); near(u.I, 200 * 400 ** 3 / 12, 1e-12); near(u.W, 200 * 400 ** 2 / 6, 1e-12);
});
test('Giới hạn võng Bảng M.1', () => { near(K.deflLimit(6000), 30, 1e-9); near(K.deflLimit(3000), 20, 1e-9); near(K.deflLimit(4500), 4500 / 175, 1e-9); });

test('Bản kê 4 cạnh: khớp bảng tra sơ đồ 1, 6, 9', () => {
  near(K.marcus(1, 1, 0, 0).m1, 0.0365, 3e-3); near(K.marcus(1, 1, 2, 2).m1, 0.0179, 3e-3); near(K.marcus(1, 1, 2, 2).kI, 0.0417, 2e-3);
  near(K.marcus(1, 1.5, 2, 2).m1, 0.0208, 3e-3); near(K.marcus(1, 1.5, 2, 2).kI, 0.0464, 2e-3); near(K.marcus(1, 1, 1, 1).m1, 0.0269, 3e-3);
});

test('Dầm liên tục: hệ số kinh điển', () => {
  const EI = 5e4, q = 10, L = 6, c = (n, l, r, ld) => K.beamCase(Array(n).fill({ L }), ld || Array(n).fill({ q }), EI, l, r, 200);
  let r = c(1, 'pin', 'pin'); near(r.spans[0][100].M, q * L * L / 8, 1e-9); near(-r.spans[0][100].w, 5 * q * L ** 4 / 384 / EI, 1e-9);
  r = c(2, 'pin', 'pin'); near(r.spans[0][200].M, -q * L * L / 8, 1e-9); near(r.reac[1], 1.25 * q * L, 1e-9);
  r = c(3, 'pin', 'pin'); near(r.spans[0][200].M, -0.1 * q * L * L, 1e-9); near(Math.max(...r.spans[0].map(p => p.M)), 0.08 * q * L * L, 1e-4); near(r.spans[1][100].M, 0.025 * q * L * L, 1e-9);
  r = c(1, 'fix', 'fix'); near(r.spans[0][0].M, -q * L * L / 12, 1e-9); near(r.spans[0][100].M, q * L * L / 24, 1e-9);
  r = c(1, 'fix', 'free'); near(r.spans[0][0].M, -q * L * L / 2, 1e-9); near(-r.spans[0][200].w, q * L ** 4 / 8 / EI, 1e-9);
  r = c(1, 'pin', 'pin', [{ P: 30, a: 2 }]); near(Math.max(...r.spans[0].map(p => p.M)), 30 * 2 * 4 / 6, 5e-3); near(r.spans[0][0].V, 20, 1e-9);
  r = c(1, 'fix', 'fix', [{ P: 30, a: 3 }]); near(r.spans[0][0].M, -30 * 6 / 8, 1e-9); near(-r.spans[0][100].w, 30 * 6 ** 3 / 192 / EI, 1e-9);
});
test('Dầm liên tục: bao hoạt tải cách nhịp (3 nhịp đều)', () => {
  const s = { L: 6, g: 0, p: 10, Pg: 0, Pp: 0, a: 0 }, r = K.contBeam({ spans: [s, s, s], b: 250, h: 500, conc: 'B25', left: 'pin', right: 'pin', gg: 1, gp: 1 });
  near(r.out.tb[0].Mmax, 0.1013 * 360, 2e-3); near(r.out.tb[1].Mmax, 0.075 * 360, 2e-3); near(r.out.mg, -0.1167 * 360, 2e-3);
});

test('Ứng suất dưới góc móng: khớp bảng', () => { near(K.kCorner(1, 1, 1), 0.1752, 1e-3); near(K.kCorner(2, 1, 1), 0.1999, 1e-3); near(K.kCorner(1, 1, 2), 0.0840, 2e-3); });
test('Hệ số A, B, D: khớp bảng TCVN 9362', () => {
  for (const [p, a, b, d] of [[10, 0.18, 1.73, 4.17], [20, 0.51, 3.06, 5.66], [30, 1.15, 5.59, 7.95]]) { const r = K.soilABD(p); near(r.A, a, 0.03); near(r.B, b, 5e-3); near(r.D, d, 5e-3); }
});
const FT = { N: 800, Ml: 0, Mb: 0, l: 2.2, b: 2.2, h: 500, a: 50, Df: 1.5, lc: 300, bc: 300, conc: 'B20', steel: 'CB300-V', gb: 1, n: 1.15, m1: 1, m2: 1, ktc: 1, phi: 18, cs: 15, g1: 18, g2: 18.5, Su: 8, d1: 14, s1: 150, d2: 14, s2: 150, layers: [{ t: 10, g: 18.5, E: 12 }] };
test('Móng đơn đúng tâm: tính tay', () => {
  const r = K.footing(FT), p0 = 920 / 4.84; near(r.out.ptb, 800 / 4.84 + 30, 1e-9);
  near(r.out.sl.M, p0 * 2.2 * 0.95 ** 2 / 2, 1e-9);
  const x = 0.75, F = 920 - p0 * x * x, Fu = 900 * 4 * x * 0.45; near(r.checks.find(c => c.name === 'Chọc thủng').ratio, F / Fu, 1e-9);
});
test('Móng đơn: mô men cánh móng lệch tâm so với tích phân số', () => {
  const r = K.footing({ ...FT, Ml: 80 }), W = 2.2 ** 3 / 6, p0 = 920 / 4.84, d = 1.15 * 80 / W; let M = 0;
  for (let k = 0; k < 1e4; k++) { const t = 0.95 * (k + .5) / 1e4; M += 2.2 * (p0 + d - 2 * d * t / 2.2) * (0.95 - t) * 0.95 / 1e4; } near(r.out.sl.M, M, 1e-6);
});

const PL = { meth: 'b25', shape: 'ci', D: 800, L: 20, top: 2, conc: 'B25', steel: 'CB400-V', nb: 12, db: 20, phi: 1, gcb: 0.85, g0: 1, gn: 1, gk: 1, kb: 120, kc: 6, fs: 10 / 3, fc: 1, N: 4000, Mx: 300, My: 200, nx: 2, ny: 2, sx: 2.4, sy: 2.4, ed: 0.8, wp: 'no', cap: 'no', nv: 1.15,
  layers: [{ name: 'Sét', type: 'c', t: 12, N: 8, cu: 0, g: 9 }, { name: 'Cát', type: 's', t: 20, N: 30, cu: 0, g: 10 }] };
test('Cọc SPT và phân phối tải nhóm cọc: tính tay', () => {
  const r = K.pile(PL), u = Math.PI * 0.8; near(r.out.Ru, 120 * 30 * u * 0.2 + u * (50 * 10 + 100 * 10), 1e-9);
  const W = 22 * 4 * 4 * 2; near(r.out.Pmax, (4000 + W) / 4 + 300 * 1.2 / 5.76 + 200 * 1.2 / 5.76, 1e-9);
});

test('Gió: k(ze), ze và tổng lực', () => {
  near(K.kz(10, 'B'), 1.0, 5e-3); assert.equal(K.zeOf(5, 20, 30), 20); assert.equal(K.zeOf(25, 50, 30), 30); assert.equal(K.zeOf(35, 50, 30), 50); assert.equal(K.zeOf(25, 90, 20), 25);
  const r = K.wind({ zone: 'II', terr: 'B', b: 20, h1: 4, ht: 3.3, n: 5, T1: 0.6, mat: 'rc', gf: 0, cd: 0.8, ch: 0.5, d: 20, aero: 'man', V50: 0 }); // H ≤ b → ze = H
  const H = 17.2; near(r.out.V, 0.852 * 0.95 * K.kz(H, 'B') * 1.3 * 0.85 * 20 * (H - 2), 1e-9);
});
test('Neo cốt thép: B25, CB400-V, Ø20', () => { const r = K.anchor({ d: 20, conc: 'B25', steel: 'CB400-V', pct: 50 }); near(r.L0, 350 * 20 / (4 * 2.625), 1e-9); near(r.lapT, 1.2 * r.L0, 1e-9); });

test('Độ võng dầm: phân tích từng bước với code thử độc lập', () => {
  const o = { sec: 'R', b: 250, h: 500, c: 25, dsw: 8, n1: 3, d1: 20, n2: 0, d2: 16, n3: 2, d3: 14, conc: 'B25', steel: 'CB400-V', ssteel: 'CB240-T', gb: 1, M: 130, Q: 100, q: 0, legs: 2, s: 150, sls: 'yes', Mn: 110, Ml: 85, L: 6, sch: 'ss', rh: 1, defl: 'total' };
  const r = K.beam(o), As = 3 * A(20), As2 = 2 * A(14), a = 43, a2 = 40, h0 = 457;
  const cur = (M, eps) => { // giải lặp cân bằng ứng suất trên tiết diện đã nứt
    const E = 18.5 / eps, al = 2e5 / E, Mcr = r.out.sls.Mcr, ps = 1 - 0.8 * Mcr / M; let lo = 1, hi = h0;
    for (let k = 0; k < 100; k++) { const x = (lo + hi) / 2, C = 250 * x / 2 + al * As2 * (x - a2) / x, T = al / ps * As * (h0 - x) / x; if (C > T) hi = x; else lo = x; }
    const x = lo, Mu1 = E / x * (250 * x ** 3 / 3 + al * As2 * (x - a2) ** 2 + al / ps * As * (h0 - x) ** 2); return M / Mu1 / x;
  };
  const f = 5 / 48 * 36e6 * (cur(110e6, .0015) - cur(85e6, .0015) + cur(85e6, .0028)); near(r.out.fT, f, 1e-6);
});
