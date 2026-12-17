# NHIỆM VỤ CHUYỂN GIAO CHO DOT (CHATGPT): NÂNG CẤP ĐỒ HỌA 3D PBR V2 -> V3 & KIỂM ĐỊNH ĐỐI CHIẾU 1-1 — SỬ VIỆT KIẾN QUỐC (THÀNH CỔ LOA)

Bạn là Kỹ sư Đồ họa 3D Thời gian thực & Giám đốc Mỹ thuật Kỹ thuật của dự án game **Sử Việt Kiến Quốc — Chương I: Âu Lạc (Thành Cổ Loa & Nỏ Thần)** trên nền `Three.js r128` (hướng đóng gói Steam/WebGL).

Người dùng vừa nâng cấp cụm thử nghiệm **V2 PBR** (gồm 4 mô hình Pilot Blender + 19 bản đồ chất liệu PBR cho Điện An Dương Vương, Tháp Nỏ, Nhà Sàn, Tướng An Dương Vương và địa hình Cổ Loa). Nhiệm vụ của bạn (DOT trên Cloud Computer) là **tự chủ thực hiện khép kín lộ trình 5 chặng nâng cấp từ V2 lên V3**, xóa sạch phần khối dựng tay còn sót lại, hoàn thiện toàn bộ công trình – quân lính – shader nước – hiệu ứng chiến trận Nỏ Thần – giao diện Sơn Mài Thếp Vàng, chạy kiểm thử đạt `0` lỗi, xuất đủ 8 cặp ảnh so sánh `1-1` (`BEFORE` / `AFTER`) và giao trọn gói bản V3 chạy 1-Click Offline lên Google Drive.

---

## 1. NGUỒN DỮ LIỆU CLOUD & QUY TẮC PHÂN VÙNG (CHỐNG XUNG ĐỘT GEMINI WEB)

### 1.1. Nguồn đầu vào của dự án trên Google Drive
- **Thư mục gốc dự án:** `SU_VIET_KIEN_QUOC_AULAC` (Google Drive Folder ID: `1uaACiI9uQM_-UaZLxi-_xdQHyQcRA6CY`)
- **Gói game V2 PBR đầy đủ (ưu tiên giải nén làm nền V2):**
  - Đường dẫn Drive: `04_QA_BUILDS/releases/SuViet_KienQuoc_AuLac_V2_Base.zip` (Folder ID: `1gDOzvHzmAuodbJEwkbuWjtQjQ5Ih3ZCy`, `SHA-256`: `2ebac206c24f6c60dfd339b0abdc448932e7ecc9a6b0d7fbec2cf687c1a99842`, `42` tệp, `5.66 MB`)
  - *(Nếu bạn chưa nối trực tiếp Google Drive, người dùng sẽ đính kèm trực tiếp file `SuViet_KienQuoc_AuLac_V2_Base.zip` vào cuộc trò chuyện này — hãy giải nén ngay vào thư mục làm việc Linux/Cloud của bạn).*
- **Mã nguồn V2 đọc nhanh (`13` tệp):** `03_SOURCE_CODE/v2_base/` (Folder ID: `1u0BQuztDb9WbWzg31zKPagj4sBo0TloZ`) — gồm `index.html`, `css/style.css`, `assets/manifest.json` và 10 tệp `.js` trong `js/`.
- **Chuẩn mỹ thuật bắt buộc (`v2.0.0`):** `01_DATA_REFS/architecture/ASSET_STYLE_CONTRACT.json` (Folder ID: `1Pb_9knq9SCmBPw1UR5frd8rfoqZzaoot`).
- **Ảnh mẫu Concept chuẩn V2:** `01_DATA_REFS/references/AGY_CONCEPT_3D_PILOT/` (Folder ID: `1P2jXb6B3B7R2oAjg5LGtVzsQL0eLhO2M`) — gồm `pilot_palace_l3.jpg`, `pilot_hero_adv.jpg`, `pilot_tower_l3.jpg`, `agy_concepts_contact_sheet.jpg`.
- **Kịch bản Blender PBR tham chiếu cách dựng chuẩn:** `02_ASSETS_3D/reference_build_coloa_pbr_blender53.py` (Folder ID: `1VewY0do2Aot3N4cCixPbW-8xo5xlJvAg`).
- **Dữ liệu sử liệu & cân bằng tham khảo (chỉ đọc):** `01_DATA_REFS/specs/` (`aulac_lore_balance.json`, `buildings_catalog.json`, `waves_campaign_aulac.json`, `audio_sfx_spec.json`).

