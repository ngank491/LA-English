"""Máy chủ cục bộ cho LA English (hỗ trợ HTTP Range để tua video). Chạy: python server.py [cổng] [--no-browser] [--lan]

Bảo mật:
- Mặc định chỉ lắng nghe trên 127.0.0.1 (máy khác trong mạng không truy cập được).
  --lan (hoặc LAE_LAN=1) mở cho điện thoại / máy khác trong mạng nội bộ. Không có mật khẩu → không đưa thẳng ra Internet.
- Chỉ chấp nhận Host là localhost/127.0.0.1 (chống DNS rebinding từ trang web lạ). Ở chế độ --lan nhận thêm địa chỉ IP,
  tên máy nội bộ (nas, nas.local…) và các tên miền khai báo trong LAE_HOSTS (cách nhau bằng dấu phẩy).
- Chỉ phục vụ GET/HEAD (POST duy nhất: bấm "Cập nhật ngay" ở bản Windows), không liệt kê thư mục, không phục vụ file ẩn / mã nguồn công cụ.
- Thêm các header bảo mật (CSP, nosniff, chống nhúng iframe, không gửi Referer).
"""
import gzip, io, ipaddress, json, os, sys, re, signal, socket, time, webbrowser, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote

from updater import Updater

FROZEN = getattr(sys, "frozen", False)        # True khi chạy từ file "LA English.exe" (đóng gói PyInstaller)
ROOT = os.path.dirname(sys.executable if FROZEN else os.path.abspath(__file__))
PORT = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8765)
# Bản .exe không có cửa sổ dòng lệnh → tự tắt khi không còn tab nào mở ứng dụng (trang gửi /__ping mỗi 30 giây)
AUTO_EXIT = FROZEN or "--auto-exit" in sys.argv
IDLE_LIMIT = int(os.environ.get("LAE_IDLE", "180"))   # giây không nhận tín hiệu thì tắt (biến LAE_IDLE chỉ để thử nghiệm)
last_ping = time.time()
LAN = "--lan" in sys.argv or os.environ.get("LAE_LAN") == "1"
EXTRA_HOSTS = {h.strip().lower() for h in os.environ.get("LAE_HOSTS", "").split(",") if h.strip()}
MODE = "windows" if FROZEN else os.environ.get("LAE_MODE", "source")      # windows | linux | docker | source
updater = None                                                              # tạo khi khởi động (xem cuối file)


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
ALLOWED_FILES = {"", "index.html", "app.js", "style.css", "data/lessons.js", "favicon.ico", "manifest.webmanifest"}
ALLOWED_DIRS = {"media": {".mp4", ".jpg"}, "assets": {".png", ".ico", ".svg"}}
CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
       "media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
GZIP_TYPES = {".html", ".js", ".css", ".webmanifest"}
gzip_cache = {}                                # đường dẫn → (etag, dữ liệu nén): lessons.js 2,1 MB còn khoảng 0,5 MB


def host_allowed(host, lan=None, extra=None):
    """host: phần tên máy của header Host (đã bỏ cổng, chữ thường)."""
    if host in ALLOWED_HOSTS:
        return True
    if not (LAN if lan is None else lan) or not host:
        return False
    if host in (EXTRA_HOSTS if extra is None else extra):
        return True
    try:
        ipaddress.ip_address(host.strip("[]"))   # truy cập bằng IP thì không thể là DNS rebinding
        return True
    except ValueError:
        return "." not in host or host.endswith(".local")


