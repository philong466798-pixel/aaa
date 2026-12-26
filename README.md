# Tính kết cấu TCVN

Trang web tính kết cấu bê tông cốt thép, nền móng và tải gió theo tiêu chuẩn Việt Nam. Mở `index.html` bằng trình duyệt là dùng được, không cần cài đặt hay máy chủ.

| Mục | Nội dung | Tiêu chuẩn |
|---|---|---|
| Dầm | Uốn (chữ nhật, chữ T, cốt kép), cắt, vết nứt, độ võng | TCVN 5574:2018 |
| Cột | Nén lệch tâm xiên, nhiều tổ hợp, uốn dọc, biểu đồ N–M | TCVN 5574:2018 |
| Sàn | Bản kê 4 cạnh, bản dầm, nứt, võng | TCVN 5574:2018 |
| Móng đơn | R nền, áp lực, lún cộng lớp, chọc thủng, uốn, cắt | TCVN 9362:2012, 5574:2018 |
| Cọc | Sức chịu tải theo SPT và vật liệu, tải lên từng cọc | TCVN 10304:2014, 2025 |
| Dầm liên tục | Biểu đồ bao M, Q; chuyển thẳng sang mục Dầm | Phương pháp chuyển vị |
| Gió | Lực gió theo tầng | TCVN 2737:2023 |
| Neo, nối; Tra bảng; Tổng hợp | Chiều dài neo nối, diện tích thép, danh sách cấu kiện | TCVN 5574:2018 |

## Mã nguồn

- `js/engine.js`: lõi tính toán, không phụ thuộc giao diện
- `js/draw.js`: hình vẽ SVG
- `js/app.js`: ô nhập, thuyết minh, lưu trữ (localStorage)
- `tests/`: kiểm thử bằng lời giải độc lập, chạy `npm test`

## Giả thiết cần biết

- Cột tính theo mô hình biến dạng phi tuyến; độ lệch tâm ngẫu nhiên xét ở cả hai phương (thiên về an toàn).
- Rsc của CB500-V lấy 400 MPa.
- Mô men bản kê 4 cạnh theo phương pháp Marcus, trùng các bảng tra thông dụng. Độ võng bản hai phương là gần đúng.
- Gió hút lấy k(ze = H) cho cả mặt khuất gió (thiên về an toàn).
- R nền áp dụng cho nhà không tầng hầm.
- **Cần đối chiếu:** hệ số SPT của TCVN 10304:2025 (Bảng D.1, γk) lấy từ tài liệu thứ cấp và AIJ; công thức đơn giản của Gf khi T1 > 1 s (Phụ lục E, TCVN 2737:2023).
- Chưa có: kháng chấn TCVN 9386, kết cấu thép TCVN 5575, lún móng cọc, cọc chịu tải ngang.

Kết quả chỉ hỗ trợ tính toán; kỹ sư chủ trì kiểm tra và chịu trách nhiệm.
