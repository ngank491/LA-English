"""Gộp tools/translate/quiz_*.json thành data/quiz.json, rồi đóng gói lại dữ liệu."""
import os, glob, json, subprocess, sys
from common import ROOT, DATA
q = {}
for f in sorted(glob.glob(os.path.join(ROOT, "tools", "translate", "quiz_*.json"))):
    q.update(json.load(open(f, encoding="utf-8-sig")))
json.dump(q, open(os.path.join(DATA, "quiz.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(q), "bai,", sum(len(v) for v in q.values()), "cau trac nghiem")
subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_data.py")], check=True)
