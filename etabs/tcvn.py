"""Lõi tính tải trọng, không phụ thuộc ETABS.

Gió, hoạt tải, tổ hợp : TCVN 2737:2023.
Động đất              : TCVN 9386-1 (số liệu lấy từ dự thảo TCVN 9386-1:202X đăng trên ibst.vn; cần đối chiếu
                        với bản ban hành TCVN 9386-1:2025).
Đơn vị: kN, m, s. Gia tốc tính theo g.
"""
import itertools
import math
from dataclasses import dataclass, field

G9 = 9.81


class LoiSoLieu(ValueError):
    """Số liệu nhập không hợp lệ; nội dung lỗi đưa thẳng cho người dùng."""


# ---------------------------------------------------------------- Hoạt tải: Bảng 2, 4, 5
# nhóm: (mô tả, ψ2 [9386-1 Bảng 3.5], φ [Bảng 4.2; None = các tầng loại A–C, người dùng chọn 0,8 hoặc 0,5],
#        dài hạn?, γf, hệ số giảm cho phần dài hạn [8.3.3, 8.5.4])
NHOM = {
    "A": ("Khu vực ở", 0.3, None, False, 1.3, 0.35),
    "B": ("Làm việc, văn phòng, kỹ thuật", 0.3, None, False, 1.3, 0.35),
    "C": ("Tập trung đông người", 0.6, None, False, 1.3, 0.35),
    "D": ("Thương mại", 0.6, 1.0, False, 1.3, 0.35),
    "E": ("Kho", 0.8, 1.0, True, 1.2, 1.0),
    "F": ("Đỗ xe ≤ 30 kN", 0.6, 1.0, False, 1.2, 0.6),
    "G": ("Đỗ xe 30–160 kN", 0.3, 1.0, False, 1.2, 0.35),
    "H": ("Mái chỉ để sửa chữa", 0.0, 1.0, False, 1.3, 0.0),
    "MC": ("Mái có sử dụng, đông người", 0.6, 1.0, False, 1.3, 0.35),
    "MA": ("Mái có sử dụng, nghỉ ngơi", 0.3, 1.0, False, 1.3, 0.35),
    "L": ("Chăn nuôi", 0.6, 1.0, False, 1.3, 0.35),  # 9386 không nêu ψ2 cho loại này: lấy 0,6
}
KHU_VUC = {
    "A1": ("Căn hộ, phòng ngủ, khách sạn, bệnh viện, bếp, vệ sinh", 1.5, "A"),
    "A1b": ("Ban công, lô gia nhà ở", 2.0, "A"),
    "A2": ("Sảnh, hành lang, cầu thang nhà ở", 3.0, "A"),
    "B1": ("Phòng làm việc, văn phòng", 2.0, "B"),
    "B1b": ("Ban công, lô gia nhà làm việc", 2.5, "B"),
    "B2": ("Phòng y tế, thí nghiệm, phòng máy tính, dịch vụ", 2.0, "B"),
    "B3": ("Gian kỹ thuật", 2.0, "B"),
    "B4": ("Sảnh, hành lang, cầu thang nhà làm việc", 3.0, "B"),
    "B5": ("Khu bảo dưỡng, sửa chữa thiết bị trong xưởng", 1.5, "B"),
    "C1.1": ("Phòng học, lễ tân", 2.0, "C"),
    "C1.2": ("Phòng đọc sách", 2.0, "C"),
    "C1.3": ("Phòng ăn, nhà hàng", 3.0, "C"),
    "C1.4": ("Sảnh, hành lang, cầu thang trường học, nhà hàng", 3.0, "C"),
    "C2": ("Rạp, hội trường, phòng họp, ghế cố định và sảnh", 4.0, "C"),
    "C3": ("Triển lãm, bảo tàng, trưng bày", 4.0, "C"),
    "C4": ("Phòng tập, khiêu vũ", 4.0, "C"),
    "C5": ("Khán đài, sân khấu, tập trung rất đông, gian lánh nạn", 5.0, "C"),
    "D1": ("Cửa hàng bán lẻ", 4.0, "D"),
    "D2": ("Siêu thị, trung tâm thương mại", 5.0, "D"),
    "E1": ("Kho thương mại", 5.0, "E"),
    "E2": ("Kho xưởng, công nghiệp (trị số tối thiểu)", 3.0, "E"),
    "E3": ("Kho sách, lưu trữ (trị số tối thiểu)", 5.0, "E"),
    "F": ("Đỗ xe ≤ 30 kN", 3.5, "F"),
    "Fd": ("Đường dốc, lối vào hầm, xe ≤ 30 kN", 5.0, "F"),
    "G": ("Đỗ xe 30–160 kN", 5.0, "G"),
    "Gd": ("Đường dốc, lối vào hầm, xe 30–160 kN", 7.0, "G"),
    "H": ("Mái không sử dụng", 0.3, "H"),
    "I1": ("Mái có sử dụng, tập trung đông người", 4.0, "MC"),
    "I2": ("Mái có sử dụng, nghỉ ngơi", 1.5, "MA"),
    "I3": ("Mái có sử dụng, chỗ khác", 0.7, "MA"),
    "L1": ("Chăn nuôi gia súc nhỏ", 2.0, "L"),
    "L2": ("Chăn nuôi gia súc lớn", 5.0, "L"),
    "0": ("Không gán hoạt tải", 0.0, None),
}
# TCVN 2737:2023 Bảng H.1 và TCVN 9386-1 Bảng 4.3
CAP_HAU_QUA = {
    "1": ("C1, thấp", 0.87, 0.8),
    "2": ("C2, trung bình", 1.0, 1.0),
    "3a": ("C3, cao (3a: nhà trên 20 tầng, trường học…)", 1.15, 1.2),
    "3b": ("C3, cao (3b: bệnh viện tỉnh, cứu hộ…)", 1.15, 1.4),
}

