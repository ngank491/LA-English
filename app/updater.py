"""Kiểm tra và tải bản cập nhật LA English từ GitHub Releases.

- Trình duyệt KHÔNG gọi thẳng GitHub (CSP chỉ cho 'self'); máy chủ cục bộ hỏi hộ và lưu kết quả vài giờ.
- Chỉ gửi yêu cầu đọc thông tin phiên bản, không gửi dữ liệu học tập.
- Tự cài chỉ có ở bản Windows .exe: tải LA-English-Update-X.Y.Z.exe (không kèm video), kiểm SHA-256 rồi mới chạy.
  Linux / Docker / chạy từ mã nguồn: chỉ hiện lệnh cập nhật.
"""
import hashlib, json, os, re, subprocess, sys, tempfile, threading, time, urllib.request

REPO = "ngank491/LA-English"
API_URL = f"https://api.github.com/repos/{REPO}/releases/latest"
RELEASES_URL = f"https://github.com/{REPO}/releases/latest"
ASSET_PREFIX = f"https://github.com/{REPO}/releases/download/"
FRESH, FRESH_ERROR, MIN_FORCE = 12 * 3600, 600, 20      # giây: kết quả tốt / kết quả lỗi / bấm kiểm tra liên tục
MAX_ASSET = 200 * 1024 * 1024
COMMANDS = {
    "linux": "la-english update",
    "docker": "git pull && docker compose up -d --build",
    "source": "git pull",
}


def parse_version(s):
    m = re.fullmatch(r"v?(\d{1,4})\.(\d{1,4})\.(\d{1,4})", str(s or "").strip())
    return tuple(int(x) for x in m.groups()) if m else None


def read_version(root):
    """Số phiên bản chỉ khai báo một nơi: APP_VERSION trong app.js."""
    try:
        with open(os.path.join(root, "app.js"), encoding="utf-8") as f:
            m = re.search(r'APP_VERSION\s*=\s*"([^"]+)"', f.read())
        return m.group(1) if m else "0.0.0"
    except OSError:
        return "0.0.0"


def pick_asset(release, version):
    """File cập nhật nhỏ của đúng phiên bản; phải nằm trong repo này và có mã SHA-256 để đối chiếu."""
    name = f"LA-English-Update-{version}.exe"
    for a in release.get("assets") or []:
        url, digest = str(a.get("browser_download_url") or ""), str(a.get("digest") or "")
        size = a.get("size")
        if a.get("name") == name and url.startswith(ASSET_PREFIX) and re.fullmatch(r"sha256:[0-9a-f]{64}", digest) \
                and isinstance(size, int) and 0 < size <= MAX_ASSET:
            return {"name": name, "url": url, "sha256": digest[7:], "size": size}
    return None


