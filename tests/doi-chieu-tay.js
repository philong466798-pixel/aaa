/* Lời giải tay, viết riêng để đối chiếu với lõi tính toán. Tệp này KHÔNG gọi bất kỳ hàm nào của lõi.
   Hằng số được gõ lại từ bảng tiêu chuẩn; chỗ nào có thể thì dùng cách giải khác với lõi:
   bảng tra thay cho công thức, tích phân số thay cho nghiệm giải tích, phương trình ba mô men thay cho phương pháp chuyển vị... */
'use strict';
const { PI, sqrt, max, min, abs, hypot } = Math, sum = (a, f) => a.reduce((s, x, k) => s + f(x, k), 0), At = d => PI * d * d / 4;
// Rb, Rbt, Rbn, Rbtn, Eb, φb,cr (ẩm > 75, 40–75, < 40 %)
const BT = { B15: [8.5, .75, 11, 1.1, 24e3, 2.4, 3.4, 4.8], B20: [11.5, .9, 15, 1.35, 27.5e3, 2, 2.8, 4], B25: [14.5, 1.05, 18.5, 1.55, 30e3, 1.8, 2.5, 3.6], B30: [17, 1.15, 22, 1.75, 32.5e3, 1.6, 2.3, 3.2], B35: [19.5, 1.3, 25.5, 1.95, 34.5e3, 1.5, 2.1, 3], B40: [22, 1.4, 29, 2.1, 36e3, 1.4, 1.9, 2.8], B45: [25, 1.5, 32, 2.25, 37e3, 1.3, 1.8, 2.6], B50: [27.5, 1.6, 36, 2.45, 38e3, 1.2, 1.6, 2.4], B55: [30, 1.7, 39.5, 2.6, 39e3, 1.1, 1.5, 2.2], B60: [33, 1.8, 43, 2.75, 39.5e3, 1, 1.4, 2] };
// Rs, Rsc, Rsw, Rsn, trơn
const TH = { 'CB240-T': [210, 210, 170, 240, 1], 'CB300-T': [260, 260, 210, 300, 1], 'CB300-V': [260, 260, 210, 300, 0], 'CB400-V': [350, 350, 280, 400, 0], 'CB500-V': [435, 400, 300, 500, 0] };
const tra = (x, X, Y) => { if (x <= X[0]) return Y[0]; for (let k = 1; k < X.length; k++) if (x <= X[k]) return Y[k - 1] + (Y[k] - Y[k - 1]) * (x - X[k - 1]) / (X[k] - X[k - 1]); return Y[Y.length - 1]; };
const chiaDoi = (g, a, b) => { const s = g(a) > 0; for (let k = 0; k < 90; k++) { const m = (a + b) / 2; if (g(m) > 0 === s) a = m; else b = m; } return (a + b) / 2; }; // g đổi dấu trong [a, b]
const gauss = (A, b) => { const n = b.length, M = A.map((r, k) => [...r, b[k]]); for (let k = 0; k < n; k++) { let p = k; for (let r = k + 1; r < n; r++) if (abs(M[r][k]) > abs(M[p][k])) p = r; [M[k], M[p]] = [M[p], M[k]]; for (let r = k + 1; r < n; r++) { const f = M[r][k] / M[k][k]; if (f) for (let c = k; c <= n; c++) M[r][c] -= f * M[k][c]; } } const x = Array(n).fill(0); for (let k = n - 1; k >= 0; k--) x[k] = (M[k][n] - sum(x, (v, c) => c > k ? M[k][c] * v : 0)) / M[k][k]; return x; };

/* ---------- Uốn: cân bằng lực ngang và mô men, vùng nén chữ nhật ---------- */
const xiR = Rs => .8 / (1 + Rs / 700);
// Bê tông vùng nén cao x: lực và mô men đối với cốt kéo (chữ T: cánh dày hf)
const nen = (x, { b, bf, hf, h0 }, R) => { const x1 = min(x, hf), x2 = max(0, x - hf); return [R * (bf * x1 + b * x2), R * (bf * x1 * (h0 - x1 / 2) + b * x2 * (h0 - hf - x2 / 2))]; };
function thepUon(M, t, Rb, [Rs, Rsc]) { // As cần (mm²), kể cốt kép
  const xr = xiR(Rs) * t.h0, [Nr, Mr] = nen(xr, t, Rb); if (M > Mr) { const A2 = (M - Mr) / (Rsc * (t.h0 - t.a2)); return (Nr + Rsc * A2) / Rs; }
  return nen(chiaDoi(x => nen(x, t, Rb)[1] - M, 0, xr), t, Rb)[0] / Rs;
}
function MuDam(As, A2, t, Rb, [Rs, Rsc]) {
  const xr = xiR(Rs) * t.h0, g = Ac => { const F = Rs * As - Rsc * Ac; if (F <= 0) return [0, 0]; const x = nen(xr, t, Rb)[0] < F ? xr : chiaDoi(q => nen(q, t, Rb)[0] - F, 0, xr); return [x, nen(x, t, Rb)[1] + Rsc * Ac * (t.h0 - t.a2)]; };
  const [x, M] = g(A2); return A2 > 0 && x < 2 * t.a2 ? max(g(0)[1], Rs * As * (t.h0 - t.a2)) : M;
}
/* ---------- Cắt: khảo sát hàm Qu(C) = 1,5Rbt·b·h0²/C + 0,75qsw·C, h0 ≤ C ≤ 3h0 ---------- */
function QuNghieng(b, h0, Rbt, qsw) {
  const Mb = 1.5 * Rbt * b * h0 * h0, Q = C => max(Mb / C, .5 * Rbt * b * h0) + .75 * qsw * min(C, 2 * h0), C = qsw ? sqrt(Mb / (.75 * qsw)) : 9e9;
  return min(Q(3 * h0), Q(min(2 * h0, max(h0, C))));
}
/* ---------- Nứt, võng: vùng nén tam giác, giải cân bằng mô men tĩnh ---------- */
function nutVong({ b, h, bf, hf, As, A2, a, a2 }, [, , Rbn, Rbtn, Eb, ...ph], M, Ml, ds, tron, rh, sL2) {
  const h0 = h - a, W1 = al => { const F = b * h + (bf - b) * hf + al * (As + A2), y = (b * h * h / 2 + (bf - b) * hf * (h - hf / 2) + al * (As * a + A2 * (h - a2))) / F; const I = b * (y ** 3 + (h - y) ** 3) / 3 + (bf - b) * ((h - y) ** 3 - (h - y - hf) ** 3) / 3 + al * (As * (y - a) ** 2 + A2 * (h - a2 - y) ** 2); return [I, y]; };
  const nut = (a1, a2s) => { const S = x => { const f = min(x, hf); return b * x * x / 2 + (bf - b) * f * (x - f / 2) + a1 * A2 * (x - a2) - a2s * As * (h0 - x); }, x = chiaDoi(S, 0, h0), u = max(0, x - hf); return [b * x ** 3 / 3 + (bf - b) * (x ** 3 - u ** 3) / 3 + a1 * A2 * (x - a2) ** 2 + a2s * As * (h0 - x) ** 2, x]; };
  const [I0, yt] = W1(2e5 / Eb), Mcr = 1.3 * I0 / yt * Rbtn, co = M > Mcr, al = 2e5 * .0015 / Rbn, [Ic, x] = nut(al, al), ps = m => min(1, max(.2, 1 - .8 * Mcr / m)), sg = m => al * m * (h0 - x) / Ic;
  const xt = min(.5 * h, max(.9 * yt, min(2 * a, .5 * h))), ls = min(max(.5 * b * xt / As * ds, 10 * ds, 100), 40 * ds, 400), ac = (m, p) => m > 0 ? p * (tron ? .8 : .5) * ps(m) * sg(m) / 2e5 * ls : 0;
  const cong = (m, e) => { if (m <= 0) return 0; const E = Rbn / e, q = 2e5 / E; return m / (E * nut(q, q / ps(m))[0]); }, E2 = Eb / (1 + ph[rh]), k = co ? cong(M, .0015) - cong(Ml, .0015) + cong(Ml, [.0024, .0028, .0034][rh]) : (M - Ml) / (.85 * Eb * W1(2e5 / .85 / Eb)[0]) + Ml / (E2 * W1(2e5 / E2)[0]);
  return { Mcr: Mcr / 1e6, dai: co ? ac(Ml, 1.4) : 0, ngan: co ? ac(Ml, .4) + ac(M, 1) : 0, f: k * sL2 };
}
const lop = i => { const A1 = i.n1 * At(i.d1), B = i.n2 * At(i.d2), y = i.c + i.dsw + i.d1 / 2, y2 = i.c + i.dsw + i.d1 + max(25, i.d1, i.d2) + i.d2 / 2; return [A1 + B, (A1 * y + B * y2) / (A1 + B)]; };
function dam(i) {
  const B = BT[i.conc], S = TH[i.steel], Rb = i.gb * B[0], Rbt = i.gb * B[1], [As, a] = lop(i), h0 = i.h - a, T = i.sec === 'T', t = { b: i.b, h: i.h, h0, a, a2: i.c + i.dsw + i.d3 / 2, bf: T ? max(i.bf, i.b) : i.b, hf: T ? i.hf : 0 }, A2 = i.n3 * At(i.d3);
  const qsw = TH[i.ssteel][2] * i.legs * At(i.dsw) / i.s, Z = nutVong({ ...t, As, A2 }, B, i.Mn * 1e6, min(i.Ml, i.Mn) * 1e6, (i.n1 * i.d1 ** 2 + i.n2 * i.d2 ** 2) / (i.n1 * i.d1 + i.n2 * i.d2), S[4], i.rh, { ss: 5 / 48, pf: .076877, ff: 1 / 16, ct: 1 / 4 }[i.sch] * (i.L * 1e3) ** 2);
  return { 'As cần, mm²': max(thepUon(i.M * 1e6, t, Rb, S), .001 * i.b * h0), 'Mu, kNm': MuDam(As, A2, t, Rb, S) / 1e6, 'Q dải nén, kN': .3 * Rb * i.b * h0 / 1e3, 'Q tiết diện nghiêng, kN': QuNghieng(i.b, h0, Rbt, qsw >= .25 * Rbt * i.b ? qsw : 0) / 1e3, 'M nứt, kNm': Z.Mcr, 'Vết nứt dài hạn, mm': Z.dai, 'Vết nứt ngắn hạn, mm': Z.ngan, 'Võng, mm': Z.f };
}

