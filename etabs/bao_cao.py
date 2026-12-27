"""Thuyết minh tải trọng dạng HTML, mở bằng trình duyệt hoặc Word."""
import html

import tcvn as T

TEN_LOAI = {"CB": "Tổ hợp cơ bản (TTGH I)", "DB": "Tổ hợp đặc biệt", "DD": "Tổ hợp động đất", "TC": "Tổ hợp tiêu chuẩn (TTGH II)",
            "DH": "Phần dài hạn (TTGH II)"}
LOAI_TAI = {"G": "Thường xuyên", "L": "Tạm thời dài hạn", "Q": "Tạm thời ngắn hạn", "A": "Đặc biệt"}


def so(x, n=2):
    if x is None or x == "":
        return "–"
    if isinstance(x, str):
        return html.escape(x)
    return f"{x:,.{n}f}".replace(",", "\u202f").replace(".", ",")


def bang(dau, hang):
    td = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in h) + "</tr>" for h in hang)
    return f"<div class=cuon><table><tr>{''.join(f'<th>{d}</th>' for d in dau)}</tr>{td}</table></div>"


def do_thi_pho(d):
    """Hình phổ thiết kế, một đường mỗi phương (gộp nếu trùng)."""
    W, H, mT = 560, 220, 4.0
    m = max(s for v in d.values() for _, s in v) * 1.1
    duong, nhan = "", ""
    ds = list(d.items())
    if len(ds) == 2 and ds[0][1] == ds[1][1]:
        ds = [("X, Y", ds[0][1])]
    for i, (p, v) in enumerate(ds):
        mau = ("#0b5cad", "#b4540a")[i]
        pts = " ".join(f"{45 + t / mT * (W - 60):.1f},{H - 30 - s / m * (H - 45):.1f}" for t, s in v if t <= mT)
        duong += f'<polyline points="{pts}" fill="none" stroke="{mau}" stroke-width="2"/>'
        nhan += f'<text x="{W - 100}" y="{28 + 16 * i}" fill="{mau}">Phương {p}</text>'
    truc = "".join(f'<line x1="{45 + t / 4 * (W - 60)}" x2="{45 + t / 4 * (W - 60)}" y1="15" y2="{H - 30}" stroke="#ddd"/>'
                   f'<text x="{45 + t / 4 * (W - 60)}" y="{H - 14}" text-anchor="middle">{t}</text>' for t in range(5))
    truc += "".join(f'<line x1="45" x2="{W - 15}" y1="{H - 30 - k * (H - 45) / 4}" y2="{H - 30 - k * (H - 45) / 4}" stroke="#ddd"/>'
                    f'<text x="40" y="{H - 26 - k * (H - 45) / 4}" text-anchor="end">{so(m * k / 4, 3)}</text>' for k in range(5))
    return (f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="Phổ thiết kế" font-size="11" fill="#444">{truc}{duong}{nhan}'
            f'<text x="{W - 15}" y="{H - 2}" text-anchor="end">T, s</text><text x="4" y="11">Sd/g</text></svg>')


