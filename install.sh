#!/usr/bin/env bash
# LA English — cài đặt trên Linux (cần Python 3.7+).
#   curl -fsSL https://raw.githubusercontent.com/ngank491/LA-English/main/install.sh | bash
#   … | bash -s -- --server --lan     chạy nền (systemd) và cho điện thoại trong mạng nội bộ dùng chung
set -euo pipefail

REPO=ngank491/LA-English
PORT=8765 LAN=0 SERVER=0 HOSTS="" MEDIA_FROM="" NO_MEDIA=0
if [ "$(id -u)" = 0 ]; then
  DIR=/opt/la-english BIN=/usr/local/bin APPS=/usr/local/share/applications UNITS=/etc/systemd/system SC="systemctl"
else
  DIR="$HOME/.local/share/la-english" BIN="$HOME/.local/bin" APPS="$HOME/.local/share/applications"
  UNITS="$HOME/.config/systemd/user" SC="systemctl --user"
fi

say() { printf '%s\n' "$*"; }
die() { printf 'Lỗi: %s\n' "$*" >&2; exit 1; }
usage() {
  cat <<'T'
Tuỳ chọn:
  --server        chạy nền và tự khởi động cùng máy (systemd)
  --lan           cho điện thoại / máy khác trong mạng nội bộ truy cập (không có mật khẩu)
  --port N        đổi cổng (mặc định 8765; đổi cổng thì trình duyệt không thấy tiến độ cũ)
  --hosts A,B     tên miền riêng được phép truy cập
  --media ĐƯỜNG_DẪN  dùng thư mục media hoặc file .tar có sẵn thay vì tải ~940 MB
  --no-media      chưa tải video
  --uninstall     gỡ LA English (kèm video)
Sau khi cài:  la-english | la-english update | la-english status | la-english uninstall
T
}

uninstall() {
  [ -f "$DIR/install.conf" ] || die "không thấy bản LA English nào trong $DIR"
  $SC disable --now la-english.service >/dev/null 2>&1 || true
  rm -f "$UNITS/la-english.service" "$BIN/la-english" "$APPS/la-english.desktop"
  $SC daemon-reload >/dev/null 2>&1 || true
  rm -rf "$DIR"
  say "Đã gỡ LA English. Tiến độ học vẫn nằm trong trình duyệt."
}

# Cập nhật: giữ nguyên lựa chọn của lần cài trước (dòng dạng KEY=giá-trị, chỉ đọc, không chạy)
if [ -f "$DIR/install.conf" ]; then
  while IFS='=' read -r k v; do
    case "$k" in PORT) PORT=$v ;; LAN) LAN=$v ;; SERVER) SERVER=$v ;; HOSTS) HOSTS=$v ;; esac
  done < "$DIR/install.conf"
fi
while [ $# -gt 0 ]; do
  case "$1" in
    --server) SERVER=1 ;;
    --lan) LAN=1 ;;
    --port) PORT=${2:-}; shift ;;
    --hosts) HOSTS=${2:-}; shift ;;
    --media) MEDIA_FROM=${2:-}; shift ;;
    --no-media) NO_MEDIA=1 ;;
    --uninstall) uninstall; exit 0 ;;
    -h|--help) usage; exit 0 ;;
    *) usage; die "không hiểu tuỳ chọn $1" ;;
  esac
  shift
done
[[ $PORT =~ ^[0-9]{2,5}$ ]] || die "cổng không hợp lệ: $PORT"
[[ $HOSTS =~ ^[A-Za-z0-9.,-]*$ ]] || die "--hosts chỉ gồm tên miền, cách nhau bằng dấu phẩy"
[ -z "$MEDIA_FROM" ] || [ -e "$MEDIA_FROM" ] || die "không thấy $MEDIA_FROM"

PY=$(command -v python3 || true)
[ -n "$PY" ] && "$PY" -c 'import sys; sys.exit(sys.version_info < (3, 7))' || die "cần Python 3.7 trở lên (vd: sudo apt install python3)"

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
HERE=$(cd "$(dirname "${BASH_SOURCE[0]:-/nonexistent/x}")" 2>/dev/null && pwd || true)
if [ -n "$HERE" ] && [ -f "$HERE/app/server.py" ]; then
  SRC=$HERE                                      # chạy từ thư mục mã nguồn đã tải sẵn
