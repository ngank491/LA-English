<p align="center"><img src="app/assets/logo-192.png" width="120" alt="LA English"></p>

<h1 align="center">LA English</h1>
<p align="center"><b>Học tiếng Anh giao tiếp qua 84 video hội thoại</b> · song ngữ Anh – Việt · chạy trên máy tính Windows</p>

<p align="center"><img src="marketing/anh-bia-LA-English.png" width="720" alt="LA English"></p>

## ⬇️ Tải về

👉 Vào mục **[Releases](../../releases/latest)** và tải **`LA-English-Setup-1.5.0.exe`** (~1 GB, đã gồm video).

1. Nhấp đúp file vừa tải. Nếu Windows báo *"Windows đã bảo vệ PC của bạn"*: bấm **Thông tin bổ sung → Vẫn chạy** (bộ cài chưa ký số).
2. Bấm **Tiếp → Cài đặt → Hoàn tất** (không cần quyền Administrator).
3. Mở **LA English** bằng biểu tượng trên Desktop — ứng dụng mở trong trình duyệt (nên dùng Chrome hoặc Edge).

## ✨ Tính năng

- 🎬 **Xem & nghe song ngữ** – lời thoại chạy theo video, nghĩa tiếng Việt từng câu; bấm câu để nghe lại, bấm từ để tra nghĩa
- 🎤 **Luyện nói** – nói theo câu mẫu, ghi âm, chấm độ khớp
- ✍️ **Nghe chép chính tả** – chấm từng từ
- 📘 **Ngữ pháp từng bài** – công thức, ví dụ lấy từ bài, lỗi người Việt hay mắc
- 📝 **672 câu trắc nghiệm** – sai sẽ mở phần ngữ pháp liên quan
- 🃏 **Flashcard 988 từ vựng** – lặp lại ngắt quãng
- 📊 **Theo dõi tiến độ**, 💾 sao lưu / khôi phục, giao diện sáng/tối, dùng được trên điện thoại

Nội dung: 84 bài · ~5 giờ video · 3.609 câu thoại.

## 🖼️ Ảnh chụp màn hình

<p align="center"><img src="docs/screenshots/01-xem-nghe.png" alt="Xem & nghe: lời thoại chạy theo video, có nghĩa tiếng Việt từng câu"><br><sub>🎬 Xem &amp; nghe: lời thoại chạy theo video, nghĩa tiếng Việt từng câu</sub></p>

<table>
<tr>
<td width="50%"><img src="docs/screenshots/02-ngu-phap.png" alt="Ngữ pháp từng bài"><br><sub>📘 Ngữ pháp từng bài, ví dụ lấy từ chính đoạn hội thoại</sub></td>
<td width="50%"><img src="docs/screenshots/03-trac-nghiem.png" alt="Trắc nghiệm ngữ pháp"><br><sub>📝 Trắc nghiệm ngữ pháp có giải thích</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/04-flashcard.png" alt="Flashcard ôn từ vựng"><br><sub>🃏 Flashcard ôn từ vựng theo lặp lại ngắt quãng</sub></td>
<td width="50%"><img src="docs/screenshots/05-nghe-chep-toi.png" alt="Nghe chép chính tả, giao diện tối"><br><sub>✍️ Nghe chép chính tả · giao diện tối</sub></td>
</tr>
</table>

<p align="center"><img src="docs/screenshots/06-dien-thoai.png" width="300" alt="Giao diện trên điện thoại"><br><sub>📱 Giao diện trên điện thoại</sub></p>

## 🧑‍💻 Mã nguồn

Repo này chứa mã nguồn và dữ liệu bài học; **không chứa video** (thư mục `app/media/` bị bỏ qua vì dung lượng và bản quyền).

```
app/            ứng dụng web chạy cục bộ (index.html, app.js, style.css, server.py)
app/data/       lời thoại, bản dịch, ngữ pháp, trắc nghiệm, từ vựng → gộp thành data/lessons.js
app/tools/      pipeline: FLV → MP4 (convert.py), Whisper (transcribe.py), build_data.py
installer/      kịch bản Inno Setup tạo bộ cài Windows
marketing/      bài giới thiệu, ảnh bìa
```

Chạy từ mã nguồn (cần Python 3 và video):
1. Chép các file `English Conversation*.flv` vào thư mục gốc repo.
2. `pip install imageio-ffmpeg` rồi chạy `python app/tools/convert.py` để tạo `app/media/`.
3. Nhấp đúp `app/Mo ung dung.bat` (hoặc `python app/server.py`) → mở http://localhost:8765.

Ghi chú kỹ thuật chi tiết: xem [CLAUDE.md](CLAUDE.md) và [app/HUONG_DAN.txt](app/HUONG_DAN.txt).

## ⚖️ Giấy phép

- **Mã nguồn**: [MIT](LICENSE) — tự do dùng, sửa, phân phối, chỉ cần giữ ghi công.
- **Nội dung học tập, logo, tài liệu**: [CC BY-NC 4.0](LICENSE-CONTENT.md) — được chia sẻ và phỏng theo, phải ghi công Linh Anh Digital, không dùng cho mục đích thương mại.
- **Video**: thuộc bộ "English Conversation" của chủ sở hữu bản quyền gốc, không nằm trong giấy phép của repo.

Chi tiết từng phần: [LICENSE-CONTENT.md](LICENSE-CONTENT.md).

## 📌 Lưu ý

- Lời thoại do AI (Whisper) nhận dạng; bản dịch, ngữ pháp, trắc nghiệm, từ vựng do AI biên soạn — có thể còn sai sót.

---

Ý tưởng & phát triển: **Linh Anh Digital** · [linhanhdigital.com](https://linhanhdigital.com)
