# Tính kết cấu TCVN

Trang web tính kết cấu bê tông cốt thép, nền móng, kết cấu thép, tải trọng và soát bản vẽ theo tiêu chuẩn Việt Nam. Mở `index.html` bằng trình duyệt là dùng được, không cần cài đặt hay máy chủ. Số liệu và bản vẽ chỉ nằm trên máy người dùng.

| Nhóm | Mục | Nội dung | Tiêu chuẩn |
|---|---|---|---|
| Bê tông | Dầm | Uốn (chữ nhật, chữ T, cốt kép), cắt, vết nứt, độ võng, gợi ý phương án thép | TCVN 5574:2018 |
| | Cột | Chữ nhật và tròn, nén lệch tâm xiên, nhiều tổ hợp, uốn dọc, biểu đồ N–M | TCVN 5574:2018 |
| | Sàn | Bản kê 4 cạnh, bản dầm, nứt, võng | TCVN 5574:2018 |
| | Vách | Nén uốn, cắt, vùng biên, cấu tạo kháng chấn | TCVN 5574:2018, 9386 |
| | Dầm liên tục | Biểu đồ bao M, Q; chuyển sang mục Dầm | Phương pháp chuyển vị |
| | Neo, nối thép | Chiều dài neo, nối | TCVN 5574:2018 |
| Nền móng | Móng đơn | R nền, áp lực, lún cộng lớp, chọc thủng, uốn, cắt | TCVN 9362:2012, 5574:2018 |
| | Cọc | Sức chịu tải theo SPT và vật liệu, tải lên từng cọc, tính đài | TCVN 10304:2014, 2025 |
| | Lún móng cọc | Khối móng quy ước, lún xuyên, nén đàn hồi thân cọc | TCVN 10304 |
| | Cọc chịu tải ngang | Dầm trên nền đàn hồi, áp lực lên đất, bền thân cọc | TCVN 10304, Phụ lục A |
| Kết cấu thép | Dầm, cột, liên kết | Bền, ổn định tổng thể và cục bộ, võng; bu lông, mặt bích, đường hàn | TCVN 5575:2024 |
| Tải trọng | Gió, động đất, tổ hợp | Lực theo tầng; phổ thiết kế; tự lập tổ hợp cơ bản và động đất | TCVN 2737:2023, 9386 |
| Bản vẽ | Xem, đo, soát | Mở PDF, DXF, PNG, JPG; xem phần dưới | |
| Hồ sơ | Tổng hợp, tra bảng | Danh sách cấu kiện, xuất Word, in, sao lưu | |

Mục nào không đạt thì trang liệt kê cách sửa (tăng thép, giảm bước đai, tăng tiết diện, đổi vật liệu…). Mỗi cách đã được tính lại đủ mọi điều kiện trước khi đưa ra và bấm Áp dụng là số liệu đổi theo.

## Mục Bản vẽ

- Phóng, dời, bật tắt lớp, tìm chữ (gõ không dấu cũng được), đo dài và đo diện tích có bắt điểm. Tỉ lệ tự nhận từ chuỗi kích thước, từ b × h của mặt cắt hoặc dòng "TL 1/…"; chỉnh lại được theo một kích thước đã biết.
- Nhận tiết diện dầm, cột từ mặt cắt (b, h, thép trên, thép dưới, đai), tính ngay khả năng chịu lực và cấu tạo, đưa số liệu sang mục tính.
- Soát ghi chú: cường độ vật liệu so với TCVN, tiêu chuẩn cũ, chuỗi kích thước cộng sai, nhịp trục lệch giữa các tờ, tên trục lặp, chiều cao tầng lệch cao độ, nhãn tầng lệch giữa các tờ, thép mặt cắt lệch mặt đứng, bảng thống kê thép (chiều dài, trọng lượng), tỉ lệ ghi sai. Xuất biên bản Word.
- Chữ mã VNI và TCVN3 (.Vn) được chuyển sang Unicode.
- Chưa đọc thẳng DWG: lưu sang DXF bằng lệnh SAVEAS. PDF có chữ đã chuyển thành nét hoặc bản quét thì chỉ xem và đo được.
- Phần nhận dạng có thể sót hoặc nhầm, người soát phải xem lại từng mục.