# ---------------------------------------------------------------- Gió: TCVN 2737:2023, mục 10
VUNG_GIO = {"I": 65, "II": 95, "III": 125, "IV": 155, "V": 185}  # daN/m², Bảng 7
DIA_HINH = {  # Bảng 8, 10.2.5, Bảng 10
    "A": dict(zg=213.36, zmin=2.13, al=11.5, kmax=1.99, cr=0.15, l=198.12, e=1 / 8, b=0.80, a=1 / 9),
    "B": dict(zg=274.32, zmin=4.57, al=9.5, kmax=1.97, cr=0.20, l=152.40, e=1 / 5, b=0.65, a=1 / 6.5),
    "C": dict(zg=365.76, zmin=9.14, al=7.0, kmax=1.98, cr=0.30, l=97.54, e=1 / 3, b=0.45, a=1 / 4),
}
DO_CAN = {"btct": 0.02, "lien_hop": 0.015, "thep": 0.01}


@dataclass
class Tang:
    """Một tầng (sàn). z: cao độ tuyệt đối; Lx, Ly: kích thước mặt bằng; xc, yc: tâm hình học."""
    ten: str
    z: float
    Lx: float = 0.0
    Ly: float = 0.0
    xc: float = 0.0
    yc: float = 0.0
    W: float = 0.0  # trọng lượng tham gia dao động, kN
    xm: float = None  # tâm khối lượng
    ym: float = None


def noi_suy(x, xs, ys):
    if x <= xs[0]:
        return ys[0]
    for i in range(1, len(xs)):
        if x <= xs[i]:
            return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1])
    return ys[-1]


def k_gio(ze, dh):
    o = DIA_HINH[dh]
    return min(o["kmax"], 2.01 * (max(ze, o["zmin"]) / o["zg"]) ** (2 / o["al"]))  # (12)


