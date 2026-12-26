/* Hình vẽ SVG cho từng cấu kiện */
(function () {
  'use strict';
  const f = KC.fmt, esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const I = 'stroke="var(--ink)"', svg = (w, h, b, t) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${t}">${b}</svg>`;
  const line = (a, b, c, d, w = 1, x = '') => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" ${I} stroke-width="${w}" ${x}/>`;
  const text = (x, y, t, a = 'middle', x2 = '') => `<text x="${x}" y="${y}" text-anchor="${a}" ${x2}>${t}</text>`;
  const rect = (x, y, w, h, fill, s = 'none', sw = 1, r = 0) => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" rx="${r}" fill="${fill}" stroke="${s}" stroke-width="${sw}"/>`;
  const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--ink)"/>`;
  const C = 'var(--conc2)', K = 'var(--ink)', Z = 'var(--zone)';
  const dimH = (x1, x2, y, t) => line(x1, y, x2, y) + line(x1 - 4, y + 4, x1 + 4, y - 4, 1.5) + line(x2 - 4, y + 4, x2 + 4, y - 4, 1.5) + text((x1 + x2) / 2, y - 6, t);
  const dimV = (y1, y2, x, t) => line(x, y1, x, y2) + line(x - 4, y1 + 4, x + 4, y1 - 4, 1.5) + line(x - 4, y2 + 4, x + 4, y2 - 4, 1.5) + `<text transform="translate(${x - 7} ${(y1 + y2) / 2}) rotate(-90)" text-anchor="middle">${t}</text>`;

  function beam(i, R) {
    const o = R.out, W = 460, Hh = 380, bf = Math.max(o.bf || i.b, i.b), k = Math.min(250 / bf, 270 / i.h), cx = 190, y0 = 50;
    const b = i.b * k, h = i.h * k, top = i.pos === 'top', x0 = cx - b / 2, bF = bf * k, hF = (o.hf || 0) * k;
    let s = '', cy = v => top ? y0 + h - v : y0 + v; // v đo từ mép nén
    const box = (x, v, w, d, c) => rect(x, top ? y0 + h - v - d : y0 + v, w, d, c);
    s += box(x0, 0, b, h, C); if (hF) s += box(cx - bF / 2, 0, bF, hF, C);
    const xx = Math.min(o.x * k, h);
    if (hF) { s += box(cx - bF / 2, 0, bF, Math.min(xx, hF), Z); if (xx > hF) s += box(x0, hF, b, xx - hF, Z); } else s += box(x0, 0, b, xx, Z);
    const c = i.c * k; s += rect(x0 + c, y0 + c, b - 2 * c, h - 2 * c, 'none', K, Math.max(1.5, i.dsw * k), 5);
    const row = (n, d, v) => { const r = Math.max(3.2, d * k / 2), e = x0 + c + i.dsw * k + r, w = b - 2 * (e - x0); let q = ''; for (let j = 0; j < n; j++) q += dot(n > 1 ? e + w * j / (n - 1) : cx, cy(v), r); return q; };
    const y1 = i.c + i.dsw + i.d1 / 2, y2 = i.c + i.dsw + i.d1 + Math.max(25, i.d1, i.d2) + i.d2 / 2;
    s += row(i.n1, i.d1, (i.h - y1) * k); if (i.n2) s += row(i.n2, i.d2, (i.h - y2) * k); s += row(i.n3, i.d3, o.a2 * k);
    const lx = Math.max(x0 + b, cx + bF / 2) + 22, lab = (v, t) => line(x0 + b - c, cy(v), lx - 4, cy(v)) + text(lx, cy(v) + 4, t, 'start');
    s += lab((i.h - y1) * k, `${i.n1}Ø${i.d1}`); if (i.n2) s += text(lx, cy((i.h - y2) * k) + (top ? 14 : -6), `${i.n2}Ø${i.d2}`, 'start');
    s += lab(o.a2 * k, `${i.n3}Ø${i.d3}`) + text(lx, y0 + h / 2 + 4, `Ø${i.dsw}a${f(i.s)}`, 'start') + text(lx, y0 + h / 2 + 24, `x = ${f(o.x, 0)}`, 'start', 'class="m"');
    s += dimV(y0, y0 + h, Math.min(x0, cx - bF / 2) - 16, f(i.h)) + dimH(x0, x0 + b, y0 + h + 26, f(i.b)); if (hF) s += top ? '' : dimH(cx - bF / 2, cx + bF / 2, y0 - 14, f(bf));
    return svg(W, Hh, s, 'Tiết diện dầm, phần vàng là vùng bê tông chịu nén');
  }

  function column(i, R) {
    const o = R.out, k = 230 / Math.max(i.b, i.h), b = i.b * k, h = i.h * k, x0 = 170 - b / 2, y0 = 170 - h / 2; let s = rect(x0, y0, b, h, C);
    const c = i.c * k; s += rect(x0 + c, y0 + c, b - 2 * c, h - 2 * c, 'none', K, Math.max(1.5, i.dsw * k), 4);
    for (const p of o.bars) s += dot(170 + p.x * k, 170 - p.y * k, Math.max(3.5, p.d * k / 2));
    s += dimH(x0, x0 + b, y0 + h + 28, `b = ${f(i.b)}`) + dimV(y0, y0 + h, x0 - 14, `h = ${f(i.h)}`);
    s += line(170, 170, 170, y0 - 22, 1.5) + text(178, y0 - 14, 'y (Mx)', 'start') + line(170, 170, x0 + b + 24, 170, 1.5) + text(x0 + b + 28, 174, 'x (My)', 'start');
    let g = ''; if (o.curve) {
      const X = Math.max(...o.curve.map(p => p[0]), o.pt[0]) * 1.12, Y1 = Math.max(...o.curve.map(p => p[1]), o.pt[1]) * 1.08, Y0 = Math.min(...o.curve.map(p => p[1]), o.pt[1]) * 1.05;
      const px = v => 62 + v / X * 290, py = v => 20 + (Y1 - v) / (Y1 - Y0) * 290, st = nice(Y1 / 4), sx = nice(X / 4);
      for (let v = 0; v <= Y1; v += st) g += line(62, py(v), 352, py(v), v ? .4 : 1.4) + text(56, py(v) + 4, f(v), 'end', 'class="m"');
      for (let v = sx; v < X; v += sx) g += text(px(v), py(0) + 18, f(v), 'middle', 'class="m"');
      g += `<polygon points="${o.curve.map(p => px(p[0]) + ',' + py(p[1])).join(' ')}" fill="var(--zone)" fill-opacity=".45" stroke="var(--ink)" stroke-width="2"/>`;
      const bad = o.res[o.view].util > 1; g += line(px(0), py(0), px(o.pt[0]), py(o.pt[1]), 1.2, 'stroke-dasharray="4 4"') + `<circle cx="${px(o.pt[0])}" cy="${py(o.pt[1])}" r="6.5" fill="${bad ? 'var(--bad)' : K}" stroke="var(--conc)" stroke-width="2"/>`;
      g += text(62, 12, 'N, kN', 'start', 'class="m"') + text(352, 340, 'M tổng hợp, kNm', 'end', 'class="m"');
      const right = o.pt[0] < X * .5; g += text(px(o.pt[0]) + (right ? 12 : -12), py(o.pt[1]) - 8, `Tổ hợp ${o.view + 1}`, right ? 'start' : 'end');
    }
    return svg(340, 340, s, 'Tiết diện cột') + (g ? svg(370, 345, g, 'Biểu đồ tương tác N-M theo hướng mô men của tổ hợp đang xem') : '');
  }
  const nice = v => { const e = 10 ** Math.floor(Math.log10(v)), m = v / e; return (m > 5 ? 10 : m > 2 ? 5 : m > 1 ? 2 : 1) * e; };

  function slab(i, R) {
    const o = R.out, k = Math.min(300 / o.l2, 230 / o.l1), w = o.l2 * k, h = o.l1 * k, x = 90, y = 46; let s = rect(x, y, w, h, C);
    const fixH = (yy, d) => { let q = line(x, yy, x + w, yy, 3); for (let a = 6; a < w; a += 12) q += line(x + a, yy, x + a + 7, yy + d); return q; };
    const fixV = (xx, d) => { let q = line(xx, y, xx, y + h, 3); for (let a = 6; a < h; a += 12) q += line(xx, y + a, xx + d, y + a + 7); return q; };
    const eH = [o.fx > 0, o.fx > 1], eV = [o.fy > 0, o.fy > 1];
    s += eH[0] ? fixH(y, -9) : line(x, y, x + w, y, 1.2, 'stroke-dasharray="6 4"'); s += eH[1] ? fixH(y + h, 9) : line(x, y + h, x + w, y + h, 1.2, 'stroke-dasharray="6 4"');
    s += eV[0] ? fixV(x, -9) : line(x, y, x, y + h, 1.2, 'stroke-dasharray="6 4"'); s += eV[1] ? fixV(x + w, 9) : line(x + w, y, x + w, y + h, 1.2, 'stroke-dasharray="6 4"');
    s += line(x + w * .5, y + h * .12, x + w * .5, y + h * .88, 2.5) + line(x + w * .1, y + h * .5, x + w * .9, y + h * .5, 2.5);
    const r = n => o.rows.find(q => q.k === n), t = q => `${q.k} = ${f(q.M)}`;
    s += text(x + w * .5 + 8, y + h * .3, t(r('M1')), 'start') + text(x + w * .5 + 8, y + h * .3 + 17, `Ø${i.d1}a${f(i.s1)}`, 'start') + text(x + w * .12, y + h * .5 - 8, o.two ? t(r('M2')) : 'Thép phân bố', 'start') + text(x + w * .12, y + h * .5 + 18, `Ø${i.d2}a${f(i.s2)}`, 'start');
    s += dimH(x, x + w, y + h + 40, `l2 = ${f(o.l2)} m`) + dimV(y, y + h, x - 26, `l1 = ${f(o.l1)} m`);
    if (r('MI')) s += text(x + w / 2, y - 16, `${t(r('MI'))} kNm/m, Ø${i.d3}a${f(i.s3)}`); if (r('MII')) s += `<text transform="translate(${x + w + 26} ${y + h / 2}) rotate(-90)" text-anchor="middle">${t(r('MII'))}, Ø${i.d4}a${f(i.s4)}</text>`;
    return svg(x + w + 50, y + h + 52, s, 'Mặt bằng ô bản: nét gạch chéo là cạnh ngàm, nét đứt là cạnh kê');
  }

  function footing(i, R) {
    const o = R.out, k = 250 / Math.max(i.l, i.b * 1.1), l = i.l * k, x = 60, cx = x + l / 2; let s = '';
    const hs = Math.min(i.h / 1000 * k, 70), yT = 60, yB = yT + hs, lc = i.lc / 1000 * k; s += line(10, 22, x + l + 45, 22, 1.4) + text(12, 16, `MĐTN, Df = ${f(i.Df)} m`, 'start', 'class="m"');
    s += rect(cx - lc / 2, 0, lc, yT, C) + rect(x, yT, l, hs, C) + line(x + 5, yB - 7, x + l - 5, yB - 7, 2.5);
    const m = Math.max(o.ptb + o.dl, 1), py = v => yB + 12 + Math.max(0, v) / m * 60, a = o.ptb + o.dl, c = o.ptb - o.dl;
    s += `<polygon points="${x},${yB + 12} ${x + l},${yB + 12} ${x + l},${py(a)} ${x},${py(c)}" fill="var(--zone)" stroke="var(--ink)"/>`;
    s += text(x, py(c) + 18, f(c, 0), 'middle') + text(x + l, py(a) + 18, f(a, 0) + ' kPa', 'middle') + text(cx, yB + 104, `S = ${f(o.S)} cm`, 'middle') + dimV(yT, yB, x - 14, f(i.h));
    const b = i.b * k, y2 = 14, bc = i.bc / 1000 * k, h0 = (i.h - i.a) / 1000 * k; let g = rect(x, y2, l, b, C) + rect(cx - lc / 2, y2 + b / 2 - bc / 2, lc, bc, K);
    if (lc + h0 < l && bc + h0 < b) g += `<rect x="${cx - lc / 2 - h0 / 2}" y="${y2 + b / 2 - bc / 2 - h0 / 2}" width="${lc + h0}" height="${bc + h0}" fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-dasharray="6 4"/>`;
    g += dimH(x, x + l, y2 + b + 26, `l = ${f(i.l)} m`) + dimV(y2, y2 + b, x - 14, `b = ${f(i.b)} m`);
    return svg(x + l + 60, yB + 114, s, 'Mặt cắt móng và biểu đồ áp lực đáy móng') + svg(x + l + 60, y2 + b + 36, g, 'Mặt bằng móng, nét đứt là chu vi chọc thủng');
  }

  function pile(i, R) {
    const o = R.out, tot = Math.max(o.zt[o.zt.length - 1].b, o.z2), k = 330 / tot, y = v => 14 + v * k; let s = '';
    for (const [j, q] of o.zt.entries()) {
      s += rect(36, y(q.a), 270, (q.b - q.a) * k, j % 2 ? 'var(--conc)' : C) + line(36, y(q.b), 306, y(q.b), .7) + text(30, y(q.b) + 4, f(q.b), 'end', 'class="m"');
      if ((q.b - q.a) * k > 15) s += text(150, y((q.a + q.b) / 2) + 5, `${esc(q.y.name)}, N = ${f(q.y.N)}`, 'start');
    }
    const w = 20; s += rect(60, y(0), 70, Math.max(6, o.z1 * k), K) + rect(95 - w / 2, y(o.z1), w, (o.z2 - o.z1) * k, Z, K, 1.6) + line(36, y(0), 306, y(0), 2);
    s += text(80, y(o.z2) - 4, `−${f(o.z2)}`, 'end');
    const kk = 230 / Math.max(o.Bx, o.By), W = o.Bx * kk, H = o.By * kk, cx = 25 + W / 2, cy = 14 + H / 2, r = i.D / 2000 * kk; let g = rect(25, 14, W, H, C);
    const small = o.pts.length > 12;
    for (const p of o.pts) {
      const X = cx + p.x * kk, Y = cy - p.y * kk, hot = p.P >= o.Pmax - 1e-6;
      g += i.shape === 'sq' ? rect(X - r, Y - r, 2 * r, 2 * r, hot ? Z : 'var(--conc)', K, 1.6) : `<circle cx="${X}" cy="${Y}" r="${r}" fill="${hot ? Z : 'var(--conc)'}" stroke="var(--ink)" stroke-width="1.6"/>`;
      if (!small) g += text(X, Y + r + 15, f(p.P, 0));
    }
    g += text(25, 14 + H + 30, 'Tải lên từng cọc, kN. Vàng: cọc nặng nhất', 'start', 'class="m"');
    return svg(315, 355, s, 'Trụ địa chất và cọc') + svg(Math.max(W + 50, 300), 14 + H + 40, g, 'Mặt bằng đài cọc');
  }

  function cont(i, R) {
    const o = R.out, sp = i.spans, tot = sp.reduce((s, q) => s + q.L, 0), W = 760, k = 680 / tot, x0 = 40; let s = '';
    const xs = [0]; sp.forEach(q => xs.push(xs[xs.length - 1] + q.L)); const X = v => x0 + v * k, yb = 40;
    s += line(X(0), yb, X(tot), yb, 4);
    xs.forEach((v, j) => {
      const e = j === 0 ? i.left : j === sp.length ? i.right : 'pin';
      if (e === 'pin') s += `<path d="M${X(v)} ${yb + 2}l-8 14h16z" fill="var(--ink)"/>`; if (e === 'fix') s += line(X(v), yb - 16, X(v), yb + 16, 5);
      if (j) s += text((X(xs[j - 1]) + X(v)) / 2, yb + 22, `${f(sp[j - 1].L)} m`) + (sp[j - 1].Pg || sp[j - 1].Pp ? `<path d="M${X(xs[j - 1] + sp[j - 1].a)} ${yb - 3}l-5 -9h10z" fill="var(--ink)"/>` + line(X(xs[j - 1] + sp[j - 1].a), yb - 34, X(xs[j - 1] + sp[j - 1].a), yb - 10, 2) : '');
    });
    const dia = (hi, lo, yc, h, flip, t) => {
      const all = o.env.flat(), m = Math.max(...all.map(q => Math.max(Math.abs(q[hi]), Math.abs(q[lo]))), 1e-9), Y = v => yc + (flip ? 1 : -1) * v / m * h;
      const P = key => o.env.map((E, e) => E.map(q => `${X(xs[e] + q.x).toFixed(1)},${Y(q[key]).toFixed(1)}`).join(' ')).join(' ');
      const Pr = o.env.map((E, e) => E.map(q => `${X(xs[e] + q.x).toFixed(1)},${Y(q[lo]).toFixed(1)}`)).flat().reverse().join(' ');
      let g = `<polygon points="${P(hi)} ${Pr}" fill="var(--zone)" fill-opacity=".55" stroke="var(--ink)" stroke-width="1.6"/>` + line(X(0), yc, X(tot), yc, 1.2) + text(x0 - 2, yc - h - 12, t, 'start', 'class="m"');
      return { g, Y };
    };
    const M = dia('Mx', 'Mn', 160, 62, true, 'Mô men bao, kNm (thớ căng)'), V = dia('Vx', 'Vn', 325, 56, false, 'Lực cắt bao, kN'); s += M.g + V.g;
    o.tb.forEach((t, e) => {
      s += text(X(xs[e] + t.xm), M.Y(t.Mmax) + 16, f(t.Mmax, 1)); const a = o.env[e];
      if (e === 0 && a[0].Mn < -1e-6) s += text(X(0) + 4, M.Y(t.Ml) - 6, f(t.Ml, 1), 'start');
      const nx = o.tb[e + 1]; if (t.Mr < -1e-6) s += text(X(xs[e + 1]), M.Y(nx ? Math.min(t.Mr, nx.Ml) : t.Mr) - 6, f(t.Mr, 1), nx ? 'middle' : 'end');
      s += text(X(xs[e]) + 6, V.Y(a[0].Vx) - 4, f(a[0].Vx, 1), 'start') + text(X(xs[e + 1]) - 6, V.Y(a[a.length - 1].Vn) + 14, f(a[a.length - 1].Vn, 1), 'end');
    });
    return svg(W, 405, s, 'Sơ đồ dầm, biểu đồ bao mô men và lực cắt');
  }

  function wind(i, R) {
    const o = R.out, k = 290 / o.H, y = v => 316 - v * k, m = Math.max(...o.rows.map(r => r.F)), w = 90; let s = line(10, 316, 490, 316, 2) + rect(250, y(o.H), w, o.H * k, C);
    const step = Math.ceil(o.rows.length / 14);
    for (const r of o.rows) {
      const L = r.F / m * 150; s += line(250, y(r.z), 250 + w, y(r.z), .8) + line(244 - L, y(r.z), 240, y(r.z), 3.4) + `<path d="M248 ${y(r.z)}l-9 -5v10z" fill="var(--ink)"/>`;
      if ((o.rows.length - r.j) % step === 0) s += text(238 - L, y(r.z) + 4, f(r.F, 1), 'end') + text(250 + w + 10, y(r.z) + 4, `+${f(r.z)} m`, 'start', 'class="m"');
    }
    return svg(490, 330, s, 'Lực gió tiêu chuẩn tại từng sàn, kN');
  }
  function anchorage(i, R) {
    const t = R.sum, bar = (y, n, x) => line(30, y, 440, y, 6) + text(30, y - 14, n, 'start') + x;
    return svg(480, 190, rect(180, 20, 280, 62, C) + line(30, 52, 420, 52, 6) + dimH(180, 420, 36, t[0]) + rect(30, 112, 430, 66, C) + line(30, 140, 320, 140, 6) + line(150, 150, 460, 150, 6) + dimH(150, 320, 130, t[1]), 'Neo và nối chồng cốt thép chịu kéo');
  }
  window.DRAW = { beam, column, slab, footing, pile, cont, wind, anchorage, esc };
})();
