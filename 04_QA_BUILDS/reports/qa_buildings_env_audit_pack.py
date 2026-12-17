#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PG30 — Bộ kiểm định tự động 30 asset nhóm PG (qa_buildings_env_audit_pack.py)
Dự án: Sử Việt Kiến Quốc — Chương I: Âu Lạc (SU_VIET_KIEN_QUOC_AULAC)
Tiêu chuẩn: ASSET_STYLE_CONTRACT.json v2.0.0 (Stylized PBR Painterly Realism)

Tính năng kiểm định không phụ thuộc thư viện ngoài (thuần Python 3 Standard Library):
  1. Kiểm định nhị phân glTF 2.0 (.glb): magic/header/chunks, ngân sách tam giác & draw calls,
     dung lượng MB, pivot đáy (0.0, min_y=0.0, 0.0), 0 NaN/Inf trên POSITION/NORMAL/TEXCOORD_0,
     độ dài pháp tuyến đơn vị, cây node bắt buộc (Level_1..Level_3, turret), và tuân thủ PBR v2.0
     (embedded textures <= 512px, normal/ORM/emissive maps).
  2. Kiểm định đặc tả JSON (PG01..PG04, PG27, PG28): UTF-8 sạch 0 ký tự lỗi (\ufffd), 0 BOM,
     cú pháp JSON hợp lệ, 0 chuỗi rút gọn/placeholder (TODO, TBD, FIXME, ...).
  3. Kiểm định ảnh kiểm định QA (.jpg): chuẩn JPEG SOI/EOI, độ phân giải <= 1600px, SHA-256.
  4. Xuất báo cáo tổng hợp JSON & Markdown kèm mã lỗi chi tiết cho Pha 1 & Pha 2.

Cách sử dụng:
  python3 qa_buildings_env_audit_pack.py --root /path/to/SU_VIET_KIEN_QUOC_AULAC
  python3 qa_buildings_env_audit_pack.py --root . --task PG16 --out-json pg16_audit.json
  python3 qa_buildings_env_audit_pack.py --file path/to/bld_dyke_sluice.glb --category buildings