### 1.2. Phân vùng lưu trữ riêng cho DOT (TUYỆT ĐỐI KHÔNG ĐỤNG TỚI GEMINI WEB)
Trên dự án đang có `14` luồng Gemini Web (`PG01–PG14`) chạy định kỳ trên các thư mục cũ. Để tránh ghi đè xung đột:
- **CẤM SỬA / CẤM XÓA** mọi tệp trong `00_STATE/TASK_BOARD.json`, `01_DATA_REFS/specs/`, `02_ASSETS_3D/buildings/bld_*_l1_l3.glb`, `02_ASSETS_3D/units_aulac/`, `02_ASSETS_3D/units_enemy/` và các ảnh `PG*_*.jpg`, `VO*_*.jpg` có sẵn.
- **Toàn bộ sản phẩm V3 của DOT chỉ lưu vào 5 vùng tách biệt dưới đây:**
  1. Mô hình `.glb` PBR mới của DOT: `02_ASSETS_3D/dot_pbr_v3/`
  2. Mã nguồn V3 (HTML/CSS/JS/manifest): `03_SOURCE_CODE/dot_v3_upgrade/`
  3. Gói game hoàn chỉnh chạy 1-Click Offline: `04_QA_BUILDS/releases/SuViet_KienQuoc_AuLac_V3_DOT.zip`
  4. Bộ 8 cặp ảnh đối chiếu `1-1` & 2 Contact Sheet: `04_QA_BUILDS/contact_sheets/dot_v3_compare_1to1/`
  5. Báo cáo kiểm định `0` lỗi & bảng băm `SHA-256`: `04_QA_BUILDS/reports/DOT_V3_DELIVERY_REPORT.json`

---

## 2. RÀNG BUỘC KỸ THUẬT, HỢP ĐỒNG API `window.SVKQ` & CHUẨN MỸ THUẬT

1. **Chạy 1-Click Offline 100% (Không bundler, không ES Module, không CDN ngoài):**
   - Giữ nguyên cơ chế nạp tuần tự qua thẻ `<script>` theo mẫu IIFE `(function () { "use strict"; ... })();` trong `index.html`.
   - Giữ nguyên 3 thư viện nội bộ: `vendor/three.min.js` (`Three.js r128`), `vendor/GLTFLoader.js`, `vendor/DRACOLoader.js` kèm bộ giải mã `vendor/draco/*`. Tuyệt đối không chèn link CDN hay `import/export` ES Module.
   - Bổ sung mã nguồn mới chỉ nạp từ thư mục nội bộ `js/`, `css/`, `assets/`.

