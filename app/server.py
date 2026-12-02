"""Máy chủ cục bộ cho LA English (hỗ trợ HTTP Range để tua video). Chạy: python server.py [cổng] [--no-browser]

Bảo mật:
- Chỉ lắng nghe trên 127.0.0.1 (máy khác trong mạng không truy cập được).
- Chỉ chấp nhận Host là localhost/127.0.0.1 (chống DNS rebinding từ trang web lạ).
- Chỉ phục vụ GET/HEAD, không liệt kê thư mục, không phục vụ file ẩn / mã nguồn công cụ.
- Thêm các header bảo mật (CSP, nosniff, chống nhúng iframe, không gửi Referer).
"""
import os, sys, re, socket, time, webbrowser, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote

FROZEN = getattr(sys, "frozen", False)        # True khi chạy từ file "LA English.exe" (đóng gói PyInstaller)
ROOT = os.path.dirname(sys.executable if FROZEN else os.path.abspath(__file__))
PORT = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8765)
# Bản .exe không có cửa sổ dòng lệnh → tự tắt khi không còn tab nào mở ứng dụng (trang gửi /__ping mỗi 30 giây)
AUTO_EXIT = FROZEN or "--auto-exit" in sys.argv
IDLE_LIMIT = int(os.environ.get("LAE_IDLE", "180"))   # giây không nhận tín hiệu thì tắt (biến LAE_IDLE chỉ để thử nghiệm)
last_ping = time.time()


def log(msg):
    if sys.stdout:                             # bản không có console: sys.stdout = None
        try: print(msg, flush=True)
        except Exception: pass


def message_box(msg):
    if FROZEN and os.name == "nt":
        try:
            import ctypes
            ctypes.windll.user32.MessageBoxW(0, msg, "LA English", 0x40)
            return
        except Exception:
            pass
    log(msg)
ALLOWED_HOSTS = {"localhost", "127.0.0.1"}
# Chỉ những file/thư mục này được phục vụ — mọi thứ khác (công cụ, log, file .bat, mã nguồn server…) trả 404.
ALLOWED_FILES = {"", "index.html", "app.js", "style.css", "data/lessons.js", "favicon.ico"}
ALLOWED_DIRS = {"media": {".mp4", ".jpg"}, "assets": {".png", ".ico", ".svg"}}
CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
       "media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")


class Handler(SimpleHTTPRequestHandler):
    server_version = "LAEnglish"
    sys_version = ""

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass

    # ---- kiểm tra yêu cầu ----
    def _host_ok(self):
        host = (self.headers.get("Host") or "").strip().lower()
        host = host.rsplit(":", 1)[0] if not host.startswith("[") else host.split("]")[0] + "]"
        return host in ALLOWED_HOSTS

    def _path_ok(self):
        """Danh sách cho phép: chỉ phục vụ đúng các file trình duyệt cần (đã giải mã URL, không phân biệt hoa/thường)."""
        raw = self.path.split("?", 1)[0].split("#", 1)[0]
        path = unquote(raw).replace("\\", "/")
        parts = [p for p in path.split("/") if p]
        if any(p.startswith(".") or p != p.rstrip(". ") or ":" in p for p in parts):
            return False
        low = "/".join(parts).lower()
        if low in ALLOWED_FILES:
            return True
        return len(parts) == 2 and parts[0].lower() in ALLOWED_DIRS and \
            os.path.splitext(low)[1] in ALLOWED_DIRS[parts[0].lower()]

    def do_GET(self):
        global last_ping
        if not self._host_ok():
            return self.send_error(403, "Forbidden host")
        if self.path.split("?", 1)[0] == "/__ping":     # tín hiệu "ứng dụng vẫn đang mở"
            last_ping = time.time()
            self.send_response(204)
            self.end_headers()
            return
        if not self._path_ok():
            return self.send_error(404)
        return super().do_GET()

    def do_HEAD(self):
        if not self._host_ok():
            return self.send_error(403, "Forbidden host")
        if not self._path_ok():
            return self.send_error(404)
        return super().do_HEAD()

    def list_directory(self, path):          # không liệt kê nội dung thư mục
        self.send_error(404)
        return None

    def end_headers(self):
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("Permissions-Policy", "camera=(), geolocation=(), microphone=(self)")
        super().end_headers()

    # ---- HTTP Range (tua video) ----
    def send_head(self):
        self._remaining = None
        rng = self.headers.get("Range")
        path = self.translate_path(self.path)
        if not rng or not os.path.isfile(path):
            return super().send_head()
        size = os.path.getsize(path)
        m = re.fullmatch(r"\s*bytes=(\d*)-(\d*)\s*", rng)
        if not m or (not m.group(1) and not m.group(2)):
            return super().send_head()        # Range không hợp lệ/không hỗ trợ → trả cả file
        if m.group(1):
            start = int(m.group(1))
            end = min(int(m.group(2)), size - 1) if m.group(2) else size - 1
        else:                                  # bytes=-N : N byte cuối
            start, end = max(0, size - int(m.group(2))), size - 1
        if start >= size or end < start:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        f = open(path, "rb")
        try:
            f.seek(start)
            self.send_response(206)
            self.send_header("Content-Type", self.guess_type(path))
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.send_header("Content-Length", str(end - start + 1))
            self.end_headers()
        except Exception:
            f.close()
            raise
        self._remaining = end - start + 1
        return f

    def copyfile(self, src, dst):
        n = getattr(self, "_remaining", None)
        try:
            if n is None:
                return super().copyfile(src, dst)
            while n > 0:
                buf = src.read(min(65536, n))
                if not buf:
                    break
                dst.write(buf)
                n -= len(buf)
        except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            pass                              # trình duyệt huỷ tải giữa chừng (khi tua) — bình thường


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False               # Windows: không cho 2 tiến trình cùng chiếm cổng

    def handle_error(self, request, client_address):
        pass                                  # bỏ qua lỗi mạng lặt vặt, không in traceback


