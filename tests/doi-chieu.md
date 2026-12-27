# Đối chiếu với tính tay

Tạo bằng `npm run doi-chieu -- --ghi`. Lệch ≤ 2 %: OK; 2–5 %: WARNING; > 5 %: BLOCKED.

**APPROVED: 93 đại lượng, 2341 bộ số liệu; 93 OK, 0 WARNING, 0 BLOCKED; 29/29 lỗi cài được phát hiện.**

## 1. Web so với tính tay

| Mục | Đại lượng | Web | Tính tay | Lệch | Lệch lớn nhất | Bộ số ngẫu nhiên | Kết luận |
|---|---|---|---|---|---|---|---|
| Dầm | As cần, mm² | 1 044 | 1 044 | 0 % | 0 % | 300 | OK |
|  | Mu, kNm | 169,6 | 169,6 | 0 % | 0 % |  | OK |
|  | Q dải nén, kN | 501,3 | 501,3 | 0 % | 0 % |  | OK |
|  | Q tiết diện nghiêng, kN | 139,3 | 139,3 | 0 % | 0 % |  | OK |
|  | M nứt, kNm | 25,42 | 25,42 | 0 % | 0 % |  | OK |
|  | Vết nứt dài hạn, mm | 0,2417 | 0,2417 | 0 % | 0 % |  | OK |
|  | Vết nứt ngắn hạn, mm | 0,2959 | 0,2959 | 0 % | 0 % |  | OK |
|  | Võng, mm | 11,18 | 11,18 | 0 % | 0 % |  | OK |
| Cột | e·η phương h, mm | 105,8 | 105,8 | 0 % | 0 % | 14 | OK |
|  | e·η phương b, mm | 20,52 | 20,52 | 0 % | 0 % |  | OK |
|  | Hệ số sử dụng | 0,8553 | 0,8553 | 0,01 % | 0,03 % |  | OK |
| Sàn | M nhịp ngắn, kNm/m | 3,998 | 3,991 | 0,17 % | 0,36 % | 200 | OK |
|  | M nhịp dài, kNm/m | 2,366 | 2,362 | 0,15 % | 0,69 % |  | OK |
|  | M gối ngắn, kNm/m | 7,604 | 7,608 | 0,04 % | 0,16 % |  | OK |
|  | M gối dài, kNm/m | 4,5 | 4,5 | 0,02 % | 0,41 % |  | OK |
|  | As nhịp ngắn, mm²/m | 155,9 | 155,7 | 0,17 % | 0,32 % |  | OK |
|  | As gối ngắn, mm²/m | 300,6 | 300,7 | 0,05 % | 0,18 % |  | OK |
|  | Võng, mm | 2,185 | 2,181 | 0,21 % | 0,71 % |  | OK |
| Móng đơn | R nền, kPa | 223,8 | 223,7 | 0,05 % | 0,50 % | 25 | OK |
|  | p trung bình, kPa | 217,5 | 217,5 | 0 % | 0 % |  | OK |
|  | p mép, kPa | 248,8 | 248,8 | 0 % | 0 % |  | OK |
|  | Lún, cm | 2,455 | 2,456 | 0,02 % | 0,02 % |  | OK |
|  | Hệ số chọc thủng | 0,8833 | 0,8833 | 0 % | 0 % |  | OK |
|  | M cánh l, kNm | 241,6 | 241,6 | 0 % | 0 % |  | OK |
|  | M cánh b, kNm | 186,9 | 186,9 | 0 % | 0 % |  | OK |
|  | As theo l, mm² | 2 121 | 2 121 | 0 % | 0 % |  | OK |
|  | As theo b, mm² | 1 680 | 1 680 | 0 % | 0 % |  | OK |
| Cọc, đài cọc | Rc,u, kN | 1 773 | 1 773 | 0 % | 0 % | 200 | OK |
|  | Rc,d, kN | 1 013 | 1 013 | 0 % | 0 % |  | OK |
|  | R vật liệu, kN | 1 391 | 1 391 | 0 % | 0 % |  | OK |
|  | Pmax, kN | 449,1 | 449,1 | 0 % | 0 % |  | OK |
|  | Pmin, kN | 338 | 338 | 0 % | 0 % |  | OK |
|  | F chọc thủng đài, kN | 0 | 0 | 0 % | 0 % |  | OK |
|  | Khả năng chọc thủng, kN | 2 387 | 2 387 | 0 % | 0 % |  | OK |
|  | M đài phương x, kNm | 204,2 | 204,2 | 0 % | 0 % |  | OK |
|  | As đài x, mm² | 1 020 | 1 020 | 0 % | 0 % |  | OK |
| Lún móng cọc | p đáy khối, kPa | 401,2 | 401,2 | 0 % | 0 % | 25 | OK |
|  | Lún, cm | 3,151 | 3,151 | 0,01 % | 0,01 % |  | OK |
| Cọc chịu tải ngang | Chuyển vị đầu cọc, mm | 4,199 | 4,199 | 0 % | 0 % | 8 | OK |
|  | M lớn nhất, kNm | 29,17 | 29,18 | 0 % | 0,03 % |  | OK |
| Dầm liên tục | M nhịp lớn nhất, kNm | 100,1 | 100,1 | 0 % | 0,01 % | 60 | OK |
|  | M gối nhỏ nhất, kNm | -128 | -128 | 0 % | 0 % |  | OK |
|  | Q lớn nhất, kN | 120,6 | 120,6 | 0 % | 0 % |  | OK |
| Neo, nối thép | Neo kéo, mm | 670 | 670 | 0 % | 0 % | 300 | OK |
|  | Neo nén, mm | 500 | 500 | 0 % | 0 % |  | OK |
|  | Nối kéo, mm | 800 | 800 | 0 % | 0 % |  | OK |
|  | Nối nén, mm | 600 | 600 | 0 % | 0 % |  | OK |
| Gió | Gf | 0,85 | 0,85 | 0 % | 0 % | 300 | OK |
|  | Lực tiêu chuẩn, kN | 678,3 | 678,3 | 0 % | 0 % |  | OK |
|  | Lực tính toán, kN | 1 424 | 1 424 | 0 % | 0,04 % |  | OK |
|  | Mô men lật tiêu chuẩn, kNm | 11 708 | 11 708 | 0 % | 0 % |  | OK |
| Động đất | T1, s | 0,9348 | 0,9348 | 0 % | 0 % | 300 | OK |
|  | Sd/g | 0,0192 | 0,0192 | 0 % | 0 % |  | OK |
|  | Lực cắt đáy, kN | 962,7 | 962,7 | 0 % | 0 % |  | OK |
|  | Lực tầng mái, kN | 175,4 | 175,4 | 0 % | 0 % |  | OK |
|  | Mô men lật, kNm | 19 444 | 19 444 | 0 % | 0 % |  | OK |
| Tổ hợp nội lực | N lớn nhất, kN | 1 904 | 1 904 | 0 % | 0 % | 60 | OK |
|  | N nhỏ nhất, kN | 999 | 999 | 0 % | 0 % |  | OK |
|  | Mx lớn nhất, kNm | 254,4 | 254,4 | 0 % | 0 % |  | OK |
|  | My lớn nhất, kNm | 167,2 | 167,2 | 0 % | 0 % |  | OK |
|  | Q lớn nhất, kN | 119,6 | 119,6 | 0 % | 0 % |  | OK |
|  | Số tổ hợp | 44 | 44 | 0 % | 0 % |  | OK |
| Vách | Hệ số nén uốn | 0,5641 | 0,5641 | 0 % | 0 % | 20 | OK |
|  | Nu ngoài mặt phẳng, kN | 13 376 | 13 376 | 0 % | 0 % |  | OK |
|  | Hệ số cắt | 0,7251 | 0,7251 | 0 % | 0 % |  | OK |
|  | νd | 0,3843 | 0,3843 | 0 % | 0 % |  | OK |
| Dầm thép | σ, MPa | 156,8 | 156,8 | 0 % | 0 % | 200 | OK |
|  | τ, MPa | 42 | 42 | 0 % | 0 % |  | OK |
|  | σ tương đương, MPa | 136,8 | 136,8 | 0 % | 0,23 % |  | OK |
|  | φb | 1 | 1 | 0 % | 0 % |  | OK |
|  | Hệ số ổn định tổng thể | 0,6718 | 0,6718 | 0 % | 0 % |  | OK |
|  | Võng, mm | 8,918 | 8,918 | 0 % | 0 % |  | OK |
| Cột thép | λx | 35,61 | 35,61 | 0 % | 0 % | 100 | OK |
|  | λy | 33,82 | 33,82 | 0 % | 0 % |  | OK |
|  | σ bền, MPa | 151,7 | 151,7 | 0,02 % | 0,06 % |  | OK |
|  | φx | 0,9273 | 0,9272 | 0,01 % | 1,32 % |  | OK |
|  | φy | 0,8811 | 0,8851 | 0,45 % | 0,66 % |  | OK |
|  | Hệ số ngoài mặt phẳng | 0,6206 | 0,6177 | 0,46 % | 0,67 % |  | OK |
| Liên kết mặt bích | Kéo bu lông, kN | 58,44 | 58,44 | 0 % | 0 % | 200 | OK |
|  | Cắt bu lông, kN | 10 | 10 | 0 % | 0 % |  | OK |
|  | Hệ số kéo | 0,5289 | 0,5289 | 0 % | 0 % |  | OK |
|  | Hệ số cắt | 0,1066 | 0,1066 | 0 % | 0 % |  | OK |
|  | Kéo và cắt | 0,5395 | 0,5395 | 0 % | 0 % |  | OK |
| Sơ bộ nhà | Tĩnh tải sàn, kN/m² | 6,275 | 6,275 | 0 % | 0 % | 12 | OK |
|  | D1: M gối, kNm | 232,8 | 232,4 | 0,14 % | 0,20 % |  | OK |
|  | D1: M nhịp, kNm | 114,7 | 115 | 0,22 % | 0,29 % |  | OK |
|  | D1: Q, kN | 148,8 | 148,6 | 0,15 % | 0,22 % |  | OK |
|  | D2: M gối, kNm | 537,9 | 537,5 | 0,06 % | 0,21 % |  | OK |
|  | D2: M nhịp, kNm | 358,1 | 358,3 | 0,07 % | 0,26 % |  | OK |
|  | D2: Q, kN | 298,2 | 298 | 0,08 % | 0,21 % |  | OK |
|  | C1: N, kN | 2 943 | 2 943 | 0,01 % | 0,03 % |  | OK |
|  | C1: M tầng 1, kNm | 224,2 | 224,2 | 0 % | 0,19 % |  | OK |
|  | Chuyển vị đỉnh theo L2, mm | 6,123 | 6,123 | 0 % | 0,02 % |  | OK |