class Updater:
    def __init__(self, root, mode, can_install, on_launch=None):
        self.current = read_version(root)
        self.mode = mode                          # windows | linux | docker | source
        self.can_install = can_install            # chỉ True với bản .exe chạy trên chính máy này
        self.on_launch = on_launch or (lambda: None)
        self.disabled = os.environ.get("LAE_NO_UPDATE") == "1"
        self.lock = threading.Lock()              # mỗi lúc chỉ một lượt hỏi GitHub
        self.state_lock = threading.Lock()
        self.release = None
        self.error = None
        self.checked = 0.0
        self.job = {"state": "idle", "percent": 0, "error": None}

    def _open(self, url, timeout):
        req = urllib.request.Request(url, headers={"User-Agent": "LA-English/" + self.current, "Accept": "application/vnd.github+json"
                                                   if url == API_URL else "*/*"})
        return urllib.request.urlopen(req, timeout=timeout)

    def _refresh(self, force):
        with self.lock:
            age = time.time() - self.checked
            limit = MIN_FORCE if force else FRESH_ERROR if self.error else FRESH
            if self.checked and 0 <= age < limit:
                return
            try:
                with self._open(API_URL, 8) as r:
                    rel = json.loads(r.read(2 * 1024 * 1024).decode("utf-8"))
                if not isinstance(rel, dict) or not parse_version(rel.get("tag_name")):
                    raise ValueError("số phiên bản không hợp lệ")
                self.release, self.error = rel, None
            except Exception as e:
                self.error = f"Không kiểm tra được bản mới ({e})"
            self.checked = time.time()

    def status(self, force=False):
        out = {"current": self.current, "mode": self.mode, "disabled": self.disabled, "url": RELEASES_URL,
               "latest": None, "hasUpdate": False, "canInstall": False, "notes": "", "published": None,
               "command": COMMANDS.get(self.mode), "error": None, "job": self.job_status()}
        if self.disabled:
            return out
        self._refresh(force)
        rel = self.release
        out["error"], out["checked"] = self.error, int(self.checked * 1000)
        if rel:
            latest = parse_version(rel["tag_name"])
            out["latest"] = ".".join(map(str, latest))
            out["hasUpdate"] = latest > (parse_version(self.current) or (0, 0, 0))
            out["notes"] = str(rel.get("body") or "")[:6000]
            out["published"] = rel.get("published_at")
            asset = pick_asset(rel, out["latest"]) if out["hasUpdate"] and self.can_install else None
            out["canInstall"], out["size"] = bool(asset), asset and asset["size"]
        return out

    # ---- tự cài (Windows) ----
    def job_status(self):
        with self.state_lock:
            return dict(self.job)

    def _set(self, **kw):
        with self.state_lock:
            self.job.update(kw)

    def start_install(self):
        """Bắt đầu tải ở luồng nền. Trả về False nếu không có gì để cài."""
        if not self.can_install or self.disabled or not self.release:
            return False
        latest = parse_version(self.release["tag_name"])
        if latest <= (parse_version(self.current) or (0, 0, 0)):
            return False
        asset = pick_asset(self.release, ".".join(map(str, latest)))
        if not asset:
            return False
        with self.state_lock:
            if self.job["state"] in ("downloading", "installing"):
                return True                       # đang chạy rồi (bấm 2 lần / 2 tab)
            self.job = {"state": "downloading", "percent": 0, "error": None}
        threading.Thread(target=self._install, args=(asset,), daemon=True).start()
        return True

    def download(self, asset, folder):
        path, sha, got = os.path.join(folder, asset["name"]), hashlib.sha256(), 0
        with self._open(asset["url"], 30) as r, open(path, "wb") as f:
            while True:
                buf = r.read(262144)
                if not buf:
                    break
                got += len(buf)
                if got > asset["size"]:
                    raise ValueError("file tải về lớn hơn dự kiến")
                sha.update(buf)
                f.write(buf)
                self._set(percent=int(got * 100 / asset["size"]))
        if got != asset["size"] or sha.hexdigest() != asset["sha256"]:
            os.remove(path)
            raise ValueError("file tải về bị lỗi (sai mã kiểm tra), hãy thử lại")
        return path

    def _install(self, asset):
        try:
            path = self.download(asset, tempfile.mkdtemp(prefix="la-english-"))
            self._set(state="installing", percent=100)
            self.launch(path)
            time.sleep(1.5)                       # để trang kịp nhận trạng thái "đang cài"
            self.on_launch()                      # tắt máy chủ, nhả file .exe cho trình cài đặt thay thế
        except Exception as e:
            self._set(state="error", error=f"Cập nhật không thành công: {e}")

    def launch(self, path):
        folder = os.path.dirname(sys.executable)
        env = {k: v for k, v in os.environ.items() if not k.startswith(("_MEI", "_PYI"))}   # không lẫn biến của PyInstaller
        subprocess.Popen([path, "/SILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/LAEUPDATE=1", "/DIR=" + folder],
                         env=env, close_fds=True)
