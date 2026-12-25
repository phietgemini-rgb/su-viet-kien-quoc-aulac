# Sử Việt Kiến Quốc — Chương I: Âu Lạc (Thành Cổ Loa & Nỏ Thần — V4.0)

Trò chơi chiến thuật - hành động 3D WebGL lấy cảm hứng từ bối cảnh lịch sử **Nhà nước Âu Lạc – An Dương Vương – Thành Cổ Loa & Nỏ Thần** (phong cách *Stylized PBR 3D Đông Sơn*).

> ⚠️ *Lưu ý mỹ thuật:* Hình ảnh và tạo hình trong trò chơi là diễn giải mỹ thuật game, không phải phục nguyên khảo cổ học nguyên bản.

---

## 🎮 Chơi Trực Tiếp Trên Web (GitHub Pages)

- **Link chơi online:** https://phietgemini-rgb.github.io/su-viet-kien-quoc-aulac/

---

### Chơi trên điện thoại

- Game tự chọn đồ họa nhẹ (`assets/models_lite` nén **Draco** chỉ `1.70 MB`, giảm `65.2%`), tải ưu tiên song song 6 luồng giúp vào 3D mượt trên di động trong `< 5–6 giây` (kèm tự dự phòng từng mô hình lẻ mà không rớt cả trận sang 2D). Bạn cũng có thể [mở thẳng sa bàn 2D](https://phietgemini-rgb.github.io/su-viet-kien-quoc-aulac/?map=1).
- Khi xây thành, chạm vào ô đất hoặc bấm **Sa bàn** để chọn vị trí (hiện **vòng tầm bắn 3D** cho tháp nỏ, điện chính và bẫy chông). Trong cảnh 3D, kéo một ngón có quán tính êm để di chuyển góc nhìn và chụm hai ngón để thu phóng.
- Khi xuất chiến, kéo cần tròn bên trái để di chuyển tướng và chạm vào kỹ năng để thi triển. Nút 🎯 đưa góc nhìn trở lại tướng. Cả hai chế độ hình ảnh dùng chung hồ sơ trong cùng trình duyệt.

## ✨ Điểm Mới Trên Bản V4.1 (Nén Draco · Chiến Thuật · Hiệu Ứng Nỏ Thần)

- **Tối ưu tốc độ tải & mượt điện thoại:** Nén Draco toàn bộ `36/36` mô hình `.glb` (`models_lite`: `4.89 MB → 1.70 MB`, `-65.2%`; `models`: `11.33 MB → 5.39 MB`, `-52.4%`, bảo toàn 100% node `Level_1..3` và `turret`), bổ sung `DRACOLoader.preload()` + tải ưu tiên 6 luồng + chịu lỗi riêng từng mô hình.
- **Sửa đồ họa & chữ tiếng Việt:** Bổ sung texture ván gỗ Đông Sơn cho 12 cầu trên mobile, làm sáng nền màn hình chính điện thoại để lộ rõ thành Cổ Loa, sửa triệt để lỗi tách dấu tiếng Việt trên HUD (`Bố phòng`, `Đồng minh`), làm rõ nền đếm ngược kỹ năng.
- **Chiều sâu chiến thuật & phản hồi chiến đấu:**
  - **Vòng tầm bắn 3D** khi chọn tháp nỏ, điện chính, bẫy chông hoặc ô đất phòng thủ.
  - **4 chế độ ưu tiên bắn cho từng Tháp Nỏ Liên Châu** (*Gần nhất / Máu cao / Xe & Tướng / Gần Điện*), tự lưu trong hồ sơ.
  - **Hiệu ứng Nỏ Thần nâng cấp:** Chớp sáng đầu nỏ (muzzle flash), vệt năng lượng vàng kim – ngọc bích, sóng chấn động kép, số sát thương bay trên màn hình, chớp đỏ cảnh báo khi Điện bị đánh.
  - **Âm thanh Web Audio bổ sung:** tiếng bật bẫy chông, tiếng công trình/xe công thành đổ vỡ, còi cảnh báo Điện, phản hồi chạm nút & tiếng lẫy Nỏ Thần đa tầng.

## ✨ Điểm Mới Trên Bản V4.0 (Thành Cổ Loa · Mẫu Dot)

- **Mặt bằng mặc định “Cổ Loa · Mẫu Dot”** giữ bố cục Toàn cảnh Kiến quốc ngày từ V3.1 (cùng tùy chọn **“Tự xây từ điện chính”** trước khi khởi binh).
- **Kế sách 4 cấp & Chiến dịch 7 đợt (Thử lửa):** Chọn kế sách tăng sức mạnh, giảm sát thương hoặc rút ngắn hồi chiêu sau mỗi đợt thắng; độ khó **Nhập môn**, **Giữ thành (5 đợt)** và **Thử lửa (7 đợt)**.
- **Kỹ năng & điều quân chiến thuật:**
  - `Q` phóng 12 tên • `E` hồi máu & tăng tốc đánh • `R` đặt trận Bạch Hạc (làm chậm 65%, gây sát thương trong 6 giây).
  - `1 / 2 / 3 / 4` điều quân từ doanh trại tới Bắc / Đông / Nam / Tây; `5` tập hợp về điện; thanh sinh lực đơn vị nổi trực quan (`unit-markers`).
- **Tương thích hồ sơ lưu tay V3.1** và lưu mốc tự động sau mỗi thay đổi bố phòng / kế sách.

---

## 💻 Chạy Offline Trên Máy Cá Nhân

Không mở trực tiếp `index.html` bằng giao thức `file://` vì trình duyệt chặn tải mô hình `.glb`. Hãy chạy qua máy chủ HTTP cục bộ đi kèm:

### Windows
1. Tải hoặc clone kho lưu trữ này về máy (hoặc giải nén `04_QA_BUILDS/releases/SuViet_AuLac_V4_Dot.zip`).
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

- **Pha I (Kiến Quốc Ban Ngày):** Bấm `G` hoặc bản đồ nhỏ để xem 18 vị trí trên sa bàn; dựng/nâng cấp công trình bằng **Lúa**, **Đồng**, **Gỗ**.
- **Pha II (Giữ Thành Ban Đêm):** Nhấn **`Space`** để xuất chiến. Dùng `WASD` hoặc phím mũi tên điều khiển tướng An Dương Vương (tướng tự bắn).
- **Điều quân & Kỹ năng:** `Q` / `E` / `R` (kỹ năng), `1–5` (điều quân).
- **Tiện ích HUD:** `C` bám camera theo tướng • `B` mở Binh thư • `P` tạm dừng • `M` bật/tắt âm thanh • `Esc` / `⚙️` lưu/tải tiến trình & chọn mức đồ họa (**Cao**, **Trung bình**, **Nhẹ**).

---

## 📁 Cấu Trúc Kho Lưu Trữ

### 1. Bản Chạy WebGL V4.0 (Đặt tại thư mục gốc để GitHub Pages phục vụ trực tiếp)
- `index.html`: Trang khởi chạy chính của game WebGL V4.0.
- `js/`: Mã nguồn logic trò chơi (`main.js`, `core/storage_adapter.js`, `data/aulac_config.js`, `data/dot.js`, `engine/{audio_engine,battle_engine,campaign,city_planner}.js`, `render/{asset_loader,procedural_assets,world_coloa}.js`, `ui/{command,hud_controller}.js`).
- `css/`: Giao diện HUD phong cách Đông Sơn / sơn mài (`dongson.css`, `lacquer_v3.css`, `style.css`).
- `assets/`: Tài nguyên mô hình 3D `.glb`, kết cấu, biểu tượng cho bản chạy WebGL V4.0.
- `vendor/`: Thư viện phụ thuộc (Three.js và các bộ nạp WebGL).
- `.nojekyll`: Tệp cấu hình giúp GitHub Pages phục vụ nguyên trạng toàn bộ tài nguyên tĩnh.
- `Start_SuViet_AuLac.cmd`, `Start_SuViet_AuLac.ps1`, `Start_SuViet_AuLac.sh`: Bộ khởi chạy HTTP cục bộ offline.
- `HUONG_DAN_V4.txt`, `GHI_CHU_BAN_GOC_V31.txt`: Tài liệu hướng dẫn chơi V4.0 và ghi chú bản V3.1.

### 2. Kho Dữ Liệu, Tài Sản 3D & Mã Nguồn Dự Án (5 Tầng)
- `00_STATE/`: Cấu hình dự án (`PROJECT_CONFIG.json`), bảng phân rã tác vụ (`TASK_BOARD.json`), bộ prompt điều phối, báo cáo lịch Gemini Web (`gemini_sched_*_report.json`) và nhật ký kết quả.
- `01_DATA_REFS/`: Tài liệu thiết kế kiến trúc Cổ Loa (`architecture/`), đặc tả kỹ thuật (`specs/`) và tư liệu tham khảo (`references/`).
- `02_ASSETS_3D/`: Thư viện mô hình 3D gốc & PBR (`buildings/`, `dot_pbr_v3/`, `environment/`, `units_aulac/`, `units_enemy/`, `vfx/`).
- `03_SOURCE_CODE/`: Mã nguồn phát triển theo mô-đun (`v4_dot_codex/`, `v2_base/`, `dot_v3_upgrade/`, `audio/`, `vfx/`, `ui/`, `packaging/`).
- `04_QA_BUILDS/`: Bản kiểm định chất lượng (`contact_sheets/`, `Anh_V4_Dot/`, `reports/`, `releases/SuViet_AuLac_V4_Dot.zip`).
