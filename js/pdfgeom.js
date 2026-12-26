/* Lấy chữ, đoạn thẳng và chấm thép từ một trang PDF (pdf.js) để bắt điểm và nhận dạng. Toạ độ: điểm PDF, y hướng lên. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.PDFG = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  async function page(p, OPS, DET) {
    const vp = p.getViewport({ scale: 1 }), V = vp.transform, B = [V[0], -V[1], V[2], -V[3], V[4], -V[5]], ops = await p.getOperatorList(), segs = [], dots = [];
    // chấm thép do AutoCAD in ra thường bị cắt thành nhiều dải tô ngang hoặc dọc cùng tâm: gom lại
    let run = null; const flush = () => { if (run) { const w = run.a1 - run.a0, h = run.b1 - run.b0; if (run.n > 3 && w > 0.5 && w < 40 && Math.abs(w - h) < 0.2 * Math.max(w, h) && run.lo < 0.7 * run.hi) dots.push({ x: (run.a0 + run.a1) / 2, y: (run.b0 + run.b1) / 2, r: Math.max(w, h) / 2 }); run = null; } };
    const strip = (a0, b0, a1, b1) => { const w = a1 - a0, h = b1 - b0, L = Math.max(w, h); if (L > 40) return flush(); const X = (a0 + a1) / 2, Y = (b0 + b1) / 2; if (run) { const t = Math.max(run.hi, L) * 0.4 + 0.05, cx = (run.a0 + run.a1) / 2, cy = (run.b0 + run.b1) / 2; if ((Math.abs(X - cx) < 0.12 * run.hi + 0.06 && b0 < run.b1 + t && b1 > run.b0 - t) || (Math.abs(Y - cy) < 0.12 * run.hi + 0.06 && a0 < run.a1 + t && a1 > run.a0 - t)) { run.a0 = Math.min(run.a0, a0); run.a1 = Math.max(run.a1, a1); run.b0 = Math.min(run.b0, b0); run.b1 = Math.max(run.b1, b1); run.n++; run.lo = Math.min(run.lo, L); run.hi = Math.max(run.hi, L); return; } flush(); } run = { a0, b0, a1, b1, n: 1, lo: L, hi: L }; };
    let m = B, st = []; const F = ops.fnArray, A = ops.argsArray, MAX = 1.6e6;
    for (let k = 0; k < F.length; k++) {
      const o = F[k], a = A[k];
      if (o === OPS.save) st.push(m); else if (o === OPS.restore) m = st.pop() || B; else if (o === OPS.transform) m = mul(m, a); else if (o === OPS.paintFormXObjectBegin) { st.push(m); if (a[0]) m = mul(m, a[0]); } else if (o === OPS.paintFormXObjectEnd) m = st.pop() || B;
      else if (o === OPS.constructPath) {
        const [O, C] = a, nx = F[k + 1], fill = nx === OPS.fill || nx === OPS.eoFill || nx === OPS.fillStroke || nx === OPS.eoFillStroke || nx === OPS.closeFillStroke, clip = nx === OPS.clip || nx === OPS.eoClip; if (clip) continue;
        let j = 0, x = 0, y = 0, sx = 0, sy = 0, n = 0, cv = 0, a0 = Infinity, b0 = Infinity, a1 = -Infinity, b1 = -Infinity; const T = [], pt = (u, v) => { const X = m[0] * u + m[2] * v + m[4], Y = m[1] * u + m[3] * v + m[5]; if (X < a0) a0 = X; if (X > a1) a1 = X; if (Y < b0) b0 = Y; if (Y > b1) b1 = Y; n++; return [X, Y]; }, ln = (p, q) => T.push(p[0], p[1], q[0], q[1]); let cur = [0, 0], s0 = cur;
        for (const q of O) {
          if (q === OPS.moveTo) { cur = s0 = pt(C[j++], C[j++]); } else if (q === OPS.lineTo) { const w = pt(C[j++], C[j++]); ln(cur, w); cur = w; } else if (q === OPS.curveTo || q === OPS.curveTo2 || q === OPS.curveTo3) { j += q === OPS.curveTo ? 4 : 2; const w = pt(C[j++], C[j++]); cur = w; cv++; } else if (q === OPS.closePath) { if (cur !== s0) ln(cur, s0); cur = s0; } else if (q === OPS.rectangle) { const X = C[j++], Y = C[j++], W = C[j++], H = C[j++], c = [pt(X, Y), pt(X + W, Y), pt(X + W, Y + H), pt(X, Y + H)]; for (let r = 0; r < 4; r++) ln(c[r], c[(r + 1) % 4]); cur = s0 = c[0]; }
        }
        const w = a1 - a0, h = b1 - b0;
        if (fill) { if ((n >= 15 || cv >= 3) && w > 0.6 && w < 40 && Math.abs(w - h) < 0.14 * Math.max(w, h)) dots.push({ x: (a0 + a1) / 2, y: (b0 + b1) / 2, r: w / 2 }); else { strip(a0, b0, a1, b1); if (n <= 8 && w + h > 4 && segs.length < MAX) for (const v of T) segs.push(v); } }
        else if (segs.length < MAX) for (const v of T) segs.push(v);
      }
    }
    flush();
    const tc = await p.getTextContent(), names = {}, nm = id => { if (id in names) return names[id]; let n = ''; try { n = p.commonObjs.get(id).name || ''; } catch { } return names[id] = n; }, texts = [];
    for (const i of tc.items) { if (!i.str || !i.str.trim()) continue; const t = mul(B, i.transform), h = Math.hypot(t[2], t[3]) || Math.hypot(t[0], t[1]); if (!h) continue; const ft = nm(i.fontName); texts.push({ s: DET.uni(i.str, ft), x: t[4], y: t[5], h: h * 0.72, w: i.width, rot: Math.atan2(t[1], t[0]), font: ft }); }
    return { texts, segs, dots, w: vp.width, h: vp.height, name: nm };
  }
  return { page };
});
