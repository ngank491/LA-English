# LA English — ghi nhớ dự án (đọc trước khi làm việc)

Ứng dụng web chạy cục bộ giúp người Việt học tiếng Anh giao tiếp qua **84 video hội thoại** (bộ "English Conversation", file FLV gốc năm 2009 nằm ở thư mục gốc này).
Tên phần mềm: **LA English** · Ý tưởng & phát triển: **Linh Anh Digital** (linhanhdigital.com) · Phiên bản hiện tại: **1.5.0** (`APP_VERSION` trong `app/app.js`, `AppVersion` trong `installer/LA-English.iss`).

- Người dùng giao tiếp **bằng tiếng Việt**; toàn bộ giao diện, chú thích code, hướng dẫn viết **tiếng Việt**.
- Mỗi lần sửa giao diện: kiểm tra trên trình duyệt ở cả **máy tính (1366×800)** và **điện thoại (375×812)**, chế độ sáng/tối.
- Thư mục gốc có 84 file FLV, **không phải 100** (thiếu số 2, 9…). Bài được đánh số 1–84 theo thứ tự số trong tên file; mã bài `NNN` = số trong tên file (001, 003, 004…).

## Cấu trúc

```
D:\100 English Conversation VIDEO\
├─ *.flv                     video gốc (không sửa)
├─ CLAUDE.md                 file này
├─ .claude/launch.json       cấu hình preview: "english-app2" = python app/server.py 8766 --no-browser
├─ app/                      ỨNG DỤNG
│  ├─ index.html, app.js (~1250 dòng, vanilla JS IIFE), style.css
│  ├─ server.py              máy chủ cục bộ (Range/tua video, bảo mật, tự tắt khi đóng tab ở bản .exe)
│  ├─ Mo ung dung.bat        mở app (tìm Python thật; không có thì mở index.html trực tiếp)
│  ├─ Chuan bi du lieu.bat   chạy lại pipeline dữ liệu
│  ├─ HUONG_DAN.txt          hướng dẫn sử dụng cho người dùng
│  ├─ assets/                logo.png, logo-192.png, favicon.png, logo.ico (logo LA do người dùng cung cấp)
│  ├─ media/NNN.mp4, NNN.jpg video H.264 + ảnh thu nhỏ (~942 MB)
│  ├─ data/                  NNN.json (lời thoại Whisper), vi.json, grammar.json, quiz.json, vocab.json, titles.json
│  │                         → gộp thành data/lessons.js (window.LESSONS) — file DUY NHẤT trình duyệt đọc
│  └─ tools/                 pipeline Python + tools/translate/ (lô làm việc cho subagent)
├─ installer/                ĐÓNG GÓI WINDOWS
│  ├─ LA-English.iss         kịch bản Inno Setup (UTF-8 BOM, CRLF, tự Việt hoá [Messages])
│  ├─ wizard-*.bmp           ảnh trình cài đặt (tạo từ logo bằng PIL)
│  ├─ exe/LA English.exe     server.py đóng gói PyInstaller (--onefile --noconsole, icon logo.ico)
│  └─ Output/LA-English-Setup-1.5.0.exe   bộ cài (~950 MB)
└─ marketing/                bài đăng Facebook/Zalo
```

## Pipeline dữ liệu (chạy trong `app/tools/`)
1. `convert.py` — FLV → MP4 (libx264 crf23 + AAC) + ảnh JPG, dùng ffmpeg của gói `imageio-ffmpeg` (máy không có ffmpeg hệ thống).
2. `transcribe.py [small.en]` — faster-whisper, CPU int8, `word_timestamps=True`. **Giải mã âm thanh bằng ffmpeg → numpy** (PyAV của faster-whisper lỗi `metadata_errors`). Bỏ qua bài đã có JSON (chạy lại được).
3. Nội dung AI (dịch, ngữ pháp, trắc nghiệm, từ vựng, tên bài) do **subagent** soạn theo các brief trong `tools/translate/` (`GRAMMAR_BRIEF.md`, `QUIZ_BRIEF.md`, `VOCAB_BRIEF.md`; đầu vào `in_K.txt`, bản dịch `out_K.tsv`, K=1..6, 14 bài/lô) → gộp bằng `merge_translations.py`, `merge_grammar.py`, `merge_quiz.py`, `merge_vocab.py`.
4. `build_data.py` — gộp mọi thứ thành `data/lessons.js`. **Lọc bỏ dòng không có chữ cái** nên chỉ số câu thay đổi → build tự đổi `line` (chỉ số gốc) sang chỉ số sau lọc cho grammar/quiz/vocab (biến `remap`). Dữ liệu nguồn luôn dùng **chỉ số gốc trong NNN.json**.