## 2. Thử cài lỗi vào lõi, lệnh có phát hiện không

| Mục | Lỗi cài | Lộ ra ở | Lệch | Kết luận |
|---|---|---|---|---|
| Dầm | Rs CB400-V 350 → 365 | Mu, kNm | 4,29 % | phát hiện |
| Dầm | Hệ số cốt đai 0,75 → 0,8 | Q tiết diện nghiêng, kN | 5,06 % | phát hiện |
| Sàn | Hệ số từ biến B25 2,5 → 3 | Võng, mm | 12,11 % | phát hiện |
| Dầm | φ1 vết nứt dài hạn 1,4 → 1,3 | Vết nứt dài hạn, mm | 7,14 % | phát hiện |
| Dầm | εb1,red dài hạn 0,0028 → 0,0032 | Võng, mm | 5,77 % | phát hiện |
| Cột | kb: 0,15 → 0,2 | e·η phương b, mm | 6,21 % | phát hiện |
| Cột | Độ lệch tâm ngẫu nhiên h/30 → h/20 | e·η phương b, mm | 50,00 % | phát hiện |
| Sàn | Hệ số vượt tải bản thân 1,1 → 1,2 | As gối ngắn, mm²/m | 5,70 % | phát hiện |
| Móng đơn | Hệ số lún 0,8 → 0,75 | Lún, cm | 6,27 % | phát hiện |
| Móng đơn | Hệ số B của nền | R nền, kPa | 3,45 % | phát hiện |
| Cọc, đài cọc | Vùng lấy N mũi 4d → 8d | Rc,d, kN | 23,74 % | phát hiện |
| Cọc, đài cọc | Bỏ γ0 | Rc,d, kN | 13,04 % | phát hiện |
| Dầm liên tục | Hoạt tải không cách nhịp | M nhịp lớn nhất, kNm | 23,17 % | phát hiện |
| Neo, nối thép | η1 2,5 → 2,25 | Neo kéo, mm | 15,00 % | phát hiện |
| Gió | Hệ số 2,01 → 2,1 | Lực tính toán, kN | 4,49 % | phát hiện |
| Gió | Độ cản ξ | Lực tính toán, kN | 9,03 % | phát hiện |
| Động đất | λ 0,85 → 1 | Mô men lật, kNm | 17,65 % | phát hiện |
| Tổ hợp nội lực | ψ tải thứ hai 0,9 → 0,8 | N nhỏ nhất, kN | 50,25 % | phát hiện |
| Dầm thép | φb: 0,68 → 0,75 | φb | 8,13 % | phát hiện |
| Cột thép | Đường cong φ loại c | φy | 14,31 % | phát hiện |
| Liên kết mặt bích | Bỏ hệ số 0,9 nhóm bu lông | Hệ số cắt | 10,00 % | phát hiện |
| Vách | Rsc CB400-V → 300 | Hệ số nén uốn | 3,06 % | phát hiện |
| Lún móng cọc | Hệ số lún 0,8 → 0,75 | Lún, cm | 5,68 % | phát hiện |
| Cọc chịu tải ngang | Bề rộng quy ước 1,5d + 0,5 → 1,5d | Chuyển vị đầu cọc, mm | 56,47 % | phát hiện |
| Sơ bộ nhà | Hoạt tải chỉ chất toàn phần | D2: M nhịp, kNm | 7,51 % | phát hiện |
| Sơ bộ nhà | Bản truyền tải thành dải đều | C1: M tầng 1, kNm | 44,67 % | phát hiện |
| Sơ bộ nhà | Khung không xoay thanh theo chuyển vị tầng | Chuyển vị đỉnh theo L2, mm | 97,52 % | phát hiện |
| Sơ bộ nhà | Gió 2,1 → 1,2 | D1: M nhịp, kNm | 38,91 % | phát hiện |
| Sơ bộ nhà | Quên phản lực dầm phụ | D2: M nhịp, kNm | 79,86 % | phát hiện |

