"""Lớp nối ETABS (OAPI qua COM, comtypes). Chỉ chạy trên Windows có ETABS đang mở.

Quy ước comtypes: hàm có tham số ref trả về [các giá trị ref..., mã lỗi]; mã lỗi khác 0 là hỏng.
"""
import os
import re

KN_M_C = 6
DEAD, SUPERDEAD, LIVE, QUAKE, WIND = 1, 2, 3, 5, 6
KIEU_TAI = {1: "Dead", 2: "Super Dead", 3: "Live", 4: "Reducible Live", 5: "Seismic", 6: "Wind", 7: "Snow", 8: "Other",
            11: "Roof Live"}


class LoiEtabs(RuntimeError):
    pass


def ket_noi():
    """Bám vào phiên ETABS đang mở. Trả về SapModel."""
    try:
        import comtypes.client
    except ImportError as e:
        raise LoiEtabs("Chưa cài comtypes. Chạy chay.bat, hoặc: py -m pip install comtypes") from e
    loi = None
    try:
        h = comtypes.client.CreateObject("ETABSv1.Helper")
        import comtypes.gen.ETABSv1 as E
        h = h.QueryInterface(E.cHelper)
        o = h.GetObject("CSI.ETABS.API.ETABSObject")
        if o is not None:
            return o.SapModel
    except Exception as e:  # noqa: BLE001 - thử cách thứ hai bên dưới
        loi = e
    try:
        return comtypes.client.GetActiveObject("CSI.ETABS.API.ETABSObject").SapModel
    except Exception as e:  # noqa: BLE001
        raise LoiEtabs("Không bám được vào ETABS. Mở ETABS và mô hình trước; chạy tool cùng quyền với ETABS (cả hai "
                       f"thường, hoặc cả hai Run as administrator). Chi tiết: {loi or e}") from e