2. **Bảo toàn 100% Hợp đồng API `window.SVKQ` & DOM ID cốt lõi:**
   - Giữ nguyên toàn bộ chữ ký hàm và thuộc tính giao tiếp giữa các mô-đun để hệ thống kiểm thử và lưu hồ sơ hoạt động chính xác:
     - `SVKQ.Config`: `INITIAL_RESOURCES`, `BUILDINGS`, `UNITS_AULAC`, `ENEMIES`, `BUILD_SLOTS`, `LANE_PATHS`, `WAVES`.
     - `SVKQ.AssetLoader`: `init`, `createBuildingMesh(type, level)`, `createHeroMesh()`, `createUnitMesh(type, isEnemy)`.
     - `SVKQ.World`: `init`, `renderFrame`, `setSlotHighlight`, `setBuildingMesh`, `setWarningFlags`, `setTimePhase`, `setShadowsEnabled`, `setCameraView(tx, ty, tz, yaw, pitch, dist)`, `setAutoOrbit`, `setFollowTarget`, `getCamYaw`, `getBuildingMesh`, `getUnitsGroup`, `getVfxGroup`.
     - `SVKQ.App`: `getState`, `startNewCampaign`, `startWaveNight`.
     - `SVKQ.HUD`: `$`, `showToast`, `updateHud`, `renderBuildInspector`, `renderCodex`, `renderSaveSlots`, `updateHoverTooltip`.
   - Giữ nguyên toàn bộ DOM ID đang dùng: `#game-viewport`, `#btn-new-game`, `#btn-continue-game`, `#btn-open-codex-title`, `#hud-top`, `#hud-bottom`, `#tactical-minimap`, `#btn-start-wave`, `#btn-skill-q`, `#btn-skill-e`, `#chk-shadows`, `#rng-volume`, `#toast-banner`, `#hover-tooltip`, `#screen-title`, `#modal-save`, `#modal-codex`, `#modal-gameover`.

3. **Quy tắc khớp tên khóa `assets/manifest.json` trong `js/render/asset_loader.js`:**
   - `createBuildingMesh(type, level)` tìm trực tiếp `bld_<type>_l<level>` hoặc node con `Level_<level>` bên trong `bld_<type>`. Do đó 5 công trình mới **bắt buộc dùng đúng khóa** `bld_farm`, `bld_foundry`, `bld_barracks`, `bld_gate`, `bld_trap`, mỗi tệp `.glb` chứa đủ 3 nhóm `Level_1`, `Level_2`, `Level_3` đặt đúng tâm `(0, 0, 0)`.
   - Riêng `bld_tower.glb` phải giữ nguyên nhóm con tên chính xác **`turret`** ở từng cấp để hàm nhắm bắn trong `battle_engine.js` xoay đúng nỏ thần.
   - `createUnitMesh(type, isEnemy)` tự ghép khóa `(isEnemy ? "enemy_" : "unit_aulac_") + type`:
     - Quân Âu Lạc trong `UNITS_AULAC` bắt buộc dùng khóa: `unit_aulac_spearman`, `unit_aulac_crossbowman`, `unit_aulac_axeman`.
     - Quân Địch trong `ENEMIES` bắt buộc dùng khóa: `enemy_infantry`, `enemy_shield`, `enemy_archer`, `enemy_ram`, `enemy_boss`.

4. **Chuẩn hình học `.glb` PBR & Khử rực màu AI:**
   - Tọa độ chuẩn glTF 2.0: `+Y` hướng lên, `+Z` hướng về trước, `1 unit = 1m`, điểm tựa (`pivot`) tại tâm đáy `(0.0, min_y=0.0, 0.0)`, `0` giá trị `NaN`/`Inf`.
   - Tuyệt đối không dùng `flatShading: true` kiểu gấp giấy. Bắt buộc Smooth Normals + vát cạnh (`Bevel`) + bản đồ PBR (`<= 512×512` JPEG nén gọn trong `.glb`).
   - Phong cách thống nhất: **`Stylized PBR Painterly Realism`** (lấy cảm hứng *Age of Empires IV / Manor Lords* bản cách điệu), đồng bộ tuyệt đối với 4 mô hình Pilot V2 (`bld_palace`, `bld_tower`, `bld_house`, `char_hero_an_duong_vuong`) và bảng màu Đông Sơn:
     - Đất nện Cổ Loa: `#B99164`, `#8F6A43`
     - Gỗ lim & mái tranh: `#C89B54`, `#7D522D`, `#54361E`
     - Đồng thau Đông Sơn & rỉ xanh cổ: `#C79A3B`, `#8C6824`, `#4A7C6F`
     - Tre, lúa & tán cây tự nhiên (khử sắc xanh neon): `#5E8C3E`, `#85AD4E`, `#DFB94C`
     - Nước hào thành & sông Hoàng Giang: `#3B7A8C`, `#5EA2B0`
     - Sơn son thếp vàng Âu Lạc: `#B33228`, `#D9A738`, `#F0E2C8`
     - Giáp sắt & cờ quân địch (Triệu Đà / Tần): `#2C303A`, `#5C2A35`, `#8E95A3`
   - **Kiểm soát màu AI (Chống rực kiểu GPT Image mặc định):** Khi tạo ảnh concept hoặc texture PBR bằng công cụ tạo ảnh GPT, phải siết rõ ánh sáng trung tính, hạ độ bão hòa xanh lá/lam (`~15–20%`), không để cây xanh neon hay màu nhựa chói lóa.