Số liệu: 84 bài · 5,0 giờ · 3.609 câu (3.600 có nghĩa tiếng Việt) · 292 điểm ngữ pháp · 672 câu trắc nghiệm (8/bài, 5 dạng: fill/correct/error/meaning/response) · 988 thẻ từ vựng.

**Bài học từ subagent:** các subagent chạy song song dùng chung scratchpad và từng **chạy nhầm script trùng tên của nhau** (ghi đè file). Luôn yêu cầu tên script riêng, cấm chạy script có sẵn, và **tự kiểm chứng lại file đầu ra** (đối chiếu với bản đã gộp trong `data/`) trước khi gộp.

## Kiến trúc app.js (các phần chính)
- **Lưu trữ**: `localStorage` khoá tiền tố `hta.` (giữ nguyên tiền tố cũ để không mất tiến độ): `done, pos, edits, viEdits, quizBest, sentences, words, dictStats, cov, srs, settings, last, lastBackup`. Tiến độ gắn với **origin `http://localhost:8765`** → luôn giữ cổng 8765 (đổi cổng = "mất" tiến độ; dùng Sao lưu/Khôi phục để chuyển).
- **Kiểm tra dữ liệu**: mọi giá trị đọc từ localStorage đi qua `VALID[...]`/`loadValid()` khi khởi động; cài đặt qua `loadSettings()` (whitelist khoá + kiểu + giá trị). **Thêm khoá lưu trữ mới ⇒ thêm validator vào `VALID` và `BACKUP_KEYS`.** Mọi chuỗi đưa vào innerHTML phải qua `esc()`; số qua `Number()`.
- **Phát theo câu**: `playLine/segEnd/makeSeg/update/lineAt`. `state.seg` = đoạn đang phát (lặp `left`, `pause`); khi có `state.seg` hoặc `state.hold` (vừa dừng cuối câu) thì **không** dùng `lineAt` để đổi câu (câu sát nhau). `segEnd` kẹp theo câu sau và độ dài video; sự kiện `ended` xử lý câu cuối.
- **Tiến độ đã xem**: mỗi giây video 1 ký tự "0/1" (`cov`), ≥90% tự đánh dấu xong. Khi đổi bài phải `saveCov()` + lưu `pos` **trước** khi gán `state.lesson` mới.
- **Chế độ**: watch / shadow (MediaRecorder + SpeechRecognition, có `recToken` chống race) / dictation (`dictLine`, `dictSolved`) / quiz (xáo đáp án, sai → `showGrammar(point, true)` nháy tab Ngữ pháp, cuộn tới nút "Câu tiếp"; đúng → nút nhấp nháy `pulse-next`).
- **Cột phải**: tab Lời thoại / 📘 Ngữ pháp / 🔤 Từ vựng. Câu đang phát được cuộn lên **đầu** khung lời thoại bằng `scrollLineTop()` (chỉ cuộn trong khung, `.script{position:relative}`), không dùng `scrollIntoView` (kéo cả trang).
- **Flashcard**: SRS kiểu Leitner, `INTERVALS=[0,1,2,4,8,16,32,64]` ngày; bộ thẻ lesson/due/learned/notebook/all; phím Space lật, 1–4 chấm.
- **Sao lưu/Khôi phục**: file `LA-English-sao-luu-YYYY-MM-DD.json` `{app:"LA English", format:1, data:{…}}`; khôi phục = thay thế, `store.frozen=true` rồi reload ngay.
- **Giao diện điện thoại** (≤760px): thanh trên 1 hàng (☰ · tên bài · ◐ ℹ), video `sticky` cố định, điều khiển 1 hàng nhỏ (⏮ ▶ ⏭ ↺ tốc độ ⚙), ngăn ⚙ chứa lặp câu + các chip tuỳ chọn, ẩn dòng phím tắt, lời thoại chiếm phần còn lại.
- **Thanh bên**: thu gọn (`[` hoặc «) còn 196px: ô [số bài/thời lượng] + tên bài 2 dòng; mở rộng: ảnh thu nhỏ có nhãn thời lượng ⏱ (cam = còn lại, xanh = xong).