def ze_tuong_duong(z, h, b, dang="nha"):
    """10.2.4. dang='thap': tháp, trụ, ống, kết cấu rỗng."""
    if dang == "thap":
        return z
    if h <= b:
        return h
    if h <= 2 * b:
        return h if z > b else b
    return h if z >= h - b else b if z <= b else z


def he_so_giat(h, b, d, T1, V50, dh, xi):
    """10.2.7.3, công thức (13)–(24)."""
    o = DIA_HINH[dh]
    zs = 0.6 * h
    n1, gQ, gv = 1 / T1, 3.4, 3.4
    I = o["cr"] * (10 / zs) ** (1 / 6)
    s = math.sqrt(2 * math.log(3600 * n1))
    gR = s + 0.577 / s
    L = o["l"] * (zs / 10) ** o["e"]
    Q = math.sqrt(1 / (1 + 0.63 * ((b + h) / L) ** 0.63))
    V = o["b"] * (zs / 10) ** o["a"] * V50
    N1 = n1 * L / V
    Rn = 7.47 * N1 / (1 + 10.3 * N1) ** (5 / 3)

    def J(e):
        return 1.0 if e < 1e-9 else 1 / e - (1 - math.exp(-2 * e)) / (2 * e * e)
    Rh, Rb, Rd = J(4.6 * n1 * h / V), J(4.6 * n1 * b / V), J(15.4 * n1 * d / V)
    R = math.sqrt(Rn * Rh * Rb * (0.53 + 0.47 * Rd) / xi)
    G = 0.925 * (1 + 1.7 * I * math.sqrt(gQ ** 2 * Q ** 2 + gR ** 2 * R ** 2)) / (1 + 1.7 * gv * I)
    return dict(Gf=G, zs=zs, I=I, L=L, Q=Q, R=R, gR=gR, V=V)


def V50_uoc(vung):
    """Ước V3s,50 từ W0 (20 năm) khi chưa có số liệu QCVN 02; hệ số chuyển chu kỳ lặp 1,2."""
    return math.sqrt(1.2 * VUNG_GIO[vung] / 0.0613)


def trung_vi_theo_cao(tang, z0, thuoc_tinh):
    """Kích thước đại diện: trung vị theo chiều cao, nên khối đế thấp không làm sai bề rộng nhà."""
    a, duoi = [], z0
    for t in tang:
        a.append((getattr(t, thuoc_tinh), t.z - duoi))
        duoi = t.z
    a.sort()
    nua, s = sum(w for _, w in a) / 2, 0
    for v, w in a:
        s += w
        if s >= nua:
            return v
    return a[-1][0]