---

## 3. QUY TRÌNH 5 CHẶNG NÂNG CẤP ĐỒ HỌA V2 -> V3 (TỰ CHỦ & ĐÍNH KÈM ẢNH MỖI CHẶNG)

> **Quy tắc duyệt mắt bắt buộc:** Kết thúc **mỗi chặng**, bạn phải xuất ảnh bảng kiểm định `.jpg` (`JPEG quality=95`, rộng `<= 1920 px`) và **đính kèm/hiển thị trực tiếp** hoặc ghi nhận rõ trong nhật ký trước khi đi tiếp; nếu hình khối bị lơ lửng, đen thui, lọt xuống đất hoặc sai tỷ lệ, phải tự sửa dứt điểm ngay tại chặng đó.

### Chặng 0 — Dựng môi trường & Chụp Snapshot nguyên trạng V2 (`BEFORE`)
1. Giải nén `SuViet_KienQuoc_AuLac_V2_Base.zip` sang một thư mục gốc sạch để làm bản đối chiếu V2 nguyên vẹn, và sao chép sang thư mục làm việc V3.
2. Kiểm tra môi trường Cloud Computer: `node --check`, `python3`, `blender` (nếu thiếu có thể cài đặt bản Blender Linux headless sạch hoặc chạy bộ dựng PBR `trimesh`/`gltflib` + Blender Python), `playwright` + Chromium WebGL (`--use-gl=angle --use-angle=swiftshader --enable-webgl --ignore-gpu-blocklist`).
3. Khởi động máy chủ HTTP cục bộ trên bản **V2 nguyên trạng** tại độ phân giải `1600 × 900` (`deviceScaleFactor = 1`), ẩn sạch `#toast-banner` trước khi chụp và chụp đủ **8 góc máy cố định** làm ảnh `*_1_BEFORE.jpg` (`.JPG Q95 4:4:4`):
   1. `01_Man_Hinh_Chinh_Co_Loa` — Màn hình khởi động (`phase === 'title'`).
   2. `02_Toan_Canh_Kien_Quoc_Ngay` — Sau khi dựng đủ 7 công trình (`S01: farm`, `S02: house`, `S03: barracks`, `S04: tower`, `S10: tower`, `S12: gate`, `S09: trap`) và đặt góc máy `SVKQ.World.setCameraView(0, 0, -4, 0.45, 0.72, 104)`.
   3. `03_Can_Canh_Dien_Nha_Thap_L3` — Nâng `S00`, `S02`, `S04` lên Cấp 3 và đặt góc máy `SVKQ.World.setCameraView(5, 2.5, 2, 0.56, 0.40, 35)`.
   4. `04_Cum_Kinh_Te_Ruong_Lo_Trai` — Xây thêm `foundry` tại `S05` (nâng L3 cùng `S01`, `S03`), soi cụm kinh tế – quân sự tại `SVKQ.World.setCameraView(-18, 1.5, 0, -0.45, 0.46, 38)`.
   5. `05_Cua_Ai_Cong_Thanh_Bay_Chong` — Nâng Cổng thành `S12` và Bẫy chông `S09` lên Cấp 3, soi tuyến phòng thủ phía Bắc tại `SVKQ.World.setCameraView(0, 1.8, -58, 0.38, 0.48, 36)`.
   6. `06_Ben_Thuyen_Song_Hoang_Giang` — Xây `gate` hoặc `tower` tại `S17` và soi khu bến thuyền phía Nam (`Z = +72..+96`) tại `SVKQ.World.setCameraView(0, 1.5, 80, 0.55, 0.44, 42)`.
   7. `07_Giu_Thanh_Ban_Dem_Pha_II` — Gọi `SVKQ.App.startWaveNight()`, đợi 2.4 giây cho quân địch tràn vào và đèn đuốc bật sáng tại `SVKQ.World.setCameraView(0, 0, -4, 0.45, 0.72, 104)`.
   8. `08_Chieu_No_Than_Trong_Dong_QE` — Kích hoạt đồng thời `battle.triggerSkillQ()` và `battle.triggerSkillE()`, chụp cận pha tung chiêu sau 0.45 giây tại `SVKQ.World.setCameraView(0, 2.0, -10, 0.40, 0.52, 48)`.