## Bảo mật (đã rà soát độc lập, v1.4–1.5)
- `server.py`: chỉ bind `127.0.0.1`; kiểm Host ∈ {localhost,127.0.0.1} (chống DNS rebinding); **danh sách cho phép** file (`ALLOWED_FILES` + `ALLOWED_DIRS` media/assets, đã unquote + lowercase, chặn `.`/`..`/`:`) — **thêm file tĩnh mới ⇒ thêm vào allow-list**; không liệt kê thư mục; chỉ GET/HEAD; Range sai → 416; header CSP/nosniff/X-Frame-Options/Referrer-Policy; `/__ping` → 204.
- CSP cũng đặt bằng `<meta>` trong index.html (cho trường hợp mở file://). Link ngoài `rel="noopener noreferrer"`.
- Bản .exe (`FROZEN`): không console, tự tắt sau `IDLE_LIMIT`=180s không có `/__ping` (trang ping mỗi 30s; biến môi trường `LAE_IDLE` chỉ để thử); lỗi → hộp thoại Windows.
- Khởi động (sự cố 404 ngày 2026-11-27: người dùng mở nhầm `installer\exe\LA English.exe` — không có dữ liệu cạnh nó — nó chiếm cổng 8765 và trả 404; bản đã cài thấy cổng bận nên chỉ mở trình duyệt vào bản hỏng):
  1. `app_files_ok(ROOT)` — thiếu index.html/app.js/data/lessons.js cạnh file chạy → báo lỗi, KHÔNG chiếm cổng.
  2. Cổng bận → `existing_server_ok()` (HEAD /data/lessons.js = 200?) → đúng thì chỉ mở trình duyệt; sai → `free_port_from_stale_instance()` tắt tiến trình "LA English.exe" đang chiếm cổng (không tự tắt python.exe) rồi chạy; chương trình khác chiếm cổng → hộp thoại báo.
  - Khi build lại: tắt mọi "LA English.exe" đang chạy trước (file bị khoá → PyInstaller lỗi WinError 5 và bộ cài sẽ đóng gói nhầm exe cũ).
- Hạn chế đã biết: mở app ở 2 tab cùng lúc có thể ghi đè tiến độ của nhau.

## Đóng gói Windows
```
cd installer\build
python -m PyInstaller --noconfirm --onefile --noconsole --name "LA English" --icon "D:/100 English Conversation VIDEO/app/assets/logo.ico" --distpath ../exe --workpath ./work --specpath ./spec "D:/100 English Conversation VIDEO/app/server.py"
cd ..
"%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe" /Q LA-English.iss      (Git Bash: MSYS_NO_PATHCONV=1)
```
Cài cho người dùng hiện tại (không cần admin) vào `%LOCALAPPDATA%\Programs\LA English`, tạo lối tắt Desktop/Start, gỡ cài đặt sẽ taskkill exe. MP4 dùng `nocompression`. Bộ cài **chưa ký số** → Windows SmartScreen sẽ cảnh báo ("Thông tin thêm" → "Vẫn chạy"). Đã thử: cài im lặng → chạy → gỡ đều OK.

## GitHub
Repo công khai **https://github.com/ngank491/LA-English** (tài khoản `ngank491`, nhánh `main`). Repo KHÔNG chứa video/FLV/bộ cài (xem `.gitignore`); bộ cài đăng ở **Releases** (`v1.5.0`, link tải trực tiếp: `.../releases/download/v1.5.0/LA-English-Setup-1.5.0.exe`).
`gh` cài qua winget, ở `%LOCALAPPDATA%\Microsoft\WinGet\Packages\GitHub.cli_*\bin\gh.exe` (Git Bash không có trong PATH). Phiên bản mới: tăng `APP_VERSION` + `AppVersion`, build lại, `gh release create vX.Y.Z <bộ cài>`.

## Công cụ trên máy
Python 3.12 (pip: imageio-ffmpeg, faster-whisper, pillow, pyinstaller), Node 24 (chỉ dùng kiểm cú pháp `node -e "new Function(...)"`), Inno Setup 6 (cài user scope qua winget), Git Bash + PowerShell.
Lưu ý công cụ: lệnh Bash chứa `$$(` (hàm `$$` trong app.js) bị bộ kiểm tra an toàn chặn nhầm → sửa app.js bằng công cụ Edit, không dùng heredoc Python chứa `$$`.

## Việc có thể làm tiếp (đã đề xuất với người dùng)
1. Nhập vai hội thoại (role-play, chấm nói). 2. Thống kê & mục tiêu hằng ngày (streak). 3. Trang "Hôm nay học gì". 4. Rà soát nội dung AI (lời thoại/bản dịch). 5. Đồng bộ nhiều máy (cần server + tài khoản). 6. Ký số bộ cài để tránh cảnh báo SmartScreen.
Lưu ý bản quyền: video gốc thuộc bộ "English Conversation" (có logo "Clip"); phân phối công khai bộ cài chứa video cần người dùng tự xác nhận quyền.
