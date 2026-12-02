"""Gom các file data/NNN.json thành data/lessons.js để index.html mở được trực tiếp (không cần server).
Bản dịch tiếng Việt (nếu có) lấy từ data/vi.json: {"NNN": {"chỉ_số_câu": "bản dịch"}}."""
import os, json, re
from common import lessons, DATA, MEDIA
vi_path = os.path.join(DATA, "vi.json")
VI = json.load(open(vi_path, encoding="utf-8")) if os.path.exists(vi_path) else {}
g_path = os.path.join(DATA, "grammar.json")       # {"NNN": {topic, level, summary, points, phrases, mistakes}}
GRAMMAR = json.load(open(g_path, encoding="utf-8")) if os.path.exists(g_path) else {}
q_path = os.path.join(DATA, "quiz.json")         # {"NNN": [{type, q, options[4], answer, explain, point?, line?}]}
QUIZ = json.load(open(q_path, encoding="utf-8")) if os.path.exists(q_path) else {}
v_path = os.path.join(DATA, "vocab.json")        # {"NNN": [{w, pos, ipa, vi, ex, exvi, line?}]}
VOCAB = json.load(open(v_path, encoding="utf-8")) if os.path.exists(v_path) else {}
t_path = os.path.join(DATA, "titles.json")       # {"NNN": {en, vi}}
TITLES = json.load(open(t_path, encoding="utf-8")) if os.path.exists(t_path) else {}
out = []
for i, (lid, src) in enumerate(lessons(), 1):
    p = os.path.join(DATA, lid + ".json")
    if not os.path.exists(p) or not os.path.exists(os.path.join(MEDIA, lid + ".mp4")):
        continue
    d = json.load(open(p, encoding="utf-8"))
    tr = VI.get(lid, {})
    lines, remap = [], {}
    for k, l in enumerate(d["lines"]):           # gắn bản dịch theo chỉ số gốc, trước khi lọc
        if not re.search(r"[A-Za-z]", l["t"]):
            continue
        remap[k] = len(lines)
        l = dict(l)
        if tr.get(str(k)) and tr[str(k)].strip().lower() != l["t"].strip().lower():
            l["vi"] = tr[str(k)]
        lines.append(l)
    # Tiêu đề: câu thoại đầu tiên không phải "Dialogue NN"
    first = next((l for l in lines if not re.match(r"(?i)^\W*(dialog(ue)?|lesson)\b", l["t"])), None)
    out.append({"id": lid, "no": i, "file": os.path.basename(src),
                "title": first["t"][:60] if first else "", "titleVi": (first or {}).get("vi", "")[:70],
                "duration": d["duration"], "lines": lines})
    g = GRAMMAR.get(lid)
    if g:                                        # đổi chỉ số câu ví dụ sang chỉ số sau khi lọc
        g = json.loads(json.dumps(g))
        for p in g.get("points", []):
            p["examples"] = [dict(e, line=remap.get(e.get("line"), -1)) for e in p.get("examples", [])]
        out[-1]["grammar"] = g
    t = TITLES.get(lid)
    if t:                                        # tên bài ngắn gọn (Anh + Việt)
        out[-1]["titleEn"], out[-1]["titleVi"] = t.get("en", ""), t.get("vi", "")
    vc = VOCAB.get(lid)
    if vc:                                       # từ vựng flashcard, đổi chỉ số câu ví dụ
        out[-1]["vocab"] = [dict(v, line=remap.get(v["line"], -1)) if isinstance(v.get("line"), int) else v for v in vc]
    qz = QUIZ.get(lid)
    if qz:                                       # bài tập trắc nghiệm, đổi chỉ số câu tương tự
        out[-1]["quiz"] = [dict(q, line=remap.get(q["line"], -1)) if isinstance(q.get("line"), int) else q for q in qz]
with open(os.path.join(DATA, "lessons.js"), "w", encoding="utf-8") as f:
    f.write("window.LESSONS = ")
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")
print(len(out), "bai,", sum(1 for L in out for l in L["lines"] if l.get("vi")), "cau co ban dich")