### Chặng 1 — Hoàn thiện đủ 14 Mô Hình 3D PBR Còn Thiếu (Xóa Sạch Phần Gấp Giấy)
1. **Bảo tồn cụm Pilot V2:** Giữ nguyên (hoặc tinh chỉnh nhẹ ánh sáng/material, cấm làm xấu) 4 mô hình đạt chuẩn sẵn có: `bld_palace.glb`, `bld_tower.glb`, `bld_house.glb`, `char_hero_an_duong_vuong.glb`.
2. **Dựng mới `14` mô hình `.glb` PBR** (sử dụng hình ảnh concept + bản đồ texture seamless `Albedo/Normal/Roughness` tự sinh với tone màu Đông Sơn dịu mắt, dựng lưới 3D chi tiết cao, bo cạnh mượt, khép kín đáy tại `y = 0`):
   - **5 công trình (mỗi tệp đủ `Level_1`, `Level_2`, `Level_3` rõ sự tiến hóa kiến trúc):**
     1. `bld_farm.glb`: L1 ruộng mạ + chòi rơm; L2 thêm guồng nước tre + bờ đắp; L3 ruộng lúa chín vàng + kho thóc mái cong + cối xay.
     2. `bld_foundry.glb`: L1 lò đất nung + bễ thổi; L2 nhà mái gỗ hở + khuôn đúc đồng + đe rèn; L3 đại xưởng luyện kim Đông Sơn có ống khói đá, vạc đồng nóng chảy phát sáng nhẹ và giá tên đồng 3 cạnh.
     3. `bld_barracks.glb`: L1 lều chỉ huy gỗ tre + giá giáo; L2 trại gỗ lợp ngói + hình nộm tập bắn + bia đồng; L3 doanh trại Cao Lỗ hoành tráng có kỳ đài, giá Nỏ Liên Châu và hàng khiên đồng.
     4. `bld_gate.glb`: L1 cổng rào gỗ nhọn chặn đường; L2 cổng thành đất nện ốp đá + chòi gác 2 bên; L3 đại cổng Cổ Loa vòm đá đồ sộ + cửa gỗ nạm đinh đồng + cầu rút & cờ Lạc Việt.
     5. `bld_trap.glb`: L1 cụm chông tre vát nhọn; L2 hố chông + chông sắt ba chạc + dây chăng; L3 trận địa cọc gỗ bịt đồng ngầm kết hợp chông thép dãy rộng.
   - **3 đơn vị quân Âu Lạc:**
     6. `unit_aulac_spearman.glb`: Chiến binh đóng khố áo giáp da/đồng, mũ lông chim Lạc, tay cầm giáo dài mũi đồng và khiên mây viền đồng.
     7. `unit_aulac_crossbowman.glb`: Xạ thủ đội khăn/mũ đồng nhẹ, vai đeo ống tên, hai tay giương Nỏ Liên Châu cổ.
     8. `unit_aulac_axeman.glb`: Chiến binh tinh nhuệ giáp đồng nặng có hoa văn mặt trời, mũ sừng/lông chim lớn, vác rìu chiến xéo Đông Sơn.
   - **5 đơn vị quân Địch & 1 Chiến thuyền cảnh quan:**
     9. `enemy_infantry.glb`: Bộ binh giáp vảy sẫm màu thép-đỏ tía, mũ trụ Tần, cầm kích/giáo dài.
     10. `enemy_shield.glb`: Lính tiên phong cầm đại thuẫn sắt hình chữ nhật cao quá vai, giáp vai dày.
     11. `enemy_archer.glb`: Cung thủ giáp da sẫm, nón sắt dẹt, vai vác bao tên và cung phản khúc.
     12. `enemy_ram.glb`: Xe công thành 4 bánh gỗ bọc sắt, mái che da chống tên và đầu húc đồng hình thú dữ treo xích.
     13. `enemy_boss.glb`: Chủ tướng Triệu Đà vóc dáng lớn hơn hẳn (`~1.4x`), áo choàng đỏ thẫm viền đồng, giáp vảy đen ánh kim, trường kiếm & chiến kỳ sau lưng.
     14. `env_warboat_coloa.glb`: Chiến thuyền mũi cong đuôi én đặc trưng khắc trên Trống đồng Ngọc Lũ, có chòi chỉ huy gỗ và tay chèo, neo tại bến sông Hoàng Giang.