def gzipped(path):
    st = os.stat(path)
    etag = f'"{st.st_mtime_ns:x}-{st.st_size:x}-gz"'
    hit = gzip_cache.get(path)
    if not hit or hit[0] != etag:
        with open(path, "rb") as f:
            hit = gzip_cache[path] = (etag, gzip.compress(f.read(), 6))
    return hit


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
        return host_allowed(host)

    def _reject_host(self):
        self.send_error(403, "Forbidden host", "Ten mien nay chua duoc phep. Dat bien LAE_HOSTS=ten-mien roi chay lai LA English.")

    def _json(self, obj, status=200):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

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
            return self._reject_host()
        last_ping = time.time()
        route, _, query = self.path.partition("?")
        if route == "/__ping":                          # tín hiệu "ứng dụng vẫn đang mở"
            self.send_response(204)
            self.end_headers()
            return
        if route == "/__update" and updater:            # thông tin phiên bản mới
            return self._json(updater.status(force=query == "force=1"))
        if route == "/__update/job" and updater:        # tiến độ tải bản cập nhật
            return self._json(updater.job_status())
        if not self._path_ok():
            return self.send_error(404)
        return super().do_GET()

    def do_POST(self):
        """Chỉ có "Cập nhật ngay" (bản Windows). Header riêng + kiểm Origin để trang web lạ không kích hoạt được."""
        origin = self.headers.get("Origin")
        if not self._host_ok():
            return self._reject_host()
        if self.path != "/__update/install" or not updater:
            return self.send_error(404)
        if self.headers.get("X-LA-English") != "1" or (origin and origin != "http://" + self.headers.get("Host", "")) \
                or self.client_address[0] != "127.0.0.1":
            return self.send_error(403)
        ok = updater.start_install()
        return self._json({"ok": ok, "job": updater.job_status()}, 202 if ok else 409)

    def do_HEAD(self):
        if not self._host_ok():
            return self._reject_host()
        if not self._path_ok():
            return self.send_error(404)
        return super().do_HEAD()

    def list_directory(self, path):          # không liệt kê nội dung thư mục
        self.send_error(404)
        return None

    def end_headers(self):
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", getattr(self, "_cache", None) or "no-cache")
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
        if os.path.isfile(path) and self.path.lower().startswith("/media/"):
            self._cache = "private, max-age=604800"       # video, ảnh không đổi → điện thoại khỏi hỏi lại 84 ảnh mỗi lần mở
        if not rng and os.path.splitext(path)[1].lower() in GZIP_TYPES and os.path.isfile(path) \
                and "gzip" in self.headers.get("Accept-Encoding", ""):
            etag, data = gzipped(path)
            fresh = self.headers.get("If-None-Match") == etag
            self.send_response(304 if fresh else 200)
            self.send_header("ETag", etag)
            self.send_header("Vary", "Accept-Encoding")
            if not fresh:
                self.send_header("Content-Type", self.guess_type(path))
                self.send_header("Content-Encoding", "gzip")
                self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            return None if fresh else io.BytesIO(data)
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
    request_queue_size = 128                  # mặc định 5: trang mở nhiều kết nối cùng lúc sẽ bị từ chối, app mở ra trống
    # Windows: không cho 2 tiến trình cùng chiếm cổng. Linux: cần bật để khởi động lại được ngay sau khi tắt (TIME_WAIT).
    allow_reuse_address = os.name != "nt"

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
    global last_ping
    while True:
        before = time.time()
        time.sleep(15)
        if time.time() - before > 60:           # máy vừa ngủ dậy: chờ trang ping lại, đừng tắt oan
            last_ping = time.time()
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
        srv = Server(("0.0.0.0" if LAN else "127.0.0.1", PORT), Handler)
    except OSError as e:
        message_box(f"Không mở được cổng {PORT} để chạy LA English.\n\n{e}\n\n"
                    "Hãy khởi động lại máy rồi thử lại.")
        sys.exit(2)
    updater = Updater(ROOT, MODE, can_install=FROZEN and os.name == "nt" and not LAN, on_launch=lambda: os._exit(0))
    signal.signal(signal.SIGTERM, lambda *_: threading.Thread(target=srv.shutdown, daemon=True).start())   # docker stop, systemd
    log(f"LA English {updater.current} dang chay tai {url}  (dong cua so nay de tat)")
    if LAN:
        log(f"Dang mo cho mang noi bo: dien thoai vao http://<dia-chi-IP-may-nay>:{PORT}")
    if open_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    if AUTO_EXIT:
        threading.Thread(target=idle_watch, args=(srv,), daemon=True).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
