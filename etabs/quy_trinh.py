"""Quy trình: đọc mô hình → gán tĩnh tải, hoạt tải → dao động riêng → gió → động đất → tổ hợp → tự kiểm."""
import copy
import fnmatch
import re

import tcvn as T
from ket_noi import DEAD, LIVE, QUAKE, SUPERDEAD, WIND, LoiEtabs

TT = "TV-"  # tiền tố của mọi thứ tool tạo ra
MODAL = TT + "MODAL"

MAC_DINH = {
    "ten_cong_trinh": "",
    "cap_hau_qua": "2",
    "vat_lieu": "btct",  # btct | lien_hop | thep
    "cao_do_mat_dat": 0.0,
    "luu_ban_sao": True,
    "chay_lai": True,
    # Trọng lực
    "gan_tai_san": True,
    "phi_tang": 0.8,  # Bảng 4.2: 0,8 các tầng dùng đồng thời; 0,5 dùng độc lập
    # so khớp từ trên xuống, dòng đầu tiên khớp được dùng. MAI = tầng trên cùng, * = mọi tầng
    "tang": [
        {"tang": "MAI", "khu_vuc": "I3", "hoat_tai": None, "hoan_thien": 2.0, "vach_ngan": 0.0, "tuong_dam": 0.0},
        {"tang": "*", "khu_vuc": "B1", "hoat_tai": None, "hoan_thien": 1.5, "vach_ngan": 1.0, "tuong_dam": 0.0},
    ],
    "nhom": [],  # {"nhom", "khu_vuc", "hoat_tai", "hoan_thien", "vach_ngan", "tuong_dam"} đè lên dòng tầng
    "tai_khac": [],  # mẫu tải có sẵn: {"ten","loai": tinh_tai|dai_han|hoat_tai|gio|ngan_han|dac_biet|bo_qua, ...}
    # Gió
    "gio": True,
    "vung_gio": "II",
    "dia_hinh": "B",
    "V50": 0.0,
    "dang": "nha",  # nha | thap
    "cx": 0.0, "cy": 0.0,
    "Lx": 0.0, "Ly": 0.0,
    "Gf_x": 0.0, "Gf_y": 0.0,
    "tuong_chan_mai": 0.0,
    # Động đất
    "dong_dat": "tu_dong",  # tu_dong | co | khong
    "phuong_phap": "pho",  # pho | tinh
    "agR": 0.0,
    "loai_pho": "2",
    "nen": "C",
    "he": "khung", "cap_deo": "DCM", "deu_mat_bang": True, "deu_mat_dung": True, "kw": 1.0,
    "q_x": 0.0, "q_y": 0.0,
    "cao_do_ngam": None,  # None: lấy bằng mặt đất (đỉnh tầng hầm cứng)
    "dong_dat_dung": False,
    # Tổ hợp
    "tinh_tai_co_loi": True,
}
LOAI_TAI = {"tinh_tai", "dai_han", "hoat_tai", "gio", "ngan_han", "dac_biet", "bo_qua"}


