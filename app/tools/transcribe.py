"""Tạo phụ đề có mốc thời gian bằng faster-whisper. Chạy lại được (bỏ qua bài đã xong)."""
import os, sys, json, time, subprocess
import numpy as np, imageio_ffmpeg
from faster_whisper import WhisperModel
from common import lessons, DATA
MODEL = sys.argv[1] if len(sys.argv) > 1 else "small.en"
os.makedirs(DATA, exist_ok=True)
model = WhisperModel(MODEL, device="cpu", compute_type="int8", cpu_threads=os.cpu_count())
for lid, src in lessons():
    out = os.path.join(DATA, lid + ".json")
    if os.path.exists(out):
        continue
    t0 = time.time()
    raw = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", src, "-ac", "1", "-ar", "16000",
                          "-f", "s16le", "-"], capture_output=True, check=True).stdout
    audio = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
    segs, info = model.transcribe(audio, language="en", beam_size=5, word_timestamps=True,
                                  condition_on_previous_text=False, vad_filter=False)
    lines = []
    for s in segs:
        text = s.text.strip()
        if not text:
            continue
        words = [{"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2)} for w in (s.words or [])]
        lines.append({"s": round(s.start, 2), "e": round(s.end, 2), "t": text, "words": words})
    json.dump({"id": lid, "duration": round(info.duration, 2), "lines": lines},
              open(out + ".tmp", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    os.replace(out + ".tmp", out)
    subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_data.py")])
    print(f"ok {lid} {len(lines)} câu {time.time()-t0:.0f}s", flush=True)
print("DONE")
