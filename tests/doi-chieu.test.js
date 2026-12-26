// Lệnh đối chiếu với tính tay, bản rút gọn để chạy cùng npm test. Bản đầy đủ: npm run doi-chieu
const test = require('node:test'), assert = require('node:assert'), D = require('./doi-chieu.js'), KC = D.napLoi();
for (const id in D.MUC) test('Đối chiếu tính tay: ' + D.MUC[id].t, () => { for (const q of D.chay(KC, id, 0.25).kq) assert.ok(q.x <= 2, `${q.k}: lệch ${q.x.toFixed(2)} % với ${JSON.stringify(q.i)}`); });
test('Đối chiếu phát hiện được lỗi cài vào lõi', () => { for (const q of D.thuLoi(D.LOI.filter((_, k) => k % 3 === 0))) assert.ok(q.bat, `bỏ sót: ${q.t}`); });
test('Giả thiết của lõi không có lợi hơn cách đối chiếu quá 5 %', () => { for (const q of D.giaThiet(KC)) assert.ok(q.lech > -5, `${q.gt}: ${q.lech.toFixed(1)} %`); });
test('Cọc đầu tự do: mô men dương làm tăng chuyển vị như lực H đặt cao hơn', () => { const v = { ...D.MUC['coc-ngang'].vao, head: 'free', H: 50, D: 800 }, y = o => KC.lateral({ ...v, ...o }).out.p, a = y({ M: 30 })[0].y, b = y({ M: 0, e0: 0.6 }).reduce((m, q) => Math.abs(q.z - 0.6) < Math.abs(m.z - 0.6) ? q : m).y; assert.ok(a > y({ M: 0 })[0].y); assert.ok(Math.abs(a / b - 1) < 0.02, `${a} ${b}`); });
