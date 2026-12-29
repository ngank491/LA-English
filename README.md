<p align="center"><img src="app/assets/logo-192.png" width="112" alt="Logo LA English"></p>

<h1 align="center">LA English</h1>

<p align="center">
Phần mềm miễn phí giúp người Việt luyện nghe và nói tiếng Anh qua 84 video hội thoại song ngữ.<br>
Chạy trên Windows, Linux và Docker. Học được trên cả điện thoại.
</p>

<p align="center">
<a href="../../releases/latest"><img src="https://img.shields.io/github/v/release/ngank491/LA-English?label=phi%C3%AAn%20b%E1%BA%A3n" alt="Phiên bản mới nhất"></a>
<a href="../../actions/workflows/kiem-tra.yml"><img src="https://github.com/ngank491/LA-English/actions/workflows/kiem-tra.yml/badge.svg?branch=main" alt="Kết quả kiểm tra tự động"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/m%C3%A3%20ngu%E1%BB%93n-MIT-blue" alt="Mã nguồn: giấy phép MIT"></a>
<a href="LICENSE-CONTENT.md"><img src="https://img.shields.io/badge/n%E1%BB%99i%20dung-CC%20BY--NC%204.0-blue" alt="Nội dung: CC BY-NC 4.0"></a>
</p>

<p align="center">
<b><a href="../../releases/latest">Tải cho Windows</a></b> ·
<a href="#linux">Linux</a> ·
<a href="#docker">Docker</a> ·
<a href="https://linhanhdigital.com/la-english/">Hướng dẫn chi tiết kèm ảnh</a>
</p>

<p align="center"><img src="docs/screenshots/01-xem-nghe.png" alt="Chế độ Xem và nghe: video bên trái, lời thoại song ngữ bên phải"></p>

> **In English:** LA English is a free, self-hosted web app that helps Vietnamese speakers practise English listening and speaking with 84 short video dialogues: bilingual transcripts, shadowing, dictation, grammar quizzes and spaced-repetition flashcards. The interface is in Vietnamese only.

## Có gì trong LA English

| Phần | Bạn làm gì |
|---|---|
| **Xem & nghe** | Lời thoại chạy theo video, mỗi câu có nghĩa tiếng Việt. Bấm câu để nghe lại, bấm từ để tra nghĩa |
| **Luyện nói** | Nghe câu mẫu, ghi âm giọng mình, xem tỷ lệ khớp và so sánh hai giọng |
| **Nghe chép** | Gõ lại câu nghe được, phần mềm chấm từng từ |
| **Ngữ pháp** | 292 điểm ngữ pháp, ví dụ lấy từ chính bài hội thoại, kèm lỗi người Việt hay mắc |
| **Trắc nghiệm** | 672 câu có giải thích. Trả lời sai thì phần ngữ pháp liên quan tự mở |
| **Flashcard** | 988 từ và cụm từ, tự hẹn ngày ôn lại (lặp lại ngắt quãng) |

Tổng cộng 84 bài, khoảng 5 giờ video, 3.609 câu thoại. Phần mềm không có quảng cáo và không cần tài khoản. Tiến độ học chỉ lưu trên máy của bạn.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/02-luyen-noi.png" alt="Chế độ Luyện nói"><br><sub>Luyện nói theo câu mẫu</sub></td>
<td width="50%"><img src="docs/screenshots/03-nghe-chep.png" alt="Chế độ Nghe chép"><br><sub>Nghe chép chính tả</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/04-ngu-phap.png" alt="Tab Ngữ pháp của một bài"><br><sub>Ngữ pháp từng bài</sub></td>
<td><img src="docs/screenshots/05-trac-nghiem.png" alt="Trắc nghiệm ngữ pháp có giải thích"><br><sub>Trắc nghiệm có giải thích</sub></td>
</tr>
</table>

<p align="center"><img src="docs/screenshots/06-dien-thoai.png" width="820" alt="Giao diện điện thoại: xem và nghe, nghe chép, trắc nghiệm, chế độ tối"><br><sub>Giao diện trên điện thoại</sub></p>

## Cài đặt