/* ---------- Cột, vách: lưới thớ, biến dạng phẳng ---------- */
function thep(b, h, a, nx, ny, d) { const r = []; for (let p = 0; p < nx; p++) for (let q = 0; q < ny; q++) if (!p || !q || p === nx - 1 || q === ny - 1) r.push([-b / 2 + a + p * (b - 2 * a) / (nx - 1), -h / 2 + a + q * (h - 2 * a) / (ny - 1), At(d)]); return r; }
// Lực dọc giới hạn khi tỉ lệ N : Mx : My không đổi. Tìm trục trung hoà (góc q, cao c)
function NuTho(b, h, Rb, [Rs, Rsc], bars, ex, ey, nx = 36, ny = 60) {
  const cell = []; for (let p = 0; p < nx; p++) for (let q = 0; q < ny; q++) cell.push([(p + .5) / nx * b - b / 2, (q + .5) / ny * h - h / 2]); const dA = b * h / nx / ny;
  const at = (q, c) => { const sx = Math.sin(q), sy = Math.cos(q), D = (b * abs(sx) + h * abs(sy)), top = D / 2, eu = c > D ? .0035 - .0015 * (c - D) / c : .0035; let N = 0, X = 0, Y = 0, ts = 0;
    for (const [x, y] of cell) { const e = eu * (1 - (top - x * sx - y * sy) / c); if (e > 0) { const f = Rb * min(1, e / .0015) * dA; N += f; X += f * x; Y += f * y; } }
    for (const [x, y, A] of bars) { const e = eu * (1 - (top - x * sx - y * sy) / c), f = max(-Rs, min(Rsc, e * 2e5)) * A; N += f; X += f * x; Y += f * y; ts = max(ts, -e); }
    return [N, Y, X, ts]; };
  const E = hypot(ex, ey), theo = q => { let lo = Math.log(5), hi = Math.log(1e7); for (let k = 0; k < 38; k++) { const m = (lo + hi) / 2, [N, X, Y] = at(q, Math.exp(m)); if (N <= 0 || hypot(X, Y) / N > E) lo = m; else hi = m; } return at(q, Math.exp(hi)); };
  if (!ex) return theo(0); // uốn phẳng
  const g = Math.atan2(ex, ey), q = chiaDoi2(k => { const r = theo(k); return Math.atan2(r[2], r[1]) - g; }, 0, PI / 2, 26); return theo(q);
}
const chiaDoi2 = (g, a, b, n) => { for (let k = 0; k < n; k++) { const m = (a + b) / 2; if (g(m) < 0) a = m; else b = m; } return (a + b) / 2; };
function cot(i) {
  const B = BT[i.conc], S = TH[i.steel], a = i.c + i.dsw + i.d / 2, bars = thep(i.b, i.h, a, i.nx, i.ny, i.d), L = i.L * 1e3, { N, Mx, My } = i.combos[0];
  const M = [[i.h, i.b, i.psx, Mx, 1], [i.b, i.h, i.psy, My, 0]].map(([h, b, ps, M, k]) => { const e = max(M / N * 1e3, L / 600, h / 30, 10), l0 = ps * L, I = b * h ** 3 / 12, Is = sum(bars, r => r[2] * r[k] ** 2), de = min(1.5, max(.15, e / h)), D = .15 * B[4] * I / ((1 + i.kl) * (.3 + de)) + .7 * 2e5 * Is, Nc = PI ** 2 * D / l0 ** 2; return e * (l0 / (h / sqrt(12)) <= 14 ? 1 : 1 / (1 - N * 1e3 / Nc)); });
  const r = NuTho(i.b, i.h, i.gb * B[0], S, bars, M[1], M[0]); return { 'e·η phương h, mm': M[0], 'e·η phương b, mm': M[1], 'Hệ số sử dụng': N * 1e3 / r[0] };
}
/* Nén lệch tâm phẳng theo nội lực giới hạn 8.1.2.4: khối chữ nhật, σs theo x/h0 (cách làm tay quen thuộc) */
function MuNoiLucGioiHan(b, h, a, As, Rb, [Rs, Rsc], N) {
  const h0 = h - a, xr = xiR(Rs); let x = (N + Rs * As - Rsc * As) / (Rb * b); if (x > xr * h0) x = (N + Rs * As * (1 + xr) / (1 - xr) - Rsc * As) / (Rb * b + 2 * Rs * As / (h0 * (1 - xr)));
  return Rb * b * x * (h0 - x / 2) + Rsc * As * (h0 - a) - N * (h0 - a) / 2;
}
function vach(i) {
  const B = BT[i.conc], S = TH[i.steel], Rb = i.gb * B[0], Rbt = i.gb * B[1], ab = i.c + i.dh + i.db / 2, av = i.c + i.dh + i.dv / 2, m = i.nb / 2, bars = [];
  const hai = (y, d, a) => bars.push([i.tw / 2 - a, y, At(d)], [a - i.tw / 2, y, At(d)]); for (let k = 0; k < m; k++) for (const s of [1, -1]) hai(s * (i.lw / 2 - ab - k * (i.lc - 2 * ab) / (m - 1)), i.db, ab);
  const w = i.lw - 2 * i.lc, n = Math.round(w / i.sv); for (let k = 1; k < n; k++) hai(-w / 2 + k * w / n, i.dv, av);
  const As = sum(bars, r => r[2]), l0b = i.psi * i.hs * 1e3 / i.tw, fi = tra(l0b, [6, 10, 15, 20], [.92, .9, .83, .7]), h0 = i.lw - i.lc / 2, qsw = TH[i.ssteel][2] * 2 * At(i.dh) / i.sh, Qu = QuNghieng(i.tw, h0, Rbt, qsw >= .25 * Rbt * i.tw ? qsw : 0) / 1e3;
  return { 'Hệ số nén uốn': max(...i.combos.map(c => c.N * 1e3 / NuTho(i.tw, i.lw, Rb, S, bars, 0, max(c.M / c.N * 1e3, i.hs * 1e3 / 600, i.lw / 30, 10), 1, 1500)[0])), 'Nu ngoài mặt phẳng, kN': fi * (Rb * i.tw * i.lw + S[1] * As) / 1e3, 'Hệ số cắt': max(...i.combos.map(c => c.Q / Qu)), 'νd': max(...i.combos.map(c => c.N)) * 1e3 / (Rb * i.tw * i.lw) };
}