"""

import argparse
import datetime
import hashlib
import json
import math
import os
import re
import struct
import sys
from typing import Any, Dict, List, Optional, Tuple


# ---------------------------------------------------------------------------
# 1. CẤU HÌNH NGÂN SÁCH MẶC ĐỊNH THEO ASSET_STYLE_CONTRACT.json v2.0.0
# ---------------------------------------------------------------------------
DEFAULT_BUDGETS: Dict[str, Dict[str, Any]] = {
    "buildings": {
        "tris_min": 400,
        "tris_max": 3500,
        "max_draw_calls": 4,
        "max_mb": 1.5,
        "max_tex_px": 512,
    },
    "units_and_heroes": {
        "tris_min": 250,
        "tris_max": 1200,
        "max_draw_calls": 3,
        "max_mb": 0.6,
        "max_tex_px": 512,
    },
    "environment_and_vfx": {
        "tris_min": 150,
        "tris_max": 1500,
        "max_draw_calls": 3,
        "max_mb": 1.0,
        "max_tex_px": 512,
    },
    "terrain": {
        "tris_min": 150,
        "tris_max": 12000,
        "max_draw_calls": 4,
        "max_mb": 2.5,
        "max_tex_px": 1024,
    },
}

# Danh mục đầy đủ 29 nhiệm vụ đầu ra PG01..PG29 (và PG30 tự kiểm định)
PG_ASSET_MANIFEST: List[Dict[str, Any]] = [
    {
        "task_id": "PG01",
        "title": "Lore Cổ Loa, sử liệu & bảng chỉ số cân bằng Âu Lạc",
        "lane": "DATA_SPEC",
        "category": "data_spec",
        "files": [
            {"path": "01_DATA_REFS/specs/aulac_lore_balance.json", "kind": "json"},
        ],
    },
    {
        "task_id": "PG02",
        "title": "Danh mục 10 công trình Âu Lạc 3 cấp L1-L3",
        "lane": "DATA_SPEC",
        "category": "data_spec",
        "files": [
            {"path": "01_DATA_REFS/specs/buildings_catalog.json", "kind": "json"},
        ],
    },
    {
        "task_id": "PG03",
        "title": "Kịch bản 6 đợt quân Tần/Triệu Đà & lộ trình sông/bộ",
        "lane": "DATA_SPEC",
        "category": "data_spec",
        "files": [
            {"path": "01_DATA_REFS/specs/waves_campaign_aulac.json", "kind": "json"},
        ],
    },
    {
        "task_id": "PG04",
        "title": "Đặc tả âm thanh trống đồng, ngũ cung & nỏ thần",
        "lane": "DATA_SPEC",
        "category": "data_spec",
        "files": [
            {"path": "01_DATA_REFS/specs/audio_sfx_spec.json", "kind": "json"},
        ],
    },
    {
        "task_id": "PG05",
        "title": "Mô hình 3D Điện An Dương Vương (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_palace_l1_l3.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG05_palace_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG06",
        "title": "Mô hình 3D Nhà sàn dân Âu Lạc (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_house_l1_l3.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG06_house_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG07",
        "title": "Mô hình 3D Ruộng lúa & kho thóc (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_rice_farm_l1_l3.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG07_farm_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG08",
        "title": "Mô hình 3D Lò đúc đồng Đông Sơn (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_bronze_foundry_l1_l3.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG08_foundry_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG09",
        "title": "Mô hình 3D Bến thuyền sông Hoàng Giang (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_river_dock_l1_l3.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG09_dock_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG10",
        "title": "Mô hình 3D Chợ bến giao thương (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_market_l1_l3.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG10_market_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG11",
        "title": "Mô hình 3D Doanh trại & trường bắn Cao Lỗ (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_barracks_l1_l3.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG11_barracks_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG12",
        "title": "Mô hình 3D Module tường đất Cổ Loa & lũy tre",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_wall_straight_corner.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG12_wall_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG13",
        "title": "Mô hình 3D Cổng thành & cầu rút (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_gatehouse_l1_l3.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG13_gate_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG14",
        "title": "Mô hình 3D Tháp Nỏ Liên Châu Cao Lỗ (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3", "turret"],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_crossbow_tower_l1_l3.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG14_tower_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG15",
        "title": "Mô hình 3D Vọng lâu trống đồng & đèn hiệu",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_watchtower_bell.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG15_watchtower_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG16",
        "title": "Mô hình 3D Đê trị thủy & cống hào nước",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_dyke_sluice.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG16_dyke_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG17",
        "title": "Mô hình 3D Bẫy chông tre & cọc gỗ ngầm",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_trap_stakes_caltrops.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG17_traps_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG18",
        "title": "Mô hình 3D Cầu gỗ & cầu đá nối 3 vòng thành",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_bridge_wooden_stone.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG18_bridge_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG19",
        "title": "Mô hình 3D Kỳ đài Trống Đồng Ngọc Lũ Hero",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_shrine_bronze_drum.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG19_shrine_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG20",
        "title": "Mô hình 3D Xưởng chế tạo tên đồng 3 cạnh",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/buildings/bld_armory_siege_workshop.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG20_armory_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG21",
        "title": "Mô hình 3D Lũy tre làng 3 biến thể",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/environment/env_bamboo_groves.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG21_bamboo_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG22",
        "title": "Mô hình 3D Cây đa, cây gạo, lau sậy ven sông",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/environment/env_banyan_ancient_trees.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG22_trees_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG23",
        "title": "Mô hình 3D Đá ghềnh & kè bờ sông Hoàng Giang",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/environment/env_river_rocks_cliffs.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG23_rocks_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG24",
        "title": "Mô hình 3D Thuyền nan & bè tre dân sự",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/environment/env_wooden_boats_civil.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG24_boats_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG25",
        "title": "Mô hình 3D Đạo cụ làng cổ & đèn đuốc ban đêm",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/environment/env_village_props.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG25_props_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG26",
        "title": "Mô hình 3D Cờ phướn Chim Lạc Đông Sơn",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/environment/env_banner_flags_aulac.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG26_flags_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG27",
        "title": "Địa hình 3D & tọa độ 3 vòng thành Cổ Loa",
        "lane": "ASSET_ENV_QA",
        "category": "terrain",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/environment/env_coloa_terrain_layout.json", "kind": "json"},
            {"path": "02_ASSETS_3D/environment/env_coloa_heightmap.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG27_terrain_qa.jpg", "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG28",
        "title": "Preset ánh sáng 4 thời khắc Đông Sơn",
        "lane": "ASSET_ENV_QA",
        "category": "data_spec",
        "files": [
            {"path": "02_ASSETS_3D/environment/env_sky_lighting_presets.json", "kind": "json"},
        ],
    },
    {
        "task_id": "PG29",
        "title": "Mô hình 3D Mũi tên đồng 3 cạnh, loạt Nỏ Thần & sóng nước",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "required_nodes": [],
        "files": [
            {"path": "02_ASSETS_3D/vfx/vfx_projectiles_traps.glb", "kind": "glb"},
            {"path": "04_QA_BUILDS/contact_sheets/PG29_vfx_qa.jpg", "kind": "jpg"},
        ],
    },
]

# Các mẫu placeholder/rút gọn bị cấm trong đặc tả JSON
FORBIDDEN_PLACEHOLDER_PATTERNS = [
    re.compile(r"\bTODO\b"),
    re.compile(r"\bFIXME\b"),
    re.compile(r"\bTBD\b"),
    re.compile(r"\[Insert\s+[^\]]+\]", re.IGNORECASE),
    re.compile(r'"\.\.\."'),
]

# Bảng ánh xạ componentType glTF -> (struct format, byte size)
GLTF_COMP_TYPES: Dict[int, Tuple[str, int]] = {
    5120: ("b", 1),  # BYTE
    5121: ("B", 1),  # UNSIGNED_BYTE
    5122: ("h", 2),  # SHORT
    5123: ("H", 2),  # UNSIGNED_SHORT
    5125: ("I", 4),  # UNSIGNED_INT
    5126: ("f", 4),  # FLOAT
}

GLTF_TYPE_COUNTS: Dict[str, int] = {
    "SCALAR": 1,
    "VEC2": 2,
    "VEC3": 3,
    "VEC4": 4,
    "MAT2": 4,
    "MAT3": 9,
    "MAT4": 16,
}


# ---------------------------------------------------------------------------
# 2. TIỆN ÍCH CHUNG (HASH, ĐỌC KÍCH THƯỚC PNG/JPEG KHÔNG CẦN PIL)
# ---------------------------------------------------------------------------
def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def parse_png_dimensions(raw: bytes) -> Optional[Tuple[int, int]]:
    if len(raw) >= 24 and raw[:8] == b"\x89PNG\r\n\x1a\n" and raw[12:16] == b"IHDR":
        w, h = struct.unpack(">II", raw[16:24])
        return int(w), int(h)
    return None


def parse_jpeg_dimensions(raw: bytes) -> Optional[Tuple[int, int]]:
    if len(raw) < 4 or raw[:2] != b"\xff\xd8":
        return None
    i = 2
    n = len(raw)
    sof_markers = {
        0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7,
        0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF,
    }
    while i < n:
        if raw[i] != 0xFF:
            i += 1
            continue
        while i < n and raw[i] == 0xFF:
            i += 1
        if i >= n:
            break
        marker = raw[i]
        i += 1
        if marker in (0xD8, 0xD9, 0x01) or (0xD0 <= marker <= 0xD7):
            continue
        if i + 2 > n:
            break
        seg_len = struct.unpack(">H", raw[i:i + 2])[0]
        if seg_len < 2 or i + seg_len > n:
            break
        if marker in sof_markers and seg_len >= 7:
            h, w = struct.unpack(">HH", raw[i + 3:i + 7])
            return int(w), int(h)
        i += seg_len
    return None


def load_style_contract_budgets(contract_path: Optional[str]) -> Dict[str, Dict[str, Any]]:
    budgets = {k: dict(v) for k, v in DEFAULT_BUDGETS.items()}
    if not contract_path or not os.path.isfile(contract_path):
        return budgets
    try:
        with open(contract_path, "r", encoding="utf-8") as f:
            sc = json.load(f)
        pb = sc.get("glb_geometry_rules", {}).get("poly_budgets", {})
        for key in ("buildings", "units_and_heroes", "environment_and_vfx"):
            if key in pb and isinstance(pb[key], dict):
                budgets[key].update(pb[key])
    except Exception:
        pass
    return budgets


# ---------------------------------------------------------------------------
# 3. KIỂM ĐỊNH TỆP JSON (UTF-8 SẠCH, 0 LỖI CÚ PHÁP, 0 PLACEHOLDER)
# ---------------------------------------------------------------------------
def audit_json_file(path: str) -> Dict[str, Any]:
    res: Dict[str, Any] = {
        "file": path,
        "kind": "json",
        "exists": os.path.isfile(path),
        "status": "PASS",
        "errors": [],
        "warnings": [],
        "metrics": {},
    }
    if not res["exists"]:
        res["status"] = "MISSING"
        res["errors"].append("File không tồn tại trên đĩa.")
        return res

    size = os.path.getsize(path)
    res["metrics"]["size_bytes"] = size
    res["metrics"]["sha256"] = sha256_file(path)

    with open(path, "rb") as f:
        raw = f.read()

    if raw.startswith(b"\xef\xbb\xbf"):
        res["warnings"].append("Phát hiện UTF-8 BOM ở đầu tệp; khuyến nghị UTF-8 không BOM.")

    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        res["status"] = "FAIL"
        res["errors"].append(f"Lỗi mã hóa UTF-8: {exc}")
        return res

    bad_utf8_count = text.count("\ufffd")
    res["metrics"]["utf8_replacement_chars"] = bad_utf8_count
    if bad_utf8_count > 0:
        res["status"] = "FAIL"
        res["errors"].append(f"Phát hiện {bad_utf8_count} ký tự lỗi UTF-8 (U+FFFD).")

    for pat in FORBIDDEN_PLACEHOLDER_PATTERNS:
        m = pat.search(text)
        if m:
            res["status"] = "FAIL"
            res["errors"].append(f"Phát hiện chuỗi placeholder/rút gọn bị cấm: {m.group(0)!r}")

    try:
        obj = json.loads(text)
    except json.JSONDecodeError as exc:
        res["status"] = "FAIL"
        res["errors"].append(f"Lỗi cú pháp JSON: {exc}")
        return res

    if isinstance(obj, dict):
        res["metrics"]["top_level_keys"] = len(obj.keys())
        if len(obj.keys()) == 0:
            res["status"] = "FAIL"
            res["errors"].append("Đối tượng JSON gốc rỗng.")
    elif isinstance(obj, list):
        res["metrics"]["top_level_items"] = len(obj)
        if len(obj) == 0:
            res["status"] = "FAIL"
            res["errors"].append("Mảng JSON gốc rỗng.")
    else:
        res["status"] = "FAIL"
        res["errors"].append("JSON gốc phải là object hoặc array.")

    return res


# ---------------------------------------------------------------------------
# 4. KIỂM ĐỊNH ẢNH QA CONTACT SHEET (.jpg — JPEG Q95 <= 1600px)
# ---------------------------------------------------------------------------
def audit_jpg_file(path: str, max_px: int = 1600) -> Dict[str, Any]:
    res: Dict[str, Any] = {
        "file": path,
        "kind": "jpg",
        "exists": os.path.isfile(path),
        "status": "PASS",
        "errors": [],
        "warnings": [],
        "metrics": {},
    }
    if not res["exists"]:
        res["status"] = "MISSING"
        res["errors"].append("Ảnh kiểm định QA không tồn tại trên đĩa.")
        return res

    size = os.path.getsize(path)
    res["metrics"]["size_bytes"] = size
    res["metrics"]["sha256"] = sha256_file(path)

    with open(path, "rb") as f:
        raw = f.read()

    if not (raw[:2] == b"\xff\xd8" and raw[-2:] == b"\xff\xd9"):
        res["status"] = "FAIL"
        res["errors"].append("Không đúng định dạng nhị phân JPEG chuẩn (thiếu SOI/EOI).")
        return res

    dims = parse_jpeg_dimensions(raw)
    if dims is None:
        res["status"] = "FAIL"
        res["errors"].append("Không đọc được kích thước pixel từ header SOF của JPEG.")
        return res

    w, h = dims
    res["metrics"]["width_px"] = w
    res["metrics"]["height_px"] = h
    if max(w, h) > max_px:
        res["status"] = "FAIL"
        res["errors"].append(f"Kích thước ảnh {w}x{h}px vượt quá trần {max_px}px.")
    if min(w, h) < 400:
        res["warnings"].append(f"Kích thước ảnh {w}x{h}px khá nhỏ cho contact sheet đa góc.")

    return res


# ---------------------------------------------------------------------------
# 5. KIỂM ĐỊNH MÔ HÌNH 3D glTF 2.0 BINARY (.glb)
# ---------------------------------------------------------------------------
def read_accessor_values(gltf: Dict[str, Any], bin_data: bytes, acc_idx: int) -> Tuple[List[Tuple[float, ...]], str]:
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    comp_fmt, comp_size = GLTF_COMP_TYPES[acc["componentType"]]
    n_comp = GLTF_TYPE_COUNTS[acc["type"]]
    count = int(acc["count"])
    offset = int(bv.get("byteOffset", 0)) + int(acc.get("byteOffset", 0))
    elem_size = comp_size * n_comp
    stride = int(bv.get("byteStride", elem_size))
    fmt = "<" + (comp_fmt * n_comp)

    out: List[Tuple[float, ...]] = []
    for i in range(count):
        pos = offset + i * stride
        vals = struct.unpack_from(fmt, bin_data, pos)
        out.append(vals)
    return out, acc["type"]


def audit_glb_file(
    path: str,
    category: str = "buildings",
    required_nodes: Optional[List[str]] = None,
    budgets: Optional[Dict[str, Dict[str, Any]]] = None,
    pivot_y_tol: float = 0.025,
    pivot_xz_tol: float = 0.25,
) -> Dict[str, Any]:
    budgets = budgets or DEFAULT_BUDGETS
    budget = budgets.get(category, budgets["buildings"])
    required_nodes = required_nodes or []

    res: Dict[str, Any] = {
        "file": path,
        "kind": "glb",
        "category": category,
        "exists": os.path.isfile(path),
        "status": "PASS",
        "errors": [],
        "warnings": [],
        "metrics": {},
    }
    if not res["exists"]:
        res["status"] = "MISSING"
        res["errors"].append("Tệp .glb không tồn tại trên đĩa.")
        return res

    size = os.path.getsize(path)
    size_mb = size / (1024.0 * 1024.0)
    res["metrics"]["size_bytes"] = size
    res["metrics"]["size_mb"] = round(size_mb, 4)
    res["metrics"]["sha256"] = sha256_file(path)

    if size_mb > float(budget["max_mb"]):
        res["status"] = "FAIL"
        res["errors"].append(
            f"Dung lượng {size_mb:.3f} MB vượt ngưỡng {budget['max_mb']} MB cho nhóm {category}."
        )

    with open(path, "rb") as f:
        raw = f.read()

    if len(raw) < 28:
        res["status"] = "FAIL"
        res["errors"].append("Tệp .glb quá ngắn, không đủ header glTF 2.0.")
        return res

    magic, version, declared_len = struct.unpack_from("<III", raw, 0)
    if magic != 0x46546C67:
        res["status"] = "FAIL"
        res["errors"].append(f"Sai magic header glTF: 0x{magic:08X}.")
        return res
    if version != 2:
        res["status"] = "FAIL"
        res["errors"].append(f"Phiên bản glTF không phải 2.0 (nhận {version}).")
        return res
    if declared_len != len(raw):
        res["status"] = "FAIL"
        res["errors"].append(f"Độ dài khai báo ({declared_len}) khác kích thước thực ({len(raw)}).")
        return res

    # Phân tích JSON chunk và BIN chunk
    j_len, j_type = struct.unpack_from("<II", raw, 12)
    if j_type != 0x4E4F534A:
        res["status"] = "FAIL"
        res["errors"].append("Chunk đầu tiên không phải JSON (0x4E4F534A).")
        return res

    try:
        gltf = json.loads(raw[20:20 + j_len].decode("utf-8"))
    except Exception as exc:
        res["status"] = "FAIL"
        res["errors"].append(f"Không giải mã được JSON chunk của glTF: {exc}")
        return res

    bin_offset = 20 + j_len
    bin_data = b""
    if bin_offset + 8 <= len(raw):
        b_len, b_type = struct.unpack_from("<II", raw, bin_offset)
        if b_type == 0x004E4942:
            bin_data = raw[bin_offset + 8:bin_offset + 8 + b_len]

    nodes = gltf.get("nodes", [])
    node_names = [n.get("name", "") for n in nodes]
    res["metrics"]["node_names"] = node_names

    # Kiểm tra node bắt buộc (không phân biệt hoa/thường với turret)
    lower_nodes = {n.lower() for n in node_names}
    missing_nodes = []
    for req in required_nodes:
        if req not in node_names and req.lower() not in lower_nodes:
            missing_nodes.append(req)
    if missing_nodes:
        res["status"] = "FAIL"
        res["errors"].append(f"Thiếu node bắt buộc trong cây glTF: {missing_nodes}")

    # Duyệt toàn bộ mesh & primitive
    meshes = gltf.get("meshes", [])
    total_tris = 0
    total_verts = 0
    draw_calls = 0
    nan_inf_count = 0
    bad_normal_count = 0
    global_min = [math.inf, math.inf, math.inf]
    global_max = [-math.inf, -math.inf, -math.inf]
    has_uv = False

    for m in meshes:
        for prim in m.get("primitives", []):
            draw_calls += 1
            attrs = prim.get("attributes", {})
            pos_idx = attrs.get("POSITION")
            nrm_idx = attrs.get("NORMAL")
            uv_idx = attrs.get("TEXCOORD_0")
            ind_idx = prim.get("indices")

            if pos_idx is None:
                res["status"] = "FAIL"
                res["errors"].append(f"Primitive trong mesh {m.get('name')} thiếu POSITION.")
                continue

            pos_vals, _ = read_accessor_values(gltf, bin_data, pos_idx)
            total_verts += len(pos_vals)
            for v in pos_vals:
                for k in range(3):
                    val = float(v[k])
                    if not math.isfinite(val):
                        nan_inf_count += 1
                    else:
                        if val < global_min[k]:
                            global_min[k] = val
                        if val > global_max[k]:
                            global_max[k] = val

            if nrm_idx is not None:
                nrm_vals, _ = read_accessor_values(gltf, bin_data, nrm_idx)
                for n in nrm_vals:
                    if not all(math.isfinite(float(c)) for c in n):
                        nan_inf_count += 1
                    else:
                        ln = math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2])
                        if ln < 0.90 or ln > 1.10:
                            bad_normal_count += 1
            else:
                res["warnings"].append(f"Mesh {m.get('name')} không có NORMAL tường minh.")

            if uv_idx is not None:
                has_uv = True
                uv_vals, _ = read_accessor_values(gltf, bin_data, uv_idx)
                for uv in uv_vals:
                    if not (math.isfinite(float(uv[0])) and math.isfinite(float(uv[1]))):
                        nan_inf_count += 1

            mode = prim.get("mode", 4)
            if mode == 4:  # TRIANGLES
                if ind_idx is not None:
                    icount = int(gltf["accessors"][ind_idx]["count"])
                    total_tris += icount // 3
                else:
                    total_tris += len(pos_vals) // 3

    res["metrics"]["total_tris"] = total_tris
    res["metrics"]["total_verts"] = total_verts
    res["metrics"]["draw_calls"] = draw_calls
    res["metrics"]["nan_inf_count"] = nan_inf_count
    res["metrics"]["non_unit_normals"] = bad_normal_count

    if nan_inf_count > 0:
        res["status"] = "FAIL"
        res["errors"].append(f"Phát hiện {nan_inf_count} giá trị NaN/Inf trong dữ liệu đỉnh.")

    if bad_normal_count > 0:
        res["warnings"].append(f"Có {bad_normal_count} pháp tuyến chưa chuẩn hóa đơn vị.")

    # Kiểm tra ngân sách đa giác và draw calls
    if total_tris < int(budget["tris_min"]) or total_tris > int(budget["tris_max"]):
        res["status"] = "FAIL"
        res["errors"].append(
            f"Số tam giác {total_tris} nằm ngoài ngân sách [{budget['tris_min']}, {budget['tris_max']}] cho {category}."
        )

    if draw_calls > int(budget["max_draw_calls"]):
        res["status"] = "FAIL"
        res["errors"].append(
            f"Số draw calls {draw_calls} vượt giới hạn {budget['max_draw_calls']} cho {category}."
        )

    # Kiểm tra pivot đáy (0.0, min_y=0.0, 0.0)
    if all(math.isfinite(x) for x in global_min + global_max):
        res["metrics"]["bbox_min"] = [round(x, 4) for x in global_min]
        res["metrics"]["bbox_max"] = [round(x, 4) for x in global_max]
        cx = 0.5 * (global_min[0] + global_max[0])
        cz = 0.5 * (global_min[2] + global_max[2])
        res["metrics"]["pivot_offset_xz"] = [round(cx, 4), round(cz, 4)]
        if category != "terrain":
            if abs(global_min[1]) > pivot_y_tol:
                res["status"] = "FAIL"
                res["errors"].append(
                    f"Pivot đáy min_y={global_min[1]:.4f}m lệch khỏi 0.000m (ngưỡng ±{pivot_y_tol}m)."
                )
            if abs(cx) > pivot_xz_tol or abs(cz) > pivot_xz_tol:
                res["warnings"].append(
                    f"Tâm ngang XZ=({cx:.3f}, {cz:.3f})m hơi lệch khỏi (0.0, 0.0)."
                )

    # Kiểm tra vật liệu & bản đồ PBR v2.0 (<= 512px)
    materials = gltf.get("materials", [])
    images = gltf.get("images", [])
    res["metrics"]["materials_count"] = len(materials)
    res["metrics"]["embedded_images_count"] = len(images)
    res["metrics"]["has_texcoord_0"] = has_uv

    pbr_maps_found: List[str] = []
    for mat in materials:
        pbr = mat.get("pbrMetallicRoughness", {})
        if "baseColorTexture" in pbr:
            pbr_maps_found.append("baseColorTexture")
        if "metallicRoughnessTexture" in pbr:
            pbr_maps_found.append("metallicRoughnessTexture")
        if "normalTexture" in mat:
            pbr_maps_found.append("normalTexture")
        if "occlusionTexture" in mat:
            pbr_maps_found.append("occlusionTexture")
        if "emissiveTexture" in mat:
            pbr_maps_found.append("emissiveTexture")
    res["metrics"]["pbr_maps"] = sorted(set(pbr_maps_found))

    if len(images) == 0:
        res["warnings"].append(
            "UPGRADE_RECOMMENDED_V2: Mô hình chưa nhúng texture PBR (dạng màu phẳng v1.0); ưu tiên nâng cấp Stylized PBR v2.0 ở Pha 2."
        )
    else:
        img_sizes = []
        max_tex_px = int(budget.get("max_tex_px", 512))
        for im in images:
            if "bufferView" in im:
                bv = gltf["bufferViews"][im["bufferView"]]
                off = int(bv.get("byteOffset", 0))
                ln = int(bv["byteLength"])
                img_bytes = bin_data[off:off + ln]
                dims = parse_png_dimensions(img_bytes) or parse_jpeg_dimensions(img_bytes)
                if dims:
                    img_sizes.append(list(dims))
                    if max(dims) > max_tex_px:
                        res["warnings"].append(
                            f"Texture nhúng {dims[0]}x{dims[1]}px lớn hơn khuyến nghị {max_tex_px}px."
                        )
        res["metrics"]["embedded_image_dimensions"] = img_sizes

    return res


# ---------------------------------------------------------------------------
# 6. ĐIỀU PHỐI KIỂM ĐỊNH TOÀN BỘ 30 ASSET NHÓM PG
# ---------------------------------------------------------------------------
def run_full_audit(
    root_dir: str,
    contract_path: Optional[str] = None,
    only_task: Optional[str] = None,
) -> Dict[str, Any]:
    budgets = load_style_contract_budgets(contract_path)
    results_by_task: List[Dict[str, Any]] = []

    counts = {"PASS": 0, "FAIL": 0, "MISSING": 0, "UPGRADE_V2_RECOMMENDED": 0}

    for entry in PG_ASSET_MANIFEST:
        tid = entry["task_id"]
        if only_task and tid.upper() != only_task.upper():
            continue

        task_report: Dict[str, Any] = {
            "task_id": tid,
            "title": entry["title"],
            "lane": entry["lane"],
            "category": entry["category"],
            "status": "PASS",
            "file_audits": [],
        }

        for fspec in entry["files"]:
            full_path = os.path.join(root_dir, fspec["path"])
            kind = fspec["kind"]
            if kind == "json":
                fa = audit_json_file(full_path)
            elif kind == "jpg":
                fa = audit_jpg_file(full_path)
            elif kind == "glb":
                fa = audit_glb_file(
                    full_path,
                    category=entry["category"],
                    required_nodes=entry.get("required_nodes", []),
                    budgets=budgets,
                )
            else:
                fa = {"file": full_path, "status": "FAIL", "errors": [f"Unknown kind {kind}"]}

            fa["rel_path"] = fspec["path"]
            task_report["file_audits"].append(fa)

            if fa["status"] == "FAIL":
                task_report["status"] = "FAIL"
            elif fa["status"] == "MISSING" and task_report["status"] != "FAIL":
                task_report["status"] = "MISSING"

            if any("UPGRADE_RECOMMENDED_V2" in w for w in fa.get("warnings", [])):
                counts["UPGRADE_V2_RECOMMENDED"] += 1

        counts[task_report["status"]] = counts.get(task_report["status"], 0) + 1
        results_by_task.append(task_report)

    return {
        "schema_version": "2.0.0",
        "audit_tool": "qa_buildings_env_audit_pack.py (PG30)",
        "project_name": "SU_VIET_KIEN_QUOC_AULAC",
        "audited_at_utc": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "root_dir": os.path.abspath(root_dir),
        "style_contract_budgets": budgets,
        "summary": {
            "tasks_audited": len(results_by_task),
            "pass": counts["PASS"],
            "fail": counts["FAIL"],
            "missing": counts["MISSING"],
            "v2_pbr_upgrade_recommended": counts["UPGRADE_V2_RECOMMENDED"],
        },
        "tasks": results_by_task,
    }


def render_markdown_report(report: Dict[str, Any]) -> str:
    s = report["summary"]
    lines = [
        "# Báo Cáo Kiểm Định Tự Động 30 Asset Nhóm PG (`SU_VIET_KIEN_QUOC_AULAC`)",
        "",
        f"- **Thời điểm kiểm định (UTC)**: `{report['audited_at_utc']}`",
        f"- **Thư mục gốc**: `{report['root_dir']}`",
        f"- **Tổng quan**: {s['tasks_audited']} task | PASS: **{s['pass']}** | FAIL: **{s['fail']}** | MISSING: **{s['missing']}** | Cần nâng cấp PBR v2.0: **{s['v2_pbr_upgrade_recommended']}**",
        "",
        "| Task | Trạng thái | Tệp | Tris / Size | Ghi chú kiểm định |",
        "| :--- | :--- | :--- | :--- | :--- |",
    ]
    for t in report["tasks"]:
        for fa in t["file_audits"]:
            m = fa.get("metrics", {})
            if fa["kind"] == "glb" and fa.get("exists"):
                stat_str = f"{m.get('total_tris', 0)} tris / {m.get('size_mb', 0):.2f} MB / {m.get('draw_calls', 0)} DC"
            elif fa.get("exists"):
                stat_str = f"{m.get('size_bytes', 0):,} B"
            else:
                stat_str = "—"
            notes = "; ".join(fa.get("errors", []) + fa.get("warnings", [])) or "OK"
            lines.append(f"| {t['task_id']} | {fa['status']} | `{fa['rel_path']}` | {stat_str} | {notes} |")
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(
        description="PG30 — Bộ kiểm định tự động 30 asset nhóm PG (glTF 2.0, JSON UTF-8, QA JPEG)."
    )
    parser.add_argument("--root", default=".", help="Thư mục gốc dự án SU_VIET_KIEN_QUOC_AULAC")
    parser.add_argument("--contract", default=None, help="Đường dẫn tới ASSET_STYLE_CONTRACT.json")
    parser.add_argument("--task", default=None, help="Chỉ kiểm định 1 task cụ thể (VD: PG16)")
    parser.add_argument("--file", default=None, help="Kiểm định đơn lẻ 1 file (.glb / .json / .jpg)")
    parser.add_argument(
        "--category",
        default="buildings",
        choices=["buildings", "units_and_heroes", "environment_and_vfx", "terrain"],
        help="Nhóm ngân sách khi dùng --file với .glb",
    )
    parser.add_argument("--out-json", default=None, help="Xuất báo cáo chi tiết ra tệp JSON")
    parser.add_argument("--out-md", default=None, help="Xuất báo cáo tóm tắt ra tệp Markdown")
    parser.add_argument("--strict", action="store_true", help="Trả mã thoát 1 nếu có bất kỳ lỗi FAIL/MISSING")
    args = parser.parse_args()

    if args.file:
        ext = os.path.splitext(args.file)[1].lower()
        budgets = load_style_contract_budgets(args.contract)
        if ext == ".glb":
            res = audit_glb_file(args.file, category=args.category, budgets=budgets)
        elif ext == ".json":
            res = audit_json_file(args.file)
        elif ext in (".jpg", ".jpeg"):
            res = audit_jpg_file(args.file)
        else:
            print(f"Định dạng không hỗ trợ: {ext}", file=sys.stderr)
            return 2
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0 if res["status"] == "PASS" else 1

    contract = args.contract or os.path.join(args.root, "01_DATA_REFS/architecture/ASSET_STYLE_CONTRACT.json")
    report = run_full_audit(args.root, contract_path=contract, only_task=args.task)

    if args.out_json:
        with open(args.out_json, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=2)
    if args.out_md:
        with open(args.out_md, "w", encoding="utf-8") as f:
            f.write(render_markdown_report(report))

    s = report["summary"]
    print(
        f"[PG30 AUDIT] Tasks={s['tasks_audited']} | PASS={s['pass']} | FAIL={s['fail']} | "
        f"MISSING={s['missing']} | V2_UPGRADE_REC={s['v2_pbr_upgrade_recommended']}"
    )
    if args.strict and (s["fail"] > 0 or s["missing"] > 0):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