else
  command -v curl >/dev/null || die "cần curl"
  TAG=$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" | "$PY" -c 'import json,sys; print(json.load(sys.stdin)["tag_name"])') || die "không hỏi được phiên bản mới từ GitHub"
  [[ $TAG =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "số phiên bản lạ: $TAG"
  say "Đang tải LA English $TAG…"
  curl -fsSL "https://github.com/$REPO/archive/refs/tags/$TAG.tar.gz" | tar -xz -C "$TMP"
  SRC="$TMP/LA-English-${TAG#v}"
  [ -f "$SRC/install.sh" ] || die "bản $TAG chưa hỗ trợ Linux, cần 1.6.0 trở lên"
  # dùng trình cài đặt đi kèm đúng phiên bản vừa tải
  args=(--port "$PORT" --hosts "$HOSTS")
  [ "$LAN" = 1 ] && args+=(--lan); [ "$SERVER" = 1 ] && args+=(--server); [ "$NO_MEDIA" = 1 ] && args+=(--no-media)
  [ -n "$MEDIA_FROM" ] && args+=(--media "$(realpath "$MEDIA_FROM")")
  bash "$SRC/install.sh" "${args[@]}"; exit
fi

if [ "$SERVER" = 1 ]; then
  command -v systemctl >/dev/null || die "máy này không có systemd, bỏ --server hoặc dùng Docker"
fi

# Chép vào thư mục mới rồi mới thay bản cũ, hỏng giữa chừng thì bản cũ vẫn chạy
mkdir -p "$DIR/media" "$BIN" "$APPS"
rm -rf "$DIR/app.new"; mkdir -p "$DIR/app.new/data" "$DIR/app.new/tools"
(cd "$SRC/app" && cp index.html app.js style.css manifest.webmanifest server.py updater.py "$DIR/app.new/" \
  && cp data/lessons.js "$DIR/app.new/data/" && cp tools/get_media.py "$DIR/app.new/tools/" && cp -R assets "$DIR/app.new/")
ln -s ../media "$DIR/app.new/media"
rm -rf "$DIR/app.old"; [ ! -d "$DIR/app" ] || mv "$DIR/app" "$DIR/app.old"
mv "$DIR/app.new" "$DIR/app"; rm -rf "$DIR/app.old"
cp "$SRC/install.sh" "$DIR/install.sh"
printf 'PORT=%s\nLAN=%s\nSERVER=%s\nHOSTS=%s\n' "$PORT" "$LAN" "$SERVER" "$HOSTS" > "$DIR/install.conf"

FLAGS=""; [ "$LAN" = 1 ] && FLAGS=" --lan"
cat > "$BIN/la-english" <<T
#!/usr/bin/env bash
# Lệnh mở / quản lý LA English (tạo bởi install.sh)
DIR="$DIR"; PORT=$PORT; SERVER=$SERVER; SC="$SC"; URL="http://localhost:$PORT/index.html"
export LAE_MODE=linux LAE_HOSTS="$HOSTS"
run_installer() {                                # chạy từ bản sao: trình cài sẽ thay chính thư mục này
  local t r=0; t=\$(mktemp); cp "\$DIR/install.sh" "\$t"; bash "\$t" "\$@" || r=\$?; rm -f "\$t"; exit \$r
}
case "\${1:-open}" in
  open)
    if [ "\$SERVER" = 1 ]; then
      \$SC start la-english.service
      if [ -n "\${DISPLAY:-}\${WAYLAND_DISPLAY:-}" ]; then xdg-open "\$URL"; else echo "LA English: \$URL"; fi
    else exec "$PY" "\$DIR/app/server.py" "\$PORT" --auto-exit$FLAGS; fi ;;
  update) run_installer ;;
  status) if [ "\$SERVER" = 1 ]; then \$SC status la-english.service --no-pager; else echo "Cài tại \$DIR, mở bằng lệnh: la-english"; fi ;;
  uninstall) run_installer --uninstall ;;
  *) echo "Cách dùng: la-english [open|update|status|uninstall]"; exit 1 ;;
esac
T
chmod 755 "$BIN/la-english"
cat > "$APPS/la-english.desktop" <<T
[Desktop Entry]
Type=Application
Name=LA English
Comment=Học tiếng Anh giao tiếp qua video hội thoại
Exec="$BIN/la-english"
Icon=$DIR/app/assets/logo.png
Categories=Education;Languages;
T

if [ "$SERVER" = 1 ]; then
  mkdir -p "$UNITS"
  ROOTONLY=""; WANTED=default.target
  [ "$(id -u)" != 0 ] || { ROOTONLY=$'User=nobody\nProtectSystem=full\nProtectHome=true\nPrivateTmp=true'; WANTED=multi-user.target; }
  cat > "$UNITS/la-english.service" <<T
[Unit]
Description=LA English
After=network-online.target
[Service]
Environment=LAE_MODE=linux "LAE_HOSTS=$HOSTS"
ExecStart="$PY" "$DIR/app/server.py" $PORT --no-browser$FLAGS
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
$ROOTONLY
[Install]
WantedBy=$WANTED
T
  $SC daemon-reload
  $SC enable la-english.service >/dev/null 2>&1
  $SC restart la-english.service
  [ "$(id -u)" = 0 ] || loginctl enable-linger "$(id -un)" 2>/dev/null || say "Lưu ý: chạy 'sudo loginctl enable-linger $(id -un)' để LA English chạy cả khi chưa đăng nhập."
fi

if [ "$NO_MEDIA" = 1 ]; then say "Bỏ qua video. Khi cần: chạy lại lệnh cài không kèm --no-media."
elif [ -n "$MEDIA_FROM" ]; then "$PY" "$DIR/app/tools/get_media.py" "$DIR/media" --from "$MEDIA_FROM"
else "$PY" "$DIR/app/tools/get_media.py" "$DIR/media" || say "Video chưa tải xong. Chạy 'la-english update' để tải tiếp."; fi

VER=$(sed -n 's/.*APP_VERSION = "\([^"]*\)".*/\1/p' "$DIR/app/app.js")
say ""; say "Đã cài LA English $VER vào $DIR"
if [ "$SERVER" = 1 ]; then
  say "Mở: http://localhost:$PORT"
  [ "$LAN" != 1 ] || say "Điện thoại cùng mạng: http://$(hostname -I 2>/dev/null | awk '{print $1}'):$PORT  (nếu không vào được, mở cổng $PORT/tcp trên tường lửa)"
else say "Mở bằng biểu tượng LA English trong menu ứng dụng, hoặc lệnh: la-english (nếu đang mở bản cũ: đóng tab, chờ 3 phút rồi mở lại)"; fi
case ":$PATH:" in *":$BIN:"*) ;; *) say "Lưu ý: $BIN chưa có trong PATH. Đăng nhập lại, hoặc gọi thẳng $BIN/la-english" ;; esac