/* ---------- Sàn: hệ số bảng tra (sơ đồ 1 kê bốn cạnh, sơ đồ 9 ngàm bốn cạnh) ---------- */
const R0 = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2], SD1 = [[.0365, .0399, .0428, .0452, .0469, .048, .0485, .0488, .0485, .048, .0473], [.0365, .033, .0298, .0268, .024, .0214, .0189, .0169, .0148, .0133, .0118]];
const SD9 = [[.0179, .0194, .0204, .0208, .021, .0208, .0205, .02, .0195, .019, .0183], [.0179, .0161, .0142, .0123, .0107, .0093, .008, .0069, .006, .0052, .0046], [.0417, .045, .0468, .0475, .0473, .0464, .0452, .0438, .0423, .0408, .0392], [.0417, .0372, .0325, .0281, .024, .0206, .0177, .0152, .0131, .0113, .0098]];
function san(i) {
  const g = 1.1 * 25 * i.h / 1e3 + i.ngf * i.gf, p = i.gp * i.p, P = i.l1 * i.l2, r = i.l2 / i.l1, [a, b, c, d] = SD9.map(v => tra(r, R0, v)), [e, f] = SD1.map(v => tra(r, R0, v));
  const M = [a * (g + p / 2) * P + e * p / 2 * P, b * (g + p / 2) * P + f * p / 2 * P, c * (g + p) * P, d * (g + p) * P], B = BT[i.conc], S = TH[i.steel];
  const As = (m, h0) => max(thepUon(m * 1e6, { b: 1e3, bf: 1e3, hf: 0, h0, a2: 20 }, i.gb * B[0], S), h0); // tối thiểu 0,1 %
  const gn = 25 * i.h / 1e3 + i.gf, M1 = a * (gn + i.p / 2) * P + e * i.p / 2 * P, a1 = i.c + i.d1 / 2, Z = nutVong({ b: 1e3, h: i.h, bf: 1e3, hf: 0, As: 1e3 / i.s1 * At(i.d1), A2: 0, a: a1, a2: a1 }, B, M1 * 1e6, min(M1, a * (gn + i.pl * i.p) * P) * 1e6, i.d1, S[4], i.rh, 1.12 / 16 * (i.l1 * 1e3) ** 2);
  return { 'M nhịp ngắn, kNm/m': M[0], 'M nhịp dài, kNm/m': M[1], 'M gối ngắn, kNm/m': M[2], 'M gối dài, kNm/m': M[3], 'As nhịp ngắn, mm²/m': As(M[0], i.h - i.c - i.d1 / 2), 'As gối ngắn, mm²/m': As(M[2], i.h - i.c - i.d3 / 2), 'Võng, mm': Z.f };
}
// Võng tấm đàn hồi ngàm bốn cạnh (Timoshenko, ν = 0,3): w = α·q·a⁴/D. Dùng để kiểm giả thiết võng sàn khi chưa nứt
const TAM = r => tra(r, [1, 1.2, 1.4, 1.6, 1.8, 2], [.00126, .00172, .00207, .0023, .00245, .00254]);

/* ---------- Móng đơn ---------- */
// TCVN 9362:2012, Bảng 14 (hai số lẻ)
const FI = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36], BA = [0, .03, .06, .1, .14, .18, .23, .29, .36, .43, .51, .61, .72, .84, .98, 1.15, 1.34, 1.55, 1.81], BB = [1, 1.12, 1.25, 1.39, 1.55, 1.73, 1.94, 2.17, 2.43, 2.72, 3.06, 3.44, 3.87, 4.37, 4.93, 5.59, 6.35, 7.21, 8.25], BD = [3.14, 3.32, 3.51, 3.71, 3.93, 4.17, 4.42, 4.69, 5, 5.31, 5.66, 6.04, 6.45, 6.9, 7.4, 7.95, 8.55, 9.21, 9.98];
// Ứng suất dưới tâm móng l × b: cộng lực tập trung Boussinesq trên lưới một phần tư đáy móng
function ung(l, b, z) { if (z < .02) return 1; const n = max(16, min(120, Math.ceil(l / 2 / z * 5))), m = max(16, min(120, Math.ceil(b / 2 / z * 5))), dA = l * b / 4 / n / m; let s = 0; for (let p = 0; p < n; p++) for (let q = 0; q < m; q++) { const x = (p + .5) * l / 2 / n, y = (q + .5) * b / 2 / m; s += dA * z ** 3 * 1.5 / PI / (x * x + y * y + z * z) ** 2.5; } return 4 * s; }
function mong(i) {
  const B = BT[i.conc], S = TH[i.steel], F = i.l * i.b, ptb = i.N / F + 20 * i.Df, d = 6 * abs(i.Ml) / (i.b * i.l ** 2), R = i.m1 * i.m2 / i.ktc * (tra(i.phi, FI, BA) * min(i.l, i.b) * i.g2 + tra(i.phi, FI, BB) * i.Df * i.g1 + tra(i.phi, FI, BD) * i.cs);
  let s = 0, z = 0, bt = i.g1 * i.Df; const pg = ptb - bt; tinh: for (const y of i.layers) { const n = Math.ceil(y.t / min(min(i.l, i.b) / 10, .2) - 1e-9), h = y.t / n; for (let k = 0; k < n; k++) { s += .8 * ung(i.l, i.b, z + h / 2) * pg * h / y.E / 1e3; z += h; bt += y.g * h; if (ung(i.l, i.b, z) * pg <= (y.E < 5 ? .1 : .2) * bt) break tinh; } }
  const p0 = i.n * i.N / F, dn = i.n * d, H = i.h - i.a, h0 = H / 1e3, x = i.lc / 1e3 + h0, y = i.bc / 1e3 + h0, Rbt = i.gb * B[1] * 1e3;
  // chọc thủng: mô men kháng chu vi bằng tích phân số
  let Iw = 0; const m = 4000; for (let k = 0; k < m; k++) { const t = ((k + .5) / m - .5) * x; Iw += 2 * t * t * x / m; } Iw += 2 * y * (x / 2) ** 2; const Wp = Iw / (x / 2);
  const Q1 = (p0 * F - p0 * x * y) / (Rbt * 2 * (x + y) * h0), Mp = i.mp * (i.n * i.Ml - 2 * dn / i.l * y * x ** 3 / 12), choc = Q1 + min(Mp / (Rbt * Wp * h0), Q1 / 2);
  // mô men tại mép cột: tích phân áp lực trên cánh
  const canh = (L, W, c, dp) => { const v = (L - c / 1e3) / 2, n = 2e3; let M = 0; for (let k = 0; k < n; k++) { const t = (k + .5) / n * v; M += (p0 + dp * (1 - 2 * t / L)) * W * v / n * (v - t); } return M; }, As = (M, W, hh) => max(thepUon(M * 1e6, { b: W * 1e3, bf: W * 1e3, hf: 0, h0: hh, a2: i.a }, i.gb * B[0], S), W * hh), M1 = canh(i.l, i.b, i.lc, dn), M2 = canh(i.b, i.l, i.bc, 0);
  return { 'R nền, kPa': R, 'p trung bình, kPa': ptb, 'p mép, kPa': ptb + d, 'Lún, cm': s * 100, 'Hệ số chọc thủng': choc, 'M cánh l, kNm': M1, 'M cánh b, kNm': M2, 'As theo l, mm²': As(M1, i.b, H), 'As theo b, mm²': As(M2, i.l, H - (i.d1 + i.d2) / 2) };
}

