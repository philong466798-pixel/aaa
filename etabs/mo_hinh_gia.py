"""ETABS giả lập để chạy thử và kiểm thử khi không có ETABS: khung cắt (mỗi tầng một bậc tự do mỗi phương).

Chỉ bắt chước các hàm OAPI mà ket_noi.py gọi, cùng quy ước trả về của comtypes.
"""
import math


def tri_rieng(A):
    """Jacobi cho ma trận đối xứng; trả về (trị riêng, véc tơ cột)."""
    n = len(A)
    A = [r[:] for r in A]
    V = [[float(i == j) for j in range(n)] for i in range(n)]
    for _ in range(100):
        if sum(A[i][j] ** 2 for i in range(n) for j in range(n) if i != j) < 1e-18 * sum(A[i][i] ** 2 for i in range(n)):
            break
        for p in range(n):
            for q in range(p + 1, n):
                if abs(A[p][q]) < 1e-300:
                    continue
                th = (A[q][q] - A[p][p]) / (2 * A[p][q])
                t = (1 if th >= 0 else -1) / (abs(th) + math.sqrt(th * th + 1))
                c = 1 / math.sqrt(t * t + 1)
                s = t * c
                for k in range(n):
                    A[k][p], A[k][q] = c * A[k][p] - s * A[k][q], s * A[k][p] + c * A[k][q]
                for k in range(n):
                    A[p][k], A[q][k] = c * A[p][k] - s * A[q][k], s * A[p][k] + c * A[q][k]
                for k in range(n):
                    V[k][p], V[k][q] = c * V[k][p] - s * V[k][q], s * V[k][p] + c * V[k][q]
    return [A[i][i] for i in range(n)], V


class _O:
    """Đối tượng con; mọi hàm nằm ở SapGia với tên <tiền tố>_<hàm>."""

    def __init__(self, goc, tt):
        self._g, self._t = goc, tt

    def __getattr__(self, k):
        if k.startswith("_"):
            raise AttributeError(k)
        return getattr(self._g, f"{self._t}_{k}")


