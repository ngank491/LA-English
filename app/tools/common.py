import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # app/
SRC = os.path.dirname(ROOT)                                          # thư mục chứa .flv
MEDIA = os.path.join(ROOT, "media")
DATA = os.path.join(ROOT, "data")

def lessons():
    """Trả về [(id, đường_dẫn_flv)] sắp xếp theo số trong tên file."""
    items = []
    for f in os.listdir(SRC):
        if not f.lower().endswith(".flv"):
            continue
        m = re.search(r"_(\d+)\.flv$", f, re.I)
        n = int(m.group(1)) if m else 1
        items.append((n, os.path.join(SRC, f)))
    items.sort()
    return [(f"{n:03d}", p) for n, p in items]