3. **Cập nhật `assets/manifest.json`** (`schema_version: "3.0.0"`) ánh xạ đủ `18` khóa (`4` Pilot V2 + `14` model mới), giữ fallback `ProceduralAssets` an toàn trong `asset_loader.js` kèm `DoubleSide` hợp lý cho lá cờ/mái mỏng và độ sáng `envMapIntensity` chuẩn.
4. **Kiểm định Chặng 1:** Render ảnh Contact Sheet 4 góc nhìn (chính diện, chéo 3/4, bên hông, từ trên) của cả 14 mô hình mới trên nền xám sáng, xác nhận không lủng lưới, không bay lơ lửng, không sai trục.

### Chặng 2 — Nâng Cấp Cảnh Quan Cổ Loa, Shader Nước & Ánh Sáng 4 Thời Khắc (`js/render/world_coloa.js`)
1. **Shader Mặt Nước Tự Nhiên (Custom `THREE.ShaderMaterial` cho `Three.js r128`):**
   - Viết shader sóng nước đa tầng kết hợp `tex_water_normal.jpg`, hiệu ứng phản chiếu góc nghiêng Fresnel (ban ngày xanh ngọc – trời sáng, ban đêm phản ánh trăng và ánh đuốc vàng cam), kèm viền bọt trắng nhẹ sát mép bờ hào xoắn ốc, mố cầu và bờ sông Hoàng Giang.
2. **Địa Hình Đa Chất Liệu & Kiến Trúc Kết Nối:**
   - Nâng cấp lưới địa hình Cổ Loa với pha trộn 4 lớp màu/vân (`vertex shader` hoặc `onBeforeCompile` / splat canvas độ phân giải cao): cỏ xanh phù sa dịu mắt, đường đất đá nện nối 4 cổng từ Thành Nội ra Thành Ngoại, bùn ẩm ven hào và ô ruộng cấy quanh sông.
   - Bổ sung cầu gỗ đá bắc qua 3 vòng hào có lan can chạm gỗ, bến tàu gỗ dài tại `Z = +82..+92` kèm 2–3 chiến thuyền `env_warboat_coloa.glb` dập dềnh nhẹ theo sóng nước, cột cờ Chim Lạc Đông Sơn tung bay bằng vertex wave theo gió.
   - Rải cụm cây đa cổ thụ, lũy tre làng, lau sậy ven sông và đá ghềnh bằng `THREE.InstancedMesh` (gộp vẽ hàng loạt giữ mượt `60 FPS`), tán lá có độ chuyển động gió nhẹ tự nhiên.
