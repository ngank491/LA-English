# Soạn danh sách từ vựng (flashcard) cho từng bài — người học là người Việt

## Đầu vào (trong thư mục này, K = số nhóm)
- `in_K.txt`: lời thoại. Mỗi bài bắt đầu bằng `### NNN`, sau đó `CHỈ_SỐ<TAB>câu tiếng Anh`.
- `out_K.tsv`: bản dịch tiếng Việt từng câu (`NNN<TAB>CHỈ_SỐ<TAB>bản dịch`).

## Đầu ra
File `vocab_K.json` (UTF-8): object JSON, khoá là mã bài `"NNN"`, giá trị là mảng **8–12 thẻ từ vựng**:

```json
{
  "001": [
    { "w": "cook", "pos": "động từ", "ipa": "/kʊk/", "vi": "nấu ăn",
      "line": 5, "ex": "I cooked dinner for my family.", "exvi": "Tôi nấu bữa tối cho gia đình." },
    { "w": "have fun", "pos": "cụm từ", "ipa": "/hæv fʌn/", "vi": "vui vẻ, chơi vui",
      "ex": "We had a lot of fun at the party.", "exvi": "Chúng tôi đã rất vui ở bữa tiệc." }
  ]
}
```

Các trường:
- `w`: từ hoặc cụm từ tiếng Anh ở dạng gốc (động từ nguyên mẫu, danh từ số ít) — trừ khi cụm cố định.
- `pos`: loại từ bằng tiếng Việt: `danh từ`, `động từ`, `tính từ`, `trạng từ`, `giới từ`, `cụm từ`, `cụm động từ`, `thành ngữ`…
- `ipa`: phiên âm IPA kiểu Anh–Mỹ, trong dấu `/…/`.
- `vi`: nghĩa tiếng Việt ngắn gọn, đúng với nghĩa dùng trong bài.
- `line` + `ex` + `exvi`: ưu tiên câu ví dụ lấy từ chính bài: `line` là CHỈ_SỐ của câu, `ex` chép y nguyên câu đó, `exvi` là bản dịch của câu (lấy từ out_K.tsv). Nếu không có câu phù hợp trong bài thì bỏ `line`, tự đặt `ex`/`exvi` ngắn, tự nhiên.

Chọn từ:
- Chọn từ/cụm từ **hữu ích cho giao tiếp** xuất hiện trong bài (danh từ chủ đề, động từ, tính từ, cụm động từ, collocation, mẫu câu ngắn như "How about…", "I'm afraid…").
- Bỏ từ quá cơ bản (I, you, the, is, and, yes, no, hello) và tên riêng.
- Với bài trình độ cao, ưu tiên cụm từ công việc/thương mại.
- Tự soạn, không dùng dịch vụ bên ngoài.

## Kiểm tra trước khi báo cáo
Chạy Python kiểm tra: JSON hợp lệ; đủ đúng các mã bài của `in_K.txt`; mỗi bài 8–12 thẻ; mỗi thẻ có đủ `w,pos,ipa,vi,ex,exvi` không rỗng; `ipa` bắt đầu và kết thúc bằng `/`; `line` (nếu có) tồn tại và `ex` khớp câu tại chỉ số đó; không trùng `w` trong cùng một bài. Sửa đến khi không còn lỗi.
Không tạo file tạm trong thư mục dự án. Khi in tiếng Việt ra console dùng PYTHONIOENCODING=utf-8.
Chỉ báo cáo: số bài, số thẻ, số lỗi còn lại.
