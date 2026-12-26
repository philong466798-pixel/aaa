/* Đọc hiểu bản vẽ kết cấu: ghép chữ, chuyển mã VNI/TCVN3, nhận dạng tiết diện, soát ghi chú.
   Dữ liệu vào: chữ {s,x,y,h,w,rot,font} (trục y hướng lên), chấm thép {x,y,r}. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js')); else root.DET = make(root.KC);
})(typeof self !== 'undefined' ? self : this, function (KC) {
  'use strict';
  const f = KC.fmt, DB = [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32, 36, 40], kgm = d => Math.PI * d * d / 4 * 0.00785;

  /* ---------- bảng mã ---------- */
  const VNI = (() => {
    const T = { 'aà': 'ầ', 'aá': 'ấ', 'aå': 'ẩ', 'aã': 'ẫ', 'aä': 'ậ', 'aâ': 'â', 'aê': 'ă', 'aè': 'ằ', 'aé': 'ắ', 'aú': 'ẳ', 'aü': 'ẵ', 'aë': 'ặ', 'eâ': 'ê', 'eà': 'ề', 'eá': 'ế', 'eå': 'ể', 'eã': 'ễ', 'eä': 'ệ', 'oâ': 'ô', 'oà': 'ồ', 'oá': 'ố', 'oå': 'ổ', 'oã': 'ỗ', 'oä': 'ộ' };
    const S = { ø: 0, ù: 1, û: 2, õ: 3, ï: 4 }, B = { a: 'àáảãạ', e: 'èéẻẽẹ', o: 'òóỏõọ', u: 'ùúủũụ', y: 'ỳýỷỹỵ', ô: 'ờớởỡợ', ö: 'ừứửữự' }; for (const b in B) for (const k in S) T[b + k] = B[b][S[k]];
    const one = { ô: 'ơ', ö: 'ư', æ: 'ỉ', ó: 'ĩ', ò: 'ị', î: 'ỵ', ñ: 'đ' }, M = {}; for (const k in T) { const U = T[k].toUpperCase(); M[k] = T[k]; M[k.toUpperCase()] = U; M[k[0].toUpperCase() + k[1]] = U; M[k[0] + k[1].toUpperCase()] = T[k]; } for (const k in one) { M[k] = one[k]; M[k.toUpperCase()] = one[k].toUpperCase(); } return M;
  })();
  const vni = s => s.replace(/[aeouyôöAEOUYÔÖ][àáåãäâêèéúüëøùûõïÀÁÅÃÄÂÊÈÉÚÜËØÙÛÕÏ]|[ôöæóòîñÔÖÆÓÒÎÑ]/g, m => VNI[m] ?? (VNI[m[0]] ?? m[0]) + (m[1] || ''));
  const T3 = (() => { const a = 'µ¸¶·¹¨»¾¼½Æ©ÇÊÈÉË®ÌÐÎÏÑªÒÕÓÔÖ×ÝØÜÞßãáâä«åèæçé¬êíëìîïóñòô\u00adõøö÷ùúýûüþ¡¢§£¤¥¦', b = 'àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵĂÂĐÊÔƠƯ'; return Object.fromEntries([...a].map((c, k) => [c, [...b][k]])); })();
  const tcvn3 = (s, up) => { const t = s.replace(/[\u00a1-\u00ff\u00ad]/g, (c, k) => c === 'Ø' && /\d/.test(s[k + 1] || '') ? c : T3[c] ?? c); return up ? t.toUpperCase() : t; };
  const uni = (s, font = '', force) => { const F = font.replace(/^[A-Z]{6}\+/, ''); if (/^\.?vn(i)?[-_ ]?/i.test(F) || force) { if (force === 'vni' || /^vni/i.test(F)) return vni(s); if (force === 'tcvn3' || /^\.?vn/i.test(F)) return tcvn3(s, /h(\.ttf)?$/i.test(F) && /^\.vn/i.test(F)); } return s; };
  const norm = s => s.normalize('NFC').replace(/[ΦφϕФф∅⌀]/g, 'Ø').replace(/[\u00a0\u2002-\u200a\u202f]/g, ' ').replace(/[–—−]/g, '-').replace(/×/g, 'x');
  // Đoán mã cho cả bản vẽ khi tên phông không cho biết
  function guess(T) { let n = 0, a = 0; for (const t of T) { if (/[ơưăđƠƯĂĐẠ-ỹ]/.test(t.s)) n++; if (/[aeouAEOU][øûåäëØÛÅÄË]|ñ|Ñ/.test(t.s)) a++; } return n === 0 && a >= 3 ? 'vni' : ''; }

  /* ---------- ghép chữ thành dòng ---------- */
  function lines(T) {
    const B = new Map(); for (const t of T) { const q = Math.round(t.rot / (Math.PI / 36)); if (!B.has(q)) B.set(q, []); B.get(q).push(t); }
    const out = []; for (const [q, L] of B) {
      const r = q * Math.PI / 36, C = Math.cos(r), S = Math.sin(r), P = L.map(t => ({ t, u: t.x * C + t.y * S, v: -t.x * S + t.y * C })).sort((a, b) => a.u - b.u), open = [];
      for (const p of P) {
        let best = null, bg = Infinity; for (let k = open.length - 1; k >= 0; k--) { const o = open[k]; if (p.u - o.end > 3 * o.h) { if (p.u - o.end > 40 * o.h) open.splice(k, 1); continue; } const H = Math.max(o.h, p.t.h), g = p.u - o.end; if (Math.abs(p.v - o.v) < 0.5 * H && g < 0.55 * H && g > -0.6 * H && Math.min(o.h, p.t.h) > 0.38 * H && Math.abs(g) < bg) { best = o; bg = Math.abs(g); } }
        if (best) { const g = p.u - best.end; best.s += (g > 0.22 * Math.max(best.h, p.t.h) && !/\s$/.test(best.s) ? ' ' : '') + p.t.s; best.end = Math.max(best.end, p.u + p.t.w); best.h = Math.max(best.h, p.t.h); if (p.t.h >= best.h * 0.95) best.v = p.v; best.parts.push(p.t); }
        else { const o = { s: p.t.s, u: p.u, v: p.v, end: p.u + p.t.w, h: p.t.h, rot: r, parts: [p.t] }; open.push(o); out.push(o); }
      }
      for (const o of out) if (o.x == null) { o.w = o.end - o.u; o.x = o.u * C - o.v * S; o.y = o.u * S + o.v * C; o.cx = o.x + (o.w * C - o.h * 0.7 * S) / 2; o.cy = o.y + (o.w * S + o.h * 0.7 * C) / 2; o.s = norm(o.s).replace(/\s+/g, ' ').trim(); o.hz = Math.abs(S) < 0.1; o.vt = Math.abs(C) < 0.1; }
    }
    return out.filter(o => o.s);
  }

  const RB = /(\d{1,2})\s?[ØDd]\s?(\d{1,2})(?!\d)(?:\s?[aA@]\s?(\d{2,3}))?/g, RS = /(?:^|[^\dA-Za-zÀ-ỹ])[ØDd]\s?(\d{1,2})\s?[aA@]\s?(\d{2,3})/g;
  const all = (re, s) => [...s.matchAll(re)];
  const pick = (a, k) => a.reduce((m, x) => m == null || k(x) < k(m) ? x : m, null);

  /* ---------- quét một trang ---------- */
  function scan(T, dots = [], opt = {}) {
    const L = lines(T), R = { lines: L, secs: [], names: [], mats: [], notes: [], axes: [], scales: [], piles: null, sched: null, slabs: [], old: [] }, note = (lv, msg, o) => R.notes.push({ lv, msg, x: o?.cx, y: o?.cy, h: o?.h });
    const bars = [], stir = [], dim = [];
    for (const o of L) {
      for (const m of all(RB, o.s)) { const n = +m[1], d = +m[2]; if (n && DB.includes(d)) { const k = (m.index + m[0].length / 2) / o.s.length, q = o.w * k; bars.push({ n, d, a: m[3] ? +m[3] : 0, o, cx: o.x + Math.cos(o.rot) * q, cy: o.y + Math.sin(o.rot) * q + (o.hz ? o.h * .35 : 0), hz: o.hz }); } }
      for (const m of all(RS, ' ' + o.s)) if (DB.includes(+m[1])) stir.push({ d: +m[1], s: +m[2], o, cx: o.cx, cy: o.cy });
      if (/^\d{2,5}$/.test(o.s) && (o.hz || o.vt)) dim.push({ v: +o.s, o, cx: o.cx, cy: o.cy, hz: o.hz, h: o.h });
    }
    R.nbar = bars.length;

    /* tỉ lệ bản vẽ ghi trên tờ */
    for (const o of L) { const m = o.s.match(/(?:TL|TỶ LỆ|TỈ LỆ|SCALE)\s*[:.]?\s*1\s*[/:]\s*(\d+)/i); if (m) R.scales.push({ v: +m[1], x: o.cx, y: o.cy, h: o.h }); }

    /* vật liệu ghi trên bản vẽ so với tiêu chuẩn */
    const far = []; for (const o of [...L].filter(o => o.hz).sort((a, b) => a.cx - b.cx)) { const p = far.find(q => Math.abs(q.y - o.y) < 0.55 * Math.max(q.h, o.h) && o.x - (q.x + q.w) < 5 * Math.max(q.h, o.h) && o.x - (q.x + q.w) > -q.h); if (p) { p.s += (/^bt$|^b$|^s$|^sc$/.test(o.s) ? '' : ' ') + o.s; p.w = o.x + o.w - p.x; p.h = Math.max(p.h, o.h); } else far.push({ ...o }); }
    const blk = far.sort((a, b) => Math.abs(a.cy - b.cy) < 0.6 * a.h ? a.cx - b.cx : b.cy - a.cy); let grade = null, steel = null;
    const seen = new Set(), val = s => parseFloat(s.replace(',', '.')), cmp = (what, got, std, o) => { const k = what + got; if (seen.has(k)) return; seen.add(k); const bad = Math.abs(got - std) > 0.006 * std; R.mats.push({ what, got, std, bad }); if (bad) note('bad', `${what} ghi ${f(got, 3)} MPa, TCVN 5574:2018 là ${f(std, 3)} MPa`, o); };
    for (const o of blk) {
      const g = o.s.match(/(?:^|[^A-Z0-9])B\s?(15|20|25|30|35|40|45|50|55|60)(?!\d|\s?[-x])/); if (g && /BÊ TÔNG|bê tông|BT|R\s?b|CẤP|cấp|^B\d\d$/i.test(o.s)) { grade = 'B' + g[1]; R.conc = R.conc || grade; steel = null; }
      const c = o.s.match(/CB\s?-?(240|300|400|500)\s?-?\s?([TV])/i); if (c) { steel = `CB${c[1]}-${c[2].toUpperCase()}`; (R.steels = R.steels || new Set()).add(steel); }
      const S = o.s, C = grade && KC.CONC[grade];
      if (C && !c) { let m; if ((m = S.match(/R\s?bt\s*=\s*(\d+(?:[.,]\d+)?)/i))) cmp(`Rbt của ${grade}`, val(m[1]), C.Rbt, o); if ((m = S.match(/R\s?b\s*=\s*(\d+(?:[.,]\d+)?)/i))) cmp(`Rb của ${grade}`, val(m[1]), C.Rb, o); if ((m = S.match(/E\s?b\s*=\s*(\d{4,5})(?!\d)/i))) cmp(`Eb của ${grade}`, val(m[1]), C.Eb, o); }
      const cb = [...S.matchAll(/CB\s?-?(240|300|400|500)\s?-?\s?([TV])/gi)]; cb.forEach((q, j) => { const g = `CB${q[1]}-${q[2].toUpperCase()}`, m = S.slice(cb.length > 1 ? q.index : 0, cb[j + 1]?.index).match(/R\s?s(?:c)?\s*=\s*(?:R\s?s\s?c?\s*=\s*)?(\d{3})/i); R.steels.add(steel = g); if (m && KC.STEEL[g]) cmp(`Rs của ${g}`, +m[1], KC.STEEL[g].Rs, o); });
      for (const t of S.matchAll(/(?:TCVN|TCXDVN|TCXD)\s*:?\s*(\d{3,5})(?:-\d)?\s*[-:]\s*(\d{4})/gi)) { const N = { 5574: 2018, 2737: 2023, 5575: 2024 }[t[1]], k = t[1] + t[2]; if (!seen.has(k)) { seen.add(k); R.old.push(`TCVN ${t[1]}:${t[2]}`); if (N && +t[2] < N || t[1] === '356' || t[1] === '198' && t[2] === '1997') note('warn', `Viện dẫn ${t[0].trim()} đã có bản thay thế${N ? ` TCVN ${t[1]}:${N}` : ''}`, o); } }
    }

    for (const o of far) { if (/b[ảa]o v[ệe]|a\s?bv\s*=/i.test(o.s)) { R.cover = R.cover || {}; let k = ''; for (const m of o.s.toLowerCase().matchAll(/(dầm|cột|sàn|bản|móng|đài|vách)|(\d{2,3})\s*(?:mm)?(?!\d)/g)) { if (m[1]) k += ' ' + m[1]; else { for (const w of (k.trim() || 'chung').split(' ')) R.cover[w] = +m[2]; k = ''; } } } } for (const o of L) { const m = o.s.match(/^(KC|KT|KTC|S|TC|ST|CO)\s?-\s?(\d{1,3}[A-Za-z]?)$/); if (m && (!R.sheet || o.h > R.sheet.h)) R.sheet = { s: o.s.replace(/\s/g, ''), h: o.h }; }

    /* cấu kiện ghi tên kèm kích thước trên mặt bằng */
    const N = new Map(); for (const o of L) for (const m of all(/(?:^|[\s(])([A-ZĐ]{1,3})\s?-?\s?(\d{0,3}[a-z]?)\s?-?\s?\(?\s?(\d{3,4})\s?[xX*]\s?(\d{3,4})\s?\)?/g, o.s)) { const nm = m[1] + (m[2] ? (m[1].length > 1 ? '-' : '') + m[2] : ''); if (/^(TL|KT|MC|BT|X)$/.test(m[1])) continue; const k = `${nm} ${m[3]}x${m[4]}`, e = N.get(k) || { name: nm, b: +m[3], h: +m[4], kind: /^C/.test(nm) ? 'cot' : /^(D|GM|K)/.test(nm) ? 'dam' : /^(M|Đ)/.test(nm) ? 'mong' : /^V/.test(nm) ? 'vach' : 'khác', n: 0, at: [] }; e.n++; e.at.push({ x: o.cx, y: o.cy, h: o.h }); N.set(k, e); }
    R.names = [...N.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true })); const by = {}; for (const e of R.names) (by[e.name] = by[e.name] || []).push(e); for (const k in by) if (by[k].length > 1) note('bad', `${k} ghi nhiều tiết diện khác nhau: ${by[k].map(e => `${e.b}×${e.h}`).join(', ')}`, { cx: by[k][1].at[0].x, cy: by[k][1].at[0].y, h: by[k][1].at[0].h });

    /* chiều dày sàn */
    for (const o of L) { const m = o.s.match(/^S\s?(\d{3})$/) || o.s.match(/(?:SÀN|BẢN)[^0-9]{0,20}(?:DÀY|h\s?=)\s?(\d{2,3})/i) || o.s.match(/^\(?S\s?-?\d{0,2}[a-z]?\)?[\s,(;:-]*(?:h|d|δ|dày)\s?=?\s?(\d{2,3})\s?(?:mm)?\)?$/i); if (m && +m[1] >= 60 && +m[1] <= 500 && !R.slabs.some(q => q.h === +m[1])) R.slabs.push({ h: +m[1], x: o.cx, y: o.cy, th: o.h }); }

    /* cọc */
    const txt = L.map(o => o.s).join('\n'), pm = (re) => { const m = txt.match(re); return m ? val(m[1]) : null; };
    const P = { D: pm(/CỌC[^\n]*(?:CẠNH|VUÔNG|D|Ø)\s*=?\s*(\d{3,4})/i), L: pm(/CHIỀU DÀI CỌC[^\d\n]*(\d+(?:[.,]\d+)?)\s*m/i), P: pm(/SỨC CHỊU TẢI[^\d\n]*(\d{3,5})\s*kN/i), tip: pm(/MŨI CỌC[^\d\n]*-?\s*(\d+(?:[.,]\d+)?)\s*m/i) }; if (P.L || (P.P && P.D)) { P.sq = /CỌC[^\n]*(VUÔNG|CẠNH)/i.test(txt); R.piles = P; }

    /* mặt cắt cấu kiện */
    const TT = L.map(o => ({ o, m: o.s.match(/(?:M[ẶA]T C[ẮA]T|M\/C|MC)\s*\(?\s*([A-Z]?\d{1,3}|[A-Z])'?\s*-\s*([A-Z]?\d{1,3}|[A-Z])'?/i) })).filter(q => q.m && q.o.hz), used = new Set();
    for (const { o, m } of TT) {
      const row = TT.filter(q => q.o !== o && Math.abs(q.o.cy - o.cy) < 3 * o.h).map(q => q.o.cx - o.cx), rg = Math.min(...row.filter(v => v > 0), Infinity), lg = Math.min(...row.filter(v => v < 0).map(v => -v), Infinity), dr = Math.min(rg, lg, 60 * o.h), R1 = Math.min(rg, dr * 1.15) / 2, L1 = Math.min(lg, dr * 1.15) / 2;
      const up = Math.min(...TT.filter(q => q.o.cy > o.cy + 3 * o.h && Math.abs(q.o.cx - o.cx) < dr / 2).map(q => q.o.cy - o.cy), Math.max(22 * o.h, dr * 1.1)), dn = 0, inn = p => p.cx > o.cx - L1 && p.cx < o.cx + R1 && p.cy > o.cy + dn && p.cy < o.cy + up - o.h * 0.2;
      const BS = bars.filter(b => !b.a && inn(b)), D = dim.filter(inn), H = D.filter(q => q.hz && q.v >= 100 && q.v <= 3000), V = D.filter(q => !q.hz && q.v >= 100 && q.v <= 3000), ST = stir.filter(inn); if (!BS.length || !H.length || !V.length || BS.length > 14) continue;
      const b = Math.max(...H.map(q => q.v)), hD = V.reduce((a, q) => q.v > a.v ? q : a), h = hD.v; if (b > 1600 || h > 1600 || b > 2.5 * h) continue;
      // chấm thép trong ô, gom theo hàng
      const dt = dots.filter(p => p.x > o.cx - L1 && p.x < o.cx + R1 && p.y > o.cy + o.h && p.y < o.cy + up), rad = dt.length ? dt.map(p => p.r).sort((a, b) => a - b)[dt.length >> 1] : 0, dd = dt.filter(p => p.r > rad * 0.5 && p.r < rad * 2), rows = [];
      for (const p of dd.sort((a, b) => b.y - a.y)) { const q = rows.find(w => Math.abs(w.y - p.y) < 1.2 * rad); if (q) { if (!q.p.some(z => Math.abs(z.x - p.x) < rad * .7)) q.p.push(p); } else rows.push({ y: p.y, p: [p] }); } const cnt = rows.map(r => r.p.length), tot = cnt.reduce((a, c) => a + c, 0);
      const col = BS.some(q => !q.hz) || (BS.length === 1 && BS[0].n === tot && tot >= 4 && (rows.length > 2 || /^C/.test(m[1]))) || (h <= 1.25 * b && rows.length > 3) || (h === b && (BS.length <= 3 && rows.length > 2 || BS.length === 1 && BS[0].n >= 4)), e = { name: m[1], full: o.s, b, h, x: o.cx, y: o.cy, box: [Math.min(o.x, ...BS.map(q => q.cx), ...V.map(q => q.cx)) - 2 * o.h, o.cy - 2 * o.h, Math.max(o.x + o.w, ...BS.map(q => q.cx), ...V.map(q => q.cx)) + 3 * o.h, Math.max(...BS.map(q => q.cy), ...V.map(q => q.cy), hD.cy, ...dd.map(q => q.y)) + 2.5 * o.h], kind: col ? 'cot' : 'dam', dots: tot, stir: ST[0] ? { d: ST[0].d, s: ST[0].s } : null, bars: BS.map(q => ({ n: q.n, d: q.d })) };
      if (col) {
        const hz = BS.filter(q => q.hz), vt = BS.filter(q => !q.hz), nx = cnt[0] || hz[0]?.n || 2, ny = rows.length > 2 ? rows.length : vt[0]?.n || hz[0]?.n || 2, one = BS.length === 1 && h === b && BS[0].n >= 4 && BS[0].n % 4 === 0 && (!tot || tot === BS[0].n); const ds = [...new Set(BS.map(q => q.d))]; Object.assign(e, one ? { nx: BS[0].n / 4 + 1, ny: BS[0].n / 4 + 1 } : { nx, ny }, { total: one ? BS[0].n : tot > 3 ? tot : 2 * (nx + ny) - 4, ds, d: Math.min(...ds), lab: { h: hz.map(q => `${q.n}Ø${q.d}`), v: vt.map(q => `${q.n}Ø${q.d}`) } });
        if (vt[0] && hz[0] && vt[0].d !== hz[0].d) note('warn', `Mặt cắt ${e.name}: cạnh đứng ghi ${vt[0].n}Ø${vt[0].d}, cạnh ngang ghi ${hz[0].n}Ø${hz[0].d}`, o);
        if (!one && hz[0] && cnt[0] && hz.every(q => q.n !== cnt[0] && q.n !== tot)) note('warn', `Mặt cắt ${e.name}: vẽ ${cnt[0]} thanh trên cạnh ngang, ghi ${hz[0].n}Ø${hz[0].d}`, o);
      } else {
        const mid = hD.cy, B = BS.map(q => ({ ...q, t: q.cy > mid })), half = rows.length ? (rows[0].y + rows[rows.length - 1].y) / 2 : 0, nt = rows.filter(r => r.y > half).reduce((s, r) => s + r.p.length, 0), nb = rows.filter(r => r.y <= half).reduce((s, r) => s + r.p.length, 0);
        if (rows.length > 1 && B.length < 10) { let best = null; const nB = B.length; for (let k = 0; k < 1 << nB; k++) { let a = 0, c = 0, cost = 0; B.forEach((q, j) => { const t = !!(k >> j & 1); if (t) a += q.n; else c += q.n; if (t !== q.t) cost += Math.abs(q.cy - mid) / (hD.h * 2 + 1) + 0.01; }); if (a === nt && c === nb && (!best || cost < best.cost)) best = { k, cost }; } if (best) { B.forEach((q, j) => { q.t = !!(best.k >> j & 1); }); e.match = true; } else note('warn', `Mặt cắt ${e.name}: vẽ ${nt} thanh trên, ${nb} thanh dưới nhưng ghi ${BS.map(q => `${q.n}Ø${q.d}`).join(', ')}`, o); }
        const srt = (a, s) => a.sort((p, q) => s * (q.cy - p.cy)).map(q => [q.n, q.d]); e.top = srt(B.filter(q => q.t), 1); e.bot = srt(B.filter(q => !q.t), -1);
        for (const s of ['top', 'bot']) if (rows.length > 1) { const near = s === 'top' ? rows[0] : rows[rows.length - 1]; e[s].sort((p, q) => (q[0] === near.p.length) - (p[0] === near.p.length) || q[1] - p[1]); }
        e.layers = rows.length ? { top: rows.filter(r => r.y > half).map(r => r.p.length), bot: rows.filter(r => r.y <= half).map(r => r.p.length).reverse() } : null;
      }
      BS.forEach(q => used.add(q)); R.secs.push(e);
    }
    /* tỉ lệ thật của từng mặt cắt: tìm nét ngang dài b và nét đứng dài h cùng một tỉ lệ */
    const G = opt.segs, wrong = {}; if (G) for (const e of R.secs) {
      const [x0, y0, x1, y1] = e.box, HL = []; for (let k = 0; k < G.length && HL.length < 400; k += 4) { const a = Math.min(G[k], G[k + 2]), c = Math.max(G[k], G[k + 2]), b = G[k + 1], d = G[k + 3]; if (a < x0 || c > x1 || b < y0 || b > y1 || Math.abs(b - d) > 0.01 * (c - a) || c - a < 0.06 * (x1 - x0)) continue; HL.push([a, c, b]); }
      let best = null; for (const p of HL) for (const q of HL) { const w = p[1] - p[0], h = p[2] - q[2]; if (h <= 0 || Math.abs(p[0] - q[0]) > 0.02 * w || Math.abs(p[1] - q[1]) > 0.02 * w) continue; const kb = e.b / w, kh = e.h / h; if (Math.abs(kb / kh - 1) < 0.02 && (!best || w > best.sc)) best = { k: (kb + kh) / 2, sc: w }; }
      if (best) { e.k = best.k; R.scaleAt = R.scaleAt || []; R.scaleAt.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: best.k, n: 25, box: e.box }); if (opt.unit) { const tl = pick(R.scales.filter(t => Math.abs(t.x - e.x) < 12 * t.h && t.y < e.y && e.y - t.y < 12 * t.h), t => e.y - t.y), sv = best.k / opt.unit; e.tl = tl?.v; e.sv = sv; if (tl && Math.abs(sv / tl.v - 1) > 0.08) { const w = `${Math.round(sv)}|${tl.v}`; (wrong[w] = wrong[w] || []).push(e); } } }
    }
    for (const k in wrong) { const [a, b] = k.split('|'), E = wrong[k]; note('warn', `Mặt cắt ${E.map(e => e.name).join(', ')}: hình vẽ theo tỉ lệ khoảng 1/${a}, ghi TL 1/${b}`, { cx: E[0].x, cy: E[0].y, h: 8 }); }

    /* đối chiếu thép cột: mặt cắt với ghi chú trên mặt đứng */
    const big = bars.filter(q => !used.has(q) && !q.a && q.n >= 6), mk = L.filter(o => /^[A-Z]?\d{1,3}$/.test(o.s));
    for (const e of R.secs) if (e.kind === 'cot' && big.length) {
      const near = {}; for (const c of mk.filter(o => o.s === e.name)) { const q = pick(big, w => Math.hypot(w.cx - c.cx, w.cy - c.cy)); if (q && Math.hypot(q.cx - c.cx, q.cy - c.cy) < 40 * c.h) { const k = `${q.n}Ø${q.d}`, z = Math.hypot(q.cx - c.cx, q.cy - c.cy) / c.h; if (q.n === e.total || z < 8) near[k] = (near[k] || 0) + 1; } }
      const w = Object.entries(near).sort((a, b) => b[1] - a[1])[0]; if (w) { e.elev = w[0]; const [n, d] = w[0].split('Ø').map(Number); if (n === e.total && !e.ds.every(q => q === d)) { R.notes = R.notes.filter(q => !q.msg.startsWith(`Mặt cắt ${e.name}: cạnh đứng`)); note('bad', `Mặt cắt ${e.name} ghi ${[...e.lab.v, ...e.lab.h].join(' và ')}, mặt đứng ghi ${w[0]}`, { cx: e.x, cy: e.y, h: 8 }); } else if (n !== e.total) note('warn', `Mặt cắt ${e.name} có ${e.total} thanh, mặt đứng gần nhất ghi ${w[0]}`, { cx: e.x, cy: e.y, h: 8 }); if (n === e.total) e.d = d; }
    }

    /* chuỗi kích thước: tổng các đoạn so với số tổng */
    const chain = hz => {
      const U = hz ? 'cx' : 'cy', W = hz ? 'cy' : 'cx', D = dim.filter(q => q.hz === hz && q.v >= 50).sort((a, b) => a[W] - b[W]), rows = []; for (const q of D) { const r = rows.find(w => Math.abs(w.w - q[W]) < 0.45 * q.h && Math.abs(w.h - q.h) < 0.3 * q.h); if (r) r.q.push(q); else rows.push({ w: q[W], h: q.h, q: [q] }); }
      for (const r of rows) r.q.sort((a, b) => a[U] - b[U]);
      for (const r of rows) {
        // tách thành các chuỗi liên tục theo khoảng cách
        let run = []; const flush = () => { if (run.length > 1) test(run, r); run = []; }; const sc = (a, b) => (b[U] - a[U]) / ((a.v + b.v) / 2); for (const q of r.q) { if (run.length) { const k = sc(run[run.length - 1], q), s0 = run.s || k; if (Math.abs(k - s0) > 0.12 * s0 && Math.min(q.v, run[run.length - 1].v) * s0 > 1.2 * r.h) flush(); else if (Math.abs(k - s0) > 0.6 * s0) flush(); else if (!run.s || Math.min(q.v, run[run.length - 1].v) * k > 2 * r.h) run.s = k; } run.push(q); } flush();
      }
      function test(run, r) {
        const s = run.s, a = run[0][U] - run[0].v / 2 * s, b = run[run.length - 1][U] + run[run.length - 1].v / 2 * s, sum = run.reduce((t, q) => t + q.v, 0), mid = (a + b) / 2; if (!(s > 0)) return; R.scaleAt = R.scaleAt || []; R.scaleAt.push({ x: hz ? mid : r.w, y: hz ? r.w : mid, k: 1 / s, n: run.length, len: hz ? b - a : 0 });
        for (const t of rows) if (t !== r && t.q.length < 4) for (const q of t.q) if (Math.abs(q[U] - mid) < Math.max(0.03 * (b - a), 0.8 * r.h) && Math.abs(t.w - r.w) < 9 * r.h && Math.abs(q.v - sum) < 0.12 * sum && q.v > Math.max(...run.map(w => w.v))) {
          q.tot = true; let sub = false; for (let a0 = 0; a0 < run.length && !sub; a0++) for (let z = a0, t0 = 0; z < run.length; z++) { t0 += run[z].v; if (t0 === q.v && z > a0) { sub = true; break; } }
          if (q.v === sum || sub) { R.okDim = (R.okDim || 0) + 1; } else { const k = `${run.map(w => w.v).join('+')}=${q.v}`; if (!seen.has(k)) { seen.add(k); note('warn', `Chuỗi kích thước ${run.map(w => w.v).join(' + ')} = ${sum}, số tổng ghi ${q.v} (lệch ${Math.abs(sum - q.v)} mm; xem số tổng đo tới trục hay tới mép)`, q.o); } }
        }
      }
    };
    chain(true); chain(false);
    if (!opt.unit) { // DXF: hệ số phóng của mặt cắt so với mặt bằng phải khớp tỉ lệ ghi
      const under = (x, y, w, v) => pick(R.scales.filter(t => Math.abs(t.x - x) < w && t.y < y && y - t.y < v), t => y - t.y), md = a => a.sort((p, q) => p - q)[a.length >> 1], ref = (R.scaleAt || []).filter(e => e.len && e.n > 2).map(e => ({ e, t: under(e.x, e.y, 0.3 * e.len, 1.2 * e.len) })).filter(q => q.t).map(q => ({ r: q.e.k / q.t.v, v: q.t.v })).sort((p, q) => q.v - p.v).filter((q, j, A) => q.v === A[0].v);
      const S = R.secs.filter(e => e.k).map(e => ({ e, t: under(e.x, e.y, 12 * (R.scales[0]?.h || 0), 12 * (R.scales[0]?.h || 0)) })).filter(q => q.t), r0 = ref.length ? md(ref.map(q => q.r)) : S.length > 2 ? md(S.map(q => q.e.k / q.t.v)) : 0, W = {}; if (r0) for (const { e, t } of S) { const sv = e.k / r0; e.tl = t.v; e.sv = sv; if (Math.abs(sv / t.v - 1) > 0.08) (W[`${Math.round(sv)}|${t.v}`] = W[`${Math.round(sv)}|${t.v}`] || []).push(e); }
      for (const k in W) { const [a, b] = k.split('|'), E = W[k]; note('warn', `Mặt cắt ${E.map(e => e.name).join(', ')}: hình vẽ theo tỉ lệ khoảng 1/${a}, ghi TL 1/${b}${ref.length ? ` (so với mặt bằng TL 1/${ref[0].v})` : ''}`, { cx: E[0].x, cy: E[0].y, h: 8 }); }
    }

    /* nhịp giữa các trục */
    const ax = L.filter(o => /^([A-HJ-Z]|\d{1,2})'?$/.test(o.s) && o.hz); const axes = hz => {
      const U = hz ? 'cx' : 'cy', W = hz ? 'cy' : 'cx', A = [...ax].sort((a, b) => a[W] - b[W]), G = []; for (const o of A) { const g = G.find(q => Math.abs(q.w - o[W]) < 0.6 * o.h && Math.abs(q.h - o.h) < 0.15 * o.h && /\d/.test(q.a[0].s) === /\d/.test(o.s)); if (g) g.a.push(o); else G.push({ w: o[W], h: o.h, a: [o] }); }
      for (const g of G) { g.a.sort((a, b) => a[U] - b[U]); const key = s => /\d/.test(s) ? parseInt(s) : s.charCodeAt(0), K = g.a.map(o => key(o.s)); if (g.a.length < 3) continue;
        const gap = j => dim.some(w => w.hz === hz && w.v >= 900 && Math.abs(w[U] - (g.a[j - 1][U] + g.a[j][U]) / 2) < 0.06 * (g.a[j][U] - g.a[j - 1][U]) && Math.abs(w[W] - g.w) < 14 * g.h);
        if (g.a.length > 3 || (gap(1) && gap(2))) for (const dir of [1, -1]) { const c = {}; K.forEach((k, j) => { c[k - dir * j] = (c[k - dir * j] || 0) + 1; }); const [k0, n0] = Object.entries(c).sort((x, y) => y[1] - x[1])[0], j = K.findIndex((k, q) => k - dir * q !== +k0); if (n0 !== K.length - 1 || j < 0 || (K.length === 3 && !K.some((k, q) => q !== j && k === K[j])) || (/\d/.test(g.a[0].s) && !K.includes(1))) continue;
          const want = +k0 + dir * j, o = g.a[j], nm = /\d/.test(o.s) ? String(want) : String.fromCharCode(want); note('bad', `Dãy trục ghi ${g.a.map(q => q.s).join(', ')}: trục "${o.s}" ở vị trí ${j + 1} phải là "${nm}"`, o); K[j] = want; g.a[j] = Object.assign(Object.create(o), { s: nm, cx: o.cx, cy: o.cy, h: o.h }); break; }
        const inc = K.every((k, j) => !j || k - K[j - 1] === 1 || (k === 'K'.charCodeAt(0) && K[j - 1] === 'H'.charCodeAt(0))), dec = K.every((k, j) => !j || K[j - 1] - k === 1); if (!inc && !dec) continue;
        const F = []; for (let j = 1; j < g.a.length; j++) { const p = g.a[j - 1], q = g.a[j], m = (p[U] + q[U]) / 2, gap = q[U] - p[U]; const c = pick(dim.filter(w => w.hz === hz && !w.tot && w.v >= 900 && Math.abs(w[U] - m) < 0.06 * gap && Math.abs(w[W] - g.w) < 14 * g.h), w => -w.v); if (c) { const n = [p.s, q.s].sort((a, b) => key(a) - key(b)).join('–'); F.push({ n, v: c.v, k: c.v / gap, x: c.cx, y: c.cy, h: c.h }); } }
        if (F.length < 2) continue; const kk = F.map(e => e.k).sort((a, b) => a - b), md = kk[(kk.length - 1) >> 1]; for (const e of F) if (e.k < 2 * md && e.k > md / 2 && !R.axes.some(q => q.n === e.n && q.v === e.v)) R.axes.push(e); }
    }; axes(true); axes(false); const an = {}; for (const e of R.axes) (an[e.n] = an[e.n] || []).push(e); for (const k in an) if (an[k].length > 1) note('bad', `Nhịp trục ${k} trên cùng tờ ghi khác nhau: ${an[k].map(e => e.v).join(' và ')}`, { cx: an[k][1].x, cy: an[k][1].y, h: an[k][1].h });

    /* cao độ: chênh cao ghi so với khoảng cách vẽ */
    const LV = []; for (const o of L) { const m = o.hz && o.s.match(/^([+\-±])\s?(\d{1,3}[.,]\d{3})$/); if (m) LV.push({ v: (m[1] === '-' ? -1 : 1) * val(m[2]) * 1000, o, cx: o.cx, cy: o.cy, h: o.h }); }
    for (const o of L) if (LV.length > 2 && o.hz && /^-\s?\d{3,4}$/.test(o.s)) LV.push({ v: -val(o.s.replace(/[-\s]/g, '')), o, cx: o.cx, cy: o.cy, h: o.h });
    const cg = []; for (const q of LV) { const c = cg.find(w => Math.abs(w.x - q.cx) < 1.5 * q.h && Math.abs(w.h - q.h) < 0.2 * q.h); if (c) c.q.push(q); else cg.push({ x: q.cx, h: q.h, q: [q] }); }
    for (const { q } of cg) { q.sort((a, b) => a.cy - b.cy); const P = []; for (let k = 1; k < q.length; k++) if (q[k].cy - q[k - 1].cy > q[k].h) P.push({ a: q[k - 1], b: q[k], dv: q[k].v - q[k - 1].v, dy: q[k].cy - q[k - 1].cy }); if (P.length < 3) continue; const K = P.map(p => p.dv / p.dy).sort((a, b) => a - b), k0 = K[K.length >> 1], ok = P.filter(p => Math.abs(p.dv / p.dy / k0 - 1) < 0.03).length; if (k0 <= 0 || ok < 2 || ok < P.length / 2) continue;
      for (const p of P) if (p.dv > 0 && Math.abs(p.dv / p.dy / k0 - 1) < 0.5 && Math.abs(p.dv - p.dy * k0) > 0.15 * p.dy * k0 && Math.abs(p.dv - p.dy * k0) > 90) { const s = `Cao độ ${p.a.o.s} và ${p.b.o.s} chênh ${f(p.dv)} mm, khoảng cách vẽ tương ứng ${f(Math.round(p.dy * k0 / 10) * 10)} mm`; if (!seen.has(s)) { seen.add(s); note('warn', s, p.a.o); } } }
    for (const { q } of cg) { // kích thước đứng nằm giữa hai cao độ kề nhau
      if (q.length < 3) continue; q.sort((a, b) => a.cy - b.cy); const col = []; for (const w of dim) if (!w.hz) { const c = col.find(z => Math.abs(z.x - w.cx) < w.h); if (c) c.d.push(w); else col.push({ x: w.cx, d: [w] }); }
      for (const { d } of col) { const C = []; for (let k = 1; k < q.length; k++) { const a = q[k - 1], b = q[k], dv = b.v - a.v, gap = b.cy - a.cy; if (dv > 0 && gap > a.h) for (const w of d) if (Math.abs(w.cy - (a.cy + b.cy) / 2) < 0.75 * Math.max(gap, 3 * a.h)) C.push({ a, b, dv, gap, w, off: w.cy - (a.cy + b.cy) / 2 }); }
        const eq = C.filter(e => Math.abs(e.w.v - e.dv) < 1 && Math.abs(e.off) < 0.3 * Math.max(e.gap, 3 * e.a.h)); if (!eq.length) continue; const off = eq.map(e => e.off).sort((a, b) => a - b)[eq.length >> 1], used = new Set(eq.map(e => e.w)), got = new Set(eq.map(e => e.a));
        for (const e of C) { const t = eq.length > 2 ? 0.7 : 0.15; if (used.has(e.w) || got.has(e.a) || Math.abs(e.w.v - e.dv) < 1 || Math.abs(e.off - off) > 0.06 * e.gap + 0.3 * e.a.h || Math.abs(e.w.v / e.dv - 1) > t) continue; const s = `Kích thước đứng ghi ${f(e.w.v)} mm, cao độ ${e.a.o.s} và ${e.b.o.s} chênh ${f(e.dv)} mm`; if (!seen.has(s)) { seen.add(s); const w = `Cao độ ${e.a.o.s} và ${e.b.o.s} chênh`; R.notes = R.notes.filter(q => !q.msg.startsWith(w)); note('bad', s, e.w.o); } } } }
    const FL = []; for (const o of L) { const m = o.hz && o.s.match(/^(?:T|TẦNG|LẦU)\s?(\d{1,2})$/i); if (!m) continue; const near = pick(LV, w => Math.abs(w.cy - o.cy)); if (!near) continue; const up = LV.filter(w => Math.abs(w.cx - near.cx) < 3 * near.h && Math.abs(w.cy - near.cy) > near.h).map(w => Math.abs(w.cy - near.cy)); if (up.length && Math.abs(near.cy - o.cy) < 0.3 * Math.min(...up)) FL.push({ n: +m[1], v: near.v, x: o.cx, y: o.cy, h: o.h }); }
    R.floors = FL.length > 1 && new Set(FL.map(e => e.n)).size > 1 ? FL : [];
    R.levels = [...new Set(LV.map(q => q.v))].sort((a, b) => a - b);

    /* bảng thống kê cốt thép: d, dài 1 thanh, số lượng, tổng dài, trọng lượng */
    const NU = L.filter(o => o.hz && /^\d+(?:[.,]\d+)?$/.test(o.s)).map(o => ({ v: val(o.s), o, cx: o.cx, cy: o.cy, h: o.h })).sort((a, b) => b.cy - a.cy), rw = []; for (const q of NU) { const r = rw.find(w => Math.abs(w.y - q.cy) < 0.5 * q.h); if (r) r.q.push(q); else rw.push({ y: q.cy, q: [q] }); }
    const tb = []; for (const r of rw) { r.q.sort((a, b) => a.cx - b.cx); if (r.q.length < 6) continue; const [d, len, n1, n2, m, kg] = r.q.slice(-6).map(q => q.v); if (!DB.includes(d) || len < 100 || !Number.isInteger(n2) || !(m > 0 && kg > 0)) continue; if (Math.abs(n2 * len / 1000 - m) > 0.3 * m && Math.abs(kg / m - kgm(d)) > 0.3 * kgm(d)) continue; tb.push({ no: r.q[0].v, d, len, n1, n2, m, kg, y: r.y, x: r.q[r.q.length - 6].cx, h: r.q[0].h, sh: r.q.slice(1, -6).map(q => q.v) }); }
    if (tb.length > 1) {
      const cl = []; for (const [k, r] of tb.entries()) for (const q of rw.find(w => w.y === r.y).q.slice(0, -6)) if (Number.isInteger(q.v) && q.v < 400) { let c = cl.find(w => Math.abs(w.x - q.cx) < q.h * 1.2); if (!c) cl.push(c = { x: q.cx, p: [] }); c.p.push([k, q.v]); }
      const sc = c => c.p.filter((q, j) => j && q[1] - c.p[j - 1][1] === q[0] - c.p[j - 1][0]).length, no = cl.reduce((m, c) => !m || sc(c) > sc(m) ? c : m, null); if (no && sc(no) > 0) for (const [k, v] of no.p) { tb[k].no = v; tb[k].nx = no.x; } for (const r of tb) if (r.nx == null && no) { r.no = '?'; r.nx = no.x; }
      const pit = tb.slice(1).map((r, k) => tb[k].y - r.y).sort((a, b) => a - b)[tb.length >> 1] || 20; let kg = 0, kc = 0; const byd = {};
      for (const r of tb) { const x0 = r.nx ?? -Infinity, parts = NU.filter(q => q.cx > x0 + q.h && q.cx < r.x - q.h * 2 && Math.abs(q.cy - r.y) < 0.48 * pit), sum = parts.reduce((s, q) => s + q.v, 0), at = { cx: r.x, cy: r.y, h: r.h }; r.err = [];
        const cm = r.n2 * r.len / 1000, ck = r.m * kgm(r.d); kg += r.kg; kc += cm * kgm(r.d); byd[r.d] = (byd[r.d] || 0) + r.m; if (Math.abs(cm - r.m) > Math.max(0.02, 0.004 * cm)) r.err.push(`${r.n2} × ${f(r.len / 1000, 3)} = ${f(cm)} m, ghi ${f(r.m)} m`);
        if (Math.abs(ck - r.kg) > 0.012 * ck) { const d2 = DB.find(d => Math.abs(r.m * kgm(d) - r.kg) < 0.012 * r.kg); r.err.push(`Ø${r.d}: ${f(r.m)} m nặng ${f(ck)} kg, ghi ${f(r.kg)} kg${d2 ? ` (đúng bằng Ø${d2})` : ''}`); r.d2 = d2; }
        if (parts.length && Math.abs(sum - r.len) > 5) r.err.push(`hình dạng cộng lại ${f(sum)} mm, ghi ${f(r.len)} mm`); if (r.err.length) note('bad', `Thống kê thép số ${r.no}: ${r.err.join('; ')}`, at); }
      R.sched = { rows: tb, kg, kc, byd };
      const di = tb.filter(r => r.d2); for (const o of L) for (const m of all(/Ø\s?(\d{1,2})\s*=\s*([\d.,]+)\s*kg[^=]*=\s*([\d.,]+)/gi, o.s)) { const d = +m[1], G = val(m[2]), M = val(m[3]); R.sched.sum = R.sched.sum || []; R.sched.sum.push({ d, kg: G, m: M }); if (Math.abs(G / M - kgm(d)) > 0.012 * kgm(d)) note('bad', `Tổng Ø${d}: ${f(G)} kg / ${f(M)} m không khớp ${f(kgm(d), 3)} kg/m`, o); if (Math.abs((byd[d] || 0) - M) > 0.01 * M) note(di.length ? 'warn' : 'bad', `Tổng chiều dài Ø${d} ghi ${f(M)} m, cộng theo cột đường kính trong bảng được ${f(byd[d] || 0)} m`, o); }
    }
    return R;
  }

  /* ---------- soát giữa các tờ ---------- */
  function cross(P) { // [{page, r}]
    const out = [], A = {}, M = {}, N = {}; for (const { page, r } of P) { for (const e of r.axes) ((A[e.n] = A[e.n] || {})[e.v] = A[e.n][e.v] || []).push(page); for (const m of r.mats) { const g = M[m.what] = M[m.what] || {}; (g[m.got] = g[m.got] || []).push(page); } for (const e of r.names) { const g = N[e.name] = N[e.name] || {}; (g[`${e.b}×${e.h}`] = g[`${e.b}×${e.h}`] || []).push(page); } }
    const F = {}; for (const { page, r } of P) for (const e of r.floors || []) { const g = F[e.n] = F[e.n] || {}, v = Object.keys(g).find(q => Math.abs(q - e.v) <= 100) ?? e.v; (g[v] = g[v] || new Set()).add(page); }
    const lv = v => `${v < 0 ? '−' : '+'}${(Math.abs(v) / 1000).toFixed(3).replace('.', ',')}`, bad = Object.keys(F).filter(k => Object.keys(F[k]).length > 1); if (bad.length) out.push({ lv: 'bad', msg: `Cao độ tầng không thống nhất giữa các tờ: ${bad.map(k => `tầng ${k} = ${Object.entries(F[k]).map(([v, p]) => `${lv(+v)} (tờ ${[...p].join(', ')})`).join(' và ')}`).join('; ')}` });
    const L = g => Object.entries(g).map(([v, p]) => `${f(+v) === '–' ? v : v.includes('×') ? v : f(+v, 3)} (tờ ${[...new Set(p)].join(', ')})`).join('; '); for (const k in A) if (Object.keys(A[k]).length > 1) out.push({ lv: 'bad', msg: `Nhịp trục ${k} không thống nhất giữa các tờ: ${L(A[k])}` }); for (const k in M) if (Object.keys(M[k]).length > 1) out.push({ lv: 'bad', msg: `${k} ghi khác nhau: ${L(M[k])}` }); for (const k in N) if (Object.keys(N[k]).length > 1) out.push({ lv: 'warn', msg: `${k} có tiết diện khác nhau giữa các tờ: ${L(N[k])}` }); return out;
  }
  // Chuyển mã chữ cho cả bản vẽ: phông nào đã có chữ Unicode tiếng Việt thì giữ nguyên
  function recode(T) { const ok = new Set(T.filter(t => /[ơưăđƠƯĂĐẠ-ỹ]/.test(t.s)).map(t => t.font)), g = guess(T); for (const t of T) if (!ok.has(t.font)) t.s = uni(t.s, t.font, g); return T; }
  return { recode, uni, vni, tcvn3, norm, guess, lines, scan, cross, kgm, DB };
});
