/* Kết cấu thép: dầm, cột chữ I đối xứng, liên kết bu lông và đường hàn góc.
   Theo hệ công thức TCVN 5575:2024 (biên soạn trên cơ sở SP 16.13330.2017; số công thức ghi trong ngoặc là của SP 16). N, mm, MPa. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else make(root.KC);
})(typeof self !== 'undefined' ? self : this, function (KC) {
  'use strict';
  const { Report, fmt: f, s_, clamp, interp } = KC, E = 206000, PI = Math.PI;

  // [chiều dày tối đa, giới hạn chảy, giới hạn bền]
  const GRADE = {
    'CCT34': [[20, 220, 340], [40, 210, 340]], 'CCT38': [[20, 240, 380], [40, 230, 380]],
    'SS400': [[16, 245, 400], [40, 235, 400]], 'Q235': [[16, 235, 370], [40, 225, 370]], 'Q345': [[16, 345, 470], [40, 335, 470]], 'Q355': [[16, 355, 470], [40, 345, 470]],
    'S235': [[16, 235, 360], [40, 225, 360]], 'S275': [[16, 275, 410], [40, 265, 410]], 'S355': [[16, 355, 470], [40, 345, 470]],
    'SM490': [[16, 325, 490], [40, 315, 490]], 'A36': [[200, 250, 400]], 'A572 Gr50': [[100, 345, 450]]
  };
  const ryn = (g, t) => { const r = GRADE[g].find(q => t <= q[0]) || GRADE[g][GRADE[g].length - 1]; return { Ryn: r[1], Run: r[2] }; };
  // Thép hình cán chữ I, H thông dụng: h, b, tw, tf
  const PROF = Object.fromEntries(['150x75x5x7', '200x100x5.5x8', '250x125x6x9', '300x150x6.5x9', '350x175x7x11', '400x200x8x13', '450x200x9x14', '500x200x10x16', '600x200x11x17', '700x300x13x24', '800x300x14x26', '900x300x16x28',
    '194x150x6x9', '244x175x7x11', '294x200x8x12', '340x250x9x14', '390x300x10x16', '440x300x11x18', '488x300x11x18', '588x300x12x20',
    '100x100x6x8', '125x125x6.5x9', '150x150x7x10', '200x200x8x12', '250x250x9x14', '300x300x10x15', '350x350x12x19', '400x400x13x21'].map(k => [k, k.split('x').map(Number)]));

  // Đặc trưng tiết diện (bỏ qua góc lượn, thiên về an toàn)
  function iSec(h, b, tw, tf) {
    const hw = h - 2 * tf, A = 2 * b * tf + hw * tw, Ix = (b * h ** 3 - (b - tw) * hw ** 3) / 12, Iy = 2 * tf * b ** 3 / 12 + hw * tw ** 3 / 12, Sf = b * tf * (h - tf) / 2;
    return { h, b, tw, tf, hw, A, Ix, Iy, Wx: 2 * Ix / h, Wy: 2 * Iy / b, ix: Math.sqrt(Ix / A), iy: Math.sqrt(Iy / A), Sf, S: Sf + tw * hw * hw / 8, It: 1.29 / 3 * (2 * b * tf ** 3 + hw * tw ** 3), Afw: b * tf / (hw * tw) };
  }
  const PHI = { a: [0.03, 0.06, 3.8], b: [0.04, 0.09, 4.4], c: [0.04, 0.14, 5.8] };
  // Hệ số ổn định nén đúng tâm (8), (9)
  function phiC(lb, k) {
    const [al, be, lim] = PHI[k]; if (lb < 0.6 && k !== 'c' || lb < 0.4) return 1;
    const d = 9.87 * (1 - al + be * lb) + lb * lb, p = 0.5 * (d - Math.sqrt(d * d - 39.48 * lb * lb)) / (lb * lb);
    return Math.min(1, lb > lim ? Math.min(p, 7.6 / (lb * lb)) : p);
  }
  // Bảng Д.3: φe (×1000) theo λ̄ và mef
  const ME = [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 8, 9, 10, 12, 14, 17, 20];
  const LE = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 8, 9];
  const FE = [
    [967, 922, 850, 782, 722, 669, 620, 577, 538, 469, 417, 370, 337, 307, 280, 260, 237, 222, 210, 183, 164, 150, 125, 106, 90, 77],
    [925, 854, 778, 711, 653, 600, 563, 520, 484, 427, 382, 341, 307, 283, 259, 240, 225, 209, 196, 175, 157, 142, 121, 103, 86, 74],
    [875, 804, 716, 647, 593, 548, 507, 470, 439, 388, 347, 312, 283, 262, 240, 223, 207, 195, 182, 163, 148, 134, 114, 99, 82, 70],
    [813, 742, 653, 587, 536, 496, 457, 425, 397, 352, 315, 286, 260, 240, 222, 206, 193, 182, 170, 153, 138, 125, 107, 94, 79, 67],
    [742, 672, 587, 526, 480, 442, 410, 383, 357, 317, 287, 262, 238, 220, 204, 190, 178, 168, 158, 144, 130, 118, 101, 90, 76, 65],
    [667, 597, 520, 465, 425, 395, 365, 342, 320, 287, 260, 238, 217, 202, 187, 175, 166, 156, 147, 135, 123, 112, 97, 86, 73, 63],
    [587, 522, 455, 408, 375, 350, 325, 303, 287, 258, 233, 216, 198, 183, 172, 162, 153, 145, 137, 125, 115, 106, 92, 82, 69, 60],
    [505, 447, 394, 356, 330, 309, 289, 270, 256, 232, 212, 197, 181, 168, 158, 149, 140, 135, 127, 118, 108, 98, 88, 78, 66, 57],
    [418, 382, 342, 310, 288, 272, 257, 242, 229, 208, 192, 178, 165, 155, 146, 137, 130, 125, 118, 110, 101, 93, 83, 75, 64, 55],
    [354, 326, 295, 273, 253, 239, 225, 215, 205, 188, 175, 162, 150, 143, 135, 126, 120, 117, 111, 103, 95, 88, 79, 72, 62, 53],
    [302, 280, 256, 240, 224, 212, 200, 192, 184, 170, 158, 148, 138, 132, 124, 117, 112, 108, 104, 95, 89, 84, 75, 69, 60, 51],
    [258, 244, 223, 210, 198, 190, 178, 172, 166, 153, 145, 137, 128, 120, 115, 109, 104, 100], [223, 213, 196, 185, 176, 170, 160, 155, 149, 140, 132, 125, 117, 112, 106, 101, 97, 94],
    [194, 186, 173, 163, 157, 152, 145, 141, 136, 127, 121, 115, 108, 102, 98, 94, 91, 87], [152, 146, 138, 133, 128, 121, 117, 115, 113, 106, 100, 95, 91, 87, 83, 81, 78, 76], [122, 117, 112, 107, 103, 100, 98, 96, 93]];
  function phiE(lb, mef, phi) { // không lớn hơn φ
    const m = clamp(mef, 0.1, 20), l = clamp(lb, 0.5, 9), row = r => interp(m, ME.slice(0, r.length), r), k = Math.min(LE.length - 2, Math.max(0, LE.findIndex(x => l <= x) - 1));
    const a = row(FE[k]), b = row(FE[k + 1]); return Math.min(phi, (a + (b - a) * (l - LE[k]) / (LE[k + 1] - LE[k])) / 1000);
  }
  // Bảng Д.2, loại 5: ảnh hưởng hình dạng tiết diện chữ I uốn trong mặt phẳng bụng
  function etaI(r, m, lb) {
    const l = Math.min(lb, 5), big = lb > 5;
    const v = [0.25, 0.5, 1].map((k, j) => m <= 5 && !big ? [(1.45 - 0.05 * m) - 0.01 * (5 - m) * l, (1.75 - 0.1 * m) - 0.02 * (5 - m) * l, (1.9 - 0.1 * m) - 0.02 * (6 - m) * l][j] : [1.2, 1.25, big ? 1.3 : 1.4 - 0.02 * l][j]);
    return interp(r, [0.25, 0.5, 1], v);
  }
  // φb của dầm chữ I hai trục đối xứng, Phụ lục Ж. load: 'q' phân bố, 'P' tập trung giữa nhịp; top: tải đặt cánh nén; nr: 0, 1 (giữa nhịp), 2 (từ hai điểm cố kết)
  function phiB(s, lef, Ry, { load = 'q', top = true, nr = 0, welded = true } = {}) {
    const h = welded ? s.h - s.tf : s.h;
    const al = welded ? 8 * (lef * s.tf / (h * s.b)) ** 2 * (1 + 0.5 * h * s.tw ** 3 / (s.b * s.tf ** 3)) : 1.54 * s.It / s.Iy * (lef / h) ** 2, a = clamp(al, 0.1, 400), lo = a <= 40;
    const p1 = lo ? 2.25 + 0.07 * a : 3.6 + 0.04 * a - 3.5e-5 * a * a;
    let psi = p1;
    if (nr === 0) psi = load === 'P' ? (top ? (lo ? 1.75 + 0.09 * a : 3.3 + 0.053 * a - 4.5e-5 * a * a) : (lo ? 5.05 + 0.09 * a : 6.6 + 0.053 * a - 4.5e-5 * a * a))
      : (top ? (lo ? 1.6 + 0.08 * a : 3.15 + 0.04 * a - 2.7e-5 * a * a) : (lo ? 3.8 + 0.08 * a : 5.35 + 0.04 * a - 2.7e-5 * a * a));
    else if (nr === 1) psi = p1 * (load === 'P' ? 1.75 : top ? 1.14 : 1.3);
    const f1 = psi * s.Iy / s.Ix * (h / lef) ** 2 * E / Ry;
    return { al, psi, f1, fb: f1 <= 0.85 ? f1 : Math.min(1, 0.68 + 0.21 * f1) };
  }

  const secTxt = s => `<i>A</i> = ${f(s.A / 100, 1)} cm²; ${s_('I', 'x')} = ${f(s.Ix / 1e4, 0)} cm⁴; ${s_('W', 'x')} = ${f(s.Wx / 1e3, 0)} cm³; ${s_('I', 'y')} = ${f(s.Iy / 1e4, 0)} cm⁴; ${s_('i', 'x')} = ${f(s.ix, 1)}, ${s_('i', 'y')} = ${f(s.iy, 1)} mm`;
  function start(R, i) {
    const s = iSec(i.h, i.b, i.tw, i.tf), t = Math.max(i.tw, i.tf), g = i.grade === 'man' ? { Ryn: i.Ryn, Run: i.Run } : ryn(i.grade, t), Ry = g.Ryn / i.gM, Ru = g.Run / i.gM, Rs = 0.58 * Ry;
    R.h('Vật liệu và tiết diện', 'TCVN 5575:2024').f(`${s_('R', 'y')} = ${s_('R', 'yn')}/${s_('γ', 'm')} = ${f(g.Ryn)}/${f(i.gM, 3)} = <b>${f(Ry, 1)} MPa</b>; ${s_('R', 's')} = 0,58${s_('R', 'y')} = ${f(Rs, 1)} MPa; <i>E</i> = 2,06×10⁵ MPa; ${s_('γ', 'c')} = ${f(i.gc)}`)
      .f(`I ${f(i.h)}×${f(i.b)}×${f(i.tw)}×${f(i.tf)}: ${secTxt(s)}`);
    R.warn('Công thức và bảng tra theo SP 16.13330.2017 là cơ sở biên soạn TCVN 5575:2024; đối chiếu số điều khoản, hệ số với bản tiêu chuẩn Việt Nam trước khi phát hành.');
    return { s, Ry, Ru, Rs, ...g };
  }

  function steelBeam(i) {
    const R = new Report(), { s, Ry, Rs } = start(R, i), M = Math.abs(i.M) * 1e6, Q = Math.abs(i.Q) * 1e3, gc = i.gc, wel = i.make === 'w';
    const sg = M / s.Wx, ta = Q * s.S / (s.Ix * s.tw);
    R.h('Độ bền', '(41), (42), (44)').f(`<i>σ</i> = <i>M</i>/${s_('W', 'x')} = ${f(i.M)}×10⁶/${f(s.Wx, 0)} = <b>${f(sg, 1)} MPa</b>; <i>τ</i> = <i>QS</i>/(${s_('I', 'x')}${s_('t', 'w')}) = <b>${f(ta, 1)} MPa</b>`);
    R.check('Bền uốn', sg / (Ry * gc), `σ = ${f(sg, 1)} / ${f(Ry * gc, 1)} MPa`); R.check('Bền cắt', ta / (Rs * gc), `τ = ${f(ta, 1)} / ${f(Rs * gc, 1)} MPa`);
    const s1 = sg * s.hw / s.h, t1 = Q * s.Sf / (s.Ix * s.tw), eq = 0.87 * Math.sqrt(s1 * s1 + 3 * t1 * t1);
    R.f(`Mép bụng: ${s_('σ', '1')} = ${f(s1, 1)}, ${s_('τ', '1')} = ${f(t1, 1)} → 0,87√(${s_('σ', '1')}² + 3${s_('τ', '1')}²) = ${f(eq, 1)} MPa`); R.check('Ứng suất tương đương', eq / (Ry * gc), `${f(eq, 1)} / ${f(Ry * gc, 1)} MPa`);
    const L = i.L * 1000; let fb = null;
    if (i.brace === 'full') R.h('Ổn định tổng thể', '8.4.4').n('Cánh nén liên kết liên tục với bản sàn cứng: không cần kiểm tra.');
    else {
      const nr = Number(i.brace), lef = nr === 2 ? i.lef * 1000 : nr === 1 ? L / 2 : L; fb = phiB(s, lef, Ry, { load: i.load, top: i.at === 'top', nr, welded: wel });
      R.h('Ổn định tổng thể', '(69), Phụ lục Ж').f(`${s_('l', 'ef')} = ${f(lef)} mm; <i>α</i> = ${f(fb.al)}; <i>ψ</i> = ${f(fb.psi)}; ${s_('φ', '1')} = ${f(fb.f1, 3)} → ${s_('φ', 'b')} = <b>${f(fb.fb, 3)}</b>`)
        .f(`<i>M</i>/(${s_('φ', 'b')}${s_('W', 'x')}) = ${f(sg / fb.fb, 1)} MPa`); R.check('Ổn định tổng thể', sg / fb.fb / (Ry * gc), `${f(sg / fb.fb, 1)} / ${f(Ry * gc, 1)} MPa, φb = ${f(fb.fb, 3)}`);
      if (fb.al > 400 || fb.al < 0.1) R.warn('α ngoài khoảng 0,1 đến 400 của bảng tra.');
    }
    const k = Math.sqrt(Ry / E), bef = (s.b - s.tw) / 2, lf = bef / s.tf * k, luf = 0.5 * Math.sqrt(Ry / Math.min(Ry, Math.max(sg / gc, 0.25 * Ry))), lw = s.hw / s.tw * k;
    R.h('Ổn định cục bộ', '8.5.1, 8.5.18').f(`Cánh: ${s_('λ̄', 'f')} = (${f(bef, 1)}/${f(s.tf)})√(${s_('R', 'y')}/<i>E</i>) = ${f(lf, 3)} ≤ ${f(luf, 3)}`).f(`Bụng: ${s_('λ̄', 'w')} = (${f(s.hw)}/${f(s.tw)})√(${s_('R', 'y')}/<i>E</i>) = ${f(lw, 2)} ≤ 3,5; ${lw > 3.2 ? `> 3,2 nên đặt sườn ngang, bước ≤ ${f(2 * s.hw)} mm` : '≤ 3,2 nên không bắt buộc sườn ngang'}`);
    R.check('Ổn định cánh nén', lf / luf, `${f(lf, 3)} / ${f(luf, 3)}`); R.check('Ổn định bụng', lw / 3.5, `${f(lw, 2)} / 3,5`);
    if (lw > 3.2) R.warn('Bụng dầm cần sườn cứng ngang; tải tập trung không có sườn thì kiểm tra thêm ứng suất cục bộ.');
    const EI = E * s.Ix, Lm = L, fm = i.sch === 'ct' ? i.qn * Lm ** 4 / (8 * EI) + i.Pn * 1e3 * Lm ** 3 / (3 * EI) : 5 * i.qn * Lm ** 4 / (384 * EI) + i.Pn * 1e3 * Lm ** 3 / (48 * EI), lim = Lm / i.fu;
    R.h('Độ võng', 'TCVN 2737:2023, Phụ lục về độ võng').f(`${i.sch === 'ct' ? `<i>f</i> = <i>qL</i>⁴/8<i>EI</i> + <i>PL</i>³/3<i>EI</i>` : `<i>f</i> = 5<i>qL</i>⁴/384<i>EI</i> + <i>PL</i>³/48<i>EI</i>`} = <b>${f(fm, 1)} mm</b> ≤ <i>L</i>/${f(i.fu)} = ${f(lim, 1)} mm`); R.check('Độ võng', fm / lim, `${f(fm, 1)} / ${f(lim, 1)} mm`);
    Object.assign(R.out, { s, sg, ta, fb, fm }); R.sum = [`Tiết diện: I${f(i.h)}×${f(i.b)}×${f(i.tw)}×${f(i.tf)}, ${f(s.A * 0.00785, 1)} kg/m`, `σ = ${f(sg, 0)} MPa`, `f = ${f(fm, 1)} mm`]; return R;
  }

  function steelCol(i) {
    const R = new Report(), { s, Ry } = start(R, i), N = i.N * 1e3, M = Math.abs(i.M) * 1e6, gc = i.gc, wel = i.make === 'w', k = Math.sqrt(Ry / E);
    const lx = i.mx * i.L * 1000, ly = i.ly * 1000, lmx = lx / s.ix, lmy = ly / s.iy, bx = lmx * k, by = lmy * k, px = phiC(bx, !wel && i.h > 500 ? 'a' : 'b'), py = phiC(by, 'c');
    R.h('Độ mảnh', '10.2, 10.4').f(`${s_('l', 'x')} = ${f(i.mx)} × ${f(i.L * 1000)} = ${f(lx)} mm → ${s_('λ', 'x')} = ${f(lmx, 1)}, ${s_('λ̄', 'x')} = ${f(bx, 2)}, ${s_('φ', 'x')} = ${f(px, 3)}`).f(`${s_('l', 'y')} = ${f(ly)} mm → ${s_('λ', 'y')} = ${f(lmy, 1)}, ${s_('λ̄', 'y')} = ${f(by, 2)}, ${s_('φ', 'y')} = ${f(py, 3)}`);
    const sg = N / s.A + M / s.Wx; R.h('Độ bền', '(106)').f(`<i>N</i>/<i>A</i> + <i>M</i>/${s_('W', 'x')} = ${f(N / s.A, 1)} + ${f(M / s.Wx, 1)} = <b>${f(sg, 1)} MPa</b>`); R.check('Bền nén uốn', sg / (Ry * gc), `${f(sg, 1)} / ${f(Ry * gc, 1)} MPa`);
    const m = M / N * s.A / s.Wx, eta = etaI(s.Afw, Math.max(m, 0.1), bx), mef = eta * m, central = mef < 0.1;
    let use, name;
    if (mef > 20) { R.warn('mef > 20: kiểm tra như cấu kiện chịu uốn (mục Dầm thép).'); use = 0; }
    const pe = central ? px : phiE(bx, mef, px); use = N / (pe * s.A * Ry * gc); name = 'Ổn định trong mặt phẳng';
    R.h('Ổn định trong mặt phẳng uốn', '(109), (110), Bảng Д.2, Д.3').f(`<i>m</i> = <i>MA</i>/(<i>N</i>${s_('W', 'x')}) = ${f(m, 3)}; ${s_('A', 'f')}/${s_('A', 'w')} = ${f(s.Afw)} → <i>η</i> = ${f(eta, 3)}; ${s_('m', 'ef')} = ${f(mef, 3)}; ${s_('φ', 'e')} = <b>${f(pe, 3)}</b>`)
      .f(`<i>N</i>/(${s_('φ', 'e')}<i>A</i>) = ${f(N / (pe * s.A), 1)} MPa`); R.check(name, use, `${f(N / (pe * s.A), 1)} / ${f(Ry * gc, 1)} MPa`);
    // ngoài mặt phẳng: 9.2.4, 9.2.5, Bảng 21; mx theo mô men phần ba giữa, không nhỏ hơn nửa Mmax
    const mx = Math.max(i.kM, 0.5) * m, pc = phiC(3.14, 'c'), be = by <= 3.14 ? 1 : Math.sqrt(pc / py), al = q => q <= 1 ? 0.7 : 0.65 + 0.05 * q, c5 = q => Math.min(1, be / (1 + al(q) * q));
    const fb = phiB(s, ly, Ry, { nr: 2, welded: wel }).fb, c10 = q => 1 / (1 + q * py / fb); let c = mx <= 5 ? c5(mx) : mx >= 10 ? c10(mx) : c5(5) * (2 - 0.2 * mx) + c10(10) * (0.2 * mx - 1), cmax = null;
    if (by > 3.14) { const h = s.h - s.tf, rho = (s.Ix + s.Iy) / (s.A * h * h), mu = 2 + 0.156 * s.It * lmy ** 2 / (s.A * h * h), de = 4 * rho / mu; cmax = 2 / (1 + de + Math.sqrt((1 - de) ** 2 + 16 / mu * (i.kM * M / N / h) ** 2)); c = Math.min(c, cmax); }
    if (s.b / s.h < 0.3) c = Math.min(c, 0.3);
    R.h('Ổn định ngoài mặt phẳng uốn', '(111)–(114), Bảng 21').f(`${s_('m', 'x')} = ${f(mx, 3)} (mô men phần ba giữa nhịp); <i>β</i> = ${f(be, 3)}${cmax ? `; ${s_('c', 'max')} = ${f(cmax, 3)}` : ''} → <i>c</i> = <b>${f(c, 3)}</b>`).f(`<i>N</i>/(<i>c</i>${s_('φ', 'y')}<i>A</i>) = ${f(N / (c * py * s.A), 1)} MPa`);
    R.check('Ổn định ngoài mặt phẳng', N / (c * py * s.A * Ry * gc), `${f(N / (c * py * s.A), 1)} / ${f(Ry * gc, 1)} MPa`);
    const lmax = Math.max(lmx, lmy), a = clamp(Math.max(N / (Math.min(pe, c * py) * s.A * Ry * gc), 0.5), 0.5, 1), lu = 180 - 60 * a; R.check('Độ mảnh giới hạn', lmax / lu, `λ = ${f(lmax, 1)} / 180 − 60α = ${f(lu, 1)}`);
    // ổn định cục bộ
    const l8 = clamp(bx, 0.8, 4), lw = s.hw / s.tw * k, w0 = bx <= 2 ? 1.3 + 0.15 * bx * bx : Math.min(2.3, 1.2 + 0.35 * bx), w1 = bx < 2 ? 1.3 + 0.15 * bx * bx : Math.min(3.1, 1.2 + 0.35 * bx), luw = m <= 0 ? w0 : m < 1 ? w0 + (w1 - w0) * m : w1;
    const lf = (s.b - s.tw) / 2 / s.tf * k, uf0 = 0.36 + 0.1 * l8, luf = Math.max(0.3, uf0 - 0.01 * (1.5 + 0.7 * l8) * Math.min(m, 5));
    R.h('Ổn định cục bộ', '9.4, Bảng 9, 10, 22, 23').f(`Bụng: ${s_('λ̄', 'w')} = ${f(lw, 2)} ≤ ${f(luw, 2)}; cánh: ${s_('λ̄', 'f')} = ${f(lf, 3)} ≤ ${f(luf, 3)}`); R.check('Ổn định bụng', lw / luw, `${f(lw, 2)} / ${f(luw, 2)}`); R.check('Ổn định cánh', lf / luf, `${f(lf, 3)} / ${f(luf, 3)}`);
    if (lw >= 2.3) R.warn(`Bụng cột có λ̄w ≥ 2,3: đặt sườn ngang, bước 2,5 đến 3 lần hw.`);
    if (c * py <= pe && m >= 1) R.warn('Ổn định ngoài mặt phẳng khống chế: giới hạn độ mảnh bụng cần kiểm tra thêm theo công thức (127) với ứng suất thực tế.');
    Object.assign(R.out, { s, px, py, pe, c, m, mef, lmx, lmy }); R.sum = [`Tiết diện: I${f(i.h)}×${f(i.b)}×${f(i.tw)}×${f(i.tf)}, ${f(s.A * 0.00785, 1)} kg/m`, `λx = ${f(lmx, 0)}, λy = ${f(lmy, 0)}`]; return R;
  }

  /* ---------- Liên kết ---------- */
  const BOLT = { '4.6': [170, 160], '5.6': [210, 225], '5.8': [210, 210], '8.8': [332, 451], '10.9': [416, 561] }; // Rbs, Rbt
  const AB = { 16: [201, 157], 18: [254, 192], 20: [314, 245], 22: [380, 303], 24: [452, 353], 27: [572, 459], 30: [706, 561], 36: [1017, 816], 42: [1385, 1120], 48: [1809, 1472] };
  const WELD = { 'E42 (N42)': 180, 'E46 (N46)': 200, 'E50 (N50)': 215, 'E60': 240 };
  function joint(i) {
    const R = new Report(), g = ryn(i.grade, i.t), Run = g.Run, Ryn = g.Ryn, gc = i.gc, N = i.N * 1e3, Q = i.Q * 1e3, M = i.M * 1e6;
    R.warn('Công thức và cường độ theo SP 16.13330.2017 là cơ sở biên soạn TCVN 5575:2024; đối chiếu với bản tiêu chuẩn Việt Nam trước khi phát hành.');
    if (i.kind === 'weld') {
      const Rwf = WELD[i.we], Rwz = 0.45 * Run, bf = i.auto === 'yes' ? (i.kf <= 8 ? 0.9 : i.kf <= 12 ? 0.8 : 0.7) : 0.7, bz = i.auto === 'yes' ? 1.05 : 1, lw = i.lw - 10, n = i.sides;
      const mk = (be, Rw) => { const A = n * be * i.kf * lw, W = n * be * i.kf * lw * lw / 6; return { A, W, t: Math.hypot(Q / A, N / A + M / W), Rw }; }, a = mk(bf, Rwf), b = mk(bz, Rwz), m = a.t / a.Rw >= b.t / b.Rw ? a : b, wf = m === a;
      R.h('Đường hàn góc', '14.1.16–14.1.19').f(`${n} đường hàn dọc theo <i>Q</i>, ${s_('l', 'w')} = ${f(i.lw)} − 10 = ${f(lw)} mm, ${s_('k', 'f')} = ${f(i.kf)} mm; ${s_('β', 'f')}${s_('R', 'wf')} = ${f(bf)} × ${f(Rwf)} = ${f(bf * Rwf, 1)}; ${s_('β', 'z')}${s_('R', 'wz')} = ${f(bz)} × 0,45 × ${f(Run)} = ${f(bz * Rwz, 1)} MPa → kiểm tra theo ${wf ? 'kim loại đường hàn' : 'biên nóng chảy'}`)
        .f(`${s_('τ', 'Q')} = ${f(Q / m.A, 1)}; ${s_('σ', 'N')} = ${f(N / m.A, 1)}; ${s_('σ', 'M')} = ${f(M / m.W, 1)} → ứng suất tổng <b>${f(m.t, 1)} MPa</b> ≤ ${f(m.Rw * gc, 1)} MPa`);
      R.check('Bền đường hàn', m.t / (m.Rw * gc), `${f(m.t, 1)} / ${f(m.Rw * gc, 1)} MPa`);
      const tm = Math.max(i.t, i.t2), kmin = Ryn <= 285 ? interp(tm, [10, 11, 16, 17, 22, 23, 32, 33], [4, 4, 4, 5, 5, 6, 6, 7]) : interp(tm, [5, 6, 10, 11, 16, 17, 22, 23, 32, 33], [4, 5, 5, 6, 6, 8, 8, 10, 10, 12]), kmax = 1.2 * Math.min(i.t, i.t2);
      R.f(`Cấu tạo: ${s_('k', 'f,min')} = ${f(Math.ceil(kmin))} mm; ${s_('k', 'f,max')} = 1,2${s_('t', 'min')} = ${f(kmax, 1)} mm; ${s_('l', 'w')} ≥ max(4${s_('k', 'f')}; 40)`); R.check('Chiều cao hàn tối thiểu', Math.ceil(kmin) / i.kf, `kf = ${f(i.kf)} ≥ ${f(Math.ceil(kmin))} mm`); R.check('Chiều cao hàn tối đa', i.kf / kmax, `kf = ${f(i.kf)} ≤ ${f(kmax, 1)} mm`); R.check('Chiều dài hàn', Math.max(4 * i.kf, 40) / Math.max(lw, 1), `lw = ${f(lw)} ≥ ${f(Math.max(4 * i.kf, 40))} mm`);
      R.sum = [`${n} đường hàn kf = ${f(i.kf)} mm, dài ${f(i.lw)} mm`, `${f(m.t, 0)} MPa`]; Object.assign(R.out, { weld: { ...m, lw } }); return R;
    }
    const [Rbs, Rbt] = BOLT[i.cls], [A, An] = AB[i.d], d0 = i.d + (i.d >= 24 ? 3 : 2), n = i.nx * i.ny, P = [];
    for (let r = 0; r < i.ny; r++) for (let c = 0; c < i.nx; c++) P.push({ x: (c - (i.nx - 1) / 2) * i.sx, y: (r - (i.ny - 1) / 2) * i.sy });
    const lim = Ryn <= 285 ? [i.e / d0 >= 2 ? 1 : 0.4 * i.e / d0 + 0.2, 0.4 * Math.min(i.sx, i.sy) / d0] : [i.e / d0 >= 2 ? 1 : 0.5 * i.e / d0, 0.5 * Math.min(i.sx, i.sy) / d0 - 0.25], gb = Math.min(1, ...(n > 1 ? lim : [lim[0]])) * (n > 1 ? 0.9 : 1);
    const Rbp = 1.35 * Run, Nbs = Rbs * A * i.ns * (n > 1 ? 0.9 : 1) * gc, Nbp = Rbp * i.d * i.t * gb * gc, Nbt = Rbt * An * gc;
    R.h('Khả năng chịu lực một bu lông', '(186)–(188), Bảng 41').f(`M${i.d} cấp ${i.cls}: ${s_('A', 'b')} = ${A}, ${s_('A', 'bn')} = ${An} mm²; ${s_('R', 'bs')} = ${Rbs}, ${s_('R', 'bt')} = ${Rbt}, ${s_('R', 'bp')} = 1,35${s_('R', 'un')} = ${f(Rbp, 0)} MPa; ${s_('γ', 'b')} = ${f(gb, 3)}`)
      .f(`Cắt ${s_('N', 'bs')} = ${f(Nbs / 1e3, 1)} kN (${i.ns} mặt cắt); ép mặt ${s_('N', 'bp')} = ${f(Nbp / 1e3, 1)} kN; kéo ${s_('N', 'bt')} = ${f(Nbt / 1e3, 1)} kN`);
    if (i.kind === 'cut') {
      const J = P.reduce((s, p) => s + p.x ** 2 + p.y ** 2, 0) || 1; let mx = { r: 0 }; for (const p of P) { const fx = N / n + M * p.y / J, fy = Q / n + M * p.x / J, r = Math.hypot(fx, fy); p.F = r; if (r >= mx.r) mx = { r, fx, fy, p }; }
      R.h('Nhóm bu lông chịu cắt', '14.2.10–14.2.12').f(`${n} bu lông, Σ<i>r</i>² = ${f(J, 0)} mm²; bu lông xa nhất: ${s_('F', 'x')} = <i>N</i>/<i>n</i> + <i>My</i>/Σ<i>r</i>² = ${f(mx.fx / 1e3, 1)}, ${s_('F', 'y')} = <i>Q</i>/<i>n</i> + <i>Mx</i>/Σ<i>r</i>² = ${f(mx.fy / 1e3, 1)} → <b>${f(mx.r / 1e3, 1)} kN</b>`);
      R.check('Cắt bu lông', mx.r / Nbs, `${f(mx.r / 1e3, 1)} / ${f(Nbs / 1e3, 1)} kN`); R.check('Ép mặt bản thép', mx.r / Nbp, `${f(mx.r / 1e3, 1)} / ${f(Nbp / 1e3, 1)} kN`); R.sum = [`${n} bu lông M${i.d}-${i.cls}`, `Bu lông nặng nhất ${f(mx.r / 1e3, 1)} kN`];
    } else {
      const y0 = Math.min(...P.map(p => p.y)), S2 = P.reduce((s, p) => s + (p.y - y0) ** 2, 0) || 1; for (const p of P) p.F = M * (p.y - y0) / S2 + N / n; const Nt = Math.max(0, ...P.map(p => p.F)), Ns = Q / n;
      R.h('Mặt bích chịu mô men và kéo', '14.2.13').f(`Tâm quay tại hàng bu lông phía cánh nén; Σ${s_('y', 'i')}² = ${f(S2, 0)} mm²; ${s_('N', 't')} = <i>M</i>${s_('y', 'max')}/Σ${s_('y', 'i')}² + <i>N</i>/<i>n</i> = <b>${f(Nt / 1e3, 1)} kN</b>; ${s_('N', 's')} = <i>Q</i>/<i>n</i> = ${f(Ns / 1e3, 1)} kN`);
      R.check('Kéo bu lông', Nt / Nbt, `${f(Nt / 1e3, 1)} / ${f(Nbt / 1e3, 1)} kN`); R.check('Cắt bu lông', Ns / Nbs, `${f(Ns / 1e3, 1)} / ${f(Nbs / 1e3, 1)} kN`); R.check('Kéo và cắt đồng thời', Math.hypot(Nt / Nbt, Ns / Nbs), `√((Ns/Nbs)² + (Nt/Nbt)²) = ${f(Math.hypot(Nt / Nbt, Ns / Nbs), 3)}`); R.check('Ép mặt bản thép', Ns / Nbp, `${f(Ns / 1e3, 1)} / ${f(Nbp / 1e3, 1)} kN`);
      R.warn('Chiều dày mặt bích và lực nhổ thêm (prying) chưa kiểm tra ở mục này.'); R.sum = [`${n} bu lông M${i.d}-${i.cls}`, `Kéo lớn nhất ${f(Nt / 1e3, 1)} kN`];
    }
    const k25 = Ryn <= 375 ? [2.5, 2] : [3, 2.5], smin = Math.min(i.nx > 1 ? i.sx : 1e9, i.ny > 1 ? i.sy : 1e9);
    if (n > 1) R.check('Bước bu lông tối thiểu', k25[0] * d0 / smin, `s = ${f(smin)} ≥ ${f(k25[0])}d₀ = ${f(k25[0] * d0)} mm`); R.check('Khoảng cách đến mép', k25[1] * d0 / i.e, `a = ${f(i.e)} ≥ ${f(k25[1])}d₀ = ${f(k25[1] * d0)} mm`);
    Object.assign(R.out, { P, d0 }); return R;
  }
  return Object.assign(KC, { GRADE, PROF, iSec, phiC, phiE, etaI, phiB, BOLT, AB, WELD, steelBeam, steelCol, joint });
});