/* ---------- Cọc ---------- */
const v3 = (x, a, b, A, B) => x <= a ? A : x >= b ? B : A + (B - A) * Math.log10(x / a) / Math.log10(b / a); // nội suy trên trục lôgarit của biểu đồ
function coc(i, giaThiet = {}) {
  const d = i.D / 1e3, sq = i.shape === 'sq', A = sq ? d * d : PI * d * d / 4, u = sq ? 4 * d : PI * d, moi = i.meth === 'd25', B = BT[i.conc], S = TH[i.steel], z1 = i.top, z2 = z1 + i.L, dz = .01; let Rs = 0, z = 0, sv = 0, qb = 0;
  for (const y of i.layers) { const p = max(z, z1), q = min(z + y.t, z2); if (q > p) { const cu = y.cu || 6.25 * y.N, s = sv + y.g * ((p + q) / 2 - z), f = y.type === 's' ? (moi ? min(i.fs * y.N, 100) : i.fs * min(50, y.N)) : moi ? min(i.fc * cu, 100) : i.fc * cu * (giaThiet.alpha ?? v3(cu / s, .35, .8, 1, .5) * v3(i.L / d, 50, 120, 1, .7)); Rs += u * f * (q - p); } z += y.t; sv += y.t * y.g; }
  // N trung bình từ 4d trên mũi đến 1d dưới mũi: lấy mẫu dày 1 cm
  const lopTai = q => { let s = 0; for (const y of i.layers) { s += y.t; if (q < s) return y; } return i.layers[i.layers.length - 1]; }; const mui = lopTai(z2), day = sum(i.layers, y => y.t); let sN = 0, n = 0; for (let q = z2 - 4 * d + dz / 2; q < min(z2 + d, day); q += dz) { sN += lopTai(q).N; n++; }
  qb = mui.type === 'c' ? i.kc * (mui.cu || 6.25 * mui.N) : i.kb * min(sN / n, moi ? 100 : 50); if (moi) qb = min(qb, 18e3);
  const Ru = qb * A + Rs, Rd = moi ? Ru / 1.5 / i.gn : i.g0 / i.gn * Ru / i.gk, Bx = (i.nx - 1) * i.sx + 2 * i.ed, By = (i.ny - 1) * i.sy + 2 * i.ed, m = i.nx * i.ny, W = 22 * Bx * By * i.top, X = k => (k - (i.nx - 1) / 2) * i.sx, Y = k => (k - (i.ny - 1) / 2) * i.sy; let Sx = 0, Sy = 0; for (let p = 0; p < i.nx; p++) for (let q = 0; q < i.ny; q++) { Sx += X(p) ** 2; Sy += Y(q) ** 2; }
  const P = (p, q) => i.N / m + i.My * X(p) / Sx + i.Mx * Y(q) / Sy; let F = 0, Mx = 0; const h0 = i.hd - i.ad; for (let p = 0; p < i.nx; p++) for (let q = 0; q < i.ny; q++) { if (max(abs(X(p)) - i.cx / 2e3, abs(Y(q)) - i.cy / 2e3) > h0 / 2e3 + 1e-9) F += P(p, q); if (X(p) > i.cx / 2e3) Mx += P(p, q) * (X(p) - i.cx / 2e3); }
  const C = BT[i.cconc], T = TH[i.csteel];
  return { 'Rc,u, kN': Ru, 'Rc,d, kN': Rd, 'R vật liệu, kN': i.phi * (i.gcb * B[0] * A * 1e3 + S[1] * i.nb * At(i.db) / 1e3), 'Pmax, kN': P(i.nx - 1, i.ny - 1) + W / m, 'Pmin, kN': P(0, 0) + W / m, 'F chọc thủng đài, kN': F, 'Khả năng chọc thủng, kN': i.gb * C[1] * 2 * (i.cx + i.cy + 2 * h0) * h0 / 1e3, 'M đài phương x, kNm': Mx, 'As đài x, mm²': max(thepUon(Mx * 1e6, { b: By * 1e3, bf: By * 1e3, hf: 0, h0, a2: i.ad }, i.gb * C[0], T), By * h0) };
}
function lunCoc(i) {
  const d = i.D / 1e3, sq = i.shape === 'sq', A = sq ? d * d : PI * d * d / 4, a = sqrt(i.sx * i.sy), o = min(a / 2, 1.5 * d), X = (i.nx - 1) * i.sx + 2 * o, Y = (i.ny - 1) * i.sy + 2 * o, p = i.N / X / Y, zt = i.top + i.L, L = []; let z = 0; for (const y of i.layers) { L.push({ ...y, a: z, b: z += y.t }); } const lt = q => L.find(y => q < y.b - 1e-9) || L[L.length - 1], bt = q => sum(L, y => y.g * max(0, min(q, y.b) - y.a));
  let s = 0, q = 0; const h0 = min(.2 * min(X, Y), 1); while (zt + q < z - 1e-6) { const y = lt(zt + q), h = min(h0, y.b - zt - q), sg = ung(max(X, Y), min(X, Y), q + h / 2) * p; if (sg <= (y.E < 5 ? .1 : .2) * bt(zt + q + h / 2)) break; s += .8 * sg * h / y.E / 1e3; q += h; }
  const P = i.N / i.nx / i.ny, E2 = lt(zt).E * 1e3, E1 = sum(L, y => y.E * 1e3 * max(0, min(zt, y.b) - max(i.top, y.a))) / i.L, k = 1 - i.nu ** 2, s1 = max(0, k * p * (a - 1.5 * d) / 4 / E2), s0 = k * (1 - d / a) * P / (d * E2), sp = s1 ? s1 * s0 / (s1 * (1 - E1 / E2) + s0 * E1 / E2) : 0;
  return { 'p đáy khối, kPa': p, 'Lún, cm': 100 * (s + sp + P * (i.L - a) / (BT[i.conc][4] * 1e3 * A)) };
}
// Cọc ngang: sai phân hữu hạn phương trình EI·y'''' + ks(z)·y = 0
function cocNgang(i) {
  const d = i.D / 1e3, sq = i.shape === 'sq', EI = i.kE * BT[i.conc][4] * 1e3 * (sq ? d ** 4 / 12 : PI * d ** 4 / 64), bp = d < .8 ? 1.5 * d + .5 : d + 1, G = i.np < 3 || i.sa >= 7 ? 1 : tra(i.np, [3, 4, 6, 9, 12, 16, 20], [[.649, .737, .813, .881], [.626, .713, .8, .858], [.585, .673, .751, .821], [.539, .628, .708, .781], [.504, .596, .678, .755], [.47, .566, .654, .736], [.446, .546, .64, .729]].map(r => tra(i.sa, [3, 4, 5, 6], r)));
  const n = 1600, h = i.L / n, N = n + 5, K = Array.from({ length: N }, () => new Float64Array(N > 0 ? 9 : 0)), F = new Float64Array(N), put = (r, c, v) => { K[r][c - r + 4] += v; }; // nút ảo 0,1 và n+3,n+4; y0 = chỉ số 2
  const Kz = z => { let s = 0; for (const y of i.layers) { s += y.t; if (z < s) return y.K; } return i.layers[i.layers.length - 1].K; };
  if (i.head === 'fix') { put(0, 1, -1); put(0, 3, 1); } else { put(0, 1, 1); put(0, 2, -2); put(0, 3, 1); F[0] = i.M * h * h / EI; } // góc xoay hoặc mô men đỉnh
  put(1, 0, -1); put(1, 1, 2); put(1, 3, -2); put(1, 4, 1); F[1] = 2 * h ** 3 * i.H / EI; // lực cắt đỉnh
  for (let k = 0; k <= n; k++) { const r = k + 2, z = k * h; [1, -4, 6, -4, 1].forEach((c, j) => put(r, r - 2 + j, c)); put(r, r, G * Kz(z) * z * bp * h ** 4 / EI); }
  put(n + 3, n + 1, 1); put(n + 3, n + 2, -2); put(n + 3, n + 3, 1); put(n + 4, n, -1); put(n + 4, n + 1, 2); put(n + 4, n + 3, -2); put(n + 4, n + 4, 1); // mũi tự do
  // khử Gauss có đổi hàng trên ma trận dải
  const A = K.map((r, k) => { const o = {}; r.forEach((v, j) => { if (v) o[k + j - 4] = v; }); return o; }); for (let k = 0; k < N; k++) { let p = k; for (let r = k + 1; r < min(N, k + 5); r++) if (abs(A[r][k] || 0) > abs(A[p][k] || 0)) p = r; [A[k], A[p]] = [A[p], A[k]]; [F[k], F[p]] = [F[p], F[k]]; for (let r = k + 1; r < min(N, k + 5); r++) { const f = (A[r][k] || 0) / A[k][k]; if (!f) continue; for (const c in A[k]) A[r][c] = (A[r][c] || 0) - f * A[k][c]; F[r] -= f * F[k]; } }
  const y = new Float64Array(N); for (let k = N - 1; k >= 0; k--) { let s = F[k]; for (const c in A[k]) if (+c > k) s -= A[k][c] * y[c]; y[k] = s / A[k][k]; } let M = 0; for (let k = 2; k <= n + 2; k++) M = max(M, abs(EI * (y[k - 1] - 2 * y[k] + y[k + 1]) / h / h));
  return { 'Chuyển vị đầu cọc, mm': abs(y[2]) * 1e3, 'M lớn nhất, kNm': M };
}

