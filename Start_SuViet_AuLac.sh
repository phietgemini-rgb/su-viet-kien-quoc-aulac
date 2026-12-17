#!/bin/sh
cd -- "$(dirname -- "$0")" || exit 1
echo "Mở http://127.0.0.1:43831 trong Chrome/Chromium; giữ Terminal mở khi chơi."
exec python3 -m http.server 43831 --bind 127.0.0.1