def gio(tang, phuong, vung, dia_hinh, T1, z0=0.0, vat_lieu="btct", V50=0.0, b=0.0, d=0.0, c=0.0,
        Gf=0.0, dang="nha", tuong_chan_mai=0.0):
    """Lực gió tiêu chuẩn theo tầng cho phương 'X' hoặc 'Y' (10.2.2).

    c > 0: hệ số cản tổng cx do người dùng nhập (tháp, mặt bằng đặc biệt); c = 0: Bảng F.4 theo h/d.
    """
    canh_b, canh_d = ("Ly", "Lx") if phuong == "X" else ("Lx", "Ly")
    tren = [t for t in sorted(tang, key=lambda t: t.z) if t.z > z0 + 0.01]
    if not tren:
        raise LoiSoLieu("Không có tầng nào cao hơn mặt đất. Kiểm tra cao độ mặt đất.")
    if any(getattr(t, canh_b) <= 0 for t in tren):
        raise LoiSoLieu("Có tầng bề rộng đón gió bằng 0: " +
                        ", ".join(t.ten for t in tren if getattr(t, canh_b) <= 0))
    if dang == "thap" and c <= 0:
        raise LoiSoLieu("Công trình dạng tháp, trụ phải nhập hệ số cản tổng cx (Phụ lục F, TCVN 2737:2023).")
    h = tren[-1].z - z0
    b = b or trung_vi_theo_cao(tren, z0, canh_b)
    d = d or trung_vi_theo_cao(tren, z0, canh_d)
    if d <= 0:
        raise LoiSoLieu("Chiều sâu nhà theo hướng gió bằng 0; hãy nhập tay kích thước nhà.")
    W3 = 0.852 * VUNG_GIO[vung] / 100
    g = None
    if Gf <= 0:
        if T1 > 1:
            g = he_so_giat(h, b, d, T1, V50 or V50_uoc(vung), dia_hinh, DO_CAN[vat_lieu])
            Gf = g["Gf"]
        else:
            Gf = 0.85
    cD = noi_suy(h / d, [0.25, 1], [0.7, 0.8])
    cE = noi_suy(h / d, [0.25, 1, 5], [0.3, 0.5, 0.7])
    if c > 0:
        cD, cE = c, 0.0
    kh, hang = k_gio(h, dia_hinh), []
    for i, t in enumerate(tren):
        z = t.z - z0
        duoi = (t.z - (tren[i - 1].z if i else z0)) / 2
        S = getattr(t, canh_b) * duoi
        if i + 1 < len(tren):
            S += getattr(tren[i + 1], canh_b) * (tren[i + 1].z - t.z) / 2
        else:
            S += getattr(t, canh_b) * tuong_chan_mai
        ze = max(ze_tuong_duong(z, h, b, dang), DIA_HINH[dia_hinh]["zmin"])
        k = k_gio(ze, dia_hinh)
        p = W3 * Gf * (k * cD + kh * cE)
        hang.append(dict(tang=t.ten, z=z, ze=ze, k=k, S=S, p=p, F=p * S))
    return dict(phuong=phuong, h=h, b=b, d=d, W3=W3, Gf=Gf, giat=g, cD=cD, cE=cE, T1=T1, hang=hang,
                V=sum(r["F"] for r in hang), M=sum(r["F"] * r["z"] for r in hang))


# ---------------------------------------------------------------- Động đất: TCVN 9386-1
PHO = {  # (S, TB, TC, TD) Bảng 3.2, 3.3
    "1": {"A": (1, .15, .4, 2), "B": (1.2, .15, .5, 2), "C": (1.15, .2, .6, 2), "D": (1.35, .2, .8, 2), "E": (1.4, .15, .5, 2)},
    "2": {"A": (1, .05, .25, 1.2), "B": (1.35, .05, .25, 1.2), "C": (1.5, .1, .25, 1.2), "D": (1.8, .1, .3, 1.2), "E": (1.6, .05, .25, 1.2)},
}
PHO_DUNG = {"1": (0.9, (1, .05, .15, 1.0)), "2": (0.45, (1, .05, .15, 1.0))}  # avg/ag, Bảng 3.4
BETA = 0.2
CT = {"khung_thep": 0.085, "khung_btct": 0.075, "khac": 0.05}


def Sd(T, ag, pho, q):
    """Phổ thiết kế / g, công thức (3.13)–(3.16)."""
    S, TB, TC, TD = pho
    p, san = 2.5 / q, BETA * ag
    if T <= TB:
        return ag * S * (2 / 3 + T / TB * (p - 2 / 3))
    if T <= TC:
        return ag * S * p
    if T <= TD:
        return max(ag * S * p * TC / T, san)
    return max(ag * S * p * TC * TD / T ** 2, san)


def bang_pho(ag, pho, q, Tmax=10.0):
    """Các điểm (T, Sd/g): có đủ điểm gãy, chia dày ở nhánh cong."""
    _, TB, TC, TD = pho
    T = {0.0, TB, TC, TD, Tmax} | {round(TC + 0.05 * i, 4) for i in range(1, int((4 - TC) / 0.05) + 1)}
    T |= {round(4 + 0.25 * i, 4) for i in range(int((Tmax - 4) / 0.25) + 1)}
    return [(t, Sd(t, ag, pho, q)) for t in sorted(T)]