## 3. Giả thiết của lõi so với cách tính tay khác

| Mục | Giả thiết trên web | Cách đối chiếu | Web | Đối chiếu | Chênh | Nhận xét |
|---|---|---|---|---|---|---|
| Dầm | Quét tiết diện nghiêng tới C = 3h0 | Qmin = √(4,5·Rbt·b·h0²·qsw), C ≤ 2h0 | 139 kN | 170 kN | 17,84 % | web an toàn hơn |
| Cột | Mô hình biến dạng 8.1.2.7 | Nội lực giới hạn 8.1.2.4, khối chữ nhật (4 mức N, lấy mức lệch nhất) | 260 kNm | 264 kNm | 1,75 % | tương đương |
| Sàn | Võng bản: dải giữa × 1,12 | Tấm đàn hồi ngàm bốn cạnh (Timoshenko) | 2,19 mm | 2,02 mm | 8,39 % | web an toàn hơn |
| Móng đơn | Móng và đất đắp lấy 20 kN/m³ | Bê tông 25, đất 18 theo thể tích thật | 218 kPa | 218 kPa | 0,23 % | tương đương |
| Móng đơn | Chọc thủng kể toàn bộ mô men chân cột | Kể một nửa mô men | 0,883 | 0,788 | 12,10 % | web an toàn hơn |
| Cọc, đài cọc | αp, fL nội suy biểu đồ G.2 trên trục lôgarit | Nội suy trên trục thường | 1 013 kN | 1 024 kN | 1,03 % | tương đương |
| Lún móng cọc | Khối quy ước mở rộng nửa bước cọc | Khối quy ước mở rộng góc φtb/4 (φtb = 15°), kể trọng lượng khối | 3,15 cm | 0,884 cm | 256,36 % | web an toàn hơn |
| Cọc chịu tải ngang | Nền nhiều lớp, giải số | Hệ số Reese–Matlock đầu ngàm, K của lớp mặt | 4,2 mm | 4,21 mm | 0,27 % | tương đương |
| Gió | ze theo bậc, gió hút lấy k(H) | k tính đúng cao độ từng tầng | 678 kN | 600 kN | 13,07 % | web an toàn hơn |
| Dầm thép | Bỏ góc lượn của thép hình cán | Wx = 1 190 cm³ theo catalô JIS G 3192 | 157 MPa | 151 MPa | 3,64 % | web an toàn hơn |
| Dầm thép | Mô men tới hạn theo ψ của SP 16 (uốn thuần tuý, l = 6 m) | Nghiệm đàn hồi chính xác của Timoshenko | 230 kNm | 268 kNm | 14,16 % | web an toàn hơn |
