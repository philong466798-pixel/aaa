"""Kiểm thử tool ETABS: trị số trong tiêu chuẩn, đối chiếu lõi web (js), cân bằng lực, tổ hợp, luồng trên mô hình giả lập."""
import json
import math
import os
import subprocess
import sys

import pytest

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(GOC, "etabs"))
import bao_cao  # noqa: E402
import tcvn as T  # noqa: E402
from ket_noi import Etabs, LoiEtabs  # noqa: E402
from mo_hinh_gia import SapGia  # noqa: E402
from quy_trinh import QuyTrinh  # noqa: E402


def js(ma):
    r = subprocess.run(["node", "-e", "const K=require('./js/engine.js');require('./js/engine-load.js');console.log(JSON.stringify(" + ma + "))"],
                       cwd=GOC, capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def nha(n=20, h=3.4, Lx=15.0, Ly=20.0, z0=0.0):
    return [T.Tang(f"T{i + 1}", z0 + h * (i + 1), Lx, Ly, Lx / 2, Ly / 2, 1000.0, Lx / 2, Ly / 2) for i in range(n)]


def test_bang_9_he_so_k():
    bang = {5: (1.05, .87, .59), 10: (1.18, 1, .72), 20: (1.33, 1.16, .88), 40: (1.5, 1.34, 1.07), 60: (1.61, 1.46, 1.2), 100: (1.76, 1.63, 1.39),
            150: (1.89, 1.77, 1.56), 200: (1.99, 1.88, 1.69), 300: (1.99, 1.97, 1.9), 400: (1.99, 1.97, 1.98)}
    for z, v in bang.items():
        for d, k in zip("ABC", v):
            if (z, d) != (5, "C"):  # zmin = 9,14 m
                assert T.k_gio(z, d) == pytest.approx(k, abs=0.011), (z, d)


@pytest.mark.parametrize("T1,mat", [(0.9, "rc"), (2.4, "rc"), (3.0, "st")])
def test_gio_khop_loi_web(T1, mat):
    g = T.gio(nha(), "X", "II", "C", T1, vat_lieu="btct" if mat == "rc" else "thep")
    w = js(f"K.wind({{zone:'II',terr:'C',b:20,d:15,n:20,h1:3.4,ht:3.4,T1:{T1},mat:'{mat}',aero:'auto',V50:0,gf:0}}).out")
    assert g["Gf"] == pytest.approx(w["Gf"], rel=1e-9)
    assert [r["F"] for r in g["hang"]] == pytest.approx([r["F"] for r in w["rows"]], rel=1e-9)


def test_gio_giat_ham_va_khoi_de():
    a, b = T.gio(nha(), "Y", "III", "B", .8), T.gio(nha(z0=5) + [T.Tang("HAM", 5.0, 40, 40)], "Y", "III", "B", .8, z0=5)
    assert b["V"] == pytest.approx(a["V"]) and len(b["hang"]) == 20  # tầng ở mặt đất không nhận gió
    t = nha()
    for x in t[:3]:
        x.Lx = x.Ly = 60
    assert T.gio(t, "X", "II", "B", .8)["b"] == 20  # khối đế không làm đổi b của nhà (10.2.4)
    with pytest.raises(T.LoiSoLieu):
        T.gio(nha(), "X", "II", "B", .8, dang="thap")


def test_pho_khop_loi_web_va_diem_gay():
    for lp, nen in ((lp, n) for lp in "12" for n in "ABCDE"):
        for t in (0, .03, .2, .5, 1, 1.5, 3, 6):
            assert T.Sd(t, .1, T.PHO[lp][nen], 3.9) == pytest.approx(js_pho[lp][nen][str(t)])
    d = T.bang_pho(.1, T.PHO["2"]["D"], 3.9)
    assert {0.0, .1, .3, 1.2, 10.0} <= {t for t, _ in d} and all(a[0] < b[0] for a, b in zip(d, d[1:]))


js_pho = js("Object.fromEntries(['1','2'].map(p=>[p,Object.fromEntries(['A','B','C','D','E'].map(s=>[s,Object.fromEntries("
            "[0,.03,.2,.5,1,1.5,3,6].map(t=>[t,K.sdT(t,.1,K.SPEC[p][s],3.9)]))]))]))")


def test_du_lieu_ag_khop_ban_web():
    r = subprocess.run(["node", "-p", "JSON.stringify(require('./js/data-ag.js'))"], cwd=GOC, capture_output=True, text=True, check=True)
    with open(os.path.join(GOC, "etabs", "du_lieu_ag.json"), encoding="utf-8") as f:
        assert json.load(f) == json.loads(r.stdout)


def test_he_so_ung_xu():
    assert T.he_so_ung_xu() == pytest.approx(3.9)
    assert T.he_so_ung_xu(deu_mat_bang=False) == pytest.approx(3.45)
    assert T.he_so_ung_xu(deu_mat_dung=False) == pytest.approx(3.12)
    assert T.he_so_ung_xu("tuong") == 3 and T.he_so_ung_xu("tuong", "DCH") == pytest.approx(4.4)
    assert T.he_so_ung_xu("de_xoan", deu_mat_dung=False) == pytest.approx(1.6) and T.he_so_ung_xu("tuong", kw=.5) == 1.5


def test_dong_dat_tinh_tinh_tay():
    r = T.dong_dat_tinh(nha(5), "X", .5, .1, T.PHO["1"]["C"], 3.9)
    assert r["Fb"] == pytest.approx(.1 * 1.15 * 2.5 / 3.9 * 5000 * .85)
    assert [h["F"] / r["Fb"] for h in r["hang"]] == pytest.approx([i / 15 for i in range(1, 6)])
    assert r["hang"][4]["M"] == pytest.approx(r["hang"][4]["F"] * .05 * 20)


def test_phan_bo_giu_nguyen_hop_luc():
    nut = [("a", 0, 0), ("b", 8, 0), ("c", 8, 6), ("d", 0, 7), ("e", 3, 2)]
    f, x0, y0 = T.phan_bo(nut, 100, -40, 55, 4.2, 3.1), 4.2, 3.1
    assert sum(v[0] for v in f.values()) == pytest.approx(100) and sum(v[1] for v in f.values()) == pytest.approx(-40)
    assert sum((x - x0) * f[t][1] - (y - y0) * f[t][0] for t, x, y in nut) == pytest.approx(55)
    with pytest.raises(T.LoiSoLieu):
        T.phan_bo([("a", 0, 0)], 10, 0, 5, 0, 0)


TAI = [T.Tai("G", "G", 1.1), T.Tai("K", "L", 1.2, psi_dd=.8), T.Tai("V", "L", 1.2, psi_dd=1), T.Tai("A", "Q", 1.3, "san", psi_dd=.3, giam=.35),
       T.Tai("F", "Q", 1.2, "san", psi_dd=.6, giam=.6), T.Tai("WX", "Q", 2.1, "gio", True, True), T.Tai("WY", "Q", 2.1, "gio", True, True),
       T.Tai("CT", "Q", 1.2, "CT")]


def test_to_hop_co_ban():
    ds = T.to_hop(TAI, gn=1.15, dong_dat=T.bo_dong_dat_pho("EX", "EY"))
    cb = [t.he_so for t in ds if t.loai == "CB"]

    def co(gn=1.15, **k):
        return any(set(h) == set(k) and all(h[x] == pytest.approx(gn * v, abs=1e-5) for x, v in k.items()) for h in cb)
    assert co(G=1.1, K=1.2, V=1.2 * .95, A=1.3, F=1.2, WX=2.1 * .9, CT=1.2 * .7)
    assert co(G=1.1, K=1.2 * .95, V=1.2, A=1.3 * .7, F=1.2 * .7, WY=-2.1, CT=1.2 * .9)
    assert co(G=.9, WX=2.1)
    assert not any("WX" in h and "WY" in h for h in cb)  # một hướng gió mỗi tổ hợp
    assert all(("A" in h) == ("F" in h) for h in cb)  # hoạt tải các sàn là một tải (6.6b)
    dd = [t.he_so for t in ds if t.loai == "DD"]
    assert dd == [{"G": 1, "K": .8, "V": 1, "A": .3, "F": .6, "EX": 1, "EY": .3}, {"G": 1, "K": .8, "V": 1, "A": .3, "F": .6, "EX": .3, "EY": 1}]
    assert [t.he_so for t in ds if t.loai == "DH"] == [{"G": 1, "K": 1, "V": 1, "A": .35, "F": .6}]


def test_to_hop_dac_biet_va_khop_loi_web():
    db = [t.he_so for t in T.to_hop(TAI[:1] + TAI[3:4] + TAI[5:7] + [T.Tai("CC", "A", 1.0)]) if t.loai == "DB"]
    assert any(h == pytest.approx({"G": 1.1, "A": .65, "WX": .63, "CC": 1}) for h in db)
    # cực trị nội lực trùng với hàm tổ hợp độc lập của trang web
    v = dict(G=1000, A=300, WX=100, WY=-70)
    ds = [t for t in T.to_hop(TAI[:1] + TAI[3:4] + TAI[5:7]) if t.loai == "CB"]
    ta = [sum(v[k] * x for k, x in t.he_so.items()) for t in ds]
    c = ",".join(f"{{name:'{k}',type:'{t}',N:{v[k]},Mx:0,My:0,Q:0,gf:{g}}}" for k, t, g in (("G", "G", 1.1), ("A", "Q", 1.3), ("WX", "W", 2.1), ("WY", "W", 2.1)))
    w = [u["N"] for u in js(f"K.combos([{c}]).uls") if u["kind"] == "CB"]
    assert max(ta) == pytest.approx(max(w)) and min(ta) <= 900 - 210 + 1e-6


def test_bo_dong_dat_tinh():
    b = T.bo_dong_dat_tinh("X", "Y", "MX", "MY")
    assert len(b) == 32 and len({tuple(x.items()) for x in b}) == 32
    assert all(abs(x["X"]) == abs(x["MX"]) and {abs(x["X"]), abs(x["Y"])} == {1, .3} for x in b)


def chay(tmp_path, ch=None, sap=None):
    s = sap or SapGia(tep=str(tmp_path / "nha.EDB"))
    s.tep = s.tep or str(tmp_path / "nha.EDB")
    return s, QuyTrinh(Etabs(s), {"agR": .1, **(ch or {})}, lambda *_: None).chay()


def test_luong_pho_phan_ung(tmp_path):
    s, kq = chay(tmp_path)
    assert kq["tep"].endswith("nha_TCVN.EDB")
    # khối lượng tính tay: mặt bằng 24 × 12, 10 tầng
    S, psi = 24 * 12, .3 * .8
    W = S * (10 * 5 + 9 * (1.5 + 1 + psi * 2) + 2 + .3 * .7)
    assert kq["dao_dong"]["W"] == pytest.approx(W)
    # chu kỳ khung cắt đều 10 tầng: công thức kín (tầng mái nhẹ hơn chút nên cho phép lệch)
    m = S * (5 + 2.5 + psi * 2) / 9.81
    assert kq["dao_dong"]["T1"]["X"] == pytest.approx(2 * math.pi / (2 * math.sqrt(s.k / m) * math.sin(math.pi / 42)), rel=.02)
    assert all(k["dat"] for k in kq["kiem"]) and len(kq["kiem"]) == 4
    assert s.combo["TV-BAO-CB"][0] == 1 and set(s.combo["TV-BAO-DD"][1]) == {"TV-DD01", "TV-DD02"}
    assert s.dv == 6 and "Dead" in " ".join(kq["canh_bao"])
    h = bao_cao.lap(kq)
    assert "Lực cắt đáy phổ phản ứng" in h and "<svg" in h and "nan" not in h


def test_chay_lai_khong_cong_don(tmp_path):
    s, a = chay(tmp_path)
    q, n, c = dict(s.q_nut), dict(s.q_san), dict(s.combo)
    _, b = chay(tmp_path, sap=s)
    assert (s.q_nut, s.q_san, s.combo) == (q, n, c) and a["tep"] == b["tep"]
    chay(tmp_path, {"tang": [{"tang": "*", "khu_vuc": "D2", "hoan_thien": 1}]}, s)
    assert {m for _, m in s.q_san} == {"TV-HT-D", "TV-HTHIEN"}


def test_luong_tinh_ngang_va_ham(tmp_path):
    s, kq = chay(tmp_path, {"phuong_phap": "tinh", "loai_pho": "1", "deu_mat_bang": False}, SapGia(n=8, ham=2))
    dd = kq["dong_dat"]
    assert dd["phuong_phap"] == "tinh" and all(k["dat"] for k in kq["kiem"])
    assert [h["tang"] for h in dd["tinh"]["X"]["hang"]] == [f"T{i}" for i in range(1, 9)]
    # lực xoắn thuần tuý không sinh lực ngang
    assert sum(v[0] for (_, m), v in s.q_nut.items() if m == "TV-EX-XOAN") == pytest.approx(0, abs=1e-6)
    assert len([t for t in kq["to_hop"] if t.loai == "DD"]) == 32
    _, kq = chay(tmp_path, {"phuong_phap": "tinh"}, SapGia(n=25))
    assert kq["dong_dat"]["phuong_phap"] == "pho" and any("Đã chuyển sang" in c for c in kq["canh_bao"])


def test_mau_tai_co_san(tmp_path):
    ch = {"gan_tai_san": False, "dong_dat": "khong", "tai_khac": [{"ten": "Dead", "loai": "tinh_tai"}, {"ten": "Live", "loai": "hoat_tai", "nhom": "E"}]}
    s, kq = chay(tmp_path, ch)
    assert "TV-BT" not in s.mau  # Dead đã có trọng lượng bản thân
    assert {t.ten: t.loai for t in kq["tai"]} == {"Dead": "G", "Live": "L", "TV-GX": "Q", "TV-GY": "Q"}
    assert s.nkl == {"Dead": 1.0, "Live": .8} and not s.q_san


def test_nhom_va_tuong_dam(tmp_path):
    ch = {"tang": [{"tang": "*", "khu_vuc": "A1", "hoan_thien": 1.2, "tuong_dam": 8}], "nhom": [{"nhom": "WC", "khu_vuc": "A2", "hoan_thien": 2.5}]}
    s, _ = chay(tmp_path, ch)
    assert s.q_san["F1-1-1", "TV-HT-A"] == 3 and s.q_san["F1-1-1", "TV-HTHIEN"] == 2.5 and s.q_san["F1-2-1", "TV-HT-A"] == 1.5
    assert set(s.q_dam.values()) == {8.0}


def test_ham_pho_qua_bang_khi_api_thieu(tmp_path):
    a, _ = chay(tmp_path)
    b, kq = chay(tmp_path, sap=SapGia(setuser=False))
    assert [x for d in b.pho["TV-PHOX"] for x in d] == pytest.approx([x for d in a.pho["TV-PHOX"] for x in d], rel=1e-4) and all(k["dat"] for k in kq["kiem"])


def test_dong_dat_yeu_va_loi_nhap(tmp_path):
    _, kq = chay(tmp_path, {"agR": .03})
    assert not kq["dong_dat"]["ap_dung"] and not [t for t in kq["to_hop"] if t.loai == "DD"]
    assert bao_cao.lap(kq)
    for sai in ({"agR": 0}, {"agR": 9.81}, {"vung_gio": "VI"}, {"la": 1}, {"tang": [{"tang": "*", "khu_vuc": "Z"}]}, {"vat_lieu": "thep"},
                {"tang": [{"tang": "*", "khu_vuc": "0", "hoat_tai": 2}]}, {"cao_do_mat_dat": 500}, {"tai_khac": [{"ten": "XX", "loai": "tinh_tai"}]}):
        with pytest.raises(T.LoiSoLieu):
            chay(tmp_path, sai)
    with pytest.raises(LoiEtabs):
        Etabs(SapGia()).luu_ban_sao()  # mô hình chưa lưu
