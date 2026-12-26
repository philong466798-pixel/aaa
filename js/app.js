/* Giao diện: khai báo ô nhập cho từng mục, tính lại khi nhập, lưu trên máy người dùng */
(function () {
  'use strict';
  const { fmt: f, area } = KC, esc = DRAW.esc, $ = (s, r = document) => r.querySelector(s), LS = 'ketcau-tcvn-v1';
  const CO = Object.keys(KC.CONC), ST = Object.keys(KC.STEEL), DB = [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32, 36];
  // n: số; mặc định phải > 0; z: cho phép 0; s: cho phép âm; int: số nguyên; max/min
  const n = (id, l, d, u = '', o = {}) => ({ id, l, d: String(d), u, ...o });
  const sel = (id, l, d, op, o = {}) => ({ id, l, d: String(d), op: op.map(x => Array.isArray(x) ? x : [String(x), String(x)]), ...o });
  const dia = (id, l, d) => sel(id, l, d, DB.map(x => [String(x), 'Ø' + x]), { num: 1 });
  const conc = sel('conc', 'Bê tông', 'B25', CO), steel = (id = 'steel', l = 'Thép dọc', d = 'CB400-V') => sel(id, l, d, ST);
  const gb = sel('gb', 'Hệ số γb1', '1', [['1', '1,0 ngắn hạn'], ['0.9', '0,9 dài hạn']], { num: 1 });
  const RH = sel('rh', 'Độ ẩm môi trường', '1', [['0', 'Trên 75 %'], ['1', '40 đến 75 %'], ['2', 'Dưới 40 %']], { num: 1 });
  const END = [['pin', 'Gối tựa'], ['fix', 'Ngàm'], ['free', 'Tự do (công xôn)']];

  const MODS = [
    { id: 'dam', t: 'Dầm', h: 'Dầm bê tông cốt thép', lead: 'Uốn, cắt, vết nứt và độ võng tại một tiết diện. TCVN 5574:2018.', calc: KC.beam, draw: DRAW.beam, g: [
      ['Tiết diện', [sel('sec', 'Hình dạng', 'R', [['R', 'Chữ nhật'], ['T', 'Chữ T, cánh nén']]), sel('pos', 'Vị trí thép kéo', 'bottom', [['bottom', 'Dưới (nhịp)'], ['top', 'Trên (gối)']]),
        n('b', 'Bề rộng b', 250, 'mm'), n('h', 'Chiều cao h', 500, 'mm'), n('bf', 'Bề rộng cánh bf', 1000, 'mm', { if: s => s.sec === 'T' }), n('hf', 'Dày cánh hf', 100, 'mm', { if: s => s.sec === 'T' }),
        n('c', 'Lớp bảo vệ đến mép đai', 20, 'mm')]],
      ['Vật liệu', [conc, gb, steel(), steel('ssteel', 'Thép đai', 'CB240-T')]],
      ['Nội lực tính toán', [n('M', 'Mô men M', 150, 'kNm', { z: 1 }), n('Q', 'Lực cắt Q', 120, 'kN', { z: 1 }), n('q', 'Tải phân bố giảm Q (có thể để 0)', 0, 'kN/m', { z: 1, w: 1 })]],
      ['Cốt thép chọn', [n('n1', 'Lớp 1, số thanh', 3, '', { int: 1, max: 20 }), dia('d1', 'Đường kính lớp 1', 22), n('n2', 'Lớp 2, số thanh', 0, '', { int: 1, z: 1, max: 20 }), dia('d2', 'Đường kính lớp 2', 18),
        n('n3', 'Thép vùng nén, số thanh', 2, '', { int: 1, min: 2, max: 20 }), dia('d3', 'Đường kính vùng nén', 16), n('legs', 'Đai, số nhánh', 2, '', { int: 1, max: 10 }), dia('dsw', 'Đường kính đai', 8), n('s', 'Bước đai', 150, 'mm')]],
      ['Nứt và độ võng', [sel('sls', 'Kiểm tra', 'yes', [['yes', 'Có'], ['no', 'Bỏ qua']], { w: 1 }), n('Mn', 'M tiêu chuẩn toàn phần', 125, 'kNm', { if: s => s.sls === 'yes' }), n('Ml', 'M tiêu chuẩn dài hạn', 100, 'kNm', { z: 1, if: s => s.sls === 'yes' }),
        n('L', 'Nhịp L', 5.4, 'm', { if: s => s.sls === 'yes' }), sel('sch', 'Sơ đồ', 'pf', Object.entries(KC.SCHEME).map(([k, v]) => [k, v.t]), { if: s => s.sls === 'yes' }), { ...RH, if: s => s.sls === 'yes' },
        sel('defl', 'Võng kiểm tra với', 'total', [['total', 'Tải toàn phần'], ['long', 'Tải dài hạn']], { if: s => s.sls === 'yes' })]]] },
    { id: 'cot', t: 'Cột', h: 'Cột nén lệch tâm xiên', lead: 'Nhiều tổ hợp N, Mx, My cùng lúc, có uốn dọc. TCVN 5574:2018.', calc: KC.column, draw: DRAW.column, g: [
      ['Tiết diện', [n('b', 'Cạnh b (theo x)', 300, 'mm'), n('h', 'Cạnh h (theo y)', 500, 'mm'), n('L', 'Chiều dài cột', 3.6, 'm'), n('c', 'Lớp bảo vệ đến mép đai', 20, 'mm'),
        n('psx', 'Hệ số l0/L khi uốn do Mx', 0.7), n('psy', 'Hệ số l0/L khi uốn do My', 0.7), n('kl', 'Tỉ lệ mô men dài hạn ML/M', 0.8, '', { z: 1, max: 1, w: 1 })]],
      ['Vật liệu', [conc, gb, { ...steel(), w: 1 }]],
      ['Cốt thép chọn', [n('nx', 'Số thanh mỗi cạnh b', 3, '', { int: 1, min: 2, max: 20 }), n('ny', 'Số thanh mỗi cạnh h', 4, '', { int: 1, min: 2, max: 20 }), dia('d', 'Đường kính dọc', 20), dia('dsw', 'Đường kính đai', 8), n('s', 'Bước đai', 200, 'mm')]],
      ['Tổ hợp nội lực tính toán', [{ id: 'combos', l: 'Mỗi dòng: N  Mx  My (kN, kNm). Nén mang dấu dương.', area: 1, w: 1, d: '1850 120 45\n1620 165 30\n1240 90 110', tip: 'Dán được từ Excel hoặc ETABS, tối đa 200 dòng. Mx gây uốn theo cạnh h.' }]]] },
    { id: 'san', t: 'Sàn', h: 'Ô bản sàn', lead: 'Bản kê 4 cạnh hoặc bản dầm, tính trên dải 1 m. TCVN 5574:2018.', calc: KC.slab, draw: DRAW.slab, g: [
      ['Ô bản', [n('l1', 'Cạnh ngắn l1', 4, 'm'), n('l2', 'Cạnh dài l2', 5.2, 'm'), sel('fx', 'Số gối ngàm theo phương l1', '2', [['0', '0, kê hai đầu'], ['1', '1 đầu ngàm'], ['2', '2 đầu ngàm']]), sel('fy', 'Số gối ngàm theo phương l2', '2', [['0', '0, kê hai đầu'], ['1', '1 đầu ngàm'], ['2', '2 đầu ngàm']]),
        n('h', 'Chiều dày h', 120, 'mm'), n('c', 'Lớp bảo vệ', 15, 'mm')]],
      ['Tải trọng', [n('gf', 'Hoàn thiện, tường tiêu chuẩn', 1.5, 'kN/m²', { z: 1 }), n('ngf', 'Hệ số tin cậy hoàn thiện', 1.2), n('p', 'Hoạt tải tiêu chuẩn', 2, 'kN/m²', { z: 1 }), n('gp', 'Hệ số tin cậy hoạt tải', 1.3), n('pl', 'Phần hoạt tải dài hạn', 0.35, '', { z: 1, max: 1 }),
        sel('pat', 'Hoạt tải cách ô', 'yes', [['yes', 'Có xét'], ['no', 'Không']])], 'Trọng lượng bản 25 kN/m³ × 1,1 được tự cộng.'],
      ['Vật liệu', [conc, gb, steel('steel', 'Cốt thép', 'CB300-T'), RH]],
      ['Cốt thép chọn', [dia('d1', 'Nhịp cạnh ngắn', 10), n('s1', 'Bước', 200, 'mm'), dia('d2', 'Nhịp cạnh dài', 8), n('s2', 'Bước', 200, 'mm'), dia('d3', 'Gối cạnh ngắn', 10), n('s3', 'Bước', 150, 'mm'), dia('d4', 'Gối cạnh dài', 10), n('s4', 'Bước', 200, 'mm')]]] },
    { id: 'mong', t: 'Móng đơn', h: 'Móng đơn trên nền thiên nhiên', lead: 'Áp lực nền, lún, chọc thủng, uốn. TCVN 9362:2012 và 5574:2018.', calc: KC.footing, draw: DRAW.footing, g: [
      ['Tải tiêu chuẩn tại đáy móng', [n('N', 'Lực dọc N', 900, 'kN'), n('n', 'Hệ số vượt tải trung bình', 1.15), n('Ml', 'M theo phương l', 60, 'kNm', { s: 1 }), n('Mb', 'M theo phương b', 0, 'kNm', { s: 1 })], 'N tại mặt móng, chưa gồm móng và đất đắp. M đã cộng Q × chiều cao móng.'],
      ['Kích thước', [n('l', 'Dài l', 2.4, 'm'), n('b', 'Rộng b', 2.0, 'm'), n('h', 'Chiều cao móng', 500, 'mm'), n('Df', 'Độ sâu đặt móng', 1.5, 'm'), n('lc', 'Cột, cạnh theo l', 400, 'mm'), n('bc', 'Cột, cạnh theo b', 300, 'mm'), n('a', 'Khoảng cách a đến thép', 50, 'mm', { w: 1 })]],
      ['Đất dưới đáy móng', [n('phi', 'Góc ma sát φII', 20, '°', { z: 1, max: 45 }), n('cs', 'Lực dính cII', 18, 'kPa', { z: 1 }), n('g1', 'γ đất trên đáy móng', 18, 'kN/m³'), n('g2', 'γ đất dưới đáy móng', 18.5, 'kN/m³'), n('m1', 'Hệ số m1', 1.1), n('m2', 'Hệ số m2', 1), n('ktc', 'Hệ số ktc', 1), n('Su', 'Lún giới hạn', 8, 'cm')], 'm1, m2 tra Bảng 15; ktc = 1,0 khi có thí nghiệm trực tiếp, 1,1 khi tra bảng. Dưới mực nước ngầm dùng γ đẩy nổi.'],
      ['Các lớp đất từ đáy móng xuống', [{ id: 'layers', table: 1, w: 1, l: '', cols: [['t', 'Dày, m'], ['g', 'γ, kN/m³'], ['E', 'E, MPa']], d: [['4', '18.5', '12'], ['8', '19', '18']] }]],
      ['Vật liệu và cốt thép', [{ ...conc, d: 'B20' }, gb, { ...steel('steel', 'Cốt thép', 'CB300-V'), w: 1 }, dia('d1', 'Thép theo l', 16), n('s1', 'Bước', 150, 'mm'), dia('d2', 'Thép theo b', 12), n('s2', 'Bước', 150, 'mm')]]] },
    { id: 'coc', t: 'Cọc', h: 'Cọc và đài cọc', lead: 'Sức chịu tải theo SPT, theo vật liệu và tải lên từng cọc. TCVN 10304.', calc: KC.pile, draw: DRAW.pile, g: [
      ['Cọc', [sel('meth', 'Loại cọc và công thức', 'd14', Object.entries(KC.PILE).map(([k, v]) => [k, v.t]), { w: 1 }), sel('shape', 'Tiết diện', 'sq', [['sq', 'Vuông'], ['ci', 'Tròn']]), n('D', 'Cạnh hoặc đường kính', 300, 'mm'), n('L', 'Chiều dài trong đất', 18, 'm'), n('top', 'Độ sâu đáy đài', 1.5, 'm')]],
      ['Địa chất từ mặt đất', [{ id: 'layers', table: 1, w: 1, l: '', cols: [['name', 'Lớp', 'txt'], ['type', 'Loại', [['c', 'Dính'], ['s', 'Rời']]], ['t', 'Dày, m'], ['N', 'N', 'z'], ['cu', 'cu, kPa', 'z'], ['g', 'γ, kN/m³']],
        d: [['Đất lấp', 's', '1.5', '3', '0', '17'], ['Sét dẻo mềm', 'c', '7', '4', '0', '8'], ['Sét pha', 'c', '6', '14', '0', '9'], ['Cát chặt vừa', 's', '12', '28', '0', '10']] }], 'N là chỉ số SPT. cu = 0 thì lấy 6,25N. Dưới mực nước ngầm dùng γ đẩy nổi.'],
      ['Hệ số sức kháng', [n('kb', 'Mũi, đất rời: qb = k·N', 300), n('kc', 'Mũi, đất dính: qb = k·cu', 9), n('fs', 'Thân, đất rời: f = k·N', 3.33), n('fc', 'Thân, đất dính: f = k·cu', 1), n('gk', 'Hệ số tin cậy đất γk', 1.75), n('gn', 'Hệ số tầm quan trọng γn', 1.15), n('g0', 'Hệ số điều kiện γ0', 1.15)], 'Bản 2014: γk = 1,75 (1–5 cọc); 1,65 (6–10); 1,55 (11–20); 1,4 (≥ 21). γ0 = 1 cho cọc đơn, 1,15 cho móng nhiều cọc. Bản 2025: γk chịu nén theo phương pháp xác định, nhập theo bản chính thức.'],
      ['Vật liệu cọc', [conc, steel(), n('nb', 'Số thanh dọc', 4, '', { int: 1 }), dia('db', 'Đường kính', 16), n('phi', 'Hệ số uốn dọc φ', 1, '', { max: 1 }), n('gcb', 'Hệ số điều kiện γcb', 0.85, '', { max: 1, tip: 'Cọc nhồi nhân thêm hệ số thi công 0,7–1,0' })]],
      ['Đài và tải tính toán', [n('nx', 'Số cọc theo x', 2, '', { int: 1, max: 20 }), n('ny', 'Số cọc theo y', 2, '', { int: 1, max: 20 }), n('sx', 'Bước cọc x', 0.9, 'm'), n('sy', 'Bước cọc y', 0.9, 'm'), n('ed', 'Tim cọc biên đến mép đài', 0.3, 'm'), sel('wp', 'Cộng trọng lượng cọc', 'no', [['no', 'Không'], ['yes', 'Có']]), n('N', 'Lực dọc N', 1500, 'kN'), n('Mx', 'Mx (gây uốn theo y)', 40, 'kNm', { s: 1 }), n('My', 'My (gây uốn theo x)', 60, 'kNm', { s: 1 })]]] },
    { id: 'noi-luc', t: 'Dầm liên tục', h: 'Nội lực dầm liên tục', lead: 'Biểu đồ bao mô men, lực cắt với hoạt tải chất từng nhịp.', calc: KC.contBeam, draw: DRAW.cont, g: [
      ['Các nhịp, tải tiêu chuẩn', [{ id: 'spans', table: 1, w: 1, l: '', max: 10, cols: [['L', 'L, m'], ['g', 'g, kN/m', 'z'], ['p', 'p, kN/m', 'z'], ['Pg', 'Pg, kN', 'z'], ['Pp', 'Pp, kN', 'z'], ['a', 'a, m', 'z']], d: [['5.4', '18', '9', '0', '0', '0'], ['6', '18', '9', '25', '12', '3'], ['5.4', '18', '9', '0', '0', '0']] }], 'g, p phân bố đều; Pg, Pp là lực tập trung tĩnh và hoạt tải, cách gối trái đoạn a.'],
      ['Liên kết và hệ số', [sel('left', 'Đầu trái', 'pin', END), sel('right', 'Đầu phải', 'pin', END), n('gg', 'Hệ số tĩnh tải', 1.1), n('gp', 'Hệ số hoạt tải', 1.3)]],
      ['Tiết diện', [n('b', 'b', 250, 'mm'), n('h', 'h', 500, 'mm'), { ...conc, w: 1 }]]] },
    { id: 'gio', t: 'Gió', h: 'Tải trọng gió lên nhà', lead: 'Lực gió theo tầng cho nhà mặt bằng chữ nhật. TCVN 2737:2023.', calc: KC.wind, draw: DRAW.wind, g: [
      ['Địa điểm', [sel('zone', 'Vùng áp lực gió', 'II', Object.entries(KC.ZONE).map(([k, v]) => [k, `${k} (${v} daN/m²)`])), sel('terr', 'Dạng địa hình', 'B', [['A', 'A, trống trải'], ['B', 'B, ít che chắn'], ['C', 'C, che chắn mạnh']])]],
      ['Công trình', [n('b', 'Bề rộng đón gió', 20, 'm'), n('n', 'Số tầng', 9, '', { int: 1, max: 80 }), n('h1', 'Chiều cao tầng 1', 4.5, 'm'), n('ht', 'Chiều cao tầng trên', 3.4, 'm'), n('T1', 'Chu kỳ riêng T1', 0.9, 's'), sel('mat', 'Kết cấu', 'rc', [['rc', 'Bê tông cốt thép'], ['st', 'Thép']])]],
      ['Hệ số', [n('cd', 'Khí động đón gió', 0.8), n('ch', 'Khí động khuất gió', 0.5, '', { z: 1 }), n('gf', 'Gf nhập tay (0: tự tính)', 0, '', { z: 1, w: 1 })], 'Tự tính Gf: 0,85 khi T1 ≤ 1 s; ngoài ra dùng công thức đơn giản Phụ lục E cho nhà đều, cao không quá 150 m.']] },
    { id: 'neo-noi', t: 'Neo, nối thép', h: 'Neo và nối chồng cốt thép', lead: 'Chiều dài neo, nối cho thanh chịu kéo và chịu nén. TCVN 5574:2018.', calc: KC.anchorage, draw: DRAW.anchorage, g: [
      ['Số liệu', [conc, steel('steel', 'Cốt thép'), dia('d', 'Đường kính', 20), n('pct', 'Tỉ lệ nối tại một tiết diện', 50, '%', { max: 100 }), n('k', 'Tỉ số As tính / As đặt', 1, '', { max: 1, w: 1 })]]] },
    { id: 'tra-bang', t: 'Tra bảng', h: 'Bảng tra', lead: 'Diện tích cốt thép và cường độ vật liệu.', view: lookup },
    { id: 'tong-hop', t: 'Tổng hợp', h: 'Bảng tổng hợp cấu kiện', lead: 'Các cấu kiện đã lưu trên trình duyệt này.', view: summary }
  ];

  /* ---------- trạng thái ---------- */
  let S = { v: {}, saved: [] };
  const vn = d => Array.isArray(d) ? d.map(vn) : d.replace(/(\d)\.(\d)/g, '$1,$2');
  const defs = m => Object.fromEntries((m.g || []).flatMap(g => g[1]).map(x => [x.id, x.op ? x.d : vn(x.d)]));
  const load = d => { if (d && typeof d === 'object') S = { v: d.v || {}, saved: Array.isArray(d.saved) ? d.saved : [] }; for (const m of MODS) S.v[m.id] = { ...defs(m), ...(S.v[m.id] || {}) }; };
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(S)); } catch { } };
  const num = v => { const t = String(v).trim().replace(/\s/g, ''); return t === '' ? NaN : Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); };
  const valid = (x, o) => Number.isFinite(x) && (o.s || (o.z ? x >= 0 : x > 0)) && !(o.max != null && x > o.max) && !(o.min != null && x < o.min) && !(o.int && !Number.isInteger(x));

  function read(m) {
    const s = S.v[m.id], i = {}, bad = [];
    for (const x of m.g.flatMap(g => g[1])) {
      const hid = x.if && !x.if(s), v = s[x.id];
      if (x.op) i[x.id] = x.num ? Number(v) : v;
      else if (x.area) {
        i[x.id] = String(v).split('\n').map(l => l.trim()).filter(Boolean).slice(0, 200).map(l => { const [N, Mx = 0, My = 0] = l.split(/[\s;]+/).map(num); return { N, Mx, My }; });
        if (!i[x.id].length || i[x.id].some(c => !Number.isFinite(c.N + c.Mx + c.My) || (!c.N && !c.Mx && !c.My))) bad.push([x.id, 'Tổ hợp nội lực: mỗi dòng cần ba số N Mx My cách nhau bằng dấu cách hoặc tab']);
      } else if (x.table) {
        i[x.id] = v.map((r, k) => Object.fromEntries(x.cols.map((c, j) => {
          if (c[2] === 'txt' || Array.isArray(c[2])) return [c[0], r[j]];
          const q = num(r[j]); if (!valid(q, { z: c[2] === 'z' })) bad.push([`${x.id}-${k}-${j}`, `Dòng ${k + 1}, cột ${c[1]}`]); return [c[0], q];
        })));
      } else { i[x.id] = num(v); if (hid) { if (!Number.isFinite(i[x.id])) i[x.id] = num(x.d); } else if (!valid(i[x.id], x)) bad.push([x.id, x.l + (x.int ? ' (số nguyên)' : '') + (x.min != null ? ` ≥ ${x.min}` : '') + (x.max != null ? ` ≤ ${f(x.max)}` : '')]); }
    }
    return { i, bad };
  }

  /* ---------- khung ---------- */
  let cur = MODS[0], selCombo = null, last = null;
  function field(x, s) {
    if (x.if && !x.if(s)) return '';
    const id = `${cur.id}-${x.id}`, tip = x.tip ? `<small>${x.tip}</small>` : '';
    if (x.table) return `<div class="w"><div class="scroll"><table class="tin"><thead><tr>${x.cols.map(c => `<th>${c[1]}</th>`).join('')}<th></th></tr></thead><tbody>${s[x.id].map((r, k) => `<tr>${x.cols.map((c, j) => {
      const q = `id="${id}-${k}-${j}" data-t="${x.id}" data-r="${k}" data-c="${j}" aria-label="${c[1]}, dòng ${k + 1}"`;
      return `<td>${Array.isArray(c[2]) ? `<select ${q}>${c[2].map(o => `<option value="${o[0]}"${o[0] === r[j] ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>` : `<input ${q} ${c[2] === 'txt' ? 'class="txt"' : 'inputmode="decimal"'} value="${esc(r[j])}">`}</td>`;
    }).join('')}<td><button type="button" class="x" data-del="${x.id}" data-r="${k}" aria-label="Xoá dòng ${k + 1}"${s[x.id].length < 2 ? ' disabled' : ''}>✕</button></td></tr>`).join('')}</tbody></table></div><button type="button" data-add="${x.id}" style="margin-top:8px">Thêm dòng</button></div>`;
    const c = x.op ? `<select id="${id}" data-f="${x.id}">${x.op.map(o => `<option value="${o[0]}"${o[0] === String(s[x.id]) ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>`
      : x.area ? `<textarea id="${id}" data-f="${x.id}" spellcheck="false">${esc(s[x.id])}</textarea>` : `<input id="${id}" data-f="${x.id}" inputmode="${x.s ? 'text' : 'decimal'}" autocomplete="off" value="${esc(s[x.id])}">`;
    return `<label${x.w ? ' class="w"' : ''} for="${id}">${x.l}<div class="in">${c}${x.u ? `<span>${x.u}</span>` : ''}</div>${tip}</label>`;
  }
  const form = () => cur.g.map(([t, fs, tip]) => `<fieldset><legend>${t}</legend><div class="grid">${fs.map(x => field(x, S.v[cur.id])).join('')}</div>${tip ? `<small style="margin-top:8px">${tip}</small>` : ''}</fieldset>`).join('');

  function show() {
    $('#nav').innerHTML = MODS.map(m => `<a href="#${m.id}"${m === cur ? ' aria-current="page"' : ''}>${m.t}</a>`).join('');
    const a = $('#nav [aria-current]'), nv = $('#nav'); if (a) nv.scrollLeft = a.offsetLeft - nv.clientWidth / 3;
    selCombo = null;
    if (cur.view) { $('#main').innerHTML = `<h2>${cur.h}</h2><p class="lead">${cur.lead}</p>` + cur.view(); return; }
    $('#main').innerHTML = `<div class="cols"><form class="form" autocomplete="off"><h2>${cur.h}</h2><p class="lead">${cur.lead}</p><div id="fs">${form()}</div></form><section id="out" aria-label="Kết quả"></section></div><a class="mini" id="mini" href="#out"></a>`;
    calc();
  }
  function calc() {
    const { i, bad } = read(cur), o = $('#out');
    document.querySelectorAll('.bad').forEach(e => e.classList.remove('bad'));
    if (cur.id === 'cot') i.sel = selCombo;
    if (bad.length) {
      bad.forEach(([id]) => { const e = document.getElementById(`${cur.id}-${id}`); (e?.closest('.in') || e)?.classList.add('bad'); });
      o.innerHTML = `<div class="err"><h3>Số liệu chưa hợp lệ</h3>${bad.map(b => esc(b[1])).join('<br>')}</div>`; last = null; mini('Kiểm tra số liệu', '', true); return;
    }
    let R; try { R = cur.calc(i); } catch (e) { console.error(e); o.innerHTML = '<div class="err"><h3>Không tính được</h3>Số liệu tạo ra trường hợp ngoài phạm vi, hãy kiểm tra lại kích thước và tải trọng.</div>'; last = null; mini('Không tính được', '', true); return; }
    last = { R, i }; render(R, i);
  }
  const pct = r => !Number.isFinite(r) || r >= 9.99 ? '> 9' : f(r, 2);
  function mini(a, b, bad) { const m = $('#mini'); m.className = 'mini' + (bad ? ' fail' : ''); m.innerHTML = `<span>${a}</span><span>${b}</span>`; }
  const mainSum = R => (R.sum || []).map(esc).join('; ');

  function render(R, i) {
    const w = R.checks.reduce((m, c) => !m || c.ratio > m.ratio ? c : m, null), hasDraw = Object.keys(R.out).length > 0;
    const head = R.info || (cur.id === 'noi-luc' && R.ok) ? `<div class="verdict"><b>${esc(R.sum[0].replace(/^\D*/, ''))}</b><p><strong>${esc(R.sum[0].replace(/\s*\d.*$/, ''))}</strong>${R.sum.slice(1).map(esc).join('; ')}</p></div>`
      : `<div class="verdict${R.ok ? '' : ' fail'}"><b>${R.ok ? 'Đạt' : 'Không đạt'}</b><p><strong>Hệ số sử dụng lớn nhất ${pct(R.ratio)} (${esc(w.name.toLowerCase())})</strong>${mainSum(R)}</p></div>`;
    $('#out').innerHTML = `<div class="print-in">${printIn()}</div>${head}${hasDraw ? `<div class="draw">${cur.draw(i, R)}</div>` : ''}
      ${R.warns.length ? `<ul class="warn">${R.warns.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
      <div class="acts">${R.info ? '' : `<div class="in"><input id="mname" aria-label="Tên cấu kiện" placeholder="Tên, ví dụ ${{ dam: 'D1', cot: 'C1', san: 'S1', mong: 'M1', coc: 'ĐC1' }[cur.id] || 'DLT1'}" maxlength="40"></div><button type="button" class="pri" data-a="save">Lưu vào tổng hợp</button>`}
      ${cur.id === 'noi-luc' && R.out.tb ? '<button type="button" data-a="tobeam">Tính thép nhịp ở mục Dầm</button><button type="button" data-a="tosup">Tính thép gối ở mục Dầm</button>' : ''}
      <button type="button" data-a="copy">Chép thuyết minh</button>${self === top ? '<button type="button" data-a="print">In</button>' : ''}<button type="button" data-a="reset">Về số liệu mẫu</button></div>
      ${R.checks.length ? `<h3>Các điều kiện kiểm tra</h3><ul class="chk">${R.checks.map(c => `<li class="${c.ok ? '' : 'no'}"><span class="n">${esc(c.name)}</span><span class="bar"><i style="width:${Math.min(100, (c.ratio || 0) * 100)}%"></i></span><span class="v">${pct(c.ratio)}</span><span class="d">${c.detail}</span></li>`).join('')}</ul>` : ''}
      ${extra(R, i)}<h3>Thuyết minh tính toán</h3><div class="steps">${steps(R)}</div>`;
    mini(R.info || (cur.id === 'noi-luc' && R.ok) ? esc(R.sum[0]) : `${R.ok ? 'Đạt' : 'Không đạt'}, hệ số ${pct(R.ratio)}`, 'Xem kết quả', !R.ok);
  }
  const steps = R => R.steps.map(s => s.k === 'h' ? `<h4>${s.t}<span>${s.ref || ''}</span></h4>` : `<p class="${s.k === 'f' ? 'f' : 'note'}">${s.t}</p>`).join('');
  const inputs = () => cur.g.flatMap(([t, fs]) => fs.filter(x => !x.if || x.if(S.v[cur.id])).map(x => {
    const v = S.v[cur.id][x.id];
    return x.table ? `${t}: ${v.map(r => r.map((c, j) => Array.isArray(x.cols[j][2]) ? x.cols[j][2].find(o => o[0] === c)[1] : c).join(' | ')).join('; ')}` : x.area ? `Tổ hợp: ${v.trim().split('\n').join('; ')}` : `${x.l}: ${x.op ? x.op.find(o => o[0] === String(v))?.[1] : v} ${x.u || ''}`;
  }));
  const printIn = () => inputs().map(esc).join('<br>');
  const tbl = (h, rows, cls = () => '') => `<div class="scroll"><table class="res"><thead><tr>${h.map((x, j) => `<th${j ? '' : ' class="l"'}>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r, k) => `<tr ${cls(k)}>${r.map((c, j) => `<td${j ? '' : ' class="l"'}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function extra(R) {
    const o = R.out;
    if (cur.id === 'cot' && o.res) return `<h3>Các tổ hợp (chọn dòng để xem chi tiết)</h3>` + tbl(['Tổ hợp', 'N, kN', 'Mx, kNm', 'My, kNm', 'ηx', 'ηy', 'Hệ số'], o.res.map((r, k) => [`<button type="button" class="x" data-row="${k}" aria-label="Xem tổ hợp ${k + 1}">${k + 1}</button>`, f(r.N, 1), f(r.Mx, 1), f(r.My, 1), f(r.d[0].eta, 3), f(r.d[1].eta, 3), `<span class="${r.util > 1 ? 'no' : ''}">${pct(r.util)}</span>`]), k => `data-row="${k}"${k === o.view ? ' class="on"' : ''}`);
    if (cur.id === 'gio') return `<h3>Lực gió theo tầng</h3>` + tbl(['Tầng', 'z, m', 'ze, m', 'k(ze)', 'Đẩy, kN/m²', 'Hút, kN/m²', 'Lực tiêu chuẩn, kN', 'Lực tính toán, kN'], [...o.rows].reverse().map(r => [r.j, f(r.z), f(r.ze), f(r.k, 3), f(r.wd, 3), f(r.wh, 3), f(r.F, 1), f(2.1 * r.F, 1)]));
    if (cur.id === 'neo-noi') return `<h3>Bảng cho mọi đường kính, mm</h3>` + tbl(['Ø', 'Neo kéo', 'Neo nén', 'Nối kéo', 'Nối nén'], o.table.map(r => r.map((x, j) => j ? f(x) : 'Ø' + x)), k => o.table[k][0] === last?.i.d ? 'class="on"' : '');
    return '';
  }
  function lookup() {
    const D = [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32], sp = [70, 80, 100, 110, 120, 125, 140, 150, 160, 180, 200, 250, 300], no = ['', 'T', 'V'];
    return `<h3>Diện tích theo số thanh, mm²</h3>` + tbl(['Ø', ...Array.from({ length: 10 }, (_, k) => k + 1), 'kg/m'], D.map(d => ['Ø' + d, ...Array.from({ length: 10 }, (_, k) => f((k + 1) * area(d), 0)), f(area(d) * 0.00785, 3)]))
      + `<h3>Diện tích theo bước thép, mm²/m</h3>` + tbl(['Bước, mm', ...D.slice(0, 8).map(d => 'Ø' + d)], sp.map(s => [s, ...D.slice(0, 8).map(d => f(1000 / s * area(d), 0))]))
      + `<div class="tabs"><div><h3>Bê tông, MPa</h3>${tbl(['Cấp', 'Rb', 'Rbt', 'Rb,n', 'Rbt,n', 'Eb'], CO.map(k => { const c = KC.CONC[k]; return [k, f(c.Rb), f(c.Rbt), f(c.Rbn), f(c.Rbtn), f(c.Eb)]; }))}</div>
      <div><h3>Cốt thép, MPa</h3>${tbl(['Nhóm', 'Rs', 'Rsc', 'Rsw', 'ξR', 'αR'], ST.map(k => { const s = KC.STEEL[k], x = KC.xiR(s.Rs); return [k, s.Rs, s.Rsc, s.Rsw, f(x, 3), f(x * (1 - x / 2), 3)]; }))}<p class="lead">Rsc của CB500-V lấy 400 MPa (tải ngắn hạn), dùng thống nhất trong mọi mục.</p></div></div>`;
  }
  function summary() {
    if (!S.saved.length) return `<div class="empty"><strong>Chưa có cấu kiện nào</strong><p>Ở mục Dầm, Cột, Sàn, Móng đơn hoặc Cọc, đặt tên rồi bấm “Lưu vào tổng hợp”. Bảng này chép được sang Excel.</p></div>`;
    return `<div class="acts"><button type="button" class="pri" data-a="tsv">Chép bảng sang Excel</button></div>` + tbl(['Tên', 'Loại', 'Kết quả', 'Hệ số', 'Kết luận', ''], S.saved.map((r, k) => [esc(r.name), esc(MODS.find(m => m.id === r.m)?.t || ''), `<span style="white-space:normal">${esc(r.sum)}</span>`, pct(r.ratio), `<span class="${r.ok ? '' : 'no'}">${r.ok ? 'Đạt' : 'Không đạt'}</span>`, `<button type="button" data-open="${k}">Mở</button> <button type="button" class="x" data-rm="${k}" aria-label="Xoá ${esc(r.name)}">✕</button>`]));
  }

  /* ---------- thao tác ---------- */
  let tm; function toast(t, undo) {
    const e = $('#toast'); clearTimeout(tm); e.textContent = t; e.className = 'on';
    if (undo) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Hoàn tác'; b.onclick = () => { undo(); save(); show(); e.className = ''; }; e.append(b); }
    tm = setTimeout(() => e.className = '', undo ? 8000 : 3000);
  }
  const plain = h => { const d = document.createElement('div'); d.innerHTML = h.replace(/<sub>(.*?)<\/sub>/g, '_$1').replace(/<sup>(.*?)<\/sup>/g, '^$1'); return d.textContent; };
  async function copy(txt, html) {
    try { if (html && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([txt], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]); return toast('Đã chép'); } } catch { }
    try { await navigator.clipboard.writeText(txt); toast('Đã chép'); } catch { toast('Trình duyệt không cho chép, hãy bôi đen và chép tay'); }
  }
  const ACT = {
    save() {
      if (!last) return; const k = S.saved.length + 1, name = $('#mname').value.trim() || `${cur.t} ${k}`, old = S.saved.findIndex(r => r.name === name && r.m === cur.id);
      const rec = { m: cur.id, name, v: structuredClone(S.v[cur.id]), ratio: Math.min(last.R.ratio, 99), ok: last.R.ok, sum: (last.R.sum || []).join('; ') };
      if (old >= 0) S.saved[old] = rec; else S.saved.push(rec); save(); toast(old >= 0 ? `Đã cập nhật ${name}` : `Đã lưu ${name}`);
    },
    copy() {
      if (!last) return; const { R } = last, v = R.info ? '' : `Kết luận: ${R.ok ? 'Đạt' : 'Không đạt'}, hệ số sử dụng lớn nhất ${pct(R.ratio)}`;
      const ck = R.checks.map(c => `${c.name}: ${c.detail} (${pct(c.ratio)}, ${c.ok ? 'đạt' : 'không đạt'})`);
      const T = [cur.h.toUpperCase(), '', 'SỐ LIỆU', ...inputs(), '', ...R.steps.map(s => s.k === 'h' ? `\n${plain(s.t)}${s.ref ? ` [${s.ref}]` : ''}` : '  ' + plain(s.t)), '', 'KIỂM TRA', ...ck, v, ...R.warns.map(w => 'Lưu ý: ' + plain(w))].join('\n');
      copy(T, `<h2>${cur.h}</h2><p>${printIn()}</p>${steps(R)}<h3>Kiểm tra</h3><p>${ck.map(esc).join('<br>')}</p><p><b>${v}</b></p>${R.warns.map(w => `<p>Lưu ý: ${w}</p>`).join('')}`);
    },
    print() { print(); },
    reset() { const m = cur.id, o = S.v[m]; S.v[m] = defs(cur); save(); show(); toast('Đã về số liệu mẫu', () => { S.v[m] = o; }); },
    tobeam() { toBeam(false); }, tosup() { toBeam(true); },
    tsv() { copy([['Tên', 'Loại', 'Kết quả', 'Hệ số', 'Kết luận'], ...S.saved.map(r => [r.name, MODS.find(m => m.id === r.m)?.t, r.sum, pct(r.ratio), r.ok ? 'Đạt' : 'Không đạt'])].map(r => r.join('\t')).join('\n')); }
  };
  function toBeam(sup) {
    const { R, i } = last, o = R.out, r1 = x => vn(String(Math.round(x * 10) / 10));
    const cand = o.tb.map((t, e) => sup ? Math.min(t.Ml, t.Mr) : -t.Mmax), e = cand.indexOf(Math.min(...cand)), sp = i.spans, tot = (k) => sp.reduce((s, q) => s + q[k] * q.L, 0) + sp.reduce((s, q) => s + q[k === 'g' ? 'Pg' : 'Pp'], 0);
    const G = tot('g'), P = tot('p'), M = Math.abs(cand[e]), Mn = M * (G + P) / (i.gg * G + i.gp * P);
    const A = e === 0 && i.left !== 'fix', B = e === sp.length - 1 && i.right !== 'fix', ct = (e === 0 && i.left === 'free') || (e === sp.length - 1 && i.right === 'free');
    Object.assign(S.v.dam, { sec: 'R', pos: sup ? 'top' : 'bottom', b: String(i.b), h: String(i.h), conc: i.conc, M: r1(M), Q: r1(o.tb[e].V), q: '0', L: vn(String(sp[e].L)), Mn: r1(Mn), Ml: r1(Mn * (G + 0.35 * P) / (G + P)), sch: ct ? 'ct' : A && B ? 'ss' : A || B ? 'pf' : 'ff', sls: sup && !ct ? 'no' : 'yes' });
    save(); location.hash = 'dam'; toast(`Đã chuyển nội lực ${sup ? 'gối' : 'nhịp'} của nhịp ${e + 1}. M tiêu chuẩn ước theo tỉ lệ tải, hoạt tải dài hạn 35 %.`);
  }

  document.addEventListener('input', e => {
    const t = e.target, s = S.v[cur.id]; if (cur.view) return;
    if (t.dataset.f) {
      s[t.dataset.f] = t.value;
      if (cur.id === 'coc' && t.dataset.f === 'meth') { const p = KC.PILE[t.value]; Object.assign(s, { kb: String(p.kb), kc: String(p.kc), fs: vn(String(Math.round(p.fs * 100) / 100)), fc: vn(String(p.fc)), g0: t.value.endsWith('25') ? '1' : '1,15' }); }
      if (t.tagName === 'SELECT' && cur.g.some(g => g[1].some(x => x.if)) || t.dataset.f === 'meth') { const id = t.id; $('#fs').innerHTML = form(); document.getElementById(id)?.focus(); }
    } else if (t.dataset.t) s[t.dataset.t][+t.dataset.r][+t.dataset.c] = t.value; else return;
    save(); schedule();
  });
  let tk; const schedule = () => { clearTimeout(tk); tk = setTimeout(calc, cur.id === 'cot' ? 160 : 40); };
  document.addEventListener('submit', e => e.preventDefault());
  document.addEventListener('click', e => {
    const b = e.target.closest('button,[data-row],#mini'); if (!b) return; const d = b.dataset, s = S.v[cur.id];
    if (b.id === 'mini') { e.preventDefault(); $('#out').scrollIntoView(); }
    else if (d.a) ACT[d.a]();
    else if (d.row != null) { selCombo = +d.row; calc(); }
    else if (d.add) { const x = cur.g.flatMap(g => g[1]).find(q => q.id === d.add), T = s[d.add]; if (T.length < (x.max || 30)) T.push([...T[T.length - 1]]); $('#fs').innerHTML = form(); save(); calc(); }
    else if (d.del) { const m = cur.id, k = d.del, o = structuredClone(s[k]); s[k].splice(+d.r, 1); $('#fs').innerHTML = form(); save(); calc(); toast('Đã xoá dòng', () => { S.v[m][k] = o; }); }
    else if (d.open != null) { const r = S.saved[+d.open]; S.v[r.m] = { ...S.v[r.m], ...structuredClone(r.v) }; save(); location.hash = r.m; setTimeout(() => { const q = $('#mname'); if (q) q.value = r.name; }, 60); }
    else if (d.rm != null) { const o = [...S.saved]; S.saved.splice(+d.rm, 1); save(); show(); toast('Đã xoá', () => { S.saved = o; }); }
  });
  const route = () => { const h = location.hash.slice(1), m = MODS.find(x => x.id === h); if (h && !m) return; cur = m || MODS[0]; show(); };
  addEventListener('hashchange', route);
  const boot = d => { let o = d && d.v ? d : null; if (!o) try { o = JSON.parse(localStorage.getItem(LS)); } catch { } load(o); route(); if (!$('#main').innerHTML) show(); };
  const hot = window.claude?.hot; hot?.snapshot?.(() => S); hot?.ready ? hot.ready(boot) : boot(hot?.data);
})();
