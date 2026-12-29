#!/bin/sh
# Mở ứng dụng ngay; video (nếu chưa có trong volume) tải ở nền, bài nào có trước xem trước.
if [ "$LAE_NO_MEDIA" != 1 ]; then
  python /app/tools/get_media.py /app/media || echo "Chưa tải được video, sẽ thử lại lần khởi động sau (docker compose restart)." &
fi
exec python /app/server.py 8765 --no-browser
