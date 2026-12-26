/* Tổ hợp nội lực (TCVN 2737:2023, mục 6) và tải trọng động đất theo phương pháp tĩnh lực ngang tương đương (TCVN 9386) */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else make(root.KC);
})(typeof self !== 'undefined' ? self : this, function (KC) {
  'use strict';
  const { Report, fmt: f, s_, CONC } = KC;

  /* ================= TỔ HỢP NỘI LỰC ================= */
  const CASE = { G: 'Tĩnh tải', L: 'Dài hạn', Q: 'Hoạt tải', W: 'Gió', E: 'Động đất' }, KEYS = ['N', 'Mx', 'My', 'Q'];
  // Mọi tập con của a
  const subsets = a => a.reduce((r, x) => r.concat(r.map(s => [...s, x])), [[]]);
  // Các cách gán hệ số ψ: mỗi tải lần lượt là chủ đạo, tải thứ hai, còn lại dùng hệ số cuối
  function lead(set, psi) {
    if (set.length < 2) return [set.map(c => [c, psi[0]])];
    const out = [], n = set.length;
    for (let a = 0; a < n; a++) {
      if (n === 1 || psi[1] === psi[2]) { out.push(set.map((c, k) => [c, k === a ? psi[0] : psi[1]])); continue; }
      for (let b = 0; b < n; b++) if (b !== a) out.push(set.map((c, k) => [c, k === a ? psi[0] : k === b ? psi[1] : psi[2]]));
    }
    return out;
  }
  // cases: [{name, type, N, Mx, My, Q, gf}] giá trị tiêu chuẩn. Trả về danh sách tổ hợp tính toán, tiêu chuẩn
  function combos(cases, { gn = 1, fav = true, sign = true, psi2 = 0.3 } = {}) {
    const by = t => cases.filter(c => c.type === t), G = by('G'), Ls = by('L'), Qs = by('Q'), Ws = by('W'), Es = by('E');
    const res = new Map(), sls = new Map();
    const add = (map, kind, terms) => {
      const v = { kind, terms }; for (const k of KEYS) v[k] = terms.reduce((s, [c, x]) => s + c[k] * x, 0);
      const key = KEYS.map(k => v[k].toFixed(3)).join('|'); if (!map.has(key)) map.set(key, v);
    };
    const Wo = [[]]; for (const w of Ws) { Wo.push([[w, 1]]); if (sign) Wo.push([[w, -1]]); }
    for (const L of subsets(Ls)) for (const Q of subsets(Qs)) for (const w of Wo) {
      const T = [...Q.map(c => ({ c, s: 1 })), ...w.map(([c, s]) => ({ c, s }))];
      for (const lt of lead(L, [1, 0.95, 0.95])) for (const st of lead(T, [1, 0.9, 0.7])) {
        const tail = g => [...lt.map(([c, p]) => [c, p * (g ? c.gf : 1)]), ...st.map(([o, p]) => [o.c, o.s * p * (g ? o.c.gf : 1)])];
        const go = gk => add(res, 'CB', [...G.map(c => [c, gk(c)]), ...tail(true)].map(([c, x]) => [c, x * gn]));
        go(c => c.gf); if (fav) go(() => 0.9);
        add(sls, 'TC', [...G.map(c => [c, 1]), ...tail(false)]);
      }
    }
    // Động đất (TCVN 9386, 3.2.4): G + ψ2·Q ± E; hai phương ngang 1,0 và 0,3 (4.3.3.5.1)
    Es.forEach((e, k) => {
      const others = Es.filter((_, j) => j !== k), ss = sign ? [1, -1] : [1];
      for (const s of ss) {
        let rest = [[]]; for (const o of others) rest = rest.flatMap(r => ss.map(q => [...r, [o, 0.3 * q]]));
        for (const r of rest) for (const q of Qs.length ? [psi2, 0] : [0]) add(res, 'ĐĐ', [...G, ...Ls].map(c => [c, 1]).concat(q ? Qs.map(c => [c, q]) : [], [[e, s]], r));
      }
    });
    return { uls: [...res.values()], sls: [...sls.values()] };
  }
  const formula = v => v.terms.filter(t => Math.abs(t[1]) > 1e-9).map(([c, x], k) => `${x < 0 ? '−' : k ? '+' : ''}${f(Math.abs(x), 3)}${c.name}`).join(' ');

  function combine(i) {
    const R = new Report(), cs = i.cases;
    const nT = cs.filter(c => c.type !== 'G').length;
    if (!cs.some(c => c.type === 'G')) R.warn('Chưa có trường hợp tĩnh tải.');
    if (nT > 9) { R.warn('Quá 9 trường hợp tạm thời: hãy gộp bớt để số tổ hợp không quá lớn.'); R.info = true; R.sum = ['0 tổ hợp']; return R; }
    const { uls, sls } = combos(cs, { gn: i.gn, fav: i.fav === 'yes', sign: i.sign === 'yes', psi2: i.psi2 });
    const pick = (a, key, sg) => a.reduce((m, v) => m == null || sg * v[key] > sg * m[key] + 1e-9 ? v : m, null);
    const env = [['Nmax', 'N', 1], ['Nmin', 'N', -1], ['Mx,max', 'Mx', 1], ['Mx,min', 'Mx', -1], ['My,max', 'My', 1], ['My,min', 'My', -1], ['Qmax', 'Q', 1], ['Qmin', 'Q', -1]]
      .map(([t, k, sg]) => ({ t, k, u: pick(uls, k, sg), s: pick(sls, k, sg) }));
    R.h('Hệ số tổ hợp', 'TCVN 2737:2023, 6.3–6.5')
      .f(`Tổ hợp cơ bản: ${s_('C', 'm')} = ${s_('γ', 'n')}(Σ${s_('γ', 'f')}${s_('G', 'k')} + Σ${s_('ψ', 'L')}${s_('γ', 'f')}${s_('Q', 'L')} + Σ${s_('ψ', 't')}${s_('γ', 'f')}${s_('Q', 't')}); ${s_('γ', 'n')} = ${f(i.gn)}`)
      .f(`${s_('ψ', 'L')} = 1,0; 0,95; … và ${s_('ψ', 't')} = 1,0 (chủ đạo); 0,9 (thứ hai); 0,7 (còn lại). Mỗi tải ngắn hạn lần lượt được coi là chủ đạo.`)
      .n(`Gió: mỗi tổ hợp chỉ lấy một hướng${i.sign === 'yes' ? ', xét cả hai chiều ±' : ''}. ${i.fav === 'yes' ? 'Có xét tĩnh tải có lợi với γf = 0,9.' : ''}`);
    if (cs.some(c => c.type === 'E')) R.h('Tổ hợp động đất', 'TCVN 9386, 3.2.4 và 4.3.3.5.1').f(`${s_('E', 'd')} = Σ${s_('G', 'k')} + ${f(i.psi2)}Σ${s_('Q', 'k')} ± (${s_('E', 'x')} ± 0,3${s_('E', 'y')})`);
    R.h('Các tổ hợp bất lợi', `${uls.length} tổ hợp tính toán, ${sls.length} tổ hợp tiêu chuẩn`);
    for (const e of env) R.f(`${e.t.replace(/^(\w)(.*)$/, (_, a, b) => s_(a, b))} = <b>${f(e.u[e.k], 1)}</b> ← ${KC.esc ? KC.esc(formula(e.u)) : formula(e.u)}`);
    Object.assign(R.out, { uls, sls, env, formula }); R.info = true;
    const M = env.slice(2, 4).reduce((a, b) => Math.abs(a.u.Mx) >= Math.abs(b.u.Mx) ? a : b).u, q = env.slice(6).reduce((a, b) => Math.abs(a.u.Q) >= Math.abs(b.u.Q) ? a : b).u;
    R.sum = [`${uls.length} tổ hợp`, `N từ ${f(env[1].u.N, 0)} đến ${f(env[0].u.N, 0)} kN`, `|Mx| lớn nhất ${f(Math.abs(M.Mx), 1)} kNm`, `|Q| lớn nhất ${f(Math.abs(q.Q), 1)} kN`];
    return R;
  }

  /* ================= ĐỘNG ĐẤT ================= */
  // [S, TB, TC, TD] theo loại nền. Phổ 1: Bảng 3.2; phổ 2: Bảng 3.3 (TCVN 9386-1, bản mới)
  const SPEC = {
    1: { A: [1, 0.15, 0.4, 2], B: [1.2, 0.15, 0.5, 2], C: [1.15, 0.2, 0.6, 2], D: [1.35, 0.2, 0.8, 2], E: [1.4, 0.15, 0.5, 2] },
    2: { A: [1, 0.05, 0.25, 1.2], B: [1.35, 0.05, 0.25, 1.2], C: [1.5, 0.1, 0.25, 1.2], D: [1.8, 0.1, 0.3, 1.2], E: [1.6, 0.05, 0.25, 1.2] }
  };
  // Phổ thiết kế (3.13)–(3.16); trả về Sd/g khi ag tính theo g. β = 0,2
  function sdT(T, ag, [S, TB, TC, TD], q) {
    const p = 2.5 / q, lo = 0.2 * ag;
    if (T <= TB) return ag * S * (2 / 3 + T / TB * (p - 2 / 3));
    if (T <= TC) return ag * S * p;
    if (T <= TD) return Math.max(ag * S * p * TC / T, lo);
    return Math.max(ag * S * p * TC * TD / (T * T), lo);
  }
  // Bản đồ dạng phổ: loại 1 cho miền Bắc, miền Trung đến Phú Yên, Gia Lai, Kon Tum; còn lại loại 2
  const S2 = ['Đắk Lắk', 'Đắc Lắc', 'Đăk Lăk', 'Đắk Nông', 'Đắc Nông', 'Đăk Nông', 'Khánh Hòa', 'Khánh Hoà', 'Lâm Đồng', 'Bình Thuận', 'Ninh Thuận', 'Đồng Nai', 'Bà Rịa', 'Bình Dương', 'Bình Phước', 'Hồ Chí Minh', 'Tây Ninh', 'Long An', 'Tiền Giang', 'Bến Tre', 'Trà Vinh', 'Vĩnh Long', 'Đồng Tháp', 'An Giang', 'Kiên Giang', 'Cần Thơ', 'Hậu Giang', 'Sóc Trăng', 'Bạc Liêu', 'Cà Mau'];
  const specOf = t => S2.some(q => t.includes(q)) ? '2' : '1';
  function seismic(i) {
    const R = new Report(), sp = SPEC[i.spec][i.soil], [S, TB, TC, TD] = sp, ag = i.gI * i.agR, lv = i.levels, n = lv.length;
    let z = 0; const st = lv.map((l, k) => { z += l.h; return { j: k + 1, z, W: l.G + i.psi * l.Q, h: l.h }; }), H = z, Wt = st.reduce((s, l) => s + l.W, 0);
    const T1 = i.T1 > 0 ? i.T1 : i.ct * H ** 0.75, Sd = sdT(T1, ag, sp, i.q), lam = T1 <= 2 * TC && n > 2 ? 0.85 : 1, Fb = Sd * Wt * lam, sz = st.reduce((s, l) => s + l.z * l.W, 0);
    let V = 0, M = 0; for (const l of st) { l.F = Fb * l.z * l.W / sz; M += l.F * l.z; } for (let k = n - 1; k >= 0; k--) st[k].V = V += st[k].F;
    R.h('Gia tốc nền thiết kế', 'TCVN 9386, 3.2.1').f(`${s_('a', 'g')} = ${s_('γ', 'I')}${s_('a', 'gR')} = ${f(i.gI)} × ${f(i.agR, 4)}<i>g</i> = <b>${f(ag, 4)}<i>g</i></b> → ${ag >= 0.08 ? 'động đất mạnh, phải tính toán và cấu tạo kháng chấn' : ag >= 0.04 ? 'động đất yếu, áp dụng giải pháp kháng chấn giảm nhẹ' : 'động đất rất yếu, không cần thiết kế kháng chấn'}`)
      .h('Phổ thiết kế', '3.2.2.5').f(`Phổ loại ${i.spec}, nền ${i.soil}: <i>S</i> = ${f(S)}; ${s_('T', 'B')} = ${f(TB)}; ${s_('T', 'C')} = ${f(TC)}; ${s_('T', 'D')} = ${f(TD)} s; <i>q</i> = ${f(i.q)}; <i>β</i> = 0,2`)
      .f(i.T1 > 0 ? `${s_('T', '1')} = ${f(T1, 3)} s (nhập tay)` : `${s_('T', '1')} = ${s_('C', 't')}<i>H</i><sup>3/4</sup> = ${f(i.ct, 3)} × ${f(H)}<sup>3/4</sup> = <b>${f(T1, 3)} s</b>`)
      .f(`${T1 <= TB ? `${s_('T', '1')} ≤ ${s_('T', 'B')}` : T1 <= TC ? `${s_('T', 'B')} < ${s_('T', '1')} ≤ ${s_('T', 'C')}` : T1 <= TD ? `${s_('T', 'C')} < ${s_('T', '1')} ≤ ${s_('T', 'D')}` : `${s_('T', '1')} > ${s_('T', 'D')}`} → ${s_('S', 'd')}(${s_('T', '1')}) = <b>${f(Sd, 4)}<i>g</i></b>`)
      .h('Lực cắt đáy', '4.3.3.2.2').f(`<i>W</i> = Σ(<i>G</i> + ${s_('ψ', 'E')}<i>Q</i>) = ${f(Wt, 0)} kN, ${s_('ψ', 'E')} = ${f(i.psi)}; <i>λ</i> = ${f(lam)}`)
      .f(`${s_('F', 'b')} = ${s_('S', 'd')}·<i>m</i>·<i>λ</i> = ${f(Sd, 4)} × ${f(Wt, 0)} × ${f(lam)} = <b>${f(Fb, 0)} kN</b> (${f(Fb / Wt * 100)} % trọng lượng)`)
      .h('Phân bố lên các tầng', '4.3.3.2.3').f(`${s_('F', 'i')} = ${s_('F', 'b')}${s_('z', 'i')}${s_('m', 'i')}/Σ${s_('z', 'j')}${s_('m', 'j')}; mô men lật tại chân <b>${f(M, 0)} kNm</b>`)
      .n('Xoắn ngẫu nhiên: nhân lực của khung, vách với δ = 1 + 0,6x/Le (x: khoảng cách đến tâm nhà); khung biên của nhà đối xứng nhân 1,3.');
    R.check('Phạm vi phương pháp tĩnh', T1 / Math.min(4 * TC, 2), `T1 = ${f(T1, 2)} ≤ min(4TC; 2 s) = ${f(Math.min(4 * TC, 2))} s`);
    if (i.T1 <= 0 && H > 40) R.warn('Nhà cao trên 40 m: công thức T1 = Ct·H^3/4 không áp dụng, hãy nhập T1 từ phân tích dao động.');
    if (T1 > Math.min(4 * TC, 2)) R.warn('Ngoài phạm vi phương pháp tĩnh lực ngang tương đương: dùng phương pháp phổ phản ứng dạng dao động.');
    R.warn('Chỉ dùng cho nhà đều đặn theo mặt đứng. agR lấy theo quy chuẩn số liệu tự nhiên hiện hành (QCVN 02) cho địa điểm xây dựng.');
    Object.assign(R.out, { st, H, T1, Sd, Fb, Wt, M, ag, sp, lam }); R.sum = [`Lực cắt đáy ${f(Fb, 0)} kN`, `T1 = ${f(T1, 2)} s, Sd = ${f(Sd, 4)}g`, `ag = ${f(ag, 4)}g`];
    R.info = R.ok; return R;
  }
  return Object.assign(KC, { CASE, combos, formula, combine, SPEC, sdT, specOf, seismic });
});
