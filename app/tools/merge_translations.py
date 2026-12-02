"""Gộp các file tools/translate/out_*.tsv (NNN<TAB>chỉ_số<TAB>bản dịch) thành data/vi.json, rồi đóng gói lại."""
import os, glob, json, subprocess, sys
from common import ROOT, DATA
vi = {}
for f in sorted(glob.glob(os.path.join(ROOT, "tools", "translate", "out_*.tsv"))):
    for line in open(f, encoding="utf-8-sig"):
        parts = line.rstrip("\r\n").split("\t")
        if len(parts) >= 3 and parts[2].strip():
            vi.setdefault(parts[0].strip(), {})[parts[1].strip()] = "\t".join(parts[2:]).strip()
json.dump(vi, open(os.path.join(DATA, "vi.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(vi), "bai,", sum(len(v) for v in vi.values()), "cau")
subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_data.py")], check=True)