class SapGia:
    def __init__(self, n=10, cao=3.6, nhip_x=(8, 8, 8), nhip_y=(6, 6), bt=5.0, tep="", k_tang=6.0e5, ham=0, setuser=True):
        self.tep, self.khoa, self.dv, self.setuser = tep, False, 6, setuser
        self.xs = [sum(nhip_x[:i]) for i in range(len(nhip_x) + 1)]
        self.ys = [sum(nhip_y[:i]) for i in range(len(nhip_y) + 1)]
        self.tang = ["Base"] + [f"HAM{ham - i}" for i in range(ham)] + [f"T{i + 1}" for i in range(n)]
        self.z = [cao * (i - ham) for i in range(n + ham + 1)]
        self.k, self.bt = k_tang, bt  # độ cứng tầng kN/m; trọng lượng bản thân quy đổi kN/m²
        self.nut, self.thanh, self.tam = {}, {}, {}
        for i, z in enumerate(self.z):
            for a, x in enumerate(self.xs):
                for b, y in enumerate(self.ys):
                    self.nut[f"P{i}-{a}-{b}"] = (x, y, z)
                    if i:
                        self.thanh[f"C{i}-{a}-{b}"] = (i, 1, f"P{i - 1}-{a}-{b}", f"P{i}-{a}-{b}")
                        if a:
                            self.thanh[f"BX{i}-{a}-{b}"] = (i, 2, f"P{i}-{a - 1}-{b}", f"P{i}-{a}-{b}")
                        if b:
                            self.thanh[f"BY{i}-{a}-{b}"] = (i, 2, f"P{i}-{a}-{b - 1}", f"P{i}-{a}-{b}")
                        if a and b:
                            self.tam[f"F{i}-{a}-{b}"] = (i, (self.xs[a] - self.xs[a - 1]) * (self.ys[b] - self.ys[b - 1]),
                                                         [f"P{i}-{p}-{q}" for p, q in ((a - 1, b - 1), (a, b - 1), (a, b), (a - 1, b))])
        self.mau = {"Dead": [1, 1.0], "Live": [3, 0.0]}
        self.th = {"Dead": ("tinh", "Dead"), "Live": ("tinh", "Live"), "Modal": ("modal", 12)}
        self.q_san, self.q_dam, self.q_nut, self.nkl = {}, {}, {}, {}
        self.nhom, self.pho, self.combo, self.chon, self.chay_co, self.da_chay = {"WC": ["F1-1-1"]}, {}, {}, [], set(), set()
        for o in ("File", "Story", "PointObj", "AreaObj", "FrameObj", "GroupDef", "LoadPatterns", "LoadCases", "PropMaterial", "Analyze",
                  "Results", "DatabaseTables", "RespCombo"):
            setattr(self, o, _O(self, o))
        self.LoadCases.__dict__.update(ModalEigen=_O(self, "ME"), ResponseSpectrum=_O(self, "RS"))
        self.Results.__dict__["Setup"] = _O(self, "SU")
        self.Func = type("F", (), {"FuncRS": _O(self, "FR")})()

    def _sua(self):
        """Mô hình bị khoá sau khi chạy: sửa số liệu lúc đó là lỗi, như ETABS."""
        return 1 if self.khoa else 0

    # --- chung
    def GetPresentUnits(self): return self.dv
    def SetPresentUnits(self, u): self.dv = u; return 0
    def GetModelFilename(self, p=True): return self.tep
    def GetModelIsLocked(self): return self.khoa
    def SetModelIsLocked(self, v): self.khoa = v; self.da_chay = set() if not v else self.da_chay; return 0
    def File_Save(self, p=""): self.tep = p or self.tep; return 0

    def Story_GetStories(self):
        h = [0.0] + [self.z[i] - self.z[i - 1] for i in range(1, len(self.z))]
        n = len(self.z)
        return [n - 1, tuple(self.tang), tuple(self.z), tuple(h), (False,) * n, ("None",) * n, (False,) * n, (0.0,) * n, 0]

    def PointObj_GetNameListOnStory(self, t):
        z = self.z[self.tang.index(t)]
        r = tuple(k for k, p in self.nut.items() if p[2] == z)
        return [len(r), r, 0]
    def PointObj_GetCoordCartesian(self, p): return [*self.nut[p], 0]
    def PointObj_GetDiaphragm(self, p): return [2, "", 0]
    def PointObj_SetLoadForce(self, p, m, v, thay, cs, it):
        if self._sua() or m not in self.mau: return [v, 1]
        self.q_nut[p, m] = tuple(v); return [v, 0]
    def PointObj_DeleteLoadForce(self, p, m, it): self.q_nut.pop((p, m), None); return 0

    def AreaObj_GetNameListOnStory(self, t):
        r = tuple(k for k, a in self.tam.items() if self.tang[a[0]] == t); return [len(r), r, 0]
    def AreaObj_GetDesignOrientation(self, a): return [2, 0]
    def AreaObj_GetOpening(self, a): return [False, 0]
    def AreaObj_GetPoints(self, a): return [4, tuple(self.tam[a][2]), 0]
    def AreaObj_SetLoadUniform(self, a, m, q, d, thay, cs, it):
        if self._sua() or m not in self.mau or d != 10: return 1
        self.q_san[a, m] = q; return 0
    def AreaObj_DeleteLoadUniform(self, a, m, it): self.q_san.pop((a, m), None); return 0

    def FrameObj_GetNameListOnStory(self, t):
        r = tuple(k for k, f in self.thanh.items() if self.tang[f[0]] == t); return [len(r), r, 0]
    def FrameObj_GetDesignOrientation(self, f): return [self.thanh[f][1], 0]
    def FrameObj_GetPoints(self, f): return [*self.thanh[f][2:], 0]
    def FrameObj_SetLoadDistributed(self, f, m, kieu, d, a, b, v1, v2, cs, rel, thay, it):
        if self._sua() or m not in self.mau: return 1
        self.q_dam[f, m] = v1; return 0
    def FrameObj_DeleteLoadDistributed(self, f, m, it): self.q_dam.pop((f, m), None); return 0
    def GroupDef_GetAssignments(self, n):
        if n not in self.nhom: return [0, None, None, 1]
        d = self.nhom[n]; return [len(d), tuple(5 if x in self.tam else 2 for x in d), tuple(d), 0]

    # --- tải
    def LoadPatterns_GetNameList(self): return [len(self.mau), tuple(self.mau), 0]
    def LoadPatterns_GetLoadType(self, m): return [self.mau[m][0], 0]
    def LoadPatterns_GetSelfWTMultiplier(self, m): return [self.mau[m][1], 0]
    def LoadPatterns_SetSelfWTMultiplier(self, m, s): self.mau[m][1] = s; return self._sua()
    def LoadPatterns_Add(self, m, k, s, them):
        if self._sua() or m in self.mau: return 1
        self.mau[m] = [k, s]; self.th[m] = ("tinh", m); return 0
    def LoadCases_GetNameList(self): return [len(self.th), tuple(self.th), 0]
    def PropMaterial_SetMassSource_1(self, a, b, c, n, m, s): self.nkl = dict(zip(m, s)); return [a, b, c, m, s, self._sua()]
    def ME_SetCase(self, t): self.th[t] = ("modal", 12); return self._sua()
    def ME_SetNumberModes(self, t, a, b): self.th[t] = ("modal", a); return 0
    def FR_SetUser(self, t, n, T, S, d):
        if not self.setuser: raise AttributeError("SetUser")
        self.pho[t] = list(zip(T, S)); return [T, S, 0]
    def RS_SetCase(self, t): self.th[t] = ("pho", None); return self._sua()
    def RS_SetLoads(self, t, n, u, f, sf, cs, a):
        if f[0] not in self.pho: return [u, f, sf, cs, a, 1]
        self.th[t] = ("pho", (u[0], f[0], sf[0])); return [u, f, sf, cs, a, 0]
    def RS_SetModalCase(self, t, m): return 0 if m in self.th else 1
    def RS_SetEccentricity(self, t, e): return 0

    # --- bảng dữ liệu
    def DatabaseTables_GetTableForDisplayArray(self, k, *a):
        if k == "Mass Summary by Story":
            m = self._m()
            d = [x for i in range(len(self.z) - 1, 0, -1) for x in (self.tang[i], str(m[i] * 1000), str(m[i] * 1000), "0")]  # kg
            return [("",), 1, ("Story", "UX", "UY", "UZ"), len(self.z) - 1, tuple(d), 0]
        if k == "Centers Of Mass And Rigidity":
            m = self._m()
            d = [x for i in range(1, len(self.z)) for x in (self.tang[i], "D1", str(m[i] * 1000), str(self.xs[-1] * 500), str(self.ys[-1] * 500))]
            return [("",), 1, ("Story", "Diaphragm", "Mass X", "XCM", "YCM"), len(self.z) - 1, tuple(d), 0]
        return [("",), 0, None, 0, None, 1]
    def DatabaseTables_GetAllFieldsInTable(self, k): return [1, 4, ("Name", "Period", "Value", "Damping"), (), (), (), (), 0]
    def DatabaseTables_SetTableForEditingArray(self, k, pb, c, n, d): self._ban = (list(c), n, list(d)); return [pb, c, d, 0]
    def DatabaseTables_ApplyEditedTables(self, log):
        c, n, d = self._ban
        for i in range(n):
            h = d[i * 4:i * 4 + 4]; self.pho.setdefault(h[0], []).append((float(h[1]), float(h[2])))
        return [0, 0, 0, 0, "", 0]

    # --- phân tích
    def _tong_tang(self, mau):
        """Trọng lượng (kN) của mẫu tải ở từng tầng."""
        w = [0.0] * len(self.z)
        for a, (i, S, _) in self.tam.items():
            w[i] += S * (self.bt * self.mau[mau][1] + self.q_san.get((a, mau), 0))
        for (f, m), v in self.q_dam.items():
            if m == mau:
                p, q = self.nut[self.thanh[f][2]], self.nut[self.thanh[f][3]]
                w[self.thanh[f][0]] += v * math.dist(p, q)
        return w

    def _m(self):
        m = [0.0] * len(self.z)
        for t, s in self.nkl.items():
            m = [a + s * b / 9.81 for a, b in zip(m, self._tong_tang(t))]
        return m

    def _dang(self):
        """Dao động khung cắt: [(T, tỉ lệ khối lượng)] (phương Y cứng gấp 0,8)."""
        m = self._m()[1:]
        n = len(m)
        K = [[0.0] * n for _ in range(n)]
        for i in range(n):
            K[i][i] += self.k
            if i:
                K[i - 1][i - 1] += self.k; K[i][i - 1] -= self.k; K[i - 1][i] -= self.k
        A = [[K[i][j] / math.sqrt(m[i] * m[j]) for j in range(n)] for i in range(n)]
        w2, V = tri_rieng(A)
        r = []
        for j in range(n):
            g = sum(math.sqrt(m[i]) * V[i][j] for i in range(n))
            r.append((2 * math.pi / math.sqrt(w2[j]), g * g / sum(m)))
        return sorted(r, reverse=True)

    def Analyze_SetRunCaseFlag(self, t, chay, tat):
        if tat: self.chay_co = set(self.th) if chay else set()
        elif t not in self.th: return 1
        else: (self.chay_co.add if chay else self.chay_co.discard)(t)
        return 0
    def Analyze_RunAnalysis(self): self.khoa = True; self.da_chay |= self.chay_co; return 0
    def SU_DeselectAllCasesAndCombosForOutput(self): self.chon = []; return 0
    def SU_SetCaseSelectedForOutput(self, t): self.chon.append(t); return 0 if t in self.th else 1

    def Results_ModalParticipatingMassRatios(self):
        t = self.chon[0]
        if t not in self.da_chay: return [0] + [()] * 16 + [0]
        ds = [(T, m, 0.0) for T, m in self._dang()] + [(T / math.sqrt(0.8), 0.0, m) for T, m in self._dang()]
        ds = sorted(ds, reverse=True)[:self.th[t][1]]
        sx = [sum(d[1] for d in ds[:i + 1]) for i in range(len(ds))]
        sy = [sum(d[2] for d in ds[:i + 1]) for i in range(len(ds))]
        o = (0.0,) * len(ds)
        return [len(ds), (t,) * len(ds), ("Mode",) * len(ds), tuple(range(1, len(ds) + 1)), tuple(d[0] for d in ds), tuple(d[1] for d in ds),
                tuple(d[2] for d in ds), o, tuple(sx), tuple(sy), o, o, o, o, o, o, o, 0]

    def Results_BaseReact(self):
        t = self.chon[0]
        if t not in self.da_chay: return [0] + [()] * 9 + [0.0, 0.0, 0.0, 0]
        kieu, d = self.th[t]
        F = [0.0, 0.0, 0.0]
        if kieu == "tinh":
            F[2] = sum(self._tong_tang(d))
            for (p, m), v in self.q_nut.items():
                if m == d:
                    F[0] -= v[0]; F[1] -= v[1]
        elif kieu == "pho":
            u, f, sf = d
            c, bang, M = 1 if u != "U2" else 1 / math.sqrt(0.8), self.pho[f], sum(self._m())

            def S(T):
                for (a, x), (b, y) in zip(bang, bang[1:]):
                    if a <= T <= b: return x + (y - x) * (T - a) / (b - a)
                return bang[-1][1]
            F[{"U1": 0, "U2": 1, "U3": 2}[u]] = math.sqrt(sum((S(T * c) * sf * r * M) ** 2 for T, r in self._dang()))
        return [1, (t,), ("",), (0.0,), (F[0],), (F[1],), (F[2],), (0.0,), (0.0,), (0.0,), 0.0, 0.0, 0.0, 0]

    # --- tổ hợp
    def RespCombo_GetNameList(self): return [len(self.combo), tuple(self.combo), 0]
    def RespCombo_Delete(self, t): return 0 if self.combo.pop(t, None) else 1
    def RespCombo_Add(self, t, k):
        if t in self.combo: return 1
        self.combo[t] = (k, {}); return 0
    def RespCombo_SetCaseList(self, t, loai, k, s):
        if k not in (self.combo if loai else self.th): return [loai, 1]
        self.combo[t][1][k] = s; return [loai, 0]
