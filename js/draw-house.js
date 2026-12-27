/* Hình vẽ cho mục sơ bộ: mặt bằng lưới cột, mặt đứng khung, thép dầm, cột, móng */
(function () {
  'use strict';
  const f = KC.fmt, { svg, line, text, rect, dot, dimH, dimV } = DRAW.kit, C = 'var(--conc2)', K = 'var(--ink)', P = 'var(--conc)';
  const bub = (x, y, t) => `<circle cx="${x}" cy="${y}" r="11" fill="none" stroke="var(--ink)" stroke-width="1.3"/>` + text(x, y + 4.5, t), vert = (x, y, t, a = 'middle') => `<text transform="translate(${x} ${y}) rotate(-90)" text-anchor="${a}">${t}</text>`;

  function plan(i, R) {
    const o = R.out, s = o.s, mx = Math.min(i.nx, 4), my = Math.min(i.ny, 3), A = mx * i.L1, B = my * i.L2, k = Math.min(390 / A, 300 / B), x0 = 66, y0 = 52, X = j => x0 + j * i.L1 * k, Y = j => y0 + j * i.L2 * k, cx = mx < i.nx, cy = my < i.ny, xe = X(mx) + (cx ? 22 : 0), ye = Y(my) + (cy ? 22 : 0), code = id => o.C.find(q => q.id === id)?.code, w = b => Math.max(4, b / 1000 * k); let q = '';
    if (o.dp) for (let j = 0; j < my; j++) { const y = Y(j + 0.5), t = w(s.bp) * 0.7; q += rect(X(0), y - t / 2, xe - X(0), t, P); }
    for (let j = 0; j <= my; j++) { const t = w(s.b1); q += rect(X(0), Y(j) - t / 2, xe - X(0), t, C); } for (let j = 0; j <= mx; j++) { const t = w(s.b2); q += rect(X(j) - t / 2, Y(0), t, ye - Y(0), C); }
    for (let a = 0; a <= mx; a++) for (let b = 0; b <= my; b++) { const g = a && b && a < i.nx && b < i.ny, z = g ? s.g : s.e, u = Math.max(9, z[0] / 1000 * k), v = Math.max(9, z[1] / 1000 * k); q += rect(X(a) - u / 2, Y(b) - v / 2, u, v, K); }
    for (let a = 0; a <= mx; a++) q += bub(X(a), 16, a + 1); for (let b = 0; b <= my; b++) q += bub(16, Y(b), 'ABCDEFGHI'[b]);
    // tên cấu kiện: dầm trên nét, cột dưới bên phải
    const H = i.L2 * k, bx = mx > 1 ? 1.5 : 0.5; q += text(X(bx), Y(0) - 7, 'D1b') + vert(X(0) + 16, Y(0) + H * (o.dp ? 0.72 : 0.5), 'D2b'); if (i.ny > 1) q += text(X(bx), Y(1) - 7, 'D1'); if (i.nx > 1) q += vert(X(1) - 7, Y(0) + H * (o.dp ? 0.72 : 0.5), 'D2');
    if (o.dp) q += text(X(0.5), Y(0.5) - 7, 'DP'); q += text(X(0.5), Y(o.dp ? 0.75 : 0.5) + 5, `S ${f(s.hs)}`, 'middle', 'class="m"');
    const lb = (a, b, t) => t ? text(X(a) + 9, Y(b) + 19, t, 'start', 'font-weight="700"') : ''; q += lb(0, 0, code('c')) + (i.nx > 1 ? lb(1, 0, code('b')) : '') + (i.ny > 1 ? lb(0, 1, code('a')) : '') + (i.nx > 1 && i.ny > 1 ? lb(1, 1, code('g')) : '');
    q += dimH(X(0), X(1), ye + 28, f(i.L1) + ' m') + dimV(Y(0), Y(1), 46, f(i.L2) + ' m'); if (i.nx > 1) q += text(X(1) + 12, ye + 32, `${i.nx} nhịp L1, ${i.ny} nhịp L2`, 'start', 'class="m"');
    return svg(Math.max(xe + 16, X(1) + (i.nx > 1 ? 170 : 16)), ye + 42, q, 'Mặt bằng lưới cột với tên dầm, cột, sàn');
  }
  function elev(i, R) {
    const o = R.out, H = o.H, mx = Math.min(i.nx, 3), k = Math.min(270 / H, 22), kx = Math.min(200 / (mx * i.L1), 60 / i.L1), x0 = 62, y0 = 26, X = j => x0 + j * i.L1 * kx, zs = Array.from({ length: i.n + 1 }, (_, t) => t ? i.h1 + (t - 1) * i.ht : 0), Y = z => y0 + (H - z) * k, g = Y(0); let q = '';
    for (let j = 0; j <= mx; j++) { q += rect(X(j) - 4, y0, 8, g - y0 + 16, C); const p = o.Fd[0]; if (p) q += rect(X(j) - 14, g + 14, 28, 9, C) + (p.k === 'coc' ? rect(X(j) - 11, g + 23, 5, 24, C) + rect(X(j) + 6, g + 23, 5, 24, C) : ''); }
    zs.slice(1).forEach((z, t) => { q += rect(X(0) - 4, Y(z) - 2, X(mx) - X(0) + 8, 5, K); if (i.n <= 9 || t === i.n - 1 || t === 0) q += text(X(mx) + 14, Y(z) + 5, `${f(t === i.n - 1 ? o.qr : i.p)}`, 'start'); });
    q += line(X(0) - 22, g, X(mx) + 22, g, 1.6) + text(X(mx) + 14, 12, 'kN/m²', 'start', 'class="m"');
    if (i.n <= 7) zs.slice(1).forEach((z, t) => { q += dimV(Y(z), Y(zs[t]), 36, f(t ? i.ht : i.h1)); }); else q += dimV(y0, g, 36, `${f(H)} m, ${i.n} tầng`);
    return svg(X(mx) + 64, g + 54, q, 'Mặt đứng khung với chiều cao tầng và hoạt tải từng sàn');
  }
  const house = (i, R) => plan(i, R) + elev(i, R);

  // Mặt đứng thép dầm và biểu đồ bao mô men của một nhịp
  function beam(q) {
    const U = q.U, L = q.L, x0 = 22, W = 640, k = (W - 2 * x0) / L, X = m => x0 + m * k, a = U.X[0], b = L - a, y = 52, h = 66, T = q.T.v, B = q.B.v, nt = T.n1 + T.n2 - 2; let s = '';
    for (const [p, r] of [[X(0) - 12, X(a)], [X(b), X(L) + 12]]) s += rect(p, y - 26, r - p, h + 52, P); s += rect(X(a), y, X(b) - X(a), h, C);
    const st = (u, v, e) => { for (let m = u; m <= v + 1e-6; m += e / 1000) s += line(X(m).toFixed(1), y + 6, X(m).toFixed(1), y + h - 6, 0.8); }; if (q.s1 === q.s2) st(a + 0.05, b - 0.03, q.s1); else { st(a + 0.05, a + q.z, q.s1); st(a + q.z + q.s2 / 1000, b - q.z - 0.02, q.s2); st(b - q.z, b - 0.04, q.s1); }
    s += line(X(0) - 6, y + 9, X(L) + 6, y + 9, 2.6) + line(X(0) - 6, y + h - 9, X(L) + 6, y + h - 9, 2.6); if (B.n2) s += line(X(q.xb ? a + q.xb : 0), y + h - 15, X(q.xb ? b - q.xb : L), y + h - 15, 2.6);
    if (nt && q.ltop) for (const [u, v] of [[X(0) - 6, X(a + q.ltop)], [X(b - q.ltop), X(L) + 6]]) s += line(u, y + 15, v, y + 15, 2.6);
    if (nt && q.ltop) { s += dimH(X(a), X(a + q.ltop), y - 10, `${nt}Ø${T.d1}, ${f(q.ltop)} m`) + dimH(X(b - q.ltop), X(b), y - 10, `${nt}Ø${T.d1}, ${f(q.ltop)} m`); }
    s += text(X(L / 2), y - 16, `${nt && !q.ltop ? T.n1 + T.n2 : 2}Ø${T.d1} chạy suốt`) + text(X(L / 2), y + h + 17, `${B.n1}Ø${B.d1}${B.n2 ? ` + ${B.n2}Ø${B.d2}` : ''}`);
    const yd = y + h + 44; if (q.s1 === q.s2) s += dimH(X(a), X(b), yd, `đai Ø${q.dsw}a${q.s1}, ${f(b - a)} m`); else for (const [u, v, e] of [[a, a + q.z, q.s1], [a + q.z, b - q.z, q.s2], [b - q.z, b, q.s1]]) s += dimH(X(u), X(v), yd, `Ø${q.dsw}a${e}, ${f(v - u)} m`);
    const m = Math.max(q.U.Mg, q.U.Mh, 1), km = 46 / m, yb = yd + 26 + Math.max(U.Mg, 1) * km, pt = A => A.map((v, t) => `${X(U.X[t]).toFixed(1)},${(yb + v * km).toFixed(1)}`).join(' ');
    for (const A of [U.up.map(v => Math.max(0, v)), U.lo.map(v => Math.min(0, v))]) s += `<polygon points="${X(a).toFixed(1)},${yb.toFixed(1)} ${pt(A)} ${X(b).toFixed(1)},${yb.toFixed(1)}" fill="var(--zone)" fill-opacity=".45" stroke="var(--ink)" stroke-width="1.3"/>`;
    s += line(X(a), yb, X(b), yb, 1.4) + text(X(a) + 46, yb - U.Mg * km + 3, `−${f(U.Mg, 0)}`, 'start') + text(X(b) - 46, yb - U.Mg * km + 3, `−${f(U.Mg, 0)}`, 'end') + text(X(L / 2), yb + U.Mh * km + 16, `+${f(U.Mh, 0)} kNm`);
    if (U.Mt > 0.15 * m) s += text(X(a) + 4, yb + U.Mt * km + 16, `+${f(U.Mt, 0)}`, 'start') + text(X(b) - 4, yb + U.Mt * km + 16, `+${f(U.Mt, 0)}`, 'end');
    return svg(W, Math.round(yb + Math.max(U.Mh, U.Mt) * km + 26), s, `${q.name}: bố trí thép dọc, đai và biểu đồ bao mô men`);
  }
  // Mặt cắt dầm tại gối và giữa nhịp
  function cuts(q) {
    const T = q.T.v, B = q.B.v, k = Math.min(118 / q.h, 96 / q.b), b = q.b * k, h = q.h * k, y = 44; let s = '';
    const one = (cx, top, bot, t1, t2, nm) => {
      const x = cx - b / 2, c = 20 * k, e = q.dsw * k; s += rect(x, y, b, h, C) + rect(x + c, y + c, b - 2 * c, h - 2 * c, 'none', K, Math.max(1.3, e), 4);
      const row = (n, d, v) => { const r = Math.max(2.8, d * k / 2), p = c + e + r; for (let j = 0; j < n; j++) s += dot(n > 1 ? x + p + (b - 2 * p) * j / (n - 1) : cx, v, r); }, lay = ([n1, d, n2], up) => { const r = Math.max(2.8, d * k / 2), p = c + e + r, g = Math.max(2 * r + 3, (d + Math.max(up ? 30 : 25, d)) * k); row(n1, d, up ? y + p : y + h - p); if (n2) row(n2, d, up ? y + p + g : y + h - p - g); };
      lay(top, true); lay(bot, false); if (q.side) for (let j = 1, m = Math.ceil((q.h - 90) / 400); j < m; j++) row(2, 12, y + 45 * k + (h - 90 * k) * j / m);
      s += text(cx, y - 8, t1) + text(cx, y + h + 17, t2) + text(cx, y + h + 38, nm, 'middle', 'class="m"');
    }, tx = (n, d, m) => `${n}Ø${d}${m ? ` + ${m}Ø${d}` : ''}`, keep = T.n1 + T.n2 > 2 && !q.ltop ? [T.n1, T.d1, T.n2] : [2, T.d1, 0];
    one(76, [T.n1, T.d1, T.n2], [B.n1, B.d1, q.xb ? 0 : B.n2], tx(T.n1, T.d1, T.n2), tx(B.n1, B.d1, q.xb ? 0 : B.n2), 'Tại gối'); one(226, keep, [B.n1, B.d1, B.n2], tx(...keep), tx(B.n1, B.d1, B.n2), 'Giữa nhịp');
    return svg(302, Math.round(y + h + 46), s, `${q.name}: mặt cắt tại gối và giữa nhịp`);
  }
  function col(q, i) {
    const v = q.fit.v, F = q.fit, k = 104 / Math.max(v.b, v.h), b = v.b * k, h = v.h * k, cx = 92, cy = 104, x = cx - b / 2, y = cy - h / 2, c = 20 * k, r = Math.max(3, v.d * k / 2), p = c + v.dsw * k + r; let s = rect(x, y, b, h, C) + rect(x + c, y + c, b - 2 * c, h - 2 * c, 'none', K, 1.6, 4);
    for (let a = 0; a < v.nx; a++) for (let t = 0; t < v.ny; t++) if (!a || !t || a === v.nx - 1 || t === v.ny - 1) s += dot(x + p + (b - 2 * p) * a / (v.nx - 1), y + p + (h - 2 * p) * t / (v.ny - 1), r);
    s += dimH(x, x + b, y + h + 26, f(v.b)) + dimV(y, y + h, x - 12, f(v.h)) + text(cx, 26, `${2 * v.nx + 2 * v.ny - 4}Ø${v.d}`, 'middle', 'font-weight="700"');
    // một tầng cột với hai vùng đai dày
    const X = 196, w = 26, yt = 30, hh = 150, H = Math.max(i.h1, i.ht) * 1000, kz = hh / H, z = F.lcr * kz, st = (u, e, d) => { for (let m = u; m <= e + 0.01; m += Math.max(2.6, d * kz)) s += line(X, m.toFixed(1), X + w, m.toFixed(1), 0.8); };
    s += rect(X, yt, w, hh, C) + rect(X - 14, yt - 12, w + 28, 12, P) + rect(X - 14, yt + hh, w + 28, 12, P); st(yt + 3, yt + z, F.s1); st(yt + z + 5, yt + hh - z - 3, v.s); st(yt + hh - z, yt + hh - 3, F.s1); s += line(X + 5, yt - 12, X + 5, yt + hh + 12, 2.2) + line(X + w - 5, yt - 12, X + w - 5, yt + hh + 12, 2.2);
    s += text(X + w + 12, yt + z / 2 + 5, `Ø8a${F.s1}, ${f(F.lcr / 1000)} m`, 'start') + text(X + w + 12, yt + hh / 2 + 5, `Ø8a${v.s}`, 'start') + text(X + w + 12, yt + hh - z / 2 + 5, `Ø8a${F.s1}, ${f(F.lcr / 1000)} m`, 'start');
    return svg(334, 200, s, `${q.name}: mặt cắt và vùng đai`);
  }
  function base(q) {
    const v = q.v; let s = '', cx = 118, cy = 96;
    if (q.k === 'don') { const k = 140 / q.s, h = 70, m = v.s1 / 1000 * k; s += rect(cx - h, cy - h, 140, 140, C); for (let t = 5; t <= 136; t += Math.max(4, m)) s += line(cx - h + t, cy - h + 4, cx - h + t, cy + h - 4, 0.8) + line(cx - h + 4, cy - h + t, cx + h - 4, cy - h + t, 0.8); s += rect(cx - v.lc / 2000 * k, cy - v.bc / 2000 * k, v.lc / 1000 * k, v.bc / 1000 * k, K) + dimH(cx - h, cx + h, cy + h + 26, f(q.s) + ' m') + dimV(cy - h, cy + h, cx - h - 12, f(q.s) + ' m'); }
    else { const k = 140 / Math.max(q.Bx, q.By), w = q.Bx * k, h = q.By * k, d = v.D / 1000 * k; s += rect(cx - w / 2, cy - h / 2, w, h, C); for (let a = 0; a < v.nx; a++) for (let b = 0; b < v.ny; b++) s += `<rect x="${cx + (a - (v.nx - 1) / 2) * v.sx * k - d / 2}" y="${cy + (b - (v.ny - 1) / 2) * v.sy * k - d / 2}" width="${d}" height="${d}" fill="none" stroke="var(--ink)" stroke-width="1.6"/>`; s += rect(cx - v.cx / 2000 * k, cy - v.cy / 2000 * k, v.cx / 1000 * k, v.cy / 1000 * k, K, 'none', 1) + dimH(cx - w / 2, cx + w / 2, cy + h / 2 + 26, f(q.Bx) + ' m') + dimV(cy - h / 2, cy + h / 2, cx - w / 2 - 12, f(q.By) + ' m'); }
    return svg(236, 200, s, `${q.name}: mặt bằng`);
  }
  Object.assign(DRAW, { house, hBeam: beam, hCuts: cuts, hCol: col, hBase: base });
})();
