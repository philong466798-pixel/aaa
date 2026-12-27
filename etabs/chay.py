"""Khởi chạy: giao diện trên trình duyệt (mặc định), chạy theo tệp cấu hình (--cau-hinh), hoặc chạy thử (--thu)."""
import argparse
import json
import os
import re
import secrets
import sys
import tempfile
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import bao_cao
import ket_noi
import quy_trinh
import tcvn as T

DAY = os.path.dirname(os.path.abspath(__file__))


def ghi_bao_cao(kq, chuoi):
    goc = os.path.splitext(kq.get("tep") or "")[0]
    for p in ([goc + "_tai-trong.html"] if goc else []) + [os.path.join(os.path.expanduser("~"), "tai-trong-tcvn.html")]:
        try:
            with open(p, "w", encoding="utf-8") as f:
                f.write(chuoi)
            return p
        except OSError:
            continue
    return ""


class PhienLam:
    """Mỗi lần chỉ một việc chạm vào ETABS; COM phải khởi tạo riêng cho từng luồng."""

    def __init__(self, thu=False):
        self.thu, self.khoa = thu, threading.Lock()
        self.dong, self.xong, self.loi, self.html, self.tep = [], True, "", "", ""

    def voi_etabs(self, viec):
        if self.thu:
            from mo_hinh_gia import SapGia
            with tempfile.TemporaryDirectory() as d:
                return viec(ket_noi.Etabs(SapGia(n=12, ham=1, tep=os.path.join(d, "chay-thu.EDB"))))
        import_com = None
        try:
            import comtypes as import_com
            import_com.CoInitialize()
        except ImportError:
            pass  # ket_noi() sẽ báo cách cài
        try:
            return viec(ket_noi.Etabs(ket_noi.ket_noi()))
        finally:
            if import_com:
                import_com.CoUninitialize()

    def doc(self):
        if not self.khoa.acquire(blocking=False):
            raise ket_noi.LoiEtabs("Đang chạy, hãy đợi xong.")
        try:
            return self.voi_etabs(quy_trinh.doc_mo_hinh)
        finally:
            self.khoa.release()

    def chay(self, ch):
        ch = quy_trinh.cau_hinh(ch)  # báo lỗi nhập ngay
        if not self.khoa.acquire(blocking=False):
            raise ket_noi.LoiEtabs("Đang chạy, hãy đợi xong.")
        self.dong, self.xong, self.loi, self.html, self.tep = [], False, "", "", ""

        def viec():
            try:
                kq = self.voi_etabs(lambda e: quy_trinh.QuyTrinh(e, ch, self.dong.append).chay())
                self.html = bao_cao.lap(kq)
                self.tep = "" if self.thu else ghi_bao_cao(kq, self.html)
            except Exception as e:  # noqa: BLE001 - đưa lỗi ra giao diện
                self.loi = str(e) if isinstance(e, (T.LoiSoLieu, ket_noi.LoiEtabs)) else f"Lỗi ngoài dự kiến: {type(e).__name__}: {e}"
            finally:
                self.xong = True
                self.khoa.release()
        threading.Thread(target=viec, daemon=True).start()


def danh_muc(thu):
    with open(os.path.join(DAY, "du_lieu_ag.json"), encoding="utf-8") as f:
        ag = json.load(f)
    return dict(thu=thu, mac_dinh=quy_trinh.MAC_DINH, khu_vuc={k: [v[0], v[1]] for k, v in T.KHU_VUC.items()}, nhom={k: v[0] for k, v in T.NHOM.items()},
                cap={k: v[0] for k, v in T.CAP_HAU_QUA.items()}, vung=T.VUNG_GIO, kieu=ket_noi.KIEU_TAI, ag=ag)


def may_chu(phien, ma, cong=0):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def tra(self, ma_tt, nd, kieu="application/json; charset=utf-8"):
            b = nd.encode() if isinstance(nd, str) else json.dumps(nd, ensure_ascii=False).encode()
            self.send_response(ma_tt)
            self.send_header("Content-Type", kieu)
            self.send_header("Content-Length", str(len(b)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(b)

        def hop_le(self):
            """Chỉ nhận yêu cầu từ chính trang này: đúng máy, đúng mã phiên."""
            h = self.headers.get("Host", "")
            return re.fullmatch(r"(127\.0\.0\.1|localhost):\d+", h) and secrets.compare_digest(self.headers.get("X-Ma", ""), ma)

        def do_GET(self):
            p, _, q = self.path.partition("?")
            if p == "/" and q == "ma=" + ma:
                with open(os.path.join(DAY, "giao_dien.html"), encoding="utf-8") as f:
                    return self.tra(200, f.read(), "text/html; charset=utf-8")
            if not self.hop_le():
                return self.tra(403, dict(loi="Mở lại trang từ cửa sổ chương trình."))
            if p == "/api/danh-muc":
                return self.tra(200, danh_muc(phien.thu))
            if p == "/api/tien-do":
                return self.tra(200, dict(dong=phien.dong, xong=phien.xong, loi=phien.loi, co_bao_cao=bool(phien.html), tep=phien.tep))
            if p == "/api/bao-cao":
                return self.tra(200, phien.html, "text/html; charset=utf-8")
            self.tra(404, dict(loi="Không có trang này."))

        def do_POST(self):
            if not self.hop_le():
                return self.tra(403, dict(loi="Mở lại trang từ cửa sổ chương trình."))
            try:
                n = int(self.headers.get("Content-Length") or 0)
                d = json.loads(self.rfile.read(n) or "{}") if n < 2_000_000 else {}
                if self.path == "/api/doc":
                    return self.tra(200, phien.doc())
                if self.path == "/api/chay":
                    phien.chay(d)
                    return self.tra(200, dict(ok=True))
                self.tra(404, dict(loi="Không có chức năng này."))
            except (T.LoiSoLieu, ket_noi.LoiEtabs) as e:
                self.tra(400, dict(loi=str(e)))
            except Exception as e:  # noqa: BLE001
                self.tra(500, dict(loi=f"Lỗi ngoài dự kiến: {type(e).__name__}: {e}"))
    return ThreadingHTTPServer(("127.0.0.1", cong), H)


def main():
    a = argparse.ArgumentParser(description="Tự gán tải trọng và tổ hợp TCVN vào ETABS")
    a.add_argument("--thu", action="store_true", help="chạy với mô hình giả lập, không cần ETABS")
    a.add_argument("--cau-hinh", help="chạy thẳng theo tệp JSON, không mở giao diện")
    a.add_argument("--cong", type=int, default=0)
    a.add_argument("--khong-mo", action="store_true", help="không tự mở trình duyệt")
    o = a.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    p = PhienLam(o.thu)
    if o.cau_hinh:
        try:
            with open(o.cau_hinh, encoding="utf-8-sig") as f:
                ch = json.load(f)
            kq = p.voi_etabs(lambda e: quy_trinh.QuyTrinh(e, ch).chay())
        except (T.LoiSoLieu, ket_noi.LoiEtabs, OSError, json.JSONDecodeError) as e:
            sys.exit(f"LỖI: {e}")
        print("Thuyết minh:", ghi_bao_cao(kq, bao_cao.lap(kq)))
        return
    ma = secrets.token_urlsafe(16)
    s = may_chu(p, ma, o.cong)
    u = f"http://127.0.0.1:{s.server_port}/?ma={ma}"
    print("Giao diện:", u, "\nGiữ cửa sổ này mở khi đang dùng. Đóng cửa sổ để thoát.", flush=True)
    if not o.khong_mo:
        webbrowser.open(u)
    try:
        s.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
