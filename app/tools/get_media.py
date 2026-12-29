"""Tải bộ video bài học (84 MP4 + 84 ảnh, ~940 MB) cho bản Linux / Docker. Chỉ dùng thư viện chuẩn.

  python3 get_media.py THU_MUC_MEDIA            tải từ GitHub Releases (chạy lại được, tải tiếp phần dở)
  python3 get_media.py THU_MUC_MEDIA --from X   lấy từ file .tar hoặc thư mục media có sẵn
"""
import hashlib, os, re, shutil, sys, tarfile, time, urllib.error, urllib.request

URL = "https://github.com/ngank491/LA-English/releases/download/media-v1/LA-English-media.tar"
SHA256 = "7c9f7d1b39b054a5d8179a8bcf7c753e207927bec9b0cd7e1c94efed75167905"
SIZE = 986583040
COUNT = 168
NAME = re.compile(r"\d{3}\.(mp4|jpg)")


def complete(dest):
    return os.path.isdir(dest) and sum(1 for n in os.listdir(dest) if NAME.fullmatch(n)) >= COUNT


def save(src, dest, name):
    """Ghi ra tên tạm rồi đổi tên: dừng giữa chừng không để lại video hỏng."""
    tmp = os.path.join(dest, "." + name + ".part")
    with open(tmp, "wb") as out:
        shutil.copyfileobj(src, out, 1 << 20)
    os.chmod(tmp, 0o644)
    os.replace(tmp, os.path.join(dest, name))


def unpack(tar_path, dest):
    n = 0
    with tarfile.open(tar_path) as t:
        for m in t:                              # chỉ nhận đúng file NNN.mp4/jpg, bỏ qua đường dẫn trong gói
            name = os.path.basename(m.name)
            if m.isfile() and NAME.fullmatch(name):
                save(t.extractfile(m), dest, name)
                n += 1
    return n


def download(part):
    for attempt in range(8):
        have = os.path.getsize(part) if os.path.exists(part) else 0
        if have >= SIZE:
            return
        req = urllib.request.Request(URL, headers={"User-Agent": "LA-English", "Range": f"bytes={have}-"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r, open(part, "ab" if r.status == 206 else "wb") as f:
                got = have if r.status == 206 else 0
                shown = -1
                while True:
                    buf = r.read(1 << 20)
                    if not buf:
                        break
                    f.write(buf)
                    got += len(buf)
                    pct = got * 100 // SIZE
                    if pct // 5 != shown:
                        shown = pct // 5
                        print(f"  Đang tải video: {pct}% ({got >> 20}/{SIZE >> 20} MB)", flush=True)
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                raise SystemExit(f"Không tìm thấy gói video trên GitHub (HTTP {e.code}).")
            print(f"  Lỗi máy chủ ({e.code}), thử lại…", flush=True)
        except OSError as e:
            print(f"  Mất kết nối ({e}), thử lại…", flush=True)
        time.sleep(min(30, 2 ** attempt))
    if not os.path.exists(part) or os.path.getsize(part) < SIZE:
        raise SystemExit("Tải video chưa xong. Hãy chạy lại, phần đã tải được giữ nguyên.")


def main(argv):
    if not argv:
        raise SystemExit(__doc__)
    dest = argv[0]
    os.makedirs(dest, exist_ok=True)
    if complete(dest):
        print("Đã có đủ video.")
        return
    if len(argv) >= 3 and argv[1] == "--from":
        src = argv[2]
        if os.path.isdir(src):
            for name in sorted(os.listdir(src)):
                if NAME.fullmatch(name):
                    with open(os.path.join(src, name), "rb") as f:
                        save(f, dest, name)
        else:
            unpack(src, dest)
    else:
        if shutil.disk_usage(dest).free < SIZE * 2 + (50 << 20):
            raise SystemExit(f"Cần khoảng {SIZE * 2 >> 20} MB trống trong {dest} để tải và giải nén video.")
        part = os.path.join(dest, ".media.tar.part")
        download(part)
        sha = hashlib.sha256()
        with open(part, "rb") as f:
            for buf in iter(lambda: f.read(1 << 20), b""):
                sha.update(buf)
        if sha.hexdigest() != SHA256:
            os.remove(part)
            raise SystemExit("Gói video tải về bị lỗi (sai mã kiểm tra). Hãy chạy lại.")
        unpack(part, dest)
        os.remove(part)
    if not complete(dest):
        raise SystemExit(f"Chưa đủ video trong {dest} (cần {COUNT} file NNN.mp4 và NNN.jpg).")
    print("Đã có đủ video.")


if __name__ == "__main__":
    main(sys.argv[1:])