def he_so_ung_xu(he="khung", cap="DCM", deu_mat_bang=True, deu_mat_dung=True, kw=1.0):
    """q cho nhà BTCT, mục 5.2.2.2 và Bảng 5.1. DCL: 1,5. Luôn ≥ 1,5."""
    if cap == "DCL":
        return 1.5
    bang = {  # hệ: (q0 DCM, nhân αu/α1 ở DCM?, q0 DCH, nhân ở DCH?, αu/α1)
        "khung": (3.0, True, 4.5, True, 1.3), "khung_1_nhip": (3.0, True, 4.5, True, 1.2),
        "khung_1_tang": (3.0, True, 4.5, True, 1.1), "hon_hop_khung": (3.0, True, 4.5, True, 1.3),
        "hon_hop_tuong": (3.0, True, 4.5, True, 1.2), "tuong_kep": (3.0, True, 4.5, True, 1.2),
        "tuong": (3.0, False, 4.0, True, 1.1), "de_xoan": (2.0, False, 3.0, False, 1.0),
        "con_lac_nguoc": (1.5, False, 2.0, False, 1.0)}
    if he not in bang:
        raise LoiSoLieu(f"Hệ kết cấu không có trong Bảng 5.1: {he}")
    m, nm, c, nc, a = bang[he]
    a = a if deu_mat_bang else (1 + a) / 2
    q0 = m * (a if nm else 1) if cap == "DCM" else c * (a if nc else 1)
    if not deu_mat_dung:
        q0 *= 0.8
    if he in ("hon_hop_tuong", "tuong_kep", "tuong", "de_xoan"):
        q0 *= min(1.0, max(0.5, kw))
    return max(1.5, q0)


def dong_dat_tinh(tang, phuong, T1, ag, pho, q, z0=0.0):
    """Lực tĩnh ngang tương đương 4.3.3.2, kèm mô men xoắn ngẫu nhiên (4.17), e = 0,05L."""
    tren = [t for t in sorted(tang, key=lambda t: t.z) if t.z > z0 + 0.01 and t.W > 0]
    if not tren:
        raise LoiSoLieu("Không có khối lượng tầng nào cao hơn mặt ngàm.")
    W, TC = sum(t.W for t in tren), pho[2]
    lam = 0.85 if T1 <= 2 * TC and len(tren) > 2 else 1.0
    s = Sd(T1, ag, pho, q)
    Fb, zw = s * W * lam, sum((t.z - z0) * t.W for t in tren)
    hang = []
    for t in tren:
        F = Fb * (t.z - z0) * t.W / zw
        e = 0.05 * (t.Ly if phuong == "X" else t.Lx)
        hang.append(dict(tang=t.ten, z=t.z - z0, W=t.W, F=F, e=e, M=F * e))
    return dict(phuong=phuong, T1=T1, Sd=s, lam=lam, W=W, Fb=Fb, hang=hang, dung_duoc=T1 <= min(4 * TC, 2.0))


# ---------------------------------------------------------------- Đặt lực tầng vào các nút
def phan_bo(nut, Fx, Fy, Mz, x0, y0):
    """Chia lực đặt tại (x0, y0) và mô men Mz lên các nút sao cho hợp lực tương đương chính xác.

    nut: [(tên, x, y)]. Trả về {tên: (fx, fy)}.
    """
    if not nut:
        raise LoiSoLieu("Tầng không có nút để đặt lực ngang.")
    n = len(nut)
    cx, cy = sum(p[1] for p in nut) / n, sum(p[2] for p in nut) / n
    M = Mz + (x0 - cx) * Fy - (y0 - cy) * Fx
    J = sum((p[1] - cx) ** 2 + (p[2] - cy) ** 2 for p in nut)
    if J < 1e-9:
        if abs(M) > 1e-6 * (abs(Fx) + abs(Fy) + abs(Mz)):
            raise LoiSoLieu("Tầng chỉ có một nút đứng nên không nhận được mô men xoắn. Dùng phương pháp phổ phản ứng "
                            "hoặc thêm nút ở tầng này.")
        J = math.inf
    return {t: (Fx / n - M * (y - cy) / J, Fy / n + M * (x - cx) / J) for t, x, y in nut}


