# Tải trọng TCVN cho ETABS

Tự gán tĩnh tải, hoạt tải, gió, động đất và tổ hợp theo TCVN vào mô hình đang mở trong ETABS, rồi xuất thuyết minh.

## Cách dùng

Cần Windows, ETABS và Python 3.9 trở lên (lúc cài chọn "Add python.exe to PATH").

1. Tải cả thư mục `etabs` về máy. Mở ETABS và mô hình đã lưu, có sàn và diaphragm.
2. Bấm đúp `chay.bat`. Lần đầu chương trình tự cài `comtypes`. Trang nhập liệu mở trên trình duyệt.
3. Bấm **Đọc mô hình đang mở**, nhập số liệu, bấm **Gán vào ETABS**.
4. Đọc mục "Cần xem lại" và bảng so phản lực đáy trong thuyết minh. Tệp HTML nằm cạnh mô hình.

Xem trước không cần ETABS: `chay.bat --thu`. Chạy theo cấu hình đã lưu: `chay.bat --cau-hinh tai-trong-tcvn.json`.

Mặc định tool lưu mô hình thành `<tên>_TCVN.EDB` và làm trên bản đó, tệp gốc giữ nguyên. Mọi thứ tool tạo ra có tiền tố `TV-`. Chạy lại thì tải và tổ hợp `TV-` cũ được thay, không cộng dồn; tổ hợp `TV-` sửa tay sẽ mất.

## Tool làm gì

| Bước | Nội dung | Điều khoản |
|---|---|---|
| Tĩnh tải | Bản thân (γf 1,1; thép 1,05), hoàn thiện 1,3, tường 1,1, vách ngăn tạm 1,2 (dài hạn) | 2737, Bảng 1, 3; 5.4 |
| Hoạt tải | Theo khu vực A đến L, mỗi nhóm một mẫu tải | 2737, Bảng 2, 4, 5 |
| Khối lượng | Tĩnh tải + φ·ψ2·hoạt tải | 9386-1, 3.2.4, 4.2.4 |
| Dao động riêng | Tự tăng số dạng đến khi đủ 90 % khối lượng; lấy T1 từng phương | 9386-1, 4.3.3.3.1 |
| Gió | W3s,10·k(ze)·c·Gf theo tầng; T1 > 1 s thì tính Gf đầy đủ | 2737, mục 10 |
| Động đất | Phổ phản ứng, lệch tâm 5 %; hoặc lực tĩnh ngang cho nhà đều đặn | 9386-1, 3.2.2.5, 4.3.3 |
| Tổ hợp | Cơ bản, đặc biệt, động đất, tiêu chuẩn, dài hạn và các tổ hợp bao | 2737, mục 6; 9386-1, 3.2.4 |
| Tự kiểm | So phản lực đáy của ETABS với lực đã tính | |

Lực gió và lực tĩnh ngang được chia lên đầu cột, vách của tầng, hợp lực đúng vị trí cần đặt.

## Dùng cho các loại công trình

- **Nhà ở, văn phòng, khách sạn, trường, bệnh viện, thương mại, bãi xe, kho:** chọn khu vực theo tầng; chỗ khác công năng thì tạo Group.
- **Nhà có hầm:** nhập cao độ mặt đất. Tầng từ mặt đất trở xuống không nhận gió.
- **Mặt bằng chữ L, U, Y, X:** nhập kích thước tương đương theo Hình E.1.
- **Tháp, trụ, bồn, ống khói:** chọn dạng Tháp, nhập cx (Phụ lục F). Hệ số γI và q cho loại này không thuộc phần nhà của 9386-1, phải nhập q và xem lại.
- **Nhà thép, liên hợp:** nhập q từng phương.
- **Nhà công nghiệp:** cầu trục, gió lên mái dốc, nhiệt phải gán tay, rồi khai ở "Mẫu tải đã có trong mô hình" để vào tổ hợp. Các vị trí cầu trục ghi cùng một nguồn thì mỗi tổ hợp chỉ lấy một.

## Phải kiểm trước khi dùng cho hồ sơ

- **Chưa chạy trên ETABS thật.** Tool mới được kiểm thử trên mô hình giả lập. Lần đầu hãy thử với một mô hình nhỏ và so với tính tay.
- **TCVN 9386-1:2025:** phổ, γI, ψ2, φ, q lấy theo dự thảo 9386-1:202X trên ibst.vn. Đối chiếu với bản ban hành.
- **agR** theo Phụ lục H bản 2012, địa danh cũ. **V3s,50** nếu để 0 thì ước từ W0. Cả hai cần đối chiếu QCVN 02.
- T1 dùng cho Gf là dạng chính của phương đang xét. Độ cứng tiết diện lấy theo mô hình, tool không giảm độ cứng do nứt.
- Gió khuất lấy k tại đỉnh nhà cho mọi tầng (thiên về an toàn). Không kể gió xiên và xoắn do gió.
- ψ2 của khu chăn nuôi lấy 0,6 vì 9386-1 không nêu.
- Chưa có: giảm hoạt tải theo diện tích và số tầng (6.7, 6.8), hoạt tải lệch nhịp, kiểm tra chuyển vị tầng, P-Δ.

## Lỗi hay gặp

- **Không bám được vào ETABS:** chạy ETABS và `chay.bat` cùng quyền (cùng thường hoặc cùng Run as administrator).
- **Không tạo được hàm phổ:** tạo hàm từ tệp `TV-PHOX.txt`, `TV-PHOY.txt` cạnh mô hình (cột T và Sd/g), sau đó tự tạo trường hợp phổ; hoặc dùng phương pháp lực tĩnh ngang nếu nhà đủ điều kiện.

Mã nguồn: `tcvn.py` công thức, `ket_noi.py` gọi ETABS, `quy_trinh.py` các bước, `bao_cao.py` thuyết minh, `mo_hinh_gia.py` mô hình giả lập.