def port_in_use(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex(("127.0.0.1", port)) == 0


def app_files_ok(root):
    return all(os.path.isfile(os.path.join(root, *p.split("/"))) for p in ("index.html", "app.js", "data/lessons.js"))


def existing_server_ok(port):
    """Máy chủ đang chiếm cổng có phải LA English chạy ĐÚNG (phục vụ được dữ liệu bài học) không?"""
    import urllib.request
    try:
        req = urllib.request.Request(f"http://127.0.0.1:{port}/data/lessons.js", method="HEAD", headers={"Host": f"localhost:{port}"})
        with urllib.request.urlopen(req, timeout=2) as r:
            return r.status == 200
    except Exception:
        return False


def port_owner(port):
    """(pid, tên chương trình) đang lắng nghe cổng — chỉ trên Windows."""
    if os.name != "nt":
        return None, ""
    import subprocess
    flags = 0x08000000                         # CREATE_NO_WINDOW: không nháy cửa sổ đen
    try:
        out = subprocess.run(["netstat", "-ano", "-p", "TCP"], capture_output=True, text=True, creationflags=flags).stdout
        pid = next((ln.split()[-1] for ln in out.splitlines()
                    if f"127.0.0.1:{port} " in ln + " " and "LISTEN" in ln.upper()), None)
        if not pid:
            return None, ""
        info = subprocess.run(["tasklist", "/FI", f"PID eq {pid}", "/FO", "CSV", "/NH"], capture_output=True, text=True, creationflags=flags).stdout
        name = info.strip().split(",")[0].strip('"') if info.strip().startswith('"') else ""
        return int(pid), name
    except Exception:
        return None, ""


def free_port_from_stale_instance(port):
    """Nếu cổng bị một bản LA English hỏng/cũ chiếm (không phục vụ được bài học) thì tắt nó đi."""
    pid, name = port_owner(port)
    if not pid or name.lower() not in ("la english.exe", "python.exe", "pythonw.exe") or pid == os.getpid():
        return False, name
    if name.lower().startswith("python"):
        return False, name                     # là bản chạy bằng Python (Mo ung dung.bat) — không tự tắt
    import subprocess
    subprocess.run(["taskkill", "/F", "/PID", str(pid)], capture_output=True, creationflags=0x08000000)
    for _ in range(30):
        time.sleep(0.1)
        if not port_in_use(port):
            return True, name
    return False, name


def idle_watch(srv):
    """Tắt máy chủ khi đã lâu không có tab nào mở ứng dụng (chỉ dùng cho bản .exe chạy ngầm)."""
    while True:
        time.sleep(15)
        if time.time() - last_ping > IDLE_LIMIT:
            srv.shutdown()
            return


if __name__ == "__main__":
    url = f"http://localhost:{PORT}/index.html"
    open_browser = "--no-browser" not in sys.argv
    # 1) Thiếu dữ liệu ứng dụng cạnh file chạy (vd. chạy nhầm file .exe nằm riêng lẻ) → báo rõ, KHÔNG chiếm cổng
    if not app_files_ok(ROOT):
        message_box("Không tìm thấy dữ liệu bài học của LA English cạnh chương trình:\n" + ROOT +
                    "\n\nHãy mở LA English bằng biểu tượng trên màn hình Desktop / menu Start (bản đã cài đặt), "
                    "hoặc cài lại phần mềm.")
        sys.exit(3)
    # 2) Cổng đã bận
    if port_in_use(PORT):
        if existing_server_ok(PORT):
            # LA English đang chạy đúng (mở 2 lần) → chỉ mở trình duyệt. Giữ nguyên cổng để không "mất" tiến độ.
            log(f"LA English da chay san. Mo {url}")
            if open_browser:
                webbrowser.open(url)
            sys.exit(0)
        freed, name = free_port_from_stale_instance(PORT)   # bản LA English hỏng/cũ đang chiếm cổng → tắt nó
        if not freed:
            message_box(f"Cổng {PORT} đang bị chương trình khác sử dụng{(' (' + name + ')') if name else ''}, "
                        "nên LA English không mở được.\n\nHãy đóng chương trình đó hoặc khởi động lại máy rồi thử lại.")
            sys.exit(2)
    try:
        srv = Server(("127.0.0.1", PORT), Handler)
    except OSError as e:
        message_box(f"Không mở được cổng {PORT} để chạy LA English.\n\n{e}\n\n"
                    "Hãy khởi động lại máy rồi thử lại.")
        sys.exit(2)
    log(f"LA English dang chay tai {url}  (dong cua so nay de tat)")
    if open_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    if AUTO_EXIT:
        threading.Thread(target=idle_watch, args=(srv,), daemon=True).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
