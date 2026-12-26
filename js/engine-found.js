/* Cọc chịu tải ngang (nền Winkler, K tăng theo độ sâu) và độ lún nhóm cọc theo khối quy ước. TCVN 10304 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else make(root.KC);
})(typeof self !== 'undefined' ? self : this, function (KC) {
  'use strict';
  const { Report, fmt: f, s_, CONC, STEEL, area, interp, kCorner, colSection, colRay, colBars } = KC, PI = Math.PI;
  const GRP = { n: [3, 4, 6, 9, 12, 16, 20], a: [3, 4, 5, 6], v: [[.649, .737, .813, .881], [.626, .713, .8, .858], [.585, .673, .751, .821], [.539, .628, .708, .781], [.504, .596, .678, .755], [.47, .566, .654, .736], [.446, .546, .64, .729]] };
  const grp = (n, a) => n < 3 || a >= 7 ? 1 : interp(n, GRP.n, GRP.v.map(r => interp(a, GRP.a, r)));

  // Dầm trên nền đàn hồi, ma trận dải 7 đường chéo. y (m), θ; H kN, M kNm. EI kNm²; ks(z): kN/m²
  function winkler({ L, EI, ks, H, M, fixed, np = 160 }) {
    const n = np + 1, h = L / np, N = 2 * n, K = Array.from({ length: N }, () => new Float64Array(8)), F = new Float64Array(N); // K[i][j-i], nửa trên
    const add = (a, b, v) => { if (b >= a) K[a][b - a] += v; }, k1 = EI / h ** 3, ke = [[12, 6 * h, -12, 6 * h], [6 * h, 4 * h * h, -6 * h, 2 * h * h], [-12, -6 * h, 12, -6 * h], [6 * h, 2 * h * h, -6 * h, 4 * h * h]];
    const g = [-0.7745966692, 0, 0.7745966692], w = [5 / 9, 8 / 9, 5 / 9];
    for (let e = 0; e < np; e++) {
      const m = ke.map(r => r.map(v => v * k1));
      for (let q = 0; q < 3; q++) { const t = (1 + g[q]) / 2, z = (e + t) * h, s = [1 - 3 * t * t + 2 * t ** 3, h * (t - 2 * t * t + t ** 3), 3 * t * t - 2 * t ** 3, h * (t ** 3 - t * t)], c = ks(z) * w[q] * h / 2; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) m[a][b] += c * s[a] * s[b]; }
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) add(2 * e + a, 2 * e + b, m[a][b]);
    }
    F[0] = H; if (fixed) K[1][0] += 1e12 * EI; else F[1] = -M; // M dương cùng chiều với H đặt cao hơn mặt đất: làm tăng chuyển vị
    for (let a = 0; a < N; a++) for (let q = 1; q < 4 && a + q < N; q++) { const r = K[a][q] / K[a][0]; if (!r) continue; for (let j = q; j < 4 && a + j < N; j++) K[a + q][j - q] -= r * K[a][j]; F[a + q] -= r * F[a]; }
    const x = new Float64Array(N); for (let a = N - 1; a >= 0; a--) { let s = F[a]; for (let j = 1; j < 4 && a + j < N; j++) s -= K[a][j] * x[a + j]; x[a] = s / K[a][0]; }
    // nội lực: cân bằng từ đỉnh xuống bằng lực đầu phần tử
    const out = []; for (let e = 0; e <= np; e++) {
      const k = Math.min(e, np - 1), d = [x[2 * k], x[2 * k + 1], x[2 * k + 2], x[2 * k + 3]], t = e === np ? 1 : 0;
      const dd = [(-6 + 12 * t) / h ** 2, (-4 + 6 * t) / h, (6 - 12 * t) / h ** 2, (-2 + 6 * t) / h], d3 = [12 / h ** 3, 6 / h ** 2, -12 / h ** 3, 6 / h ** 2]; out.push({ z: e * h, y: x[2 * e], th: x[2 * e + 1], M: EI * dd.reduce((s, v, j) => s + v * d[j], 0), Q: EI * d3.reduce((s, v, j) => s + v * d[j], 0) });
    }
    return out;
  }

  function lateral(i) {
    const R = new Report(), c = CONC[i.conc], st = STEEL[i.steel], d = i.D / 1000, ci = i.shape === 'ci', I = ci ? PI * d ** 4 / 64 : d ** 4 / 12, EI = i.kE * c.Eb * 1e3 * I, bp = d >= 0.8 ? d + 1 : 1.5 * d + 0.5, ag = grp(i.np, i.sa);
    let z = 0; const Ls = i.layers.map(l => { const a = z; z += l.t; return { ...l, a, b: z }; }), at = q => Ls.find(l => q < l.b) || Ls[Ls.length - 1];
    if (z < i.L) R.warn('Tổng chiều dày các lớp ngắn hơn cọc: lớp cuối được kéo dài.');
    const e0 = i.e0, ks = q => q <= e0 ? 0 : ag * at(q - e0).K * (q - e0) * bp, fixed = i.head === 'fix';
    const p = winkler({ L: e0 + i.L, EI, ks, H: i.H, M: i.M, fixed, np: Math.min(400, Math.max(160, Math.ceil((e0 + i.L) / 0.2))) });
    // hệ số biến dạng theo K trung bình trong vùng làm việc
    let K = Ls[0].K, ae = 0; for (let k = 0; k < 6; k++) { ae = (ag * K * bp / EI) ** 0.2; const dep = Math.min(i.L, 2 / ae); let s = 0, w = 0; for (let q = 0; q < 200; q++) { const zz = (q + .5) / 200 * dep, ww = zz * (1 - zz / dep); s += at(zz).K * ww; w += ww; } K = s / w; }
    const y0 = p[0].y * 1000, yg = p.reduce((m, q) => Math.abs(q.z - e0) < Math.abs(m.z - e0) ? q : m), mx = p.reduce((m, q) => Math.abs(q.M) > Math.abs(m.M) ? q : m), qx = Math.max(...p.map(q => Math.abs(q.Q)));
    R.h('Thông số cọc và nền', 'TCVN 10304, Phụ lục A').f(`<i>EI</i> = ${f(i.kE)}${s_('E', 'b')}<i>I</i> = ${f(EI, 0)} kNm²; bề rộng quy ước ${s_('b', 'p')} = ${d >= .8 ? '<i>d</i> + 1' : '1,5<i>d</i> + 0,5'} = ${f(bp)} m`)
      .f(`Hệ số nền ${s_('c', 'z')} = <i>K</i>·<i>z</i>${ag < 1 ? `, giảm do nhóm cọc ${f(ag, 3)} (${f(i.np)} cọc, bước ${f(i.sa)}<i>d</i>)` : ''}; <i>K</i> quy đổi trong vùng làm việc ${f(K, 0)} kN/m⁴`).f(`${s_('α', 'ε')} = (<i>K</i>${s_('b', 'p')}/<i>EI</i>)<sup>1/5</sup> = ${f(ae, 3)} 1/m; chiều dài quy đổi ${s_('α', 'ε')}<i>L</i> = ${f(ae * i.L)} ${ae * i.L > 2.5 ? '&gt; 2,5 (cọc mềm)' : '≤ 2,5 (cọc cứng)'}`)
      .h('Chuyển vị và nội lực', 'Dầm trên nền đàn hồi, phần tử hữu hạn').f(`Đầu cọc ${fixed ? 'ngàm trong đài, không xoay' : 'tự do xoay'}: <i>H</i> = ${f(i.H, 1)} kN${fixed ? '' : `, <i>M</i> = ${f(i.M, 1)} kNm`} → chuyển vị <b>${f(y0, 2)} mm</b>, góc xoay ${f(p[0].th * 1000, 2)}‰`)
      .f(`Mô men lớn nhất <b>${f(Math.abs(mx.M), 1)} kNm</b> tại ${f(mx.z)} m dưới đầu cọc${fixed ? ` (mô men ngàm vào đài ${f(Math.abs(p[0].M), 1)} kNm)` : ''}; lực cắt lớn nhất ${f(qx, 1)} kN`);
    R.check('Chuyển vị ngang đầu cọc', Math.abs(y0) / i.yu, `${f(Math.abs(y0), 2)} / ${f(i.yu)} mm`);
    // áp lực lên đất (A.8)
    const eta = 1 / (1 + 1.5 * i.rM), xi = i.inst === 'd' ? 0.6 : 0.3, zs = ae * i.L > 2.5 ? [0.85 / ae] : [i.L / 3, i.L];
    R.h('Áp lực lên đất ở mặt bên cọc', 'Phụ lục A, công thức (A.8)').f(`${s_('η', '2')} = ${f(eta, 3)} (tỉ lệ mô men thường xuyên ${f(i.rM)}); <i>ξ</i> = ${f(xi)}`);
    for (const q of zs) {
      const l = at(q - 1e-9), y = p.reduce((m, o) => Math.abs(o.z - e0 - q) < Math.abs(m.z - e0 - q) ? o : m).y, s = Math.abs(ag * l.K * q * y), sv = Ls.reduce((t, o) => t + o.g * Math.max(0, Math.min(q, o.b) - o.a), 0) + i.q0, ph = l.phi * PI / 180, lim = eta * 4 / Math.cos(ph) * (sv * Math.tan(ph) + xi * l.c);
      R.f(`<i>z</i> = ${f(q)} m: ${s_('σ', 'z')} = ${f(s, 1)} kPa ≤ ${s_('η', '1')}${s_('η', '2')}(4/cos<i>φ</i>)(<i>γz</i>tg<i>φ</i> + <i>ξc</i>) = ${f(lim, 1)} kPa`); R.check(`Áp lực đất tại z = ${f(q)} m`, s / Math.max(lim, 1e-6), `${f(s, 1)} / ${f(lim, 1)} kPa`);
    }
    // tiết diện cọc chịu N, M
    const a = i.c + i.dsw + i.db / 2, nb = Math.max(4, i.nb), bars = ci ? Array.from({ length: nb }, (_, k) => ({ x: (i.D / 2 - a) * Math.sin(2 * PI * k / nb), y: (i.D / 2 - a) * Math.cos(2 * PI * k / nb), A: area(i.db), d: i.db })) : colBars(i.D, i.D, a, Math.max(2, Math.round(nb / 4) + 1), Math.max(2, Math.round(nb / 4) + 1), i.db);
    const sec = colSection({ b: i.D, h: i.D, Rb: i.gcb * c.Rb, Rs: st.Rs, Rsc: st.Rsc, bars, circ: ci }), us = [i.Nmin, i.N].map(N => ({ N, r: colRay(sec, i.D, N * 1e3, Math.abs(mx.M) * 1e6, 0) })), w = us[0].r.util > us[1].r.util ? us[0] : us[1];
    R.h('Độ bền tiết diện cọc', 'TCVN 5574:2018, 8.1.2.7').f(`${bars.length}Ø${i.db}, <i>μ</i> = ${f(100 * bars.length * area(i.db) / (ci ? PI * i.D ** 2 / 4 : i.D ** 2))} %; ${us.map(q => `<i>N</i> = ${f(q.N, 0)} kN: ${s_('M', 'u')} (cùng độ lệch tâm) = ${f(q.r.M / 1e6, 1)} kNm, hệ số ${f(q.r.util, 3)}`).join('; ')}`);
    R.check('Nén uốn tiết diện cọc', w.r.util, `N = ${f(w.N, 0)} kN, M = ${f(Math.abs(mx.M), 1)} kNm`);
    R.warn('Hệ số K nên lấy từ thí nghiệm hoặc Bảng A.1 theo trạng thái đất; H và M là tải tính toán của một cọc.');
    Object.assign(R.out, { p, e0, Ls, ae, bars, mx }); R.sum = [`Chuyển vị ${f(Math.abs(y0), 1)} mm`, `Mmax = ${f(Math.abs(mx.M), 0)} kNm`, `K nhóm ${f(ag, 2)}`]; return R;
  }

  function settle(i) {
    const R = new Report(), d = i.D / 1000, sq = i.shape === 'sq', Ab = sq ? d * d : PI * d * d / 4, a = Math.sqrt((i.nx > 1 ? i.sx : i.sy) * (i.ny > 1 ? i.sy : i.sx)), n = i.nx * i.ny, out = Math.min(0.5 * a, 1.5 * d);
    const B = (i.nx - 1) * i.sx + d + 2 * (out - d / 2), W = (i.ny - 1) * i.sy + d + 2 * (out - d / 2), l = Math.max(B, W), b = Math.min(B, W), p = i.N / (B * W), zt = i.top + i.L;
    let z = 0; const Ls = i.layers.map(q => { const u = z; z += q.t; return { ...q, a: u, b: z }; }), at = q => Ls.find(o => q < o.b - 1e-9) || Ls[Ls.length - 1], sv = q => Ls.reduce((s, o) => s + o.g * Math.max(0, Math.min(q, o.b) - o.a), 0);
    if (z <= zt) { R.warn('Địa chất phải sâu hơn mũi cọc.'); R.check('Chiều sâu khảo sát', 9.99, `mũi cọc ${f(zt)} m / địa chất ${f(z)} m`); return R; }
    R.h('Khối móng quy ước', 'TCVN 10304, 7.4.2').f(`Đáy qua mũi cọc ở −${f(zt)} m; cạnh cách trục cọc biên min(<i>a</i>/2; 1,5<i>d</i>) = ${f(out, 3)} m → ${f(B)} × ${f(W)} m; <i>p</i> = <i>N</i>/<i>A</i> = ${f(i.N, 0)}/${f(B * W, 1)} = <b>${f(p, 1)} kPa</b>`);
    // cộng lớp
    const rows = []; let s = 0, q = 0, dh = Math.min(0.2 * b, 1), stop = null; const s0 = sv(zt), dig = Math.max(0, sv(i.top));
    while (zt + q < z - 1e-6 && rows.length < 400) {
      const y = at(zt + q), h = Math.min(dh, y.b - zt - q), zm = q + h / 2, al = 4 * kCorner(l / 2, b / 2, zm), sg = al * p, bt = s0 + (sv(zt + zm) - s0), lim = y.E < 5 ? 0.1 : 0.2;
      if (sg <= lim * bt) { stop = { z: q, sg, bt, lim }; break; } const ds = 0.8 * sg * h / (y.E * 1000); s += ds; rows.push({ z: zt + zm, q: zm, h, al, sg, bt, E: y.E, ds: ds * 100, name: y.name }); q += h;
    }
    R.h('Lún khối quy ước', 'Cộng lún từng lớp, TCVN 9362, Phụ lục C').f(`${s_('s', 'ef')} = 0,8Σ${s_('σ', 'gl')}<i>h</i>/<i>E</i> = <b>${f(s * 100, 2)} cm</b>, vùng nén ${f(q)} m dưới mũi cọc${stop ? ` (tới khi ${s_('σ', 'gl')} ≤ ${f(stop.lim)}${s_('σ', 'bt')})` : ''}`);
    if (!stop) R.warn('Chưa hết vùng nén lún trong phạm vi địa chất đã nhập: hãy bổ sung lớp đất.');
    // lún xuyên và nén đàn hồi thân cọc
    let E1 = 0; for (const o of Ls) E1 += o.E * Math.max(0, Math.min(zt, o.b) - Math.max(i.top, o.a)) / i.L; const E2 = at(zt).E, nu = i.nu, P = i.N / n, Ep = CONC[i.conc].Eb * 1e3;
    let sp = 0; if (n > 1) { const sp1 = Math.max(0, (1 - nu * nu) * p * (a - 1.5 * d) / (4 * E2 * 1e3)), sp0 = (1 - nu * nu) * (1 - d / a) * P / (d * E2 * 1e3); sp = sp1 ? sp1 / (sp1 / sp0 * (1 - E1 / E2) + E1 / E2) : 0; R.h('Lún xuyên của cọc trong khối', '7.4.4').f(`${s_('E', '1')} = ${f(E1, 1)}, ${s_('E', '2')} = ${f(E2, 1)} MPa; ${s_('s', 'p1')} = ${f(sp1 * 100, 3)}, ${s_('s', 'p0')} = ${f(sp0 * 100, 3)} cm → ${s_('s', 'p')} = <b>${f(sp * 100, 2)} cm</b>`); }
    const sc = P * Math.max(0, i.L - (n > 1 ? a : 0)) / (Ep * Ab), S = s + sp + sc; R.h('Nén đàn hồi thân cọc', '7.4.5').f(`${s_('s', 'c')} = <i>P</i>(<i>L</i> − <i>a</i>)/(<i>EA</i>) = <b>${f(sc * 100, 2)} cm</b>, <i>P</i> = ${f(P, 0)} kN`)
      .h('Tổng độ lún', '7.4.1').f(`<i>s</i> = ${s_('s', 'ef')} + ${s_('s', 'p')} + ${s_('s', 'c')} = <b>${f(S * 100, 2)} cm</b> ≤ ${f(i.Su)} cm`);
    R.check('Độ lún móng cọc', S * 100 / i.Su, `${f(S * 100, 2)} / ${f(i.Su)} cm`); if (dig > p) R.n('Áp lực đất đào bỏ ở đáy đài lớn hơn tải trên khối quy ước.');
    R.n('N là tải tiêu chuẩn tại đáy đài, gồm trọng lượng đài; không cộng trọng lượng khối đất giữa các cọc.');
    Object.assign(R.out, { rows, B, W, p, zt, S, Ls, zs: zt + q }); R.sum = [`Độ lún ${f(S * 100, 2)} cm`, `Khối quy ước ${f(B)} × ${f(W)} m`, `p = ${f(p, 0)} kPa`]; return R;
  }
  return Object.assign(KC, { grp, winkler, lateral, settle });
});