class Etabs:
    def __init__(self, sap):
        self.m = sap
        self._dv = None

    # ---- gọi hàm và kiểm mã lỗi
    @staticmethod
    def goi(ham, *a, ten=""):
        r = ham(*a)
        ra, ma = (list(r[:-1]), r[-1]) if isinstance(r, (list, tuple)) else ([], r)
        if ma != 0:
            raise LoiEtabs(f"ETABS báo lỗi {ma} ở bước: {ten or getattr(ham, '__name__', ham)}")
        return ra

    # ---- phiên làm việc
    def bat_dau(self):
        self._dv = self.m.GetPresentUnits()
        self.goi(self.m.SetPresentUnits, KN_M_C, ten="đặt đơn vị kN, m")

    def ket_thuc(self):
        if self._dv:
            self.m.SetPresentUnits(self._dv)

    def duong_dan(self):
        return self.m.GetModelFilename(True) or ""

    def luu(self, p=""):
        self.goi(self.m.File.Save, *([p] if p else []), ten="lưu mô hình")

    def luu_ban_sao(self):
        """Lưu sang <tên>_TCVN.EDB rồi làm việc trên đó; tệp gốc giữ nguyên."""
        p = self.duong_dan()
        if not p or not re.search(r"\.edb$", p, re.I):
            raise LoiEtabs("Mô hình chưa được lưu. Hãy lưu thành tệp .EDB trước.")
        goc = os.path.splitext(p)[0]
        if goc.upper().endswith("_TCVN"):
            return p
        moi = goc + "_TCVN.EDB"
        if os.path.exists(moi):
            i = 2
            while os.path.exists(f"{goc}_{i}_TCVN.EDB"):
                i += 1
            moi = f"{goc}_{i}_TCVN.EDB"
        self.luu(moi)
        return moi

    def mo_khoa(self):
        if self.m.GetModelIsLocked():
            self.goi(self.m.SetModelIsLocked, False, ten="mở khoá mô hình")

    # ---- đọc hình học
    def tang(self):
        """[(tên, cao độ)] từ dưới lên, không kể Base; và cao độ Base."""
        n, ten, a, b = self.goi(self.m.Story.GetStories, ten="đọc danh sách tầng")[:4]
        ten, a, b = list(ten), list(a), list(b)

        def la_cao_do(u, v):  # tài liệu các đời ghi thứ tự cao độ, chiều cao tầng khác nhau
            return all(abs(u[i] - u[i - 1] - v[i]) < 1e-3 for i in range(1, len(u)))
        cao = a if la_cao_do(a, b) else b if la_cao_do(b, a) else None
        if cao is None or len(ten) < 2:
            raise LoiEtabs("Không đọc được cao độ tầng.")
        ds = sorted(zip(ten, cao), key=lambda t: t[1])
        return ds[1:], ds[0][1]

    def _ten_theo_tang(self, doi_tuong, tang):
        r = self.goi(doi_tuong.GetNameListOnStory, tang, ten=f"đọc đối tượng tầng {tang}")
        return list(r[1] or []) if r[0] else []

    def nut(self, ten):
        return tuple(self.goi(self.m.PointObj.GetCoordCartesian, ten, ten=f"toạ độ nút {ten}")[:3])

    def nut_tang(self, tang):
        return {p: self.nut(p) for p in self._ten_theo_tang(self.m.PointObj, tang)}

    def san(self, tang):
        """Tấm nằm ngang (hướng thiết kế Floor), bỏ lỗ mở."""
        return [a for a in self._ten_theo_tang(self.m.AreaObj, tang)
                if self.goi(self.m.AreaObj.GetDesignOrientation, a, ten="hướng tấm")[0] == 2
                and not self.goi(self.m.AreaObj.GetOpening, a, ten="lỗ mở")[0]]

    def nut_tam(self, tam):
        return list(self.goi(self.m.AreaObj.GetPoints, tam, ten="nút của tấm")[1])

    def nut_dung(self, tang):
        """Nút của cột và vách trong tầng (cả đầu trên và dưới; nơi gọi tự lọc theo cao độ)."""
        s = set()
        for f in self._ten_theo_tang(self.m.FrameObj, tang):
            if self.goi(self.m.FrameObj.GetDesignOrientation, f, ten="hướng thanh")[0] == 1:
                s |= set(self.goi(self.m.FrameObj.GetPoints, f, ten="nút của thanh")[:2])
        for a in self._ten_theo_tang(self.m.AreaObj, tang):
            if self.goi(self.m.AreaObj.GetDesignOrientation, a, ten="hướng tấm")[0] == 1:
                s |= set(self.nut_tam(a))
        return s

    def dam(self, tang):
        return [f for f in self._ten_theo_tang(self.m.FrameObj, tang)
                if self.goi(self.m.FrameObj.GetDesignOrientation, f, ten="hướng thanh")[0] == 2]

    def sang_cung(self, nut):
        """Nút có sàn cứng/bán cứng? eDiaphragmOption: 1 rời, 2 theo tấm, 3 sàn cứng chỉ định."""
        try:
            return self.goi(self.m.PointObj.GetDiaphragm, nut)[0] in (2, 3)
        except Exception:  # noqa: BLE001 - chỉ dùng để cảnh báo
            return None

    def nhom(self, ten):
        n, kieu, dt = self.goi(self.m.GroupDef.GetAssignments, ten, ten=f"đọc nhóm {ten}")[:3]
        d = {"dam": [], "san": []}
        for k, o in zip(kieu or [], dt or []):
            if k == 2:
                d["dam"].append(o)
            elif k == 5:
                d["san"].append(o)
        return d

    # ---- trường hợp tải
    def cac_mau_tai(self):
        r = self.goi(self.m.LoadPatterns.GetNameList, ten="đọc mẫu tải")
        kq = []
        for t in list(r[1] or []):
            k = self.goi(self.m.LoadPatterns.GetLoadType, t, ten="loại mẫu tải")[0]
            sw = self.goi(self.m.LoadPatterns.GetSelfWTMultiplier, t, ten="hệ số trọng lượng bản thân")[0]
            kq.append(dict(ten=t, kieu=int(k), sw=float(sw)))
        return kq

    def tao_mau_tai(self, ten, kieu, sw=0.0):
        """Tạo mẫu tải (và trường hợp tĩnh tuyến tính cùng tên). Trả về True nếu đã có từ trước."""
        if ten in [m["ten"] for m in self.cac_mau_tai()]:
            self.goi(self.m.LoadPatterns.SetSelfWTMultiplier, ten, sw, ten=f"sửa mẫu tải {ten}")
            return True
        self.goi(self.m.LoadPatterns.Add, ten, kieu, sw, True, ten=f"tạo mẫu tải {ten}")
        return False

    def cac_truong_hop(self):
        r = self.goi(self.m.LoadCases.GetNameList, ten="đọc trường hợp tải")
        return list(r[1] or [])

    def tai_san(self, tam, mau, q):
        self.goi(self.m.AreaObj.SetLoadUniform, tam, mau, q, 10, True, "Global", 0, ten=f"gán tải sàn {tam}")

    def xoa_tai_san(self, tam, mau):
        self.m.AreaObj.DeleteLoadUniform(tam, mau, 0)

    def tai_dam(self, thanh, mau, g):
        self.goi(self.m.FrameObj.SetLoadDistributed, thanh, mau, 1, 10, 0.0, 1.0, g, g, "Global", True, True, 0,
                 ten=f"gán tải dầm {thanh}")

    def xoa_tai_dam(self, thanh, mau):
        self.m.FrameObj.DeleteLoadDistributed(thanh, mau, 0)

    def tai_nut(self, nut, mau, fx, fy):
        self.goi(self.m.PointObj.SetLoadForce, nut, mau, [fx, fy, 0.0, 0.0, 0.0, 0.0], True, "Global", 0,
                 ten=f"đặt lực nút {nut}")

    def xoa_tai_nut(self, nut, mau):
        self.m.PointObj.DeleteLoadForce(nut, mau, 0)

    def nguon_khoi_luong(self, hs):
        """hs: {mẫu tải: hệ số}. Khối lượng chỉ lấy từ tải, vì trọng lượng bản thân đã nằm trong mẫu tải."""
        self.goi(self.m.PropMaterial.SetMassSource_1, False, False, True, len(hs), list(hs), [float(v) for v in hs.values()],
                 ten="nguồn khối lượng")

    # ---- dao động, phổ
    def dao_dong_rieng(self, ten, n):
        self.goi(self.m.LoadCases.ModalEigen.SetCase, ten, ten="tạo trường hợp dao động riêng")
        self.goi(self.m.LoadCases.ModalEigen.SetNumberModes, ten, n, 1, ten="số dạng dao động")

    def ham_pho(self, ten, diem):
        T, S = [float(p[0]) for p in diem], [float(p[1]) for p in diem]
        try:
            self.goi(self.m.Func.FuncRS.SetUser, ten, len(T), T, S, 0.05, ten="hàm phổ")
            return
        except Exception as e:  # noqa: BLE001 - đời ETABS không có SetUser: ghi qua bảng dữ liệu
            loi = e
        try:
            self._ham_pho_qua_bang(ten, T, S)
        except Exception as e:  # noqa: BLE001
            raise LoiEtabs(f"Không tạo được hàm phổ {ten} qua API ({loi}; {e}). Tạo tay: Define > Functions > Response "
                           f"Spectrum > From File, chọn tệp {ten}.txt cạnh mô hình (xem HUONG-DAN.md).") from e

    def _ham_pho_qua_bang(self, ten, T, S):
        khoa = "Functions - Response Spectrum - User Defined"
        db = self.m.DatabaseTables
        try:
            cu = self.bang(khoa)
        except LoiEtabs:
            cu = []
        r = self.goi(db.GetAllFieldsInTable, khoa, ten="đọc cấu trúc bảng phổ")
        pb, cot = r[0], list(r[2])

        def tim(*tu):
            for c in cot:
                if any(t in c.lower().replace(" ", "") for t in tu):
                    return c
            raise LoiEtabs("bảng phổ thiếu cột " + tu[0])
        c = [tim("name"), tim("period"), tim("value", "accel"), tim("damp")]
        hang = [[str(h.get(k) or "") for k in c] for h in cu if h.get(c[0]) != ten]
        hang += [[ten, f"{t:.6g}", f"{s:.8g}", "0.05" if i == 0 else ""] for i, (t, s) in enumerate(zip(T, S))]
        self.goi(db.SetTableForEditingArray, khoa, pb, c, len(hang), [x for h in hang for x in h], ten="ghi bảng phổ")
        kq = self.goi(db.ApplyEditedTables, True, ten="áp dụng bảng phổ")
        if kq[0] or kq[1]:
            raise LoiEtabs(f"ETABS từ chối bảng phổ: {kq[-1]}")

    def truong_hop_pho(self, ten, huong, ham, modal, lech_tam=0.05):
        rs = self.m.LoadCases.ResponseSpectrum
        self.goi(rs.SetCase, ten, ten=f"tạo trường hợp phổ {ten}")
        self.goi(rs.SetLoads, ten, 1, [huong], [ham], [9.81], ["Global"], [0.0], ten=f"tải của {ten}")
        self.goi(rs.SetModalCase, ten, modal, ten=f"dạng dao động của {ten}")
        self.goi(rs.SetEccentricity, ten, lech_tam, ten=f"lệch tâm ngẫu nhiên của {ten}")

    # ---- chạy và đọc kết quả
    def chay(self, cac=None):
        a = self.m.Analyze
        self.goi(a.SetRunCaseFlag, "", cac is None, True, ten="chọn trường hợp chạy")
        for c in cac or []:
            self.goi(a.SetRunCaseFlag, c, True, False, ten=f"chọn chạy {c}")
        self.goi(a.RunAnalysis, ten="chạy phân tích")

    def _chon(self, *cac):
        s = self.m.Results.Setup
        s.DeselectAllCasesAndCombosForOutput()
        for c in cac:
            self.goi(s.SetCaseSelectedForOutput, c, ten=f"chọn kết quả {c}")

    def dang(self, modal):
        """[(T, UX, UY, UZ)] và tổng (ΣUX, ΣUY)."""
        self._chon(modal)
        r = self.goi(self.m.Results.ModalParticipatingMassRatios, ten="đọc tỉ lệ khối lượng tham gia")
        if not r[0]:
            raise LoiEtabs("Phân tích dao động không cho kết quả. Xem Analysis Log trong ETABS (thường do mô hình mất ổn định).")
        ds = list(zip(r[4], r[5], r[6], r[7]))
        return ds, (r[8][-1], r[9][-1])

    def phan_luc(self, ten):
        """Phản lực đáy (Fx, Fy, Fz), giá trị tuyệt đối lớn nhất."""
        self._chon(ten)
        r = self.goi(self.m.Results.BaseReact, ten="đọc phản lực đáy")
        if not r[0]:
            raise LoiEtabs(f"Không có phản lực của {ten}: trường hợp này chưa chạy được.")
        return tuple(max(r[i], key=abs) for i in (4, 5, 6))

    def bang(self, khoa):
        r = self.goi(self.m.DatabaseTables.GetTableForDisplayArray, khoa, [""], "", 0, [], 0, [], ten=f"đọc bảng {khoa}")
        cot, n, dl = list(r[-3] or []), r[-2], list(r[-1] or [])
        return [dict(zip(cot, dl[i * len(cot):(i + 1) * len(cot)])) for i in range(n)]

    # ---- tổ hợp
    def xoa_to_hop(self, tien_to):
        r = self.goi(self.m.RespCombo.GetNameList, ten="đọc tổ hợp")
        cu = [c for c in (r[1] or []) if c.startswith(tien_to)]
        for c in sorted(cu, key=lambda c: not c.startswith(tien_to + "BAO")):  # xoá bao trước
            self.goi(self.m.RespCombo.Delete, c, ten=f"xoá tổ hợp cũ {c}")

    def tao_to_hop(self, ten, he_so, bao=False):
        self.goi(self.m.RespCombo.Add, ten, 1 if bao else 0, ten=f"tạo tổ hợp {ten}")
        for k, v in he_so.items():
            self.goi(self.m.RespCombo.SetCaseList, ten, 1 if bao else 0, k, float(v), ten=f"thêm {k} vào {ten}")

    def ve_lai(self):
        try:
            self.m.View.RefreshView(0, False)
        except Exception:  # noqa: BLE001
            pass