/* ---------- Dầm liên tục: phương trình ba mô men ---------- */
function damLienTuc(i) {
  const s = i.spans, n = s.length, giai = tai => { // mô men gối M0..Mn, căng thớ dưới dương; hai đầu khớp
    const A = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0)), b = Array(n + 1).fill(0); A[0][0] = A[n][n] = 1;
    for (let k = 1; k < n; k++) { const a = s[k - 1].L, c = s[k].L, [q1, P1] = tai[k - 1], [q2, P2] = tai[k], x = s[k - 1].a, y = c - s[k].a; A[k][k - 1] = a; A[k][k] = 2 * (a + c); A[k][k + 1] = c; b[k] = -(q1 * a ** 3 / 4 + P1 * x * (a * a - x * x) / a) - (q2 * c ** 3 / 4 + P2 * y * (c * c - y * y) / c); }
    const M = gauss(A, b); return (e, x, phai) => { const L = s[e].L, [q, P] = tai[e], a = s[e].a, V = q * L / 2 + P * (L - a) / L + (M[e + 1] - M[e]) / L, sau = x > a || x === a && phai; return [M[e] + V * x - q * x * x / 2 - (x > a ? P * (x - a) : 0), V - q * x - (sau ? P : 0)]; }; };
  const G = giai(s.map(q => [q.g, q.Pg])), Ps = s.map((_, e) => giai(s.map((q, k) => k === e ? [q.p, q.Pp] : [0, 0]))); let mm = -1e9, mg = 1e9, vm = 0;
  for (let e = 0; e < n; e++) for (let k = 0; k <= 300; k++) for (const ph of [false, true]) { const x = k / 300 * s[e].L, g = G(e, x, ph), p = Ps.map(f => f(e, x, ph)), M = sum(p, r => max(0, r[0])) * i.gp + g[0] * i.gg, m = sum(p, r => min(0, r[0])) * i.gp + g[0] * i.gg; mm = max(mm, M); mg = min(mg, m); vm = max(vm, sum(p, r => max(0, r[1])) * i.gp + g[1] * i.gg, -(sum(p, r => min(0, r[1])) * i.gp + g[1] * i.gg)); }
  return { 'M nhịp lớn nhất, kNm': mm, 'M gối nhỏ nhất, kNm': mg, 'Q lớn nhất, kN': vm };
}
const neo = i => { const B = BT[i.conc], S = TH[i.steel], L = S[0] * At(i.d) / ((S[4] ? 1.5 : 2.5) * (i.d > 32 ? .9 : 1) * B[1] * PI * i.d), c = L * S[1] / S[0], t = S[4] ? 25 : 50, l10 = x => Math.ceil(x / 10 - 1e-9) * 10, al = i.pct <= t ? [1.2, .9] : [1.2 + .8 * (i.pct - t) / (100 - t), .9 + .3 * (i.pct - t) / (100 - t)]; return { 'Neo kéo, mm': l10(max(L * i.k, .3 * L, 15 * i.d, 200)), 'Neo nén, mm': l10(max(.75 * c * i.k, .3 * c, 15 * i.d, 200)), 'Nối kéo, mm': l10(max(al[0] * L * i.k, .4 * al[0] * L, 20 * i.d, 250)), 'Nối nén, mm': l10(max(al[1] * c * i.k, .4 * al[1] * c, 20 * i.d, 250)) }; };

