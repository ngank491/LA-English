"""Gộp tools/translate/grammar_*.json thành data/grammar.json, rồi đóng gói lại dữ liệu."""
import os, glob, json, subprocess, sys
from common import ROOT, DATA
g = {}
for f in sorted(glob.glob(os.path.join(ROOT, "tools", "translate", "grammar_*.json"))):
    g.update(json.load(open(f, encoding="utf-8-sig")))
json.dump(g, open(os.path.join(DATA, "grammar.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(g), "bai co ngu phap")
subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_data.py")], check=True)