# ---------------------------------------------------------------- Tổ hợp
@dataclass
class Tai:
    """Một trường hợp tải.

    loai: G thường xuyên | L tạm thời dài hạn | Q tạm thời ngắn hạn | A đặc biệt
    nguon: các tải Q cùng `nguon` là một tải tạm thời (6.6); cùng nguồn thì cộng với nhau, trừ khi `loai_tru`
           (mỗi lần chỉ một, ví dụ các hướng gió, các vị trí cầu trục).
    """
    ten: str
    loai: str
    gf: float
    nguon: str = ""
    loai_tru: bool = False
    doi_chieu: bool = False
    psi_dd: float = 0.0  # hệ số trong tổ hợp động đất
    giam: float = 0.0  # phần dài hạn của tải ngắn hạn
    co_loi: float = 0.9  # γf khi tĩnh tải có lợi (7.3)


@dataclass
class ToHop:
    ten: str
    loai: str  # CB, DB, DD, TC, DH
    he_so: dict = field(default_factory=dict)

    def cong_thuc(self):
        s = ""
        for k, v in self.he_so.items():
            s += (" − " if v < 0 else " + " if s else "") + f"{abs(v):.4g}".replace(".", ",") + "·" + k
        return s.strip()


def _phuong_an(tai):
    """Gom tải cùng nguồn thành danh sách phương án; mỗi phương án là [(Tai, dấu)]."""
    nguon = {}
    for t in tai:
        nguon.setdefault(t.nguon or t.ten, []).append(t)
    kq = []
    for ds in nguon.values():
        cong, rieng = [t for t in ds if not t.loai_tru], [t for t in ds if t.loai_tru]
        pa = []
        if cong:
            for dau in ((1, -1) if any(t.doi_chieu for t in cong) else (1,)):
                pa.append([(t, dau if t.doi_chieu else 1) for t in cong])
        for t in rieng:
            pa += [[(t, 1)]] + ([[(t, -1)]] if t.doi_chieu else [])
        kq.append(pa)
    return kq


def _chu_dao(n, psi):
    """Mọi cách gán hệ số ψ (chủ đạo, thứ hai, còn lại) cho n tải."""
    if n == 0:
        return [()]
    if n == 1:
        return [(psi[0],)]
    return sorted({p for p in itertools.permutations([psi[0], psi[1]] + [psi[2]] * (n - 2))}, reverse=True)