/* ---------- Tải trọng ---------- */
function gio(i, tang) {
  const W = .852 * { I: .65, II: .95, III: 1.25, IV: 1.55, V: 1.85 }[i.zone], [zg, al, zm, km, c, l, e, bv, av] = { A: [213.36, 11.5, 2.13, 1.99, .15, 198.12, 1 / 8, .8, 1 / 9], B: [274.32, 9.5, 4.57, 1.97, .2, 152.4, 1 / 5, .65, 1 / 6.5], C: [365.76, 7, 9.14, 1.98, .3, 97.54, 1 / 3, .45, 1 / 4] }[i.terr], H = i.h1 + (i.n - 1) * i.ht, k = z => min(km, 2.01 * Math.exp(2 / al * Math.log(max(z, zm) / zg)));
  let G = .85; if (i.T1 > 1) { const zs = max(.6 * H, zm), I = c * (10 / zs) ** (1 / 6), n1 = 1 / i.T1, r = sqrt(2 * Math.log(3600 * n1)), g = r + .577 / r, Lz = l * (zs / 10) ** e, Q2 = 1 / (1 + .63 * ((i.b + H) / Lz) ** .63), V = bv * (zs / 10) ** av * (i.V50 || sqrt(1.2 * W / .852 * 1e3 / .613)), N1 = n1 * Lz / V, Rn = 7.47 * N1 / (1 + 10.3 * N1) ** (5 / 3), J = x => (2 * x - 1 + Math.exp(-2 * x)) / (2 * x * x), R2 = Rn * J(4.6 * n1 * H / V) * J(4.6 * n1 * i.b / V) * (.53 + .47 * J(15.4 * n1 * i.d / V)) / (i.mat === 'rc' ? .02 : .01); G = .925 * (1 + 1.7 * I * sqrt(11.56 * Q2 + g * g * R2)) / (1 + 1.7 * 3.4 * I); }
  const r = H / i.d, cd = r <= .25 ? .7 : r >= 1 ? .8 : .7 + .1 * (r - .25) / .75, ch = r <= .25 ? .3 : r <= 1 ? .3 + .2 * (r - .25) / .75 : r >= 5 ? .7 : .5 + .2 * (r - 1) / 4; let V = 0, M = 0;
  for (let j = 1; j <= i.n; j++) { const z = i.h1 + (j - 1) * i.ht, dai = (j === 1 ? i.h1 : i.ht) / 2 + (j < i.n ? i.ht / 2 : 0), ze = H <= i.b ? H : z <= i.b && H > i.b ? i.b : H <= 2 * i.b || z >= H - i.b ? H : z, F = W * G * i.b * dai * (k(ze) * cd + k(H) * ch); V += F; M += F * z; if (tang) tang.push(F); }
  return { 'Gf': G, 'Lực tiêu chuẩn, kN': V, 'Lực tính toán, kN': 2.1 * V, 'Mô men lật tiêu chuẩn, kNm': M };
}
const PHO = { 1: { A: [1, .15, .4, 2], B: [1.2, .15, .5, 2], C: [1.15, .2, .6, 2], D: [1.35, .2, .8, 2], E: [1.4, .15, .5, 2] }, 2: { A: [1, .05, .25, 1.2], B: [1.35, .05, .25, 1.2], C: [1.5, .1, .25, 1.2], D: [1.8, .1, .3, 1.2], E: [1.6, .05, .25, 1.2] } };
function dongDat(i) {
  const [S, B, C, D] = PHO[i.spec][i.soil], ag = i.gI * i.agR, W = i.levels.map(l => l.G + i.psi * l.Q); let z = 0; const Z = i.levels.map(l => z += l.h), T = i.T1 || i.ct * sqrt(sqrt(z ** 3)); let x = 2.5 * ag * S / i.q; if (T < B) x = ag * S * 2 / 3 + T / B * (x - ag * S * 2 / 3); else if (T > D) x *= C * D / T / T; else if (T > C) x *= C / T; if (T > C) x = max(x, .2 * ag);
  const Wt = sum(W, q => q), F = x * Wt * (T <= 2 * C && W.length > 2 ? .85 : 1), m = sum(W, (w, k) => w * Z[k]); return { 'T1, s': T, 'Sd/g': x, 'Lực cắt đáy, kN': F, 'Lực tầng mái, kN': F * W[W.length - 1] * z / m, 'Mô men lật, kNm': F * sum(W, (w, k) => w * Z[k] ** 2) / m };
}
// Tổ hợp: vét cạn thứ tự tải ngắn hạn (hệ số 1; 0,9; 0,7) và chiều của gió, động đất
function toHop(i) {
  const L = t => i.cases.filter(c => c.type === t), G = L('G'), Q = L('Q'), W = L('W'), E = L('E'), K = ['N', 'Mx', 'My', 'Q'], out = [], cong = r => K.map(k => sum(r, ([c, x]) => c[k] * x)), hv = a => a.length < 2 ? [a] : a.flatMap((x, k) => hv(a.filter((_, j) => j !== k)).map(r => [x, ...r]));
  for (let m = 0; m < 1 << Q.length; m++) for (const w of [null, ...W]) for (const s of w ? i.sign === 'yes' ? [1, -1] : [1] : [1]) for (const tt of hv([...Q.filter((_, k) => m >> k & 1).map(c => [c, 1]), ...(w ? [[w, s]] : [])])) for (const g of i.fav === 'yes' ? [0, .9] : [0]) out.push(cong([...G.map(c => [c, i.gn * (g || c.gf)]), ...tt.map(([c, s], k) => [c, i.gn * s * c.gf * (k ? k > 1 ? .7 : .9 : 1)])]));
  E.forEach((e, k) => { const o = E[1 - k]; for (const s of i.sign === 'yes' ? [1, -1] : [1]) for (const t of o ? i.sign === 'yes' ? [.3, -.3] : [.3] : [0]) for (const q of [0, i.psi2]) out.push(cong([...G.map(c => [c, 1]), ...Q.map(c => [c, q]), [e, s], ...(o ? [[o, t]] : [])])); });
  const cot = k => out.map(r => r[k]); return { 'N lớn nhất, kN': max(...cot(0)), 'N nhỏ nhất, kN': min(...cot(0)), '|Mx| lớn nhất, kNm': max(...cot(1).map(abs)), '|My| lớn nhất, kNm': max(...cot(2).map(abs)), '|Q| lớn nhất, kN': max(...cot(3).map(abs)), 'Số tổ hợp': new Set(out.map(r => r.map(v => (v + 1e-9).toFixed(3).replace(/^-0\.000$/, '0.000')).join())).size };
}

/* ---------- Thép ---------- */
const FY = { SS400: [245, 400], Q345: [345, 470], CCT38: [240, 380] };
const chuI = ({ h, b, tw, tf }) => { const hw = h - 2 * tf, A = 2 * b * tf + hw * tw, Ix = tw * hw ** 3 / 12 + 2 * (b * tf ** 3 / 12 + b * tf * ((h - tf) / 2) ** 2), Iy = (2 * tf * b ** 3 + hw * tw ** 3) / 12; return { hw, A, Ix, Iy, W: Ix / (h / 2), S: b * tf * (h - tf) / 2 + tw * hw ** 2 / 8, J: .43 * (2 * b * tf ** 3 + hw * tw ** 3) }; };
// Mô men tới hạn đàn hồi chính xác của dầm chữ I chịu uốn thuần tuý (Timoshenko)
const McrUon = (i, l) => { const s = chuI(i), E = 206e3, G = E / 2.6, Iw = s.Iy * (i.h - i.tf) ** 2 / 4; return PI / l * sqrt(E * s.Iy * G * s.J + (PI * E / l) ** 2 * s.Iy * Iw); };
function damThep(i) {
  const s = chuI(i), R = FY[i.grade][0] / i.gM, sg = i.M * 1e6 / s.W, L = i.L * 1e3, l = L / 2, al = 1.54 * s.J / s.Iy * (l / i.h) ** 2, ps = 1.14 * (al <= 40 ? 2.25 + .07 * al : 3.6 + .04 * al - 3.5e-5 * al * al), f1 = ps * s.Iy / s.Ix * (i.h / l) ** 2 * 206e3 / R, fb = f1 > .85 ? min(1, .68 + .21 * f1) : f1; // một điểm giằng giữa nhịp, tải đều trên cánh nén
  const s1 = sg * s.hw / i.h, t1 = i.Q * 1e3 * i.b * i.tf * (i.h - i.tf) / 2 / (s.Ix * i.tw);
  return { 'σ, MPa': sg, 'τ, MPa': i.Q * 1e3 * s.S / (s.Ix * i.tw), 'σ tương đương, MPa': .87 * sqrt(s1 ** 2 + 3 * t1 ** 2), 'φb': fb, 'Hệ số ổn định tổng thể': sg / fb / R, 'Võng, mm': 5 / 384 * i.qn * L ** 4 / (206e3 * s.Ix) };
}
// φ của SP 16, Bảng Д.1 (×1000), nội suy tay; φe Bảng Д.3 quanh vùng tính
const PB = [[.4, .6, .8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3], [998, 986, 967, 948, 927, 905, 881, 855, 826, 794, 760, 722, 683, 643]], PC = [[.4, .6, .8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3], [992, 950, 929, 901, 878, 842, 811, 778, 744, 709, 672, 635, 598, 562]];
function cotThep(i) {
  const s = chuI(i), R = FY[i.grade][0] / i.gM, k = sqrt(R / 206e3), lx = i.mx * i.L * 1e3 / sqrt(s.Ix / s.A), ly = i.ly * 1e3 / sqrt(s.Iy / s.A), px = tra(lx * k, ...PB) / 1e3, py = tra(ly * k, ...PC) / 1e3, m = i.M * 1e6 * s.A / (i.N * 1e3 * s.W), c = 1 / (1 + (m <= 1 ? .7 : .65 + .05 * m) * m);
  return { 'λx': lx, 'λy': ly, 'σ bền, MPa': i.N * 1e3 / s.A + i.M * 1e6 / s.W, ...(lx * k <= 3 && { 'φx': px }), ...(ly * k <= 3 && { 'φy': py, 'Hệ số ngoài mặt phẳng': i.N * 1e3 / (c * py * s.A * R) }) }; // bảng tay chỉ gõ tới λ̄ = 3
}
function lienKet(i) {
  const [fs, ft] = { '8.8': [332, 451], '5.6': [210, 225], '10.9': [416, 561] }[i.cls], [A, An] = { 16: [201, 157], 20: [314, 245], 22: [380, 303], 24: [452, 353] }[i.d], n = i.nx * i.ny, y = Array.from({ length: i.ny }, (_, k) => k * i.sy), S2 = i.nx * sum(y, v => v * v), Nt = i.M * 1e3 * y[i.ny - 1] / S2 + i.N / n, Ns = i.Q / n, a = ft * An / 1e3, b = .9 * fs * A * i.ns / 1e3; // Rbs, Rbt theo cấp độ bền
  return { 'Kéo bu lông, kN': Nt, 'Cắt bu lông, kN': Ns, 'Hệ số kéo': Nt / a, 'Hệ số cắt': Ns / b, 'Kéo và cắt': hypot(Nt / a, Ns / b) };
}
/* ---------- Nhà khung sơ bộ: phần tử thanh phẳng 6 bậc tự do, chia nhỏ dầm tại 21 mặt cắt, lập ma trận độ cứng trực tiếp ----------
   Khác lõi: lõi giải theo góc xoay nút và chuyển vị tầng, tải nhịp đưa vào bằng mô men ngàm. Ở đây tải bản quy về lực nút bằng cách cắt dải mỏng. */