| Bạn muốn | Nên chọn |
|---|---|
| Học trên một máy Windows | [Bộ cài Windows](#windows) |
| Học trên máy Linux | [Lệnh cài Linux](#linux) |
| Cả nhà học chung, học trên điện thoại | [Docker](#docker), hoặc Linux với `--server --lan` |

### Windows

1. Vào [bản phát hành mới nhất](../../releases/latest), tải `LA-English-Setup-….exe` (khoảng 1 GB, đã gồm video).
2. Mở file. Nếu hiện bảng "Windows đã bảo vệ PC của bạn", bấm **Thông tin bổ sung** rồi **Vẫn chạy**. Bảng này hiện ra vì bộ cài chưa có chữ ký số.
3. Bấm **Tiếp**, **Cài đặt**, **Hoàn tất**. Không cần quyền quản trị.
4. Mở **LA English** trên Desktop. Phần mềm chạy trong trình duyệt, nên dùng Chrome hoặc Edge.

File `LA-English-Update-….exe` (khoảng 10 MB) chỉ dùng để nâng cấp máy đã cài.

### Linux

Cần Python 3.7 trở lên. Lần đầu, lệnh cài tự tải khoảng 940 MB video. Bạn có thể đọc trước [install.sh](install.sh).

Máy tính cá nhân, mở từ menu ứng dụng hoặc gõ `la-english`:

```bash
curl -fsSL https://raw.githubusercontent.com/ngank491/LA-English/main/install.sh | bash
```

Máy chủ trong nhà, chạy nền, tự khởi động, cho thiết bị cùng mạng truy cập:

```bash
curl -fsSL https://raw.githubusercontent.com/ngank491/LA-English/main/install.sh | bash -s -- --server --lan
```

Muốn cài cho cả máy thì thêm `sudo` trước `bash`. Các lệnh sau khi cài: `la-english status`, `la-english update`, `la-english uninstall`. Xem mọi tuỳ chọn bằng `bash install.sh --help`.

### Docker

```bash
git clone https://github.com/ngank491/LA-English.git
cd LA-English
docker compose up -d --build
```

Mở http://localhost:8765. Video được tải ở nền vào volume `media`; xem tiến độ bằng `docker compose logs -f`. Đã có sẵn thư mục video thì sửa dòng `volumes` trong [docker-compose.yml](docker-compose.yml).

Tuỳ chọn đặt trong file `.env`:

| Biến | Tác dụng |
|---|---|
| `LAE_PORT` | Đổi cổng, mặc định 8765 |
| `LAE_BIND=127.0.0.1` | Chỉ cho máy này truy cập |
| `LAE_HOSTS=hoc.example.com` | Cho phép truy cập qua tên miền |
| `LAE_NO_UPDATE=1` | Tắt kiểm tra bản mới |

### Điện thoại

Cài bằng Docker hoặc `--server --lan` trên một máy trong nhà. Trên điện thoại cùng Wi-Fi, mở `http://ĐỊA-CHỈ-IP:8765`, rồi chọn **Thêm vào màn hình chính** trong menu trình duyệt.

> [!IMPORTANT]
> LA English không có mật khẩu. Chỉ dùng trong mạng nội bộ, không mở cổng 8765 ra Internet.

Trình duyệt chỉ cho ghi âm ở địa chỉ `https://`. Muốn ghi âm khi luyện nói trên điện thoại, đặt LA English sau Caddy, Nginx hoặc `tailscale serve`, và khai báo tên miền trong `LAE_HOSTS`.

## Cập nhật

Khi có bản mới, nút ℹ hiện chấm đỏ. Tiến độ và video được giữ nguyên.

| Bản đang dùng | Cách cập nhật |
|---|---|
| Windows từ 1.6.0 | Bấm ℹ, chọn **Cập nhật ngay** |
| Windows 1.5.0 trở về trước | Tải `LA-English-Update-….exe` ở [bản phát hành mới nhất](../../releases/latest), chạy một lần |
| Linux | `la-english update` |
| Docker | `git pull && docker compose up -d --build` |

Mỗi ngày phần mềm hỏi GitHub một lần xem có bản mới không. Bạn tắt được trong mục ℹ.

## Nên biết trước

- **Tiến độ lưu trong trình duyệt**, riêng cho từng thiết bị. Xoá dữ liệu trình duyệt là mất. Hãy dùng **Sao lưu** và **Khôi phục** khi đổi máy.
- **Chấm phát âm chỉ chạy trên Chrome và Edge, cần Internet.** Trình duyệt có thể gửi âm thanh tới máy chủ của hãng để nhận dạng. Các phần học khác không cần mạng.
- **Nội dung có thể còn sai.** Lời thoại do AI (Whisper) nhận dạng; bản dịch, ngữ pháp, câu hỏi và từ vựng do AI biên soạn. Thấy lỗi, bạn sửa bằng nút ✎ hoặc [báo cho chúng tôi](../../issues).

## Dành cho người phát triển

Giao diện viết bằng JavaScript thuần, máy chủ chỉ dùng thư viện chuẩn của Python. Repo không chứa video.

```
app/          ứng dụng: index.html, app.js, style.css, server.py, updater.py
app/data/     lời thoại, bản dịch, ngữ pháp, trắc nghiệm, từ vựng (gộp thành lessons.js)
app/tools/    chuyển video, nhận dạng lời thoại, gộp dữ liệu, tải gói video
installer/    dựng bộ cài Windows (build.ps1) và gói video (build-media.py)
docker/       tập lệnh khởi động container
tests/        kiểm thử máy chủ và cập nhật
```

Chạy từ mã nguồn, cần Python 3:

```bash
python app/tools/get_media.py app/media
python app/server.py
```

Chạy kiểm thử:

```bash
python -m unittest discover tests
```

Ghi chú kỹ thuật, quy trình dữ liệu và cách phát hành nằm trong [CLAUDE.md](CLAUDE.md). Hướng dẫn cho người dùng nằm trong [app/HUONG_DAN.txt](app/HUONG_DAN.txt).

## Giấy phép

- **Mã nguồn:** [MIT](LICENSE).
- **Nội dung học, logo, tài liệu:** [CC BY-NC 4.0](LICENSE-CONTENT.md). Được chia sẻ và chỉnh sửa, phải ghi công Linh Anh Digital, không dùng cho mục đích thương mại.
- **Video:** thuộc bộ "English Conversation", bản quyền của chủ sở hữu gốc, không nằm trong hai giấy phép trên.

Ý tưởng và phát triển: [Linh Anh Digital](https://linhanhdigital.com)
