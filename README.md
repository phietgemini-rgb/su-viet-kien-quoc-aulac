# Sử Việt Kiến Quốc — Chương I: Âu Lạc (Thành Cổ Loa & Nỏ Thần)

Trò chơi chiến thuật - hành động 3D WebGL lấy cảm hứng từ bối cảnh lịch sử **Nhà nước Âu Lạc – An Dương Vương – Thành Cổ Loa & Nỏ Thần** (phong cách *Stylized PBR 3D Đông Sơn*).

> ⚠️ *Lưu ý mỹ thuật:* Hình ảnh và tạo hình trong trò chơi là diễn giải mỹ thuật game, không phải phục nguyên khảo cổ học nguyên bản.

---

## 🎮 Chơi Trực Tiếp Trên Web (GitHub Pages)

- **Link chơi online:** https://phietgemini-rgb.github.io/su-viet-kien-quoc-aulac/

---

## 💻 Chạy Offline Trên Máy Cá Nhân

Không mở trực tiếp `index.html` bằng giao thức `file://` vì trình duyệt chặn tải mô hình `.glb`. Hãy chạy qua máy chủ HTTP cục bộ đi kèm:

### Windows
1. Tải hoặc clone kho lưu trữ này về máy.
2. Mở file `Start_SuViet_AuLac.cmd` (giữ cửa sổ dòng lệnh mở trong khi chơi).
3. Nếu trình duyệt không tự mở, truy cập địa chỉ: `http://127.0.0.1:43831/`

### macOS / Linux
Chạy lệnh sau tại thư mục gốc repo (yêu cầu Python 3):
```bash
sh Start_SuViet_AuLac.sh
```
Sau đó mở trình duyệt tới `http://127.0.0.1:43831/`.

---

## 🕹️ Hướng Dẫn Điều Khiển Cơ Bản

- **Pha I (Kiến Quốc Ban Ngày):** Khai thác tài nguyên (**Lúa**, **Đồng**, **Gỗ**), xây dựng công trình phòng thủ, nhà sàn, tháp nỏ, chiêu mộ quân sĩ Âu Lạc.
- **Pha II (Giữ Thành Ban Đêm):** Nhấn **`Space`** để bước vào pha phòng thủ Thành Cổ Loa.
- **Kỹ năng tướng An Dương Vương:** Phím **`Q`** / **`E`** để thi triển kỹ năng trong trận.
- **Tiện ích HUD:**
  - `C`: Bám camera theo tướng An Dương Vương.
  - `B`: Mở Bách Khoa Cổ Loa.
  - `M`: Bật / Tắt âm thanh.
  - `F11`: Toàn màn hình.
  - `Esc` / nút bánh răng `⚙️`: Lưu / Tải tiến trình và cài đặt chất lượng đồ họa (**Cao**, **Trung bình**, **Nhẹ (LOD)**).

---

## 📁 Cấu Trúc Kho Lưu Trữ

### 1. Bản Chạy WebGL V3.1 (Đặt tại thư mục gốc để GitHub Pages phục vụ trực tiếp)
- `index.html`: Trang khởi chạy chính của game WebGL V3.1 DOT.
- `js/`: Mã nguồn logic trò chơi, điều khiển tướng, AI quân địch, xây dựng và chiến đấu.
- `css/`: Giao diện HUD phong cách sơn mài / Đông Sơn (`style.css`, `lacquer_v3.css`).
- `assets/`: Tài nguyên mô hình 3D `.glb`, kết cấu, âm thanh cho bản chạy WebGL V3.1.
- `vendor/`: Thư viện phụ thuộc (Three.js và các bộ nạp WebGL).
- `.nojekyll`: Tệp cấu hình giúp GitHub Pages phục vụ nguyên trạng toàn bộ tài nguyên tĩnh.
- `Start_SuViet_AuLac.cmd`, `Start_SuViet_AuLac.ps1`, `Start_SuViet_AuLac.sh`: Bộ khởi chạy HTTP cục bộ offline.
- `README_V31.txt`: Ghi chú phát hành bản DOT V3.1.

### 2. Kho Dữ Liệu, Tài Sản 3D & Mã Nguồn Dự Án (5 Tầng)
- `00_STATE/`: Cấu hình dự án (`PROJECT_CONFIG.json`), bảng phân rã tác vụ (`TASK_BOARD.json`), bộ prompt điều phối và nhật ký kết quả.
- `01_DATA_REFS/`: Tài liệu thiết kế kiến trúc Cổ Loa (`architecture/`), đặc tả kỹ thuật (`specs/`) và tư liệu tham khảo (`references/`).
- `02_ASSETS_3D/`: Thư viện mô hình 3D gốc & PBR (`buildings/`, `dot_pbr_v3/`, `environment/`, `units_aulac/`, `units_enemy/`, `vfx/`, script Blender `reference_build_coloa_pbr_blender53.py`).
- `03_SOURCE_CODE/`: Mã nguồn phát triển theo mô-đun (`v2_base/`, `dot_v3_upgrade/`, `audio/`, `vfx/`, `ui/`, `packaging/`).
- `04_QA_BUILDS/`: Bản kiểm định chất lượng (`contact_sheets/`, `reports/`, `releases/`).