def cau_hinh(d):
    """Trộn với mặc định và kiểm số liệu nhập."""
    c = copy.deepcopy(MAC_DINH)
    la = set(d) - set(c)
    if la:
        raise T.LoiSoLieu("Mục cấu hình không nhận ra: " + ", ".join(sorted(la)))
    c.update(copy.deepcopy(d))

    def trong(k, tap):
        if c[k] not in tap:
            raise T.LoiSoLieu(f"Giá trị không hợp lệ: {k} = {c[k]}")
    trong("cap_hau_qua", T.CAP_HAU_QUA)
    trong("vat_lieu", T.DO_CAN)
    trong("vung_gio", T.VUNG_GIO)
    trong("dia_hinh", T.DIA_HINH)
    trong("loai_pho", T.PHO)
    trong("nen", T.PHO["1"])
    trong("dang", ("nha", "thap"))
    trong("dong_dat", ("tu_dong", "co", "khong"))
    trong("phuong_phap", ("pho", "tinh"))
    trong("cap_deo", ("DCL", "DCM", "DCH"))
    for k, md in MAC_DINH.items():
        if isinstance(md, float):
            try:
                c[k] = float(c[k])
            except (TypeError, ValueError):
                raise T.LoiSoLieu(f"{k} phải là số.") from None
            if k != "cao_do_mat_dat" and not 0 <= c[k] < 1e4:
                raise T.LoiSoLieu(f"{k} = {c[k]} nằm ngoài khoảng cho phép.")
    if c["dong_dat"] != "khong" and not 0 < c["agR"] <= 0.5:
        raise T.LoiSoLieu("Chưa nhập agR (đơn vị g, ví dụ 0,0747). Nếu không tính động đất thì chọn Không.")
    if not 0.5 <= c["phi_tang"] <= 1:
        raise T.LoiSoLieu("Hệ số φ phải từ 0,5 đến 1,0.")
    for q in ("q_x", "q_y"):
        if c[q] and not 1 <= c[q] <= 8:
            raise T.LoiSoLieu("Hệ số ứng xử q phải từ 1 đến 8.")
    if c["cao_do_ngam"] in (None, ""):
        c["cao_do_ngam"] = None
    else:
        try:
            c["cao_do_ngam"] = float(c["cao_do_ngam"])
        except (TypeError, ValueError):
            raise T.LoiSoLieu("Cao độ ngàm phải là số.") from None
    for r in c["tang"] + c["nhom"]:
        kv = r.get("khu_vuc")
        if kv and kv not in T.KHU_VUC:
            raise T.LoiSoLieu(f"Khu vực không có trong Bảng 2, 4, 5: {kv}")
        for k in ("hoat_tai", "hoan_thien", "vach_ngan", "tuong_dam"):
            v = r.get(k)
            if v is not None and not 0 <= float(v) < 500:
                raise T.LoiSoLieu(f"Tải {k} = {v} không hợp lệ.")
    for t in c["tai_khac"]:
        if t.get("loai") not in LOAI_TAI:
            raise T.LoiSoLieu(f"Mẫu tải {t.get('ten')}: loại không hợp lệ.")
        if t["loai"] == "hoat_tai" and t.get("nhom") not in T.NHOM:
            raise T.LoiSoLieu(f"Mẫu tải {t['ten']}: chưa chọn nhóm hoạt tải (A, B, C…).")
    return c


def hoat_tai_nhom(nhom, phi_tang):
    """Thông số của một nhóm hoạt tải."""
    mo_ta, psi2, phi, dai_han, gf, giam = T.NHOM[nhom]
    return dict(mo_ta=mo_ta, psi2=psi2, psiE=psi2 * (phi_tang if phi is None else phi), dai_han=dai_han, gf=gf, giam=giam)


def doc_mo_hinh(e):
    """Thông tin tóm tắt để người dùng xem trước khi chạy."""
    e.bat_dau()
    try:
        ds, z0 = e.tang()
        return dict(tep=e.duong_dan(), base=z0, tang=[dict(ten=t, z=round(z, 3)) for t, z in reversed(ds)],
                    mau_tai=[m for m in e.cac_mau_tai() if not m["ten"].startswith(TT)])
    finally:
        e.ket_thuc()