3. **4 Thời Khắc Đông Sơn & Không Khí Môi Trường:**
   - Ngoài Pha Ngày và Đêm mặc định (vẫn giữ `setTimePhase(isNight)` tương thích `main.js`), bổ sung hệ preset chuyển mượt: Bình minh, Trưa nắng ấm, Hoàng hôn vàng đỏ và Đêm chiến trận trăng chàm + 24 ngọn đuốc nhấp nháy dọc cổng thành và sân Điện.
   - Thêm cột khói nhẹ bay lên từ Lò đúc đồng (nếu đã xây), đàn chim Lạc lượn cao xa trên bầu trời, đom đóm/tàn lửa bay ban đêm và lớp Vignette / Sun-rays cực dịu (không phủ đục hay làm nhòe HUD).

### Chặng 3 — Hoạt Ảnh Chiến Trận & VFX Nỏ Thần – Trống Đồng (`js/engine/battle_engine.js`)
1. **Hoạt ảnh chuyển động tự nhiên cho Tướng & Lính:**
   - Tách chuyển động từng khớp/nhóm thân (hoặc dao động nhún bước chân có chu kỳ, nghiêng người theo hướng chạy, động tác vung rìu/chọc giáo/giật nỏ, giật lùi nhẹ khi trúng đòn kèm chớp sáng `hit flash` trong `0.12s`).
   - Công trình khi bị đánh có rung lắc nhẹ, dưới `40% HP` tự bốc khói đen báo nguy hiểm; khi mới xây hoặc nâng cấp có cột bụi đất + tia sáng vàng nâng tầng.
2. **VFX Đòn Đánh & 2 Kỹ Năng Biểu Tượng:**
   - Mũi tên đồng bay theo quỹ đạo parabol hơi cong có vệt sáng (`trail`), ban đêm biến thành mũi tên cháy cam rực chiếu sáng thoáng qua dọc đường bay.
   - **`[Q] Mưa Nỏ Thần`:** Vòng hào quang Kim Quy vàng kim dưới chân An Dương Vương, phóng loạt 12 tia Nỏ Thần bay vồng lên rồi lao xuống tạo sóng xung kích 3D, cột sáng đồng vàng và tàn lửa khi chạm đất, kèm rung nhẹ camera cực tinh tế (`camera shake` tự hồi về tâm).
   - **`[E] Trống Đồng Ngọc Lũ`:** Chiếu xuống mặt đất một đĩa hoa văn Trống Đồng 3D (mặt trời 12 tia & chim Lạc) phát sáng xoay tròn, tỏa vòng sóng hồi máu lục bảo – vàng kim nối lên các đồng minh xung quanh.

### Chặng 4 — Giao Diện HUD Sơn Mài Thếp Vàng Chuẩn Steam (`index.html`, `css/style.css`, `js/ui/hud_controller.js`)
1. **Thẩm mỹ Sơn Mài Đỏ Son — Gỗ Mun — Đồng Thau:**
   - Thiết kế lại khung HUD theo chất liệu sơn mài tối sang trọng, viền kim loại đồng chạm khắc họa tiết hoa văn hình học Đông Sơn bằng SVG sắc nét (không dùng ảnh ngoài, không che quá 18% diện tích chơi 3D).
   - Tạo sẵn bộ ảnh biểu tượng nhỏ gọn (`assets/icons/*.jpg` `128×128`) render từ chính các mô hình `.glb` V3 cho 8 công trình trong bảng xây dựng và Bách Khoa Cổ Loa.
   - Nâng cấp `#tactical-minimap` hiển thị sắc nét hơn mặt bằng 3 vòng xoắn ốc, sông Hoàng Giang, hướng mũi tên giặc kéo tới và chấm nhấp nháy vị trí Tướng / công trình đang bị tấn công.
