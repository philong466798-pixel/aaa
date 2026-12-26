/* Đọc DXF (ASCII): trả về nét vẽ theo lớp, chữ, kích thước. Không phụ thuộc thư viện ngoài. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.CAD = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const PI = Math.PI, RAD = PI / 180, UNIT = { 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000, 14: 100 }, UNAME = { 0: 'không ghi, coi là mm', 1: 'inch', 2: 'foot', 4: 'mm', 5: 'cm', 6: 'm', 14: 'dm' };

  /* ---------- giải mã ---------- */
  function decode(buf) {
    const u = new Uint8Array(buf), head = new TextDecoder('latin1').decode(u.subarray(0, 60000));
    if (head.startsWith('AutoCAD Binary DXF')) throw new Error('Đây là DXF nhị phân. Hãy lưu lại dạng ASCII DXF (lệnh SAVEAS trong AutoCAD).');
    const ver = (head.match(/\$ACADVER\s+1\s+(AC\d+)/) || [])[1] || 'AC1009', cp = (head.match(/\$DWGCODEPAGE\s+3\s+ANSI_(\d+)/i) || [])[1];
    let enc = 'utf-8'; if (ver < 'AC1021') enc = cp ? 'windows-' + cp : 'windows-1252';
    if (enc !== 'utf-8') { try { const t = new TextDecoder('utf-8', { fatal: true }).decode(u); return t; } catch { } }
    try { return new TextDecoder(enc).decode(u); } catch { return new TextDecoder('windows-1252').decode(u); }
  }
  // Ký hiệu đặc biệt của AutoCAD
  const special = s => s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').replace(/%%[uUoOkK]/g, '').replace(/%%(\d{3})/g, (_, d) => String.fromCharCode(+d)).replace(/%%%/g, '%');
  function mtext(s) {
    s = s.replace(/\\\\/g, '\u0001').replace(/\\\{/g, '\u0002').replace(/\\\}/g, '\u0003');
    s = s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\M\+\d[0-9A-Fa-f]{4}/g, '');
    s = s.replace(/\\S([^;]*?)[\^#/]([^;]*);/g, (_, a, b) => a.trim() + (b.trim() ? (a.trim() ? '/' : '') + b.trim() : '')).replace(/\\[fFHWQTACpc][^;\\{}]*;/g, '').replace(/\\~/g, '\u00a0').replace(/\\[LlOoKk]/g, '').replace(/\\[PX]/g, '\n').replace(/\^J/g, '\n').replace(/\^I/g, ' ').replace(/[{}]/g, '');
    return special(s).replace(/\u0001/g, '\\').replace(/\u0002/g, '{').replace(/\u0003/g, '}');
  }

  /* ---------- bảng màu ACI ---------- */
  function aci(c) {
    if (c === 7 || c == null || c < 1 || c > 255) return '#fff'; const B = { 1: '#f00', 2: '#ff0', 3: '#0f0', 4: '#0ff', 5: '#4b5dff', 6: '#f0f', 8: '#8a8a8a', 9: '#c0c0c0' }; if (B[c]) return B[c];
    if (c >= 250) { const v = [80, 105, 130, 160, 200, 255][c - 250]; return `rgb(${v},${v},${v})`; }
    const h = Math.floor((c - 10) / 10) * 15 / 60, k = Math.max(110, [255, 190, 155, 125, 110][(c % 10) >> 1]), lo = c % 2 ? k / 2 : 0, x = lo + (k - lo) * (1 - Math.abs(h % 2 - 1)), q = [[k, x, lo], [x, k, lo], [lo, k, x], [lo, x, k], [x, lo, k], [k, lo, x]][Math.floor(h) % 6]; return `rgb(${q.map(Math.round).join()})`;
  }
  const rgb = v => { const r = v >> 16 & 255, g = v >> 8 & 255, b = v & 255; return r + g + b < 90 ? '#fff' : `rgb(${r},${g},${b})`; };

  /* ---------- đọc cặp mã, giá trị ---------- */
  function parse(txt) {
    const L = txt.split(/\r\n|\n|\r/), n = L.length - 1; let p = 0, code = 0, val = '';
    const next = () => { if (p >= n) { code = 0; val = 'EOF'; return false; } code = parseInt(L[p], 10); val = L[p + 1]; p += 2; return true; };
    const D = { head: {}, layers: {}, styles: {}, blocks: {}, ents: [], skipped: {} };
    // đọc một thực thể: mảng các cặp
    const entity = () => { const e = { t: val.trim(), g: [] }; while (next() && code !== 0) e.g.push(code, val); return e; };
    const list = stop => { const out = []; let cur = null; while (val.trim() !== stop && val.trim() !== 'EOF') { const e = entity(); if (e.t === 'VERTEX' || e.t === 'ATTRIB') { if (cur) (cur.sub = cur.sub || []).push(e); else out.push(e); } else if (e.t === 'SEQEND') cur = null; else { out.push(e); if (e.t === 'POLYLINE' || (e.t === 'INSERT' && +get(e, 66))) cur = e; else cur = null; } } return out; };
    next(); if (Number.isNaN(code)) throw new Error('Tệp không phải DXF.');
    while (val.trim() !== 'EOF') {
      if (code === 0 && val.trim() === 'SECTION') {
        next(); const s = val.trim(); next();
        if (s === 'HEADER') { let k = ''; while (!(code === 0)) { if (code === 9) { k = val.trim(); D.head[k] = {}; } else if (k) D.head[k][code] = val.trim(); if (!next()) break; } }
        else if (s === 'TABLES') { while (val.trim() !== 'ENDSEC' && val.trim() !== 'EOF') { if (code === 0 && val.trim() === 'LAYER') { const e = entity(), nm = get(e, 2) || '', c = +(get(e, 62) ?? 7), tc = get(e, 420); D.layers[nm] = { name: nm, color: tc != null ? rgb(+tc) : aci(Math.abs(c)), off: c < 0 || !!(+(get(e, 70) || 0) & 1), aci: Math.abs(c) }; } else if (code === 0 && val.trim() === 'STYLE') { const e = entity(); D.styles[(get(e, 2) || '').toLowerCase()] = get(e, 3) || ''; const x = e.g.findIndex((v, k) => k % 2 === 0 && v === 1000); if (x >= 0 && !D.styles[(get(e, 2) || '').toLowerCase()]) D.styles[(get(e, 2) || '').toLowerCase()] = e.g[x + 1]; } else if (!next()) break; } }
        else if (s === 'BLOCKS') { while (val.trim() !== 'ENDSEC' && val.trim() !== 'EOF') { if (code === 0 && val.trim() === 'BLOCK') { const b = entity(); D.blocks[(get(b, 2) || '').toLowerCase()] = { x: +get(b, 10) || 0, y: +get(b, 20) || 0, ents: list('ENDBLK') }; } else if (!next()) break; } }
        else if (s === 'ENTITIES') D.ents = list('ENDSEC');
        else while (!(code === 0 && val.trim() === 'ENDSEC')) if (!next()) break;
      }
      if (!next()) break;
    }
    return D;
  }
  const get = (e, c) => { const g = e.g; for (let k = 0; k < g.length; k += 2) if (g[k] === c) return typeof g[k + 1] === 'string' ? g[k + 1].trim() : g[k + 1]; };
  const num = (e, c, d = 0) => { const v = parseFloat(get(e, c)); return Number.isFinite(v) ? v : d; };
  const pts = (e, cx = 10, cy = 20) => { const P = [], g = e.g; let q = null; for (let k = 0; k < g.length; k += 2) { if (g[k] === cx) { q = [parseFloat(g[k + 1]), 0]; P.push(q); } else if (g[k] === cy && q) { q[1] = parseFloat(g[k + 1]); q = null; } } return P; };

  /* ---------- hình học ---------- */
  const arcPts = (cx, cy, r, a0, a1) => { let d = a1 - a0; while (d <= 1e-12) d += 2 * PI; const n = Math.max(6, Math.ceil(d / (PI / 24))), P = []; for (let k = 0; k <= n; k++) { const a = a0 + d * k / n; P.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); } return P; };
  function bulge(P, x0, y0, x1, y1, b) { // cung giữa hai đỉnh, b = tan(góc/4)
    const th = 4 * Math.atan(b), dx = x1 - x0, dy = y1 - y0, c = Math.hypot(dx, dy); if (!c || Math.abs(b) < 1e-9) { P.push(x1, y1); return; }
    const r = c / 2 / Math.sin(Math.abs(th) / 2), h = r * Math.cos(th / 2) * Math.sign(b), mx = (x0 + x1) / 2 - dy / c * h, my = (y0 + y1) / 2 + dx / c * h, a = Math.atan2(y0 - my, x0 - mx), n = Math.max(3, Math.ceil(Math.abs(th) / (PI / 16)));
    for (let k = 1; k <= n; k++) { const q = a + th * k / n; P.push(mx + r * Math.cos(q), my + r * Math.sin(q)); }
  }
  function spline(e) {
    const C = pts(e), deg = num(e, 71, 3), K = [], W = []; for (let k = 0; k < e.g.length; k += 2) { if (e.g[k] === 40) K.push(parseFloat(e.g[k + 1])); if (e.g[k] === 41) W.push(parseFloat(e.g[k + 1])); }
    if (C.length < 2 || K.length < C.length + deg + 1) return (C.length > 1 ? C : pts(e, 11, 21)).flat(); const out = [], n = Math.min(600, (C.length - deg) * 8), a = K[deg], b = K[C.length];
    for (let s = 0; s <= n; s++) { const t = Math.min(a + (b - a) * s / n, b - (b - a) * 1e-9); let k = deg; while (k < C.length - 1 && t >= K[k + 1]) k++; const d = []; for (let j = 0; j <= deg; j++) { const q = k - deg + j, w = W[q] ?? 1; d.push([C[q][0] * w, C[q][1] * w, w]); }
      for (let r = 1; r <= deg; r++) for (let j = deg; j >= r; j--) { const den = K[j + 1 + k - r] - K[j + k - deg], al = den ? (t - K[j + k - deg]) / den : 0; for (let m = 0; m < 3; m++) d[j][m] = (1 - al) * d[j - 1][m] + al * d[j][m]; } out.push(d[deg][0] / d[deg][2], d[deg][1] / d[deg][2]); }
    return out;
  }
  const poly = (V, closed) => { const P = [V[0][0], V[0][1]]; const n = V.length; for (let k = 0; k < (closed ? n : n - 1); k++) { const a = V[k], b = V[(k + 1) % n]; bulge(P, a[0], a[1], b[0], b[1], a[2] || 0); } return P; };
  function hatch(e) { // chỉ lấy biên
    const g = e.g, out = []; let k = 0; while (k < g.length && g[k] !== 91) k += 2; if (k >= g.length) return out; let np = +g[k + 1]; k += 2; const rd = c => { while (k < g.length && g[k] !== c) k += 2; const v = parseFloat(g[k + 1]); k += 2; return v; };
    while (np-- > 0 && k < g.length) {
      const fl = rd(92); if (fl & 2) { const hb = rd(72), cl = rd(73), n = rd(93), V = []; for (let q = 0; q < n; q++) { const x = rd(10), y = rd(20); V.push([x, y, hb && g[k] === 42 ? rd(42) : 0]); } if (V.length > 1) out.push(poly(V, cl !== 0)); }
      else { const n = rd(93); let P = []; for (let q = 0; q < n && k < g.length; q++) { const t = rd(72); let S = []; if (t === 1) S = [rd(10), rd(20), rd(11), rd(21)]; else if (t === 2) { const x = rd(10), y = rd(20), r = rd(40), a = rd(50) * RAD, b = rd(51) * RAD, cw = rd(73); S = cw ? arcPts(x, y, r, a, b) : arcPts(x, -y, r, a, b).map((v, j) => j % 2 ? -v : v); } else if (t === 3) { const x = rd(10), y = rd(20), mx = rd(11), my = rd(21), q2 = rd(40), a = rd(50) * RAD, b = rd(51) * RAD, cw = rd(73), s = cw ? 1 : -1; for (let j = 0; j <= 32; j++) { const u = s * (a + (b - a) * j / 32); S.push(x + mx * Math.cos(u) - my * q2 * Math.sin(u), y + my * Math.cos(u) + mx * q2 * Math.sin(u)); } } else break; P = P.concat(S); } if (P.length > 3) out.push(P); }
      if (g[k] === 97) { let m = rd(97); while (m-- > 0 && g[k] === 330) k += 2; }
    }
    return out;
  }

  /* ---------- trải khối, gom theo lớp ---------- */
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  function flatten(D, paper = false, size = t => t.length * 0.76, MAX = 3e6) {
    const G = new Map(), T = [], dims = [], skip = {}, dots = []; let cnt = 0, full = false, box = [Infinity, Infinity, -Infinity, -Infinity];
    const grp = (ly, col, fill) => { const k = ly + '|' + col + '|' + fill; let g = G.get(k); if (!g) G.set(k, g = { layer: ly, color: col, fill, subs: [] }); return g; };
    const put = (P, c, m, fill) => { if (P.length < 4 || full) return; const Q = new Array(P.length); for (let k = 0; k < P.length; k += 2) { const x = m[0] * P[k] + m[2] * P[k + 1] + m[4], y = m[1] * P[k] + m[3] * P[k + 1] + m[5]; if (!Number.isFinite(x + y)) return; Q[k] = x; Q[k + 1] = y; if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; } cnt += P.length; if (cnt > MAX) full = true; grp(c.ly, c.col, fill || 0).subs.push(Q); return Q; };
    const text = (s, x, y, h, rot, c, m, e, ax = 0, ay = 0, wf = 1) => {
      s = s.replace(/\s+$/, ''); if (!s.trim()) return; const ux = Math.cos(rot), uy = Math.sin(rot), X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5], dx = m[0] * ux + m[2] * uy, dy = m[1] * ux + m[3] * uy, k = Math.hypot(dx, dy) || 1, H = h * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || h, w = size(s) * H * wf, r = Math.atan2(dy, dx), st = (get(e, 7) || 'standard').toLowerCase();
      const px = X - Math.cos(r) * ax * w + Math.sin(r) * ay * H, py = Y - Math.sin(r) * ax * w - Math.cos(r) * ay * H; if (!Number.isFinite(px + py)) return; T.push({ s, x: px, y: py, h: H, w, rot: r, font: D.styles[st] || st, layer: c.ly, col: c.col, wf });
      if (px < box[0]) box[0] = px; if (py < box[1]) box[1] = py; if (px > box[2]) box[2] = px; if (py > box[3]) box[3] = py;
    };
    const run = (ents, m, par, dep) => {
      for (const e of ents) {
        if (full) return; if (dep === 0 && (get(e, 67) === '1') !== paper) continue; if (get(e, 60) === '1') continue;
        let ly = get(e, 8) || '0'; if (ly === '0' && par) ly = par.ly; const c62 = get(e, 62), c420 = get(e, 420), col = c420 != null ? rgb(+c420) : c62 == null || c62 === '256' ? (D.layers[ly]?.color || '#fff') : c62 === '0' ? (par?.col || '#fff') : aci(+c62), c = { ly, col };
        const M = num(e, 230, 1) < 0 ? mul(m, [-1, 0, 0, 1, 0, 0]) : m; // hệ toạ độ vật thể lật
        switch (e.t) {
          case 'LINE': put([num(e, 10), num(e, 20), num(e, 11), num(e, 21)], c, m); break;
          case 'LWPOLYLINE': { const V = [], g = e.g; let wd = num(e, 43); for (let k = 0; k < g.length; k += 2) { if (g[k] === 10) V.push([parseFloat(g[k + 1]), 0, 0]); else if (g[k] === 20 && V.length) V[V.length - 1][1] = parseFloat(g[k + 1]); else if (g[k] === 42 && V.length) V[V.length - 1][2] = parseFloat(g[k + 1]) || 0; else if (g[k] === 40 && !wd) wd = parseFloat(g[k + 1]) || 0; }
            if (V.length > 1) { const cl = !!(num(e, 70) & 1), Q = put(poly(V, cl), c, M); if (cl && V.length === 2 && wd > 0 && Q && Math.abs(Math.abs(V[0][2]) - 1) < 0.05) dot(V, wd, M, c); } break; }
          case 'POLYLINE': { const fl = num(e, 70); if (fl & 80) { skip['lưới 3D'] = (skip['lưới 3D'] || 0) + 1; break; } const V = (e.sub || []).filter(v => v.t === 'VERTEX' && !(num(v, 70) & 16)).map(v => [num(v, 10), num(v, 20), num(v, 42)]); if (V.length > 1) { put(poly(V, !!(fl & 1)), c, fl & 8 ? m : M); const wd = num(e, 40); if ((fl & 1) && V.length === 2 && wd > 0) dot(V, wd, M, c); } break; }
          case 'CIRCLE': { const x = num(e, 10), y = num(e, 20), r = num(e, 40); put(arcPts(x, y, r, 0, 2 * PI), c, M); circ(x, y, r, M); break; }
          case 'ARC': put(arcPts(num(e, 10), num(e, 20), num(e, 40), num(e, 50) * RAD, num(e, 51) * RAD), c, M); break;
          case 'ELLIPSE': { const x = num(e, 10), y = num(e, 20), a = num(e, 11), b = num(e, 21), q = num(e, 40, 1), t0 = num(e, 41), t1 = num(e, 42, 2 * PI), n = 48, P = []; for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n; P.push(x + a * Math.cos(t) - b * q * Math.sin(t), y + b * Math.cos(t) + a * q * Math.sin(t)); } put(P, c, m); break; }
          case 'SPLINE': put(spline(e), c, m); break;
          case 'LEADER': put(pts(e).flat(), c, m); break;
          case 'MULTILEADER': case 'MLEADER': { const g = e.g; let inL = false, P = [], tx = null, tp = null; for (let k = 0; k < g.length; k += 2) { const v = String(g[k + 1]).trim(); if (v === 'LEADER_LINE{') { inL = true; P = []; } else if (inL && g[k] === 10) P.push(parseFloat(v), 0); else if (inL && g[k] === 20 && P.length) P[P.length - 1] = parseFloat(v); else if (v === '}' && inL) { put(P, c, m); inL = false; } if (g[k] === 304 && !/\{$/.test(v)) tx = (tx || '') + g[k + 1]; if (g[k] === 12) tp = [parseFloat(v), 0]; if (g[k] === 22 && tp && !tp[2]) { tp[1] = parseFloat(v); tp[2] = 1; } } if (tx && tp) { const h = num(e, 41) || num(e, 40) || 2.5; mtext(tx).split('\n').forEach((s, k) => text(s, tp[0], tp[1] - k * 1.6 * h, h, 0, c, m, e, 0, 1)); } break; }
          case 'SOLID': case 'TRACE': case '3DFACE': { const q = [10, 11, 12, 13].filter(k => get(e, k) != null).map(k => [num(e, k), num(e, k + 10)]); if (q.length > 2) { const o = e.t === '3DFACE' || q.length < 4 ? q : [q[0], q[1], q[3], q[2]]; put([...o, o[0]].flat(), c, M, e.t === '3DFACE' ? 0 : 1); } break; }
          case 'HATCH': { const sol = num(e, 70) === 1; for (const P of hatch(e)) { const Q = put(P, c, M, sol ? 1 : 2); if (sol && Q) round(Q); } break; }
          case 'TEXT': case 'ATTRIB': { const h = num(e, 40, 2.5), a = num(e, 72), b = num(e, 73), al = (a || b) && get(e, 11) != null; let x = num(e, al ? 11 : 10), y = num(e, al ? 21 : 20); if (a === 3 || a === 5) { x = num(e, 10); y = num(e, 20); } if (num(e, 70) & 1 && e.t === 'ATTRIB') break; text(special(get(e, 1) || ''), x, y, h, num(e, 50) * RAD, c, M, e, al ? (a === 1 || a === 4 ? 0.5 : a === 2 ? 1 : 0) : 0, al ? (a === 4 ? 0.5 : [0, 0, 0.5, 1][b] || 0) : 0, num(e, 41, 1)); break; }
          case 'MTEXT': { let s = ''; for (let k = 0; k < e.g.length; k += 2) if (e.g[k] === 3 || e.g[k] === 1) s += e.g[k + 1]; const h = num(e, 40, 2.5), at = num(e, 71, 1), L = mtext(s).split('\n'), dir = get(e, 11) != null, rot = dir ? Math.atan2(num(e, 21), num(e, 11)) : num(e, 50) * RAD, ls = 1.62 * h * num(e, 44, 1), H = h + (L.length - 1) * ls, ax = [0, 0.5, 1][(at - 1) % 3], top = [0, H / 2, H][Math.floor((at - 1) / 3)], fw = (s.match(/\\W([\d.]+);/) || [])[1]; const x = num(e, 10), y = num(e, 20); L.forEach((t, k) => { const o = top - h - k * ls; text(t, x - Math.sin(rot) * o, y + Math.cos(rot) * o, h, rot, c, m, e, ax, 0, +fw || 1); }); break; }
          case 'DIMENSION': { const b = D.blocks[(get(e, 2) || '').toLowerCase()], ov = get(e, 1), v = num(e, 42, NaN), ty = num(e, 70) & 15; if (ty < 2 && Number.isFinite(v)) { const x = num(e, 11), y = num(e, 21); dims.push({ v, s: ov ? mtext(ov).trim() : '', x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5], ly }); } if (b) run(b.ents, mul(m, [1, 0, 0, 1, -b.x + num(e, 12), -b.y + num(e, 22)]), c, dep + 1); else if (ty < 2) { const P = [[13, 23], [14, 24]].map(([p, q]) => [num(e, p), num(e, q)]); put(P.flat(), c, m); text(ov || String(Math.round(v)), num(e, 11), num(e, 21), num(e, 140, 2.5), 0, c, m, e, 0.5, 0.5); } break; }
          case 'INSERT': case 'ACAD_TABLE': { for (const a of e.sub || []) if (a.t === 'ATTRIB') run([a], m, c, dep + 1); const b = D.blocks[(get(e, 2) || '').toLowerCase()]; if (!b || dep > 14) break; const sx = num(e, 41, 1) || 1, sy = num(e, 42, 1) || 1, r = num(e, 50) * RAD, C = Math.cos(r), S = Math.sin(r), nc = Math.max(1, Math.min(200, num(e, 70, 1))), nr = Math.max(1, Math.min(200, num(e, 71, 1))), dx = num(e, 44), dy = num(e, 45);
            for (let q = 0; q < (e.t === 'INSERT' ? nc : 1); q++) for (let w = 0; w < (e.t === 'INSERT' ? nr : 1); w++) { const ox = q * dx, oy = w * dy, A = [C * sx, S * sx, -S * sy, C * sy, num(e, 10) + C * ox - S * oy, num(e, 20) + S * ox + C * oy]; run(b.ents, mul(M, mul(A, [1, 0, 0, 1, -b.x, -b.y])), c, dep + 1); } break; }
          case 'ATTDEF': case 'VIEWPORT': case 'POINT': case 'WIPEOUT': case 'VERTEX': case 'OLE2FRAME': break;
          default: skip[e.t] = (skip[e.t] || 0) + 1;
        }
      }
    };
    const at = (x, y, m) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], sc = m => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    const dot = (V, wd, m, c) => { const r = Math.hypot(V[1][0] - V[0][0], V[1][1] - V[0][1]) / 2 + wd / 2, q = at((V[0][0] + V[1][0]) / 2, (V[0][1] + V[1][1]) / 2, m); dots.push({ x: q[0], y: q[1], r: r * sc(m) }); put(arcPts(q[0], q[1], r * sc(m), 0, 2 * PI), c, [1, 0, 0, 1, 0, 0], 1); };
    const circles = [], circ = (x, y, r, m) => { const q = at(x, y, m); circles.push({ x: q[0], y: q[1], r: r * sc(m) }); };
    const round = Q => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let k = 0; k < Q.length; k += 2) { a = Math.min(a, Q[k]); c = Math.max(c, Q[k]); b = Math.min(b, Q[k + 1]); d = Math.max(d, Q[k + 1]); } const w = c - a, h = d - b; if (Q.length >= 16 && Math.abs(w - h) < 0.1 * w) dots.push({ x: (a + c) / 2, y: (b + d) / 2, r: w / 2 }); };
    run(D.ents, [1, 0, 0, 1, 0, 0], null, 0);
    return { groups: [...G.values()], texts: T, dims, dots, circles, box: Number.isFinite(box[0]) ? box : [0, 0, 1, 1], skip, full, n: cnt };
  }
  function read(txt, size) {
    const D = parse(txt), u = +(D.head.$INSUNITS?.[70] || 0), model = flatten(D, false, size), pap = flatten(D, true, size), pages = [];
    if (model.n || model.texts.length) pages.push({ name: 'Model', ...model }); if (pap.n > 40) pages.push({ name: 'Layout', ...pap }); if (!pages.length) throw new Error('Tệp DXF không có nét vẽ nào đọc được.');
    return { pages, layers: D.layers, unit: UNIT[u] || 1, uname: UNAME[u] || UNAME[0], ver: D.head.$ACADVER?.[1] };
  }

  /* ---------- bản vẽ mẫu (có cài sẵn vài lỗi ghi chú để thử phần soát) ---------- */
  function sample() {
    const o = [], g = (...a) => { for (let k = 0; k < a.length; k += 2) o.push(a[k], a[k + 1]); };
    const LY = [['TRUC', 8], ['BETONG', 4], ['THEP', 1], ['KICHTHUOC', 3], ['CHU', 7], ['KHUNG', 9]];
    g(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1021', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, LY.length); for (const [n, c] of LY) g(0, 'LAYER', 2, n, 70, 0, 62, c, 6, 'CONTINUOUS'); g(0, 'ENDTAB', 0, 'ENDSEC');
    // khối chấm thép và ký hiệu trục
    g(0, 'SECTION', 2, 'BLOCKS', 0, 'BLOCK', 8, 0, 2, 'CHAM', 70, 0, 10, 0, 20, 0, 0, 'LWPOLYLINE', 8, 0, 90, 2, 70, 1, 43, 0.5, 10, -0.25, 20, 0, 42, 1, 10, 0.25, 20, 0, 42, 1, 0, 'ENDBLK', 8, 0, 0, 'BLOCK', 8, 0, 2, 'TRON', 70, 0, 10, 0, 20, 0, 0, 'CIRCLE', 8, 0, 10, 0, 20, 0, 40, 1, 0, 'ENDBLK', 8, 0, 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
    const L = (ly, a, b, c, d) => g(0, 'LINE', 8, ly, 10, a, 20, b, 11, c, 21, d), T = (s, x, y, h = 40, rot = 0, al = 1, ly = 'CHU') => g(0, 'TEXT', 8, ly, 10, x, 20, y, 11, x, 21, y, 40, h, 1, s.replace(/Ø/g, '%%c'), 50, rot, 72, al), P = (ly, Q, cl = 1) => { g(0, 'LWPOLYLINE', 8, ly, 90, Q.length / 2, 70, cl); for (let k = 0; k < Q.length; k += 2) g(10, Q[k], 20, Q[k + 1]); }, R = (ly, x, y, w, h) => P(ly, [x, y, x + w, y, x + w, y + h, x, y + h]), B = (n, x, y, s, ly) => g(0, 'INSERT', 8, ly, 2, n, 10, x, 20, y, 41, s, 42, s);
    const dimH = (x0, x1, y, v, h) => { L('KICHTHUOC', x0, y, x1, y); for (const x of [x0, x1]) L('KICHTHUOC', x - h * .4, y - h * .4, x + h * .4, y + h * .4); T(String(v ?? Math.round(x1 - x0)), (x0 + x1) / 2, y + h * .35, h, 0, 1, 'KICHTHUOC'); }, dimV = (x, y0, y1, v, h) => { L('KICHTHUOC', x, y0, x, y1); for (const y of [y0, y1]) L('KICHTHUOC', x - h * .4, y - h * .4, x + h * .4, y + h * .4); T(String(v ?? Math.round(y1 - y0)), x - h * .35, (y0 + y1) / 2, h, 90, 1, 'KICHTHUOC'); };
    // mặt bằng dầm
    const X = [0, 6000, 12000, 18000], Y = [0, 5400, 8400], H = 260; X.forEach((x, k) => { L('TRUC', x, -1900, x, 9600); B('TRON', x, -2300, 400, 'TRUC'); T(String(k + 1), x, -2430, H); }); Y.forEach((y, k) => { L('TRUC', -1900, y, 19200, y); B('TRON', -2300, y, 400, 'TRUC'); T('ABC'[k], -2300, y - 130, H); });
    for (let k = 0; k < 3; k++) dimH(X[k], X[k + 1], -900, null, H); dimH(0, 18000, -1500, 18200, H); dimV(-900, 0, 5400, null, H); dimV(-900, 5400, 8400, null, H); dimV(-1500, 0, 8400, null, H);
    for (const y of Y) { L('BETONG', 200, y - 125, 17800, y - 125); L('BETONG', 200, y + 125, 17800, y + 125); } for (const x of X) { L('BETONG', x - 110, 200, x - 110, 8200); L('BETONG', x + 110, 200, x + 110, 8200); for (const y of Y) R('BETONG', x - 200, y - 200, 400, 400); }
    for (let k = 0; k < 3; k++) { const x = (X[k] + X[k + 1]) / 2; T('D1 (250x500)', x, 220, H); T('D1 (250x500)', x, 5620, H); T(k === 1 ? 'D2 (250x400)' : 'D2 (250x450)', x, 8620, H); T('S120', x, 2700, H); } for (const x of X.slice(1, 3)) T('D3 (220x400)', x - 250, 2700, H, 90); T('MẶT BẰNG KẾT CẤU TẦNG 2  TL 1/100', 9000, -3500, 380);
    // mặt cắt
    const S = 4, h = 150, rec = (x, y, b, d) => { R('BETONG', x, y, b * S, d * S); const c = 25 * S; R('THEP', x + c, y + c, b * S - 2 * c, d * S - 2 * c); }, dots = (x, y, b, n, yy, q = 20) => { for (let k = 0; k < n; k++) B('CHAM', x + S * (45 + (b - 90) * k / (n - 1)), y + S * yy, q * S, 'THEP'); };
    const sec = (nm, x, b, d, top, bot, dai) => { const y = -9200; rec(x, y, b, d); dots(x, y, b, top[0], d - 45); if (top[2]) dots(x, y, b, top[2], d - 95); dots(x, y, b, bot[0], 45); dimH(x, x + b * S, y - 420, b, h); dimV(x - 420, y, y + d * S, d, h); T(`${top[0]}Ø${top[1]}`, x + b * S + 250, y + d * S - 330, h, 0, 0); if (top[2]) T(`${top[2]}Ø${top[3]}`, x + b * S + 250, y + d * S - 680, h, 0, 0); T(`${bot[0]}Ø${bot[1]}`, x + b * S + 250, y + 210, h, 0, 0); T(dai, x + b * S + 250, y + d * S * .45, h, 0, 0); T(`MẶT CẮT ${nm} - ${nm}`, x + b * S / 2, y - 1000, 200); T('TL: 1/25', x + b * S / 2, y - 1300, 130); };
    sec('1', 600, 250, 500, [2, 20, 2, 18], [2, 18], 'Ø8a100'); sec('2', 5000, 250, 500, [2, 20], [4, 20], 'Ø8a200');
    { const x = 9400, y = -9000, b = 400; rec(x, y, b, b); for (const v of [45, 45 + 310 / 3, 45 + 620 / 3, 355]) { dots(x, y, b, v === 45 || v === 355 ? 4 : 2, v); } dimH(x, x + b * S, y - 420, b, h); dimV(x - 420, y, y + b * S, b, h); T('4Ø20', x + b * S / 2, y + b * S + 180, h); T('4Ø20', x + b * S + 320, y + b * S / 2, h, 90); T('Ø8a150', x + b * S + 420, y + 200, h, 0, 0); T('MẶT CẮT C1 - C1', x + b * S / 2, y - 1000, 200); T('TL: 1/25', x + b * S / 2, y - 1300, 130); }
    // ghi chú và thống kê
    ['GHI CHÚ:', '- Bê tông B25: Rb = 14.5 MPa; Rbt = 1.2 MPa; Eb = 30000 MPa', '- Thép dọc CB400-V: Rs = 350 MPa', '- Thép đai CB240-T: Rs = 210 MPa', '- Lớp bê tông bảo vệ dầm, cột 25 mm; sàn 15 mm', '- Thiết kế theo TCVN 5574:2018, TCVN 2737:1995'].forEach((s, k) => T(s, 13800, -5200 - k * 330, 160, 0, 0));
    const C = [13800, 14400, 15200, 16200, 17100, 18000, 19200, 20500], rowT = (r, y) => r.forEach((s, k) => T(String(s), (C[k] + (C[k + 1] ?? 21700)) / 2, y, 140)); T('BẢNG THỐNG KÊ CỐT THÉP', 17700, -7700, 180); rowT(['SỐ', 'HÌNH', 'Ø', 'DÀI', '1 CK', 'TB', 'TỔNG m', 'KG'], -8050);
    const RW = [[1, 5900, 20, 5900, 2, 12, 70.8, 174.6], [2, 5900, 18, 5900, 2, 12, 70.8, 141.4], [3, 1400, 8, 1400, 38, 228, 319.2, 196.8]]; RW.forEach((r, k) => { L('KHUNG', 13800, -8130 - k * 330, 21700, -8130 - k * 330); rowT(r, -8390 - k * 330); }); L('KHUNG', 13800, -9120, 21700, -9120);
    R('KHUNG', -3400, -11200, 25800, 21600); g(0, 'ENDSEC', 0, 'EOF'); return o.join('\r\n') + '\r\n';
  }
  return { sample, decode, parse, flatten, read, mtext, special, aci };
});
