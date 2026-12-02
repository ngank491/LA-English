# Soạn bài tập trắc nghiệm ngữ pháp cho từng bài (người học là người Việt)

## Đầu vào (trong thư mục này, K = số nhóm)
- `in_K.txt`: lời thoại. Mỗi bài bắt đầu bằng `### NNN`, sau đó `CHỈ_SỐ<TAB>câu tiếng Anh`.
- `out_K.tsv`: bản dịch tiếng Việt từng câu (`NNN<TAB>CHỈ_SỐ<TAB>bản dịch`).
- `grammar_K.json`: phần giải thích ngữ pháp đã có của từng bài (`points` đánh số từ 1 theo thứ tự trong mảng).

## Đầu ra
File `quiz_K.json` (UTF-8): một object JSON, khoá là mã bài `"NNN"`, giá trị là **mảng 8 câu hỏi**:

```json
{
  "001": [
    {
      "type": "fill",
      "q": "Last night I ___ football with my friends.",
      "options": ["play", "played", "playing", "plays"],
      "answer": 1,
      "explain": "“Last night” là thời gian trong quá khứ nên dùng quá khứ đơn: played.",
      "point": 1,
      "line": 1
    }
  ]
}
```

Các trường:
- `type`: một trong
  - `"fill"` — điền vào chỗ trống `___` (động từ chia thì, giới từ, mạo từ, trợ động từ, đại từ, từ để hỏi…).
  - `"correct"` — `q` là đề bài tiếng Việt kiểu "Chọn câu đúng ngữ pháp:"; 4 phương án là 4 câu tiếng Anh, chỉ 1 câu đúng.
  - `"error"` — `q` là một câu tiếng Anh có đúng 1 lỗi sai; 4 phương án là 4 từ/cụm từ trong câu; đáp án là phần sai. Ghi cách sửa trong `explain`.
  - `"meaning"` — `q` là câu tiếng Việt "Câu nào có nghĩa: “…”?"; 4 phương án là câu tiếng Anh, chỉ 1 câu diễn đạt đúng và tự nhiên.
  - `"response"` — `q` là một câu hỏi/lời nói trong hội thoại (tiếng Anh); 4 phương án là câu đáp, chỉ 1 câu đáp phù hợp và đúng ngữ pháp.
- `options`: đúng 4 chuỗi, khác nhau, phương án nhiễu phải hợp lý (lỗi người học hay mắc), không có 2 đáp án cùng đúng.
- `answer`: chỉ số (0–3) của đáp án đúng. Rải đều vị trí đáp án đúng, không dồn vào một vị trí.
- `explain`: giải thích bằng tiếng Việt 1–2 câu: vì sao đúng / vì sao các phương án khác sai.
- `point`: (tuỳ chọn) số thứ tự điểm ngữ pháp liên quan trong `grammar_K.json` của bài đó (bắt đầu từ 1).
- `line`: (tuỳ chọn) CHỈ_SỐ câu trong bài mà câu hỏi dựa vào — chỉ ghi khi đúng là câu đó.

Yêu cầu nội dung:
- Mỗi bài đúng 8 câu, bám sát các điểm ngữ pháp và mẫu câu của chính bài đó (phủ đủ các `points`), độ khó phù hợp trình độ bài.
- Dùng ít nhất 3 loại `type` khác nhau mỗi bài; khoảng một nửa số câu nên dựa trên câu thật trong bài.
- Tiếng Anh phải chuẩn; đáp án đúng phải đúng duy nhất. Tiếng Việt tự nhiên.
- Tự soạn, không dùng dịch vụ bên ngoài.

## Kiểm tra trước khi báo cáo
Chạy Python kiểm tra: JSON hợp lệ; đủ đúng các mã bài của `in_K.txt`; mỗi bài đúng 8 câu; `type` hợp lệ; `options` đúng 4 phần tử khác nhau; `answer` trong 0–3; `fill` có `___` trong `q`; `line` (nếu có) tồn tại trong bài; `point` (nếu có) nằm trong số điểm của bài. Thống kê phân bố vị trí `answer` (không vị trí nào > 40%). Sửa đến khi không còn lỗi.
Không tạo file tạm trong thư mục dự án (dùng thư mục tạm của hệ thống nếu cần). Khi in tiếng Việt ra console dùng PYTHONIOENCODING=utf-8.
Chỉ báo cáo: số bài, số câu hỏi, số lỗi còn lại, phân bố vị trí đáp án.