class QuyTrinh:
    def __init__(self, e, ch, bao=print):
        self.e, self.c, self.bao = e, cau_hinh(ch), bao
        self.canh_bao = []
        self.kq = dict(cau_hinh=self.c, canh_bao=self.canh_bao, gio={}, dong_dat=None, kiem=[])
        self.tai = []
        self.khoi_luong = {}

    def cb(self, s):
        if s not in self.canh_bao:
            self.canh_bao.append(s)
            self.bao("CẢNH BÁO: " + s)

    def chay(self):
        e = self.e
        self.bao("Đọc mô hình")
        if self.c["luu_ban_sao"]:
            self.kq["tep"] = e.luu_ban_sao()
            self.bao("Làm việc trên bản sao: " + self.kq["tep"])
        else:
            self.kq["tep"] = e.duong_dan()
        e.bat_dau()
        try:
            e.mo_khoa()
            self.doc_hinh()
            self.trong_luc()
            self.dao_dong()
            e.mo_khoa()
            if self.c["gio"]:
                self.lam_gio()
            bo = self.lam_dong_dat()
            self.lam_to_hop(bo)
            if self.c["chay_lai"]:
                self.bao("Chạy toàn bộ trường hợp tải")
                e.chay()
                self.tu_kiem()
            else:
                e.luu()
            e.ve_lai()
        finally:
            e.ket_thuc()
        self.bao("Xong")
        return self.kq

    # ------------------------------------------------------------ hình học
    def doc_hinh(self):
        e, c = self.e, self.c
        ds, self.base = e.tang()
        self.tangs, self.nut = [], {}
        khong_san = []
        for ten, z in ds:
            tat = {p: q for p, q in e.nut_tang(ten).items() if abs(q[2] - z) < 0.05}
            dung = {}
            for p in e.nut_dung(ten):
                q = tat.get(p) or e.nut(p)
                if abs(q[2] - z) < 0.05:
                    dung[p] = q
            nut = dung or tat
            if not nut:
                self.cb(f"Tầng {ten} không có nút nào, bỏ qua.")
                continue
            bien = tat or nut
            xs, ys = [q[0] for q in bien.values()], [q[1] for q in bien.values()]
            self.tangs.append(T.Tang(ten, z, max(xs) - min(xs), max(ys) - min(ys), (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2))
            self.nut[ten] = [(p, q[0], q[1]) for p, q in sorted(nut.items())]
            if e.sang_cung(next(iter(nut))) is False:
                khong_san.append(ten)
        if not self.tangs:
            raise LoiEtabs("Mô hình không có tầng nào có nút.")
        if khong_san:
            self.cb("Chưa thấy sàn cứng (diaphragm) ở: " + ", ".join(khong_san) + ". Lực ngang chia đều lên đầu cột, vách; "
                    "lệch tâm ngẫu nhiên của phổ phản ứng chỉ có tác dụng ở tầng có diaphragm.")
        self.kq["tang"] = self.tangs

    # ------------------------------------------------------------ tĩnh tải, hoạt tải
    def _dong(self, ten):
        dinh = self.tangs[-1].ten
        for r in self.c["tang"]:
            m = str(r.get("tang", "")).strip()
            if (m.upper() == "MAI" and ten == dinh) or fnmatch.fnmatchcase(ten.lower(), m.lower()):
                return r
        return None

    def trong_luc(self):
        e, c = self.e, self.c
        self.bao("Gán tĩnh tải, hoạt tải")
        co_san = {m["ten"]: m for m in e.cac_mau_tai()}
        khai = {t["ten"]: t for t in c["tai_khac"]}
        for t in khai:
            if t not in co_san:
                raise T.LoiSoLieu(f"Mẫu tải {t} khai trong cấu hình nhưng không có trong mô hình.")
        sot = [t for t in co_san if t not in khai and not t.startswith(TT)]
        if sot:
            self.cb("Mẫu tải có sẵn chưa khai nên KHÔNG vào khối lượng và tổ hợp: " + ", ".join(sot) +
                    ". Nếu các mẫu này có tải thật, hãy khai loại của chúng.")
        self._cu = set()

        def mau(ten, kieu, sw=0.0):
            if e.tao_mau_tai(TT + ten, kieu, sw):
                self._cu.add(TT + ten)
            return TT + ten
        self._mau = mau
        # trọng lượng bản thân: chỉ một nơi
        dung = {t: khai[t] for t in khai if khai[t]["loai"] != "bo_qua"}
        co_sw = [t for t in dung if co_san[t]["sw"] > 0]
        if sum(co_san[t]["sw"] for t in co_sw) > 1.001:
            self.cb("Trọng lượng bản thân bị tính nhiều lần ở: " + ", ".join(co_sw))
        if not co_sw:
            t = mau("BT", DEAD, 1.0)
            self.tai.append(T.Tai(t, "G", 1.05 if c["vat_lieu"] == "thep" else 1.1))
            self.khoi_luong[t] = 1.0
        elif TT + "BT" in co_san:
            e.tao_mau_tai(TT + "BT", DEAD, 0.0)
        for t, k in dung.items():
            self._khai(t, k)
        if c["gan_tai_san"]:
            self._gan_tai()
        if not self.khoi_luong:
            raise T.LoiSoLieu("Không có tải nào tạo khối lượng.")
        e.nguon_khoi_luong(self.khoi_luong)
        self.kq["khoi_luong"] = dict(self.khoi_luong)

    def _khai(self, ten, k):
        loai = k["loai"]
        gf = float(k.get("gf") or 0)
        if loai == "tinh_tai":
            self.tai.append(T.Tai(ten, "G", gf or 1.1))
            self.khoi_luong[ten] = 1.0
        elif loai == "dai_han":
            psi = float(k["psi2"]) if k.get("psi2") not in (None, "") else 1.0
            self.tai.append(T.Tai(ten, "L", gf or 1.2, psi_dd=psi))
            self.khoi_luong[ten] = psi
        elif loai == "hoat_tai":
            self._hoat_tai(ten, k["nhom"], gf)
        elif loai == "gio":
            self.tai.append(T.Tai(ten, "Q", gf or 2.1, "gio", True, bool(k.get("doi_chieu"))))
        elif loai == "ngan_han":
            psi = float(k.get("psi2") or 0)
            self.tai.append(T.Tai(ten, "Q", gf or 1.2, k.get("nguon") or ten, bool(k.get("nguon")), bool(k.get("doi_chieu")), psi_dd=psi))
        elif loai == "dac_biet":
            self.tai.append(T.Tai(ten, "A", gf or 1.0, doi_chieu=bool(k.get("doi_chieu"))))

    def _hoat_tai(self, ten, nhom, gf=0.0):
        p = hoat_tai_nhom(nhom, self.c["phi_tang"])
        if p["dai_han"]:
            self.tai.append(T.Tai(ten, "L", gf or p["gf"], psi_dd=p["psi2"]))
        else:
            self.tai.append(T.Tai(ten, "Q", gf or p["gf"], "san", psi_dd=p["psi2"], giam=p["giam"]))
        if p["psiE"] > 0:
            self.khoi_luong[ten] = p["psiE"]

    def _gan_tai(self):
        e, c = self.e, self.c
        san, dam, bang = {}, {}, []  # đối tượng → dòng tải
        for t in self.tangs:
            r = self._dong(t.ten)
            s = e.san(t.ten)
            if r is None:
                self.cb(f"Tầng {t.ten} không khớp dòng tải nào nên không được gán tải sàn.")
                continue
            for a in s:
                san[a] = r
            if float(r.get("tuong_dam") or 0) > 0:
                for f in e.dam(t.ten):
                    dam[f] = r
            q = self._q(r)
            bang.append(dict(noi=t.ten, khu_vuc=r.get("khu_vuc"), q=q, hoan_thien=float(r.get("hoan_thien") or 0),
                             vach_ngan=float(r.get("vach_ngan") or 0), tuong_dam=float(r.get("tuong_dam") or 0), so_tam=len(s)))
            if not s:
                self.cb(f"Tầng {t.ten} không có tấm sàn nên không có tải sàn. Nhà khung không sàn: gán tải lên dầm rồi khai mẫu tải có sẵn.")
        for r in c["nhom"]:
            n = e.nhom(r["nhom"])
            if not n["san"] and not n["dam"]:
                self.cb(f"Nhóm {r['nhom']} không có tấm hay thanh nào.")
            for a in n["san"]:
                san[a] = {**(san.get(a) or {}), **{k: v for k, v in r.items() if v not in (None, "")}}
                if r.get("khu_vuc") and r.get("hoat_tai") in (None, ""):
                    san[a]["hoat_tai"] = None  # đổi khu vực thì lấy lại trị số Bảng 4
            if r.get("tuong_dam") not in (None, ""):
                for f in n["dam"]:
                    dam[f] = r
            bang.append(dict(noi="Nhóm " + r["nhom"], khu_vuc=r.get("khu_vuc"), q=self._q(r) if r.get("khu_vuc") else None, hoan_thien=r.get("hoan_thien"),
                             vach_ngan=r.get("vach_ngan"), tuong_dam=r.get("tuong_dam"), so_tam=len(n["san"])))
        self.kq["tai_san"] = bang
        # gom theo mẫu tải
        gan, gan_dam = {}, {}
        for a, r in san.items():
            for khoa, ten in (("hoan_thien", "HTHIEN"), ("vach_ngan", "VACHNGAN")):
                v = float(r.get(khoa) or 0)
                if v > 0:
                    gan.setdefault(ten, []).append((a, v))
            q, nhom = self._q(r), T.KHU_VUC.get(r.get("khu_vuc") or "0")[2]
            if q and nhom:
                gan.setdefault("HT-" + nhom, []).append((a, q))
        for f, r in dam.items():
            v = float(r.get("tuong_dam") or 0)
            if v > 0:
                gan_dam.setdefault("TUONG", []).append((f, v))
        # xoá tải của lần chạy trước trên mọi mẫu do tool quản lý
        cu = [m["ten"] for m in e.cac_mau_tai() if re.match(re.escape(TT) + r"(HTHIEN|VACHNGAN|TUONG|HT-)", m["ten"])]
        if cu:
            for t in self.tangs:
                for a in e.san(t.ten):
                    for m in cu:
                        e.xoa_tai_san(a, m)
                for f in e.dam(t.ten):
                    for m in cu:
                        e.xoa_tai_dam(f, m)
        for ten in sorted(set(gan) | set(gan_dam)):
            la_ht = ten.startswith("HT-")
            m = self._mau(ten, LIVE if la_ht or ten == "VACHNGAN" else SUPERDEAD)
            for a, v in gan.get(ten, []):
                e.tai_san(a, m, v)
            for f, v in gan_dam.get(ten, []):
                e.tai_dam(f, m, v)
            if la_ht:
                self._hoat_tai(m, ten[3:])
            elif ten == "VACHNGAN":  # 5.4a: dài hạn; 8.3.5b, Bảng 3: 1,2
                self._khai(m, dict(loai="dai_han", gf=1.2))
            else:
                self._khai(m, dict(loai="tinh_tai", gf=1.3 if ten == "HTHIEN" else 1.1))

    @staticmethod
    def _q(r):
        if r.get("hoat_tai") not in (None, ""):
            q = float(r["hoat_tai"])
            if q > 0 and not T.KHU_VUC.get(r.get("khu_vuc") or "0")[2]:
                raise T.LoiSoLieu("Có hoạt tải nhập tay nhưng chưa chọn khu vực sử dụng.")
            return q
        return T.KHU_VUC.get(r.get("khu_vuc") or "0")[1]

    # ------------------------------------------------------------ dao động riêng
    def dao_dong(self):
        e, n = self.e, len(self.tangs)
        tinh = [t for t in self.khoi_luong if t in e.cac_truong_hop()]
        so = max(12, 3 * n)
        for lan in range(3):
            e.mo_khoa()
            e.dao_dong_rieng(MODAL, so)
            self.bao(f"Phân tích dao động riêng, {so} dạng")
            e.chay([MODAL] + tinh)
            ds, tong = e.dang(MODAL)
            if min(tong) >= 0.9 or len(ds) < so:
                break
            so *= 2
        if min(tong) < 0.9:
            self.cb(f"Khối lượng tham gia mới đạt {tong[0]:.0%} (X), {tong[1]:.0%} (Y), dưới 90 % (4.3.3.3.1). Nếu mô hình có hầm "
                    "thì xem lại nguồn khối lượng phần ngầm.")
        ix, iy = max(range(len(ds)), key=lambda i: ds[i][1]), max(range(len(ds)), key=lambda i: ds[i][2])
        self.T1 = {"X": ds[ix][0], "Y": ds[iy][0]}
        for p, i, k in (("X", ix, 1), ("Y", iy, 2)):
            if ds[i][k] < 0.3:
                self.cb(f"Dạng chính theo phương {p} chỉ có {ds[i][k]:.0%} khối lượng: nhà dễ xoắn hoặc có dao động cục bộ, hãy xem lại mô hình.")
        if self.T1["X"] > 0.3 * n and self.T1["X"] > 2 or self.T1["Y"] > 0.3 * n and self.T1["Y"] > 2:
            self.cb("Chu kỳ dài bất thường so với số tầng. Kiểm tra liên kết và nút rời trước khi dùng kết quả.")
        self.W = 0.0
        for t, hs in self.khoi_luong.items():
            if t in tinh:
                self.W += hs * abs(e.phan_luc(t)[2])
            else:
                self.cb(f"Không có trường hợp tĩnh cùng tên mẫu tải {t}; tổng trọng lượng bị thiếu phần này.")
        self.kq["dao_dong"] = dict(dang=ds, tong=tong, T1=self.T1, W=self.W)
        self.bao(f"T1x = {self.T1['X']:.3f} s, T1y = {self.T1['Y']:.3f} s, W = {self.W:,.0f} kN")

    # ------------------------------------------------------------ đặt lực ngang
    def _dat_luc(self, mau, hang, kieu):
        """hang: {tên tầng: (Fx, Fy, Mz, x0, y0)}"""
        e = self.e
        m = self._mau(mau, kieu)
        if m in self._cu:
            for ds in self.nut.values():
                for p, _, _ in ds:
                    e.xoa_tai_nut(p, m)
        for ten, luc in hang.items():
            for p, (fx, fy) in T.phan_bo(self.nut[ten], *luc).items():
                e.tai_nut(p, m, fx, fy)
        return m

    def lam_gio(self):
        c, tam = self.c, {t.ten: t for t in self.tangs}
        self.bao("Tính và gán tải trọng gió")
        z0 = c["cao_do_mat_dat"]
        for p, L_b, L_d, cc, gf in (("X", "Ly", "Lx", "cx", "Gf_x"), ("Y", "Lx", "Ly", "cy", "Gf_y")):
            g = T.gio(self.tangs, p, c["vung_gio"], c["dia_hinh"], self.T1[p], z0, c["vat_lieu"], c["V50"], c[L_b], c[L_d],
                      c[cc], c[gf], c["dang"], c["tuong_chan_mai"])
            hang = {r["tang"]: ((r["F"], 0.0) if p == "X" else (0.0, r["F"])) + (0.0, tam[r["tang"]].xc, tam[r["tang"]].yc) for r in g["hang"]}
            m = self._dat_luc("G" + p, hang, WIND)
            self.tai.append(T.Tai(m, "Q", 2.1, "gio", True, True))
            self.kq["gio"][p] = g
            if g["giat"] and not c["V50"]:
                self.cb(f"T1 > 1 s: V3s,50 đang ước theo W0 ({T.V50_uoc(c['vung_gio']):.1f} m/s). Nhập trị số của địa phương theo QCVN 02:2022/BXD.")
            if g["h"] > 200:
                self.cb("Nhà cao trên 200 m, ngoài phạm vi áp dụng của mục 10 (10.1.1): cần thí nghiệm hầm gió hoặc tài liệu chuyên ngành.")

    # ------------------------------------------------------------ động đất
    def lam_dong_dat(self):
        c = self.c
        if c["dong_dat"] == "khong":
            return None
        gI = T.CAP_HAU_QUA[c["cap_hau_qua"]][2]
        ag, pho = gI * c["agR"], T.PHO[c["loai_pho"]][c["nen"]]
        dd = self.kq["dong_dat"] = dict(ag=ag, gI=gI, pho=pho, muc="", tinh={}, ap_dung=False)
        dd["muc"] = ("rất yếu" if ag <= 0.04 else "yếu" if ag <= 0.08 else "mạnh")
        if ag <= 0.04 and c["dong_dat"] == "tu_dong":
            self.cb(f"ag = {ag:.4f}g ≤ 0,04g, động đất rất yếu: không phải tính (TCVN 9386-1, 3.2.1(5)P). Chọn Có nếu vẫn muốn tính.")
            return None
        dd["ap_dung"] = True
        if c["q_x"] and c["q_y"]:
            q = {"X": c["q_x"], "Y": c["q_y"]}
        else:
            if c["vat_lieu"] != "btct":
                raise T.LoiSoLieu("Kết cấu thép, liên hợp: hãy nhập q cho cả hai phương (TCVN 9386-1, mục 6 và 7). Khung thép DCM thường là 4,0.")
            qq = T.he_so_ung_xu(c["he"], c["cap_deo"], c["deu_mat_bang"], c["deu_mat_dung"], c["kw"])
            q = {"X": c["q_x"] or qq, "Y": c["q_y"] or qq}
        dd["q"] = q
        ngam = c["cao_do_mat_dat"] if c["cao_do_ngam"] is None else c["cao_do_ngam"]
        n = sum(t.z > ngam + 0.01 for t in self.tangs)
        for p in "XY":  # lực cắt đáy tham khảo theo tổng trọng lượng
            lam = 0.85 if self.T1[p] <= 2 * pho[2] and n > 2 else 1.0
            s = T.Sd(self.T1[p], ag, pho, q[p])
            dd["tinh"][p] = dict(Sd=s, lam=lam, Fb=s * self.W * lam)
        pp = c["phuong_phap"]
        gh = min(4 * pho[2], 2.0)
        if pp == "tinh" and max(self.T1.values()) > gh:
            self.cb(f"T1 > min(4TC; 2 s) = {gh:.2f} s: không được dùng lực tĩnh ngang tương đương (4.3.3.2.1). Đã chuyển sang phổ phản ứng.")
            pp = "pho"
        if pp == "tinh" and not c["deu_mat_dung"]:
            self.cb("Nhà không đều đặn theo mặt đứng: không được dùng lực tĩnh ngang tương đương. Đã chuyển sang phổ phản ứng.")
            pp = "pho"
        dd["phuong_phap"] = pp
        if pp == "pho":
            self.bao("Tạo phổ thiết kế và trường hợp phổ phản ứng")
            dd["duong_pho"] = {}
            for p, u in (("X", "U1"), ("Y", "U2")):
                d = dd["duong_pho"][p] = T.bang_pho(ag, pho, q[p])
                self._ghi_pho(TT + "PHO" + p, d)
                self.e.truong_hop_pho(TT + "DD" + p, u, TT + "PHO" + p, MODAL)
            z = None
            a, pz = T.PHO_DUNG[c["loai_pho"]]
            if c["dong_dat_dung"] or a * ag > 0.25:
                self._ghi_pho(TT + "PHOZ", T.bang_pho(a * ag, pz, 1.5))
                z = TT + "DDZ"
                self.e.truong_hop_pho(z, "U3", TT + "PHOZ", MODAL, 0.0)
            return T.bo_dong_dat_pho(TT + "DDX", TT + "DDY", z)
        self.bao("Tính và gán lực động đất tĩnh ngang tương đương")
        self._khoi_luong_tang()
        tam = {t.ten: t for t in self.tangs}
        for p in "XY":
            r = T.dong_dat_tinh(self.tangs, p, self.T1[p], ag, pho, q[p], ngam)
            dd["tinh"][p].update(r)
            luc = {h["tang"]: ((h["F"], 0.0) if p == "X" else (0.0, h["F"])) + (0.0, tam[h["tang"]].xm, tam[h["tang"]].ym) for h in r["hang"]}
            self._dat_luc("E" + p, luc, QUAKE)  # tên khác trường hợp phổ DDX, DDY để đổi phương pháp không đụng nhau
            self._dat_luc("E" + p + "-XOAN", {h["tang"]: (0.0, 0.0, h["M"], 0.0, 0.0) for h in r["hang"]}, QUAKE)
        return T.bo_dong_dat_tinh(*(TT + s for s in ("EX", "EY", "EX-XOAN", "EY-XOAN")))

    def _ghi_pho(self, ten, diem):
        goc = re.sub(r"[^\\/]*$", "", self.kq["tep"])
        if goc:  # để dành cho cách nhập tay
            try:
                with open(goc + ten + ".txt", "w", encoding="ascii") as f:
                    f.writelines(f"{t:.4f}\t{s:.8f}\n" for t, s in diem)
            except OSError:
                pass
        self.e.ham_pho(ten, diem)

    def _khoi_luong_tang(self):
        """Trọng lượng, tâm khối lượng tầng. Tỉ lệ lấy theo bảng ETABS, tổng lấy theo phản lực nên không phụ thuộc đơn vị bảng."""
        # khoá kết quả đã mất sau khi gán tải gió, phải chạy lại dao động
        self.e.chay([MODAL])

        def so(h, *ten):
            for k, v in h.items():
                if k.lower().replace(" ", "") in ten and v not in (None, ""):
                    return float(v)
            return 0.0
        kl = {}
        for h in self.e.bang("Mass Summary by Story"):
            kl[h.get("Story")] = kl.get(h.get("Story"), 0) + so(h, "ux", "massx")
        tong = sum(kl.values())
        if tong <= 0:
            raise LoiEtabs("Không đọc được bảng Mass Summary by Story. Hãy dùng phương pháp phổ phản ứng.")
        tam = {}
        try:
            for h in self.e.bang("Centers Of Mass And Rigidity"):
                tam.setdefault(h.get("Story"), []).append((so(h, "massx"), so(h, "xcm"), so(h, "ycm")))
        except LoiEtabs:
            pass
        thieu = []
        for t in self.tangs:
            t.W, t.xm, t.ym = self.W * kl.get(t.ten, 0) / tong, None, None
            ds = tam.get(t.ten) or []
            m = sum(d[0] for d in ds)
            if m > 0:
                x, y = sum(d[0] * d[1] for d in ds) / m, sum(d[0] * d[2] for d in ds) / m
                for k in (1, 0.001):  # bảng có thể ở m hoặc mm
                    if abs(x * k - t.xc) <= t.Lx / 2 + .01 and abs(y * k - t.yc) <= t.Ly / 2 + .01:
                        t.xm, t.ym = x * k, y * k
                        break
            if t.xm is None:
                t.xm, t.ym = t.xc, t.yc
                thieu.append(t.ten)
        if thieu:
            self.cb("Không đọc được tâm khối lượng, đã dùng tâm hình học ở: " + ", ".join(thieu))
        self.e.mo_khoa()

    # ------------------------------------------------------------ tổ hợp
    def lam_to_hop(self, bo):
        e, c = self.e, self.c
        self.bao("Lập tổ hợp")
        gn = T.CAP_HAU_QUA[c["cap_hau_qua"]][1]
        if self.tangs[-1].z - c["cao_do_mat_dat"] > 250:
            gn = max(gn, 1.2)
        ds = T.to_hop(self.tai, gn, c["tinh_tai_co_loi"], bo)
        th = set(e.cac_truong_hop())
        thieu = {k for t in ds for k in t.he_so} - th
        if thieu:
            raise LoiEtabs("Thiếu trường hợp tải (load case) cùng tên mẫu tải: " + ", ".join(sorted(thieu)))
        e.xoa_to_hop(TT)
        nhom = {}
        for t in ds:
            t.ten = TT + t.ten
            e.tao_to_hop(t.ten, t.he_so)
            nhom.setdefault(t.loai, []).append(t.ten)
        for loai, ten in nhom.items():
            e.tao_to_hop(f"{TT}BAO-{loai}", {k: 1 for k in ten}, bao=True)
        self.kq.update(to_hop=ds, tai=self.tai, gn=gn)
        self.bao(f"Đã tạo {len(ds)} tổ hợp và {len(nhom)} tổ hợp bao")

    # ------------------------------------------------------------ tự kiểm
    def tu_kiem(self):
        """So phản lực đáy của ETABS với lực đã tính."""
        k, dd = self.kq["kiem"], self.kq["dong_dat"]

        def them(ten, tinh, etabs, sai):
            dat = abs(abs(etabs) - abs(tinh)) <= sai * max(abs(tinh), 1e-9)
            k.append(dict(ten=ten, tinh=tinh, etabs=abs(etabs), dat=dat))
            if not dat:
                self.cb(f"{ten}: ETABS cho {abs(etabs):,.1f} kN, tính được {abs(tinh):,.1f} kN. Kiểm tra trước khi dùng.")
        for i, p in enumerate("XY"):
            if p in self.kq["gio"]:
                them(f"Tổng lực gió {p}", self.kq["gio"][p]["V"], self.e.phan_luc(f"{TT}G{p}")[i], 0.01)
        if dd and dd["ap_dung"]:
            for i, p in enumerate("XY"):
                V = abs(self.e.phan_luc(f"{TT}{'E' if dd['phuong_phap'] == 'tinh' else 'DD'}{p}")[i])
                if dd["phuong_phap"] == "tinh":
                    them(f"Tổng lực động đất {p}", dd["tinh"][p]["Fb"], V, 0.01)
                    continue
                dd["tinh"][p]["Vpho"] = V
                r = V / max(dd["tinh"][p]["Fb"], 1e-9)
                k.append(dict(ten=f"Lực cắt đáy phổ phản ứng {p} (so với tĩnh ngang)", tinh=dd["tinh"][p]["Fb"], etabs=V, dat=0.5 <= r <= 1.5))
                if not 0.5 <= r <= 1.5:
                    self.cb(f"Lực cắt đáy phổ phản ứng phương {p} bằng {r:.0%} giá trị tĩnh ngang tham khảo. Xem lại khối lượng, phần ngầm và số dạng dao động.")
