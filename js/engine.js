/* Lõi tính toán kết cấu theo TCVN - không phụ thuộc giao diện.
   Đơn vị nội bộ: N, mm, MPa. Đầu vào: kN, kNm, mm, m như ghi ở từng hàm.
   Chạy được cả trong trình duyệt (window.KC) và Node (require). */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.KC = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ES = 200000, PI = Math.PI;

  /* ---------- Vật liệu: TCVN 5574:2018 ---------- */
  // Rb, Rbt: Bảng 7 | Rbn, Rbtn: Bảng 6 | Eb: Bảng 10 | phi: Bảng 11 [ẩm >75 %, 40-75 %, <40 %]
  const CONC = {
    B15: { Rb: 8.5, Rbt: 0.75, Rbn: 11, Rbtn: 1.1, Eb: 24000, phi: [2.4, 3.4, 4.8] },
    B20: { Rb: 11.5, Rbt: 0.9, Rbn: 15, Rbtn: 1.35, Eb: 27500, phi: [2.0, 2.8, 4.0] },
    B25: { Rb: 14.5, Rbt: 1.05, Rbn: 18.5, Rbtn: 1.55, Eb: 30000, phi: [1.8, 2.5, 3.6] },
    B30: { Rb: 17, Rbt: 1.15, Rbn: 22, Rbtn: 1.75, Eb: 32500, phi: [1.6, 2.3, 3.2] },
    B35: { Rb: 19.5, Rbt: 1.3, Rbn: 25.5, Rbtn: 1.95, Eb: 34500, phi: [1.5, 2.1, 3.0] },
    B40: { Rb: 22, Rbt: 1.4, Rbn: 29, Rbtn: 2.1, Eb: 36000, phi: [1.4, 1.9, 2.8] },
    B45: { Rb: 25, Rbt: 1.5, Rbn: 32, Rbtn: 2.25, Eb: 37000, phi: [1.3, 1.8, 2.6] },
    B50: { Rb: 27.5, Rbt: 1.6, Rbn: 36, Rbtn: 2.45, Eb: 38000, phi: [1.2, 1.6, 2.4] },
    B55: { Rb: 30, Rbt: 1.7, Rbn: 39.5, Rbtn: 2.6, Eb: 39000, phi: [1.1, 1.5, 2.2] },
    B60: { Rb: 33, Rbt: 1.8, Rbn: 43, Rbtn: 2.75, Eb: 39500, phi: [1.0, 1.4, 2.0] }
  };
  // Rsc của CB500-V lấy 400 (giá trị tải ngắn hạn) - thiên về an toàn
  const STEEL = {
    'CB240-T': { Rs: 210, Rsc: 210, Rsw: 170, Rsn: 240, plain: true },
    'CB300-T': { Rs: 260, Rsc: 260, Rsw: 210, Rsn: 300, plain: true },
    'CB300-V': { Rs: 260, Rsc: 260, Rsw: 210, Rsn: 300 },
    'CB400-V': { Rs: 350, Rsc: 350, Rsw: 280, Rsn: 400 },
    'CB500-V': { Rs: 435, Rsc: 400, Rsw: 300, Rsn: 500 }
  };
  const EB1RED_LONG = [0.0024, 0.0028, 0.0034]; // Bảng 9, theo độ ẩm

  /* ---------- Tiện ích ---------- */
  const area = d => PI * d * d / 4;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  // Dấu phẩy thập phân, khoảng trắng hẹp phân cách nghìn (tránh nhầm với dấu chấm thập phân)
  const f = (x, n = 2) => Number.isFinite(x)
    ? x.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: n }).replace(/\./g, '\u202f').replace(/^-0$/, '0') : '∞';
  const s_ = (a, b) => `<i>${a}</i><sub>${b}</sub>`;
  function interp(x, xs, ys) {
    if (x <= xs[0]) return ys[0];
    for (let i = 1; i < xs.length; i++)
      if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
    return ys[ys.length - 1];
  }
  function bisect(fn, a, b, n = 80) {
    let fa = fn(a);
    for (let i = 0; i < n; i++) {
      const m = (a + b) / 2, fm = fn(m);
      if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m;
    }
    return (a + b) / 2;
  }
  class Report {
    constructor() { this.steps = []; this.checks = []; this.warns = []; this.out = {}; }
    h(t, ref) { this.steps.push({ k: 'h', t, ref }); return this; }
    f(t) { this.steps.push({ k: 'f', t }); return this; }
    n(t) { this.steps.push({ k: 'n', t }); return this; }
    warn(t) { this.warns.push(t); return this; }
    // ratio = tác động / khả năng (≤ 1 là đạt)
    check(name, ratio, detail) {
      this.checks.push({ name, ratio, ok: ratio <= 1 + 1e-9, detail }); return this;
    }
    get ok() { return this.checks.every(c => c.ok); }
    get ratio() { return this.checks.reduce((m, c) => Math.max(m, c.ratio), 0); }
  }

  /* ---------- Uốn: TCVN 5574:2018, 8.1.2.2 - 8.1.2.3 ---------- */
  const xiR = Rs => 0.8 / (1 + Rs / ES / 0.0035);

  // Cốt thép yêu cầu. M: N.mm. Trả về mm2
  function flexDesign({ M, b, h0, a2, bf = b, hf = 0, Rb, Rs, Rsc }) {
    const xR = xiR(Rs), aR = xR * (1 - xR / 2);
    let bw = b, Mw = M, over = 0, web = false;
    const Mf = Rb * bf * hf * (h0 - hf / 2);
    if (bf > b && hf > 0) {
      if (M <= Mf) bw = bf;
      else { web = true; over = Rb * (bf - b) * hf; Mw = M - over * (h0 - hf / 2); }
    }
    const am = Mw / (Rb * bw * h0 * h0);
    let xi, As2 = 0, As;
    if (am <= aR) { xi = 1 - Math.sqrt(1 - 2 * am); As = (xi * Rb * bw * h0 + over) / Rs; }
    else {
      xi = xR;
      As2 = (Mw - aR * Rb * bw * h0 * h0) / (Rsc * (h0 - a2));
      As = (xR * Rb * bw * h0 + over + Rsc * As2) / Rs;
    }
    return { As, As2, am, aR, xi, xR, Mf, web, bw };
  }
  // Khả năng chịu uốn với thép đã chọn
  function flexCap({ As, As2 = 0, b, h0, a2, bf = b, hf = 0, Rb, Rs, Rsc }) {
    const xR = xiR(Rs);
    const solve = Ac => {
      let x = (Rs * As - Rsc * Ac) / (Rb * bf), over = 0, bw = bf;
      if (bf > b && hf > 0 && x > hf) {
        over = Rb * (bf - b) * hf; bw = b; x = (Rs * As - Rsc * Ac - over) / (Rb * b);
      }
      const lim = x > xR * h0; if (lim) x = xR * h0;
      const Mu = Rb * bw * x * (h0 - x / 2) + over * (h0 - hf / 2) + Rsc * Ac * (h0 - a2);
      return { x, Mu, lim };
    };
    const r = solve(As2);
    if (As2 > 0 && r.x < 2 * a2) { // cốt nén chưa đạt Rsc
      const r0 = solve(0), M2 = Rs * As * (h0 - a2);
      return r0.Mu >= M2 ? { ...r0, mode: 'single' } : { x: Math.max(r.x, 0), Mu: M2, lim: false, mode: '2a' };
    }
    return { ...r, mode: As2 > 0 ? 'double' : 'single' };
  }

  /* ---------- Cắt: 8.1.3.3 ---------- */
  // Q, q: N, N/mm. qsw: N/mm. Quét C nguy hiểm nhất.
  function shearCheck({ Q, q = 0, b, h0, Rbt, qsw }) {
    let worst = { ratio: -1 };
    for (let k = 100; k <= 300; k++) {
      const C = h0 * k / 100;
      const Qb = clamp(1.5 * Rbt * b * h0 * h0 / C, 0.5 * Rbt * b * h0, 2.5 * Rbt * b * h0);
      const Qs = 0.75 * qsw * Math.min(C, 2 * h0);
      const Qd = Math.max(Q - q * C, 0), r = Qd / (Qb + Qs);
      if (r > worst.ratio) worst = { ratio: r, C, Qb, Qs, Qd };
    }
    return worst;
  }

  /* ---------- Trạng thái giới hạn 2: 8.2 ---------- */
  // Tiết diện quy đổi chưa nứt (chữ T cánh nén hoặc chữ nhật)
  function uncracked({ b, h, bf = b, hf = 0, As, As2, a, a2 }, al) {
    const Af = (bf - b) * hf;
    const A = b * h + Af + al * (As + As2);
    const S = b * h * h / 2 + Af * (h - hf / 2) + al * (As * a + As2 * (h - a2)); // từ mép kéo
    const yt = S / A;
    const I = b * h ** 3 / 12 + b * h * (h / 2 - yt) ** 2 + Af * hf * hf / 12 + Af * (h - hf / 2 - yt) ** 2
      + al * (As * (yt - a) ** 2 + As2 * (h - a2 - yt) ** 2);
    return { A, yt, I, W: I / yt };
  }
  // Tiết diện đã nứt: chỉ bê tông vùng nén
  function cracked({ b, h, bf = b, hf = 0, As, As2, a, a2 }, al1, al2) {
    const h0 = h - a;
    const Sc = x => x <= hf ? bf * x * x / 2 : b * x * x / 2 + (bf - b) * hf * (x - hf / 2);
    const x = bisect(x => Sc(x) + al1 * As2 * (x - a2) - al2 * As * (h0 - x), 1e-3, h0);
    let I = al2 * As * (h0 - x) ** 2 + al1 * As2 * (x - a2) ** 2;
    I += x <= hf ? bf * x ** 3 / 3 : b * x ** 3 / 3 + (bf - b) * hf ** 3 / 12 + (bf - b) * hf * (x - hf / 2) ** 2;
    return { x, I };
  }
  // M, Ml: N.mm (tiêu chuẩn: toàn phần, dài hạn). rh: chỉ số độ ẩm 0..2
  function sls({ sec, conc, M, Ml, ds, plain, rh = 1 }) {
    const c = CONC[conc], h0 = sec.h - sec.a;
    const u = uncracked(sec, ES / c.Eb);
    const Mcr = 1.3 * u.W * c.Rbtn;
    const Ered = c.Rbn / 0.0015, al1 = ES / Ered, ck = cracked(sec, al1, al1);
    const isCr = M > Mcr;
    const xt = clamp(0.9 * u.yt, Math.min(2 * sec.a, 0.5 * sec.h), 0.5 * sec.h), Abt = sec.b * xt;
    const lsRaw = 0.5 * Abt / sec.As * ds;
    const ls = Math.min(Math.max(lsRaw, 10 * ds, 100), Math.min(40 * ds, 400));
    const psi = m => clamp(1 - 0.8 * Mcr / m, 0.2, 1);
    const sig = m => m * (h0 - ck.x) / ck.I * al1;
    const ac = (m, p1) => m > 0 ? p1 * (plain ? 0.8 : 0.5) * psi(m) * sig(m) / ES * ls : 0;
    const a1 = isCr ? ac(Ml, 1.4) : 0, a2 = isCr ? ac(M, 1) : 0, a3 = isCr ? ac(Ml, 1) : 0;
    // Độ cong
    const E1 = 0.85 * c.Eb, E2 = c.Eb / (1 + c.phi[rh]);
    const kU = (m, E) => m / (E * uncracked(sec, ES / E).I);
    const kC = (m, eps) => {
      if (m <= 0) return 0;
      const Eb = c.Rbn / eps, al = ES / Eb;
      return m / (Eb * cracked(sec, al, al / psi(m)).I);
    };
    let k1, k2, k3, kLong;
    if (isCr) {
      k1 = kC(M, 0.0015); k2 = kC(Ml, 0.0015); k3 = kC(Ml, EB1RED_LONG[rh]);
      kLong = k3; // đã nứt dưới tải toàn phần thì giữ độ cứng đã nứt
    } else { k1 = kU(M - Ml, E1); k2 = 0; k3 = kU(Ml, E2); kLong = k3; }
    return { u, Mcr, isCr, ck, al1, xt, Abt, ls, psi: psi(M), psiL: psi(Ml), sig: sig(M), sigL: sig(Ml),
      aLong: a1, aShort: a1 + a2 - a3, k1, k2, k3, kTotal: k1 - k2 + k3, kLong };
  }
  // Độ võng giới hạn theo thẩm mỹ - tâm lý, TCVN 5574:2018 Phụ lục M, Bảng M.1 (phòng cao ≤ 6 m)
  const deflLimit = l => l / interp(l / 1000, [1, 3, 6, 12, 24], [120, 150, 200, 250, 300]);
  const SCHEME = {
    ss: { s: 5 / 48, t: 'Hai đầu khớp', k: '5/48' },
    pf: { s: 128 / 9 / 185, t: 'Một đầu ngàm, một đầu khớp', k: '1/13' },
    ff: { s: 1 / 16, t: 'Hai đầu ngàm', k: '1/16' },
    ct: { s: 1 / 4, t: 'Công xôn', k: '1/4' }
  };

  /* ================= DẦM ================= */
  function beam(i) {
    const R = new Report(), c = CONC[i.conc], st = STEEL[i.steel], sw = STEEL[i.ssteel];
    const Rb = i.gb * c.Rb, Rbt = i.gb * c.Rbt, { b, h } = i;
    const T = i.sec === 'T', bf = T ? Math.max(i.bf, b) : b, hf = T ? i.hf : 0;
    const A1 = i.n1 * area(i.d1), A2 = i.n2 > 0 ? i.n2 * area(i.d2) : 0, As = A1 + A2;
    const As2 = i.n3 * area(i.d3);
    const y1 = i.c + i.dsw + i.d1 / 2, y2 = i.c + i.dsw + i.d1 + Math.max(25, i.d1, i.d2) + i.d2 / 2;
    const a = (A1 * y1 + A2 * y2) / As, a2 = i.c + i.dsw + i.d3 / 2, h0 = h - a;
    if (h0 <= a2 + 20 || h0 <= hf) { R.warn('Tiết diện quá thấp so với lớp bảo vệ, cánh và cốt thép đã nhập.'); R.check('Kích thước hình học', 9.99, 'không hợp lệ'); return R; }
    const M = i.M * 1e6, Q = i.Q * 1e3;
    R.h('Số liệu vật liệu', 'TCVN 5574:2018, Bảng 7, 10, 13')
      .f(`${i.conc}: ${s_('R', 'b')} = ${f(i.gb)} × ${f(c.Rb)} = ${f(Rb, 3)} MPa; ${s_('R', 'bt')} = ${f(i.gb)} × ${f(c.Rbt)} = ${f(Rbt, 3)} MPa; ${s_('E', 'b')} = ${f(c.Eb)} MPa`)
      .f(`${i.steel}: ${s_('R', 's')} = ${st.Rs} MPa, ${s_('R', 'sc')} = ${st.Rsc} MPa. Cốt đai ${i.ssteel}: ${s_('R', 'sw')} = ${sw.Rsw} MPa`)
      .f(`${s_('A', 's')} = ${f(As, 0)} mm², <i>a</i> = ${f(a, 1)} mm, ${s_('h', '0')} = ${f(h)} − ${f(a, 1)} = ${f(h0, 1)} mm; ${s_('A', "s'")} = ${f(As2, 0)} mm², <i>a'</i> = ${f(a2, 1)} mm`);
    // --- uốn
    const D = flexDesign({ M, b, h0, a2, bf, hf, Rb, Rs: st.Rs, Rsc: st.Rsc });
    const K = flexCap({ As, As2, b, h0, a2, bf, hf, Rb, Rs: st.Rs, Rsc: st.Rsc });
    R.h('Tính cốt thép dọc chịu uốn', '8.1.2.2.3, 8.1.2.3')
      .f(`${s_('ξ', 'R')} = 0,8 / (1 + ${s_('ε', 's,el')}/${s_('ε', 'b2')}) = 0,8 / (1 + ${f(st.Rs / ES, 5)}/0,0035) = ${f(D.xR, 3)}; ${s_('α', 'R')} = ${f(D.aR, 3)}`);
    if (T) R.f(`${s_('M', 'f')} = ${s_('R', 'b')}${s_('b', 'f')}${s_('h', 'f')}(${s_('h', '0')} − 0,5${s_('h', 'f')}) = ${f(D.Mf / 1e6)} kNm ${D.web ? '&lt;' : '≥'} <i>M</i> → trục trung hoà qua ${D.web ? 'sườn' : 'cánh'}`);
    R.f(`${s_('α', 'm')} = <i>M</i> / (${s_('R', 'b')}<i>b</i>${s_('h', '0')}²) = ${f(D.am, 3)} ${D.am <= D.aR ? '≤' : '&gt;'} ${s_('α', 'R')}${D.am <= D.aR ? ' → đặt cốt đơn' : ' → cần cốt thép chịu nén'}`);
    if (D.am <= D.aR) R.f(`<i>ξ</i> = 1 − √(1 − 2${s_('α', 'm')}) = ${f(D.xi, 3)}`);
    else R.f(`${s_('A', "s'")}<sub>,yc</sub> = ${f(D.As2, 0)} mm²`);
    const AsMin = 0.001 * b * h0, AsReq = Math.max(D.As, AsMin);
    R.f(`${s_('A', 's,yc')} = ${f(D.As, 0)} mm²; tối thiểu 0,1 % <i>b</i>${s_('h', '0')} = ${f(AsMin, 0)} mm² → cần <b>${f(AsReq, 0)} mm²</b>`)
      .f(`Đã chọn ${barText(i)} = ${f(As, 0)} mm², <i>μ</i> = ${f(100 * As / (b * h0))} %`)
      .f(`Chiều cao vùng nén <i>x</i> = ${f(K.x, 1)} mm${K.lim ? ` (lấy bằng ${s_('ξ', 'R')}${s_('h', '0')})` : ''}; ${s_('M', 'u')} = <b>${f(K.Mu / 1e6, 1)} kNm</b>`);
    if (K.mode === '2a') R.n("x < 2a': cốt thép nén chưa đạt Rsc, lấy mô men đối với trọng tâm cốt nén.");
    if (K.lim) R.warn('Thép kéo nhiều hơn mức cân bằng (x > ξR·h0): tăng tiết diện, tăng cấp bê tông hoặc thêm cốt thép chịu nén.');
    R.check('Uốn', M / K.Mu, `M = ${f(i.M, 1)} / Mu = ${f(K.Mu / 1e6, 1)} kNm`);
    R.check('Hàm lượng thép tối thiểu', AsMin / As, `μ = ${f(100 * As / (b * h0))} % ≥ 0,1 %`);
    // --- cắt
    const Asw = i.legs * area(i.dsw), qsw = sw.Rsw * Asw / i.s, qmin = 0.25 * Rbt * b;
    const useSw = qsw >= qmin, Qbt = 0.3 * Rb * b * h0, Qb0 = 0.5 * Rbt * b * h0;
    const S = shearCheck({ Q, q: i.q, b, h0, Rbt, qsw: useSw ? qsw : 0 });
    const needSw = Q > Qb0, sct = needSw ? Math.min(0.5 * h0, 300) : Math.min(0.75 * h0, 500);
    const smax = Q > 0 ? Rbt * b * h0 * h0 / Q : Infinity;
    R.h('Tính cốt đai chịu cắt', '8.1.3.2, 8.1.3.3, 10.3.4.3')
      .f(`Dải nén nghiêng: 0,3${s_('R', 'b')}<i>b</i>${s_('h', '0')} = ${f(Qbt / 1e3, 1)} kN`)
      .f(`${s_('q', 'sw')} = ${s_('R', 'sw')}${s_('A', 'sw')}/${s_('s', 'w')} = ${sw.Rsw} × ${f(Asw, 1)} / ${f(i.s)} = ${f(qsw, 1)} N/mm ${useSw ? '≥' : '&lt;'} 0,25${s_('R', 'bt')}<i>b</i> = ${f(qmin, 1)} N/mm`)
      .f(`Tiết diện nghiêng nguy hiểm nhất <i>C</i> = ${f(S.C, 0)} mm (quét từ ${s_('h', '0')} đến 3${s_('h', '0')})`)
      .f(`${s_('Q', 'b')} = 1,5${s_('R', 'bt')}<i>b</i>${s_('h', '0')}²/<i>C</i> = ${f(S.Qb / 1e3, 1)} kN; ${s_('Q', 'sw')} = 0,75${s_('q', 'sw')}<i>C</i> = ${f(S.Qs / 1e3, 1)} kN; <i>Q</i> tại tiết diện = ${f(S.Qd / 1e3, 1)} kN`)
      .f(`Bước đai lớn nhất: tính toán ${s_('R', 'bt')}<i>b</i>${s_('h', '0')}²/<i>Q</i> = ${f(smax, 0)} mm; cấu tạo ${f(sct, 0)} mm`);
    if (!useSw) R.warn('Cốt đai quá thưa (qsw < 0,25Rbt·b): không được kể vào khả năng chịu cắt.');
    R.check('Dải nén nghiêng', Q / Qbt, `Q = ${f(i.Q, 1)} / ${f(Qbt / 1e3, 1)} kN`);
    R.check('Tiết diện nghiêng', S.ratio, `Q = ${f(S.Qd / 1e3, 1)} / ${f((S.Qb + S.Qs) / 1e3, 1)} kN`);
    R.check('Bước cốt đai', i.s / Math.min(sct, needSw ? smax : Infinity), `s = ${f(i.s)} / ${f(Math.floor(Math.min(sct, needSw ? smax : Infinity)))} mm`);
    // --- cấu tạo khoảng hở
    const top = i.pos === 'top', gmin = Math.max(top ? 30 : 25, i.d1);
    if (i.n1 > 1) {
      const gap = (b - 2 * (i.c + i.dsw) - i.n1 * i.d1) / (i.n1 - 1);
      R.h('Khoảng hở cốt thép', '10.3.2').f(`(${f(b)} − 2×${f(i.c + i.dsw)} − ${i.n1}×${i.d1}) / ${i.n1 - 1} = ${f(gap, 1)} mm; yêu cầu ≥ ${f(gmin)} mm`);
      R.check('Khoảng hở thanh', gap > 0 ? gmin / gap : 9.99, `${f(gap, 0)} ≥ ${f(gmin)} mm`);
    }
    if (h > 700) R.warn('Dầm cao trên 700 mm: đặt thêm cốt giá ở mặt bên, cách nhau không quá 400 mm.');
    // --- TTGH2
    if (i.sls === 'yes') {
      const Mn = i.Mn * 1e6, Ml = Math.min(i.Ml, i.Mn) * 1e6;
      if (i.Ml > i.Mn) R.warn('Mô men dài hạn lớn hơn mô men toàn phần: đã lấy bằng mô men toàn phần.');
      const ds = (i.n1 * i.d1 ** 2 + i.n2 * i.d2 ** 2) / (i.n1 * i.d1 + i.n2 * i.d2);
      const Z = sls({ sec: { b, h, bf, hf, As, As2, a, a2 }, conc: i.conc, M: Mn, Ml, ds, plain: st.plain, rh: +i.rh });
      slsReport(R, Z, { L: i.L * 1000, sch: i.sch, ds, Mn, Ml, defl: i.defl });
    }
    Object.assign(R.out, { As, AsReq, As2Req: D.As2, Mu: K.Mu / 1e6, h0, a, a2, x: K.x, bf, hf, S, qsw });
    if (D.As2 > As2) R.warn(`Theo tính toán cần cốt thép chịu nén tối thiểu ${f(D.As2, 0)} mm².`);
    R.sum = [`As yêu cầu ${f(AsReq, 0)} mm²`, `Chọn ${barText(i)} (${f(As, 0)} mm²)`, `Đai ${i.legs} nhánh Ø${i.dsw}a${i.s}`];
    return R;
  }
  const barText = i => `${i.n1}Ø${i.d1}${i.n2 > 0 ? ` + ${i.n2}Ø${i.d2}` : ''}`;
  function slsReport(R, Z, { L, sch, ds, Mn, Ml, defl, corr = 1 }) {
    R.h('Bề rộng vết nứt', '8.2.2')
      .f(`${s_('M', 'crc')} = 1,3${s_('W', 'red')}${s_('R', 'bt,ser')} = ${f(Z.Mcr / 1e6, 2)} kNm ${Z.isCr ? '&lt;' : '≥'} <i>M</i> = ${f(Mn / 1e6, 2)} kNm → ${Z.isCr ? 'có hình thành vết nứt' : 'không nứt'}`);
    if (Z.isCr) R
      .f(`${s_('σ', 's')} = ${f(Z.sig, 1)} MPa (toàn phần), ${f(Z.sigL, 1)} MPa (dài hạn); ${s_('ψ', 's')} = ${f(Z.psi, 3)}; ${f(Z.psiL, 3)}`)
      .f(`${s_('l', 's')} = 0,5(${s_('A', 'bt')}/${s_('A', 's')})${s_('d', 's')} → ${f(Z.ls, 0)} mm (giới hạn 10${s_('d', 's')}…40${s_('d', 's')} và 100…400 mm)`)
      .f(`Dài hạn ${s_('a', 'crc,1')} = <b>${f(Z.aLong, 3)} mm</b>; ngắn hạn ${s_('a', 'crc,1')} + ${s_('a', 'crc,2')} − ${s_('a', 'crc,3')} = <b>${f(Z.aShort, 3)} mm</b>`);
    R.check('Nứt dài hạn', Z.aLong / 0.3, `${f(Z.aLong, 3)} / 0,3 mm`);
    R.check('Nứt ngắn hạn', Z.aShort / 0.4, `${f(Z.aShort, 3)} / 0,4 mm`);
    const Sc = SCHEME[sch], lim = deflLimit(sch === 'ct' ? 2 * L : L);
    const fT = corr * Sc.s * L * L * Z.kTotal, fL = corr * Sc.s * L * L * Z.kLong, use = defl === 'long' ? fL : fT;
    R.h('Độ võng', '8.2.3; Phụ lục M, Bảng M.1')
      .f(`Độ cong: (1/<i>r</i>)<sub>1</sub> = ${f(Z.k1 * 1e6, 3)}; (1/<i>r</i>)<sub>2</sub> = ${f(Z.k2 * 1e6, 3)}; (1/<i>r</i>)<sub>3</sub> = ${f(Z.k3 * 1e6, 3)} (×10⁻⁶ 1/mm)`)
      .f(`<i>f</i> = ${corr !== 1 ? f(corr) + ' × ' : ''}<i>s</i><i>L</i>²(1/<i>r</i>), <i>s</i> = ${Sc.k}: do tải toàn phần ${f(fT, 1)} mm; do tải dài hạn ${f(fL, 1)} mm`)
      .f(`Giới hạn ${s_('f', 'u')} = ${f(lim, 1)} mm (≈ <i>L</i>/${f(L / lim, 0)})`);
    R.check('Độ võng', use / lim, `f = ${f(use, 1)} / ${f(lim, 1)} mm`);
    Object.assign(R.out, { sls: Z, fT, fL, fu: lim });
  }

  /* ================= CỘT ================= */
  // Mô hình biến dạng phi tuyến, biểu đồ bê tông hai đoạn thẳng: 8.1.2.7, 6.1.4
  function colSection({ b, h, Rb, Rs, Rsc, bars, circ }) {
    const NS = 120;
    // th: góc pháp tuyến trục trung hoà so với trục y; cn: chiều cao vùng nén (mm)
    return function (th, cn) {
      const sx = Math.sin(th), cy = Math.cos(th);
      const vmax = b / 2 * sx + h / 2 * cy, H = 2 * vmax;
      let vb = Infinity; for (const p of bars) vb = Math.min(vb, p.x * sx + p.y * cy);
      let eTop, k; // biến dạng tại thớ nén và độ cong
      if (cn <= H) {
        eTop = 0.0035; k = eTop / cn;
        const es = k * (vmax - vb) - eTop;          // biến dạng kéo thanh xa nhất
        if (es > 0.025) { k = 0.025 / (vmax - vb - cn); eTop = k * cn; }
      } else { const r = (cn - H) / cn; eTop = 0.0035 - 0.0015 * r; k = eTop / cn; }
      let N = 0, Mx = 0, My = 0;
      const lim = Math.min(H, cn), dv = lim / NS;
      for (let j = 0; j < NS; j++) {
        const d = (j + 0.5) * dv, v = vmax - d, e = eTop - k * d, sg = Rb * Math.min(1, e / 0.0015);
        let len, xm, ym;
        if (sx < 1e-9) { len = circ ? 2 * Math.sqrt(Math.max(0, h * h / 4 - v * v)) : b; xm = 0; ym = v; }
        else if (cy < 1e-9) { len = h; ym = 0; xm = v; }
        else { // dây cung x*sx + y*cy = v cắt chữ nhật
          const xa = Math.max(-b / 2, (v - h / 2 * cy) / sx), xb = Math.min(b / 2, (v + h / 2 * cy) / sx);
          len = Math.max(0, xb - xa) / cy; xm = (xa + xb) / 2; ym = (v - xm * sx) / cy;
        }
        const F = sg * len * dv; N += F; Mx += F * ym; My += F * xm;
      }
      for (const p of bars) {
        const e = eTop - k * (vmax - p.x * sx - p.y * cy);
        const F = clamp(ES * e, -Rs, Rsc) * p.A; N += F; Mx += F * p.y; My += F * p.x;
      }
      return { N, Mx, My, M: Math.hypot(Mx, My) };
    };
  }
  // Tìm điểm trên mặt tương tác cùng hướng với (N, Mx, My)
  function colRay(sec, H, N, Mx, My, fast) { // fast: dò thô hơn, sai số dưới 0,1 %
    Mx = Math.abs(Mx); My = Math.abs(My);
    const Md = Math.hypot(Mx, My), tgt = Math.atan2(N, Md), beta = Math.atan2(My, Mx);
    const atTheta = th => {
      const g = lc => { const r = sec(th, Math.exp(lc)); return Math.atan2(r.N, r.M) - tgt; };
      const lo = Math.log(H * 1e-4), hi = Math.log(H * 1e4);
      if (g(lo) >= -1e-9) return sec(th, H * 1e-4); // kéo đúng tâm
      return sec(th, Math.exp(bisect(g, lo, hi, fast ? 24 : 46)));
    };
    let r;
    if (beta < 1e-6) r = atTheta(0);
    else if (beta > PI / 2 - 1e-6) r = atTheta(PI / 2);
    else r = atTheta(bisect(th => { const q = atTheta(th); return Math.atan2(q.My, q.Mx) - beta; }, 1e-6, PI / 2 - 1e-6, fast ? 13 : 30));
    const cap = Math.hypot(r.N, r.M), dem = Math.hypot(N, Md);
    return { ...r, util: dem / cap };
  }
  function colBars(b, h, a, nx, ny, d) {
    const A = area(d), P = [], X = b / 2 - a, Y = h / 2 - a;
    for (let k = 0; k < nx; k++) { const x = -X + 2 * X * k / (nx - 1); P.push({ x, y: Y, A, d }, { x, y: -Y, A, d }); }
    for (let k = 1; k < ny - 1; k++) { const y = -Y + 2 * Y * k / (ny - 1); P.push({ x: X, y, A, d }, { x: -X, y, A, d }); }
    return P;
  }
  // i.sec 'C': cột tròn đường kính b, nb thanh rải đều; mô men hai phương được tổng hợp
  function column(i) {
    const R = new Report(), c = CONC[i.conc], st = STEEL[i.steel], circ = i.sec === 'C', b = i.b, h = circ ? i.b : i.h, Ac = circ ? PI * b * b / 4 : b * h;
    const Rb = i.gb * c.Rb, a = i.c + i.dsw + i.d / 2;
    if (b / 2 <= a || h / 2 <= a) { R.warn('Lớp bảo vệ quá lớn so với tiết diện.'); R.check('Kích thước hình học', 9.99, 'không hợp lệ'); return R; }
    const bars = circ ? Array.from({ length: i.nb }, (_, k) => ({ x: (b / 2 - a) * Math.sin(2 * PI * k / i.nb), y: (b / 2 - a) * Math.cos(2 * PI * k / i.nb), A: area(i.d), d: i.d })) : colBars(b, h, a, i.nx, i.ny, i.d), As = bars.reduce((s, p) => s + p.A, 0);
    const sec = colSection({ b, h, Rb, Rs: st.Rs, Rsc: st.Rsc, bars, circ });
    const H = circ ? b : Math.hypot(b, h), combos = circ ? i.combos.map(q => ({ ...q, Mx: Math.hypot(q.Mx, q.My), My: 0 })) : i.combos;
    const L = i.L * 1000;
    // phương y: uốn theo cạnh h do Mx; phương x: uốn theo cạnh b do My
    const dir = [
      { k: 'x', hh: h, l0: i.psx * L, I: circ ? PI * b ** 4 / 64 : b * h ** 3 / 12, Is: bars.reduce((s, p) => s + p.A * p.y * p.y, 0) },
      circ ? null : { k: 'y', hh: b, l0: i.psy * L, I: h * b ** 3 / 12, Is: bars.reduce((s, p) => s + p.A * p.x * p.x, 0) }
    ].filter(Boolean).map(o => ({ ...o, lam: o.l0 / (circ ? b / 4 : o.hh / Math.sqrt(12)), ea: Math.max(L / 600, o.hh / 30, 10) }));
    const phiL = clamp(1 + i.kl, 1, 2);
    const one = (cb, idx) => {
      const N = cb.N * 1e3, o = { ...cb, idx, d: [] };
      const Md = dir.map((q, j) => {
        const M = Math.abs(j ? cb.My : cb.Mx) * 1e6;
        if (N <= 0) { o.d.push({ e0: 0, eta: 1 }); return M; }
        const e0 = Math.max(M / N, q.ea), de = clamp(e0 / q.hh, 0.15, 1.5);
        const kb = 0.15 / (phiL * (0.3 + de)), D = kb * c.Eb * q.I + 0.7 * ES * q.Is, Ncr = PI * PI * D / q.l0 ** 2;
        const eta = q.lam <= 14 ? 1 : N >= Ncr ? Infinity : 1 / (1 - N / Ncr);
        o.d.push({ e0, de, kb, D, Ncr, eta }); return N * e0 * eta;
      });
      if (Md.some(m => !Number.isFinite(m))) return { ...o, Md, util: 9.99, buckle: true };
      const r = colRay(sec, H, N, Md[0], Md[1] || 0, i.fast);
      return { ...o, Md, util: r.util, cap: r };
    };
    const res = combos.map(one);
    let g = res[0]; for (const r of res) if (r.util > g.util) g = r;
    const v = i.sel != null && res[i.sel] ? res[i.sel] : g;
    const mu = As / Ac;
    R.h('Số liệu tiết diện', 'TCVN 5574:2018, Bảng 7, 13')
      .f(`${s_('R', 'b')} = ${f(i.gb)} × ${f(c.Rb)} = ${f(Rb, 3)} MPa; ${s_('R', 's')} = ${st.Rs}, ${s_('R', 'sc')} = ${st.Rsc} MPa`)
      .f(`${bars.length}Ø${i.d}: ${s_('A', 's,tot')} = ${f(As, 0)} mm², <i>μ</i> = ${f(mu * 100)} %; <i>a</i> = ${f(a, 1)} mm`)
      .h('Độ mảnh và uốn dọc', '8.1.2.4.2');
    dir.forEach((q, j) => R.f(`${circ ? 'Cột tròn' : `Phương ${j ? 'x (cạnh b)' : 'y (cạnh h)'}`}: ${s_('l', '0')} = ${f(q.l0, 0)} mm, <i>λ</i> = ${f(q.lam, 1)}${q.lam <= 14 ? ' ≤ 14, bỏ qua uốn dọc' : ''}; ${s_('e', 'a')} = max(<i>L</i>/600; <i>h</i>/30; 10) = ${f(q.ea, 1)} mm`));
    R.h(`Tổ hợp ${v.idx + 1}${v === g ? ' (nguy hiểm nhất)' : ''}: N = ${f(v.N, 1)} kN, Mx = ${f(v.Mx, 1)}, My = ${f(v.My, 1)} kNm`, '8.1.2.4');
    v.d.forEach((q, j) => {
      if (v.N <= 0) return;
      const t = j ? 'y' : 'x';
      if (dir[j].lam > 14) R.f(`M${t}: ${s_('φ', 'L')} = ${f(phiL)}, ${s_('δ', 'e')} = ${f(q.de, 3)}, ${s_('k', 'b')} = ${f(q.kb, 3)}, <i>D</i> = ${f(q.D / 1e12, 2)}×10¹² N·mm², ${s_('N', 'cr')} = π²<i>D</i>/${s_('l', '0')}² = ${f(q.Ncr / 1e3, 0)} kN`);
      R.f(`M${t}: ${s_('e', '0')} = ${f(q.e0, 1)} mm, <i>η</i> = ${f(q.eta, 3)} → <i>M</i> = <i>N</i><i>η</i>${s_('e', '0')} = <b>${f(v.Md[j] / 1e6, 1)} kNm</b>`);
    });
    if (v.buckle) R.warn('Lực dọc vượt lực tới hạn Ncr: cột mất ổn định, cần tăng tiết diện.');
    else R.h('Kiểm tra trên mặt tương tác N–Mx–My', '8.1.2.7 (mô hình biến dạng phi tuyến)')
      .n('Tiết diện phẳng; bê tông: biểu đồ hai đoạn thẳng, εb1,red = 0,0015, εb2 = 0,0035 (giảm dần tới 0,002 khi toàn tiết diện chịu nén); thép đàn dẻo, εs2 = 0,025.')
      .f(`Điểm giới hạn cùng độ lệch tâm: ${s_('N', 'u')} = ${f(v.cap.N / 1e3, 0)} kN, ${s_('M', 'ux')} = ${f(v.cap.Mx / 1e6, 1)} kNm, ${s_('M', 'uy')} = ${f(v.cap.My / 1e6, 1)} kNm`)
      .f(`Hệ số sử dụng = <b>${f(v.util, 3)}</b>`);
    R.check('Nén lệch tâm xiên', g.util, `tổ hợp ${g.idx + 1} trong ${res.length}`);
    const lamMax = Math.max(...dir.map(q => q.lam));
    R.check('Độ mảnh', lamMax / 120, `λ = ${f(lamMax, 1)} ≤ 120`);
    // Hàm lượng tối thiểu mỗi phía: 0,1 % (λ ≤ 17) đến 0,25 % (λ ≥ 87), 10.3.3.1
    const m0 = interp(lamMax, [17, 87], [0.001, 0.0025]);
    const sideMin = circ ? mu / 2 : Math.min(i.nx * area(i.d) / (b * (h - a)), i.ny * area(i.d) / (h * (b - a)));
    R.h('Cấu tạo', '10.3.3, 10.3.4').f(`Hàm lượng mỗi phía nhỏ nhất ${f(sideMin * 100, 3)} % ≥ ${f(m0 * 100, 3)} %`);
    R.check('Hàm lượng tối thiểu', m0 / sideMin, `${f(sideMin * 100)} % ≥ ${f(m0 * 100)} % mỗi phía`);
    const smax = Math.min(15 * i.d, 500), gapX = circ ? PI * (b - 2 * a) / i.nb : (b - 2 * a) / (i.nx - 1), gapY = circ ? gapX : (h - 2 * a) / (i.ny - 1);
    R.f(`Bước đai ≤ min(15<i>d</i>; 500) = ${f(smax)} mm; khoảng cách trục thanh ${f(gapX, 0)} và ${f(gapY, 0)} mm ≤ 400 mm; hở ≥ max(50; <i>d</i>)`);
    R.check('Bước cốt đai', i.s / smax, `s = ${f(i.s)} / ${f(smax)} mm`);
    R.check('Khoảng cách thanh lớn nhất', Math.max(gapX, gapY) / 400, `${f(Math.max(gapX, gapY), 0)} / 400 mm`);
    R.check('Khoảng hở thanh', Math.max(50, i.d) / Math.max(1, Math.min(gapX, gapY) - i.d), `${f(Math.min(gapX, gapY) - i.d, 0)} ≥ ${f(Math.max(50, i.d))} mm`);
    if (i.dsw < Math.max(6, 0.25 * i.d)) R.warn('Đường kính đai nhỏ hơn max(6 mm; 0,25d).');
    if (mu > 0.03) R.warn('Hàm lượng thép trên 3 %: bước đai phải ≤ 10d và ≤ 300 mm, khó thi công chỗ nối.');
    // đường cong N-M theo hướng của tổ hợp đang xem
    if (!v.buckle && !i.fast) {
      const My = v.Md[1] || 0, Mt = Math.hypot(v.Md[0], My) || 1, ux = v.Md[0] / Mt, uy = My / Mt;
      const N0 = Rb * Ac / 2, M0 = N0 * (ux * h + uy * b) / 4;
      R.out.curve = []; for (let t = -88; t <= 89.9; t += 3.5) {
        const T = Math.tan(t * PI / 180), q = colRay(sec, H, T * N0, ux * M0, uy * M0);
        R.out.curve.push([q.M / 1e6, q.N / 1e3]);
      }
      const p0 = colRay(sec, H, 1e6, 0, 0); R.out.curve.push([0, p0.N / 1e3]); R.out.curve.unshift([0, -st.Rs * As / 1e3]);
      R.out.pt = [Mt / 1e6, v.N];
    }
    Object.assign(R.out, { bars, As, mu, a, res, gov: g.idx, view: v.idx });
    R.sum = [`${bars.length}Ø${i.d}, μ = ${f(mu * 100)} %`, `Tổ hợp ${g.idx + 1} nguy hiểm nhất`, `Đai Ø${i.dsw}a${i.s}`];
    return R;
  }

  /* ================= SÀN ================= */
  // Hệ số mô men bản kê 4 cạnh theo phương pháp Marcus (trùng các bảng tra 9 sơ đồ thông dụng)
  // fx, fy: số cạnh ngàm (0..2) ở hai đầu theo phương cạnh ngắn l1 và cạnh dài l2
  function marcus(l1, l2, fx, fy) {
    const def = [5, 2, 1], sp = [1 / 8, 9 / 128, 1 / 24], su = [0, 1 / 8, 1 / 12];
    const a = def[fx] * l1 ** 4, b = def[fy] * l2 ** 4, k1 = b / (a + b), k2 = 1 - k1, P = l1 * l2;
    const s1 = k1 * sp[fx], s2 = k2 * sp[fy];
    const v1 = 1 - 5 / 6 * (l1 / l2) ** 2 * (s1 * 8), v2 = 1 - 5 / 6 * (l2 / l1) ** 2 * (s2 * 8);
    return { k1, k2, m1: s1 * v1 * l1 * l1 / P, m2: s2 * v2 * l2 * l2 / P, kI: k1 * su[fx] * l1 * l1 / P, kII: k2 * su[fy] * l2 * l2 / P };
  }
  function slab(i) {
    const R = new Report(), c = CONC[i.conc], st = STEEL[i.steel], Rb = i.gb * c.Rb;
    let { l1, l2 } = i, fx = +i.fx, fy = +i.fy;
    if (l1 > l2) { [l1, l2] = [l2, l1]; [fx, fy] = [fy, fx]; R.warn('l1 > l2: đã tự đổi để l1 là cạnh ngắn (kèm điều kiện liên kết).'); }
    const h = i.h, gk = 25 * h / 1000, gn = gk + i.gf, g = 1.1 * gk + i.ngf * i.gf, p = i.gp * i.p, q = g + p, qn = gn + i.p;
    const two = l2 / l1 <= 2;
    const mom = (g, p) => {
      const q = g + p;
      if (two) {
        const e = marcus(l1, l2, fx, fy), s = marcus(l1, l2, 0, 0), P = l1 * l2, pat = i.pat === 'yes' && (fx || fy);
        const Pa = (pat ? g + p / 2 : q) * P, Pb = (pat ? p / 2 : 0) * P;
        return { M1: e.m1 * Pa + s.m1 * Pb, M2: e.m2 * Pa + s.m2 * Pb, MI: e.kI * q * P, MII: e.kII * q * P, e, s, Pa, Pb };
      }
      const sp = [1 / 8, 9 / 128, 1 / 24], su = [0, 1 / 8, 1 / 12], pat = i.pat === 'yes' && fx;
      return { M1: ((pat ? g + p / 2 : q) * sp[fx] + (pat ? p / 2 : 0) / 8) * l1 * l1, M2: 0, MI: q * su[fx] * l1 * l1, MII: 0 };
    };
    const m = mom(g, p);
    R.h('Tải trọng', 'TCVN 2737:2023')
      .f(`Tĩnh tải tính toán <i>g</i> = 1,1 × 25 × ${f(h / 1000, 3)} + ${f(i.ngf)} × ${f(i.gf)} = ${f(g)} kN/m²; hoạt tải <i>p</i> = ${f(i.gp)} × ${f(i.p)} = ${f(p)} kN/m²; <i>q</i> = <b>${f(q)} kN/m²</b>`)
      .f(`Tải tiêu chuẩn ${s_('q', 'n')} = ${f(qn)} kN/m²`)
      .h('Nội lực trên dải 1 m', two ? 'Sơ đồ đàn hồi, bản kê 4 cạnh' : 'Bản loại dầm');
    R.f(`${s_('l', '2')}/${s_('l', '1')} = ${f(l2 / l1)} ${two ? '≤ 2 → bản làm việc hai phương' : '&gt; 2 → bản làm việc một phương (cạnh ngắn)'}`);
    if (two) R.f(`Hệ số: ${s_('m', '1')} = ${f(m.e.m1, 4)}; ${s_('m', '2')} = ${f(m.e.m2, 4)}; ${s_('k', '1')} = ${f(m.e.kI, 4)}; ${s_('k', '2')} = ${f(m.e.kII, 4)}${m.Pb ? `; sơ đồ kê tự do: ${f(m.s.m1, 4)} và ${f(m.s.m2, 4)}` : ''}`);
    if (m.Pb) R.n('Có xét hoạt tải cách ô: nhịp dùng g + p/2 với sơ đồ liên tục và p/2 với sơ đồ kê tự do.');
    R.f(`${s_('M', '1')} = ${f(m.M1)}; ${s_('M', '2')} = ${f(m.M2)}; ${s_('M', 'I')} = ${f(m.MI)}; ${s_('M', 'II')} = ${f(m.MII)} kNm/m`);
    const a1 = i.c + i.d1 / 2, aII = i.c + i.d1 + i.d2 / 2, smaxC = h <= 150 ? 200 : Math.min(1.5 * h, 400);
    const rows = [['M1', 'Nhịp, cạnh ngắn', m.M1, i.d1, i.s1, a1], ['M2', 'Nhịp, cạnh dài', m.M2, i.d2, i.s2, aII],
      ['MI', 'Gối, cạnh ngắn', m.MI, i.d3, i.s3, i.c + i.d3 / 2], ['MII', 'Gối, cạnh dài', m.MII, i.d4, i.s4, i.c + i.d4 / 2]];
    R.h('Cốt thép', 'TCVN 5574:2018, 8.1.2.3; 10.3.3').out.rows = [];
    for (const [k, t, M, d, s, a] of rows) {
      const h0 = h - a, D = flexDesign({ M: M * 1e6, b: 1000, h0, a2: a, Rb, Rs: st.Rs, Rsc: st.Rsc });
      const As = 1000 / s * area(d), mn = 0.001 * 1000 * h0;
      const sec = k === 'M2' && !two; // thép phân bố
      const req = Math.max(D.As, mn, sec ? 0.2 * R.out.rows[0].As : 0);
      if (M <= 0 && (k === 'MI' || k === 'MII')) continue;
      R.f(`${t}: ${s_('h', '0')} = ${f(h0, 1)} mm, ${s_('α', 'm')} = ${f(D.am, 4)} → ${s_('A', 's')} = ${f(D.As, 0)} mm²/m${req > D.As ? ` (lấy theo cấu tạo ${f(req, 0)})` : ''}; chọn Ø${d}a${s} = <b>${f(As, 0)} mm²/m</b>`);
      R.out.rows.push({ k, t, M, As, req, d, s, h0 });
      R.check(t, req / As, `Ø${d}a${s}: ${f(As, 0)} ≥ ${f(req, 0)} mm²/m`);
      if (D.am > D.aR) { R.warn(`${t}: αm > αR, phải tăng chiều dày bản.`); R.check(`${t}: vùng nén`, D.am / D.aR, 'αm / αR'); }
    }
    const sm = Math.max(i.s1, two ? i.s2 : 0, m.MI > 0 ? i.s3 : 0, m.MII > 0 ? i.s4 : 0);
    R.check('Khoảng cách thanh', sm / smaxC, `${f(sm)} / ${f(smaxC)} mm`);
    // TTGH2 cho dải giữa nhịp cạnh ngắn
    const mn = mom(gn, i.p), ml = mom(gn + i.pl * i.p, 0), As = 1000 / i.s1 * area(i.d1);
    const Z = sls({ sec: { b: 1000, h, As, As2: 0, a: a1, a2: a1 }, conc: i.conc, M: mn.M1 * 1e6, Ml: Math.min(ml.M1, mn.M1) * 1e6, ds: i.d1, plain: st.plain, rh: +i.rh });
    slsReport(R, Z, { L: l1 * 1000, sch: ['ss', 'pf', 'ff'][fx], ds: i.d1, Mn: mn.M1 * 1e6, Ml: ml.M1 * 1e6, defl: 'total', corr: two ? 1.12 : 1 });
    if (two) R.n('Độ võng bản hai phương tính gần đúng theo dải giữa cạnh ngắn, nhân 1,12 để bao lời giải tấm đàn hồi.');
    Object.assign(R.out, { m, two, l1, l2, fx, fy, q });
    R.sum = R.out.rows.map(r => `${r.k}: Ø${r.d}a${r.s}`);
    return R;
  }

  /* ================= MÓNG ĐƠN ================= */
  // Hệ số ứng suất dưới góc hình chữ nhật l x b (Boussinesq)
  function kCorner(l, b, z) {
    if (z <= 1e-9) return 0.25;
    const D = Math.sqrt(l * l + b * b + z * z);
    return (Math.atan(l * b / (z * D)) + l * b * z / D * (1 / (l * l + z * z) + 1 / (b * b + z * z))) / (2 * PI);
  }
  function soilABD(phi) {
    if (phi < 0.01) return { A: 0, B: 1, D: PI };
    const p = phi * PI / 180, ct = 1 / Math.tan(p), d = ct + p - PI / 2;
    return { A: 0.25 * PI / d, B: 1 + PI / d, D: PI * ct / d };
  }
  function footing(i) {
    const R = new Report(), c = CONC[i.conc], st = STEEL[i.steel];
    const { l, b } = i, bm = Math.min(l, b), F = l * b, Df = i.Df;
    const Rbt = i.gb * c.Rbt * 1e3, Rb = i.gb * c.Rb; // Rbt: kPa
    // áp lực tiêu chuẩn
    const Wl = b * l * l / 6, Wb = l * b * b / 6;
    const G = 20 * F * Df, ptb = (i.N + G) / F, dl = Math.abs(i.Ml) / Wl, db = Math.abs(i.Mb) / Wb;
    const pmax = ptb + dl + db, pmin = ptb - dl - db, bi = dl > 0 && db > 0;
    const { A, B, D } = soilABD(i.phi);
    const Rn = i.m1 * i.m2 / i.ktc * (A * bm * i.g2 + B * Df * i.g1 + D * i.cs);
    R.h('Sức chịu tải tính toán của nền', 'TCVN 9362:2012, 4.6.9')
      .f(`<i>φ</i> = ${f(i.phi)}° → <i>A</i> = ${f(A, 3)}, <i>B</i> = ${f(B, 3)}, <i>D</i> = ${f(D, 3)}`)
      .f(`<i>R</i> = (${s_('m', '1')}${s_('m', '2')}/${s_('k', 'tc')})(<i>A</i><i>b</i>${s_('γ', 'II')} + <i>B</i><i>h</i>${s_('γ', "II'")} + <i>D</i>${s_('c', 'II')}) = (${f(i.m1)}×${f(i.m2)}/${f(i.ktc)})(${f(A, 3)}×${f(bm)}×${f(i.g2)} + ${f(B, 3)}×${f(Df)}×${f(i.g1)} + ${f(D, 3)}×${f(i.cs)}) = <b>${f(Rn, 1)} kPa</b>`)
      .n('Áp dụng cho nhà không tầng hầm (h0 = 0).')
      .h('Áp lực tiêu chuẩn dưới đáy móng', 'TCVN 9362:2012, 4.6')
      .f(`${s_('p', 'tb')} = (${f(i.N)} + 20×${f(F)}×${f(Df)})/${f(F)} = ${f(ptb, 1)} kPa; ${s_('p', 'max')} = ${f(pmax, 1)}; ${s_('p', 'min')} = ${f(pmin, 1)} kPa`);
    R.check('Áp lực trung bình', ptb / Rn, `${f(ptb, 1)} / ${f(Rn, 1)} kPa`);
    if (bi) R.check('Áp lực mép', (ptb + Math.max(dl, db)) / (1.2 * Rn), `${f(ptb + Math.max(dl, db), 1)} / 1,2R = ${f(1.2 * Rn, 1)} kPa`);
    R.check(bi ? 'Áp lực góc' : 'Áp lực mép', pmax / ((bi ? 1.5 : 1.2) * Rn), `${f(pmax, 1)} / ${bi ? '1,5' : '1,2'}R = ${f((bi ? 1.5 : 1.2) * Rn, 1)} kPa`);
    R.check('Không tách đáy móng', pmin >= 0 ? (dl + db) / ptb : 1 + -pmin / ptb, `pmin = ${f(pmin, 1)} kPa ≥ 0`);
    if (pmin < 0) R.warn('Đáy móng bị tách khỏi nền: áp lực tính theo giả thiết tuyến tính không còn đúng, cần tăng kích thước.');
    // --- lún cộng lớp
    const pgl = ptb - i.g1 * Df; let S = 0, z = 0, stop = null; const prof = [];
    if (pgl > 0) {
      let sbt = i.g1 * Df, top = 0, dz0 = Math.min(bm / 10, 0.2);
      outer: for (const ly of i.layers) {
        const n = Math.max(1, Math.ceil(ly.t / dz0 - 1e-9)), dz = ly.t / n;
        for (let k = 0; k < n; k++) {
          const sm = 4 * kCorner(l / 2, b / 2, z + dz / 2) * pgl, E = ly.E * 1e3;
          S += 0.8 * sm * dz / E; z += dz; sbt += ly.g * dz;
          const sg = 4 * kCorner(l / 2, b / 2, z) * pgl; prof.push([z, sg, sbt]);
          if (sg <= (ly.E < 5 ? 0.1 : 0.2) * sbt) { stop = z; break outer; }
        }
        top += ly.t;
      }
    } else stop = 0;
    R.h('Độ lún theo phương pháp cộng lớp', 'TCVN 9362:2012, Phụ lục C')
      .f(`Áp lực gây lún ${s_('p', 'gl')} = ${f(ptb, 1)} − ${f(i.g1)}×${f(Df)} = ${f(pgl, 1)} kPa`)
      .f(stop !== null ? `Tắt lún tại <i>z</i> = ${f(stop)} m dưới đáy móng (${s_('σ', 'gl')} ≤ 0,2${s_('σ', 'bt')}; 0,1 khi <i>E</i> &lt; 5 MPa)` : 'Chưa đến điểm tắt lún trong phạm vi địa chất đã nhập')
      .f(`<i>S</i> = Σ 0,8${s_('σ', 'i')}${s_('h', 'i')}/${s_('E', 'i')} = <b>${f(S * 100)} cm</b>`);
    if (stop === null) R.warn('Các lớp đất đã nhập chưa đủ sâu để tắt lún: độ lún đang bị tính thiếu, hãy bổ sung lớp đất.');
    R.check('Độ lún', S * 100 / i.Su, `${f(S * 100)} / ${f(i.Su)} cm`);
    // --- bê tông: nội lực tính toán, phản lực không kể trọng lượng móng và đất
    const n = i.n, N = n * i.N, h0 = (i.h - i.a) / 1000, lc = i.lc / 1000, bc = i.bc / 1000;
    const p0 = N / F, ql = n * dl, qb = n * db;
    R.h('Chọc thủng', 'TCVN 5574:2018, 8.1.6')
      .f(`Nội lực tính toán = ${f(n)} × tiêu chuẩn: <i>N</i> = ${f(N, 1)} kN; ${s_('p', '0')} = ${f(p0, 1)} kPa; ${s_('h', '0')} = ${f(h0 * 1000)} mm`);
    const x = lc + h0, y = bc + h0;
    if (x < l && y < b) {
      const u = 2 * (x + y), Fp = N - p0 * x * y, Fu = Rbt * u * h0;
      const mp = i.mp ?? 1, wx = x * x / 3 + x * y, wy = y * y / 3 + x * y;
      const red = (I) => 1 - I; // phần mô men do phản lực trong tháp thủng cân bằng
      const Mx = mp * n * Math.abs(i.Ml) * red(y * x ** 3 / (b * l ** 3)), My = mp * n * Math.abs(i.Mb) * red(x * y ** 3 / (l * b ** 3));
      const rF = Fp / Fu, rM = Math.min(Mx / (Rbt * wx * h0) + My / (Rbt * wy * h0), 0.5 * rF);
      R.f(`Chu vi <i>u</i> = 2(${f(x, 3)} + ${f(y, 3)}) = ${f(u, 3)} m; <i>F</i> = ${f(Fp, 1)} kN; ${s_('F', 'b,ult')} = ${s_('R', 'bt')}<i>u</i>${s_('h', '0')} = ${f(Fu, 1)} kN`)
        .f(`Phần mô men (kể ${mp === 1 ? 'toàn bộ' : f(mp) + ' lần'} mô men chân cột, không quá 0,5<i>F</i>/${s_('F', 'b,ult')}) = ${f(rM, 3)}`)
        .f(`${f(rF, 3)} + ${f(rM, 3)} = <b>${f(rF + rM, 3)}</b> ≤ 1`);
      R.check('Chọc thủng', rF + rM, `F = ${f(Fp, 0)} / ${f(Fu, 0)} kN + mô men`);
    } else { R.n('Tháp chọc thủng trùm ra ngoài đáy móng: không xảy ra chọc thủng.'); R.check('Chọc thủng', 0, 'tháp thủng trùm đáy móng'); }
    // --- uốn + cắt một phương
    R.h('Uốn và cắt của cánh móng', 'TCVN 5574:2018, 8.1.2.3; 8.1.3.3');
    const face = (len, cc, w, dp, dOther, d, sp, name, hh) => {
      const ov = (len - cc) / 2, pe = p0 + dp, slope = 2 * dp / len;
      const pAt = t => pe - slope * t; // t tính từ mép
      const Mm = w * ov * ov * (2 * pe + pAt(ov)) / 6;
      const D = flexDesign({ M: Mm * 1e6, b: w * 1000, h0: hh, a2: i.a, Rb, Rs: st.Rs, Rsc: st.Rsc });
      const nb = Math.floor((w * 1000 - 100) / sp) + 1, As = nb * area(d), mn = 0.001 * w * 1000 * hh, req = Math.max(D.As, mn);
      let rs = 0, Qd = 0, Qu = 1;
      for (let k = 0; k <= 60; k++) {
        const C = hh / 1000 * (1 + k / 30); if (C >= ov) break;
        const t = ov - C, Q = w * t * (pe + pAt(t)) / 2, H = hh / 1000;
        const cap = clamp(1.5 * Rbt * w * H * H / C, 0.5 * Rbt * w * H, 2.5 * Rbt * w * H);
        if (Q / cap > rs) { rs = Q / cap; Qd = Q; Qu = cap; }
      }
      R.f(`Phương ${name}: vươn ${f(ov, 3)} m, ${s_('p', 'mép')} = ${f(pe, 1)} kPa, <i>M</i> = ${f(Mm, 1)} kNm → ${s_('A', 's')} = ${f(req, 0)} mm²; chọn ${nb}Ø${d}a${sp} = <b>${f(As, 0)} mm²</b>`);
      R.check(`Thép phương ${name}`, req / As, `${nb}Ø${d}a${sp}: ${f(As, 0)} ≥ ${f(req, 0)} mm²`);
      R.check(`Cắt phương ${name}`, rs, rs ? `Q = ${f(Qd, 0)} / ${f(Qu, 0)} kN` : 'cánh ngắn hơn h0');
      return { nb, As, req, M: Mm };
    };
    const hh = i.h - i.a;
    R.out.sl = face(l, lc, b, ql, qb, i.d1, i.s1, 'l', hh);
    R.out.sb = face(b, bc, l, qb, ql, i.d2, i.s2, 'b', hh - (i.d1 + i.d2) / 2);
    if (bi) R.n('Lệch tâm hai phương: mô men mỗi phương tính với áp lực trung bình theo phương còn lại.');
    Object.assign(R.out, { ptb, pmax, pmin, Rn, S: S * 100, prof, stop, dl, db });
    R.sum = [`Đáy móng ${f(l)} × ${f(b)} m`, `R = ${f(Rn, 0)} kPa, S = ${f(S * 100)} cm`, `Ø${i.d1}a${i.s1} và Ø${i.d2}a${i.s2}`];
    return R;
  }

  /* ================= CỌC ================= */
  // kb: hệ số mũi × N (đất rời); kc: hệ số mũi × cu (đất dính); fs, fc: hệ số thân; qmax, fsm, fcm: giới hạn trên (kPa)
  // up: số lần d phía trên mũi dùng lấy N trung bình. Bản 2025: Bảng cường độ đất theo SPT (Phụ lục SPT)
  const PILE = {
    'd14': { t: 'Đóng/ép – bản 2014', kb: 300, kc: 9, fs: 10 / 3, fc: 1, qmax: 0, ncap: 50, up: 4, chart: true },
    'b14': { t: 'Khoan nhồi – bản 2014', kb: 150, kc: 6, fs: 10 / 3, fc: 1, qmax: 0, ncap: 50, up: 4 },
    'd25': { t: 'Đóng/ép – bản 2025', kb: 300, kc: 6, fs: 2, fc: 0.8, qmax: 18000, fsm: 100, fcm: 100, ncap: 100, up: 4 },
    'b25': { t: 'Khoan nhồi – bản 2025', kb: 120, kc: 6, fs: 3.3, fc: 1, qmax: 7500, fsm: 165, fcm: 100, ncap: 100, up: 1 },
    'p25': { t: 'Khoan thả – bản 2025', kb: 150, kc: 6, fs: 2.5, fc: 1, qmax: 9000, fsm: 125, fcm: 125, ncap: 100, up: 1 },
    'e25': { t: 'Đào thả – bản 2025', kb: 150, kc: 6, fs: 1.5, fc: 0.4, qmax: 9000, fsm: 75, fcm: 50, ncap: 100, up: 1 }
  };
  const logInt = (x, x1, y1, x2, y2) => x <= x1 ? y1 : x >= x2 ? y2 : y1 + (y2 - y1) * Math.log(x / x1) / Math.log(x2 / x1);
  // Đài cọc: chọc thủng bởi cột (8.1.6), cắt và uốn tại mép cột (8.1.2, 8.1.3). pts: phản lực cọc; w: phần trọng lượng đài, cọc
  function pileCap(R, i, pts, w, d, Bx, By) {
    const c = CONC[i.cconc], st = STEEL[i.csteel], h0 = i.hd - i.ad, Rbt = i.gb * c.Rbt, Rb = i.gb * c.Rb, lx = i.cx / 1000, ly = i.cy / 1000, H = h0 / 1000;
    const P = pts.map(p => ({ ...p, q: p.P - w })), out = P.filter(p => Math.abs(p.x) > (lx + H) / 2 + 1e-9 || Math.abs(p.y) > (ly + H) / 2 + 1e-9), F = out.reduce((s, p) => s + Math.max(0, p.q), 0);
    const u = 2 * (i.cx + i.cy + 2 * h0), Fu = Rbt * u * h0 / 1e3;
    R.h('Đài cọc: chọc thủng bởi cột', 'TCVN 5574:2018, 8.1.6')
      .f(`${s_('h', '0')} = ${f(i.hd)} − ${f(i.ad)} = ${f(h0)} mm; <i>u</i> = 2(${f(i.cx)} + ${f(i.cy)} + 2×${f(h0)}) = ${f(u)} mm`)
      .f(`<i>F</i> = tổng phản lực ${out.length} cọc ngoài chu vi tính toán = <b>${f(F, 0)} kN</b>; ${s_('F', 'b,ult')} = ${s_('R', 'bt')}<i>u</i>${s_('h', '0')} = <b>${f(Fu, 0)} kN</b>`);
    R.check('Chọc thủng đài', F / Fu, `F = ${f(F, 0)} / ${f(Fu, 0)} kN`);
    const dir = [['x', lx, By, i.dcx, i.scx, h0], ['y', ly, Bx, i.dcy, i.scy, h0 - i.dcx]].map(([k, col, W, dd, ss, h1]) => {
      const side = g => P.filter(p => g * p[k] > col / 2 + 1e-9), S = [1, -1].map(g => { const L = side(g); return { M: L.reduce((s, p) => s + Math.max(0, p.q) * (Math.abs(p[k]) - col / 2), 0), Q: L.reduce((s, p) => s + Math.max(0, p.q), 0), c: L.length ? Math.min(...L.map(p => Math.abs(p[k]))) - d / 2 - col / 2 : 0 }; });
      const M = Math.max(S[0].M, S[1].M), Q = Math.max(S[0].Q, S[1].Q), c0 = Math.max(S[0].c, S[1].c) * 1000;
      const D = flexDesign({ M: M * 1e6, b: W * 1000, h0: h1, a2: i.ad, Rb, Rs: st.Rs, Rsc: st.Rsc }), Ar = Math.max(D.As + D.As2, 0.001 * W * 1000 * h1), Ap = W * 1000 / ss * area(dd);
      const Qb = c0 > 0 ? clamp(1.5 * Rbt * W * 1000 * h1 * h1 / c0, 0.5 * Rbt * W * 1000 * h1, 2.5 * Rbt * W * 1000 * h1) / 1e3 : Infinity;
      return { k, M, Q, c0, Ar, Ap, Qb, dd, ss, As: D.As };
    });
    R.h('Đài cọc: uốn và cắt tại mép cột', '8.1.2, 8.1.3, 10.3.3');
    for (const q of dir) {
      if (q.M <= 0) { R.n(`Phương ${q.k}: không có cọc ngoài mép cột, đặt thép cấu tạo.`); continue; }
      R.f(`Phương ${q.k}: <i>M</i> = Σ${s_('P', 'i')}${s_('r', 'i')} = <b>${f(q.M, 1)} kNm</b> → ${s_('A', 's')} = ${f(q.As, 0)} mm², cấu tạo 0,1 % → cần ${f(q.Ar, 0)} mm²; chọn Ø${q.dd}a${f(q.ss)} = ${f(q.Ap, 0)} mm²`)
        .f(`Phương ${q.k}: <i>Q</i> = ${f(q.Q, 0)} kN, <i>c</i> = ${f(q.c0, 0)} mm${q.c0 > 0 ? ` → ${s_('Q', 'b')} = ${f(q.Qb, 0)} kN` : ': hàng cọc nằm sát cột, không có mặt nghiêng nguy hiểm'}`);
      R.check(`Thép đài phương ${q.k}`, q.Ar / q.Ap, `cần ${f(q.Ar, 0)} / có ${f(q.Ap, 0)} mm²`);
      if (q.c0 > 0) R.check(`Cắt đài phương ${q.k}`, q.Q / q.Qb, `Q = ${f(q.Q, 0)} / ${f(q.Qb, 0)} kN`);
    }
    if (H < d) R.warn('Đài cọc nên cao hơn đường kính cọc và đủ ngàm cọc.');
    R.out.cap = { F, Fu, u, h0, dir, lx, ly };
  }
  function pile(i) {
    const R = new Report(), P = PILE[i.meth], c = CONC[i.conc], st = STEEL[i.steel], d = i.D / 1000;
    const n25 = i.meth.endsWith('25'), Ab = i.shape === 'sq' ? d * d : PI * d * d / 4, u = i.shape === 'sq' ? 4 * d : PI * d;
    const z1 = i.top, z2 = i.top + i.L, zt = [], tot = i.layers.reduce((s, y) => s + y.t, 0);
    let z = 0, sv = 0, Rs = 0; const rows = [];
    for (const y of i.layers) {
      const a = z, b = z + y.t, cu = y.cu > 0 ? y.cu : 6.25 * y.N;
      const p = Math.max(a, z1), q = Math.min(b, z2);
      if (q > p) {
        const L = q - p, s = sv + y.g * ((p + q) / 2 - a); let ff, note = '';
        if (y.type === 'c') {
          let k = i.fc;
          if (P.chart) {
            const ap = logInt(cu / Math.max(s, 1e-6), 0.35, 1, 0.8, 0.5), fl = logInt(i.L / d, 50, 1, 120, 0.7);
            k *= ap * fl; note = `α<sub>p</sub> = ${f(ap)}, f<sub>L</sub> = ${f(fl)}`;
          }
          ff = Math.min(k * cu, P.fcm || Infinity);
        } else ff = n25 ? Math.min(i.fs * y.N, P.fsm) : i.fs * Math.min(y.N, 50);
        rows.push({ ...y, p, q, L, cu, ff, F: u * ff * L, note }); Rs += u * ff * L;
      }
      zt.push({ a, b, y, cu }); sv += y.g * y.t; z = b;
    }
    if (tot < z2) { R.warn('Mũi cọc sâu hơn địa chất đã nhập: hãy bổ sung lớp đất.'); R.check('Chiều sâu khảo sát', z2 / tot, `mũi cọc ${f(z2)} m / địa chất ${f(tot)} m`); }
    const tip = zt.find(o => z2 >= o.a - 1e-9 && z2 < o.b - 1e-9) || zt[zt.length - 1];
    // N trung bình trong vùng [z2 − up·d ; z2 + d]
    const w1 = z2 - P.up * d, w2 = Math.min(z2 + d, tot); let sN = 0, sL = 0, sC = 0;
    for (const o of zt) { const L = Math.min(o.b, w2) - Math.max(o.a, w1); if (L > 0) { sN += L * o.y.N; sC += L * o.cu; sL += L; } }
    const Np = Math.min(sL ? sN / sL : tip.y.N, P.ncap), cuT = tip.cu;
    let qb = tip.y.type === 'c' ? i.kc * cuT : i.kb * Np; if (P.qmax) qb = Math.min(qb, P.qmax);
    const Rb = qb * Ab, Ru = Rb + Rs;
    // bản 2025: Rd = γR·Ru, γR = 2/3 (TTGH phá hoại, tải tính toán) và 1/3 (TTGH sử dụng, tải tiêu chuẩn)
    const Rd = n25 ? 2 / 3 * Ru / i.gn : i.g0 / i.gn * Ru / i.gk;
    R.h('Sức chịu tải theo đất nền từ kết quả SPT', n25 ? 'TCVN 10304:2025, phụ lục SPT' : 'TCVN 10304:2014, Phụ lục G.3.2')
      .f(`${s_('A', 'b')} = ${f(Ab, 4)} m²; <i>u</i> = ${f(u, 3)} m; cọc từ −${f(z1)} m đến −${f(z2)} m`);
    for (const r of rows) R.f(`${r.name} (${f(r.L)} m): <i>N</i> = ${f(r.N)}${r.type === 'c' ? `, ${s_('c', 'u')} = ${f(r.cu, 1)} kPa` : ''}${r.note ? ', ' + r.note : ''} → <i>f</i> = ${f(r.ff, 1)} kPa; <i>u</i>·<i>f</i>·<i>l</i> = ${f(r.F, 1)} kN`);
    R.f(`Mũi cọc trong lớp ${tip.y.name}: ${tip.y.type === 'c' ? `${s_('q', 'b')} = ${f(i.kc)}${s_('c', 'u')}` : `${s_('N', 'p')} = ${f(Np, 1)}, ${s_('q', 'b')} = ${f(i.kb)}${s_('N', 'p')}`} = ${f(qb, 0)} kPa${P.qmax ? ` (≤ ${f(P.qmax)})` : ''}`)
      .f(`${s_('R', 'c,u')} = ${f(Rb, 1)} + ${f(Rs, 1)} = <b>${f(Ru, 1)} kN</b>`)
      .f(n25 ? `${s_('R', 'd')} = ${s_('γ', 'R')}·${s_('R', 'u')}/${s_('γ', 'n')}: phá hoại (2/3) = 2/3 × ${f(Ru, 1)}/${f(i.gn)} = <b>${f(Rd, 1)} kN</b> so với tải tính toán; sử dụng (1/3) = <b>${f(Ru / 3, 1)} kN</b> so với tải tiêu chuẩn`
        : `${s_('R', 'c,d')} = (${s_('γ', '0')}/${s_('γ', 'n')})·${s_('R', 'c,u')}/${s_('γ', 'k')} = (${f(i.g0)}/${f(i.gn)}) × ${f(Ru, 1)}/${f(i.gk)} = <b>${f(Rd, 1)} kN</b>`);
    if (n25) R.warn('Hệ số bản 2025 lấy theo dự thảo TCVN 10304 (phụ lục SPT); đối chiếu bản ban hành trước khi phát hành hồ sơ.');
    const np = i.nx * i.ny, gkn = np >= 21 ? 1.4 : np >= 11 ? 1.55 : np >= 6 ? 1.65 : 1.75;
    if (!n25 && i.gk < gkn - 1e-9) R.warn(`Móng ${np} cọc theo bản 2014 cần γk = ${f(gkn)}, đang nhập ${f(i.gk)}.`);
    if (P.chart) R.n('αp và fL nội suy theo biểu đồ G.2 (0,35 → 0,8 và 50 → 120).');
    const As = i.nb * area(i.db), Rm = i.phi * (i.gcb * c.Rb * Ab * 1e3 + st.Rsc * As / 1e3);
    R.h('Sức chịu tải theo vật liệu', 'TCVN 5574:2018, 8.1.2.4; TCVN 10304, 7.1.9')
      .f(`${s_('R', 'vl')} = <i>φ</i>(${s_('γ', 'cb')}${s_('R', 'b')}${s_('A', 'b')} + ${s_('R', 'sc')}${s_('A', 's')}) = ${f(i.phi)} × (${f(i.gcb)} × ${f(c.Rb)} × ${f(Ab, 4)}×10³ + ${st.Rsc} × ${f(As, 0)}/10³) = <b>${f(Rm, 1)} kN</b>`);
    // nhóm cọc
    const pts = [], nx = i.nx, ny = i.ny;
    for (let r = 0; r < ny; r++) for (let k = 0; k < nx; k++) pts.push({ x: (k - (nx - 1) / 2) * i.sx, y: (r - (ny - 1) / 2) * i.sy });
    const sx2 = pts.reduce((s, p) => s + p.x ** 2, 0), sy2 = pts.reduce((s, p) => s + p.y ** 2, 0), n = pts.length;
    const Bx = (nx - 1) * i.sx + 2 * i.ed, By = (ny - 1) * i.sy + 2 * i.ed, Wc = 1.1 * 20 * Bx * By * i.top;
    const Wp = i.wp === 'yes' ? 1.1 * 25 * Ab * i.L : 0;
    pts.forEach(p => p.P = (i.N + Wc) / n + (sx2 ? i.My * p.x / sx2 : 0) + (sy2 ? i.Mx * p.y / sy2 : 0) + Wp);
    const Pmax = Math.max(...pts.map(p => p.P)), Pmin = Math.min(...pts.map(p => p.P));
    R.h('Tải trọng lên đầu cọc', 'TCVN 10304, 7.1.13')
      .f(`Đài ${f(Bx)} × ${f(By)} m, trọng lượng đài và đất ${f(Wc, 1)} kN; ${n} cọc, Σ<i>x</i>² = ${f(sx2)}, Σ<i>y</i>² = ${f(sy2)} m²${Wp ? `; trọng lượng cọc ${f(Wp, 1)} kN` : ''}`)
      .f(`<i>P</i> = <i>N</i>/<i>n</i> ± ${s_('M', 'y')}<i>x</i>/Σ<i>x</i>² ± ${s_('M', 'x')}<i>y</i>/Σ<i>y</i>²: ${s_('P', 'max')} = <b>${f(Pmax, 1)} kN</b>; ${s_('P', 'min')} = ${f(Pmin, 1)} kN`);
    if ((nx === 1 && i.My) || (ny === 1 && i.Mx)) R.warn('Chỉ có một hàng cọc theo phương có mô men: mô men phải do giằng móng hoặc cọc chịu uốn.');
    if (Math.min(nx > 1 ? i.sx : 99, ny > 1 ? i.sy : 99) < 3 * d - 1e-9) R.warn('Khoảng cách cọc nhỏ hơn 3d.');
    R.check(n25 ? 'Cọc theo đất nền, phá hoại' : 'Cọc theo đất nền', Pmax / Rd, `Pmax = ${f(Pmax, 0)} / Rc,d = ${f(Rd, 0)} kN`);
    if (n25) R.check('Cọc theo đất nền, sử dụng', Pmax / i.nv / (Ru / 3), `Pmax,tc = ${f(Pmax / i.nv, 0)} / Ru/3 = ${f(Ru / 3, 0)} kN (hệ số vượt tải ${f(i.nv)})`);
    R.check('Cọc theo vật liệu', Pmax / Rm, `Pmax = ${f(Pmax, 0)} / ${f(Rm, 0)} kN`);
    R.check('Cọc không chịu nhổ', Pmin >= 0 ? 0 : 9.99, `Pmin = ${f(Pmin, 0)} kN ≥ 0`);
    if (i.cap !== 'no') pileCap(R, i, pts, Wc / n + Wp, d, Bx, By);
    Object.assign(R.out, { Ru, Rb, Rs, Rd, Rm, pts, Pmax, Pmin, zt, z1, z2, Np, qb, Bx, By, rows });
    R.sum = [`Rc,d = ${f(Rd, 0)} kN`, `Pmax = ${f(Pmax, 0)} kN`, `${n} cọc ${i.shape === 'sq' ? '□' : 'Ø'}${i.D}, L = ${f(i.L)} m`];
    return R;
  }

  /* ================= DẦM LIÊN TỤC ================= */
  // Phương pháp chuyển vị, mỗi nhịp một phần tử, nghiệm giải tích trong nhịp
  function solve(A, b) {
    const n = b.length; A = A.map((r, i) => [...r, b[i]]);
    for (let i = 0; i < n; i++) {
      let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
      [A[i], A[p]] = [A[p], A[i]]; if (Math.abs(A[i][i]) < 1e-14) return null;
      for (let k = i + 1; k < n; k++) { const m = A[k][i] / A[i][i]; if (m) for (let j = i; j <= n; j++) A[k][j] -= m * A[i][j]; }
    }
    const x = Array(n); for (let i = n - 1; i >= 0; i--) { let s = A[i][n]; for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; }
    return x;
  }
  // spans: [{L}], loads: [{q, P, a}] theo từng nhịp (kN/m, kN, m); EI: kNm2; NP: số đoạn chia để xuất
  function beamCase(spans, loads, EI, left, right, NP = 40) {
    const n = spans.length, nd = 2 * (n + 1), K = Array.from({ length: nd }, () => Array(nd).fill(0)), Fv = Array(nd).fill(0), fe = [];
    spans.forEach((s, e) => {
      const L = s.L, k = EI / L ** 3, ke = [[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L], [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]];
      const { q = 0, P = 0, a = 0 } = loads[e] || {}, b = L - a;
      // lực nút tương đương (v hướng lên dương, tải hướng xuống)
      const g = [-q * L / 2 - P * b * b * (3 * a + b) / L ** 3, -q * L * L / 12 - P * a * b * b / L ** 2, -q * L / 2 - P * a * a * (a + 3 * b) / L ** 3, q * L * L / 12 + P * a * a * b / L ** 2];
      fe.push(g); for (let r = 0; r < 4; r++) { Fv[2 * e + r] += g[r]; for (let c = 0; c < 4; c++) K[2 * e + r][2 * e + c] += k * ke[r][c]; }
    });
    const fix = new Set(); for (let j = 0; j <= n; j++) fix.add(2 * j);
    if (left === 'free') fix.delete(0); if (right === 'free') fix.delete(2 * n);
    if (left === 'fix') fix.add(1); if (right === 'fix') fix.add(2 * n + 1);
    const fr = [...Array(nd).keys()].filter(j => !fix.has(j));
    const U = Array(nd).fill(0);
    if (fr.length) { const x = solve(fr.map(r => fr.map(c => K[r][c])), fr.map(r => Fv[r])); if (!x) return null; fr.forEach((r, j) => U[r] = x[j]); }
    const reac = Array(n + 1).fill(0); for (let j = 0; j <= n; j++) if (fix.has(2 * j)) { let s = -Fv[2 * j]; for (let c = 0; c < nd; c++) s += K[2 * j][c] * U[c]; reac[j] = s; }
    const out = spans.map((s, e) => {
      const L = s.L, { q = 0, P = 0, a = 0 } = loads[e] || {}, b = L - a, k = EI / L ** 3, [v1, t1, v2, t2] = U.slice(2 * e, 2 * e + 4);
      const V0 = k * (12 * v1 + 6 * L * t1 - 12 * v2 + 6 * L * t2) - fe[e][0];           // lực cắt đầu trái (lên dương)
      const M0 = k * (6 * L * v1 + 4 * L * L * t1 - 6 * L * v2 + 2 * L * L * t2) - fe[e][1]; // mô men nút trái
      const pts = [];
      for (let j = 0; j <= NP; j++) {
        const x = L * j / NP, X = x / L, on = P && x > a;
        const M = -M0 + V0 * x - q * x * x / 2 - (on ? P * (x - a) : 0), V = V0 - q * x - (on || (P && x === a && a === 0) ? P : 0);
        let w = v1 * (1 - 3 * X * X + 2 * X ** 3) + t1 * L * (X - 2 * X * X + X ** 3) + v2 * (3 * X * X - 2 * X ** 3) + t2 * L * (X ** 3 - X * X);
        w -= q * x * x * (L - x) ** 2 / (24 * EI);
        if (P) w -= x <= a ? P * b * b * x * x * (3 * a * L - (3 * a + b) * x) / (6 * EI * L ** 3) : P * a * a * (L - x) ** 2 * (3 * b * L - (3 * b + a) * (L - x)) / (6 * EI * L ** 3);
        pts.push({ x, M, V, w });
      }
      return pts;
    });
    return { spans: out, reac };
  }
  function contBeam(i) {
    const R = new Report(), sp = i.spans, n = sp.length, EI = CONC[i.conc].Eb * 1e3 * (i.b / 1000) * (i.h / 1000) ** 3 / 12, NP = 100;
    for (const s of sp) if (s.a > s.L) { R.warn('Vị trí lực tập trung nằm ngoài nhịp.'); R.check('Số liệu nhịp', 9.99, 'không hợp lệ'); return R; }
    const nSup = n + 1 - (i.left === 'free') - (i.right === 'free'), nFix = (i.left === 'fix') + (i.right === 'fix');
    if (nSup + nFix < 2) { R.warn('Sơ đồ biến hình: không đủ liên kết.'); R.check('Sơ đồ kết cấu', 9.99, 'biến hình'); return R; }
    const one = (e, v) => sp.map((_, k) => k === e ? v : {});
    const G = beamCase(sp, sp.map(s => ({ q: s.g, P: s.Pg, a: s.a })), EI, i.left, i.right, NP);
    const Ps = sp.map((s, e) => beamCase(sp, one(e, { q: s.p, P: s.Pp, a: s.a }), EI, i.left, i.right, NP));
    const env = sp.map((s, e) => G.spans[e].map((g, j) => {
      const o = { x: g.x, Mx: i.gg * g.M, Mn: i.gg * g.M, Vx: i.gg * g.V, Vn: i.gg * g.V, w: g.w, wn: g.w };
      for (const p of Ps) { const q = p.spans[e][j], m = i.gp * q.M, v = i.gp * q.V; if (m > 0) o.Mx += m; else o.Mn += m; if (v > 0) o.Vx += v; else o.Vn += v; if (q.w < 0) o.w += q.w; else o.wn += q.w; }
      return o;
    }));
    const rx = G.reac.map((g, j) => Ps.reduce((s, p) => s + Math.max(0, i.gp * p.reac[j]), i.gg * g));
    const rn = G.reac.map((g, j) => Ps.reduce((s, p) => s + Math.min(0, i.gp * p.reac[j]), i.gg * g));
    R.h('Sơ đồ tính', 'Phương pháp chuyển vị, vật liệu đàn hồi')
      .f(`${n} nhịp, <i>EI</i> = ${f(EI, 0)} kNm² (tiết diện ${f(i.b)}×${f(i.h)}, ${i.conc}, chưa kể nứt)`)
      .n('Hoạt tải được chất độc lập trên từng nhịp; tại mỗi tiết diện cộng các nhịp gây bất lợi nên kết quả là biểu đồ bao của mọi cách chất tải nhịp.')
      .h('Nội lực bao tính toán', `γg = ${f(i.gg)}, γp = ${f(i.gp)}`);
    const tb = env.map((E, e) => {
      const pick = (k, s) => E.reduce((m, o) => s * o[k] > s * m[k] ? o : m, E[0]);
      const mx = pick('Mx', 1), r = { L: sp[e].L, Mmax: mx.Mx, xm: mx.x, Ml: E[0].Mn, Mr: E[NP].Mn, V: Math.max(...E.map(o => Math.max(o.Vx, -o.Vn))), w: -Math.min(...E.map(o => o.w)) * 1000 };
      R.f(`Nhịp ${e + 1}: ${s_('M', 'nhịp')} = <b>${f(r.Mmax, 1)}</b> tại <i>x</i> = ${f(r.xm)} m; ${s_('M', 'gối')} trái/phải = <b>${f(r.Ml, 1)}</b> / <b>${f(r.Mr, 1)}</b> kNm; |<i>Q</i>|<sub>max</sub> = <b>${f(r.V, 1)} kN</b>; võng đàn hồi (tải tiêu chuẩn) ${f(r.w, 1)} mm`);
      const cant = (e === 0 && i.left === 'free') || (e === n - 1 && i.right === 'free'), lim = deflLimit(sp[e].L * 1000 * (cant ? 2 : 1));
      R.check(`Võng đàn hồi nhịp ${e + 1}`, r.w / lim, `${f(r.w, 1)} / ${f(lim, 1)} mm`); return r;
    });
    R.h('Phản lực gối tính toán').f(rx.map((v, j) => (j === 0 && i.left === 'free') || (j === n && i.right === 'free') ? '' : `Gối ${j + 1}: ${f(v, 1)}${rn[j] < 0 ? ` (nhổ ${f(rn[j], 1)})` : ''} kN`).filter(Boolean).join('; '));
    if (rn.some(v => v < -1e-6)) R.warn('Có gối chịu nhổ, cần kiểm tra neo giữ.');
    R.n('Độ võng ở đây chưa kể nứt và từ biến; kiểm tra chính thức ở mục Dầm.');
    Object.assign(R.out, { env, tb, rx, rn });
    const mm = Math.max(...tb.map(t => t.Mmax)), mg = Math.min(...tb.map(t => Math.min(t.Ml, t.Mr))), vm = Math.max(...tb.map(t => t.V));
    Object.assign(R.out, { mm, mg, vm }); R.sum = [`M nhịp max ${f(mm, 1)} kNm`, `M gối min ${f(mg, 1)} kNm`, `Q max ${f(vm, 1)} kN`];
    return R;
  }

  /* ================= GIÓ ================= */
  const TERR = { 
    A: { zg: 213.36, al: 11.5, zm: 2.13, kmax: 1.99, cr: 0.15, l: 198.12, e: 1 / 8, bv: 0.80, av: 1 / 9 },
    B: { zg: 274.32, al: 9.5, zm: 4.57, kmax: 1.97, cr: 0.20, l: 152.40, e: 1 / 5, bv: 0.65, av: 1 / 6.5 },
    C: { zg: 365.76, al: 7, zm: 9.14, kmax: 1.98, cr: 0.30, l: 97.54, e: 1 / 3, bv: 0.45, av: 1 / 4 }
  };
  const ZONE = { I: 65, II: 95, III: 125, IV: 155, V: 185 };
  const kz = (ze, t) => { const o = TERR[t]; return Math.min(o.kmax, 2.01 * (Math.max(ze, o.zm) / o.zg) ** (2 / o.al)); }; // (12), Bảng 8
  function zeOf(z, h, b) { // 10.2.4
    if (h <= b) return h;
    if (h <= 2 * b) return z > b ? h : b;
    return z >= h - b ? h : z <= b ? b : z;
  }
  // Hệ số hiệu ứng giật đầy đủ, 10.2.7.3, công thức (13)–(24). h, b, d: m; T1: s; V50: m/s
  function gustG({ h, b, d, T1, V50, terr, xi }) {
    const o = TERR[terr], zs = Math.max(0.6 * h, o.zm), I = o.cr * (10 / zs) ** (1 / 6), n1 = 1 / T1, gQ = 3.4, gv = 3.4;
    const sl = Math.sqrt(2 * Math.log(3600 * n1)), gR = sl + 0.577 / sl, Lz = o.l * (zs / 10) ** o.e;
    const Q = Math.sqrt(1 / (1 + 0.63 * ((b + h) / Lz) ** 0.63)), V = o.bv * (zs / 10) ** o.av * V50, N1 = n1 * Lz / V;
    const Rn = 7.47 * N1 / (1 + 10.3 * N1) ** (5 / 3), J = e => e < 1e-9 ? 1 : 1 / e - (1 - Math.exp(-2 * e)) / (2 * e * e);
    const Rh = J(4.6 * n1 * h / V), Rb = J(4.6 * n1 * b / V), Rd = J(15.4 * n1 * d / V), R = Math.sqrt(Rn * Rh * Rb * (0.53 + 0.47 * Rd) / xi);
    return { G: 0.925 * (1 + 1.7 * I * Math.sqrt(gQ * gQ * Q * Q + gR * gR * R * R)) / (1 + 1.7 * gv * I), zs, I, gR, Lz, Q, V, N1, Rn, Rh, Rb, Rd, R };
  }
  // Hệ số khí động ce tường nhà chữ nhật, Bảng F.4 (nội suy theo h/d)
  const ceWall = r => ({ D: interp(r, [0.25, 1], [0.7, 0.8]), E: interp(r, [0.25, 1, 5], [0.3, 0.5, 0.7]) });
  function wind(i) {
    const R = new Report(), W0 = ZONE[i.zone] / 100, n = i.n, H = i.h1 + (n - 1) * i.ht, W = 0.852 * W0, xi = i.mat === 'rc' ? 0.02 : 0.01;
    const V50 = i.V50 > 0 ? i.V50 : Math.sqrt(1.2 * ZONE[i.zone] / 0.0613);
    const gg = i.T1 > 1 && !(i.gf > 0) ? gustG({ h: H, b: i.b, d: i.d, T1: i.T1, V50, terr: i.terr, xi }) : null;
    const Gf = i.gf > 0 ? i.gf : gg ? gg.G : 0.85, ce = i.aero === 'man' ? { D: i.cd, E: i.ch } : ceWall(H / i.d);
    R.h('Áp lực gió cơ sở', 'TCVN 2737:2023, 10.2')
      .f(`Vùng ${i.zone}: ${s_('W', '0')} = ${f(ZONE[i.zone])} daN/m²; ${s_('W', '3s,10')} = 0,852 × ${f(W0)} = ${f(W, 4)} kN/m²`)
      .f(`Địa hình ${i.terr}: ${s_('z', 'g')} = ${f(TERR[i.terr].zg)} m, <i>α</i> = ${f(TERR[i.terr].al)}, ${s_('z', 'min')} = ${f(TERR[i.terr].zm)} m; <i>k</i>(${s_('z', 'e')}) = 2,01(${s_('z', 'e')}/${s_('z', 'g')})<sup>2/α</sup> ≤ ${f(TERR[i.terr].kmax)}`)
      .f(`<i>H</i> = ${f(H)} m, <i>b</i> = ${f(i.b)} m, <i>d</i> = ${f(i.d)} m; <i>H</i>/<i>d</i> = ${f(H / i.d)} → đón gió ${s_('c', 'e')} = +${f(ce.D, 3)}, khuất gió ${s_('c', 'e')} = −${f(ce.E, 3)}${i.aero === 'man' ? ' (nhập tay)' : ' (Bảng F.4)'}`)
      .h('Hệ số hiệu ứng giật', '10.2.7');
    if (gg) R.f(`${s_('T', '1')} = ${f(i.T1)} s > 1 s: ${s_('z', 's')} = 0,6<i>h</i> = ${f(gg.zs, 1)} m; <i>I</i> = ${f(gg.I, 3)}; <i>L</i> = ${f(gg.Lz, 1)} m; <i>Q</i> = ${f(gg.Q, 3)}; ${s_('g', 'R')} = ${f(gg.gR, 3)}`)
      .f(`${s_('V', '3s,50')} = ${f(V50, 1)} m/s; <i>V</i>(${s_('z', 's')})<sub>3600s,50</sub> = ${f(gg.V, 1)} m/s; ${s_('N', '1')} = ${f(gg.N1, 3)}; ${s_('R', 'n')} = ${f(gg.Rn, 4)}, ${s_('R', 'h')} = ${f(gg.Rh, 3)}, ${s_('R', 'b')} = ${f(gg.Rb, 3)}, ${s_('R', 'd')} = ${f(gg.Rd, 3)}; <i>ξ</i> = ${f(xi)} → <i>R</i> = ${f(gg.R, 3)}`);
    R.f(`${s_('G', 'f')} = <b>${f(Gf, 3)}</b>${i.gf > 0 ? ' (nhập tay)' : gg ? ` theo công thức (13); công thức gần đúng Phụ lục E cho ${f(0.85 + H / (i.mat === 'rc' ? 2840 : 1010), 3)}` : ` (${s_('T', '1')} ≤ 1 s, kết cấu cứng)`}`);
    if (gg && !(i.V50 > 0)) R.warn(`V3s,50 đang ước theo W0 (${f(V50, 1)} m/s, hệ số chuyển chu kỳ lặp 1,2). Hãy nhập trị số của địa phương theo QCVN 02.`);
    const rows = []; let V = 0, M = 0;
    const kh = kz(H, i.terr);
    R.h('Lực gió tiêu chuẩn theo tầng', `Wk = W3s,10 · k(ze) · c · Gf`);
    for (let j = 1; j <= n; j++) {
      const z = i.h1 + (j - 1) * i.ht, up = j < n ? i.ht / 2 : 0, dn = (j === 1 ? i.h1 : i.ht) / 2, ze = Math.max(zeOf(z, H, i.b), TERR[i.terr].zm), k = kz(ze, i.terr);
      const wd = W * k * ce.D * Gf, wh = W * kh * ce.E * Gf, F = (wd + wh) * i.b * (up + dn);
      rows.push({ j, z, ze, k, wd, wh, ht: up + dn, F }); V += F; M += F * z;
    }
    R.n(`Gió đẩy tính theo ze từng tầng (10.2.4); gió hút lấy k(ze = H) = ${f(kh, 3)} cho toàn bộ mặt khuất gió (thiên về an toàn).`);
    R.f(`Tổng lực ngang tiêu chuẩn <b>${f(V, 1)} kN</b>; mô men lật tại chân ${f(M, 0)} kNm`)
      .f(`Tính toán (${s_('γ', 'f')} = 2,1): <b>${f(2.1 * V, 1)} kN</b>; ${f(2.1 * M, 0)} kNm`);
    Object.assign(R.out, { rows, V, M, Gf, H, W, ce }); R.sum = [`Lực ngang tiêu chuẩn ${f(V, 0)} kN`, `Lực ngang tính toán ${f(2.1 * V, 0)} kN`, `Gf = ${f(Gf, 3)}`];
    R.info = true; return R;
  }

  /* ================= NEO, NỐI CỐT THÉP: 10.3.5, 10.3.6 ================= */
  function anchor({ d, conc, steel, k = 1, pct = 50 }) {
    const c = CONC[conc], st = STEEL[steel], e1 = st.plain ? 1.5 : 2.5, e2 = d <= 32 ? 1 : 0.9;
    const Rbond = e1 * e2 * c.Rbt, L0 = st.Rs * d / (4 * Rbond);
    const L0c = st.Rsc * d / (4 * Rbond), base = st.plain ? 25 : 50;
    const at = interp(pct, [base, 100], [1.2, 2]), ac = interp(pct, [base, 100], [0.9, 1.2]);
    return { Rbond, L0,
      anT: Math.max(L0 * k, 0.3 * L0, 15 * d, 200), anC: Math.max(0.75 * L0c * k, 0.3 * L0c, 15 * d, 200),
      lapT: Math.max(at * L0 * k, 0.4 * at * L0, 20 * d, 250), lapC: Math.max(ac * L0c * k, 0.4 * ac * L0c, 20 * d, 250), at, ac };
  }
  function anchorage(i) {
    const R = new Report(), r = anchor({ d: i.d, conc: i.conc, steel: i.steel, k: i.k, pct: i.pct }), up = x => Math.ceil(x / 10 - 1e-9) * 10;
    const c = CONC[i.conc], st = STEEL[i.steel];
    R.h('Chiều dài neo cơ sở', 'TCVN 5574:2018, 10.3.5')
      .f(`${s_('R', 'bond')} = ${s_('η', '1')}${s_('η', '2')}${s_('R', 'bt')} = ${st.plain ? '1,5' : '2,5'} × ${i.d <= 32 ? 1 : '0,9'} × ${f(c.Rbt)} = ${f(r.Rbond, 3)} MPa`)
      .f(`${s_('L', '0,an')} = ${s_('R', 's')}${s_('A', 's')}/(${s_('R', 'bond')}${s_('u', 's')}) = ${st.Rs} × ${i.d}/(4 × ${f(r.Rbond, 3)}) = ${f(r.L0, 0)} mm = ${f(r.L0 / i.d, 1)}<i>d</i>`)
      .h('Neo', '10.3.5.5')
      .f(`Chịu kéo: max(${s_('L', '0,an')} × ${f(i.k)}; 0,3${s_('L', '0,an')}; 15<i>d</i>; 200) → <b>${f(up(r.anT))} mm</b> (${f(up(r.anT) / i.d, 1)}<i>d</i>)`)
      .f(`Chịu nén (<i>α</i> = 0,75) → <b>${f(up(r.anC))} mm</b> (${f(up(r.anC) / i.d, 1)}<i>d</i>)`)
      .h('Nối chồng', '10.3.6.2')
      .f(`Nối ${f(i.pct)} % tại một tiết diện: <i>α</i> = ${f(r.at)} (kéo), ${f(r.ac)} (nén)`)
      .f(`Chịu kéo: max(…; 0,4<i>α</i>${s_('L', '0,an')}; 20<i>d</i>; 250) → <b>${f(up(r.lapT))} mm</b> (${f(up(r.lapT) / i.d, 1)}<i>d</i>)`)
      .f(`Chịu nén → <b>${f(up(r.lapC))} mm</b> (${f(up(r.lapC) / i.d, 1)}<i>d</i>)`);
    if (st.plain) R.warn('Cốt thép trơn chịu kéo phải có móc ở đầu; tỉ lệ nối tại một tiết diện không quá 25 %.');
    else if (i.pct > 50) R.warn('Nên nối không quá 50 % cốt thép chịu kéo tại một tiết diện.');
    if (i.d > 40) R.warn('Không nối chồng thanh có đường kính lớn hơn 40 mm.');
    R.out.table = [8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32].map(d => { const q = anchor({ d, conc: i.conc, steel: i.steel, k: i.k, pct: i.pct }); return [d, up(q.anT), up(q.anC), up(q.lapT), up(q.lapC)]; });
    R.sum = [`Neo kéo ${up(r.anT)} mm`, `Nối kéo ${up(r.lapT)} mm`, `Neo nén ${up(r.anC)} mm`]; R.info = true; return R;
  }

  return { ES, CONC, STEEL, SCHEME, PILE, TERR, ZONE, area, interp, xiR, flexDesign, flexCap, shearCheck, uncracked, cracked, sls, deflLimit,
    colSection, colRay, colBars, marcus, kCorner, soilABD, beamCase, kz, zeOf, anchor, logInt, gustG, ceWall, fmt: f, Report, s_, clamp, bisect, solve,
    beam, column, slab, footing, pile, contBeam, wind, anchorage, barText };
});