def lap(kq):
    c, h = kq["cau_hinh"], []
    a = h.append
    ten = html.escape(c["ten_cong_trinh"] or "Công trình")
    a(f"<h1>Tải trọng và tổ hợp: {ten}</h1><p>Mô hình: {html.escape(kq.get('tep') or '–')}. Đơn vị kN, m, s. Tiêu chuẩn TCVN 2737:2023 và "
      "TCVN 9386-1.</p>")
    if kq["canh_bao"]:
        a("<h2>Cần xem lại</h2><ul class=cb>" + "".join(f"<li>{html.escape(x)}</li>" for x in kq["canh_bao"]) + "</ul>")
    if kq["kiem"]:
        a("<h2>So phản lực đáy của ETABS với lực đã tính</h2>")
        a(bang(["Đại lượng", "Tính, kN", "ETABS, kN", "Kết quả"],
               [[k["ten"], so(k["tinh"], 1), so(k["etabs"], 1), "Đạt" if k["dat"] else "<b class=xau>Xem lại</b>"] for k in kq["kiem"]]))
    if kq.get("tai_san"):
        a("<h2>1. Tĩnh tải, hoạt tải gán lên sàn</h2>")
        a(bang(["Vị trí", "Khu vực", "Hoạt tải, kN/m²", "Hoàn thiện, kN/m²", "Vách ngăn, kN/m²", "Tường trên dầm, kN/m", "Số tấm"],
               [[html.escape(r["noi"]), f"{r['khu_vuc']}: {T.KHU_VUC[r['khu_vuc']][0]}" if r["khu_vuc"] else "–", so(r["q"]), so(r["hoan_thien"]),
                 so(r["vach_ngan"]), so(r["tuong_dam"]), r["so_tam"]] for r in kq["tai_san"]]))
    a("<h2>2. Trường hợp tải</h2>")
    kl = kq["khoi_luong"]
    a(bang(["Tên", "Loại", "γf", "Hệ số trong tổ hợp động đất", "Hệ số khối lượng ψE"],
           [[html.escape(t.ten), LOAI_TAI[t.loai], so(t.gf), so(1.0 if t.loai == "G" else t.psi_dd), so(kl.get(t.ten, 0.0))] for t in kq["tai"]]))
    dd = kq["dao_dong"]
    a(f"<h2>3. Dao động riêng</h2><p>T1x = <b>{so(dd['T1']['X'], 3)} s</b>; T1y = <b>{so(dd['T1']['Y'], 3)} s</b>. Khối lượng tham gia "
      f"{so(dd['tong'][0] * 100, 1)} % (X), {so(dd['tong'][1] * 100, 1)} % (Y). Tổng trọng lượng tham gia dao động W = {so(dd['W'], 0)} kN.</p>")
    a(bang(["Dạng", "T, s", "UX, %", "UY, %"], [[i + 1, so(d[0], 3), so(d[1] * 100, 1), so(d[2] * 100, 1)] for i, d in enumerate(dd["dang"][:12])]))
    if kq["gio"]:
        a("<h2>4. Gió (TCVN 2737:2023, mục 10)</h2>")
        for p, g in kq["gio"].items():
            gg = g["giat"]
            a(f"<h3>Phương {p}</h3><p>h = {so(g['h'])} m, b = {so(g['b'])} m, d = {so(g['d'])} m; vùng {c['vung_gio']}, địa hình {c['dia_hinh']}; "
              f"W3s,10 = 0,852·W0 = {so(g['W3'], 4)} kN/m²; T1 = {so(g['T1'], 3)} s → Gf = <b>{so(g['Gf'], 3)}</b>"
              + (f" (I = {so(gg['I'], 3)}, L = {so(gg['L'], 1)} m, Q = {so(gg['Q'], 3)}, R = {so(gg['R'], 3)}, gR = {so(gg['gR'], 3)})" if gg else "")
              + (f"; cx = {so(g['cD'])} (nhập tay)" if g["cE"] == 0 else f"; đón gió c = {so(g['cD'], 3)}, khuất gió c = −{so(g['cE'], 3)}") + ".</p>")
            a(bang(["Tầng", "z, m", "ze, m", "k(ze)", "Diện đón gió, m²", "Áp lực đón + khuất, kN/m²", "Lực tiêu chuẩn, kN"],
                   [[html.escape(r["tang"]), so(r["z"]), so(r["ze"]), so(r["k"], 3), so(r["S"], 1), so(r["p"], 3), so(r["F"], 1)] for r in reversed(g["hang"])]))
            a(f"<p>Tổng lực ngang tiêu chuẩn {so(g['V'], 1)} kN; mô men lật tại mặt đất {so(g['M'], 0)} kNm. Lực đặt qua tâm hình học của tầng.</p>")
    d = kq["dong_dat"]
    if d:
        S, TB, TC, TD = d["pho"]
        a(f"<h2>5. Động đất (TCVN 9386-1)</h2><p>ag = γI·agR = {so(d['gI'])} × {so(c['agR'], 4)}g = <b>{so(d['ag'], 4)}g</b> (động đất {d['muc']}). "
          f"Phổ loại {c['loai_pho']}, nền {c['nen']}: S = {so(S)}; TB = {so(TB)}; TC = {so(TC)}; TD = {so(TD)} s; β = 0,2.</p>")
        if d["ap_dung"]:
            a(f"<p>q theo X = {so(d['q']['X'])}; theo Y = {so(d['q']['Y'])}. Phương pháp: "
              + ("phổ phản ứng dạng dao động, lệch tâm ngẫu nhiên 5 %." if d["phuong_phap"] == "pho" else "lực tĩnh ngang tương đương, lệch tâm ngẫu nhiên 5 %.") + "</p>")
            if d.get("duong_pho"):
                a(do_thi_pho(d["duong_pho"]))
            a(bang(["Phương", "T1, s", "Sd(T1)/g", "λ", "Fb tĩnh ngang, kN", "Lực cắt đáy phổ phản ứng, kN"],
                   [[p, so(dd["T1"][p], 3), so(t["Sd"], 4), so(t["lam"]), so(t["Fb"], 1), so(t.get("Vpho"), 1)] for p, t in d["tinh"].items()]))
            for p, t in d["tinh"].items():
                if "hang" in t:
                    a(f"<h3>Lực tầng phương {p}</h3>" + bang(["Tầng", "z, m", "W, kN", "F, kN", "Mô men xoắn ngẫu nhiên, kNm"],
                      [[html.escape(r["tang"]), so(r["z"]), so(r["W"], 0), so(r["F"], 1), so(r["M"], 1)] for r in reversed(t["hang"])]))
    a(f"<h2>6. Tổ hợp</h2><p>γn = {so(kq['gn'])} (chỉ nhân vào tổ hợp cơ bản). ψt = 1,0; 0,9; 0,7 (6.4); ψL = 1,0; 0,95 (6.3); hoạt tải các sàn "
      "tính là một tải tạm thời (6.6b); gió mỗi tổ hợp một hướng. Trường hợp phổ phản ứng trong ETABS tự lấy cả hai dấu.</p>")
    for loai, ten_l in TEN_LOAI.items():
        ds = [t for t in kq["to_hop"] if t.loai == loai]
        if ds:
            a(f"<h3>{ten_l}</h3>" + bang(["Tên", "Công thức"], [[html.escape(t.ten), html.escape(t.cong_thuc())] for t in ds]))
    a("<h2>Giới hạn cần biết</h2><ul><li>Số liệu TCVN 9386-1 (phổ, γI, ψ2, φ, q) lấy theo dự thảo 9386-1:202X; đối chiếu với bản ban hành "
      "TCVN 9386-1:2025.</li><li>Áp lực gió lên mái dốc, gió cục bộ, áp lực trong, xoắn do gió, cầu trục, nhiệt, áp lực đất: tool không tự tính, "
      "phải gán tay rồi khai mẫu tải để vào tổ hợp.</li><li>Chưa giảm hoạt tải theo diện chịu tải và số tầng (6.7, 6.8).</li>"
      "<li>Kỹ sư chủ trì kiểm tra và chịu trách nhiệm về kết quả.</li></ul>")
    return ("<!DOCTYPE html><html lang=vi><meta charset=utf-8><meta name=viewport content='width=device-width'><title>Tải trọng " + ten + "</title><style>"
            "body{font:15px/1.55 'Segoe UI',system-ui,sans-serif;max-width:960px;margin:24px auto;padding:0 16px;color:#1c2530;background:#fff}"
            "h1{font-size:24px}h2{font-size:18px;margin-top:32px}h3{font-size:15px}table{border-collapse:collapse;width:100%;font-size:13px}"
            "th,td{border:1px solid #cfd6de;padding:4px 8px;text-align:left;vertical-align:top}th{background:#eef2f6}.cuon{overflow-x:auto}"
            ".cb{background:#fff6e0;padding:12px 12px 12px 32px;border-radius:6px}.xau{color:#b3261e}svg{max-width:560px;width:100%}"
            "@media print{body{margin:0}}</style>" + "".join(h))
