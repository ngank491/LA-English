# Viết giải thích ngữ pháp cho bài học (dành cho người Việt học tiếng Anh)

## Đầu vào
`in_K.txt` (K = số nhóm) trong thư mục này. Mỗi bài bắt đầu bằng dòng `### NNN`, sau đó là các dòng `CHỈ_SỐ<TAB>câu tiếng Anh`.
Bản dịch tiếng Việt từng câu nằm ở `out_K.tsv` (`NNN<TAB>CHỈ_SỐ<TAB>bản dịch`) — dùng để tham khảo.
Lời thoại được nhận dạng tự động nên đôi khi có dòng tiêu đề ("Dialog 6", "Unit 4", "past tense irregular") hoặc vài từ sai — hiểu theo nghĩa rõ ràng nhất.

## Đầu ra
Ghi file `grammar_K.json` (UTF-8) trong thư mục này: một object JSON, khoá là mã bài `"NNN"`, mỗi bài có đúng cấu trúc:

```json
{
  "001": {
    "topic": "Thì quá khứ đơn – động từ bất quy tắc",
    "level": "Sơ cấp",
    "summary": "1–2 câu tiếng Việt: bài hội thoại nói về gì và học được gì.",
    "points": [
      {
        "title": "Câu hỏi Yes/No ở quá khứ với Did",
        "formula": "Did + chủ ngữ + động từ nguyên mẫu …?",
        "explain": "Giải thích tiếng Việt 2–5 câu, dễ hiểu cho người mới: khi nào dùng, cách chia, lưu ý.",
        "examples": [ { "line": 18, "en": "Did you swim at the park?" } ],
        "extra": [ { "en": "Did she call you yesterday?", "vi": "Hôm qua cô ấy có gọi cho bạn không?" } ]
      }
    ],
    "phrases": [
      { "en": "What did you do last night?", "vi": "Tối qua bạn đã làm gì?", "use": "Hỏi về hoạt động đã làm trong quá khứ." }
    ],
    "mistakes": [ "Sau Did dùng động từ nguyên mẫu: nói “Did you swim?”, không nói “Did you swam?”." ]
  }
}
```

Quy tắc:
- Mỗi bài trong file đầu vào phải có mục tương ứng (đủ tất cả mã bài, không thừa).
- `points`: 2–4 điểm ngữ pháp **thực sự xuất hiện** trong bài (thì, cấu trúc câu hỏi, động từ khuyết thiếu, giới từ, so sánh, câu điều kiện, câu lịch sự, cụm động từ…). Ưu tiên điểm quan trọng nhất với bài đó.
- `examples`: 1–3 ví dụ lấy **từ chính bài**, `line` là CHỈ_SỐ đúng của câu đó trong đầu vào, `en` chép y nguyên câu đó.
- `extra`: 0–2 ví dụ thêm do bạn tự đặt (có `vi`).
- `phrases`: 3–6 mẫu câu/cụm từ hữu ích trong bài để dùng giao tiếp.
- `mistakes`: 1–3 lỗi người Việt hay mắc liên quan tới bài.
- Toàn bộ phần giải thích viết bằng tiếng Việt tự nhiên, chính xác về ngữ pháp, ngắn gọn. `formula` có thể dùng ký hiệu như S (chủ ngữ), V (động từ), V-ing, V2/V-ed.
- Tự viết nội dung, không dùng dịch vụ bên ngoài.

## Kiểm tra trước khi báo cáo
Chạy một đoạn Python kiểm tra: file là JSON hợp lệ; đủ đúng các mã bài của file đầu vào; mỗi `examples[].line` tồn tại trong bài đó và `en` khớp với câu tại chỉ số đó (bỏ qua khác biệt khoảng trắng). Sửa đến khi không còn lỗi. Chỉ báo cáo số bài và số lỗi còn lại.
(Lưu ý: khi in tiếng Việt ra console Windows, đặt biến môi trường PYTHONIOENCODING=utf-8.)
