"""Đóng gói app/media thành Output/LA-English-media.tar (luôn ra cùng một file nếu video không đổi).
Đưa lên release "media-v1" (pre-release). Sau khi chạy, SHA256/SIZE trong app/tools/get_media.py được cập nhật."""
import hashlib, os, re, tarfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MEDIA, OUT = os.path.join(ROOT, "app", "media"), os.path.join(ROOT, "installer", "Output", "LA-English-media.tar")
os.makedirs(os.path.dirname(OUT), exist_ok=True)
names = sorted(n for n in os.listdir(MEDIA) if re.fullmatch(r"\d{3}\.(mp4|jpg)", n))
assert len(names) == 168, f"cần 168 file, đang có {len(names)}"
with tarfile.open(OUT, "w", format=tarfile.USTAR_FORMAT) as t:
    for n in names:
        i = tarfile.TarInfo("media/" + n)
        i.size, i.mode = os.path.getsize(os.path.join(MEDIA, n)), 0o644
        with open(os.path.join(MEDIA, n), "rb") as f:
            t.addfile(i, f)
h = hashlib.sha256()
with open(OUT, "rb") as f:
    for b in iter(lambda: f.read(1 << 20), b""):
        h.update(b)
p = os.path.join(ROOT, "app", "tools", "get_media.py")
s = open(p, encoding="utf-8", newline="").read()
s = re.sub(r'SHA256 = "[^"]*"', f'SHA256 = "{h.hexdigest()}"', s)
s = re.sub(r"SIZE = \d+", f"SIZE = {os.path.getsize(OUT)}", s)
open(p, "w", encoding="utf-8", newline="").write(s)
print(OUT, os.path.getsize(OUT), h.hexdigest())