2. **Tiện ích người chơi & Khử mùi web:**
   - Bổ sung trên thanh công cụ trên cùng các nút tiện ích mượt mà (vẫn giữ nguyên các ID nút cũ): chọn nhanh góc máy (`Toàn cảnh` / `Cận thành` / `Bám tướng`) và chuyển mức đồ họa (`Cao` / `Trung bình` / `Nhẹ`).
   - Cập nhật dòng chân trang màn hình tiêu đề từ `V1.0` sang `Phiên bản V3.0 • 3D PBR Đông Sơn • Chạy Offline & Sẵn Sàng Steam`.
   - Kiểm tra đáp ứng giao diện ở cả `1600×900`, `1280×720` và không cho phép bôi đen chữ hay hiện menu chuột phải trình duyệt.

### Chặng 5 — Kiểm Thử Tự Động `0` Lỗi, Xuất 8 Cặp So Sánh `1-1` & Đóng Gói Bàn Giao
1. **Kiểm tra cú pháp tĩnh:** Chạy `node --check` trên **100%** các tệp `.js` trong `js/` — bắt buộc `0` lỗi.
2. **Kiểm thử tự động trên Chromium WebGL Headless (`1600×900`, `SwiftShader/ANGLE`):**
   - Xác nhận `console.error = 0`, `pageerror = 0`, HTTP `status >= 400 = 0`, không dùng bất kỳ request CDN ngoài nào (`100% localhost`).
   - Kiểm tra kích thước thực tế tất cả `.glb` đã tải thành công qua `SVKQ.AssetLoader` (không rơi về fallback cho 18 hạng mục chính).
   - Chạy lại chính xác **8 góc máy cố định** giống hệt Chặng 0 (ẩn `#toast-banner`), lưu thành `*_2_AFTER.jpg` (`.JPG Q95 4:4:4`, đúng `1600×900 px`, `0.0 px` lệch khung).
   - Xuất đủ **8 cặp ảnh tách rời liền kề** (`01_..._1_BEFORE.jpg`, `01_..._2_AFTER.jpg`, ..., `08_..._1_BEFORE.jpg`, `08_..._2_AFTER.jpg`) và ghép **2 tấm Contact Sheet tổng hợp** rộng `1920 px`:
     - `00_CONTACT_SHEET_COMPARE_1_TO_4.jpg`
     - `00_CONTACT_SHEET_COMPARE_5_TO_8.jpg`
     (Ghi nhãn rõ từng hàng `TRƯỚC (V2)` — `SAU (V3)`, đặt dải tiêu đề tách biệt không đè lên HUD game).
3. **Đóng gói & Lưu sản phẩm vào đúng phân vùng Drive của DOT:**
   - Nén toàn bộ thư mục game V3 (sạch rác, đủ 1-Click Offline + `Start_SuViet_AuLac.cmd` nếu giữ hoặc hướng dẫn mở qua HTTP local) thành `SuViet_KienQuoc_AuLac_V3_DOT.zip` và lưu vào `04_QA_BUILDS/releases/SuViet_KienQuoc_AuLac_V3_DOT.zip`.
   - Đẩy bộ mã nguồn V3 vào `03_SOURCE_CODE/dot_v3_upgrade/`.
   - Đẩy 18 mô hình `.glb` + script dựng của DOT vào `02_ASSETS_3D/dot_pbr_v3/`.
   - Đẩy 16 ảnh `1-1` + 2 Contact Sheet vào `04_QA_BUILDS/contact_sheets/dot_v3_compare_1to1/`.
   - Xuất báo cáo JSON kiểm định tại `04_QA_BUILDS/reports/DOT_V3_DELIVERY_REPORT.json` gồm: danh sách toàn bộ file `.glb` (số tris, kích thước MB), kết quả `node --check`, log console `0` lỗi, đường dẫn toàn bộ sản phẩm và mã `SHA-256` của `SuViet_KienQuoc_AuLac_V3_DOT.zip`.
4. **Trình bày bàn giao cuối phiên:** Đính kèm/hiển thị trực tiếp `00_CONTACT_SHEET_COMPARE_1_TO_4.jpg`, `00_CONTACT_SHEET_COMPARE_5_TO_8.jpg` và ảnh cận cảnh đẹp nhất ngay trong câu trả lời cuối cùng để người dùng duyệt trực quan.
