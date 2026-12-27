# Tính kết cấu TCVN

Trang web tính kết cấu bê tông cốt thép, nền móng, kết cấu thép, tải trọng và soát bản vẽ theo tiêu chuẩn Việt Nam. Mở `index.html` bằng trình duyệt là dùng được, không cần cài đặt hay máy chủ. Số liệu và bản vẽ chỉ nằm trên máy người dùng.

| Nhóm | Mục | Nội dung | Tiêu chuẩn |
|---|---|---|---|
| Sơ bộ | Từ kích thước nhà | Chọn loại nhà, nhập lưới cột, số tầng: hoạt tải, nội lực khung, tiết diện, thép và cách bố trí của dầm, cột, sàn, móng | TCVN 2737:2023, 5574:2018 |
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

## Mục Từ kích thước nhà

- Hoạt tải theo loại phòng lấy từ TCVN 2737:2023, Bảng 4; hệ số tin cậy 1,3 (8.3.5). Tiêu chuẩn chỉ cho tải, nội lực do trang tính từ khung.
- Khung phẳng từng phương, chân cột ngàm, giải bằng phương pháp chuyển vị. Bản truyền tải về dầm theo đường phân giác; có thể thêm một dầm phụ. Hoạt tải chất từng nhịp của từng tầng, cộng phần bất lợi; gió theo 10.2; tổ hợp theo 6.4.
- Tiết diện tự tăng đến khi dầm, cột, sàn và chuyển vị ngang đều đạt, hoặc nhập tay. Thép chọn theo diện tích nhỏ nhất qua hết các điều kiện của mục Dầm, Cột, Sàn, Móng đơn, Cọc.
- Bố trí: thanh chạy suốt, đoạn tăng cường tại gối cắt theo biểu đồ bao, đai hai vùng, cốt treo tại dầm phụ, vùng đai dày của cột, thép mũ sàn.
- Từng cấu kiện mở được ở mục tính riêng, lưu cả bộ vào hồ sơ, xuất Word.
- Chưa kể: động đất, xoắn, vách và lõi, mặt bằng không đều, móng lệch tâm. Độ cứng lấy theo tiết diện nguyên. Đây là bước sơ bộ, hồ sơ thi công phải tính trên mô hình không gian.

## Mục Bản vẽ

- Phóng, dời, bật tắt lớp, tìm chữ (gõ không dấu cũng được), đo dài và đo diện tích có bắt điểm. Tỉ lệ tự nhận từ chuỗi kích thước, từ b × h của mặt cắt hoặc dòng "TL 1/…"; chỉnh lại được theo một kích thước đã biết.
- Nhận tiết diện dầm, cột từ mặt cắt (b, h, thép trên, thép dưới, đai), tính ngay khả năng chịu lực và cấu tạo, đưa số liệu sang mục tính.
- Soát ghi chú: cường độ vật liệu so với TCVN, tiêu chuẩn cũ, chuỗi kích thước cộng sai, nhịp trục lệch giữa các tờ, tên trục lặp, chiều cao tầng lệch cao độ, nhãn tầng lệch giữa các tờ, thép mặt cắt lệch mặt đứng, bảng thống kê thép (chiều dài, trọng lượng), tỉ lệ ghi sai. Xuất biên bản Word.
- Chữ mã VNI và TCVN3 (.Vn) được chuyển sang Unicode.
- Chưa đọc thẳng DWG: lưu sang DXF bằng lệnh SAVEAS. PDF có chữ đã chuyển thành nét hoặc bản quét thì chỉ xem và đo được.
- Phần nhận dạng có thể sót hoặc nhầm, người soát phải xem lại từng mục.

## Tool ETABS

Thư mục `etabs/` là chương trình riêng, tự gán tải trọng và tổ hợp TCVN vào mô hình đang mở trong ETABS. Xem `etabs/HUONG-DAN.md`.

## Mã nguồn

- `js/engine*.js`: lõi tính toán, không phụ thuộc giao diện
- `js/dxf.js`, `js/pdfgeom.js`, `js/detect.js`: đọc DXF, lấy nét và chữ từ PDF, nhận dạng và soát
- `js/viewer.js`: khung xem bản vẽ; `js/draw.js`: hình SVG; `js/draw-house.js`: hình cho mục sơ bộ; `js/app.js`: ô nhập, thuyết minh, lưu trữ; `js/docx.js`: tạo tệp Word
- `js/data-ag.js`: gia tốc nền theo địa danh
- `vendor/pdfjs/`: pdf.js 3.11.174 của Mozilla, giấy phép Apache-2.0
- `tests/`: kiểm thử bằng lời giải độc lập, chạy `npm test`; riêng tool ETABS chạy `python -m pytest tests/test_etabs.py`

## Đối chiếu với tính tay

`npm run doi-chieu` tính lại 17 mục bằng lời giải viết riêng (`tests/doi-chieu-tay.js`, không gọi hàm nào của lõi), rồi in bảng web so với tính tay.

- Mỗi mục so ở số liệu mẫu và hàng chục đến hàng trăm bộ số ngẫu nhiên. Lệch ≤ 2 % là OK, 2–5 % là WARNING, > 5 % là BLOCKED và lệnh thoát với mã 1.
- Lệnh tự cài lần lượt 29 lỗi nhỏ vào lõi (đổi một hệ số) để chắc rằng nó phát hiện được.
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
- Mục sơ bộ: hệ số l0/L của cột (mặc định 1,2 cho khung tự chịu gió) và quy tắc cắt thép dầm (điểm cắt lý thuyết kéo thêm max của h0, 20d, Q/2qsw + 5d) **cần đối chiếu** với TCVN 5574:2018; vùng đai dày của cột theo TCVN 9386.
- Chưa có: khung không gian, sàn phẳng ứng lực trước, móng băng và bè, tường chắn, chiều dày mặt bích thép và lực nhổ thêm.

Kết quả chỉ hỗ trợ tính toán; kỹ sư chủ trì kiểm tra và chịu trách nhiệm.