function giaiKhung(nut, thanh, goi, TH_) { // nut: [x, y]; thanh: [a, b, EI, EA]; goi: [nút, bậc]; TH_: các véc tơ tải
  const n = 3 * nut.length, K = Array.from({ length: n }, () => new Float64Array(n)), Ke = thanh.map(([a, b, EI, EA]) => {
    const dx = nut[b][0] - nut[a][0], dy = nut[b][1] - nut[a][1], l = Math.hypot(dx, dy), c = dx / l, s = dy / l, p = EA / l, q = 12 * EI / l ** 3, r = 6 * EI / l ** 2, t = 4 * EI / l;
    const k = [[p, 0, 0, -p, 0, 0], [0, q, r, 0, -q, r], [0, r, t, 0, -r, t / 2], [-p, 0, 0, p, 0, 0], [0, -q, -r, 0, q, -r], [0, r, t / 2, 0, -r, t]], T = [[c, s, 0, 0, 0, 0], [-s, c, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0], [0, 0, 0, c, s, 0], [0, 0, 0, -s, c, 0], [0, 0, 0, 0, 0, 1]], id = [3 * a, 3 * a + 1, 3 * a + 2, 3 * b, 3 * b + 1, 3 * b + 2];
    const kT = k.map(h => T[0].map((_, j) => h.reduce((z, v, m) => z + v * T[m][j], 0))); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) K[id[i]][id[j]] += T.reduce((z, h, m) => z + h[i] * kT[m][j], 0); return { kT, id };
  });
  for (const [a, k] of goi) K[3 * a + k][3 * a + k] += 1e14; const F = TH_.map(f => Float64Array.from(f));
  for (let k = 0; k < n; k++) { let hi = k; for (let j = n - 1; j > k; j--) if (K[k][j] || K[j][k]) { hi = j; break; } for (let r = k + 1; r <= hi; r++) { const q = K[r][k] / K[k][k]; if (!q) continue; for (let c = k; c <= hi; c++) K[r][c] -= q * K[k][c]; for (const f of F) f[r] -= q * f[k]; } }
  return F.map(f => { for (let r = n - 1; r >= 0; r--) { let z = f[r]; for (let c = r + 1; c < n; c++) if (K[r][c]) z -= K[r][c] * f[c]; f[r] = z / K[r][r]; } return { u: f, luc: Ke.map(({ kT, id }) => kT.map(h => h.reduce((z, v, m) => z + v * f[id[m]], 0))) }; });
}
// Dải tải của bản cạnh a × c truyền lên cạnh a tại toạ độ x: khoảng cách tới đường phân giác
const daiTai = (a, c) => x => Math.max(0, Math.min(x, a - x, c / 2));
function khungNha({ L, nx, cao, EIb, EIc, c, tai, gio }) { // tai: [{ g, gn, q }] theo sàn, mỗi phần là { w: hàm kN/m, P: lực giữa nhịp }
  const n = cao.length || 1, X = Array.from({ length: 21 }, (_, k) => c + (L - 2 * c) * k / 20), x = [0, ...X, L], nut = [], cot = [], goi = [], thanh = [], id = {}, y = k => cao.slice(0, k).reduce((a, b) => a + b, 0);
  const nn = (k, t) => id[k + '|' + t.toFixed(6)] ??= nut.push([t, y(k)]) - 1;
  if (cao.length) for (let j = 0; j <= nx; j++) { const a = nn(0, j * L); goi.push([a, 0], [a, 1], [a, 2]); }
  for (let k = 1; k <= n; k++) { for (let e = 0; e < nx; e++) for (let t = 0; t < x.length - 1; t++) thanh.push([nn(k, e * L + x[t]), nn(k, e * L + x[t + 1]), EIb, 1e4 * EIb]); if (cao.length) for (let j = 0; j <= nx; j++) { cot[(k - 1) * (nx + 1) + j] = thanh.length; thanh.push([nn(k - 1, j * L), nn(k, j * L), EIc[j], 1e5 * Math.max(EIc[j], EIb)]); } else for (let j = 0; j <= nx; j++) goi.push([nn(k, j * L), 1], [nn(k, j * L), 0]); }
  const F = [], dat = (f, k, e, t, P) => { let m = 0; while (m < x.length - 2 && t > x[m + 1]) m++; const h = x[m + 1] - x[m], r = (t - x[m]) / h; f[3 * nn(k, e * L + x[m]) + 1] -= P * (1 - r); f[3 * nn(k, e * L + x[m + 1]) + 1] -= P * r; };
  const rai = (f, k, e, d) => { const N = 2000; for (let m = 0; m < N; m++) { const t = (m + .5) * L / N; dat(f, k, e, t, d.w(t) * L / N); } if (d.P) dat(f, k, e, L / 2, d.P); }, moi = () => new Float64Array(3 * nut.length);
  const g = moi(), gt = moi(); for (let k = 1; k <= n; k++) for (let e = 0; e < nx; e++) { rai(g, k, e, tai(k).g); rai(gt, k, e, tai(k).gn); } F.push(g, gt);
  for (let k = 1; k <= n; k++) for (let e = 0; e < nx; e++) { const f = moi(); rai(f, k, e, tai(k).q); F.push(f); } if (gio) { const f = moi(); gio.forEach((H, k) => { f[3 * nn(k + 1, 0)] += H; }); F.push(f); }
  const R = giaiKhung(nut, thanh, goi, F), nQ = n * nx, W = gio ? R[2 + nQ] : null, M = (r, k, e, m) => -r.luc[(k - 1) * (nx * (x.length - 1) + (cao.length ? nx + 1 : 0)) + e * (x.length - 1) + m + 1][2], V = (r, k, e, m) => r.luc[(k - 1) * (nx * (x.length - 1) + (cao.length ? nx + 1 : 0)) + e * (x.length - 1) + m][1], h1 = (L - 2 * c) / 20, Vm = (r, k, e, cuoi) => cuoi ? V(r, k, e, 21) + (V(r, k, e, 20) - V(r, k, e, 21)) * c / (c + h1) : V(r, k, e, 0) + (V(r, k, e, 1) - V(r, k, e, 0)) * c / (c + h1); // nội suy lực cắt tại mép cột
  // tổ hợp TCVN 2737:2023, 6.4; hoạt tải 1,3; gió 2,1; tĩnh tải có lợi 0,9
  const bao = (lay, dau, k, e, m) => { const v = r => dau * lay(r, k, e, m), G = Math.max(v(R[0]), .9 * v(R[1])), Q = 1.3 * R.slice(2, 2 + nQ).reduce((a, r) => a + Math.max(0, v(r)), 0), w = W ? 2.1 * Math.abs(v(W)) : 0; return G + Math.max(Q, Q + .9 * w, .9 * Q + w); };
  let Mg = 0, Mh = 0, Q = 0; for (let k = 1; k <= n; k++) for (let e = 0; e < nx; e++) { Mg = Math.max(Mg, bao(M, -1, k, e, 0), bao(M, -1, k, e, 20)); for (let m = 5; m <= 15; m++) Mh = Math.max(Mh, bao(M, 1, k, e, m)); for (const g of [0, 1]) for (const d of [1, -1]) Q = Math.max(Q, bao(Vm, d, k, e, g)); }
  const cua = f => R.slice(2, 2 + nQ).filter((_, t) => f(Math.floor(t / nx) + t % nx)), tong = r => r.reduce((a, q) => a.map((v, t) => v + q[t]), Array(6).fill(0));
  return { Mg, Mh, Q, cot: (j, k) => { const t = r => r.luc[cot[(k - 1) * (nx + 1) + j]]; return { G: t(R[0]), Gt: t(R[1]), Q: tong(cua(() => true).map(t)), A: tong(cua(v => v % 2 === 0).map(t)), B: tong(cua(v => v % 2 === 1).map(t)), W: W ? t(W) : null }; }, dinh: W ? W.u[3 * nn(n, 0)] : 0 };
}
const tungTang = i => { const F = []; gio(i, F); return F; };
function nhaSoBo(i) { // tiết diện nhập tay; trả nội lực của khung giữa nhà và cột C1, C2
  const E = BT[i.conc][4] * 1e3, dp = i.dp === 'yes', C = dp ? i.L2 / 2 : i.L2, tt = 1.1 * 25 * i.hs / 1e3 + i.ngf * (i.gf + i.gv), tc = 25 * i.hs / 1e3 + i.gf + i.gv, mai = { H: .3, I3: .7, I2: 1.5, I1: 4 }[i.mai], EI = (b, h) => E * b * h ** 3 / 12e12, cao = [i.h1, ...Array(i.n - 1).fill(i.ht)], H = cao.reduce((a, b) => a + b, 0);
  const rieng = (b, h, k) => 25 * b * (h - i.hs) / 1e6 + (k < i.n ? i.tg * (i.ht - h / 1e3) : 0), dai = daiTai(i.L1, C), q = k => k < i.n ? i.p : mai;
  const t1 = (b, h) => k => ({ g: { w: x => 2 * dai(x) * tt + 1.1 * rieng(b, h, k) }, gn: { w: x => 2 * dai(x) * tc + rieng(b, h, k) }, q: { w: x => 2 * dai(x) * q(k) } });
  const gioT = (b, d) => i.zone === 'no' ? null : tungTang({ zone: i.zone, terr: i.terr, b, d, n: i.n, h1: i.h1, ht: i.ht, T1: .075 * H ** .75 }), Wx = gioT(i.ny * i.L2, i.nx * i.L1), Wy = gioT(i.nx * i.L1, i.ny * i.L2);
  const hang = (m, ax) => Array.from({ length: m + 1 }, (_, j) => { const [b, h] = j && j < m ? [i.cg1, i.cg2] : [i.cb1, i.cb2]; return ax ? EI(b, h) : EI(h, b); });
  const F1 = khungNha({ L: i.L1, nx: i.nx, cao, EIb: EI(i.b1, i.d1h), EIc: hang(i.nx, 0), c: Math.min(i.cg1, i.cb1) / 2e3, tai: t1(i.b1, i.d1h), gio: Wx && Wx.map(v => v / i.ny) });
  let R = k => ({ g: 0, gn: 0, q: 0 }); // phản lực dầm phụ lên dầm L2: dầm liên tục, phương trình ba mô men
  if (dp) { const f = (w, L) => { const N = 4000; let A = 0, xa = 0; for (let m = 0; m < N; m++) { const x = (m + .5) * L / N; A += w(x) * L / N; xa += w(x) * x * (L * L - x * x) / L * L / N; } return { A, ph: xa }; }, pl = w => { const { A, ph } = f(w, i.L1), m = i.nx - 1, a = Array.from({ length: m }, (_, r) => Array.from({ length: m }, (_, c) => r === c ? 4 * i.L1 : Math.abs(r - c) === 1 ? i.L1 : 0)), b = Array(m).fill(-2 * ph); for (let k = 0; k < m; k++) for (let r = k + 1; r < m; r++) { const z = a[r][k] / a[k][k]; for (let c = k; c < m; c++) a[r][c] -= z * a[k][c]; b[r] -= z * b[k]; } const M = Array(m + 2).fill(0); for (let r = m - 1; r >= 0; r--) M[r + 1] = (b[r] - a[r].reduce((z, v, c) => c > r ? z + v * M[c + 1] : z, 0)) / a[r][r]; return Math.max(...Array.from({ length: m }, (_, k) => A + (M[k] - 2 * M[k + 1] + M[k + 2]) / i.L1)); };
    R = k => { const t = t1(i.bp, i.hp)(k); return { g: pl(t.g.w), gn: pl(t.gn.w), q: pl(t.q.w) }; }; }
  const d2 = dp ? x => daiTai(C, i.L1)(x % C) : daiTai(i.L2, i.L1), mot = {}, t2 = k => mot[k] ??= (() => { const r = R(k), v = rieng(i.b2, i.d2h, k); return { g: { w: x => 2 * d2(x) * tt + 1.1 * v, P: r.g }, gn: { w: x => 2 * d2(x) * tc + v, P: r.gn }, q: { w: x => 2 * d2(x) * q(k), P: r.q } }; })();
  const F2 = khungNha({ L: i.L2, nx: i.ny, cao, EIb: EI(i.b2, i.d2h), EIc: hang(i.ny, 1), c: Math.min(i.cg2, i.cb2) / 2e3, tai: t2, gio: Wy && Wy.map(v => v / i.nx) });
  // cột C1 tầng 1: lực dọc lớn nhất của hai khung cộng lại, xét gió từng phương hai chiều
  let N = 0; for (let j = 1; j < i.nx; j++) for (let k = 1; k < i.ny; k++) { const a = F1.cot(j, 1), b = F2.cot(k, 1), G = a.G[0] + b.G[0] + 1.1 * 25 * i.cg1 * i.cg2 / 1e6 * H, Q = 1.3 * (a.Q[0] + b.Q[0]); N = Math.max(N, G + Q, ...[a, b].filter(c => c.W).flatMap(c => [G + Q + .9 * 2.1 * Math.abs(c.W[0]), G + .9 * Q + 2.1 * Math.abs(c.W[0])])); }
  let M = 0; for (let k = 1; k < i.ny; k++) for (const e of [2, 5]) { const b = F2.cot(k, 1), g = b.G[e], w = b.W ? 2.1 * b.W[e] : 0, Q = 1.3 * b.Q[e]; for (const s of [1, -1]) M = Math.max(M, Math.abs(g + Q), Math.abs(g + 1.3 * b.A[e]), Math.abs(g + 1.3 * b.B[e]), Math.abs(.9 * b.Gt[e] + s * w), Math.abs(g + Q + .9 * s * w), Math.abs(g + .9 * Q + s * w), Math.abs(g + s * w)); }
  return { 'Tĩnh tải sàn, kN/m²': tt, 'D1: M gối, kNm': F1.Mg, 'D1: M nhịp, kNm': F1.Mh, 'D1: Q, kN': F1.Q, 'D2: M gối, kNm': F2.Mg, 'D2: M nhịp, kNm': F2.Mh, 'D2: Q, kN': F2.Q, 'C1: N, kN': N, 'C1: M tầng 1, kNm': M, ...(Wx ? { 'Chuyển vị đỉnh theo L2, mm': F2.dinh * 1e3 } : {}) };
}
module.exports = { BT, TH, tra, At, xiR, dam, cot, vach, san, mong, coc, lunCoc, cocNgang, damLienTuc, neo, gio, dongDat, toHop, damThep, cotThep, lienKet, chuI, nhaSoBo, McrUon, MuNoiLucGioiHan, NuTho, thep, TAM, ung, FY };
