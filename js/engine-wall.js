/* Vách bê tông cốt thép: nén uốn trong mặt phẳng, cắt, vùng biên. TCVN 5574:2018 và TCVN 9386 (cấp dẻo trung bình) */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else make(root.KC);
})(typeof self !== 'undefined' ? self : this, function (KC) {
  'use strict';
  const { Report, fmt: f, s_, CONC, STEEL, area, interp, colSection, colRay, shearCheck } = KC, PI = Math.PI;

  function wall(i) {
    const R = new Report(), c = CONC[i.conc], st = STEEL[i.steel], sw = STEEL[i.ssteel], Rb = i.gb * c.Rb, Rbt = i.gb * c.Rbt, { tw, lw, lc } = i;
    const av = i.c + i.dh + i.dv / 2, ab = i.c + i.dh + i.db / 2, rows = Math.max(2, Math.round(i.nb / 2));
    if (2 * lc > lw - 100 || tw <= 2 * ab + 20) { R.warn('Vùng biên quá dài hoặc vách quá mỏng so với lớp bảo vệ.'); R.check('Kích thước hình học', 9.99, 'không hợp lệ'); return R; }
    const bars = [], yb = lw / 2 - ab, put = (y, d, a) => { for (const sx of [1, -1]) bars.push({ x: sx * (tw / 2 - a), y, A: area(d), d }); };
    for (let k = 0; k < rows; k++) { const y = yb - k * (lc - 2 * ab) / (rows - 1); put(y, i.db, ab); put(-y, i.db, ab); }
    const web = lw - 2 * lc, nw = Math.max(1, Math.round(web / i.sv) - 1); for (let k = 1; k <= nw; k++) put(-web / 2 + web * k / (nw + 1), i.dv, av);
    const As = bars.reduce((s, p) => s + p.A, 0), Ac = tw * lw, Asb = 2 * rows * area(i.db), sec = colSection({ b: tw, h: lw, Rb, Rs: st.Rs, Rsc: st.Rsc, bars });
    const L = i.hs * 1000, l0 = i.psi * L, ea = Math.max(L / 600, lw / 30, 10), h0 = lw - lc / 2;
    const res = i.combos.map((q, idx) => {
      const N = q.N * 1e3, e0 = N > 0 ? Math.max(Math.abs(q.M) * 1e6 / N, ea) : 0, M = N > 0 ? N * e0 : Math.abs(q.M) * 1e6, r = colRay(sec, lw, N, M, 0), Q = Math.abs(q.Q) * 1e3;
      const qsw = sw.Rsw * 2 * area(i.dh) / i.sh, S = shearCheck({ Q, b: tw, h0, Rbt, qsw: qsw >= 0.25 * Rbt * tw ? qsw : 0 });
      return { ...q, idx, Md: M, e0, cap: r, util: r.util, S, us: Math.max(S.ratio, Q / (0.3 * Rb * tw * h0)), Qbt: 0.3 * Rb * tw * h0 };
    });
    let g = res[0], gs = res[0]; for (const r of res) { if (r.util > g.util) g = r; if (r.us > gs.us) gs = r; } const v = i.sel != null && res[i.sel] ? res[i.sel] : g;
    R.h('Tiết diện và cốt thép', 'TCVN 5574:2018, Bảng 7, 13').f(`Vách ${f(tw)} × ${f(lw)} mm; ${s_('R', 'b')} = ${f(Rb, 2)}, ${s_('R', 's')} = ${st.Rs}, ${s_('R', 'sc')} = ${st.Rsc} MPa`)
      .f(`Vùng biên ${s_('l', 'c')} = ${f(lc)} mm, ${2 * rows}Ø${i.db} mỗi đầu, ${s_('ρ', 'b')} = ${f(100 * Asb / (tw * lc))} %; phần bụng 2 lớp Ø${i.dv}a${f(i.sv)}; tổng ${s_('A', 's')} = ${f(As, 0)} mm², <i>μ</i> = ${f(100 * As / Ac)} %`)
      .h(`Nén uốn trong mặt phẳng, tổ hợp ${v.idx + 1}`, '8.1.2.7 (mô hình biến dạng phi tuyến)')
      .f(`<i>N</i> = ${f(v.N, 0)} kN, <i>M</i> = ${f(v.M, 0)} kNm; ${s_('e', '0')} = max(<i>M</i>/<i>N</i>; ${s_('e', 'a')}) = ${f(v.e0, 0)} mm, ${s_('e', 'a')} = ${f(ea, 0)} mm → ${s_('M', 'tt')} = ${f(v.Md / 1e6, 0)} kNm`)
      .f(`Điểm giới hạn cùng độ lệch tâm: ${s_('N', 'u')} = ${f(v.cap.N / 1e3, 0)} kN, ${s_('M', 'u')} = ${f(v.cap.Mx / 1e6, 0)} kNm → hệ số <b>${f(v.util, 3)}</b>`)
      .n('Uốn dọc trong mặt phẳng không kể thêm (vách ngắn theo phương này); hiệu ứng P-Δ toàn nhà phải có sẵn trong nội lực.');
    R.check('Nén uốn trong mặt phẳng', g.util, `tổ hợp ${g.idx + 1}: N = ${f(g.N, 0)} kN, M = ${f(g.M, 0)} kNm`);
    // ngoài mặt phẳng: nén đúng tâm với φ, Bảng 16
    const r0 = l0 / tw, phi = interp(r0, [6, 10, 15, 20], [0.92, 0.9, 0.83, 0.7]), Nu = phi * (Rb * Ac + st.Rsc * As), Nmax = Math.max(0, ...i.combos.map(q => q.N)) * 1e3;
    R.h('Nén ngoài mặt phẳng', '8.1.2.4, Bảng 16').f(`${s_('l', '0')}/<i>b</i> = ${f(i.psi)} × ${f(L)}/${f(tw)} = ${f(r0, 1)} → <i>φ</i> = ${f(phi, 3)}; ${s_('N', 'u')} = <i>φ</i>(${s_('R', 'b')}<i>A</i> + ${s_('R', 'sc')}${s_('A', 's')}) = <b>${f(Nu / 1e3, 0)} kN</b>`);
    R.check('Nén ngoài mặt phẳng', Nmax / Nu, `N = ${f(Nmax / 1e3, 0)} / ${f(Nu / 1e3, 0)} kN`); R.check('Độ mảnh ngoài mặt phẳng', r0 / 20, `l0/b = ${f(r0, 1)} ≤ 20`);
    R.h(`Lực cắt, tổ hợp ${gs.idx + 1}`, '8.1.3.2, 8.1.3.3').f(`${s_('h', '0')} = ${f(h0, 0)} mm; dải nén nghiêng 0,3${s_('R', 'b')}<i>b</i>${s_('h', '0')} = ${f(gs.Qbt / 1e3, 0)} kN`)
      .f(`Thép ngang 2 lớp Ø${i.dh}a${f(i.sh)}, <i>C</i> = ${f(gs.S.C, 0)} mm: ${s_('Q', 'b')} + ${s_('Q', 'sw')} = ${f(gs.S.Qb / 1e3, 0)} + ${f(gs.S.Qs / 1e3, 0)} = <b>${f((gs.S.Qb + gs.S.Qs) / 1e3, 0)} kN</b>`);
    R.check('Dải nén nghiêng', Math.abs(gs.Q) * 1e3 / gs.Qbt, `Q = ${f(Math.abs(gs.Q), 0)} / ${f(gs.Qbt / 1e3, 0)} kN`); R.check('Cắt tiết diện nghiêng', gs.S.ratio, `Q = ${f(Math.abs(gs.Q), 0)} / ${f((gs.S.Qb + gs.S.Qs) / 1e3, 0)} kN`);
    const sv = Math.min(2 * tw, 400), rh = 2 * area(i.dh) / (tw * i.sh), rv = 2 * area(i.dv) / (tw * i.sv);
    R.h('Cấu tạo', '10.3.3, 10.3.4').f(`Bước thép đứng ≤ min(2<i>b</i>; 400) = ${f(sv)} mm; bước thép ngang ≤ 400 mm; ${s_('ρ', 'v')} = ${f(100 * rv)} %, ${s_('ρ', 'h')} = ${f(100 * rh)} %`);
    R.check('Bước thép đứng', i.sv / sv, `${f(i.sv)} / ${f(sv)} mm`); R.check('Bước thép ngang', i.sh / 400, `${f(i.sh)} / 400 mm`); R.check('Hàm lượng thép đứng', 0.002 / rv, `${f(100 * rv, 3)} % ≥ 0,2 % (hai mặt)`); R.check('Hàm lượng thép ngang', 0.002 / rh, `${f(100 * rh, 3)} % ≥ 0,2 % (hai mặt)`);
    if (i.eq === 'yes') {
      const Ned = Nmax, nd = Ned / (Rb * Ac), H = i.Hw * 1000, hcr0 = Math.max(lw, H / 6), hcr = Math.min(hcr0, 2 * lw, i.ns <= 6 ? L : 2 * L), lcm = Math.max(0.15 * lw, 1.5 * tw), wide = lc > Math.max(2 * tw, 0.2 * lw), tmin = Math.max(200, L / (wide ? 10 : 15));
      R.h('Vách kháng chấn, cấp dẻo trung bình', 'TCVN 9386, 5.4.3.4').f(`${s_('ν', 'd')} = ${s_('N', 'Ed')}/(${s_('A', 'c')}${s_('f', 'cd')}) = ${f(Ned / 1e3, 0)}×10³/(${f(Ac, 0)} × ${f(Rb, 2)}) = <b>${f(nd, 3)}</b> ≤ 0,4`)
        .f(`Vùng tới hạn ${s_('h', 'cr')} = max(${s_('l', 'w')}; ${s_('h', 'w')}/6) = ${f(hcr0, 0)} → lấy <b>${f(hcr, 0)} mm</b> (≤ 2${s_('l', 'w')}; ≤ ${i.ns <= 6 ? '' : '2'}${s_('h', 's')})`)
        .f(`${s_('l', 'c')} ≥ max(0,15${s_('l', 'w')}; 1,5${s_('b', 'w')}) = ${f(lcm, 0)} mm; bề dày vùng biên ≥ max(200; ${s_('h', 's')}/${wide ? 10 : 15}) = ${f(tmin, 0)} mm; ${s_('ρ', 'b')} ≥ 0,5 %`)
        .f(`Đai kín vùng biên trong ${s_('h', 'cr')}: Ø ≥ 6, bước ≤ min(${s_('b', '0')}/2; 175; 8${s_('d', 'bL')}) = ${f(Math.min((tw - 2 * i.c) / 2, 175, 8 * i.db), 0)} mm`);
      R.check('Lực dọc quy đổi νd', nd / 0.4, `${f(nd, 3)} / 0,4`); R.check('Chiều dài vùng biên', lcm / lc, `${f(lc)} ≥ ${f(lcm, 0)} mm`); R.check('Bề dày vùng biên', tmin / tw, `${f(tw)} ≥ ${f(tmin, 0)} mm`); R.check('Thép vùng biên', 0.005 * tw * lc / Asb, `${f(100 * Asb / (tw * lc))} % ≥ 0,5 %`);
      R.warn('Vách kháng chấn: lực cắt nhập vào phải là lực đã nhân hệ số khuếch đại 1,5 và mô men lấy theo đường bao (TCVN 9386, 5.4.2.4). νd ở đây dùng N lớn nhất trong bảng; đúng ra dùng N của tổ hợp động đất.');
    }
    // đường tương tác
    const N0 = Rb * Ac / 2, M0 = N0 * lw / 4; R.out.curve = []; for (let t = -88; t <= 89.9; t += 3.5) { const T = Math.tan(t * PI / 180), q = colRay(sec, lw, T * N0, M0, 0); R.out.curve.push([q.M / 1e6, q.N / 1e3]); }
    R.out.curve.push([0, colRay(sec, lw, 1e6, 0, 0).N / 1e3]); R.out.curve.unshift([0, -st.Rs * As / 1e3]);
    Object.assign(R.out, { bars, As, res, view: v.idx, pts: res.map(r => [r.Md / 1e6, r.N]), Nu: Nu / 1e3 }); R.sum = [`Biên ${2 * rows}Ø${i.db}, bụng Ø${i.dv}a${f(i.sv)}`, `Tổ hợp ${g.idx + 1} nguy hiểm nhất`, `Thép ngang Ø${i.dh}a${f(i.sh)}`]; return R;
  }
  return Object.assign(KC, { wall });
});