def to_hop(tai, gn=1.0, co_loi=True, dong_dat=None, tran=600):
    """Lập tổ hợp.

    dong_dat: None hoặc danh sách [{tên trường hợp: hệ số}], mỗi phần tử là một bộ tác động động đất (đã có dấu).
    """
    G = [t for t in tai if t.loai == "G"]
    L, Q, A = (_phuong_an([t for t in tai if t.loai == x]) for x in "LQA")
    if not G:
        raise LoiSoLieu("Chưa có trường hợp tĩnh tải nào để tổ hợp.")
    kho, thu_tu = {}, []

    def them(loai, cap):
        hs = {}
        for t, x in cap:
            hs[t] = hs.get(t, 0) + x
        hs = {k: round(v, 6) for k, v in hs.items() if abs(v) > 1e-9}
        khoa = (loai, tuple(sorted(hs.items())))
        if khoa not in kho:
            kho[khoa] = 1
            thu_tu.append((loai, hs))
            if len(thu_tu) > tran:
                raise LoiSoLieu(f"Quá {tran} tổ hợp. Hãy gộp bớt tải tạm thời hoặc đưa các tải không đồng thời về cùng nguồn.")

    def tap_con(ds):
        for r in range(len(ds) + 1):
            for c in itertools.combinations(ds, r):
                yield from itertools.product(*c)

    def nhan(pa, psi, he_so):
        return [(t.ten, d * p * he_so(t)) for a, p in zip(pa, psi) for t, d in a]

    def gf(t):
        return t.gf

    def mot(_):
        return 1.0

    for Lp in ([list(p) for p in itertools.product(*L)] + ([[]] if L else [])):
        for Qp in tap_con(Q):
            for pl in _chu_dao(len(Lp), (1.0, 0.95, 0.95)):  # 6.3
                for pt in _chu_dao(len(Qp), (1.0, 0.9, 0.7)):  # 6.4
                    them("CB", [(k, gn * v) for k, v in [(t.ten, t.gf) for t in G] + nhan(Lp, pl, gf) + nhan(Qp, pt, gf)])
                    them("TC", [(t.ten, 1.0) for t in G] + nhan(Lp, pl, mot) + nhan(Qp, pt, mot))
                    if co_loi and Qp and not Lp and all(t.nguon != "san" for a in Qp for t, _ in a):  # 7.3
                        them("CB", [(k, gn * v) for k, v in [(t.ten, t.co_loi) for t in G] + nhan(Qp, pt, gf)])
                for a in (x for pa in A for x in pa):  # tổ hợp đặc biệt (2), 6.5
                    for pt in _chu_dao(len(Qp), (0.5, 0.3, 0.3)):
                        them("DB", [(t.ten, t.gf) for t in G] + nhan(Lp, pl, gf) + nhan(Qp, pt, gf) + [(t.ten, d * t.gf) for t, d in a])
    for Lp in itertools.product(*L):  # phần dài hạn, 8.3.3
        dh = [(t.ten, t.giam) for pa in Q for t, _ in pa[0] if t.giam > 0 and not t.loai_tru]
        them("DH", [(t.ten, 1.0) for t in G] + [(t.ten, float(d)) for a in Lp for t, d in a] + dh)
    for E in dong_dat or []:  # TCVN 9386-1, 3.2.4
        for Lp in itertools.product(*L):
            for Qp in itertools.product(*[[[c for c in a if c[0].psi_dd > 0] for a in pa] for pa in Q]):
                them("DD", [(t.ten, 1.0) for t in G] + [(t.ten, d * t.psi_dd) for a in (*Lp, *Qp) for t, d in a] + list(E.items()))
    dem, kq = {}, []
    for loai, hs in thu_tu:
        dem[loai] = dem.get(loai, 0) + 1
        kq.append(ToHop(f"{loai}{dem[loai]:02d}", loai, hs))
    return kq


def bo_dong_dat_pho(X, Y, Z=None):
    """Phổ phản ứng: kết quả ETABS vốn đã mang hai dấu, nên không cần liệt kê dấu. (4.18)–(4.22)."""
    if Z:
        return [{X: 1, Y: .3, Z: .3}, {X: .3, Y: 1, Z: .3}, {X: .3, Y: .3, Z: 1}]
    return [{X: 1, Y: .3}, {X: .3, Y: 1}]


def bo_dong_dat_tinh(X, Y, XX, YX):
    """Tĩnh ngang: đủ dấu hai phương và dấu xoắn ngẫu nhiên (cùng dấu hiệu ứng ở hai phương là bất lợi nhất)."""
    return [{X: a * p, Y: b * r, XX: a * p * t, YX: b * r * u}
            for p, r in ((1, .3), (.3, 1)) for a in (1, -1) for b in (1, -1) for t in (1, -1) for u in (1, -1)]
