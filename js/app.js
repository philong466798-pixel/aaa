/* Giao diện: khai báo ô nhập cho từng mục, tính lại khi nhập, lưu trên máy người dùng */
(function () {
  'use strict';
  const { fmt: f, area } = KC, esc = DRAW.esc, AGR = window.KC_AG || [], $ = (s, r = document) => r.querySelector(s), LS = 'ketcau-tcvn-v1';
  const CO = Object.keys(KC.CONC), ST = Object.keys(KC.STEEL), DB = [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32, 36];
  // n: số; mặc định phải > 0; z: cho phép 0; s: cho phép âm; int: số nguyên; max/min
  const n = (id, l, d, u = '', o = {}) => ({ id, l, d: String(d), u, ...o });
  const sel = (id, l, d, op, o = {}) => ({ id, l, d: String(d), op: typeof op === 'function' ? op : op.map(x => Array.isArray(x) ? x : [String(x), String(x)]), ...o });
  const dia = (id, l, d) => sel(id, l, d, DB.map(x => [String(x), 'Ø' + x]), { num: 1 });
  const conc = sel('conc', 'Bê tông', 'B25', CO), steel = (id = 'steel', l = 'Thép dọc', d = 'CB400-V') => sel(id, l, d, ST);
  const gb = sel('gb', 'Hệ số γb1', '1', [['1', '1,0 ngắn hạn'], ['0.9', '0,9 dài hạn']], { num: 1 });
  const RH = sel('rh', 'Độ ẩm môi trường', '1', [['0', 'Trên 75 %'], ['1', '40 đến 75 %'], ['2', 'Dưới 40 %']], { num: 1 });
  const END = [['pin', 'Gối tựa'], ['fix', 'Ngàm'], ['free', 'Tự do (công xôn)']];

  const GR = Object.keys(KC.GRADE), man = s => s.prof === 'man', isMan = s => s.grade === 'man';
  const secI = (d) => ['Tiết diện chữ I', [sel('prof', 'Thép hình (h×b×tw×tf)', d, [['man', 'Tổ hợp hàn, nhập tay'], ...Object.keys(KC.PROF).map(k => [k, 'H ' + k.replace(/x/g, '×').replace('.', ',')])], { w: 1 }), ...[['h', 'Chiều cao h', 400], ['b', 'Bề rộng cánh b', 200], ['tw', 'Dày bụng tw', 8], ['tf', 'Dày cánh tf', 13]].map(([a, b, c]) => n(a, b, c, 'mm', { if: man }))]];
  const steelMat = ['Vật liệu', [sel('grade', 'Mác thép', 'SS400', [...GR, ['man', 'Nhập tay']]), n('gM', 'Hệ số vật liệu γm', 1.05), n('Ryn', 'Giới hạn chảy Ryn', 235, 'MPa', { if: isMan }), n('Run', 'Giới hạn bền Run', 370, 'MPa', { if: isMan }), n('gc', 'Hệ số điều kiện làm việc γc', 1), sel('make', 'Loại tiết diện', 'r', [['r', 'Cán nóng'], ['w', 'Tổ hợp hàn']], { if: man })]];
  const PG = [['name', 'Lớp', 'txt'], ['t', 'Dày, m']];
  // nhóm mục cho thanh điều hướng
  const GROUP = [['Sơ bộ', ['so-bo']], ['Bê tông', ['dam', 'cot', 'san', 'vach', 'noi-luc', 'neo-noi']], ['Nền móng', ['mong', 'coc', 'lun-coc', 'coc-ngang']], ['Kết cấu thép', ['dam-thep', 'cot-thep', 'lien-ket']], ['Tải trọng', ['gio', 'dong-dat', 'to-hop']], ['Bản vẽ', ['ban-ve']], ['Hồ sơ', ['tong-hop', 'tra-bang']]];

  const HO = s => KC.HOUSE[s.loai] || KC.HOUSE.nha, own = s => s.size === 'man', two = s => own(s) && s.dp !== 'no';
  const MODS = [
    { id: 'so-bo', t: 'Từ kích thước nhà', h: 'Thiết kế sơ bộ từ kích thước nhà', lead: 'Chọn loại nhà, nhập lưới cột và số tầng: tự lấy hoạt tải theo TCVN 2737:2023, tính nội lực khung, gợi ý tiết diện, cốt thép và cách bố trí.', calc: KC.house, draw: DRAW.house, first: 1, g: [
      ['Loại nhà', [sel('loai', 'Loại nhà', 'nha', Object.entries(KC.HOUSE).map(([k, v]) => [k, v.t]), { w: 1 }), sel('phong', 'Phòng chính trên sàn', 'o', s => HO(s).r.map(q => [q[0], `${q[1]}: ${f(q[3])} kN/m²`]), { w: 1 }), n('p', 'Hoạt tải sàn', 1.5, 'kN/m²'), n('gp', 'Hệ số tin cậy hoạt tải', 1.3), sel('mai', 'Mái', 'I3', Object.entries(KC.ROOF).map(([k, v]) => [k, `${v[0]}: ${f(v[1])} kN/m²`]), { w: 1 })]],
      ['Kích thước', [n('nx', 'Số nhịp theo L1', 3, '', { int: 1, max: 8 }), n('L1', 'Nhịp L1', 4.5, 'm', { min: 2, max: 12 }), n('ny', 'Số nhịp theo L2', 2, '', { int: 1, max: 8 }), n('L2', 'Nhịp L2', 5, 'm', { min: 2, max: 12 }), n('n', 'Số tầng', 4, '', { int: 1, max: 15 }), n('h1', 'Cao tầng 1, từ mặt móng', 4.5, 'm', { max: 9 }), n('ht', 'Cao các tầng trên', 3.4, 'm', { max: 9 })], 'Nhịp không đều thì nhập nhịp lớn nhất. Số tầng tính cả sàn mái.'],
      ['Tải trọng', [n('gf', 'Lớp hoàn thiện, trần', 1.5, 'kN/m²', { z: 1 }), n('ngf', 'Hệ số tin cậy hoàn thiện', 1.3), n('gv', 'Vách ngăn nhẹ', 0, 'kN/m²', { z: 1 }), n('tb', 'Tường trên dầm biên', 3.3, 'kN/m²', { z: 1 }), n('tg', 'Tường trên dầm giữa', 1.8, 'kN/m²', { z: 1 }), sel('red', 'Giảm hoạt tải cho cột', 'no', [['no', 'Không giảm'], ['yes', 'Theo 6.7, 6.8']]), sel('zone', 'Vùng gió', 'II', [['no', 'Không tính gió'], ...['I', 'II', 'III', 'IV', 'V'].map(k => [k, 'Vùng ' + k])]), sel('terr', 'Dạng địa hình', 'B', [['A', 'A, trống trải'], ['B', 'B, tương đối trống'], ['C', 'C, che chắn mạnh']], { if: s => s.zone !== 'no' })], 'Tải tường tính trên 1 m² mặt tường: tường 200 trát hai mặt khoảng 3,3 đến 4; tường 100 khoảng 1,8 đến 2.'],
      ['Vật liệu', [conc, steel(), steel('sls', 'Thép sàn', 'CB300-T'), steel('ssteel', 'Thép đai', 'CB240-T')]],
      ['Sơ đồ kết cấu', [sel('dp', 'Dầm phụ', 'auto', [['auto', 'Tự chọn'], ['no', 'Không có'], ['yes', 'Một dầm giữa L2']]), sel('edge', 'Mép sàn ở dầm biên', 'fix', [['fix', 'Ngàm'], ['pin', 'Khớp']]), n('psi', 'Hệ số l0/L của cột', 1.2, '', { min: 0.5, max: 2 }), sel('size', 'Tiết diện', 'auto', [['auto', 'Tự chọn'], ['man', 'Nhập tay']]),
        ...[['hs', 'Dày sàn', 120], ['b1', 'Dầm theo L1, b', 200], ['d1h', 'Dầm theo L1, h', 400], ['b2', 'Dầm theo L2, b', 200], ['d2h', 'Dầm theo L2, h', 450]].map(q => n(...q, 'mm', { if: own, min: 60 })), n('bp', 'Dầm phụ, b', 200, 'mm', { if: two }), n('hp', 'Dầm phụ, h', 350, 'mm', { if: two }), ...[['cg1', 'Cột giữa, cạnh theo L1', 400], ['cg2', 'Cột giữa, cạnh theo L2', 400], ['cb1', 'Cột biên, cạnh theo L1', 350], ['cb2', 'Cột biên, cạnh theo L2', 350]].map(q => n(...q, 'mm', { if: own, min: 150 }))], 'Khung tự chịu gió lấy l0/L khoảng 1,2; có vách hoặc lõi chịu gió lấy 0,7 đến 0,8.'],
      ['Móng', [sel('found', 'Loại móng', 'don', [['don', 'Móng đơn'], ['coc', 'Móng cọc'], ['no', 'Bỏ qua']], { w: 1 }), n('Rn', 'Sức chịu tải nền R', 150, 'kPa', { if: s => s.found === 'don' }), n('Dp', 'Cạnh cọc vuông', 250, 'mm', { if: s => s.found === 'coc', min: 200 }), n('Pc', 'Sức chịu tải một cọc', 400, 'kN', { if: s => s.found === 'coc' }), n('Df', 'Chiều sâu đặt móng', 1.5, 'm', { if: s => s.found !== 'no' })]]] },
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
      ['Tiết diện', [sel('sec', 'Hình dạng', 'R', [['R', 'Chữ nhật'], ['C', 'Tròn']], { w: 1 }), n('b', 'Cạnh b (theo x), đường kính', 300, 'mm'), n('h', 'Cạnh h (theo y)', 500, 'mm', { if: s => s.sec !== 'C' }), n('L', 'Chiều dài cột', 3.6, 'm'), n('c', 'Lớp bảo vệ đến mép đai', 20, 'mm'),
        n('psx', 'Hệ số l0/L khi uốn do Mx', 0.7), n('psy', 'Hệ số l0/L khi uốn do My', 0.7), n('kl', 'Tỉ lệ mô men dài hạn ML/M', 0.8, '', { z: 1, max: 1, w: 1 })]],
      ['Vật liệu', [conc, gb, { ...steel(), w: 1 }]],
      ['Cốt thép chọn', [n('nx', 'Số thanh mỗi cạnh b', 3, '', { int: 1, min: 2, max: 20, if: s => s.sec !== 'C' }), n('ny', 'Số thanh mỗi cạnh h', 4, '', { int: 1, min: 2, max: 20, if: s => s.sec !== 'C' }), n('nb', 'Số thanh quanh chu vi', 8, '', { int: 1, min: 6, max: 60, if: s => s.sec === 'C', w: 1 }), dia('d', 'Đường kính dọc', 20), dia('dsw', 'Đường kính đai', 8), n('s', 'Bước đai', 200, 'mm')]],
      ['Tổ hợp nội lực tính toán', [{ id: 'combos', l: 'Mỗi dòng: N  Mx  My (kN, kNm). Nén mang dấu dương.', area: 1, w: 1, d: '1850 120 45\n1620 165 30\n1240 90 110', tip: 'Dán được từ Excel hoặc ETABS, tối đa 200 dòng. Mx gây uốn theo cạnh h.' }]]] },
    { id: 'san', t: 'Sàn', h: 'Ô bản sàn', lead: 'Bản kê 4 cạnh hoặc bản dầm, tính trên dải 1 m. TCVN 5574:2018.', calc: KC.slab, draw: DRAW.slab, g: [
      ['Ô bản', [n('l1', 'Cạnh ngắn l1', 4, 'm'), n('l2', 'Cạnh dài l2', 5.2, 'm'), sel('fx', 'Số gối ngàm theo phương l1', '2', [['0', '0, kê hai đầu'], ['1', '1 đầu ngàm'], ['2', '2 đầu ngàm']]), sel('fy', 'Số gối ngàm theo phương l2', '2', [['0', '0, kê hai đầu'], ['1', '1 đầu ngàm'], ['2', '2 đầu ngàm']]),
        n('h', 'Chiều dày h', 120, 'mm'), n('c', 'Lớp bảo vệ', 15, 'mm')]],
      ['Tải trọng', [n('gf', 'Hoàn thiện, tường tiêu chuẩn', 1.5, 'kN/m²', { z: 1 }), n('ngf', 'Hệ số tin cậy hoàn thiện', 1.3), n('p', 'Hoạt tải tiêu chuẩn', 2, 'kN/m²', { z: 1 }), n('gp', 'Hệ số tin cậy hoạt tải', 1.3), n('pl', 'Phần hoạt tải dài hạn', 0.35, '', { z: 1, max: 1 }),
        sel('pat', 'Hoạt tải cách ô', 'yes', [['yes', 'Có xét'], ['no', 'Không']])], 'Trọng lượng bản 25 kN/m³ × 1,1 được tự cộng.'],
      ['Vật liệu', [conc, gb, steel('steel', 'Cốt thép', 'CB300-T'), RH]],
      ['Cốt thép chọn', [dia('d1', 'Nhịp cạnh ngắn', 10), n('s1', 'Bước', 200, 'mm'), dia('d2', 'Nhịp cạnh dài', 8), n('s2', 'Bước', 200, 'mm'), dia('d3', 'Gối cạnh ngắn', 10), n('s3', 'Bước', 150, 'mm'), dia('d4', 'Gối cạnh dài', 10), n('s4', 'Bước', 200, 'mm')]]] },
    { id: 'mong', t: 'Móng đơn', h: 'Móng đơn trên nền thiên nhiên', lead: 'Áp lực nền, lún, chọc thủng, uốn. TCVN 9362:2012 và 5574:2018.', calc: KC.footing, draw: DRAW.footing, g: [
      ['Tải tiêu chuẩn tại đáy móng', [n('N', 'Lực dọc N', 900, 'kN'), n('n', 'Hệ số vượt tải trung bình', 1.15), n('Ml', 'M theo phương l', 60, 'kNm', { s: 1 }), n('Mb', 'M theo phương b', 0, 'kNm', { s: 1 })], 'N tại mặt móng, chưa gồm móng và đất đắp. M đã cộng Q × chiều cao móng.'],
      ['Kích thước', [n('l', 'Dài l', 2.4, 'm'), n('b', 'Rộng b', 2.0, 'm'), n('h', 'Chiều cao móng', 500, 'mm'), sel('mp', 'Mô men kể vào chọc thủng', '1', [['1', 'Toàn bộ, an toàn'], ['0.5', 'Một nửa']], { num: 1 }), n('Df', 'Độ sâu đặt móng', 1.5, 'm'), n('lc', 'Cột, cạnh theo l', 400, 'mm'), n('bc', 'Cột, cạnh theo b', 300, 'mm'), n('a', 'Khoảng cách a đến thép', 50, 'mm', { w: 1 })]],
      ['Đất dưới đáy móng', [n('phi', 'Góc ma sát φII', 20, '°', { z: 1, max: 45 }), n('cs', 'Lực dính cII', 18, 'kPa', { z: 1 }), n('g1', 'γ đất trên đáy móng', 18, 'kN/m³'), n('g2', 'γ đất dưới đáy móng', 18.5, 'kN/m³'), n('m1', 'Hệ số m1', 1.1), n('m2', 'Hệ số m2', 1), n('ktc', 'Hệ số ktc', 1), n('Su', 'Lún giới hạn', 8, 'cm')], 'm1, m2 tra Bảng 15; ktc = 1,0 khi có thí nghiệm trực tiếp, 1,1 khi tra bảng. Dưới mực nước ngầm dùng γ đẩy nổi.'],
      ['Các lớp đất từ đáy móng xuống', [{ id: 'layers', table: 1, w: 1, l: '', cols: [['t', 'Dày, m'], ['g', 'γ, kN/m³'], ['E', 'E, MPa']], d: [['4', '18.5', '12'], ['8', '19', '18']] }]],
      ['Vật liệu và cốt thép', [{ ...conc, d: 'B20' }, gb, { ...steel('steel', 'Cốt thép', 'CB300-V'), w: 1 }, dia('d1', 'Thép theo l', 16), n('s1', 'Bước', 150, 'mm'), dia('d2', 'Thép theo b', 12), n('s2', 'Bước', 150, 'mm')]]] },
    { id: 'coc', t: 'Cọc', h: 'Cọc và đài cọc', lead: 'Sức chịu tải theo SPT, theo vật liệu và tải lên từng cọc. TCVN 10304.', calc: KC.pile, draw: DRAW.pile, g: [
      ['Cọc', [sel('meth', 'Loại cọc và công thức', 'd14', Object.entries(KC.PILE).map(([k, v]) => [k, v.t]), { w: 1 }), sel('shape', 'Tiết diện', 'sq', [['sq', 'Vuông'], ['ci', 'Tròn']]), n('D', 'Cạnh hoặc đường kính', 300, 'mm'), n('L', 'Chiều dài trong đất', 18, 'm'), n('top', 'Độ sâu đáy đài', 1.5, 'm')]],
      ['Địa chất từ mặt đất', [{ id: 'layers', table: 1, w: 1, l: '', cols: [['name', 'Lớp', 'txt'], ['type', 'Loại', [['c', 'Dính'], ['s', 'Rời']]], ['t', 'Dày, m'], ['N', 'N', 'z'], ['cu', 'cu, kPa', 'z'], ['g', 'γ, kN/m³']],
        d: [['Đất lấp', 's', '1.5', '3', '0', '17'], ['Sét dẻo mềm', 'c', '7', '4', '0', '8'], ['Sét pha', 'c', '6', '14', '0', '9'], ['Cát chặt vừa', 's', '12', '28', '0', '10']] }], 'N là chỉ số SPT. cu = 0 thì lấy 6,25N. Dưới mực nước ngầm dùng γ đẩy nổi.'],
      ['Hệ số sức kháng', [n('kb', 'Mũi, đất rời: qb = k·N', 300), n('kc', 'Mũi, đất dính: qb = k·cu', 9), n('fs', 'Thân, đất rời: f = k·N', 3.33), n('fc', 'Thân, đất dính: f = k·cu', 1), n('gk', 'Hệ số tin cậy đất γk', 1.75, '', { if: s => !s.meth.endsWith('25') }), n('g0', 'Hệ số điều kiện γ0', 1.15, '', { if: s => !s.meth.endsWith('25') }), n('gn', 'Hệ số tầm quan trọng γn', 1.15), n('nv', 'Hệ số vượt tải trung bình', 1.15, '', { if: s => s.meth.endsWith('25') })], 'Bản 2014: γk = 1,75 (1–5 cọc); 1,65 (6–10); 1,55 (11–20); 1,4 (≥ 21). γ0 = 1 cho cọc đơn, 1,15 cho móng nhiều cọc. Bản 2025: Rd = 2/3·Ru với tải tính toán và Ru/3 với tải tiêu chuẩn.'],
      ['Vật liệu cọc', [conc, steel(), n('nb', 'Số thanh dọc', 4, '', { int: 1 }), dia('db', 'Đường kính', 16), n('phi', 'Hệ số uốn dọc φ', 1, '', { max: 1 }), n('gcb', 'Hệ số điều kiện γcb', 0.85, '', { max: 1, tip: 'Cọc nhồi nhân thêm hệ số thi công 0,7–1,0' })]],
      ['Đài và tải tính toán', [n('nx', 'Số cọc theo x', 2, '', { int: 1, max: 20 }), n('ny', 'Số cọc theo y', 2, '', { int: 1, max: 20 }), n('sx', 'Bước cọc x', 0.9, 'm'), n('sy', 'Bước cọc y', 0.9, 'm'), n('ed', 'Tim cọc biên đến mép đài', 0.3, 'm'), sel('wp', 'Cộng trọng lượng cọc', 'no', [['no', 'Không'], ['yes', 'Có']]), n('N', 'Lực dọc N', 1500, 'kN'), n('Mx', 'Mx (gây uốn theo y)', 40, 'kNm', { s: 1 }), n('My', 'My (gây uốn theo x)', 60, 'kNm', { s: 1 })]],
      ['Tính đài cọc', [sel('cap', 'Kiểm tra đài', 'yes', [['yes', 'Có'], ['no', 'Bỏ qua']], { w: 1 }), ...[n('hd', 'Chiều cao đài', 700, 'mm'), n('ad', 'Khoảng cách a đến thép', 120, 'mm'), n('cx', 'Cột, cạnh theo x', 400, 'mm'), n('cy', 'Cột, cạnh theo y', 400, 'mm'), sel('cconc', 'Bê tông đài', 'B25', CO), steel('csteel', 'Thép đài'), gb, dia('dcx', 'Thép theo x', 16), n('scx', 'Bước', 150, 'mm'), dia('dcy', 'Thép theo y', 16), n('scy', 'Bước', 150, 'mm')].map(x => ({ ...x, if: s => s.cap !== 'no' }))]]] },
    { id: 'lun-coc', t: 'Lún móng cọc', h: 'Độ lún móng cọc', lead: 'Khối móng quy ước, lún xuyên và nén đàn hồi thân cọc. TCVN 10304.', calc: KC.settle, draw: DRAW.settle, g: [
      ['Cọc', [sel('shape', 'Tiết diện', 'sq', [['sq', 'Vuông'], ['ci', 'Tròn']]), n('D', 'Cạnh hoặc đường kính', 300, 'mm'), n('L', 'Chiều dài trong đất', 18, 'm'), n('top', 'Độ sâu đáy đài', 1.5, 'm'), n('nx', 'Số cọc theo x', 2, '', { int: 1, max: 40 }), n('ny', 'Số cọc theo y', 2, '', { int: 1, max: 40 }), n('sx', 'Bước cọc x', 0.9, 'm'), n('sy', 'Bước cọc y', 0.9, 'm'), { ...conc, w: 1 }]],
      ['Tải và giới hạn', [n('N', 'N tiêu chuẩn tại đáy đài, gồm đài', 1300, 'kN'), n('Su', 'Độ lún giới hạn', 10, 'cm'), n('nu', 'Hệ số Poisson đất ν', 0.35, '', { max: 0.49, w: 1 })]],
      ['Địa chất từ mặt đất', [{ id: 'layers', table: 1, w: 1, l: '', cols: [...PG, ['g', 'γ, kN/m³'], ['E', 'E, MPa']], d: [['Đất lấp', '1.5', '17', '5'], ['Sét dẻo mềm', '7', '8', '4'], ['Sét pha', '6', '9', '9'], ['Cát chặt vừa', '20', '10', '20']] }], 'Dưới mực nước ngầm dùng γ đẩy nổi. E là mô đun biến dạng của đất.']] },
    { id: 'coc-ngang', t: 'Cọc chịu tải ngang', h: 'Cọc chịu tải trọng ngang', lead: 'Dầm trên nền đàn hồi với hệ số nền tăng theo độ sâu. TCVN 10304, Phụ lục A.', calc: KC.lateral, draw: DRAW.lateral, wf: 1, g: [
      ['Cọc', [sel('shape', 'Tiết diện', 'sq', [['sq', 'Vuông'], ['ci', 'Tròn']]), n('D', 'Cạnh hoặc đường kính', 300, 'mm'), n('L', 'Chiều dài trong đất', 18, 'm'), n('e0', 'Đoạn tự do trên mặt đất', 0, 'm', { z: 1 }), sel('head', 'Đầu cọc', 'fix', [['fix', 'Ngàm trong đài'], ['free', 'Tự do']]), n('kE', 'Hệ số độ cứng EI', 0.85, '', { max: 1 })]],
      ['Tải tính toán của một cọc', [n('H', 'Lực ngang H', 20, 'kN'), n('M', 'Mô men M, dương khi cùng chiều lật với H', 0, 'kNm', { s: 1, if: s => s.head === 'free' }), n('N', 'N lớn nhất', 420, 'kN'), n('Nmin', 'N nhỏ nhất', 300, 'kN', { s: 1 }), n('yu', 'Chuyển vị cho phép', 10, 'mm'), n('rM', 'Tỉ lệ mô men thường xuyên', 0.5, '', { z: 1, max: 1 })]],
      ['Nhóm cọc', [n('np', 'Số cọc trong nhóm', 4, '', { int: 1 }), n('sa', 'Bước cọc / d', 3), sel('inst', 'Cách hạ', 'd', [['d', 'Đóng, ép'], ['b', 'Khoan nhồi']]), n('q0', 'Áp lực đất tại đầu cọc', 25, 'kPa', { z: 1 })]],
      ['Đất dọc thân cọc, từ đầu cọc xuống', [{ id: 'layers', table: 1, w: 1, l: '', cols: [...PG, ['K', 'K, kN/m⁴'], ['g', 'γ, kN/m³'], ['phi', 'φ, °', 'z'], ['c', 'c, kPa', 'z']], d: [['Sét dẻo mềm', '7', '3000', '8', '12', '10'], ['Sét pha', '6', '5000', '9', '18', '18'], ['Cát chặt vừa', '12', '6000', '10', '30', '2']] }], 'K theo Bảng A.1: sét dẻo chảy 1 350–2 350; dẻo mềm, cát bụi 2 350–4 000; dẻo cứng, cát mịn 4 000–6 000; cứng, cát thô 6 000–10 000 kN/m⁴.'],
      ['Vật liệu và cốt thép', [conc, steel(), n('nb', 'Số thanh dọc', 4, '', { int: 1, min: 4 }), dia('db', 'Đường kính', 16), n('c', 'Lớp bảo vệ đến mép đai', 30, 'mm'), dia('dsw', 'Đai', 6), n('gcb', 'Hệ số điều kiện γcb', 0.85, '', { max: 1, w: 1 })]]] },
    { id: 'vach', t: 'Vách', h: 'Vách bê tông cốt thép', lead: 'Nén uốn, cắt, vùng biên và cấu tạo kháng chấn. TCVN 5574:2018, TCVN 9386.', calc: KC.wall, draw: DRAW.wall, g: [
      ['Kích thước', [n('tw', 'Bề dày vách', 250, 'mm'), n('lw', 'Chiều dài vách', 3000, 'mm'), n('hs', 'Chiều cao tầng', 3.6, 'm'), n('psi', 'Hệ số l0/H ngoài mặt phẳng', 0.8), n('c', 'Lớp bảo vệ đến mép thép ngang', 20, 'mm'), n('lc', 'Chiều dài vùng biên', 500, 'mm')]],
      ['Vật liệu', [{ ...conc, d: 'B30' }, gb, steel(), steel('ssteel', 'Thép ngang', 'CB300-V')]],
      ['Cốt thép', [n('nb', 'Số thanh mỗi vùng biên', 8, '', { int: 1, min: 4, max: 40 }), dia('db', 'Đường kính vùng biên', 20), dia('dv', 'Thép đứng phần bụng', 12), n('sv', 'Bước', 200, 'mm'), dia('dh', 'Thép ngang', 10), n('sh', 'Bước', 200, 'mm')], 'Số thanh vùng biên xếp thành hai hàng theo hai mặt vách.'],
      ['Kháng chấn', [sel('eq', 'Kiểm tra cấu tạo', 'yes', [['yes', 'Có'], ['no', 'Bỏ qua']]), n('Hw', 'Tổng chiều cao vách', 36, 'm', { if: s => s.eq === 'yes' }), n('ns', 'Số tầng', 10, '', { int: 1, w: 1, if: s => s.eq === 'yes' })]],
      ['Tổ hợp nội lực tính toán', [{ id: 'combos', l: 'Mỗi dòng: N  M  Q (kN, kNm, kN). Nén mang dấu dương.', keys: ['N', 'M', 'Q'], area: 1, w: 1, d: '4900 2600 620\n3800 3900 780' }]]] },
    { id: 'noi-luc', t: 'Dầm liên tục', h: 'Nội lực dầm liên tục', lead: 'Biểu đồ bao mô men, lực cắt với hoạt tải chất từng nhịp.', calc: KC.contBeam, draw: DRAW.cont, g: [
      ['Các nhịp, tải tiêu chuẩn', [{ id: 'spans', table: 1, w: 1, l: '', max: 10, cols: [['L', 'L, m'], ['g', 'g, kN/m', 'z'], ['p', 'p, kN/m', 'z'], ['Pg', 'Pg, kN', 'z'], ['Pp', 'Pp, kN', 'z'], ['a', 'a, m', 'z']], d: [['5.4', '18', '9', '0', '0', '0'], ['6', '18', '9', '25', '12', '3'], ['5.4', '18', '9', '0', '0', '0']] }], 'g, p phân bố đều; Pg, Pp là lực tập trung tĩnh và hoạt tải, cách gối trái đoạn a.'],
      ['Liên kết và hệ số', [sel('left', 'Đầu trái', 'pin', END), sel('right', 'Đầu phải', 'pin', END), n('gg', 'Hệ số tĩnh tải', 1.1), n('gp', 'Hệ số hoạt tải', 1.3)]],
      ['Tiết diện', [n('b', 'b', 250, 'mm'), n('h', 'h', 500, 'mm'), { ...conc, w: 1 }]]] },
    { id: 'gio', t: 'Gió', h: 'Tải trọng gió lên nhà', lead: 'Lực gió theo tầng cho nhà mặt bằng chữ nhật. TCVN 2737:2023.', calc: KC.wind, draw: DRAW.wind, g: [
      ['Địa điểm', [sel('zone', 'Vùng áp lực gió', 'II', Object.entries(KC.ZONE).map(([k, v]) => [k, `${k} (${v} daN/m²)`])), sel('terr', 'Dạng địa hình', 'B', [['A', 'A, trống trải'], ['B', 'B, ít che chắn'], ['C', 'C, che chắn mạnh']])]],
      ['Công trình', [n('b', 'Bề rộng đón gió', 20, 'm'), n('d', 'Chiều sâu nhà theo hướng gió', 15, 'm'), n('n', 'Số tầng', 9, '', { int: 1, max: 80 }), n('h1', 'Chiều cao tầng 1', 4.5, 'm'), n('ht', 'Chiều cao tầng trên', 3.4, 'm'), n('T1', 'Chu kỳ riêng T1', 0.9, 's'), sel('mat', 'Kết cấu', 'rc', [['rc', 'Bê tông cốt thép'], ['st', 'Thép']])]],
      ['Hệ số', [sel('aero', 'Hệ số khí động', 'auto', [['auto', 'Bảng F.4 theo H/d'], ['man', 'Nhập tay']], { w: 1 }), n('cd', 'Đón gió', 0.8, '', { if: s => s.aero === 'man' }), n('ch', 'Khuất gió', 0.5, '', { z: 1, if: s => s.aero === 'man' }), n('V50', 'V 3 s, 50 năm (0: ước theo W0)', 0, 'm/s', { z: 1 }), n('gf', 'Gf nhập tay (0: tự tính)', 0, '', { z: 1 })], 'Gf = 0,85 khi T1 ≤ 1 s; ngoài ra tính theo công thức (13) với thành phần cộng hưởng, cần V 3 s, 50 năm của địa phương (QCVN 02).']] },
    { id: 'dong-dat', t: 'Động đất', h: 'Tải trọng động đất', lead: 'Phổ thiết kế và lực tĩnh ngang tương đương theo tầng. TCVN 9386.', calc: KC.seismic, draw: DRAW.seismic, g: [
      ['Địa điểm', [sel('prov', 'Tỉnh, thành (địa danh cũ)', '', [['', 'Nhập tay'], ...AGR.map(p => [p[0], p[0]])]), sel('dist', 'Quận, huyện', '', s => { const p = AGR.find(q => q[0] === s.prov); return p ? p[1].map(q => [q[0], q[0]]) : [['', '–']]; }), n('agR', 'Đỉnh gia tốc nền agR', 0.0747, 'g', { max: 1 }), sel('spec', 'Dạng phổ', '2', [['1', 'Phổ loại 1'], ['2', 'Phổ loại 2']])], 'agR theo Phụ lục H, TCVN 9386:2012. Phổ loại 1: miền Bắc, miền Trung đến Phú Yên, Gia Lai, Kon Tum; loại 2: từ Đắk Lắk, Khánh Hòa trở vào Nam. Đối chiếu QCVN 02 hiện hành.'],
      ['Nền và công trình', [sel('soil', 'Loại nền', 'C', [['A', 'A, đá'], ['B', 'B, rất chặt, cứng'], ['C', 'C, chặt vừa'], ['D', 'D, rời, mềm'], ['E', 'E, lớp mềm trên nền cứng']]), n('gI', 'Hệ số tầm quan trọng γI', 1), n('q', 'Hệ số ứng xử q', 3.9), sel('ct', 'Kết cấu, Ct', '0.075', [['0.075', 'Khung bê tông, 0,075'], ['0.085', 'Khung thép, 0,085'], ['0.05', 'Vách và loại khác, 0,050']], { num: 1 }), n('T1', 'T1 nhập tay (0: tự tính)', 0, 's', { z: 1 }), n('psi', 'Hệ số hoạt tải ψE = φψ2', 0.24, '', { z: 1, max: 1 })], 'q khung nhiều tầng nhiều nhịp, dẻo trung bình 3,9; tường 3,0; không đều theo mặt đứng nhân 0,8. ψ2: nhà ở, văn phòng 0,3; hội họp, thương mại 0,6; kho 0,8. φ: mái 1,0; các tầng 0,8 hoặc 0,5.'],
      ['Các tầng từ dưới lên, tải tiêu chuẩn', [{ id: 'levels', table: 1, w: 1, l: '', max: 80, cols: [['h', 'Cao tầng, m'], ['G', 'Tĩnh tải, kN'], ['Q', 'Hoạt tải, kN', 'z']], d: [['4', '6500', '1500'], ...Array(6).fill(['3.6', '6000', '1500']), ['3.3', '5000', '400']] }]]] },
    { id: 'to-hop', t: 'Tổ hợp nội lực', h: 'Tổ hợp nội lực', lead: 'Tự lập mọi tổ hợp cơ bản và động đất từ nội lực tiêu chuẩn của từng trường hợp tải. TCVN 2737:2023.', calc: KC.combine, draw: null, wf: 1, g: [
      ['Nội lực tiêu chuẩn từng trường hợp tải', [{ id: 'cases', table: 1, w: 1, l: '', max: 12, cols: [['name', 'Tên', 'txt'], ['type', 'Loại', Object.entries(KC.CASE)], ['N', 'N, kN', 's'], ['Mx', 'Mx, kNm', 's'], ['My', 'My, kNm', 's'], ['Q', 'Q, kN', 's'], ['gf', 'γf']],
        d: [['TT', 'G', '1250', '35', '12', '20', '1.1'], ['HT', 'Q', '320', '14', '6', '8', '1.3'], ['GX', 'W', '60', '95', '4', '42', '2.1'], ['GY', 'W', '45', '6', '70', '5', '2.1'], ['EX', 'E', '70', '110', '8', '48', '1'], ['EY', 'E', '50', '9', '85', '6', '1']] }], 'Nén mang dấu dương. γf: bê tông 1,1; hoàn thiện 1,2–1,3; hoạt tải 1,3 (< 2 kN/m²) hoặc 1,2; gió 2,1. Dài hạn: thiết bị, kho, phần dài hạn của hoạt tải.'],
      ['Tuỳ chọn', [n('gn', 'Hệ số tầm quan trọng γn', 1), n('psi2', 'ψ2 trong tổ hợp động đất', 0.3, '', { z: 1, max: 1 }), sel('sign', 'Gió, động đất đổi chiều', 'yes', [['yes', 'Có, ±'], ['no', 'Không']]), sel('fav', 'Tĩnh tải có lợi γf = 0,9', 'yes', [['yes', 'Có xét'], ['no', 'Không']])]]] },
    { id: 'dam-thep', t: 'Dầm thép', h: 'Dầm thép chữ I', lead: 'Bền, ổn định tổng thể, ổn định cục bộ và độ võng. TCVN 5575:2024.', calc: KC.steelBeam, draw: DRAW.isec, g: [
      secI('400x200x8x13'), steelMat,
      ['Nội lực tính toán', [n('M', 'Mô men M', 180, 'kNm', { z: 1 }), n('Q', 'Lực cắt Q', 120, 'kN', { z: 1 })]],
      ['Nhịp, giằng cánh nén', [n('L', 'Nhịp L', 6, 'm'), sel('sch', 'Sơ đồ', 'ss', [['ss', 'Đơn giản'], ['ct', 'Công xôn']]), sel('brace', 'Giằng cánh nén', '1', [['full', 'Sàn cứng liên tục'], ['0', 'Không giằng trong nhịp'], ['1', 'Một điểm giữa nhịp'], ['2', 'Từ hai điểm trở lên']], { w: 1 }), n('lef', 'Khoảng cách giằng', 2, 'm', { if: s => s.brace === '2' }), sel('load', 'Dạng tải', 'q', [['q', 'Phân bố đều'], ['P', 'Tập trung giữa nhịp']], { if: s => s.brace !== 'full' }), sel('at', 'Tải đặt ở', 'top', [['top', 'Cánh nén'], ['bot', 'Cánh kéo']], { if: s => s.brace !== 'full' })]],
      ['Độ võng, tải tiêu chuẩn', [n('qn', 'Tải phân bố', 25, 'kN/m', { z: 1 }), n('Pn', 'Tải tập trung', 0, 'kN', { z: 1 }), n('fu', 'Giới hạn L/', 250, '', { w: 1 })]]] },
    { id: 'cot-thep', t: 'Cột thép', h: 'Cột thép nén uốn', lead: 'Bền, ổn định trong và ngoài mặt phẳng uốn, ổn định cục bộ. TCVN 5575:2024.', calc: KC.steelCol, draw: DRAW.isec, g: [
      secI('390x300x10x16'), steelMat,
      ['Nội lực tính toán', [n('N', 'Lực nén N', 900, 'kN'), n('M', 'Mô men Mx', 160, 'kNm', { z: 1 }), n('kM', 'M phần ba giữa / Mmax', 1, '', { max: 1, w: 1 })]],
      ['Chiều dài tính toán', [n('L', 'Chiều dài cột', 5, 'm'), n('mx', 'Hệ số μx trong mặt phẳng', 1.2), n('ly', 'ly ngoài mặt phẳng', 2.5, 'm', { w: 1 })]]] },
    { id: 'lien-ket', t: 'Liên kết', h: 'Liên kết bu lông và đường hàn', lead: 'Bu lông chịu cắt, mặt bích chịu mô men, đường hàn góc. TCVN 5575:2024.', calc: KC.joint, draw: DRAW.joint, g: [
      ['Loại liên kết', [sel('kind', 'Kiểm tra', 'end', [['end', 'Mặt bích: mô men, kéo, cắt'], ['cut', 'Bu lông chịu cắt, bản mã'], ['weld', 'Đường hàn góc']], { w: 1 })]],
      ['Nội lực tính toán', [n('M', 'Mô men M', 60, 'kNm', { z: 1 }), n('Q', 'Lực cắt Q', 80, 'kN', { z: 1 }), n('N', 'Lực kéo N', 0, 'kN', { z: 1, w: 1 })]],
      ['Thép cơ bản', [sel('grade', 'Mác thép', 'SS400', GR), n('t', 'Tổng bản dày cùng phía / bản 1', 16, 'mm'), n('t2', 'Bản 2', 12, 'mm', { if: s => s.kind === 'weld' }), n('gc', 'Hệ số γc', 1)]],
      ['Bu lông', [sel('cls', 'Cấp độ bền', '8.8', Object.keys(KC.BOLT)), sel('d', 'Đường kính', '20', Object.keys(KC.AB).map(k => [k, 'M' + k]), { num: 1 }), n('nx', 'Số cột', 2, '', { int: 1, max: 10 }), n('ny', 'Số hàng', 4, '', { int: 1, max: 20 }), n('sx', 'Bước ngang', 100, 'mm'), n('sy', 'Bước đứng', 110, 'mm'), n('e', 'Khoảng cách đến mép', 45, 'mm'), n('ns', 'Số mặt cắt', 1, '', { int: 1, max: 2 })].map(x => ({ ...x, if: s => s.kind !== 'weld' }))],
      ['Đường hàn', [sel('we', 'Que hàn', 'E42 (N42)', Object.keys(KC.WELD)), sel('auto', 'Phương pháp', 'no', [['no', 'Hàn tay'], ['yes', 'Tự động']]), n('kf', 'Chiều cao hàn kf', 8, 'mm'), n('lw', 'Chiều dài mỗi đường', 250, 'mm'), sel('sides', 'Số đường hàn', '2', [['1', '1'], ['2', '2']], { num: 1, w: 1 })].map(x => ({ ...x, if: s => s.kind === 'weld' }))]] },
    { id: 'ban-ve', t: 'Bản vẽ', h: 'Bản vẽ', lead: '', page: 1 },
    { id: 'neo-noi', t: 'Neo, nối thép', h: 'Neo và nối chồng cốt thép', lead: 'Chiều dài neo, nối cho thanh chịu kéo và chịu nén. TCVN 5574:2018.', calc: KC.anchorage, draw: DRAW.anchorage, g: [
      ['Số liệu', [conc, steel('steel', 'Cốt thép'), dia('d', 'Đường kính', 20), n('pct', 'Tỉ lệ nối tại một tiết diện', 50, '%', { max: 100 }), n('k', 'Tỉ số As tính / As đặt', 1, '', { max: 1, w: 1 })]]] },
    { id: 'tra-bang', t: 'Tra bảng', h: 'Bảng tra', lead: 'Cốt thép, vật liệu, thép hình và hoạt tải tiêu chuẩn.', view: lookup },
    { id: 'tong-hop', t: 'Hồ sơ tính toán', h: 'Hồ sơ tính toán', lead: 'Các cấu kiện đã lưu trên trình duyệt này, xuất thành thuyết minh Word.', view: summary }
  ];

  /* ---------- trạng thái ---------- */
  let S = { v: {}, saved: [], prj: {} };
  const ops = (x, s) => typeof x.op === 'function' ? x.op(s) : x.op, vis = (m, s) => m.g.map(([t, fs, tip]) => [t, fs.filter(x => !x.if || x.if(s)), tip]).filter(g => g[1].length);
  const vn = d => Array.isArray(d) ? d.map(vn) : d.replace(/(\d)\.(\d)/g, '$1,$2');
  const defs = m => Object.fromEntries((m.g || []).flatMap(g => g[1]).map(x => [x.id, x.op ? x.d : vn(x.d)]));
  const load = d => { if (d && typeof d === 'object') S = { v: d.v || {}, saved: Array.isArray(d.saved) ? d.saved : [], prj: d.prj || {} }; for (const m of MODS) S.v[m.id] = { ...defs(m), ...(S.v[m.id] || {}) }; };
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(S)); } catch { } };
  const num = v => { const t = String(v).trim().replace(/\s/g, ''); return t === '' ? NaN : Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); };
  const valid = (x, o) => Number.isFinite(x) && (o.s || (o.z ? x >= 0 : x > 0)) && !(o.max != null && x > o.max) && !(o.min != null && x < o.min) && !(o.int && !Number.isInteger(x));

  function read(m, s = S.v[m.id]) {
    const i = {}, bad = []; if (s.prof && s.prof !== 'man') s = { ...s, make: 'r', ...Object.fromEntries(['h', 'b', 'tw', 'tf'].map((k, j) => [k, String(KC.PROF[s.prof][j])])) };
    for (const x of m.g.flatMap(g => g[1])) {
      const hid = x.if && !x.if(s), v = s[x.id];
      if (x.op) i[x.id] = x.num ? Number(v) : v;
      else if (x.area) {
        const K = x.keys || ['N', 'Mx', 'My']; i[x.id] = String(v).split('\n').map(l => l.trim()).filter(Boolean).slice(0, 200).map(l => { const q = l.split(/[\s;]+/).map(num); return Object.fromEntries(K.map((k, j) => [k, q[j] ?? 0])); });
        if (!i[x.id].length || i[x.id].some(c => K.some(k => !Number.isFinite(c[k])) || K.every(k => !c[k]))) bad.push([x.id, `Tổ hợp nội lực: mỗi dòng cần ba số ${K.join(' ')} cách nhau bằng dấu cách hoặc tab`]);
      } else if (x.table) {
        i[x.id] = v.map((r, k) => Object.fromEntries(x.cols.map((c, j) => {
          if (c[2] === 'txt' || Array.isArray(c[2])) return [c[0], r[j]];
          const q = num(r[j]); if (!valid(q, { z: c[2] === 'z', s: c[2] === 's' })) bad.push([`${x.id}-${k}-${j}`, `Dòng ${k + 1}, cột ${c[1]}`]); return [c[0], q];
        })));
      } else { i[x.id] = num(v); if (hid) { if (!Number.isFinite(i[x.id])) i[x.id] = num(x.d); } else if (!valid(i[x.id], x)) bad.push([x.id, x.l + (x.int ? ' (số nguyên)' : '') + (x.min != null ? ` ≥ ${x.min}` : '') + (x.max != null ? ` ≤ ${f(x.max)}` : '')]); }
    }
    return { i, bad };
  }

  /* ---------- khung ---------- */
  const P = d => `<path d="${d}"/>`, O = (...a) => a.map(([x, y, r = 1]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`).join('');
  const ICON = {
    'so-bo': P('M3 11l9-8 9 8M5 9.5V21h14V9.5M5 15h14M12 9v12'),
    dam: P('M2 7h20v5H2zM5 12l-2.5 5h5zM19 12l-2.5 5h5z'), cot: P('M4 4h16v16H4z') + O([8, 8], [16, 8], [8, 16], [16, 16]), san: P('M2 10l10-5 10 5-10 5zM2 10v4l10 5 10-5v-4'), vach: P('M6 2h12v20H6zM10 2v20M14 2v20M6 8h12M6 15h12'),
    'noi-luc': P('M2 9h20M2 9c3 9 7 9 10 0 3 9 7 9 10 0'), 'neo-noi': P('M2 10h13M9 14h13M5 7v6M19 11v6'), mong: P('M9.5 2v9L3 15v5h18v-5l-6.5-4V2'), coc: P('M9.5 2v5M14.5 2v5M3 7h18v5H3zM6.5 12v10M12 12v10M17.5 12v10'),
    'lun-coc': P('M5 3h14v4H5zM8 7v7M16 7v7M2 16c6 0 6 5 10 5s4-5 10-5'), 'coc-ngang': P('M2 6h7M6.5 3.5L9 6 6.5 8.5M13 4c1 6 4 9 4 18M17 4v3M17 10v3'), 'dam-thep': P('M4 4h16v3h-6v10h6v3H4v-3h6V7H4z'), 'cot-thep': P('M8 2v16M16 2v16M8 10h8M3 18h18v4H3z'),
    'lien-ket': P('M5 3h14v18H5z') + O([9, 7], [15, 7], [9, 12], [15, 12], [9, 17], [15, 17]), gio: P('M2 9h12a3 3 0 1 0-3-3M2 13h17a3 3 0 1 1-3 3M2 17h8'), 'dong-dat': P('M2 12h4l2-6 3 13 3-11 2 4h6'), 'to-hop': P('M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM17 13v8M13 17h8'),
    'ban-ve': P('M4 2h11l5 5v15H4zM15 2v5h5M8 12h8M8 16h8'), 'tong-hop': P('M2 5h7l2 3h11v12H2zM6 13h12'), 'tra-bang': P('M3 4h18v16H3zM3 9h18M9 4v16')
  };
  let tk, cur = MODS[0], selCombo = null, last = null; const lastOf = {};
  function field(x, s) {
    if (x.if && !x.if(s)) return '';
    const id = `${cur.id}-${x.id}`, tip = x.tip ? `<small>${x.tip}</small>` : '';
    if (x.table) return `<div class="w"><div class="scroll"><table class="tin"><thead><tr>${x.cols.map(c => `<th>${c[1]}</th>`).join('')}<th></th></tr></thead><tbody>${s[x.id].map((r, k) => `<tr>${x.cols.map((c, j) => {
      const q = `id="${id}-${k}-${j}" data-t="${x.id}" data-r="${k}" data-c="${j}" aria-label="${c[1]}, dòng ${k + 1}"`;
      return `<td>${Array.isArray(c[2]) ? `<select ${q}>${c[2].map(o => `<option value="${o[0]}"${o[0] === r[j] ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>` : `<input ${q} ${c[2] === 'txt' ? 'class="txt"' : 'inputmode="' + (c[2] === 's' ? 'text' : 'decimal') + '"'} value="${esc(r[j])}">`}</td>`;
    }).join('')}<td><button type="button" class="x" data-del="${x.id}" data-r="${k}" aria-label="Xoá dòng ${k + 1}"${s[x.id].length < 2 ? ' disabled' : ''}>✕</button></td></tr>`).join('')}</tbody></table></div><button type="button" data-add="${x.id}" style="margin-top:8px">Thêm dòng</button></div>`;
    const c = x.op ? `<select id="${id}" data-f="${x.id}">${ops(x, s).map(o => `<option value="${o[0]}"${o[0] === String(s[x.id]) ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>`
      : x.area ? `<textarea id="${id}" data-f="${x.id}" spellcheck="false">${esc(s[x.id])}</textarea>` : `<input id="${id}" data-f="${x.id}" inputmode="${x.s ? 'text' : 'decimal'}" autocomplete="off" value="${esc(s[x.id])}">`;
    return `<label${x.w ? ' class="w"' : ''} for="${id}">${x.l}<div class="in">${c}${x.u ? `<span>${x.u}</span>` : ''}</div>${tip}</label>`;
  }
  const form = () => vis(cur, S.v[cur.id]).map(([t, fs, tip]) => `<fieldset><legend>${t}</legend><div class="grid">${fs.map(x => field(x, S.v[cur.id])).join('')}</div>${tip ? `<small style="margin-top:8px">${tip}</small>` : ''}</fieldset>`).join('');

  function show() {
    const G = GROUP.find(g => g[1].includes(cur.id)); lastOf[G[0]] = cur.id;
    $('#nav').innerHTML = GROUP.map(g => `<a href="#${lastOf[g[0]] || g[1][0]}"${g === G ? ' aria-current="true"' : ''}>${g[0]}</a>`).join('');
    $('#sub').innerHTML = G[1].length > 1 ? G[1].map(id => MODS.find(m => m.id === id)).map(m => `<a href="#${m.id}"${m === cur ? ' aria-current="page"' : ''}>${m.t}</a>`).join('') : '';
    $('#side').innerHTML = GROUP.map(([g, ids]) => `<div><p>${g}</p>${ids.map(id => MODS.find(m => m.id === id)).map(m => `<a href="#${m.id}" title="${m.t}"${m === cur ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[m.id]}</svg><span>${m.t}</span></a>`).join('')}</div>`).join('');
    $('#main').className = cur.page || cur.view ? 'page' : '';
    for (const nv of [$('#nav'), $('#sub')]) { const a = $('[aria-current]', nv); if (a) nv.scrollLeft = a.offsetLeft - nv.clientWidth / 3; }
    selCombo = null;
    window.BANVE.unmount(); if (cur.page) { $('#main').innerHTML = ''; window.BANVE.mount($('#main'), API); return; }
    if (cur.view) { $('#main').innerHTML = `<h2>${cur.h}</h2><p class="lead">${cur.lead}</p>` + cur.view(); return; }
    $('#main').innerHTML = `<div class="cols${cur.wf ? ' wf' : ''}"><form class="form" autocomplete="off"><h2>${cur.h}</h2><p class="lead">${cur.lead}</p><div id="fs">${form()}</div><button type="button" class="reset" data-a="reset">Về số liệu mẫu</button></form><section id="out" aria-label="Kết quả"></section></div><a class="mini" id="mini" href="#out"></a>`;
    if (cur.first) { $('#out').innerHTML = '<div class="sheet"><div class="verdict"><div class="vh"><strong>Đang tính nội lực…</strong></div></div></div>'; mini('Đang tính…', ''); clearTimeout(tk); tk = setTimeout(calc, 30); } else calc();
  }
  function calc() {
    const { i, bad } = read(cur), o = $('#out');
    document.querySelectorAll('.bad').forEach(e => e.classList.remove('bad'));
    if (cur.id === 'cot' || cur.id === 'vach') i.sel = selCombo;
    if (bad.length) {
      bad.forEach(([id]) => { const e = document.getElementById(`${cur.id}-${id}`); (e?.closest('.in') || e)?.classList.add('bad'); });
      o.innerHTML = `<div class="err"><h3>Số liệu chưa hợp lệ</h3>${bad.map(b => esc(b[1])).join('<br>')}</div>`; last = null; mini('Kiểm tra số liệu', '', true); return;
    }
    let R; try { R = cur.calc(i); } catch (e) { console.error(e); o.innerHTML = '<div class="err"><h3>Không tính được</h3>Số liệu tạo ra trường hợp ngoài phạm vi, hãy kiểm tra lại kích thước và tải trọng.</div>'; last = null; mini('Không tính được', '', true); return; }
    last = { R, i }; render(R, i);
  }
  const pct = r => !Number.isFinite(r) || r >= 9.99 ? '> 9' : f(r, 2);
  function mini(a, b, bad) { const m = $('#mini'); m.className = 'mini' + (bad ? ' fail' : ''); m.innerHTML = `<span>${a}</span><span>${b}</span>`; }
  const bar = r => Math.min(100, (Number.isFinite(r) ? r : 1.25) * 80); // thang 0–1,25, vạch giới hạn ở 80 %

  function render(R, i) {
    const w = R.checks.reduce((m, c) => !m || c.ratio > m.ratio ? c : m, null), hasDraw = cur.draw && Object.keys(R.out).length > 0;
    const inf = R.info || (cur.id === 'noi-luc' && R.ok), kv = t => { const m = t.match(/^([^:=]{1,24}):\s*(.+)$/) || t.match(/^((?:[^=,]|,(?=\S))*?)\s*=\s*(.+)$/) || t.match(/^([^\d]*?)\s*([-−]?Ø?\d.*)$/) || [0, '', t]; return `<div><dt>${m[1] ? esc(m[1]) : 'Bố trí'}</dt><dd>${esc(m[2])}</dd></div>`; };
    const key = (R.sum || []).slice(inf ? 1 : 0), head = `<div class="verdict">${inf ? `<div class="vh"><b>${esc(R.sum[0].replace(/^\D*/, ''))}</b><strong>${esc(R.sum[0].replace(/\s*\d.*$/, ''))}</strong></div>`
      : `<div class="vh"><b>${R.ok ? 'Đạt' : 'Không đạt'}</b><strong>Hệ số sử dụng lớn nhất ${pct(R.ratio)} (${esc(w.name.toLowerCase())})</strong></div><div class="gauge"><i style="width:${bar(R.ratio)}%"></i><span>giới hạn</span></div>`}</div>`;
    $('#out').innerHTML = `<div class="print-in"><h2>${cur.h}</h2>${printIn()}</div><div class="sheet${R.ok || inf ? '' : ' fail'}">${head}${hasDraw ? `<div class="draw">${cur.draw(i, R)}</div>` : ''}${key.length ? `<dl class="key">${key.map(kv).join('')}</dl>` : ''}</div><div class="below" id="below">
      ${R.ok || inf || !R.checks.length ? '' : '<div id="fix"><h3>Cách sửa cho đạt</h3><p class="lead">Đang thử các phương án…</p></div>'}
      ${R.warns.length ? `<ul class="warn">${R.warns.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
      <div class="acts">${R.info ? '' : `<div class="in"><input id="mname" aria-label="Tên cấu kiện" placeholder="Tên, ví dụ ${{ 'so-bo': 'Nhà A', dam: 'D1', cot: 'C1', san: 'S1', mong: 'M1', coc: 'ĐC1', vach: 'V1', 'dam-thep': 'DT1', 'cot-thep': 'CT1', 'lien-ket': 'LK1' }[cur.id] || 'CK1'}" maxlength="40"></div><button type="button" class="pri" data-a="save">Lưu vào tổng hợp</button>`}
      ${cur.id === 'noi-luc' && R.out.tb ? '<button type="button" data-a="tobeam">Tính thép nhịp ở mục Dầm</button><button type="button" data-a="tosup">Tính thép gối ở mục Dầm</button>' : ''}
      ${cur.id === 'to-hop' ? '<button type="button" class="pri" data-a="tocol">Đưa tổ hợp sang mục Cột</button><button type="button" data-a="todam">Đưa M, Q sang mục Dầm</button>' : ''}
      ${['cot', 'dam-thep', 'cot-thep'].includes(cur.id) ? `<button type="button" data-a="fit">${cur.id === 'cot' ? 'Tìm đường kính nhỏ nhất đạt' : 'Tìm thép hình nhẹ nhất đạt'}</button>` : ''}
      ${cur.first ? '<button type="button" data-a="saveall">Lưu từng cấu kiện vào tổng hợp</button>' : ''}
      ${['lun-coc', 'coc-ngang'].includes(cur.id) ? '<button type="button" data-a="frompile">Lấy kích thước từ mục Cọc</button>' : ''}
      <button type="button" data-a="word">Tải Word</button><button type="button" data-a="copy">Chép thuyết minh</button>${self === top ? '<button type="button" data-a="print">In</button>' : ''}</div>
      ${cur.first ? extra(R, i) : ''}${R.checks.length ? `<h3>Các điều kiện kiểm tra</h3><div class="lim" aria-hidden="true"><span><i>giới hạn 1</i></span></div><ul class="chk">${R.checks.map(c => `<li class="${c.ok ? '' : 'no'}${c === w ? ' top1' : ''}"><span class="n">${esc(c.name)}</span><span class="bar"><i style="width:${bar(c.ratio)}%"></i></span><span class="v">${pct(c.ratio)}</span><span class="d">${c.detail}</span></li>`).join('')}</ul>` : ''}
      ${cur.first ? '' : extra(R, i)}<h3>Thuyết minh tính toán</h3><div class="steps">${steps(R).split('<h4>').filter(Boolean).map((t, k) => `<section>${k || steps(R).startsWith('<h4>') ? '<h4>' : ''}${t}</section>`).join('')}</div></div>`;
    clearTimeout(tf); run++; if ($('#fix')) tf = setTimeout(showFix, 250, run);
    mini(R.info || (cur.id === 'noi-luc' && R.ok) ? esc(R.sum[0]) : `${R.ok ? 'Đạt' : 'Không đạt'}, hệ số ${pct(R.ratio)}`, 'Xem kết quả', !R.ok);
  }
  /* ---------- gợi ý sửa khi không đạt ----------
     Mỗi cách là một thay đổi nhỏ nhất đã tính lại toàn bộ mục và thấy đạt. */
  const DL = [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32], seq = (a, st, k) => Array.from({ length: k }, (_, j) => Math.round((Math.floor(a / st + 1e-9) + 1 + j) * st * 1000) / 1000);
  const inc = (id, t, st, k, u = 'mm') => ({ id, t: `Tăng ${t}`, u, v: x => seq(num(x), st, k) }), dec = (id, t, st, lo) => ({ id, t: `Giảm ${t}`, u: 'mm', v: x => { const L = []; for (let q = Math.ceil(num(x) / st - 1e-9) * st - st; q >= lo; q -= st) L.push(q); return L; } });
  const up = (id, t, L, pre = '') => ({ id, t, pre, v: x => { const k = L.map(String).indexOf(String(x)); return k < 0 ? [] : L.slice(k + 1); } }), big = (id, t) => up(id, `Tăng ${t}`, DL, 'Ø'), mat = (id = 'conc') => up(id, id === 'cconc' ? 'Nâng cấp bê tông đài' : 'Nâng cấp bê tông', CO.slice(0, CO.indexOf('B45') + 1)), stl = (id = 'steel') => up(id, 'Đổi mác thép', id === 'steel' ? ['CB240-T', 'CB300-T', 'CB300-V', 'CB400-V', 'CB500-V'] : ['CB240-T', 'CB300-V', 'CB400-V']);
  const prof = { id: 'prof', t: 'Đổi thép hình', v: x => { const w = k => KC.iSec(...KC.PROF[k]).A, L = Object.keys(KC.PROF).sort((a, b) => w(a) - w(b)); return x === 'man' ? L : L.filter(k => w(k) > w(x)); } };
  const WAYS = {
    'so-bo': [{ id: 'size', t: 'Để web tự chọn tiết diện', v: x => x === 'man' ? ['auto'] : [] }, { id: 'dp', t: 'Thêm dầm phụ', v: x => x === 'no' ? ['yes'] : [] }, { id: 'found', t: 'Đổi loại móng', v: x => x === 'don' ? ['coc'] : [] }, mat()],
    dam: [inc('n1', 'số thanh lớp 1', 1, 6, 'thanh'), big('d1', 'đường kính lớp 1'), { id: 'n2', t: 'Đặt thép lớp 2', u: 'thanh', v: x => [2, 3, 4, 5].filter(q => q > num(x)) }, dec('s', 'bước đai', 10, 70), big('dsw', 'đường kính đai'), inc('h', 'chiều cao h', 50, 14), inc('b', 'bề rộng b', 50, 6), mat()],
    cot: [big('d', 'đường kính thép dọc'), inc('ny', 'số thanh cạnh h', 1, 5, 'thanh'), inc('nx', 'số thanh cạnh b', 1, 5, 'thanh'), inc('nb', 'số thanh', 1, 10, 'thanh'), dec('s', 'bước đai', 50, 100), big('dsw', 'đường kính đai'), inc('h', 'cạnh h', 50, 12), inc('b', 'cạnh b', 50, 12), mat()],
    san: [1, 2, 3, 4].flatMap(k => { const t = ['nhịp cạnh ngắn', 'nhịp cạnh dài', 'gối cạnh ngắn', 'gối cạnh dài'][k - 1]; return [dec('s' + k, 'bước thép ' + t, 10, 80), big('d' + k, 'đường kính thép ' + t)]; }).concat(inc('h', 'chiều dày sàn', 10, 15), mat()),
    mong: [dec('s1', 'bước thép theo l', 10, 100), dec('s2', 'bước thép theo b', 10, 100), big('d1', 'đường kính thép theo l'), big('d2', 'đường kính thép theo b'), inc('h', 'chiều cao móng', 50, 14), { ...inc('l', 'cạnh móng l và b', 0.1, 25, 'm'), also: 'b' }, inc('l', 'chiều dài l', 0.1, 25, 'm'), inc('b', 'bề rộng b', 0.1, 25, 'm'), mat()],
    coc: [dec('scx', 'bước thép đài theo x', 10, 100), dec('scy', 'bước thép đài theo y', 10, 100), big('dcx', 'đường kính thép đài theo x'), big('dcy', 'đường kính thép đài theo y'), inc('L', 'chiều dài cọc', 1, 20, 'm'), inc('nx', 'số cọc theo x', 1, 4, 'cọc'), inc('ny', 'số cọc theo y', 1, 4, 'cọc'), inc('hd', 'chiều cao đài', 100, 12), mat(), mat('cconc')],
    'lun-coc': [inc('L', 'chiều dài cọc', 1, 20, 'm'), inc('nx', 'số cọc theo x', 1, 4, 'cọc'), inc('ny', 'số cọc theo y', 1, 4, 'cọc')],
    'coc-ngang': [big('db', 'đường kính thép dọc'), { id: 'nb', t: 'Tăng số thanh dọc', u: 'thanh', v: x => [4, 6, 8, 10, 12, 16].filter(q => q > num(x)) }, inc('D', 'cạnh hoặc đường kính cọc', 50, 14), mat()],
    vach: [dec('sh', 'bước thép ngang', 50, 100), big('dh', 'đường kính thép ngang'), dec('sv', 'bước thép đứng', 50, 100), { id: 'nb', t: 'Tăng số thanh vùng biên', u: 'thanh', v: x => [2, 4, 6, 8, 10, 12].map(q => num(x) + q) }, big('db', 'đường kính vùng biên'), inc('lc', 'chiều dài vùng biên', 50, 14), inc('tw', 'bề dày vách', 50, 8), mat()],
    'noi-luc': [inc('h', 'chiều cao dầm', 50, 14), inc('b', 'bề rộng dầm', 50, 8)],
    'dam-thep': [{ id: 'brace', t: 'Giằng cánh nén', v: x => ({ 0: ['1', 'full'], 1: ['full'], 2: ['full'] })[x] || [] }, prof, up('grade', 'Đổi mác thép', Object.keys(KC.GRADE))],
    'cot-thep': [prof, up('grade', 'Đổi mác thép', Object.keys(KC.GRADE))],
    'lien-ket': [inc('ny', 'số hàng bu lông', 1, 8, 'hàng'), up('d', 'Tăng đường kính bu lông', Object.keys(KC.AB), 'M'), up('cls', 'Đổi cấp độ bền', Object.keys(KC.BOLT)), inc('e', 'khoảng cách đến mép', 5, 14), inc('sx', 'bước ngang', 10, 12), inc('sy', 'bước đứng', 10, 12), inc('t', 'chiều dày bản', 2, 12), inc('kf', 'chiều cao hàn', 1, 10), inc('lw', 'chiều dài đường hàn', 50, 14)]
  };
  async function ways(alive) {
    const m = cur, s0 = structuredClone(S.v[m.id]), t0 = performance.now(), W = (WAYS[m.id] || []).filter(w => { const x = m.g.flatMap(g => g[1]).find(q => q.id === w.id); return x && (!x.if || x.if(s0)); });
    let tick = t0; const go = async p => {
      if (performance.now() - tick > 24) { await new Promise(r => setTimeout(r)); tick = performance.now(); } if (!alive()) throw go; if (performance.now() - t0 > 9000) return null;
      const { i, bad } = read(m, { ...s0, ...p }); if (bad.length) return null; if (m.id === 'cot' || m.id === 'vach') i.sel = null; try { return m.calc(i); } catch { return null; }
    };
    const fails = R => R.checks.filter(c => !c.ok).map(c => c.name), sc = R => R.checks.reduce((t, c) => t + (c.ok ? 0 : Math.min(50, c.ratio)), 0);
    // w.also: ô tăng cùng một lượng với ô chính
    const patch = (w, v, p) => ({ ...p, [w.id]: vn(String(v)), ...(w.also ? { [w.also]: vn(String(Math.round((num(p[w.also] ?? s0[w.also]) + v - num(p[w.id] ?? s0[w.id])) * 1000) / 1000)) } : {}) });
    const base = await go({}); if (!base) return null; const F0 = fails(base), L = [];
    for (const w of W) { if (L.length > 4) break; for (const v of w.v(s0[w.id])) { const p = patch(w, v, {}), R = await go(p); if (R?.ok) { L.push({ w: [w], p, r: R.ratio }); break; } } }
    if (F0.length > 1 || L.length < 2) {
      // Kết hợp: mỗi bước lấy cách rẻ nhất làm giảm số điều kiện hỏng, không có thì lấy cách giảm mức vượt nhiều nhất
      let p = {}, R = base, w0 = []; for (let n = 0; n < 9 && !R.ok; n++) {
        const F = fails(R).length, z0 = sc(R); let best = null;
        for (const w of W) { let hit = null; for (const v of w.v(p[w.id] ?? s0[w.id])) { const q = patch(w, v, p), X = await go(q); if (!X) continue; const c = { q, X, w, z: sc(X), F: fails(X).length }; if (c.F < F) { hit = c; break; } if (c.z < z0 - 0.05 && (!best || c.z < best.z)) best = c; } if (hit) { best = hit; break; } }
        if (!best) break; p = best.q; R = best.X; if (!w0.includes(best.w)) w0.push(best.w);
      }
      if (R.ok) { for (const w of [...w0]) { const q = { ...p }; delete q[w.id]; if (w.also) delete q[w.also]; const X = await go(q); if (X?.ok) { p = q; R = X; w0 = w0.filter(e => e !== w); } }
        if (w0.length > 1 || !L.length) L.push({ w: w0, p, r: R.ratio }); }
    }
    return { F0, L, s0 };
  }
  let fixes = [], tf = 0, run = 0;
  async function showFix(k) {
    const el = $('#fix'), m = cur; if (!el) return; let X; try { X = await ways(() => k === run && el.isConnected && cur === m); } catch (e) { if (typeof e !== 'function') console.error(e); return; } if (!X) { el.remove(); return; } fixes = X.L; const s = X.s0;
    const val = (id, q) => { const x = m.g.flatMap(g => g[1]).find(o => o.id === id); return x.op ? ops(x, s).find(o => o[0] === String(q))?.[1] ?? q : q; }, lab = (w, p) => `<b>${w.t}</b> <span>${[w.id, w.also].filter(Boolean).map(id => `${esc(val(id, s[id]))} → ${esc(val(id, p[id]))}`).join(' và ')}${w.u ? ' ' + w.u : ''}</span>`;
    el.innerHTML = `<h3>Cách sửa cho đạt</h3><p class="lead">Chưa đạt: ${X.F0.map(q => esc(q.toLowerCase())).join('; ')}. ${X.L.length ? (X.L.length > 1 ? 'Chọn một trong các cách dưới đây' : 'Sửa như dưới đây') + ', đã tính lại và mọi điều kiện đều đạt.' : esc(NOFIX[m.id] || 'Đã thử tăng thép, tiết diện và vật liệu trong phạm vi thường dùng mà vẫn chưa đủ. Cần đổi sơ đồ kết cấu để giảm nội lực, hoặc kiểm tra lại đơn vị của số liệu nhập.')}</p>${X.L.length ? `<ul class="fix">${X.L.map((o, k) => `<li><div>${o.w.map(w => `<p>${lab(w, o.p)}</p>`).join('')}</div><em>hệ số còn ${pct(o.r)}</em><button type="button" data-fix="${k}">Áp dụng</button></li>`).join('')}</ul>` : ''}`;
  }
  const NOFIX = { 'so-bo': 'Lưới cột này vượt khả năng của khung sàn sườn thông thường. Giảm nhịp, thêm cột, thêm vách, hoặc giảm số tầng.', 'dong-dat': 'Chu kỳ vượt phạm vi của phương pháp tĩnh lực ngang tương đương. Tăng độ cứng ngang (thêm vách) hoặc tính theo phổ phản ứng dao động.', gio: 'Kiểm tra lại số liệu đầu vào.' };
  const steps = R => R.steps.map(s => s.k === 'h' ? `<h4>${s.t}<span>${s.ref || ''}</span></h4>` : `<p class="${s.k === 'f' ? 'f' : 'note'}">${s.t}</p>`).join('');
  const inputs = (m = cur, s = S.v[m.id]) => vis(m, s).flatMap(([t, fs]) => fs.map(x => {
    const v = s[x.id];
    return x.table ? `${t}: ${v.map(r => r.map((c, j) => Array.isArray(x.cols[j][2]) ? x.cols[j][2].find(o => o[0] === c)[1] : c).join(' | ')).join('; ')}` : x.area ? `Tổ hợp: ${v.trim().split('\n').join('; ')}` : `${x.l}: ${x.op ? ops(x, s).find(o => o[0] === String(v))?.[1] ?? v : v}${x.u ? ' ' + x.u : ''}`;
  }));
  const printIn = () => inputs().map(esc).join('<br>');
  const tbl = (h, rows, cls = () => '') => `<div class="scroll"><table class="res"><thead><tr>${h.map((x, j) => `<th${j ? '' : ' class="l"'}>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r, k) => `<tr ${cls(k)}>${r.map((c, j) => `<td${j ? '' : ' class="l"'}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function extra(R) {
    const o = R.out;
    if (cur.first) return houseOut(R, last.i);
    if (cur.id === 'dam' && o.AsReq) return options(R);
    if (cur.id === 'vach' && o.res) return `<h3>Các tổ hợp (chọn dòng để xem chi tiết)</h3>` + tbl(['Tổ hợp', 'N, kN', 'M, kNm', 'Q, kN', 'Nén uốn', 'Cắt'], o.res.map((r, k) => [`<button type="button" class="x" data-row="${k}" aria-label="Xem tổ hợp ${k + 1}">${k + 1}</button>`, f(r.N, 1), f(r.M, 1), f(r.Q, 1), `<span class="${r.util > 1 ? 'no' : ''}">${pct(r.util)}</span>`, `<span class="${r.us > 1 ? 'no' : ''}">${pct(r.us)}</span>`]), k => `data-row="${k}"${k === o.view ? ' class="on"' : ''}`);
    if (cur.id === 'dong-dat') return `<h3>Lực động đất theo tầng</h3>` + tbl(['Tầng', 'z, m', 'Trọng lượng, kN', 'Fi, kN', 'Lực cắt tầng, kN'], [...o.st].reverse().map(r => [r.j, f(r.z), f(r.W, 0), f(r.F, 1), f(r.V, 1)]));
    if (cur.id === 'to-hop' && o.env) return `<h3>Nội lực tính toán bất lợi</h3>` + tbl(['Theo', 'N, kN', 'Mx, kNm', 'My, kNm', 'Q, kN', 'Tổ hợp'], o.env.map(e => [esc(e.t), f(e.u.N, 1), f(e.u.Mx, 1), f(e.u.My, 1), f(e.u.Q, 1), `<span class="wrapx">${esc(o.formula(e.u))}</span>`])) + `<h3>Nội lực tiêu chuẩn bất lợi</h3>` + tbl(['Theo', 'N, kN', 'Mx, kNm', 'My, kNm', 'Q, kN', 'Tổ hợp'], o.env.map(e => [esc(e.t), f(e.s.N, 1), f(e.s.Mx, 1), f(e.s.My, 1), f(e.s.Q, 1), `<span class="wrapx">${esc(o.formula(e.s))}</span>`]));
    if (cur.id === 'lun-coc' && o.rows) return `<h3>Bảng cộng lún dưới mũi cọc</h3>` + tbl(['Lớp', 'Độ sâu, m', 'Dày, m', 'α', 'σgl, kPa', 'σbt, kPa', 'E, MPa', 'Lún, cm'], o.rows.map(r => [esc(r.name), f(r.z), f(r.h), f(r.al, 3), f(r.sg, 1), f(r.bt, 1), f(r.E), f(r.ds, 3)]));
    if (cur.id === 'coc-ngang' && o.p) { const st = Math.max(1, Math.round(o.p.length / 24)); return `<h3>Chuyển vị và nội lực dọc cọc</h3>` + tbl(['z, m', 'y, mm', 'M, kNm', 'Q, kN'], o.p.filter((_, k) => k % st === 0).map(r => [f(r.z), f(r.y * 1000, 2), f(r.M, 1), f(r.Q, 1)])); }
    if (cur.id === 'cot' && o.res) return `<h3>Các tổ hợp (chọn dòng để xem chi tiết)</h3>` + tbl(['Tổ hợp', 'N, kN', 'Mx, kNm', 'My, kNm', 'ηx', 'ηy', 'Hệ số'], o.res.map((r, k) => [`<button type="button" class="x" data-row="${k}" aria-label="Xem tổ hợp ${k + 1}">${k + 1}</button>`, f(r.N, 1), f(r.Mx, 1), f(r.My, 1), f(r.d[0].eta, 3), r.d[1] ? f(r.d[1].eta, 3) : '–', `<span class="${r.util > 1 ? 'no' : ''}">${pct(r.util)}</span>`]), k => `data-row="${k}"${k === o.view ? ' class="on"' : ''}`);
    if (cur.id === 'gio') return `<h3>Lực gió theo tầng</h3>` + tbl(['Tầng', 'z, m', 'ze, m', 'k(ze)', 'Đẩy, kN/m²', 'Hút, kN/m²', 'Lực tiêu chuẩn, kN', 'Lực tính toán, kN'], [...o.rows].reverse().map(r => [r.j, f(r.z), f(r.ze), f(r.k, 3), f(r.wd, 3), f(r.wh, 3), f(r.F, 1), f(2.1 * r.F, 1)]));
    if (cur.id === 'neo-noi') return `<h3>Bảng cho mọi đường kính, mm</h3>` + tbl(['Ø', 'Neo kéo', 'Neo nén', 'Nối kéo', 'Nối nén'], o.table.map(r => r.map((x, j) => j ? f(x) : 'Ø' + x)), k => o.table[k][0] === last?.i.d ? 'class="on"' : '');
    return '';
  }
  /* ---------- mục sơ bộ: bảng nội lực, thép và bố trí ---------- */
  // Số liệu của từng cấu kiện để mở ở mục tính riêng: [mã mục, tên, số liệu, khoá]
  const houseItems = R => { const o = R.out; return [['san', 'S1', o.slab.v, 's'], ...Object.values(o.B).flatMap(q => [['dam', q.code + ' gối', q.T.v, q.id + 'T'], ['dam', q.code + ' nhịp', q.B.v, q.id + 'B']]), ...o.C.map(q => ['cot', q.code, q.fit.v, q.id]), ...o.Fd.map(q => [q.k === 'don' ? 'mong' : 'coc', q.code, q.v, 'F' + q.id])]; };
  function houseForm(m, v) { // số liệu lõi → ô nhập; lớp đất giữ theo mục riêng vì sơ bộ chưa có khảo sát
    const keep = ['layers', 'phi', 'cs', 'g1', 'g2', 'm1', 'm2', 'ktc', 'Su', 'meth', 'L', 'top', 'wp', 'kb', 'kc', 'fs', 'fc', 'gk', 'g0', 'gn', 'nv'], o = {};
    for (const x of MODS.find(q => q.id === m).g.flatMap(g => g[1])) { const q = v[x.id]; if (q == null || ((m === 'mong' || m === 'coc') && keep.includes(x.id))) continue; o[x.id] = x.area ? q.map(c => [c.N, c.Mx, c.My].map(z => vn(String(z))).join(' ')).join('\n') : x.op ? String(q) : vn(String(Math.round(q * 1000) / 1000)); }
    return o;
  }
  const barsOf = v => `${v.n1}Ø${v.d1}${v.n2 ? ` + ${v.n2}Ø${v.d2}` : ''}`, go = (k, t) => `<button type="button" class="lnk" data-go="${k}">${t}</button>`;
  // Lời dặn bố trí cho một dầm, dùng chung cho màn hình và Word
  function beamNote(q, o) {
    const T = q.T.v, B = q.B.v, x = T.n1 + T.n2 - 2, L = [`Thép trên: ${x && q.ltop ? `2Ø${T.d1} ở góc chạy suốt, tăng cường ${x}Ø${T.d1} tại gối vươn ${f(q.ltop)} m tính từ mép cột` : `${barsOf(T)} chạy suốt`}.`, `Thép dưới: ${barsOf(B)}${q.xb ? `, lớp 2 cắt cách mép cột ${f(q.xb)} m` : ' chạy suốt'}.`, `Đai ${q.legs} nhánh Ø${q.dsw}${q.s1 === q.s2 ? `a${q.s1} suốt nhịp` : `: a${q.s1} trong ${f(q.z)} m sát gối, a${q.s2} đoạn giữa`}.`, `Neo thép trên vào cột biên ${f(q.lan)} mm, nối chồng ${f(q.lap)} mm; nối thép trên ở giữa nhịp, thép dưới gần gối.`];
    if (q.side) L.push('Dầm cao từ 700 mm: thêm cốt giá 2Ø12 mỗi 400 mm chiều cao.'); if (o.tr && (q.id === 'y' || q.id === 'ye')) L.push(`Hai bên dầm phụ: mỗi bên ${o.tr.n} đai Ø${o.tr.d}a50 để treo lực tập trung ${f(o.tr.F, 0)} kN.`); return L;
  }
  const colNote = q => { const v = q.fit.v; return `${2 * v.nx + 2 * v.ny - 4}Ø${v.d} (${f(100 * (q.fit.mu || 0), 1)} %). Đai Ø8a${q.fit.s1} trong ${f(q.fit.lcr / 1000)} m sát dầm và chân cột, a${v.s} đoạn giữa. Nối thép ${f(q.fit.lap)} mm.${Math.max(v.nx, v.ny) > 3 ? ' Thanh giữa cạnh cần đai lồng hoặc đai móc.' : ''}`; };
  const sw = q => `Ø${q.dsw}a${q.s1}${q.s2 === q.s1 ? '' : ` / a${q.s2}`}`;
  const beamRows = o => [['Dầm', 'b×h, mm', 'M gối, kNm', 'M nhịp, kNm', 'Q, kN', 'Thép trên gối', 'Thép dưới nhịp', 'Đai gối / nhịp'], Object.values(o.B).map(q => [q.name.replace(/^Dầm (?!phụ)/, ''), `${f(q.b)}×${f(q.h)}`, `−${f(q.U.Mg, 0)}${q.U.Mt > 1 ? ` / +${f(q.U.Mt, 0)}` : ''}`, f(q.U.Mh, 0), f(q.U.Q, 0), `<b>${barsOf(q.T.v)}</b>`, `<b>${barsOf(q.B.v)}</b>`, sw(q)])];
  const baseRows = o => [['Cột, chân tầng 1', 'b×h, mm', 'N, kN', 'M1, kNm', 'M2, kNm', 'Thép dọc', 'Đai đầu cột / giữa'], o.C.map(q => [q.name.replace('Cột ', ''), `${f(q.sec[0])}×${f(q.sec[1])}`, f(q.rows[0].N, 0), f(q.rows[0].My, 0), f(q.rows[0].Mx, 0), `<b>${2 * q.fit.v.nx + 2 * q.fit.v.ny - 4}Ø${q.fit.v.d}</b>`, `Ø8a${q.fit.s1} / a${q.fit.v.s}`])];
  const colRows = o => [['Tầng', ...o.C.map(q => q.code)], o.C[0].rows.map((_, t) => [t + 1, ...o.C.map(q => `${f(q.rows[t].N, 0)} (${f(q.rows[t].My, 0)}; ${f(q.rows[t].Mx, 0)})`)]).reverse()];
  function houseOut(R, i) {
    const o = R.out, S1 = o.slab, sl = S1.v, card = (t, sub, svg, notes, links, top = '') => `<div class="ck"><div class="ch"><h4>${t}</h4><span>${sub}</span></div>${top && `<div class="scroll">${top}</div>`}<div class="dv">${svg}<div>${notes.map(x => `<p>${x}</p>`).join('')}<div class="ln">${links}</div></div></div></div>`;
    return `<h3>Nội lực tính toán và thép gợi ý</h3>${tbl(...beamRows(o))}${tbl(...baseRows(o))}<p class="lead">M1, M2: mô men trong mặt phẳng khung theo L1, L2. Mỗi số là trị lớn nhất trong các tổ hợp, không nhất thiết cùng lúc. Dấu + ở gối là mô men đổi dấu do gió.</p>
      ${i.n > 1 ? `<h3>Nội lực cột theo tầng: N, kN (M1; M2, kNm)</h3>${tbl(...colRows(o))}` : ''}
      <h3>Thép dầm và cách bố trí</h3>${Object.values(o.B).map(q => card(q.name, `${f(q.b)} × ${f(q.h)} mm, nhịp ${f(q.L)} m`, DRAW.hCuts(q), beamNote(q, o), go(q.id + 'T', 'Mở gối ở mục Dầm') + go(q.id + 'B', 'Mở nhịp ở mục Dầm'), DRAW.hBeam(q))).join('')}
      <h3>Thép cột</h3><div class="two">${o.C.map(q => card(q.name, `${f(q.sec[0])} × ${f(q.sec[1])} mm`, DRAW.hCol(q, i), [colNote(q)], go(q.id, 'Mở ở mục Cột'))).join('')}</div>
      <h3>Thép sàn</h3>${card(`Sàn ${f(S1.l1)} × ${f(S1.l2)} m`, `dày ${f(sl.h)} mm`, DRAW.slab(sl, S1.R), slabNote(S1), go('s', 'Mở ở mục Sàn'))}
      ${o.Fd.length ? `<h3>Móng</h3><div class="two">${o.Fd.map(q => card(q.name, baseSub(q), DRAW.hBase(q), [baseNote(q)], go('F' + q.id, `Mở ở mục ${q.k === 'don' ? 'Móng đơn' : 'Cọc'}`))).join('')}</div>` : ''}`;
  }
  const slabNote = S1 => { const v = S1.v; return [`Lớp dưới: Ø${v.d1}a${v.s1} theo cạnh ngắn đặt ngoài, Ø${v.d2}a${v.s2} theo cạnh dài.`, `Thép mũ trên dầm: Ø${v.d3}a${v.s3} ngang dầm cạnh dài, Ø${v.d4}a${v.s4} ngang dầm cạnh ngắn, vươn mỗi bên ${f(Math.ceil(S1.l1 / 4 * 20 - 1e-9) / 20)} m từ mép dầm, có thanh cấu tạo Ø6a250 giữ mũ.`]; };
  const baseSub = q => q.k === 'don' ? `${f(q.s)} × ${f(q.s)} m, cao ${f(q.v.h)} mm` : `${q.n} cọc □${q.v.D}, đài cao ${f(q.v.hd)} mm`, baseNote = q => q.k === 'don' ? `Thép đáy Ø${q.v.d1}a${q.v.s1} hai phương. N tiêu chuẩn ${f(q.v.N)} kN, áp lực đáy ${f(q.p, 0)} kPa.` : `Thép đáy đài Ø${q.v.dcx}a${q.v.scx} hai phương. Cọc nặng nhất ${f(q.P, 0)} kN.`;
  const wt = ([h, r]) => `<table class="r"><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr>${r.map(q => `<tr>${q.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
  const houseWord = R => { const o = R.out, P = (t, L) => `<h4>${t}</h4>${L.map(x => `<p>${x}</p>`).join('')}`; return `<h3>Nội lực tính toán và thép gợi ý</h3>${wt(beamRows(o))}<p></p>${wt(baseRows(o))}<p>Nội lực cột theo tầng: N, kN (M1; M2, kNm)</p>${wt(colRows(o))}<h3>Bố trí cốt thép</h3>${Object.values(o.B).map(q => P(`${q.name}, ${f(q.b)}×${f(q.h)}`, beamNote(q, o))).join('')}${o.C.map(q => P(`${q.name}, ${f(q.sec[0])}×${f(q.sec[1])}`, [colNote(q)])).join('')}${P(`Sàn dày ${f(o.slab.v.h)} mm`, slabNote(o.slab))}${o.Fd.map(q => P(`${q.name}, ${baseSub(q)}`, [baseNote(q)])).join('')}<h3>Thuyết minh</h3>`; };
  const houseSvg = (i, R) => { const o = R.out; return Object.values(o.B).map(q => DRAW.hBeam(q) + DRAW.hCuts(q)).join('') + o.C.map(q => DRAW.hCol(q, i)).join('') + DRAW.slab(o.slab.v, o.slab.R) + o.Fd.map(DRAW.hBase).join(''); };
  // Các phương án một lớp thép kéo đủ diện tích và khoảng hở
  function options(R) {
    const i = last.i, o = R.out, gmin = i.pos === 'top' ? 30 : 25, L = [];
    for (const d of [14, 16, 18, 20, 22, 25, 28]) { const k = Math.max(2, Math.ceil(o.AsReq / area(d) - 1e-9)), gap = (i.b - 2 * (i.c + i.dsw) - k * d) / (k - 1); if (gap >= Math.max(gmin, d) && k <= 10) L.push([k, d, k * area(d), gap]); }
    return L.length ? `<h3>Phương án một lớp thép kéo, cần ${f(o.AsReq, 0)} mm²</h3><div class="acts opts">${L.map(([k, d, A]) => `<button type="button" data-opt="${k},${d}"${k === i.n1 && d === i.d1 && !i.n2 ? ' class="on"' : ''}>${k}Ø${d}<small>${f(A, 0)} mm², dư ${f((A / o.AsReq - 1) * 100, 0)} %</small></button>`).join('')}</div>` : '';
  }
  const LIVE = [['A', 'Phòng ở, phòng ngủ, buồng bệnh', '1,5'], ['A', 'Ban công, lô gia nhà ở', '2,0'], ['A', 'Sảnh, hành lang, cầu thang nhà ở', '3,0'], ['B', 'Văn phòng, phòng làm việc, phòng khám, thí nghiệm', '2,0'], ['B', 'Ban công, lô gia nhà làm việc', '2,5'], ['B', 'Sảnh, hành lang, cầu thang nhà làm việc', '3,0'], ['C1', 'Phòng học, phòng đọc', '2,0'], ['C1', 'Phòng ăn, nhà hàng', '3,0'], ['C2', 'Hội trường, khán phòng, phòng chờ', '4,0'], ['C3, C4', 'Triển lãm, nhà thi đấu, phòng tập', '4,0'], ['C5', 'Khán đài đứng, tập trung đông người', '5,0'], ['D1', 'Cửa hàng bán lẻ', '4,0'], ['D2', 'Siêu thị, trung tâm thương mại', '5,0'], ['H', 'Mái không sử dụng', '0,3']];
  const GF = [['Kết cấu thép', '1,05'], ['Bê tông, bê tông cốt thép, khối xây', '1,1'], ['Lớp trát, lát, hoàn thiện làm tại nhà máy', '1,2'], ['Lớp trát, lát, hoàn thiện làm tại công trường', '1,3'], ['Đất nguyên thổ', '1,1'], ['Đất đắp', '1,15'], ['Thiết bị cố định', '1,05'], ['Hoạt tải phân bố đều trên sàn, mái (8.3.5)', '1,3'], ['Gió', '2,1'], ['Tĩnh tải có lợi (lật, trượt, đẩy nổi)', '0,9']];
  function lookup() {
    const D = [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32], sp = [70, 80, 100, 110, 120, 125, 140, 150, 160, 180, 200, 250, 300], no = ['', 'T', 'V'];
    return `<h3>Diện tích theo số thanh, mm²</h3>` + tbl(['Ø', ...Array.from({ length: 10 }, (_, k) => k + 1), 'kg/m'], D.map(d => ['Ø' + d, ...Array.from({ length: 10 }, (_, k) => f((k + 1) * area(d), 0)), f(area(d) * 0.00785, 3)]))
      + `<h3>Diện tích theo bước thép, mm²/m</h3>` + tbl(['Bước, mm', ...D.slice(0, 8).map(d => 'Ø' + d)], sp.map(s => [s, ...D.slice(0, 8).map(d => f(1000 / s * area(d), 0))]))
      + `<div class="tabs"><div><h3>Bê tông, MPa</h3>${tbl(['Cấp', 'Rb', 'Rbt', 'Rb,n', 'Rbt,n', 'Eb'], CO.map(k => { const c = KC.CONC[k]; return [k, f(c.Rb), f(c.Rbt), f(c.Rbn), f(c.Rbtn), f(c.Eb)]; }))}</div>
      <div><h3>Cốt thép, MPa</h3>${tbl(['Nhóm', 'Rs', 'Rsc', 'Rsw', 'ξR', 'αR'], ST.map(k => { const s = KC.STEEL[k], x = KC.xiR(s.Rs); return [k, s.Rs, s.Rsc, s.Rsw, f(x, 3), f(x * (1 - x / 2), 3)]; }))}<p class="lead">Rsc của CB500-V lấy 400 MPa (tải ngắn hạn), dùng thống nhất trong mọi mục.</p></div></div>
      <div class="tabs"><div><h3>Hoạt tải tiêu chuẩn, kN/m² (TCVN 2737:2023, Bảng 4)</h3>${tbl(['Hạng', 'Phòng', 'qk'], LIVE.map(r => [r[0], `<span class="wrapx l">${r[1]}</span>`, r[2]]))}</div>
      <div><h3>Hệ số độ tin cậy về tải trọng γf</h3>${tbl(['Loại tải', 'γf'], GF)}<p class="lead">Hoạt tải nhóm A, B có diện tích chịu tải A &gt; 9 m² được giảm φ₁ = 0,4 + 0,6/√(A/9); nhóm C, D với A &gt; 36 m²: φ₂ = 0,5 + 0,5/√(A/36). Phần dài hạn lấy 0,35.</p></div></div>
      <h3>Thép hình cán chữ H, I (bỏ qua góc lượn)</h3>` + tbl(['h×b×tw×tf, mm', 'kg/m', 'A, cm²', 'Ix, cm⁴', 'Wx, cm³', 'ix, mm', 'Iy, cm⁴', 'iy, mm'], Object.entries(KC.PROF).map(([k, v]) => { const q = KC.iSec(...v); return [k.replace(/x/g, '×').replace('.', ','), f(q.A * 0.00785, 1), f(q.A / 100, 1), f(q.Ix / 1e4, 0), f(q.Wx / 1e3, 0), f(q.ix, 1), f(q.Iy / 1e4, 0), f(q.iy, 1)]; }))
      + `<div class="tabs"><div><h3>Thép kết cấu, MPa</h3>${tbl(['Mác', 'Dày đến, mm', 'Ryn', 'Run'], Object.entries(KC.GRADE).flatMap(([k, v]) => v.map(q => [k, q[0], q[1], q[2]])))}</div><div><h3>Bu lông</h3>${tbl(['Cấp', 'Rbs, MPa', 'Rbt, MPa'], Object.entries(KC.BOLT).map(([k, v]) => [k, ...v]))}${tbl(['Đường kính', 'Ab, mm²', 'Abn, mm²'], Object.entries(KC.AB).map(([k, v]) => ['M' + k, ...v]))}</div></div>`;
  }
  const PRJ = [['ten', 'Công trình'], ['hm', 'Hạng mục'], ['nt', 'Người tính'], ['nk', 'Người kiểm tra']];
  function summary() {
    const head = `<fieldset class="prj"><legend>Thông tin công trình</legend><div class="grid">${PRJ.map(([k, l]) => `<label for="prj-${k}">${l}<div class="in"><input id="prj-${k}" data-prj="${k}" maxlength="120" value="${esc(S.prj[k] || '')}"></div></label>`).join('')}</div></fieldset>`;
    const io = `<button type="button" data-a="backup">Sao lưu ra tệp</button><label class="btn">Nạp tệp sao lưu<input type="file" id="restore" accept=".json,application/json"></label>`;
    if (!S.saved.length) return `${head}<div class="hero"><div><strong>Chưa có cấu kiện nào</strong><p>Ở mỗi mục tính, đặt tên cấu kiện rồi bấm “Lưu vào tổng hợp”. Từ đây xuất được thuyết minh Word cho cả hồ sơ.</p></div>${DRAW.frame()}</div><div class="acts">${io}</div>`;
    const bad = S.saved.filter(r => !r.ok).length;
    return `${head}<h3>${S.saved.length} cấu kiện, ${bad ? `<span class="no">${bad} không đạt</span>` : 'tất cả đạt'}</h3>` + tbl(['Tên', 'Loại', 'Kết quả', 'Hệ số', 'Kết luận', ''], S.saved.map((r, k) => [esc(r.name), esc(MODS.find(m => m.id === r.m)?.t || ''), `<span class="wrapx">${esc(r.sum)}</span>`, pct(r.ratio), `<span class="${r.ok ? '' : 'no'}">${r.ok ? 'Đạt' : 'Không đạt'}</span>`, `<button type="button" data-open="${k}">Mở</button> <button type="button" class="x" data-rm="${k}" aria-label="Xoá ${esc(r.name)}">✕</button>`]))
      + `<div class="acts"><button type="button" class="pri" data-a="wordall">Tải thuyết minh Word</button>${self === top ? '<button type="button" data-a="printall">In cả hồ sơ</button>' : ''}<button type="button" data-a="tsv">Chép bảng sang Excel</button>${io}</div>`;
  }

  /* ---------- xuất hồ sơ ---------- */
  const VARS = { conc2: '#c5c3bb', conc: '#ecebe6', ink: '#17150f', zone: '#ff9a73', bad: '#c4210f', mute: '#5d5a51', field: '#fff', y: '#ff9a73' };
  const flat = h => h.replace(/var\(--(\w+)\)/g, (_, k) => VARS[k] || '#17150f');
  // Một cấu kiện → {h, body, svgs}
  function part(m, s, name) {
    const { i, bad } = read(m, s); if (bad.length) return null; const R = m.calc(i);
    const ck = R.checks.length ? `<table class="r"><tr><th>Điều kiện</th><th>Chi tiết</th><th>Hệ số</th><th>Kết quả</th></tr>${R.checks.map(c => `<tr><td>${esc(c.name)}</td><td>${c.detail}</td><td>${pct(c.ratio)}</td><td>${c.ok ? 'Đạt' : '<b>Không đạt</b>'}</td></tr>`).join('')}</table>` : '';
    const svgs = m.draw && Object.keys(R.out).length ? ((m.draw(i, R) + (m.first ? houseSvg(i, R) : '')).match(/<svg[\s\S]*?<\/svg>/g) || []).map(flat) : [];
    return { R, svgs, h: name ? `${name}: ${m.h.toLowerCase()}` : m.h, pre: `<p><b>Số liệu.</b> ${inputs(m, s).map(esc).join('; ')}.</p>`, cap: m.first, post: `${m.first ? houseWord(R) : ''}${steps(R)}${ck ? '<h4>Kiểm tra</h4>' + ck : ''}${R.info ? '' : `<p><b>Kết luận: ${R.ok ? 'Đạt' : 'Không đạt'}, hệ số sử dụng lớn nhất ${pct(R.ratio)}.</b></p>`}${R.warns.map(w => `<p class="note">Lưu ý: ${w}</p>`).join('')}` };
  }
  const cover = () => `<h1>THUYẾT MINH TÍNH TOÁN KẾT CẤU</h1><table class="r">${PRJ.map(([k, l]) => `<tr><td>${l}</td><td>${esc(S.prj[k] || '')}</td></tr>`).join('')}<tr><td>Ngày lập</td><td>${new Date().toLocaleDateString('vi-VN')}</td></tr></table>`;
  async function png(svg) {
    const [, w, h] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), z = 2.2, im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${w * z}" height="${h * z}"`).replace('>', '><style>text{font:500 13px Arial,sans-serif;fill:#17150f}.m{fill:#5d5a51}</style>'));
    await im.decode(); const c = document.createElement('canvas'); c.width = w * z; c.height = h * z; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0); return { b: c.toDataURL('image/png').split(',')[1], w: Math.min(+w, 620), h: h * Math.min(1, 620 / w) };
  }
  // Tệp Word: thuyết minh kèm hình vẽ
  async function docx(parts, title) {
    const imgs = {}; let b = title;
    for (const p of parts) { b += `<h2>${esc(p.h)}</h2>${p.pre}`; for (const v of p.svgs) { try { const q = await png(v), k = `img${Object.keys(imgs).length + 1}.png`; imgs[k] = Uint8Array.from(atob(q.b), c => c.charCodeAt(0)); b += `<p><img src="${k}" width="${Math.round(q.w)}" height="${Math.round(q.h)}"></p>${p.cap ? `<p class="note">${v.match(/aria-label="([^"]*)"/)?.[1] || ''}</p>` : ''}`; } catch (e) { console.warn(e); } } b += p.post; }
    return window.DOCX.make(b, imgs);
  }
  const DOCT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  async function saveFile(name, data, type) {
    try {
      const d = window.claude?.use ? await window.claude.use('downloads') : null;
      if (d) { await d.save({ filename: name, data }); return toast(`Đã tạo ${name}`); }
      if (window.claude?.use) return toast('Khung xem này không cho tải tệp. Hãy dùng nút Chép');
    } catch (e) { console.warn(e); return toast('Tệp chưa được lưu'); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(`Đã tải ${name}`);
  }
  const slug = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'thuyet-minh';
  const allParts = () => S.saved.map(r => { const m = MODS.find(q => q.id === r.m); return m && part(m, { ...defs(m), ...r.v }, r.name); }).filter(Boolean);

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
    saveall() {
      if (!last) return; const o = [...S.saved]; let k = 0, bad = 0;
      for (const [m, name, v] of houseItems(last.R)) { if (m === 'mong' || m === 'coc') continue; const M = MODS.find(q => q.id === m), s = { ...defs(M), ...houseForm(m, v) }, q = read(M, s); if (q.bad.length) { console.error(m, name, q.bad); continue; } if (m === 'cot') q.i.fast = true; const R = M.calc(q.i), rec = { m, name, v: s, ratio: Math.min(R.ratio, 99), ok: R.ok, sum: (R.sum || []).join('; ') }, at = S.saved.findIndex(r => r.name === name && r.m === m); if (at >= 0) S.saved[at] = rec; else S.saved.push(rec); k++; if (!R.ok) bad++; }
      save(); toast(`Đã lưu ${k} cấu kiện${bad ? `, ${bad} chưa đạt` : ''}. Móng cần nhập địa chất ở mục riêng rồi lưu.`, () => { S.saved = o; });
    },
    copy() {
      if (!last) return; const { R } = last, v = R.info ? '' : `Kết luận: ${R.ok ? 'Đạt' : 'Không đạt'}, hệ số sử dụng lớn nhất ${pct(R.ratio)}`;
      const ck = R.checks.map(c => `${c.name}: ${c.detail} (${pct(c.ratio)}, ${c.ok ? 'đạt' : 'không đạt'})`);
      const T = [cur.h.toUpperCase(), '', 'SỐ LIỆU', ...inputs(), '', ...R.steps.map(s => s.k === 'h' ? `\n${plain(s.t)}${s.ref ? ` [${s.ref}]` : ''}` : '  ' + plain(s.t)), '', 'KIỂM TRA', ...ck, v, ...R.warns.map(w => 'Lưu ý: ' + plain(w))].join('\n');
      copy(T, `<h2>${cur.h}</h2><p>${printIn()}</p>${steps(R)}<h3>Kiểm tra</h3><p>${ck.map(esc).join('<br>')}</p><p><b>${v}</b></p>${R.warns.map(w => `<p>Lưu ý: ${w}</p>`).join('')}`);
    },
    print() { print(); },
    async word() { const p = part(cur, S.v[cur.id], $('#mname')?.value.trim()); if (p) await saveFile(slug($('#mname')?.value.trim() || cur.t) + '.docx', await docx([p], S.prj.ten ? cover() : ''), DOCT); },
    async wordall() { await saveFile(slug(S.prj.ten || 'thuyet-minh') + '.docx', await docx(allParts(), cover()), DOCT); },
    printall() { const d = document.createElement('div'); d.id = 'pall'; d.innerHTML = cover() + allParts().map(p => `<h2>${esc(p.h)}</h2>${p.pre}<div class="draw">${p.svgs.join('')}</div>${p.post}`).join(''); document.body.append(d); document.body.classList.add('pall'); const end = () => { d.remove(); document.body.classList.remove('pall'); removeEventListener('afterprint', end); }; addEventListener('afterprint', end); print(); },
    backup() { return saveFile(slug(S.prj.ten || 'ket-cau') + '.json', JSON.stringify({ app: LS, ...S }), 'application/json'); },
    fit() {
      const s = S.v[cur.id], o = structuredClone(s), id = cur.id, L = id === 'cot' ? DB.filter(d => d >= 14 && d <= 32).map(d => ({ d: String(d) })) : Object.entries(KC.PROF).sort((a, b) => KC.iSec(...a[1]).A - KC.iSec(...b[1]).A).map(([k]) => ({ prof: k }));
      for (const q of L) { const { i, bad } = read(cur, { ...s, ...q }); if (bad.length) return toast('Kiểm tra số liệu trước'); if (cur.calc(i).ok) { Object.assign(s, q); save(); show(); return toast(id === 'cot' ? `Đã chọn Ø${q.d}` : `Đã chọn H ${q.prof.replace(/x/g, '×').replace('.', ',')}`, () => { S.v[id] = o; }); } }
      toast(id === 'cot' ? 'Không có đường kính nào đạt: tăng tiết diện hoặc số thanh' : 'Không có thép hình nào trong bảng đạt');
    },
    frompile() {
      const p = S.v.coc, s = S.v[cur.id], m = cur.id, o = structuredClone(s); Object.assign(s, { shape: p.shape, D: p.D, L: p.L, conc: p.conc });
      if (m === 'lun-coc') { Object.assign(s, { top: p.top, nx: p.nx, ny: p.ny, sx: p.sx, sy: p.sy }); s.layers = p.layers.map((r, k) => [r[0], r[2], r[5], s.layers[Math.min(k, s.layers.length - 1)][3]]); } else Object.assign(s, { steel: p.steel, nb: p.nb, db: p.db, np: String(num(p.nx) * num(p.ny)) });
      save(); show(); toast(m === 'lun-coc' ? 'Đã lấy từ mục Cọc. Hãy nhập lại mô đun E từng lớp.' : 'Đã lấy từ mục Cọc. Lớp đất cần nhập riêng K, φ, c.', () => { S.v[m] = o; });
    },
    tocol() {
      const o = S.v.cot.combos, E = last.R.out.env, seen = new Set(), L = E.map(e => [e.u.N, e.u.Mx, e.u.My].map(x => vn(String(Math.round(x * 10) / 10))).join(' ')).filter(t => !seen.has(t) && seen.add(t)); S.v.cot.combos = L.join('\n'); save(); location.hash = 'cot'; toast(`Đã chuyển ${L.length} tổ hợp bất lợi`, () => { S.v.cot.combos = o; });
    },
    todam() {
      const o = structuredClone(S.v.dam), E = last.R.out.env, A = (k, w) => E.reduce((m, e) => Math.max(m, Math.abs(e[w][k])), 0), r1 = x => vn(String(Math.round(x * 10) / 10)), lt = last.i.cases.reduce((q, c) => q + (c.type === 'G' || c.type === 'L' ? c.Mx : c.type === 'Q' ? 0.35 * c.Mx : 0), 0);
      Object.assign(S.v.dam, { M: r1(A('Mx', 'u')), Q: r1(A('Q', 'u')), q: '0', Mn: r1(A('Mx', 's')), Ml: r1(Math.abs(lt)) }); save(); location.hash = 'dam'; toast('Đã chuyển M, Q lớn nhất về trị số tuyệt đối. Kiểm tra lại vị trí thớ kéo.', () => { S.v.dam = o; });
    },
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
    const t = e.target, s = S.v[cur.id]; if (t.dataset.prj) { S.prj[t.dataset.prj] = t.value; save(); return; } if (cur.view || cur.page) return;
    if (t.dataset.f) {
      s[t.dataset.f] = t.value;
      if (cur.id === 'coc' && t.dataset.f === 'meth') { const p = KC.PILE[t.value]; Object.assign(s, { kb: String(p.kb), kc: String(p.kc), fs: vn(String(Math.round(p.fs * 100) / 100)), fc: vn(String(p.fc)), g0: t.value.endsWith('25') ? '1' : '1,15' }); }
      if (cur.first && (t.dataset.f === 'loai' || t.dataset.f === 'phong')) { const h = HO(s); if (t.dataset.f === 'loai') Object.assign(s, { phong: h.r[0][0], gv: vn(String(h.gv)), tb: vn(String(h.tb)), tg: vn(String(h.tg)) }); s.p = vn(String(h.r.find(q => q[0] === s.phong)[3])); }
      if (cur.id === 'dong-dat' && (t.dataset.f === 'prov' || t.dataset.f === 'dist') && s.prov) {
        const p = AGR.find(q => q[0] === s.prov); if (t.dataset.f === 'prov') { s.dist = p[1][0][0]; s.spec = KC.specOf ? KC.specOf(s.prov) : s.spec; } s.agR = vn(String(p[1].find(q => q[0] === s.dist)[1]));
      }
      if (cur.id.endsWith('thep') && t.dataset.f === 'prof' && t.value !== 'man') ['h', 'b', 'tw', 'tf'].forEach((k, j) => { s[k] = vn(String(KC.PROF[t.value][j])); });
      if (t.tagName === 'SELECT' && cur.g.some(g => g[1].some(x => x.if)) || t.dataset.f === 'prov' || t.dataset.f === 'dist') { const id = t.id; $('#fs').innerHTML = form(); document.getElementById(id)?.focus(); }
    } else if (t.dataset.t) s[t.dataset.t][+t.dataset.r][+t.dataset.c] = t.value; else return;
    save(); schedule();
  });
  const schedule = () => { clearTimeout(tk); tk = setTimeout(calc, cur.first ? 350 : cur.id === 'cot' || cur.id === 'vach' ? 160 : 40); };
  // Dán khối ô từ Excel vào bảng nhập
  document.addEventListener('paste', e => {
    const t = e.target, d = t.dataset || {}; if (!d.t || cur.view || cur.page) return; const raw = e.clipboardData?.getData('text/plain') || '', rows = raw.replace(/\r/g, '').replace(/\n+$/, '').split('\n').map(l => l.split('\t')); if (rows.length < 2 && rows[0].length < 2) return;
    e.preventDefault(); const m = cur.id, x = cur.g.flatMap(g => g[1]).find(q => q.id === d.t), T = S.v[m][d.t], o = structuredClone(T), r0 = +d.r, c0 = +d.c;
    rows.slice(0, (x.max || 30) - r0).forEach((r, k) => { if (!T[r0 + k]) T.push([...T[T.length - 1]]); r.forEach((v, j) => { const c = x.cols[c0 + j]; if (!c) return; v = v.trim(); if (Array.isArray(c[2])) { const q = c[2].find(p => p[0].toLowerCase() === v.toLowerCase() || p[1].toLowerCase() === v.toLowerCase()); if (q) T[r0 + k][c0 + j] = q[0]; } else T[r0 + k][c0 + j] = v; }); });
    $('#fs').innerHTML = form(); save(); calc(); toast(`Đã dán ${rows.length} dòng`, () => { S.v[m][d.t] = o; });
  });
  document.addEventListener('change', async e => {
    if (e.target.id !== 'restore') return; const F = e.target.files[0]; if (!F) return; const o = S;
    try { const d = JSON.parse(await F.text()); if (!d || typeof d.v !== 'object' || !Array.isArray(d.saved)) throw 0; load(d); save(); show(); toast(`Đã nạp ${S.saved.length} cấu kiện`, () => { S = o; }); } catch { toast('Tệp không đúng định dạng sao lưu của trang này'); }
  });
  document.addEventListener('submit', e => e.preventDefault());
  document.addEventListener('click', e => {
    const b = e.target.closest('button,[data-row],#mini'); if (!b) return; const d = b.dataset, s = S.v[cur.id];
    if (b.id === 'mini') { e.preventDefault(); $('#below, #out .err').scrollIntoView(); }
    else if (d.a) { const h = ACT[d.a]; if (h) h(); }
    else if (d.fix) { const m = cur.id, o = structuredClone(s), q = fixes[+d.fix]; Object.assign(s, q.p); save(); show(); toast('Đã sửa số liệu, mục này đạt', () => { S.v[m] = o; }); }
    else if (d.go) { const q = houseItems(last.R).find(x => x[3] === d.go), o = structuredClone(S.v[q[0]]), soil = q[0] === 'mong' || q[0] === 'coc'; Object.assign(S.v[q[0]], houseForm(q[0], q[2])); save(); location.hash = q[0]; setTimeout(() => { const e = $('#mname'); if (e) e.value = q[1]; scrollTo(0, 0); }, 60); toast(soil ? `Đã chuyển ${q[1]}. Lớp đất cần nhập theo khảo sát.` : `Đã chuyển ${q[1]}`, () => { S.v[q[0]] = o; }); }
    else if (d.opt) { const [k, q] = d.opt.split(','), o = structuredClone(s); Object.assign(s, { n1: k, d1: q, n2: '0' }); save(); show(); toast(`Đã chọn ${k}Ø${q}`, () => { S.v.dam = o; }); }
    else if (d.row != null) { selCombo = +d.row; calc(); }
    else if (d.add) { const x = cur.g.flatMap(g => g[1]).find(q => q.id === d.add), T = s[d.add]; if (T.length < (x.max || 30)) T.push([...T[T.length - 1]]); $('#fs').innerHTML = form(); save(); calc(); }
    else if (d.del) { const m = cur.id, k = d.del, o = structuredClone(s[k]); s[k].splice(+d.r, 1); $('#fs').innerHTML = form(); save(); calc(); toast('Đã xoá dòng', () => { S.v[m][k] = o; }); }
    else if (d.open != null) { const r = S.saved[+d.open]; S.v[r.m] = { ...S.v[r.m], ...structuredClone(r.v) }; save(); location.hash = r.m; setTimeout(() => { const q = $('#mname'); if (q) q.value = r.name; }, 60); }
    else if (d.rm != null) { const o = [...S.saved]; S.saved.splice(+d.rm, 1); save(); show(); toast('Đã xoá', () => { S.saved = o; }); }
  });
  // Cầu nối cho mục Bản vẽ
  const API = {
    toast, esc, num, copy, tbl, word: async (name, html) => saveFile(slug(name) + '.docx', await docx([], html), DOCT),
    fields: () => MODS.filter(m => m.g).map(m => ({ id: m.id, t: m.t, fs: m.g.flatMap(g => g[1]).filter(x => !x.op && !x.table && !x.area && (x.u === 'mm' || x.u === 'm')) })).filter(m => m.fs.length),
    set(id, v, go, msg) { const o = structuredClone(S.v[id]); Object.assign(S.v[id], v); save(); if (go) location.hash = id; toast(msg || 'Đã đưa số liệu sang mục tính', () => { S.v[id] = o; }); },
    run(id, v) { const m = MODS.find(q => q.id === id), s = { ...defs(m), ...v }, { i, bad } = read(m, s); return bad.length ? { bad, s } : { R: m.calc(i), i, s }; }
  };
  const route = () => { const h = location.hash.slice(1), m = MODS.find(x => x.id === h); if (h && !m) return; cur = m || MODS[0]; show(); };
  addEventListener('hashchange', route);
  const boot = d => { let o = d && d.v ? d : null; if (!o) try { o = JSON.parse(localStorage.getItem(LS)); } catch { } load(o); route(); if (!$('#main').innerHTML) show(); };
  const hot = window.claude?.hot; hot?.snapshot?.(() => S); hot?.ready ? hot.ready(boot) : boot(hot?.data);
})();
