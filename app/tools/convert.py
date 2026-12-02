"""Chuyển FLV -> MP4 (H.264/AAC) để trình duyệt phát được, kèm ảnh thumbnail."""
import os, subprocess, imageio_ffmpeg
from common import lessons, MEDIA
FF = imageio_ffmpeg.get_ffmpeg_exe()
os.makedirs(MEDIA, exist_ok=True)
for lid, src in lessons():
    mp4 = os.path.join(MEDIA, lid + ".mp4")
    jpg = os.path.join(MEDIA, lid + ".jpg")
    if not os.path.exists(mp4):
        tmp = mp4 + ".part.mp4"
        subprocess.run([FF, "-v", "error", "-y", "-i", src, "-c:v", "libx264", "-preset", "veryfast",
                        "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k",
                        "-movflags", "+faststart", tmp], check=True)
        os.replace(tmp, mp4)
    if not os.path.exists(jpg):
        subprocess.run([FF, "-v", "error", "-y", "-ss", "12", "-i", mp4, "-frames:v", "1",
                        "-vf", "scale=240:-2", jpg])
    print("ok", lid, flush=True)
print("DONE")