## Mã nguồn

- `js/engine*.js`: lõi tính toán, không phụ thuộc giao diện
- `js/dxf.js`, `js/pdfgeom.js`, `js/detect.js`: đọc DXF, lấy nét và chữ từ PDF, nhận dạng và soát
- `js/viewer.js`: khung xem bản vẽ; `js/draw.js`: hình SVG; `js/app.js`: ô nhập, thuyết minh, lưu trữ; `js/docx.js`: tạo tệp Word
- `js/data-ag.js`: gia tốc nền theo địa danh
- `vendor/pdfjs/`: pdf.js 3.11.174 của Mozilla, giấy phép Apache-2.0
- `tests/`: kiểm thử bằng lời giải độc lập, chạy `npm test`

## Đối chiếu với tính tay

`npm run doi-chieu` tính lại 16 mục bằng lời giải viết riêng (`tests/doi-chieu-tay.js`, không gọi hàm nào của lõi), rồi in bảng web so với tính tay.

- Mỗi mục so ở số liệu mẫu và hàng chục đến hàng trăm bộ số ngẫu nhiên. Lệch ≤ 2 % là OK, 2–5 % là WARNING, > 5 % là BLOCKED và lệnh thoát với mã 1.
- Lệnh tự cài lần lượt 24 lỗi nhỏ vào lõi (đổi một hệ số) để chắc rằng nó phát hiện được.
- Phần cuối đổi từng giả thiết của lõi sang cách tính khác và cho biết web an toàn hơn hay kém hơn bao nhiêu.
- Chạy vài mục: `npm run doi-chieu -- mong coc`. Ghi ra `tests/doi-chieu.md`: `npm run doi-chieu -- --ghi`.
- Lệnh này bắt lỗi tính và lỗi lập trình. Nó không bắt được chỗ hiểu sai tiêu chuẩn mà cả hai lời giải cùng mắc; các mục ghi "cần đối chiếu" bên dưới vẫn phải mở tiêu chuẩn ra xem.

## Giả thiết cần biết

- Cột và vách tính theo mô hình biến dạng phi tuyến; độ lệch tâm ngẫu nhiên của cột xét ở cả hai phương (thiên về an toàn).
- Rsc của CB500-V lấy 400 MPa.
- Chọc thủng móng đơn kể toàn bộ mô men chân cột; có thể chọn một nửa. Phần mô men không quá 0,5F/Fb,ult: **cần đối chiếu** với TCVN 5574:2018, 8.1.6.
- Cọc chịu tải ngang, đầu tự do: M dương khi cùng chiều lật với H.
- Mô men bản kê 4 cạnh theo phương pháp Marcus, trùng các bảng tra thông dụng. Độ võng bản hai phương là gần đúng.
- R nền áp dụng cho nhà không tầng hầm.
- Động đất dùng phương pháp tĩnh lực ngang tương đương, chỉ cho nhà đều đặn theo mặt đứng.
- **Cần đối chiếu với bản tiêu chuẩn chính thức:** kết cấu thép viết theo SP 16.13330.2017, là cơ sở biên soạn TCVN 5575:2024; hệ số SPT của TCVN 10304:2025 lấy từ dự thảo; phổ và gia tốc nền của TCVN 9386 lấy từ dự thảo bản mới và Phụ lục H bản 2012; công thức đơn giản của Gf khi T1 > 1 s (TCVN 2737:2023, Phụ lục E).
- Chưa có: khung không gian, sàn phẳng ứng lực trước, móng băng và bè, tường chắn, chiều dày mặt bích thép và lực nhổ thêm.

Kết quả chỉ hỗ trợ tính toán; kỹ sư chủ trì kiểm tra và chịu trách nhiệm.
