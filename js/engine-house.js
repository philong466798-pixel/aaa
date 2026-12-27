/* Thiết kế sơ bộ từ kích thước nhà: loại phòng → hoạt tải (TCVN 2737:2023, Bảng 4) → khung phẳng hai phương → nội lực → thép và bố trí.
   Khung giải bằng phương pháp chuyển vị: ẩn là góc xoay nút và chuyển vị ngang từng tầng, bỏ qua biến dạng dọc trục.
   Đơn vị trong khung: kN, m. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else make(root.KC);
})(typeof self !== 'undefined' ? self : this, function (KC) {
  'use strict';
  const { Report, fmt: f, s_, CONC, STEEL, area, clamp, flexCap, colSection, colRay, colBars } = KC;
  const rd = x => Math.round(x * 1e6) / 1e6, up = (x, m) => rd(Math.ceil(x / m - 1e-9) * m), dn = (x, m) => rd(Math.floor(x / m + 1e-9) * m);

  /* ---------- Hoạt tải: TCVN 2737:2023, Bảng 4 ---------- */
  // [mã, tên, khu vực, qk kN/m²]. Phòng đầu tiên là phòng chính của loại nhà
  const HL = (kv, q = 3) => ['hl', 'Sảnh, hành lang, cầu thang', kv, q];
  const HOUSE = {
    nha: { t: 'Nhà phố, biệt thự', r: [['o', 'Phòng ở, bếp, vệ sinh', 'A1', 1.5], ['bc', 'Ban công, lô gia', 'A1', 2], HL('A2')], tb: 3.3, tg: 1.8, gv: 0 },
    cc: { t: 'Chung cư', r: [['o', 'Căn hộ', 'A1', 1.5], ['bc', 'Ban công, lô gia', 'A1', 2], HL('A2')], tb: 3.3, tg: 1.8, gv: 0 },
    ks: { t: 'Khách sạn, ký túc xá', r: [['ngu', 'Phòng ngủ', 'A1', 1.5], HL('A2'), ['an', 'Nhà hàng', 'C1.3', 3], ['hop', 'Phòng hội nghị', 'C2.1', 4]], tb: 3.3, tg: 1.8, gv: 0 },
    vp: { t: 'Văn phòng', r: [['lv', 'Phòng làm việc', 'B1', 2], HL('B4'), ['kt', 'Phòng kỹ thuật', 'B3', 2], ['hop', 'Phòng họp', 'C2.1', 4]], tb: 1.8, tg: 0, gv: 1 },
    th: { t: 'Trường học', r: [['hoc', 'Phòng học', 'C1.1', 2], ['tn', 'Phòng thí nghiệm, máy tính', 'B2', 2], ['doc', 'Phòng đọc', 'C1.2', 2], HL('C1.4'), ['hop', 'Hội trường', 'C2.1', 4]], tb: 3.3, tg: 1.8, gv: 0 },
    bv: { t: 'Bệnh viện, phòng khám', r: [['ngu', 'Buồng bệnh', 'A1', 1.5], ['lv', 'Phòng làm việc, xét nghiệm', 'B2', 2], HL('B4')], tb: 3.3, tg: 1.8, gv: 0 },
    nh: { t: 'Nhà hàng, quán cà phê', r: [['an', 'Phòng ăn', 'C1.3', 3], ['bep', 'Khu bếp', 'B2', 2], HL('C1.4')], tb: 3.3, tg: 0, gv: 0 },
    ch: { t: 'Cửa hàng bán lẻ', r: [['ban', 'Khu bán hàng', 'D1', 4]], tb: 3.3, tg: 0, gv: 0 },
    tm: { t: 'Siêu thị, trung tâm thương mại', r: [['ban', 'Khu bán hàng', 'D2', 5]], tb: 3.3, tg: 0, gv: 0 },
    ht: { t: 'Hội trường, rạp, nhà thờ', r: [['ghe', 'Khu ghế gắn cố định', 'C2.1', 4], HL('C2.2', 4)], tb: 3.3, tg: 0, gv: 0 },
    tl: { t: 'Triển lãm, phòng tập', r: [['tl', 'Triển lãm, trưng bày', 'C3', 4], ['tap', 'Phòng tập, phòng nhảy', 'C4', 4]], tb: 3.3, tg: 0, gv: 0 }
  };
  const ROOF = { H: ['Không sử dụng, chỉ sửa chữa', 0.3], I3: ['Có sử dụng, chỗ khác', 0.7], I2: ['Sân thượng nghỉ ngơi', 1.5], I1: ['Sân thượng tập trung đông người', 4] };
  // Hệ số giảm hoạt tải: 6.7 (một sàn, diện chịu tải A), 6.8 (n sàn)
  function live(kv, A, n = 1) {
    const ab = kv[0] === 'A' || kv[0] === 'B', c = ab ? 0.4 : 0.5, A1 = ab ? 9 : 36, p1 = A > A1 ? c + (1 - c) / Math.sqrt(A / A1) : 1;
    return n > 1 ? c + (p1 - c) / Math.sqrt(n) : p1;
  }

  /* ---------- Tải trên một nhịp ---------- */
  // tải: { s: [[x0, x1, q0, q1], …] kN/m, p: [[x, P], …] kN }
  const G3 = [[-Math.sqrt(0.6), 5 / 9], [0, 8 / 9], [Math.sqrt(0.6), 5 / 9]];
  const integ = (sg, to, g) => { const [a, b0, qa, qb] = sg, b = Math.min(b0, to); if (b <= a) return 0; const h = (b - a) / 2; return G3.reduce((t, [z, w]) => { const x = a + h * (1 + z); return t + w * h * (qa + (qb - qa) * (x - a) / (b0 - a)) * g(x); }, 0); };
  const sum = (ld, to, g) => ld.s.reduce((t, sg) => t + integ(sg, to, g), 0) + ld.p.reduce((t, [x, P]) => t + (x <= to ? P * g(x) : 0), 0);
  const mix = (...L) => ({ s: L.flatMap(([ld, k]) => ld.s.map(q => [q[0], q[1], q[2] * k, q[3] * k])), p: L.flatMap(([ld, k]) => ld.p.map(q => [q[0], q[1] * k])) });
  // Diện truyền tải của ô bản a × c (chia theo đường phân giác) lên cạnh dài a, bắt đầu từ x0, tải bản 1 kN/m²
  function strip(a, c, x0 = 0) { const t = Math.min(a, c) / 2; return { s: [[x0, x0 + t, 0, t], ...(a - 2 * t > 1e-9 ? [[x0 + t, x0 + a - t, t, t]] : []), [x0 + a - t, x0 + a, t, 0]], p: [] }; }
  const even = (L, q) => ({ s: [[0, L, q, q]], p: [] });

  /* ---------- Khung phẳng đều nhịp ---------- */
  function lu(A) {
    const n = A.length, p = A.map((_, k) => k);
    for (let k = 0; k < n; k++) {
      let m = k; for (let r = k + 1; r < n; r++) if (Math.abs(A[r][k]) > Math.abs(A[m][k])) m = r;
      [A[k], A[m]] = [A[m], A[k]]; [p[k], p[m]] = [p[m], p[k]];
      for (let r = k + 1; r < n; r++) { const q = A[r][k] / A[k][k]; A[r][k] = q; if (q) for (let c = k + 1; c < n; c++) A[r][c] -= q * A[k][c]; }
    }
    return b => { const x = p.map(k => b[k]); for (let r = 1; r < n; r++) for (let c = 0; c < r; c++) x[r] -= A[r][c] * x[c]; for (let r = n - 1; r >= 0; r--) { for (let c = r + 1; c < n; c++) x[r] -= A[r][c] * x[c]; x[r] /= A[r][r]; } return x; };
  }
  /* L: nhịp; nx: số nhịp; hs: chiều cao tầng từ dưới lên (rỗng: dầm liên tục trên gối khớp); EIb; EIc[j]
     solve({ b: [[tầng, nhịp, tải], …], H: [lực ngang từng sàn] }) → góc xoay, mô men đầu thanh (thuận chiều kim đồng hồ dương) */
  function frame({ L, nx, hs, EIb, EIc }) {
    const sway = hs.length > 0, n = sway ? hs.length : 1, m = nx + 1, N = n * m + (sway ? n : 0), K = Array.from({ length: N }, () => new Float64Array(N)), th = (i, j) => i * m + j, dl = i => n * m + i, kb = 2 * EIb / L;
    for (let i = 0; i < n; i++) for (let e = 0; e < nx; e++) { const a = th(i, e), b = th(i, e + 1); K[a][a] += 2 * kb; K[a][b] += kb; K[b][b] += 2 * kb; K[b][a] += kb; }
    if (sway) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const h = hs[i], c = 2 * EIc[j] / h, t = th(i, j), b = i ? th(i - 1, j) : -1, D = dl(i), E = i ? dl(i - 1) : -1, q = 3 * c / h;
      K[t][t] += 2 * c; K[t][D] -= q; K[D][t] -= q; K[D][D] += 2 * q / h;
      if (i) { K[t][b] += c; K[b][t] += c; K[b][b] += 2 * c; K[t][E] += q; K[E][t] += q; K[b][D] -= q; K[D][b] -= q; K[b][E] += q; K[E][b] += q; K[E][E] += 2 * q / h; K[D][E] -= 2 * q / h; K[E][D] -= 2 * q / h; }
    }
    const go = lu(K);
    const solve = ({ b = [], H }) => {
      const F = new Float64Array(N), fa = new Float64Array(n * nx), fb = new Float64Array(n * nx);
      for (const [i, e, ld] of b) { const A = sum(ld, L, x => x * (L - x) ** 2) / L / L, B = sum(ld, L, x => x * x * (L - x)) / L / L; fa[i * nx + e] -= A; fb[i * nx + e] += B; F[th(i, e)] += A; F[th(i, e + 1)] -= B; }
      if (H) H.forEach((q, i) => { F[dl(i)] += q; });
      const u = go(Array.from(F)), Ma = [], Mb = [];
      for (let i = 0; i < n; i++) for (let e = 0; e < nx; e++) { const a = u[th(i, e)], c = u[th(i, e + 1)]; Ma.push(kb * (2 * a + c) + fa[i * nx + e]); Mb.push(kb * (a + 2 * c) + fb[i * nx + e]); }
      const Mt = [], Md = []; if (sway) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const c = 2 * EIc[j] / hs[i], t = u[th(i, j)], d = i ? u[th(i - 1, j)] : 0, y = 3 * (u[dl(i)] - (i ? u[dl(i - 1)] : 0)) / hs[i]; Mt.push(c * (2 * t + d - y)); Md.push(c * (t + 2 * d - y)); }
      return { Ma, Mb, Mt, Md, dx: sway ? u.slice(n * m) : [] };
    };
    return { solve, n, nx, m, L };
  }

  /* ---------- Một khung với đủ trường hợp tải ---------- */
  // ld(i): { gd, gn, q } tải tính toán, tiêu chuẩn, hoạt tải tiêu chuẩn của một nhịp ở sàn i; H: gió tiêu chuẩn từng sàn
  const NP = 20;
  function run(o) {
    const F = frame(o), { n, nx, L } = F, all = k => { const b = []; for (let i = 0; i < n; i++) for (let e = 0; e < nx; e++) b.push([i, e, o.ld(i)[k]]); return b; };
    const X = Array.from({ length: NP + 1 }, (_, k) => o.c + (L - 2 * o.c) * k / NP), base = {};
    for (let i = 0; i < n; i++) for (const k of ['gd', 'gn', 'q']) { const ld = o.ld(i)[k], V0 = sum(ld, L, x => (L - x) / L), W = sum(ld, L, () => 1); base[k + i] = { V0, W, M: X.map(x => V0 * x - sum(ld, x, t => x - t)), V: X.map(x => V0 - sum(ld, x, () => 1)) }; }
    // biểu đồ M (căng dưới dương), V tại các điểm X của dầm (i, e)
    const line = (S, i, e, k) => { const a = S.Ma[i * nx + e], b = S.Mb[i * nx + e], v = -(a + b) / L, B = k ? base[k + i] : null; return { M: X.map((x, t) => a + v * x + (B ? B.M[t] : 0)), V: X.map((_, t) => v + (B ? B.V[t] : 0)) }; };
    const Gd = F.solve({ b: all('gd') }), Gn = F.solve({ b: all('gn') }), W = o.H ? F.solve({ H: o.H }) : null, Q = [];
    for (let i = 0; i < n; i++) for (let e = 0; e < nx; e++) Q.push({ i, e, S: F.solve({ b: [[i, e, o.ld(i).q]] }) });
    // Bao nội lực của từng dầm: hoạt tải chất từng nhịp, từng tầng, chỉ lấy phần bất lợi
    const beams = [], z = () => new Float64Array(NP + 1), gp = o.gp, gw = 2.1;
    for (let i = 0; i < n; i++) for (let e = 0; e < nx; e++) {
      const d = line(Gd, i, e, 'gd'), s = line(Gn, i, e, 'gn'), w = W ? line(W, i, e) : { M: z(), V: z() }, P = z(), m = z(), Pv = z(), mv = z();
      for (const c of Q) { const l = line(c.S, i, e, c.i === i && c.e === e ? 'q' : null); for (let k = 0; k <= NP; k++) { if (l.M[k] > 0) P[k] += l.M[k]; else m[k] += l.M[k]; if (l.V[k] > 0) Pv[k] += l.V[k]; else mv[k] += l.V[k]; } }
      const env = (gd, gn, q, wi, g) => Math.max(gd, 0.9 * gn) + Math.max(gp * q, gp * q + 0.9 * gw * wi, 0.9 * gp * q + gw * wi) * g;
      beams.push({ i, e, up: X.map((_, k) => env(d.M[k], s.M[k], P[k], Math.abs(w.M[k]), 1)), lo: X.map((_, k) => -env(-d.M[k], -s.M[k], -m[k], Math.abs(w.M[k]), 1)),
        V: X.map((_, k) => Math.max(env(d.V[k], s.V[k], Pv[k], Math.abs(w.V[k]), 1), env(-d.V[k], -s.V[k], -mv[k], Math.abs(w.V[k]), 1))), Mn: X.map((_, k) => s.M[k] + P[k]), Ml: X.map((_, k) => s.M[k] + 0.35 * P[k]), Nn: X.map((_, k) => -s.M[k] - m[k]), Nl: X.map((_, k) => -s.M[k] - 0.35 * m[k]) });
    }
    // Nội lực cột: hoạt tải toàn phần và hai cách chất ô cờ
    const add = L => { const S = { Ma: [], Mb: [], Mt: [], Md: [] }; for (const k in S) S[k] = Q[0].S[k].map((_, t) => L.reduce((a, c) => a + c.S[k][t], 0)); return S; };
    const kind = { Gd: [Gd, () => 'gd'], Gn: [Gn, () => 'gn'], Q: [add(Q), () => 'q'], A: [add(Q.filter(c => (c.i + c.e) % 2 === 0)), (i, e) => (i + e) % 2 === 0 ? 'q' : null], B: [add(Q.filter(c => (c.i + c.e) % 2 === 1)), (i, e) => (i + e) % 2 === 1 ? 'q' : null], ...(W ? { W: [W, () => null] } : {}) };
    // phản lực đứng dầm truyền lên cột j ở sàn i, cộng hai nhịp hai bên
    const rj = (S, i, j, kf) => { let R = 0; for (const [e, left] of [[j, true], [j - 1, false]]) if (e >= 0 && e < nx) { const k = kf(i, e), B = k ? base[k + i] : null, v = (S.Ma[i * nx + e] + S.Mb[i * nx + e]) / L; R += left ? (B ? B.V0 : 0) - v : (B ? B.W - B.V0 : 0) + v; } return R; };
    // col(j): theo tầng s = 0…n−1: lực dọc của từng sàn truyền xuống r[i], mô men đầu trên t, chân d
    const col = j => Object.fromEntries(Object.entries(kind).map(([k, [S, kf]]) => [k, { r: Array.from({ length: n }, (_, i) => rj(S, i, j, kf)), t: S.Mt.length ? Array.from({ length: n }, (_, i) => S.Mt[i * F.m + j]) : [], d: S.Md.length ? Array.from({ length: n }, (_, i) => S.Md[i * F.m + j]) : [] }]));
    return { X, beams, col, dx: W ? Array.from(W.dx) : null, nx, n, L };
  }
  // Gộp các dầm cùng loại thành một đường bao
  function envOf(r) {
    const mx = k => r.X.map((_, t) => Math.max(...r.beams.map(b => b[k][t]))), U = { X: r.X, L: r.L, up: mx('up'), lo: r.X.map((_, t) => Math.min(...r.beams.map(b => b.lo[t]))), V: mx('V'), Mn: mx('Mn'), Ml: mx('Ml'), Nn: mx('Nn'), Nl: mx('Nl') };
    const sym = (a, g) => a.map((x, t) => g(x, a[a.length - 1 - t])); // bao cả hai phía để thép đối xứng
    U.up = sym(U.up, Math.max); U.lo = sym(U.lo, Math.min); for (const k of ['V', 'Mn', 'Ml', 'Nn', 'Nl']) U[k] = sym(U[k], Math.max);
    const at = Math.round(NP / 4); return { ...U, Mg: Math.max(0, -U.lo[0]), Mh: Math.max(...U.up.slice(at, NP - at + 1)), Mt: Math.max(0, U.up[0]), Q: U.V[0], Q4: U.V[at], Mhn: Math.max(...U.Mn.slice(at, NP - at + 1)), Mhl: Math.max(0, ...U.Ml.slice(at, NP - at + 1)), Mgn: Math.max(0, U.Nn[0]), Mgl: Math.max(0, U.Nl[0]) };
  }

  /* ---------- Chọn thép và bố trí ---------- */
  const SS = [250, 200, 180, 150, 120, 100, 80]; // sát gối không thưa hơn 200
  // Thép dọc: chọn diện tích nhỏ nhất qua hết kiểm tra uốn, nứt, võng, khoảng hở
  function bars(v, ok) {
    const g0 = v.pos === 'top' ? 30 : 25, L = [];
    for (const d of [14, 16, 18, 20, 22, 25, 28]) { if (d > v.b / 8) continue; const g = Math.max(g0, d), n = Math.floor((v.b - 2 * (v.c + v.dsw) + g) / (d + g)); const lo = Math.max(2, Math.ceil((v.b - 2 * (v.c + v.dsw) - d) / 200 - 1e-9) + 1); for (let k = lo; k <= Math.min(n, 8); k++) { L.push([k, d, 0]); if (k === n) for (let q = 2; q <= k; q++) L.push([k, d, q]); } }
    const cost = ([n, d, q]) => (n + q) * area(d) * (1 + 0.03 * (n + q) + (q ? 0.05 : 0)); L.sort((a, b) => cost(a) - cost(b));
    let best = null;
    for (const [n1, d1, n2] of L) { const w = { ...v, n1, d1, n2, d2: d1 }, h0 = v.h - v.c - v.dsw - d1 / 2; if (v.M * 1e6 > (n1 + n2) * area(d1) * STEEL[v.steel].Rs * h0) continue; const R = KC.beam(w), r = Math.max(...R.checks.filter(ok).map(q => q.ratio)); if (r <= 1) return { v: w, R, ok: true, r }; if (!best || r < best.r) best = { v: w, R, ok: false, r }; }
    if (best) return best; const w = { ...v, n1: 4, d1: 28, n2: 4, d2: 28 }, R = KC.beam(w); return { v: w, R, ok: false, r: R.ratio };
  }
  const SHEAR = q => /Dải nén|Tiết diện nghiêng|Bước cốt đai/.test(q.name);
  function stirrup(v, Q, smax) {
    let best = null;
    for (const [dsw, legs] of v.b >= 350 ? [[8, 4], [10, 4]] : [[8, 2], [10, 2], [12, 2]]) for (const s of SS.filter(q => q <= smax)) { const w = { ...v, dsw, legs, s, Q }, R = KC.beam({ ...w, sls: 'no' }), r = Math.max(...R.checks.filter(SHEAR).map(q => q.ratio)); if (r <= 1) return { dsw, legs, s, ok: true, r }; if (!best || r < best.r) best = { dsw, legs, s, ok: false, r }; }
    return best;
  }
  /* Một loại dầm: thép nhịp, thép gối, đai hai vùng, chiều dài cắt thép.
     U: đường bao; ends: 'pf' khi có nhịp biên, 'ff' khi không */
  function fitBeam(i, U, b, h, ends) {
    const c = CONC[i.conc], st = STEEL[i.steel], base = { sec: 'R', b, h, bf: b, hf: 0, c: 20, conc: i.conc, gb: 1, steel: i.steel, ssteel: i.ssteel, q: 0, n3: 2, d3: 16, L: U.L, sch: ends, rh: 1, defl: 'total', n1: 3, d1: 20, n2: 0, d2: 20 };
    const s1 = stirrup({ ...base, pos: 'top', M: 1, Mn: 1, Ml: 1 }, Math.max(U.Q, 1), 200), s2 = stirrup({ ...base, pos: 'bottom', M: 1, Mn: 1, Ml: 1 }, Math.max(U.Q4, 1), 250), sw = { dsw: s1.dsw, legs: s1.legs };
    const nut = q => !SHEAR(q) && !/Độ võng/.test(q.name), M1 = Math.max(U.Mh, U.Mt, 1), mn = Math.max(U.Mhn, 0.1), ml = clamp(U.Mhl, 0.05, mn);
    const B = bars({ ...base, ...sw, pos: 'bottom', s: s2.dsw === s1.dsw ? s2.s : s1.s, Q: U.Q4, M: M1, Mn: mn, Ml: ml, sls: 'yes' }, q => !SHEAR(q));
    const T = bars({ ...base, ...sw, pos: 'top', s: s1.s, Q: U.Q, M: Math.max(U.Mg, 1), Mn: Math.max(U.Mgn, 0.1), Ml: clamp(U.Mgl, 0.05, Math.max(U.Mgn, 0.1)), sls: 'yes', d3: B.v.d1 }, nut);
    const crack = Math.max(...T.R.checks.filter(q => /Nứt/.test(q.name)).map(q => q.ratio), 0);
    // dùng đúng đai và thép đã chọn để kiểm lại toàn bộ, gối bỏ phần võng
    const fin = v => { let R = KC.beam(v); for (const s of SS.filter(q => q < v.s)) { if (!R.checks.some(q => SHEAR(q) && !q.ok)) break; v.s = s; R = KC.beam(v); } return R; };
    B.v.n3 = 2; B.v.d3 = Math.max(16, T.v.d1); const RB = fin(B.v), vT = { ...T.v, sls: 'no' }, RT = fin(vT);
    // cắt thép: 2 thanh góc chạy suốt, phần còn lại cắt ở tiết diện cắt lý thuyết kéo thêm W
    const Ln = U.X[NP] - U.X[0], cap = (n, d, a2 = 45) => flexCap({ As: n * area(d), b, h0: h - 20 - sw.dsw - d / 2, a2, Rb: c.Rb, Rs: st.Rs, Rsc: st.Rsc }).Mu / 1e6;
    const cut = (Y, lim) => { for (let k = 0; k < NP; k++) if (Y[k] > lim && Y[k + 1] <= lim) return Ln * (k + (Y[k] - lim) / (Y[k] - Y[k + 1])) / NP; return Y[0] > lim ? Ln / 2 : 0; }, ext = (d, V, q) => Math.max(20 * d, h - 40, V * 1e3 / (2 * q) + 5 * d) / 1000;
    const lan = d => KC.anchor({ d, conc: i.conc, steel: i.steel }), d1 = vT.d1, d2 = B.v.d1, xt = cut(U.lo.map(x => -x), cap(2, d1)), Vt = U.V[Math.min(NP, Math.round(xt / Ln * NP))];
    const ltop = vT.n1 + vT.n2 > 2 ? Math.min(Ln / 2, up(Math.max(xt + ext(d1, Vt, RT.out.qsw || 1), Ln / 4, lan(d1).anT / 1000), 0.05)) : 0;
    let xb = 0; if (B.v.n2) { const Mc = cap(B.v.n1, d2), Y = U.up; let k = 0; while (k < NP / 2 && Y[k] <= Mc) k++; const x = k ? Ln * (k - 1 + (Mc - Y[k - 1]) / Math.max(1e-9, Y[k] - Y[k - 1])) / NP : 0; xb = dn(Math.max(0, x - ext(d2, U.V[k], RB.out.qsw || 1)), 0.05); if (xb < Ln / 8 || U.Mt > Mc) xb = 0; }
    return { b, h, L: U.L, Ln, U, T: { v: vT, R: RT }, B: { v: B.v, R: RB }, ltop, xb, crack, lan: up(lan(d1).anT, 10), lap: up(lan(d1).lapT, 10), s1: vT.s, s2: B.v.s, dsw: sw.dsw, legs: sw.legs, z: up(Ln / 4, 0.05),
      ok: RB.ok && RT.ok && crack <= 1, r: Math.max(RB.ratio, RT.ratio, crack), side: h >= 700 };
  }
  // Cột: chọn thép nhỏ nhất trong 0,8–3 %, thanh cách nhau không quá 200 mm
  function colOpts(b, h, c = 20, dsw = 8) {
    const L = []; for (const d of [16, 18, 20, 22, 25, 28]) for (let x = 2; x <= 7; x++) for (let y = 2; y <= 7; y++) { if (b === h && x !== y) continue; const a = c + dsw + d / 2, gx = (b - 2 * a) / (x - 1), gy = (h - 2 * a) / (y - 1), A = (2 * x + 2 * y - 4) * area(d), mu = A / b / h; if (gx > 205 || gy > 205 || Math.min(gx, gy) - d < 50 || mu < 0.008 || mu > 0.031) continue; L.push({ nx: x, ny: y, d, A }); }
    return L.sort((p, q) => p.A - q.A || p.d - q.d);
  }
  // Các tổ hợp nằm ngoài cùng của tập (N, Mx, My): đủ để quyết định thép
  function pick(L, b, h, Rb) {
    const N0 = Rb * b * h / 1e3, X0 = N0 * h / 6e3, Y0 = N0 * b / 6e3, S = new Set();
    for (const a of [1, 0.6, 0.3, 0.1, 0, -0.15, -0.4]) for (const [p, q] of [[1, 0], [0, 1], [1, 1], [1, 0.4], [0.4, 1], ...(a === 1 ? [[0, 0]] : [])]) { let m = null, z = -Infinity; for (const c of L) { const t = a * c.N / N0 + p * c.Mx / X0 + q * c.My / Y0; if (t > z) { z = t; m = c; } } S.add(m); }
    return [...S];
  }
  // Hệ số sử dụng nhanh của cột, cùng công thức với mục Cột nhưng dò thô hơn
  function colUtil(v, combos) { const R = KC.column({ ...v, combos, fast: true }); return R.checks[0].ratio; }
  function fitCol(i, L, b, h, hs, kl, quick) {
    const base = { sec: 'R', b, h, L: hs, c: 20, psx: i.psi, psy: i.psi, kl, conc: i.conc, gb: 1, steel: i.steel, nb: 8, dsw: 8, s: 200, sel: null }, P = pick(L, b, h, CONC[i.conc].Rb), O = colOpts(b, h); let hit = null, lo = 0, hi = O.length - 1;
    if (!O.length) return { v: { ...base, nx: 3, ny: 3, d: 20, combos: P }, ok: false, r: 9.99 };
    const at = k => colUtil({ ...base, ...O[k] }, P);
    if (quick) return { ok: at(hi) <= 0.97 };
    while (lo < hi) { const m = lo + hi >> 1; if (at(m) <= 1) hi = m; else lo = m + 1; }
    // trong các cách đủ diện tích, ưu tiên ít thanh
    const cost = o => o.A * (1 + 0.012 * (2 * o.nx + 2 * o.ny - 4)), Z = O.map((o, k) => k).filter(k => O[k].A >= O[lo].A * 0.97).sort((p, q) => cost(O[p]) - cost(O[q]));
    for (const k of Z.slice(0, 14)) if (at(k) <= 1) { hit = O[k]; break; }
    const o = hit || O[O.length - 1], v = { ...base, nx: o.nx, ny: o.ny, d: o.d, s: Math.min(200, dn(15 * o.d, 10)) };
    // giữ các tổ hợp nặng nhất để chuyển sang mục Cột
    v.combos = P.map(q => ({ N: Math.round(q.N * 10) / 10, Mx: Math.round(q.Mx * 10) / 10, My: Math.round(q.My * 10) / 10 })).filter((q, k, A) => A.findIndex(p => p.N === q.N && p.Mx === q.Mx && p.My === q.My) === k);
    const R = KC.column({ ...v, fast: true }), a = 20 + 8 + o.d / 2, lcr = up(Math.max(b, h, hs * 1000 / 6, 450), 50), s1 = Math.max(80, dn(Math.min((Math.min(b, h) - 2 * a) / 2 + o.d / 2, 175, 8 * o.d, 100), 10));
    return { v, R, ok: R.ok, r: R.ratio, lcr, s1, lap: up(KC.anchor({ d: o.d, conc: i.conc, steel: i.steel }).lapC, 10), As: o.A, mu: o.A / b / h };
  }
  function fitSlab(i, l1, l2, h, fx, fy) {
    const v = { l1, l2, fx: String(fx), fy: String(fy), h, c: 15, gf: i.gf + i.gv, ngf: i.ngf, p: i.p, gp: i.gp, pl: 0.35, pat: 'yes', conc: i.conc, gb: 1, steel: i.sls, rh: 1 }, O = []; for (const d of [8, 10, 12, 14]) for (const s of [200, 180, 150, 120, 100]) O.push([d, s, area(d) * 1000 / s]); O.sort((a, b) => a[2] - b[2] || a[0] - b[0]);
    const k = [0, 0, 0, 0], NM = ['Nhịp, cạnh ngắn', 'Nhịp, cạnh dài', 'Gối, cạnh ngắn', 'Gối, cạnh dài']; let R, w;
    for (let t = 0; t < 60; t++) { w = { ...v }; k.forEach((q, j) => { w['d' + (j + 1)] = O[q][0]; w['s' + (j + 1)] = O[q][1]; }); R = KC.slab(w); if (R.ok) break; let mv = 0; NM.forEach((nm, j) => { const c = R.checks.find(q => q.name === nm); if (c && !c.ok && k[j] < O.length - 1) { k[j]++; mv = 1; } }); if (!mv && R.checks.some(q => /Nứt|Độ võng/.test(q.name) && !q.ok) && k[0] < O.length - 1) { k[0]++; mv = 1; } if (!mv) break; }
    return { v: w, R, ok: R.ok, r: R.ratio, l1: Math.min(l1, l2), l2: Math.max(l1, l2) };
  }
  function fitFoot(i, D, cx, cy, lim) {
    // D.base: tổ hợp tiêu chuẩn cho áp lực nền; D.u: tổ hợp tính toán cho độ bền móng
    const Rn = i.Rn, Df = i.Df, bad = s => Math.max(...D.base.map(q => { const F = s * s, Z = s ** 3 / 6, p = q.N / F + 20 * Df, a = q.Mx / Z, b = q.My / Z; return Math.max(p / Rn, (p + Math.max(a, b)) / 1.2 / Rn, (p + a + b) / 1.5 / Rn, (a + b) / p); }));
    let s = 0.8; while (s < 12 && bad(s) > 1) s = Math.round((s + 0.1) * 10) / 10;
    const g = D.base.reduce((m, q) => { const t = q.N / s / s + (q.Mx + q.My) * 6 / s ** 3; return !m || t > m.t ? { ...q, t } : m; }, null);
    // hệ số n quy đổi sao cho n·N và n·p không nhỏ hơn mọi tổ hợp tính toán (gió có hệ số 2,1)
    const nu = Math.ceil(100 * Math.max(...D.u.map(q => Math.max(q.N / g.N, (q.N / s / s + (q.Mx + q.My) * 6 / s ** 3) / g.t)))) / 100;
    const v = { N: Math.round(g.N), n: nu, Ml: Math.round(g.My * 10) / 10, Mb: Math.round(g.Mx * 10) / 10, l: s, b: s, mp: 1, Df, lc: cx, bc: cy, a: 50, phi: 20, cs: 18, g1: 18, g2: 18.5, m1: 1.1, m2: 1, ktc: 1, Su: 8, layers: [{ t: 4, g: 18.5, E: 12 }, { t: 8, g: 19, E: 18 }], conc: i.conc, gb: 1, steel: i.steel }, my = q => /Chọc thủng|Thép phương|Cắt phương/.test(q.name);
    let R, w; const O = []; for (const d of [12, 14, 16, 18, 20]) for (const t of [200, 180, 150, 120, 100]) O.push([d, t]); O.sort((a, b) => area(a[0]) / a[1] - area(b[0]) / b[1]);
    for (let h = 300; h <= 1500; h += 50) { if (h < (s * 1000 - Math.min(cx, cy)) / 2 / 3) continue; let k = 0; w = { ...v, h }; for (; k < O.length; k++) { Object.assign(w, { d1: O[k][0], s1: O[k][1], d2: O[k][0], s2: O[k][1] }); R = KC.footing(w); if (R.checks.filter(my).every(q => q.ok) || !R.checks.find(q => q.name === 'Chọc thủng').ok) break; } if (R.checks.filter(my).every(q => q.ok)) break; }
    const r = Math.max(bad(s), ...R.checks.filter(my).map(q => q.ratio)); return { k: 'don', v: w, R, s, ok: r <= 1 && s <= lim, wide: s > lim, r: s > lim ? s / lim : r, p: g.N / s / s + 20 * Df };
  }
  function fitPile(i, D, cx, cy) {
    const d = i.Dp / 1000, sp = up(3 * d, 0.05), ed = Math.max(0.25, Math.ceil(d * 20) / 20), O = [[2, 1], [2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [5, 4], [5, 5], [6, 5], [6, 6]]; let hit = null, r = 9;
    const X = D.u.map(q => ({ N: q.N, Mx: q.Mx, My: q.My }));
    for (const [p, q] of O) {
      const turn = Math.max(...X.map(c => c.Mx)) > Math.max(...X.map(c => c.My)), nx = turn ? q : p, ny = turn ? p : q, Sx = ny * sp * sp * nx * (nx * nx - 1) / 12, Sy = nx * sp * sp * ny * (ny * ny - 1) / 12, W = 1.1 * 20 * ((nx - 1) * sp + 2 * ed) * ((ny - 1) * sp + 2 * ed) * i.Df;
      const P = X.map(c => { const e = (Sx ? c.My * (nx - 1) * sp / 2 / Sx : 0) + (Sy ? c.Mx * (ny - 1) * sp / 2 / Sy : 0); return { c, P: (c.N + W) / nx / ny + e, m: (c.N + W) / nx / ny - e }; }), g = P.reduce((a, b) => b.P > a.P ? b : a), lo = Math.min(...P.map(q => q.m)), m = P.reduce((a, b) => b.c.N > a.c.N ? b : a); r = g.P / i.Pc; hit = { nx, ny, g, m, lo }; if (r <= 1 && lo >= 0) break;
    }
    const v = { meth: 'd14', shape: 'sq', D: i.Dp, L: 18, top: i.Df, layers: [{ name: 'Đất', type: 's', t: 40, N: 30, cu: 0, g: 10 }], kb: 300, kc: 9, fs: 3.33, fc: 1, gk: 1.75, g0: 1.15, gn: 1.15, nv: 1.15, conc: i.conc, steel: i.steel, nb: 4, db: i.Dp > 300 ? 18 : 16, phi: 1, gcb: 0.85, nx: hit.nx, ny: hit.ny, sx: sp, sy: sp, ed, wp: 'no', cap: 'yes', ad: 120, cx, cy, cconc: i.conc, csteel: i.steel, gb: 1 }, my = q => /đài|Cọc theo vật liệu/.test(q.name);
    // kiểm đài với hai tổ hợp: cọc nặng nhất và lực dọc lớn nhất
    const lay = q => ({ N: Math.round(q.c.N), Mx: hit.ny > 1 ? Math.round(q.c.Mx * 10) / 10 : 0, My: hit.nx > 1 ? Math.round(q.c.My * 10) / 10 : 0 }), T = [lay(hit.g), ...(hit.m === hit.g ? [] : [lay(hit.m)])];
    let R, w, C; const S = []; for (const q of [14, 16, 18, 20, 22, 25]) for (const t of [200, 150, 120, 100]) S.push([q, t]); S.sort((a, b) => area(a[0]) / a[1] - area(b[0]) / b[1]);
    for (let hd = 600; hd <= 2500; hd += 100) { let ok = false; for (const [q, t] of S) { w = { ...v, ...T[0], hd, dcx: q, scx: t, dcy: q, scy: t }; R = KC.pile(w); C = [R, ...T.slice(1).map(k => KC.pile({ ...w, ...k }))].flatMap(k => k.checks.filter(my)); const D = C.filter(c => /đài/.test(c.name)); if (D.every(c => c.ok)) { ok = true; break; } if (D.some(c => /Chọc|Cắt/.test(c.name) && !c.ok)) break; } if (ok) break; }
    const rr = Math.max(r, hit.lo < 0 ? 9.99 : 0, ...C.map(q => q.ratio)); return { k: 'coc', v: w, R, C, ok: rr <= 1, r: rr, P: hit.g.P, n: hit.nx * hit.ny, Bx: R.out.Bx, By: R.out.By, one: hit.ny === 1 || hit.nx === 1 };
  }

  /* ================= CẢ NHÀ ================= */
  function house(i) {
    const R = new Report(), { L1, L2, nx, ny, n, h1, ht } = i, c = CONC[i.conc], E = c.Eb * 1e3, kind = HOUSE[i.loai], room = kind.r.find(q => q[0] === i.phong) || kind.r[0], qr = ROOF[i.mai][1], H = h1 + (n - 1) * ht, hs = Array.from({ length: n }, (_, k) => k ? ht : h1);
    const dp = i.dp === 'yes' || (i.dp === 'auto' && L2 >= 5.5 && Math.min(L1, L2) >= 5), c2 = dp ? L2 / 2 : L2, sh = Math.min(L1, c2), lg = Math.max(L1, c2), two = lg / sh <= 2, man = i.size === 'man', fix = i.edge === 'fix';
    const fx = fix ? 2 : (c2 <= L1 ? (dp || ny > 1) : nx > 1) ? 1 : 0, fy = fix ? 2 : (c2 <= L1 ? nx > 1 : (dp || ny > 1)) ? 1 : 0;
    // --- kích thước ban đầu theo kinh nghiệm: sàn l/40 (bản dầm l/32), dầm L/12, dầm phụ L/15, cột 1,2N/Rb
    const s = man ? { hs: i.hs, b1: i.b1, h1: i.d1h, b2: i.b2, h2: i.d2h, bp: i.bp, hp: i.hp, g: [i.cg1, i.cg2], e: [i.cb1, i.cb2] } : (() => {
      const h0 = up(sh * 1000 / (two ? 40 : 32), 10), q0 = 1.1 * 25 * h0 / 1000 + i.ngf * (i.gf + i.gv) + i.gp * i.p + 5, wb = h => h <= 450 ? 200 : h <= 550 ? 250 : h <= 700 ? 300 : up(h * 0.4, 50), a = A => Math.max(250, up(Math.sqrt(1.2 * q0 * A * n * 1e3 / c.Rb), 50)), H1 = Math.max(300, up(L1 * 1000 / 12, 50)), H2 = Math.max(300, up(L2 * 1000 / (dp ? 11 : 12), 50)), HP = Math.max(300, up(L1 * 1000 / 15, 50));
      return { hs: Math.max(100, h0), b1: wb(H1), h1: H1, b2: wb(H2), h2: H2, bp: wb(HP), hp: HP, g: Array(2).fill(a(L1 * L2)), e: Array(2).fill(a(L1 * L2 / 2)), wb };
    })();
    let slab = fitSlab(i, L1, c2, s.hs, fx, fy); if (!man) while (!slab.ok && s.hs < 250) { s.hs += 10; slab = fitSlab(i, L1, c2, s.hs, fx, fy); }
    let wind = null; if (i.zone !== 'no') { const T1 = 0.075 * H ** 0.75, w = (b, d) => KC.wind({ zone: i.zone, terr: i.terr, b, d, n, h1, ht, T1, mat: 'rc', aero: 'auto', cd: 0.8, ch: 0.5, V50: 0, gf: 0 }).out; wind = { x: w(ny * L2, nx * L1), y: w(nx * L1, ny * L2), T1 }; }

    const once = () => {
      const g1 = 1.1 * 25 * s.hs / 1000 + i.ngf * (i.gf + i.gv), g0 = 25 * s.hs / 1000 + i.gf + i.gv, EI = (b, h) => E * b * h ** 3 / 12e12, stem = (b, h) => 25 * b * Math.max(0, h - s.hs) / 1e6;
      // tải lên dầm ở sàn k (0 … n−1, n−1 là mái); sd: số ô bản kề; wl: tường kN/m² mặt tường
      const mk = (parts, L, b, h, wl, ht_) => { const cache = {}; return k => cache[k === n - 1 ? 'r' : 'f'] ??= (() => { const roof = k === n - 1, w = roof ? 0 : wl * Math.max(0, ht_ - h / 1000), q = roof ? qr : i.p, own = stem(b, h); return { gd: mix([parts, g1], [even(L, 1.1 * (own + w)), 1]), gn: mix([parts, g0], [even(L, own + w), 1]), q: mix([parts, q]) }; })(); };
      const one1 = strip(L1, c2), par2 = sd => dp ? mix([strip(c2, L1, 0), sd], [strip(c2, L1, c2), sd]) : mix([strip(L2, L1), sd]);
      // dầm phụ: dầm liên tục trên các dầm L2
      let P = null, Rp = { i: null, e: null };
      if (dp) {
        const ld = mk(mix([one1, 2]), L1, s.bp, s.hp, i.tg, ht), pr = run({ L: L1, nx, hs: [], EIb: EI(s.bp, s.hp), ld: k => ld(k), c: s.b2 / 2000, gp: i.gp });
        P = envOf(pr); const lr = ld(n - 1), unit = (o, m) => { const T = frame({ L: L1, nx, hs: [], EIb: 1 }).solve({ b: Array.from({ length: nx }, (_, e) => [0, e, o]) }), V0 = sum(o, L1, x => (L1 - x) / L1), W = sum(o, L1, () => 1), r = j => (j < nx ? V0 - (T.Ma[j] + T.Mb[j]) / L1 : 0) + (j > 0 ? W - V0 + (T.Ma[j - 1] + T.Mb[j - 1]) / L1 : 0); return m ? Math.max(...Array.from({ length: nx - 1 }, (_, j) => r(j + 1))) : Math.max(r(0), W / 2); };
        const pack = m => { const L = [ld(0), lr].map(o => ({ gd: unit(o.gd, m), gn: unit(o.gn, m), q: unit(o.q, m) })); return k => L[k === n - 1 ? 1 : 0]; }; Rp = { i: nx > 1 ? pack(true) : null, e: pack(false) };
      }
      const hang = (ld, rp) => { if (!rp) return ld; const L = [0, n - 1].map(k => { const a = ld(k), r = rp(k), q = z => ({ s: a[z].s, p: [...a[z].p, [L2 / 2, r[z]]] }); return { gd: q('gd'), gn: q('gn'), q: q('q') }; }); return k => L[k === n - 1 ? 1 : 0]; };
      const Hx = sh => wind && wind.x.rows.map(r => r.F * sh), Hy = sh => wind && wind.y.rows.map(r => r.F * sh), I = (sec, ax) => ax ? EI(sec[0], sec[1]) : EI(sec[1], sec[0]);
      const line = (m, inner, ax) => Array.from({ length: m + 1 }, (_, j) => I(inner && j > 0 && j < m ? s.g : s.e, ax));
      const F = {}, C1 = Math.min(s.g[0], s.e[0]) / 2000, C2 = Math.min(s.g[1], s.e[1]) / 2000;
      // khung theo phương L1 (cạnh cột b), theo phương L2 (cạnh cột h). i: khung giữa, e: khung biên
      if (ny > 1) F.x = run({ L: L1, nx, hs, EIb: EI(s.b1, s.h1), EIc: line(nx, true, 0), c: C1, gp: i.gp, ld: mk(mix([one1, 2]), L1, s.b1, s.h1, i.tg, ht), H: Hx(1 / ny) });
      F.xe = run({ L: L1, nx, hs, EIb: EI(s.b1, s.h1), EIc: line(nx, false, 0), c: C1, gp: i.gp, ld: mk(one1, L1, s.b1, s.h1, i.tb, ht), H: Hx(1 / (ny + 1)) });
      if (nx > 1) F.y = run({ L: L2, nx: ny, hs, EIb: EI(s.b2, s.h2), EIc: line(ny, true, 1), c: C2, gp: i.gp, ld: hang(mk(par2(2), L2, s.b2, s.h2, i.tg, ht), dp && Rp.i), H: Hy(1 / nx) });
      F.ye = run({ L: L2, nx: ny, hs, EIb: EI(s.b2, s.h2), EIc: line(ny, false, 1), c: C2, gp: i.gp, ld: hang(mk(par2(1), L2, s.b2, s.h2, i.tb, ht), dp && Rp.e), H: Hy(1 / (nx + 1)) });
      // --- cột: [mã, tên, khung L1, khung L2, trục giữa theo L1, trục giữa theo L2, tiết diện, diện chịu tải]
      const T = [['g', 'Cột C1, giữa nhà', F.x, F.y, 1, 1, s.g, L1 * L2], ['a', 'Cột C2, biên', F.x, F.ye, 0, 1, s.e, L1 * L2 / 2], ['b', 'Cột C3, biên', F.xe, F.y, 1, 0, s.e, L1 * L2 / 2], ['c', 'Cột C4, góc', F.xe, F.ye, 0, 0, s.e, L1 * L2 / 4]].filter(q => q[2] && q[3]);
      const cols = T.map(([id, name, A, B, ia, ib, sec, area_]) => {
        const far = (r, m, inner) => inner ? Array.from({ length: m - 1 }, (_, j) => r.col(j + 1)).reduce((a, q) => { const w = q.Gd.r.reduce((x, y) => x + y, 0) + q.Q.r.reduce((x, y) => x + y, 0); return !a || w > a.w + 1e-9 ? { ...q, w } : a; }, null) : r.col(0), a = far(A, nx, ia), b = far(B, ny, ib), own = 25 * sec[0] * sec[1] / 1e6, L = [], base = [], u = [], rows = [];
        for (let t = 0; t < n; t++) {
          const nf = n - 1 - t, ph = i.red === 'yes' && nf > 0 ? live(room[2], area_, nf) : 1, tot = (q, k) => { let N = 0; for (let k2 = t; k2 < n; k2++) N += (q[k]?.r[k2] || 0) * ('QAB'.includes(k) && k2 < n - 1 ? ph : 1); return N; }, pw = hs.slice(t).reduce((x, y) => x + y, 0) * own;
          const N = Object.fromEntries(['Gd', 'Gn', 'Q', 'A', 'B'].map(k => [k, tot(a, k) + tot(b, k)])); N.Gd += 1.1 * pw; N.Gn += pw; const wx = tot(a, 'W'), wy = tot(b, 'W');
          for (const en of ['t', 'd']) {
            const m = (q, k) => q[k]?.[en][t] || 0;
            for (const [g, gn] of [['Gd', 1], ['Gn', 0.9]]) for (const [q, kq, kw] of g === 'Gd' ? [['Q', 1, 0], ['A', 1, 0], ['B', 1, 0], ...(wind ? [['Q', 1, 0.9], ['Q', 0.9, 1], [null, 0, 1]] : [])] : wind ? [[null, 0, 1]] : []) for (const [dx, dy] of kw ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]]) {
              const nn = gn * N[g] + (q ? kq * i.gp * N[q] : 0) + 2.1 * kw * (dx * wx + dy * wy), M1 = gn * m(a, g) + (q ? kq * i.gp * m(a, q) : 0) + 2.1 * kw * dx * m(a, 'W'), M2 = gn * m(b, g) + (q ? kq * i.gp * m(b, q) : 0) + 2.1 * kw * dy * m(b, 'W'), k = { N: nn, Mx: Math.abs(M2), My: Math.abs(M1), t };
              L.push(k); if (!t && en === 'd') { u.push(k); if (g === 'Gd') base.push({ N: N.Gn + (q ? kq * N[q] : 0) + kw * (dx * wx + dy * wy), Mx: Math.abs(m(b, 'Gn') + (q ? kq * m(b, q) : 0) + kw * dy * m(b, 'W')), My: Math.abs(m(a, 'Gn') + (q ? kq * m(a, q) : 0) + kw * dx * m(a, 'W')) }); }
            }
          }
          const z = L.filter(q => q.t === t); rows.push({ t, N: Math.max(...z.map(q => q.N)), Nmin: Math.min(...z.map(q => q.N)), Mx: Math.max(...z.map(q => q.Mx)), My: Math.max(...z.map(q => q.My)), kl: (N.Gd + 0.35 * i.gp * N.Q) / (N.Gd + i.gp * N.Q), Nn: N.Gn + N.Q, Nd: N.Gd + i.gp * N.Q });
        }
        // tường tầng 1 đặt lên giằng móng
        const wl = (ib ? i.tg : i.tb) * (ia ? L1 : L1 / 2) + (ia ? i.tg : i.tb) * (ib ? L2 : L2 / 2), Nw = wl * h1; for (const q of base) q.N += Nw; const nq = rows[0].Nd / rows[0].Nn;
        return { id, name, sec, area: area_, L, rows, base, u: u.map(q => ({ ...q, N: q.N + 1.1 * Nw })), nq, kl: Math.round(rows[0].kl * 100) / 100, Nw };
      });
      const drift = wind ? ['x', 'y'].map(k => { const e = F[k + 'e'], d = (F[k] && F[k].dx[n - 1] > e.dx[n - 1] ? F[k] : e).dx, st = d.map((q, t) => (q - (t ? d[t - 1] : 0)) / hs[t]); return { k, top: d[n - 1] * 1000, mid: F[k] ? F[k].dx[n - 1] * 1000 : null, r: Math.max(d[n - 1] / H, ...st) * 500, H, st: Math.max(...st) }; }) : null;
      return { F, P, Rp, cols, drift, g1, g0 };
    };

    // --- lặp tăng tiết diện đến khi mọi cấu kiện bố trí được thép
    let A, B = {}, C, t = 0; const spec = () => [['x', 'Dầm D1, giữa nhà', 1, A.F.x, nx], ['xe', 'Dầm D1b, biên nhà', 1, A.F.xe, nx], ['y', 'Dầm D2, giữa nhà', 2, A.F.y, ny], ['ye', 'Dầm D2b, biên nhà', 2, A.F.ye, ny], ['p', 'Dầm phụ DP', 'p', A.P, nx]].filter(q => q[3]);
    const grow = k => { const [b, h] = k === 'p' ? ['bp', 'hp'] : ['b' + k, 'h' + k], lim = up((k === 2 ? L2 : L1) * 1000 / 7, 50); if (s[h] < lim) { s[h] += 50; s[b] = Math.max(s[b], s.wb(s[h])); } else if (s[b] < 600) s[b] += 50; else return false; return true; };
    for (; t < 16; t++) {
      A = once(); B = {}; let mv = false; for (const [id, name, k, r, m] of spec()) B[id] = { id, name, k, ...fitBeam(i, id === 'p' ? r : envOf(r), k === 'p' ? s.bp : s['b' + k], k === 'p' ? s.hp : s['h' + k], m > 2 ? 'ff' : 'pf') };
      if (man) break;
      for (const k of [1, 2, 'p']) if (Object.values(B).some(q => q.k === k && !q.ok)) mv = grow(k) || mv;
      if (dp && s.h2 < s.hp + 50) { s.h2 = s.hp + 50; s.b2 = Math.max(s.b2, s.wb(s.h2)); mv = true; }
      const worse = L => A.cols.some(q => L.includes(q.id) && !fitCol(i, q.L, ...q.sec, Math.max(h1, ht), q.kl, true).ok);
      const soft = A.drift && A.drift.some(q => q.r > 1), inc = k => { s[k] = s[k].map(q => q + 50); mv = true; };
      if (s.g[0] < 1200 && (soft || worse(['g']))) inc('g'); if (s.e[0] < 1200 && (soft || worse(['a', 'b', 'c']))) inc('e');
      const cb = Math.max(s.b1, s.b2); if (s.e[0] < cb) { s.e = [cb, cb]; mv = true; } if (s.g[0] < s.e[0]) { s.g = [...s.e]; mv = true; }
      if (!mv) break;
    }
    C = A.cols.map(q => ({ ...q, fit: fitCol(i, q.L, ...q.sec, Math.max(h1, ht), q.kl) }));
    const code = q => q.name.replace(/^(Dầm phụ|Dầm|Cột|Móng|Đài cọc) /, '').split(',')[0], lim = Math.min(L1, L2) - 0.3, Fd = i.found === 'no' ? [] : C.map(q => ({ id: q.id, name: q.name.replace('Cột C', i.found === 'don' ? 'Móng M' : 'Đài cọc ĐC'), ...(i.found === 'don' ? fitFoot(i, q, q.sec[0], q.sec[1], lim) : fitPile(i, q, q.sec[0], q.sec[1])) }));
    for (const q of [...Object.values(B), ...C, ...Fd]) q.code = code(q);
    // Cốt treo trong dầm L2 tại chỗ dầm phụ gác vào
    let tr = null; if (dp) { const k = n > 1 ? 0 : n - 1, m = (A.Rp.i || A.Rp.e)(k), Fp = m.gd + i.gp * m.q, y = B.y || B.ye, a1 = y.legs * area(y.dsw) * STEEL[i.ssteel].Rsw / 1e3; tr = { F: Fp, n: Math.max(2, up(Fp / a1 / 2, 1)), d: y.dsw, legs: y.legs }; }

    /* ---------- thuyết minh ---------- */
    const why = (r, ...L) => { if (r <= 1) return ''; const c = L.flatMap(q => q.checks).filter(q => !q.ok).sort((a, b) => b.ratio - a.ratio)[0]; return c ? `; vướng ở ${c.name.toLowerCase()}` : ''; };
    const nm = `${kind.t}, ${room[1].toLowerCase()}`;
    R.h('Hoạt tải theo công năng', 'TCVN 2737:2023, Bảng 4')
      .f(`${nm} (khu vực ${room[2]}): Bảng 4 cho ${s_('q', 'k')} ≥ ${f(room[3])} kN/m²; dùng <b>${f(i.p)} kN/m²</b>, ${s_('γ', 'f')} = ${f(i.gp)} (8.3.5); phần dài hạn 0,35 (8.3.3)`)
      .f(`Mái (khu vực ${i.mai}): ${f(qr)} kN/m²${i.gv > 0 ? `; vách ngăn nhẹ ${f(i.gv)} kN/m² (8.3.2, không nhỏ hơn 1,0)` : ''}`)
      .h('Tĩnh tải', 'TCVN 2737:2023, Bảng 1')
      .f(`Sàn ${f(s.hs)} mm: ${s_('g', 'tc')} = 25 × ${f(s.hs / 1000, 3)} + ${f(i.gf + i.gv)} = ${f(A.g0)} kN/m²; ${s_('g', 'tt')} = 1,1 × 25 × ${f(s.hs / 1000, 3)} + ${f(i.ngf)} × ${f(i.gf + i.gv)} = <b>${f(A.g1)} kN/m²</b>`)
      .f(`Tường trên dầm biên ${f(i.tb)}, dầm giữa ${f(i.tg)} kN/m² mặt tường, cao bằng tầng trừ dầm, ${s_('γ', 'f')} = 1,1`);
    if (wind) R.h('Gió', 'TCVN 2737:2023, 10.2').f(`Vùng ${i.zone}, địa hình ${i.terr}, <i>H</i> = ${f(H)} m, ${s_('T', '1')} ≈ 0,075<i>H</i><sup>3/4</sup> = ${f(wind.T1)} s: lực ngang tiêu chuẩn ${f(wind.x.V, 0)} kN theo L1, ${f(wind.y.V, 0)} kN theo L2`).f(`Khung giữa nhận 1/số bước khung, khung biên nhận 1/số khung; ${s_('γ', 'f')} = 2,1`);
    R.h('Mô hình tính', 'phương pháp chuyển vị').n('Khung phẳng từng phương, cột ngàm tại mặt móng, nút cứng, EI lấy theo tiết diện nguyên. Bản truyền tải về dầm theo đường phân giác. Hoạt tải chất từng nhịp của từng tầng, tại mỗi tiết diện chỉ cộng phần gây bất lợi. Cột xét hoạt tải toàn phần và chất ô cờ.')
      .n('Tổ hợp: G + Q; G + Q + 0,9W; G + 0,9Q + W; G + W; 0,9G + W (6.4). Mô men dầm lấy tại mép cột.');
    if (i.red === 'yes') R.n('Hoạt tải trong lực dọc cột và móng đã giảm theo 6.7, 6.8.');
    R.h('Tiết diện', man ? 'nhập tay' : 'tự chọn, tăng dần đến khi đạt').f(`Sàn ${f(s.hs)}; dầm L1 ${f(s.b1)}×${f(s.h1)}; dầm L2 ${f(s.b2)}×${f(s.h2)}${dp ? `; dầm phụ ${f(s.bp)}×${f(s.hp)}` : ''}; cột giữa ${f(s.g[0])}×${f(s.g[1])}; cột biên, góc ${f(s.e[0])}×${f(s.e[1])} mm`);
    const V = slab.v, row = slab.R.out.rows || [], sr = k => row.find(q => q.k === k);
    R.h(`Sàn ${f(slab.l1)} × ${f(slab.l2)} m`, 'kiểm ở mục Sàn').f(row.map(q => `${s_('M', q.k.slice(1))} = ${f(q.M)} kNm/m → Ø${q.d}a${q.s}`).join('; '));
    R.check('Sàn', slab.r, `dày ${f(s.hs)} mm`);
    for (const q of Object.values(B)) {
      R.h(`${q.name}, ${f(q.b)}×${f(q.h)}`, 'kiểm ở mục Dầm').f(`Gối <i>M</i> = −${f(q.U.Mg, 1)} kNm, nhịp <i>M</i> = ${f(q.U.Mh, 1)} kNm, <i>Q</i> = ${f(q.U.Q, 1)} kN${q.U.Mt > 1 ? `; gối đổi dấu do gió +${f(q.U.Mt, 1)} kNm` : ''}`).f(`Trên gối ${KC.barText(q.T.v)}, dưới nhịp ${KC.barText(q.B.v)}, đai ${q.legs} nhánh Ø${q.dsw}a${q.s1} trong ${f(q.z)} m sát gối, a${q.s2} đoạn giữa`);
      if (q.ltop) R.f(`Trên gối: 2Ø${q.T.v.d1} góc chạy suốt, ${q.T.v.n1 + q.T.v.n2 - 2}Ø${q.T.v.d1} còn lại vươn ${f(q.ltop)} m tính từ mép cột`); if (q.xb) R.f(`Dưới nhịp: lớp 2 cắt cách mép cột ${f(q.xb)} m`);
      R.check(q.name, q.r, `${f(q.b)}×${f(q.h)}: gối ${KC.barText(q.T.v)}, nhịp ${KC.barText(q.B.v)}${why(q.r, q.T.R, q.B.R)}`);
    }
    for (const q of C) { const v = q.fit.v; R.h(`${q.name}, ${f(q.sec[0])}×${f(q.sec[1])}`, 'kiểm ở mục Cột').f(`Tầng 1: <i>N</i> = ${f(q.rows[0].N, 0)} kN, ${s_('M', '1')} = ${f(q.rows[0].My, 1)}, ${s_('M', '2')} = ${f(q.rows[0].Mx, 1)} kNm (uốn trong mặt phẳng khung L1, L2)`).f(`${2 * v.nx + 2 * v.ny - 4}Ø${v.d}, <i>μ</i> = ${f(100 * (q.fit.mu || 0))} %; đai Ø8a${v.s}`); R.check(q.name, q.fit.r, `${2 * v.nx + 2 * v.ny - 4}Ø${v.d}, ${f(v.combos.length)} tổ hợp nguy hiểm${q.fit.R ? why(q.fit.r, q.fit.R) : ''}`); }
    for (const q of Fd) { R.h(q.name, i.found === 'don' ? 'kiểm ở mục Móng đơn' : 'kiểm ở mục Cọc'); if (q.k === 'don') R.f(`${s_('N', 'tc')} = ${f(q.v.N)} kN → ${f(q.s)} × ${f(q.s)} m, cao ${f(q.v.h)} mm, thép Ø${q.v.d1}a${q.v.s1} hai phương; áp lực trung bình ${f(q.p, 0)} / ${f(i.Rn)} kPa`); else R.f(`<i>N</i> = ${f(q.v.N)} kN → ${q.n} cọc □${i.Dp}, đài ${f(q.Bx)} × ${f(q.By)} × ${f(q.v.hd / 1000)} m, thép Ø${q.v.dcx}a${q.v.scx} hai phương; ${s_('P', 'max')} = ${f(q.P, 0)} / ${f(i.Pc)} kN`); R.check(q.name, q.r, q.k === 'don' ? `${f(q.s)}×${f(q.s)} m${q.wide ? `, chạm móng bên (≤ ${f(lim)} m)` : ''}` : `${q.n} cọc, Pmax = ${f(q.P, 0)} / ${f(i.Pc)} kN${q.P <= i.Pc ? why(q.r, { checks: q.C }) : ''}`); }
    if (A.drift) for (const q of A.drift) { const nm = `Chuyển vị ngang theo ${q.k === 'x' ? 'L1' : 'L2'}`; R.h(nm, 'TCVN 2737:2023, Bảng G.5').f(`Đỉnh nhà ${f(q.top, 1)} mm ≤ <i>H</i>/500 = ${f(H * 2, 0)} mm; tầng lớn nhất ${s_('h', 's')}/${f(1 / q.st, 0)} ≤ ${s_('h', 's')}/500`); R.check(nm, q.r, `đỉnh ${f(q.top, 1)} / ${f(H * 2, 0)} mm, EI nguyên`); }
    R.warn(`Đây là thiết kế sơ bộ: chưa kể động đất${wind ? '' : ', gió'}, xoắn, cầu thang, lỗ mở, mặt bằng không đều. Hồ sơ thi công cần tính lại trên mô hình không gian.`);
    if (i.p < room[3] - 1e-9) R.warn(`Hoạt tải ${f(i.p)} kN/m² nhỏ hơn mức tối thiểu ${f(room[3])} của Bảng 4 cho ${room[1].toLowerCase()}.`);
    const hlr = kind.r.find(q => q[0] === 'hl'); if (hlr && i.p < hlr[3]) R.warn(`Hành lang, sảnh, cầu thang dùng ${f(hlr[3])} kN/m² (khu vực ${hlr[2]}): ô sàn có hành lang cần tính riêng với tải này.`);
    if (H > 28) R.warn(`Nhà cao ${f(H)} m: nên có vách hoặc lõi chịu tải ngang, khung thuần thường không kinh tế.`);
    if (A.drift && A.drift.some(q => q.r > 0.4 && q.r <= 1)) R.warn('Chuyển vị ngang tính với EI nguyên. Bê tông nứt làm khung mềm đi, cần kiểm lại với độ cứng giảm.');
    if (!Fd.some(q => q.wide) && Fd.some(q => q.k === 'don' && q.id === 'g' && q.s ** 2 > 0.5 * L1 * L2)) R.warn('Móng đơn đã chiếm hơn một nửa diện tích ô lưới cột: nên so với phương án móng băng, móng bè hoặc móng cọc.');
    if (Fd.some(q => q.wide)) R.warn('Móng đơn quá lớn so với bước cột: chuyển sang móng băng, móng bè hoặc móng cọc.');
    if (Fd.some(q => q.k === 'don' && q.id !== 'g')) R.warn('Móng biên và góc đang tính đúng tâm. Nếu sát ranh đất phải làm móng lệch tâm có dầm giằng.');
    if (Fd.some(q => q.one)) R.warn('Đài hai cọc chỉ chịu mô men theo phương đặt cọc; mô men phương kia do giằng móng chịu.');
    Object.assign(R.out, { s, g1: A.g1, qr, slab, B, C, Fd, tr, dp, drift: A.drift, wind, room, nm, H, c2, two, fx, fy, it: t, lim, sr });
    const M0 = Fd[0];
    R.sum = [`Sàn: dày ${f(s.hs)} mm`, `Dầm theo L1: ${f(s.b1)}×${f(s.h1)}`, `Dầm theo L2: ${f(s.b2)}×${f(s.h2)}`, `Cột ${C[0].code}: ${f(C[0].sec[0])}×${f(C[0].sec[1])}`, `N chân cột ${C[0].code}: ${f(C[0].rows[0].N, 0)} kN`, ...(M0 ? [M0.k === 'don' ? `Móng ${M0.code}: ${f(M0.s)}×${f(M0.s)} m` : `Đài ${M0.code}: ${M0.n} cọc □${i.Dp}`] : [])];
    return R;
  }
  return Object.assign(KC, { HOUSE, ROOF, house, houseFrame: frame, houseRun: run, houseStrip: strip, houseLive: live, houseMix: mix });
});
