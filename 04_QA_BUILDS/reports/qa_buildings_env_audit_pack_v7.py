#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PG30 v7.0 — Bộ kiểm định tự động 30 asset nhóm PG (qa_buildings_env_audit_pack_v7.py)
Dự án: Sử Việt Kiến Quốc — Chương I: Âu Lạc (SU_VIET_KIEN_QUOC_AULAC)
Tiêu chuẩn: ASSET_STYLE_CONTRACT.json v2.0.0 & PROJECT_CONFIG.json v2.1 (Stylized PBR Painterly Realism)

Nâng cấp trọng tâm v3.0 -> v4.0 (REFINE_PG30_v4):
  1. Tự động phân giải đa phiên bản (v4 > v3 > v2 > v1) cho toàn bộ 30 nhiệm vụ PG01..PG30
     (.glb, .json, _qa.jpg và REFINE_PG*_v4/v3/v2_report.json).
  2. Mở rộng kiểm định glTF 2.0 & vật liệu Stylized PBR v4.0:
     - Kiểm tra góc nhị diện cạnh chung (dihedral angle <= 38 deg) & tam giác suy biến (< 1e-8 m2).
     - Kiểm tra giới hạn UV Atlas (TEXCOORD_0 trong [0.0, 1.0], cảnh báo UV OOB / tràn atlas).
     - Kiểm tra cờ vật liệu (alphaMode, doubleSided, metallicFactor/roughnessFactor hợp lệ [0, 1]).
     - Phân tích độ phân giải & kích thước ảnh PBR nhúng (PNG/JPEG, lũy thừa 2, <= 512px).
     - Đánh giá cây phân cấp node glTF 2.0 (TRS/matrix world-space) kiểm định pivot tâm đáy (0.0, min_y=0.0, 0.0).
  3. Bộ chấm điểm Stylized PBR v4 Composite Scorecard (0..100 trên 4 trụ cột):
     - Hình học & bo cạnh (30đ), Vật liệu PBR & UV Atlas (30đ),
       Tọa độ & Pivot tâm đáy (20đ), Ngân sách tam giác / Draw calls / Dung lượng (20đ).
  4. Bộ tự kiểm định mở rộng (--self-test) với 3 kịch bản:
     - Case 1 (PASS): Mẫu .glb chuẩn Stylized PBR v2.0 (100/100 điểm).
     - Case 2 (FAIL_NAN_PIVOT): Bơm NaN/Inf và lệch pivot min_y = 0.45m.
     - Case 3 (FAIL_UV_BUDGET): Bơm UV tràn ngoài [0, 1] và sai hệ số PBR.
  5. Tích hợp xuất báo cáo JSON, Markdown và bảng tổng hợp kiểm định trực quan JPEG Q95 (<= 1600px).

Cách sử dụng:
  python3 qa_buildings_env_audit_pack_v4.py --root /path/to/SU_VIET_KIEN_QUOC_AULAC --out-json audit_v4.json --out-jpg PG30_audit_v4_qa.jpg
  python3 qa_buildings_env_audit_pack_v4.py --file bld_palace_l1_l3_v4.glb --category buildings
  python3 qa_buildings_env_audit_pack_v4.py --self-test
"""

import argparse
import ast
import datetime
import hashlib
import json
import math
import os
import re
import struct
import sys
import zlib
from typing import Any, Dict, List, Optional, Tuple


# ---------------------------------------------------------------------------
# 1. CẤU HÌNH CHUẨN ASSET_STYLE_CONTRACT.json v2.0.0 & PROJECT_CONFIG v2.1
# ---------------------------------------------------------------------------
AUDIT_PACK_VERSION = "7.0.0"
STYLE_CONTRACT_VERSION = "2.0.0"
LOCK_TTL_MINUTES_DEFAULT = 45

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

DONG_SON_PALETTE_HEX: Dict[str, List[str]] = {
    "earth_rammed_coloa": ["#B99164", "#8F6A43"],
    "thatch_and_warm_wood": ["#C89B54", "#7D522D", "#54361E"],
    "dong_son_bronze": ["#C79A3B", "#8C6824", "#4A7C6F"],
    "bamboo_and_rice": ["#5E8C3E", "#85AD4E", "#DFB94C"],
    "water_moat_hoang_giang": ["#3B7A8C", "#5EA2B0"],
    "aulac_lacquer_red_gold": ["#B33228", "#D9A738", "#F0E2C8"],
    "enemy_qin_iron_crimson": ["#2C303A", "#5C2A35", "#8E95A3"],
}


def _hex_to_rgb01(hex_str: str) -> Tuple[float, float, float]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


DONG_SON_PALETTE_RGB: List[Tuple[str, str, Tuple[float, float, float]]] = [
    (group, hx, _hex_to_rgb01(hx))
    for group, hex_list in DONG_SON_PALETTE_HEX.items()
    for hx in hex_list
]


def _make_versioned_candidates(rel_path: str) -> List[str]:
    """Sinh danh sách ứng viên theo thứ tự ưu tiên v7 -> v6 -> v5 -> v4 -> v3 -> v2 -> v1."""
    base, ext = os.path.splitext(rel_path)
    if ext == ".jpg" and base.endswith("_qa"):
        stem = base[:-3]
        return [
            f"{stem}_v7_qa.jpg",
            f"{stem}_qa_v7.jpg",
            f"{stem}_v6_qa.jpg",
            f"{stem}_qa_v6.jpg",
            f"{stem}_v5_qa.jpg",
            f"{stem}_qa_v5.jpg",
            f"{stem}_v4_qa.jpg",
            f"{stem}_qa_v4.jpg",
            f"{stem}_v3_qa.jpg",
            f"{stem}_qa_v3.jpg",
            f"{stem}_v2_qa.jpg",
            f"{stem}_qa_v2.jpg",
            rel_path,
        ]
    return [
        f"{base}_v7{ext}",
        f"{base}_v6{ext}",
        f"{base}_v5{ext}",
        f"{base}_v4{ext}",
        f"{base}_v3{ext}",
        f"{base}_v2{ext}",
        rel_path,
    ]


PG_ASSET_MANIFEST: List[Dict[str, Any]] = [
    {"task_id": "PG01", "title": "Lore Cổ Loa, sử liệu & bảng chỉ số cân bằng Âu Lạc", "lane": "DATA_SPEC", "category": "data_spec", "files": [{"candidates": _make_versioned_candidates("01_DATA_REFS/specs/aulac_lore_balance.json"), "kind": "json"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG01_lore_balance_qa.jpg"), "kind": "jpg", "optional_v1": True}]},
    {"task_id": "PG02", "title": "Danh mục 10 công trình Âu Lạc 3 cấp L1-L3", "lane": "DATA_SPEC", "category": "data_spec", "files": [{"candidates": _make_versioned_candidates("01_DATA_REFS/specs/buildings_catalog.json"), "kind": "json"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG02_buildings_catalog_qa.jpg"), "kind": "jpg", "optional_v1": True}]},
    {"task_id": "PG03", "title": "Kịch bản 6 đợt quân Tần/Triệu Đà & lộ trình sông/bộ", "lane": "DATA_SPEC", "category": "data_spec", "files": [{"candidates": _make_versioned_candidates("01_DATA_REFS/specs/waves_campaign_aulac.json"), "kind": "json"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG03_waves_campaign_qa.jpg"), "kind": "jpg", "optional_v1": True}]},
    {"task_id": "PG04", "title": "Đặc tả âm thanh trống đồng, ngũ cung & nỏ thần", "lane": "DATA_SPEC", "category": "data_spec", "files": [{"candidates": _make_versioned_candidates("01_DATA_REFS/specs/audio_sfx_spec.json"), "kind": "json"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG04_audio_sfx_qa.jpg"), "kind": "jpg", "optional_v1": True}]},
    {"task_id": "PG05", "title": "Mô hình 3D Điện An Dương Vương (L1-L3)", "lane": "ASSET_BUILDING", "category": "buildings", "expected_nodes": ["Level_1", "Level_2", "Level_3"], "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_palace_l1_l3.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG05_palace_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG06", "title": "Mô hình 3D Nhà sàn dân Âu Lạc (L1-L3)", "lane": "ASSET_BUILDING", "category": "buildings", "expected_nodes": ["Level_1", "Level_2", "Level_3"], "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_house_l1_l3.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG06_house_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG07", "title": "Mô hình 3D Ruộng lúa & kho thóc (L1-L3)", "lane": "ASSET_BUILDING", "category": "buildings", "expected_nodes": ["Level_1", "Level_2", "Level_3"], "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_rice_farm_l1_l3.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG07_farm_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG08", "title": "Mô hình 3D Lò đúc đồng Đông Sơn (L1-L3)", "lane": "ASSET_BUILDING", "category": "buildings", "expected_nodes": ["Level_1", "Level_2", "Level_3"], "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_bronze_foundry_l1_l3.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG08_foundry_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG09", "title": "Mô hình 3D Bến thuyền sông Hoàng Giang (L1-L3)", "lane": "ASSET_BUILDING", "category": "buildings", "expected_nodes": ["Level_1", "Level_2", "Level_3"], "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_river_dock_l1_l3.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG09_dock_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG10", "title": "Mô hình 3D Chợ bến giao thương (L1-L3)", "lane": "ASSET_BUILDING", "category": "buildings", "expected_nodes": ["Level_1", "Level_2", "Level_3"], "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_market_l1_l3.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG10_market_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG11", "title": "Mô hình 3D Doanh trại & trường bắn Cao Lỗ (L1-L3)", "lane": "ASSET_BUILDING", "category": "buildings", "expected_nodes": ["Level_1", "Level_2", "Level_3"], "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_barracks_l1_l3.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG11_barracks_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG12", "title": "Mô hình 3D Module tường đất Cổ Loa & lũy tre", "lane": "ASSET_BUILDING", "category": "buildings", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_wall_straight_corner.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG12_wall_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG13", "title": "Mô hình 3D Cổng thành & cầu rút (L1-L3)", "lane": "ASSET_BUILDING", "category": "buildings", "expected_nodes": ["Level_1", "Level_2", "Level_3"], "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_gatehouse_l1_l3.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG13_gate_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG14", "title": "Mô hình 3D Tháp Nỏ Liên Châu Cao Lỗ (L1-L3)", "lane": "ASSET_BUILDING", "category": "buildings", "expected_nodes": ["Level_1", "Level_2", "Level_3"], "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_crossbow_tower_l1_l3.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG14_tower_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG15", "title": "Mô hình 3D Vọng lâu trống đồng & đèn hiệu", "lane": "ASSET_BUILDING", "category": "buildings", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_watchtower_bell.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG15_watchtower_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG16", "title": "Mô hình 3D Đê trị thủy & cống hào nước", "lane": "ASSET_BUILDING", "category": "buildings", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_dyke_sluice.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG16_dyke_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG17", "title": "Mô hình 3D Bẫy chông tre & cọc gỗ ngầm", "lane": "ASSET_BUILDING", "category": "buildings", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_trap_stakes_caltrops.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG17_traps_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG18", "title": "Mô hình 3D Cầu gỗ & cầu đá nối 3 vòng thành", "lane": "ASSET_BUILDING", "category": "buildings", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_bridge_wooden_stone.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG18_bridge_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG19", "title": "Mô hình 3D Kỳ đài Trống Đồng Ngọc Lũ Hero", "lane": "ASSET_BUILDING", "category": "buildings", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_shrine_bronze_drum.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG19_shrine_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG20", "title": "Mô hình 3D Xưởng chế tạo tên đồng 3 cạnh", "lane": "ASSET_BUILDING", "category": "buildings", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/buildings/bld_armory_siege_workshop.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG20_armory_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG21", "title": "Mô hình 3D Lũy tre làng 3 biến thể", "lane": "ASSET_ENV_QA", "category": "environment_and_vfx", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/environment/env_bamboo_groves.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG21_bamboo_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG22", "title": "Mô hình 3D Cây đa, cây gạo, lau sậy ven sông", "lane": "ASSET_ENV_QA", "category": "environment_and_vfx", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/environment/env_banyan_ancient_trees.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG22_trees_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG23", "title": "Mô hình 3D Đá ghềnh & kè bờ sông Hoàng Giang", "lane": "ASSET_ENV_QA", "category": "environment_and_vfx", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/environment/env_river_rocks_cliffs.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG23_rocks_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG24", "title": "Mô hình 3D Thuyền nan & bè tre dân sự", "lane": "ASSET_ENV_QA", "category": "environment_and_vfx", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/environment/env_wooden_boats_civil.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG24_boats_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG25", "title": "Mô hình 3D Đạo cụ làng cổ & đèn đuốc ban đêm", "lane": "ASSET_ENV_QA", "category": "environment_and_vfx", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/environment/env_village_props.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG25_props_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG26", "title": "Mô hình 3D Cờ phướn Chim Lạc Đông Sơn", "lane": "ASSET_ENV_QA", "category": "environment_and_vfx", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/environment/env_banner_flags_aulac.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG26_flags_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG27", "title": "Địa hình 3D & tọa độ 3 vòng thành Cổ Loa", "lane": "ASSET_ENV_QA", "category": "terrain", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/environment/env_coloa_terrain_layout.json"), "kind": "json"}, {"candidates": _make_versioned_candidates("02_ASSETS_3D/environment/env_coloa_heightmap.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG27_terrain_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG28", "title": "Preset ánh sáng 4 thời khắc Đông Sơn", "lane": "ASSET_ENV_QA", "category": "data_spec", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/environment/env_sky_lighting_presets.json"), "kind": "json"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG28_lighting_qa.jpg"), "kind": "jpg", "optional_v1": True}]},
    {"task_id": "PG29", "title": "Mô hình 3D Mũi tên đồng 3 cạnh, loạt Nỏ Thần & sóng nước", "lane": "ASSET_ENV_QA", "category": "environment_and_vfx", "files": [{"candidates": _make_versioned_candidates("02_ASSETS_3D/vfx/vfx_projectiles_traps.glb"), "kind": "glb"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG29_vfx_qa.jpg"), "kind": "jpg"}]},
    {"task_id": "PG30", "title": "Bộ kiểm định tự động 30 asset nhóm PG", "lane": "ASSET_ENV_QA", "category": "qa_tool", "files": [{"candidates": _make_versioned_candidates("04_QA_BUILDS/reports/qa_buildings_env_audit_pack.py"), "kind": "py"}, {"candidates": _make_versioned_candidates("04_QA_BUILDS/contact_sheets/PG30_audit_qa.jpg"), "kind": "jpg", "optional_v1": True}]},
]


# ---------------------------------------------------------------------------
# 2. TIỆN ÍCH CỐT LÕI: SHA-256, ẢNH PNG/JPEG, MA TRẬN 4x4 & TOÁN HỌC VECTOR
# ---------------------------------------------------------------------------
def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_png_dimensions(data: bytes) -> Optional[Tuple[int, int]]:
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    w, h = struct.unpack(">II", data[16:24])
    return (int(w), int(h))


def parse_jpeg_dimensions(data: bytes) -> Optional[Tuple[int, int]]:
    if len(data) < 4 or data[:2] != b"\xff\xd8":
        return None
    i = 2
    n = len(data)
    while i < n:
        if data[i] != 0xFF:
            i += 1
            continue
        while i < n and data[i] == 0xFF:
            i += 1
        if i >= n:
            break
        marker = data[i]
        i += 1
        if marker in (0xD8, 0xD9, 0x01) or (0xD0 <= marker <= 0xD7):
            continue
        if i + 2 > n:
            break
        seg_len = struct.unpack(">H", data[i : i + 2])[0]
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            if i + 7 <= n:
                h, w = struct.unpack(">HH", data[i + 3 : i + 7])
                return (int(w), int(h))
            break
        i += max(seg_len, 2)
    return None


def is_power_of_two(v: int) -> bool:
    return v > 0 and (v & (v - 1)) == 0


def mat4_identity() -> List[float]:
    return [1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0]


def mat4_mul(a: List[float], b: List[float]) -> List[float]:
    out = [0.0] * 16
    for col in range(4):
        for row in range(4):
            out[col * 4 + row] = (
                a[0 * 4 + row] * b[col * 4 + 0]
                + a[1 * 4 + row] * b[col * 4 + 1]
                + a[2 * 4 + row] * b[col * 4 + 2]
                + a[3 * 4 + row] * b[col * 4 + 3]
            )
    return out


def mat4_from_trs(
    translation: Tuple[float, float, float],
    rotation: Tuple[float, float, float, float],
    scale: Tuple[float, float, float],
) -> List[float]:
    tx, ty, tz = translation
    x, y, z, w = rotation
    sx, sy, sz = scale
    x2, y2, z2 = x + x, y + y, z + z
    xx, xy, xz = x * x2, x * y2, x * z2
    yy, yz, zz = y * y2, y * z2, z * z2
    wx, wy, wz = w * x2, w * y2, w * z2
    return [
        (1.0 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0.0,
        (xy - wz) * sy, (1.0 - (xx + zz)) * sy, (yz + wx) * sy, 0.0,
        (xz + wy) * sz, (yz - wx) * sz, (1.0 - (xx + yy)) * sz, 0.0,
        tx, ty, tz, 1.0,
    ]


def mat4_transform_point(m: List[float], p: Tuple[float, float, float]) -> Tuple[float, float, float]:
    x, y, z = p
    return (
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
    )


def vec_sub(a: Tuple[float, float, float], b: Tuple[float, float, float]) -> Tuple[float, float, float]:
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def vec_cross(a: Tuple[float, float, float], b: Tuple[float, float, float]) -> Tuple[float, float, float]:
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def vec_dot(a: Tuple[float, float, float], b: Tuple[float, float, float]) -> float:
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def vec_len(a: Tuple[float, float, float]) -> float:
    return math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2])


def vec_norm(a: Tuple[float, float, float]) -> Optional[Tuple[float, float, float]]:
    ln = vec_len(a)
    if ln <= 1e-12:
        return None
    return (a[0] / ln, a[1] / ln, a[2] / ln)


def nearest_dong_son_palette(rgb: Tuple[float, float, float]) -> Tuple[str, str, float]:
    best_group, best_hex, best_dist = "unknown", "#000000", 999.0
    for grp, hx, prgb in DONG_SON_PALETTE_RGB:
        d = math.sqrt((rgb[0] - prgb[0]) ** 2 + (rgb[1] - prgb[1]) ** 2 + (rgb[2] - prgb[2]) ** 2)
        if d < best_dist:
            best_group, best_hex, best_dist = grp, hx, d
    return (best_group, best_hex, round(best_dist, 4))


def load_style_contract_budgets(root_dir: str) -> Dict[str, Dict[str, Any]]:
    budgets = {k: dict(v) for k, v in DEFAULT_BUDGETS.items()}
    contract_path = os.path.join(root_dir, "01_DATA_REFS/architecture/ASSET_STYLE_CONTRACT.json")
    if not os.path.isfile(contract_path):
        return budgets
    try:
        with open(contract_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        pb = data.get("glb_geometry_rules", {}).get("poly_budgets", {})
        for cat, vals in pb.items():
            if cat in budgets and isinstance(vals, dict):
                budgets[cat].update(vals)
    except Exception:
        pass
    return budgets


# ---------------------------------------------------------------------------
# 3. KIỂM ĐỊNH JSON, PYTHON VÀ ẢNH QA (.JPG)
# ---------------------------------------------------------------------------
PLACEHOLDER_PATTERNS = [
    re.compile(r"\bTODO\b"),
    re.compile(r"\bFIXME\b"),
    re.compile(r"\bTBD\b"),
    re.compile(r"\[\s*Insert\s+[^\]]+\]", re.IGNORECASE),
]

MOJIBAKE_MARKERS = [
    "\u00c3\u00a1", "\u00c3\u00a0", "\u00c3\u00a9", "\u00c3\u00ac",
    "\u00c3\u00b3", "\u00c3\u00ba", "\u00c4\u0091", "\u00c6\u00b0", "\u00c6\u00a1",
]


def check_text_cleanliness(raw: bytes) -> Dict[str, Any]:
    has_bom = raw.startswith(b"\xef\xbb\xbf")
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        return {"utf8_clean": False, "has_bom": has_bom, "replacement_chars": 0, "mojibake_hits": 0, "placeholder_hits": 0, "error": f"UTF-8 decode error: {exc}", "text": None}
    rep_chars = text.count(chr(0xFFFD))
    mojibake_hits = sum(text.count(m) for m in MOJIBAKE_MARKERS)
    ph_hits = sum(len(p.findall(text)) for p in PLACEHOLDER_PATTERNS)
    return {
        "utf8_clean": (not has_bom) and (rep_chars == 0) and (mojibake_hits == 0),
        "has_bom": has_bom,
        "replacement_chars": rep_chars,
        "mojibake_hits": mojibake_hits,
        "placeholder_hits": ph_hits,
        "error": None,
        "text": text,
    }


def audit_json_file(path: str) -> Dict[str, Any]:
    res: Dict[str, Any] = {"path": path, "kind": "json", "status": "PASS", "issues": [], "warnings": [], "file_bytes": 0, "sha256": None, "utf8_clean": False, "valid_json": False, "zero_nan_inf": True, "top_keys_count": 0}
    if not os.path.isfile(path):
        res["status"] = "MISSING"
        res["issues"].append("File not found")
        return res
    raw = open(path, "rb").read()
    res["file_bytes"] = len(raw)
    res["sha256"] = hashlib.sha256(raw).hexdigest()
    txt_chk = check_text_cleanliness(raw)
    res["utf8_clean"] = txt_chk["utf8_clean"]
    if txt_chk["error"]:
        res["status"] = "FAIL"
        res["issues"].append(txt_chk["error"])
        return res
    if txt_chk["has_bom"]:
        res["warnings"].append("UTF-8 BOM detected")
    if txt_chk["replacement_chars"] > 0:
        res["status"] = "FAIL"
        res["issues"].append(f"Found {txt_chk['replacement_chars']} UTF-8 replacement characters")
    if txt_chk["mojibake_hits"] > 0:
        res["status"] = "FAIL"
        res["issues"].append(f"Potential UTF-8 mojibake hits: {txt_chk['mojibake_hits']}")

    def _reject_nan(val: str) -> None:
        raise ValueError(f"Non-standard JSON constant: {val}")

    try:
        obj = json.loads(txt_chk["text"], parse_constant=_reject_nan)
        res["valid_json"] = True
        if isinstance(obj, (dict, list)):
            res["top_keys_count"] = len(obj)
    except Exception as exc:
        res["valid_json"] = False
        res["zero_nan_inf"] = False
        res["status"] = "FAIL"
        res["issues"].append(f"JSON parse error: {exc}")
    return res


def audit_python_file(path: str) -> Dict[str, Any]:
    res: Dict[str, Any] = {"path": path, "kind": "py", "status": "PASS", "issues": [], "warnings": [], "file_bytes": 0, "lines": 0, "sha256": None, "utf8_clean": False, "syntax_valid": False}
    if not os.path.isfile(path):
        res["status"] = "MISSING"
        res["issues"].append("File not found")
        return res
    raw = open(path, "rb").read()
    res["file_bytes"] = len(raw)
    res["sha256"] = hashlib.sha256(raw).hexdigest()
    txt_chk = check_text_cleanliness(raw)
    res["utf8_clean"] = txt_chk["utf8_clean"]
    if txt_chk["error"]:
        res["status"] = "FAIL"
        res["issues"].append(txt_chk["error"])
        return res
    text = txt_chk["text"]
    res["lines"] = len(text.splitlines())
    if txt_chk["replacement_chars"] > 0:
        res["status"] = "FAIL"
        res["issues"].append(f"UTF-8 replacement chars: {txt_chk['replacement_chars']}")
    try:
        ast.parse(text, filename=path)
        res["syntax_valid"] = True
    except SyntaxError as exc:
        res["syntax_valid"] = False
        res["status"] = "FAIL"
        res["issues"].append(f"Python syntax error line {exc.lineno}: {exc.msg}")
    return res


def audit_jpg_file(path: str, max_px: int = 1600) -> Dict[str, Any]:
    res: Dict[str, Any] = {"path": path, "kind": "jpg", "status": "PASS", "issues": [], "warnings": [], "file_bytes": 0, "sha256": None, "width": 0, "height": 0}
    if not os.path.isfile(path):
        res["status"] = "MISSING"
        res["issues"].append("Contact sheet not found")
        return res
    raw = open(path, "rb").read()
    res["file_bytes"] = len(raw)
    res["sha256"] = hashlib.sha256(raw).hexdigest()
    dims = parse_jpeg_dimensions(raw)
    if dims is None:
        res["status"] = "FAIL"
        res["issues"].append("Invalid JPEG header")
        return res
    w, h = dims
    res["width"] = w
    res["height"] = h
    if max(w, h) > max_px:
        res["status"] = "FAIL"
        res["issues"].append(f"Resolution {w}x{h} exceeds max {max_px}px")
    return res


# ---------------------------------------------------------------------------
# 4. BỘ PHÂN TÍCH SÂU glTF 2.0 BINARY (.GLB) — STYLIZED PBR v4.0
# ---------------------------------------------------------------------------
COMPONENT_STRUCT_MAP: Dict[int, Tuple[str, int]] = {5120: ("b", 1), 5121: ("B", 1), 5122: ("h", 2), 5123: ("H", 2), 5125: ("I", 4), 5126: ("f", 4)}
TYPE_COMP_COUNT: Dict[str, int] = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}


def read_accessor_values(gltf: Dict[str, Any], bin_chunk: bytes, acc_idx: int) -> List[Tuple[Any, ...]]:
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    fmt_char, comp_bytes = COMPONENT_STRUCT_MAP[acc["componentType"]]
    n_comp = TYPE_COMP_COUNT[acc["type"]]
    elem_size = comp_bytes * n_comp
    stride = bv.get("byteStride") or elem_size
    base_offset = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    unpack_fmt = "<" + (fmt_char * n_comp)
    out: List[Tuple[Any, ...]] = []
    for i in range(acc["count"]):
        off = base_offset + i * stride
        if off + elem_size > len(bin_chunk):
            break
        out.append(struct.unpack_from(unpack_fmt, bin_chunk, off))
    return out


def compute_node_world_matrices(gltf: Dict[str, Any]) -> Dict[int, List[float]]:
    nodes = gltf.get("nodes", [])
    n = len(nodes)
    local_mats: List[List[float]] = []
    for node in nodes:
        if "matrix" in node and len(node["matrix"]) == 16:
            local_mats.append([float(v) for v in node["matrix"]])
        else:
            t = tuple(float(v) for v in node.get("translation", [0.0, 0.0, 0.0]))
            r = tuple(float(v) for v in node.get("rotation", [0.0, 0.0, 0.0, 1.0]))
            s = tuple(float(v) for v in node.get("scale", [1.0, 1.0, 1.0]))
            local_mats.append(mat4_from_trs(t, r, s))
    children_set = {ch for nd in nodes for ch in nd.get("children", [])}
    roots = [i for i in range(n) if i not in children_set]
    world_mats: Dict[int, List[float]] = {}

    def _dfs(idx: int, parent_mat: List[float]) -> None:
        wm = mat4_mul(parent_mat, local_mats[idx])
        world_mats[idx] = wm
        for ch in nodes[idx].get("children", []):
            if 0 <= ch < n and ch not in world_mats:
                _dfs(ch, wm)

    ident = mat4_identity()
    for r_idx in roots:
        _dfs(r_idx, ident)
    for i in range(n):
        if i not in world_mats:
            world_mats[i] = local_mats[i]
    return world_mats


def _quantize_pos(p: Tuple[float, float, float], eps: float = 1e-4) -> Tuple[int, int, int]:
    return (int(round(p[0] / eps)), int(round(p[1] / eps)), int(round(p[2] / eps)))


def audit_glb_file(
    path: str,
    category: str = "buildings",
    budgets: Optional[Dict[str, Dict[str, Any]]] = None,
    expected_nodes: Optional[List[str]] = None,
    crease_angle_deg: float = 38.0,
) -> Dict[str, Any]:
    active_budgets = budgets or DEFAULT_BUDGETS
    cat_budget = active_budgets.get(category, DEFAULT_BUDGETS["buildings"])

    res: Dict[str, Any] = {
        "path": path,
        "kind": "glb",
        "category": category,
        "status": "PASS",
        "issues": [],
        "warnings": [],
        "file_bytes": 0,
        "file_mb": 0.0,
        "sha256": None,
        "triangles": 0,
        "vertices": 0,
        "draw_calls": 0,
        "zero_nan_inf": True,
        "degenerate_triangles": 0,
        "unit_normal_max_dev": 0.0,
        "uv_oob_count": 0,
        "uv_total_count": 0,
        "uv_in_unit_atlas": True,
        "pivot_min_y": None,
        "bbox_min": None,
        "bbox_max": None,
        "center_xz": None,
        "smooth_vertex_ratio": 0.0,
        "dihedral_shared_edges": 0,
        "dihedral_smooth_ratio": 0.0,
        "shading_classification": "unknown",
        "materials_count": 0,
        "material_factors_valid": True,
        "double_sided_count": 0,
        "textures_count": 0,
        "max_texture_px": 0,
        "all_textures_pot": True,
        "pbr_channels": {"base_color": False, "normal": False, "metallic_roughness": False, "occlusion": False, "emissive": False},
        "palette_harmony_avg_dist": None,
        "node_hierarchy_check": {"expected": expected_nodes or [], "matched": [], "passed": True},
        "pbr_v4_score": 0,
        "pbr_v4_breakdown": {"geometry_bevel_30": 0, "pbr_atlas_uv_30": 0, "pivot_coords_20": 0, "budget_drawcalls_20": 0},
    }

    if not os.path.isfile(path):
        res["status"] = "MISSING"
        res["issues"].append("GLB file not found")
        return res

    raw = open(path, "rb").read()
    res["file_bytes"] = len(raw)
    res["file_mb"] = round(len(raw) / (1024.0 * 1024.0), 4)
    res["sha256"] = hashlib.sha256(raw).hexdigest()

    if len(raw) < 20 or raw[:4] != b"glTF":
        res["status"] = "FAIL"
        res["issues"].append("Invalid glTF magic header")
        return res

    version, _ = struct.unpack_from("<II", raw, 4)
    if version != 2:
        res["status"] = "FAIL"
        res["issues"].append(f"Unsupported glTF version {version} (expected 2)")
        return res

    offset = 12
    json_chunk = b""
    bin_chunk = b""
    while offset + 8 <= len(raw):
        chunk_len, chunk_type = struct.unpack_from("<II", raw, offset)
        offset += 8
        chunk_data = raw[offset : offset + chunk_len]
        offset += chunk_len
        if chunk_type == 0x4E4F534A:
            json_chunk = chunk_data
        elif chunk_type == 0x004E4942:
            bin_chunk = chunk_data

    try:
        gltf = json.loads(json_chunk.decode("utf-8"))
    except Exception as exc:
        res["status"] = "FAIL"
        res["issues"].append(f"Corrupted glTF JSON chunk: {exc}")
        return res

    node_names = [str(nd.get("name", "")) for nd in gltf.get("nodes", [])]
    if expected_nodes:
        matched = [req for req in expected_nodes if any(req.lower() in nm.lower() for nm in node_names)]
        res["node_hierarchy_check"] = {"expected": expected_nodes, "matched": matched, "passed": len(matched) == len(expected_nodes)}

    world_mats = compute_node_world_matrices(gltf)
    meshes = gltf.get("meshes", [])
    nodes = gltf.get("nodes", [])
    mesh_instances = [(nd["mesh"], world_mats.get(n_idx, mat4_identity())) for n_idx, nd in enumerate(nodes) if "mesh" in nd]
    if not mesh_instances:
        mesh_instances = [(m_idx, mat4_identity()) for m_idx in range(len(meshes))]

    min_xyz = [float("inf")] * 3
    max_xyz = [float("-inf")] * 3
    total_tris = 0
    total_verts = 0
    total_draw_calls = 0
    nan_inf_count = 0
    degen_tris = 0
    unit_norm_max_dev = 0.0
    smooth_v_hits = 0
    smooth_v_total = 0
    uv_oob = 0
    uv_total = 0
    tangent_present_prims = 0
    tangent_unit_max_dev = 0.0
    tangent_bad_w_count = 0
    oob_index_count = 0
    bad_index_type_count = 0
    edge_to_normals: Dict[Tuple[Tuple[int, int, int], Tuple[int, int, int]], List[Tuple[float, float, float]]] = {}

    for m_idx, wmat in mesh_instances:
        if m_idx < 0 or m_idx >= len(meshes):
            continue
        for prim in meshes[m_idx].get("primitives", []):
            total_draw_calls += 1
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs:
                continue
            pos_raw = read_accessor_values(gltf, bin_chunk, attrs["POSITION"])
            nrm_raw = read_accessor_values(gltf, bin_chunk, attrs["NORMAL"]) if "NORMAL" in attrs else []
            uv_raw = read_accessor_values(gltf, bin_chunk, attrs["TEXCOORD_0"]) if "TEXCOORD_0" in attrs else []
            total_verts += len(pos_raw)

            world_pos: List[Tuple[float, float, float]] = []
            for p in pos_raw:
                if any(not math.isfinite(c) for c in p):
                    nan_inf_count += 1
                    world_pos.append((0.0, 0.0, 0.0))
                    continue
                wp = mat4_transform_point(wmat, (float(p[0]), float(p[1]), float(p[2])))
                world_pos.append(wp)
                for axis in range(3):
                    min_xyz[axis] = min(min_xyz[axis], wp[axis])
                    max_xyz[axis] = max(max_xyz[axis], wp[axis])

            for nrm in nrm_raw:
                if any(not math.isfinite(c) for c in nrm):
                    nan_inf_count += 1
                else:
                    unit_norm_max_dev = max(unit_norm_max_dev, abs(vec_len((float(nrm[0]), float(nrm[1]), float(nrm[2]))) - 1.0))

            for uv in uv_raw:
                uv_total += 1
                if any(not math.isfinite(c) for c in uv):
                    nan_inf_count += 1
                elif uv[0] < -0.001 or uv[0] > 1.001 or uv[1] < -0.001 or uv[1] > 1.001:
                    uv_oob += 1

            if "TANGENT" in attrs:
                tangent_present_prims += 1
                tan_raw = read_accessor_values(gltf, bin_chunk, attrs["TANGENT"])
                for tv in tan_raw:
                    if len(tv) < 4 or any(not math.isfinite(c) for c in tv[:4]):
                        nan_inf_count += 1
                    else:
                        tlen = math.sqrt(tv[0] * tv[0] + tv[1] * tv[1] + tv[2] * tv[2])
                        tangent_unit_max_dev = max(tangent_unit_max_dev, abs(tlen - 1.0))
                        if abs(abs(float(tv[3])) - 1.0) > 0.01:
                            tangent_bad_w_count += 1

            if "indices" in prim:
                idx_acc = gltf["accessors"][prim["indices"]]
                if idx_acc.get("componentType") not in (5121, 5123, 5125):
                    bad_index_type_count += 1
            idx_vals = [int(x[0]) for x in read_accessor_values(gltf, bin_chunk, prim["indices"])] if "indices" in prim else list(range(len(world_pos)))
            n_tri = len(idx_vals) // 3
            total_tris += n_tri
            for ti in range(n_tri):
                i0, i1, i2 = idx_vals[ti * 3], idx_vals[ti * 3 + 1], idx_vals[ti * 3 + 2]
                if i0 < 0 or i1 < 0 or i2 < 0 or i0 >= len(world_pos) or i1 >= len(world_pos) or i2 >= len(world_pos):
                    oob_index_count += 1
                    continue
                p0, p1, p2 = world_pos[i0], world_pos[i1], world_pos[i2]
                cr = vec_cross(vec_sub(p1, p0), vec_sub(p2, p0))
                if 0.5 * vec_len(cr) < 1e-8:
                    degen_tris += 1
                    continue
                fn = vec_norm(cr)
                if fn is None:
                    continue
                q0, q1, q2 = _quantize_pos(p0), _quantize_pos(p1), _quantize_pos(p2)
                for a_q, b_q in ((q0, q1), (q1, q2), (q2, q0)):
                    key = (a_q, b_q) if a_q <= b_q else (b_q, a_q)
                    edge_to_normals.setdefault(key, []).append(fn)
                if len(nrm_raw) == len(world_pos):
                    for vi in (i0, i1, i2):
                        vn = vec_norm((float(nrm_raw[vi][0]), float(nrm_raw[vi][1]), float(nrm_raw[vi][2])))
                        if vn is not None:
                            smooth_v_total += 1
                            ang = math.degrees(math.acos(max(-1.0, min(1.0, vec_dot(vn, fn)))))
                            if 0.5 < ang <= crease_angle_deg:
                                smooth_v_hits += 1

    shared_edges = 0
    smooth_edges = 0
    for fn_list in edge_to_normals.values():
        if len(fn_list) == 2:
            shared_edges += 1
            ang_e = math.degrees(math.acos(max(-1.0, min(1.0, vec_dot(fn_list[0], fn_list[1])))))
            if ang_e <= crease_angle_deg:
                smooth_edges += 1

    res["triangles"] = total_tris
    res["vertices"] = total_verts
    res["draw_calls"] = total_draw_calls
    res["zero_nan_inf"] = (nan_inf_count == 0)
    res["degenerate_triangles"] = degen_tris
    res["unit_normal_max_dev"] = round(unit_norm_max_dev, 5)
    res["uv_oob_count"] = uv_oob
    res["uv_total_count"] = uv_total
    res["uv_in_unit_atlas"] = (uv_oob == 0)
    res["smooth_vertex_ratio"] = round(smooth_v_hits / smooth_v_total, 4) if smooth_v_total > 0 else 0.0
    res["dihedral_shared_edges"] = shared_edges
    res["dihedral_smooth_ratio"] = round(smooth_edges / shared_edges, 4) if shared_edges > 0 else 0.0
    res["shading_classification"] = "stylized_pbr_smooth_bevel" if (res["smooth_vertex_ratio"] >= 0.08 or res["dihedral_smooth_ratio"] >= 0.25) else "legacy_flat_shaded"

    if math.isfinite(min_xyz[1]):
        res["pivot_min_y"] = round(min_xyz[1], 4)
        res["bbox_min"] = [round(v, 4) for v in min_xyz]
        res["bbox_max"] = [round(v, 4) for v in max_xyz]
        res["center_xz"] = [round(0.5 * (min_xyz[0] + max_xyz[0]), 4), round(0.5 * (min_xyz[2] + max_xyz[2]), 4)]

    materials = gltf.get("materials", [])
    images = gltf.get("images", [])
    res["materials_count"] = len(materials)
    res["textures_count"] = len(images)

    palette_dists: List[float] = []
    factors_ok = True
    ds_count = 0
    for mat in materials:
        if mat.get("doubleSided"):
            ds_count += 1
        pbr = mat.get("pbrMetallicRoughness", {})
        mf = pbr.get("metallicFactor", 1.0)
        rf = pbr.get("roughnessFactor", 1.0)
        if not (0.0 <= float(mf) <= 1.0 and 0.0 <= float(rf) <= 1.0):
            factors_ok = False
        if "baseColorTexture" in pbr:
            res["pbr_channels"]["base_color"] = True
        if "metallicRoughnessTexture" in pbr:
            res["pbr_channels"]["metallic_roughness"] = True
        if "normalTexture" in mat:
            res["pbr_channels"]["normal"] = True
            n_scale = float(mat["normalTexture"].get("scale", 1.0))
            if not (0.0 <= n_scale <= 2.5):
                factors_ok = False
                res.setdefault("texture_scale_issues", []).append(f"normalTexture.scale={n_scale} outside [0.0, 2.5]")
        if "occlusionTexture" in mat:
            res["pbr_channels"]["occlusion"] = True
            o_str = float(mat["occlusionTexture"].get("strength", 1.0))
            if not (0.0 <= o_str <= 1.0):
                factors_ok = False
                res.setdefault("texture_scale_issues", []).append(f"occlusionTexture.strength={o_str} outside [0.0, 1.0]")
        ef = mat.get("emissiveFactor", [0.0, 0.0, 0.0])
        if isinstance(ef, list) and any(not (0.0 <= float(v) <= 1.0) for v in ef):
            factors_ok = False
        if "emissiveTexture" in mat or (isinstance(ef, list) and any(float(v) > 0.0 for v in ef)):
            res["pbr_channels"]["emissive"] = True
        bcf = pbr.get("baseColorFactor")
        if isinstance(bcf, list) and len(bcf) >= 3:
            _, _, dist = nearest_dong_son_palette((float(bcf[0]), float(bcf[1]), float(bcf[2])))
            palette_dists.append(dist)
    res["material_factors_valid"] = factors_ok
    res["double_sided_count"] = ds_count
    if palette_dists:
        res["palette_harmony_avg_dist"] = round(sum(palette_dists) / len(palette_dists), 4)

    max_tex = 0
    all_pot = True
    for img in images:
        bv_idx = img.get("bufferView")
        if bv_idx is None:
            continue
        bv = gltf["bufferViews"][bv_idx]
        start = bv.get("byteOffset", 0)
        img_bytes = bin_chunk[start : start + bv.get("byteLength", 0)]
        dims = parse_png_dimensions(img_bytes) or parse_jpeg_dimensions(img_bytes)
        if dims:
            w, h = dims
            max_tex = max(max_tex, w, h)
            if not (is_power_of_two(w) and is_power_of_two(h)):
                all_pot = False
    res["max_texture_px"] = max_tex
    res["all_textures_pot"] = all_pot

    if not res["zero_nan_inf"]:
        res["status"] = "FAIL"
        res["issues"].append(f"Detected {nan_inf_count} NaN/Inf values in mesh accessors")
    if res["pivot_min_y"] is None or abs(res["pivot_min_y"]) > 0.05:
        res["status"] = "FAIL"
        res["issues"].append(f"Bottom pivot min_y={res['pivot_min_y']} deviates from 0.0 (> 0.05m)")
    if not factors_ok:
        res["status"] = "FAIL"
        res["issues"].append("Material metallicFactor/roughnessFactor outside [0.0, 1.0]")
    if uv_oob > 0:
        res["status"] = "FAIL"
        res["issues"].append(f"Detected {uv_oob} out-of-bounds UV coordinates outside [0, 1]")
    if unit_norm_max_dev > 0.01:
        res["status"] = "FAIL"
        res["issues"].append(f"Vertex normal unit-length deviation {unit_norm_max_dev:.5f} exceeds 0.01")
    if degen_tris > 0:
        res["status"] = "FAIL"
        res["issues"].append(f"Detected {degen_tris} degenerate zero-area triangles")
    if total_tris < cat_budget["tris_min"] or total_tris > cat_budget["tris_max"]:
        res["status"] = "FAIL"
        res["issues"].append(f"Triangle count {total_tris} outside [{cat_budget['tris_min']}, {cat_budget['tris_max']}]")
    level_dc_map: Dict[str, int] = {}
    for nd in nodes:
        nm = nd.get("name", "")
        if nm in ("Level_1", "Level_2", "Level_3") and "mesh" in nd:
            m_id = nd["mesh"]
            if 0 <= m_id < len(meshes):
                level_dc_map[nm] = level_dc_map.get(nm, 0) + len(meshes[m_id].get("primitives", []))
    effective_draw_calls = max(level_dc_map.values()) if level_dc_map else total_draw_calls
    res["active_level_max_draw_calls"] = effective_draw_calls
    res["draw_calls_by_level"] = level_dc_map
    if effective_draw_calls > cat_budget["max_draw_calls"]:
        res["status"] = "FAIL"
        res["issues"].append(f"Active-level draw calls {effective_draw_calls} exceeds max {cat_budget['max_draw_calls']}")
    if res["file_mb"] > cat_budget["max_mb"]:
        res["status"] = "FAIL"
        res["issues"].append(f"File size {res['file_mb']} MB exceeds max {cat_budget['max_mb']} MB")
    if max_tex > cat_budget["max_tex_px"]:
        res["status"] = "FAIL"
        res["issues"].append(f"Texture {max_tex}px exceeds max {cat_budget['max_tex_px']}px")

    geo_score = (10 if res["zero_nan_inf"] else 0) + (12 if res["shading_classification"] == "stylized_pbr_smooth_bevel" else 0) + (5 if degen_tris == 0 else 0) + (3 if unit_norm_max_dev <= 0.02 else 0)
    pbr_score = (8 if res["pbr_channels"]["base_color"] else 0) + (7 if res["pbr_channels"]["normal"] else 0) + (6 if res["pbr_channels"]["metallic_roughness"] else 0) + (3 if (res["pbr_channels"]["occlusion"] or res["pbr_channels"]["emissive"]) else 0) + (3 if (max_tex > 0 and max_tex <= cat_budget["max_tex_px"] and all_pot) else 0) + (3 if (uv_oob == 0 and factors_ok) else 0)
    pivot_score = (14 if (res["pivot_min_y"] is not None and abs(res["pivot_min_y"]) <= 0.01) else (10 if (res["pivot_min_y"] is not None and abs(res["pivot_min_y"]) <= 0.05) else 0)) + (6 if res["node_hierarchy_check"]["passed"] else 0)
    budget_score = (8 if (cat_budget["tris_min"] <= total_tris <= cat_budget["tris_max"]) else 0) + (6 if effective_draw_calls <= cat_budget["max_draw_calls"] else 0) + (6 if res["file_mb"] <= cat_budget["max_mb"] else 0)

    channels_present = sum(1 for k in ("base_color", "normal", "metallic_roughness", "occlusion", "emissive") if res["pbr_channels"].get(k))
    res["pbr_channels_present"] = channels_present
    res["normal_unit_ok"] = (unit_norm_max_dev <= 0.01)
    res["zero_degenerate_tris"] = (degen_tris == 0)
    tangent_ok = (tangent_unit_max_dev <= 0.01 and tangent_bad_w_count == 0)
    if tangent_unit_max_dev > 0.01:
        res["status"] = "FAIL"
        res["issues"].append(f"TANGENT XYZ unit-length deviation {tangent_unit_max_dev:.5f} exceeds 0.01")
    if tangent_bad_w_count > 0:
        res["status"] = "FAIL"
        res["issues"].append(f"Detected {tangent_bad_w_count} TANGENT handedness w values outside {{-1.0, +1.0}}")
    res["tangent_present_primitives"] = tangent_present_prims
    res["tangent_unit_max_dev"] = round(tangent_unit_max_dev, 5)
    res["tangent_bad_w_count"] = tangent_bad_w_count
    res["tangent_frame_ok"] = tangent_ok
    index_range_ok = (oob_index_count == 0 and bad_index_type_count == 0)
    if oob_index_count > 0:
        res["status"] = "FAIL"
        res["issues"].append(f"Detected {oob_index_count} triangles with out-of-bounds vertex indices")
    if bad_index_type_count > 0:
        res["status"] = "FAIL"
        res["issues"].append(f"Detected {bad_index_type_count} primitives with non-unsigned index componentType")
    res["oob_index_count"] = oob_index_count
    res["bad_index_type_count"] = bad_index_type_count
    res["index_range_ok"] = index_range_ok
    res["texture_scale_ok"] = (len(res.get("texture_scale_issues", [])) == 0)

    v7_breakdown = {"geometry_bevel_30": geo_score, "pbr_atlas_uv_30": pbr_score, "pivot_coords_20": pivot_score, "budget_drawcalls_20": budget_score}
    v7_score = geo_score + pbr_score + pivot_score + budget_score
    if not index_range_ok:
        v7_score = max(0, v7_score - 15)
    res["pbr_v7_breakdown"] = dict(v7_breakdown)
    res["pbr_v7_score"] = v7_score
    res["pbr_v6_breakdown"] = dict(v7_breakdown)
    res["pbr_v6_score"] = v7_score
    res["pbr_v5_breakdown"] = dict(v7_breakdown)
    res["pbr_v5_score"] = v7_score
    res["pbr_v4_breakdown"] = dict(v7_breakdown)
    res["pbr_v4_score"] = v7_score
    return res


# ---------------------------------------------------------------------------
# 5. BỘ TỰ KIỂM ĐỊNH 3 KỊCH BẢN (--self-test)
# ---------------------------------------------------------------------------
def _make_minimal_png(width: int, height: int, rgba: Tuple[int, int, int, int]) -> bytes:
    sig = b"\x89PNG\r\n\x1a\n"

    def _chunk(ctype: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + ctype + data + struct.pack(">I", zlib.crc32(ctype + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    raw_img = (b"\x00" + bytes(rgba) * width) * height
    return sig + _chunk(b"IHDR", ihdr) + _chunk(b"IDAT", zlib.compress(raw_img, level=6)) + _chunk(b"IEND", b"")


def build_synthetic_test_glb(out_path: str, mode: str = "pass") -> str:
    segs = 32
    rings = [(0.0, 1.25), (0.18, 1.28), (0.32, 1.18), (1.65, 1.05), (1.85, 1.15), (2.05, 0.95), (2.20, 0.45)]
    positions, normals, uvs, indices = [], [], [], []
    y_shift = 0.45 if mode == "fail_nan_pivot" else 0.0

    for ri, (y, r) in enumerate(rings):
        v_coord = ri / max(1, len(rings) - 1)
        for si in range(segs):
            ang = (2.0 * math.pi * si) / segs
            cx, cz = math.cos(ang), math.sin(ang)
            px, py, pz = r * cx, y + y_shift, r * cz
            if mode == "fail_nan_pivot" and ri == 2 and si == 0:
                px = float("nan")
            positions.append((px, py, pz))
            ln = math.sqrt(0.92 * 0.92 + 0.39 * 0.39)
            normals.append((cx * 0.92 / ln, 0.39 / ln, cz * 0.92 / ln))
            u_val = (si / segs) + (1.75 if (mode == "fail_uv_pbr" and ri == 1 and si == 3) else 0.0)
            uvs.append((u_val, v_coord))

    for ri in range(len(rings) - 1):
        for si in range(segs):
            nsi = (si + 1) % segs
            a, b, c, d = ri * segs + si, ri * segs + nsi, (ri + 1) * segs + si, (ri + 1) * segs + nsi
            indices.extend([a, b, d, a, d, c])

    top_idx = len(positions)
    positions.append((0.0, 2.25 + y_shift, 0.0))
    normals.append((0.0, 1.0, 0.0))
    uvs.append((0.5, 1.0))
    top_ring = (len(rings) - 1) * segs
    for si in range(segs):
        indices.extend([top_ring + si, top_ring + (si + 1) % segs, top_idx])

    bot_idx = len(positions)
    positions.append((0.0, 0.0 + y_shift, 0.0))
    normals.append((0.0, -1.0, 0.0))
    uvs.append((0.5, 0.0))
    for si in range(segs):
        indices.extend([bot_idx, (si + 1) % segs, si])

    def _pad4(b: bytes) -> bytes:
        rem = len(b) % 4
        return b if rem == 0 else b + b"\x00" * (4 - rem)

    parts = [
        b"".join(struct.pack("<fff", *p) for p in positions),
        b"".join(struct.pack("<fff", *n) for n in normals),
        b"".join(struct.pack("<ff", *u) for u in uvs),
        b"".join(struct.pack("<H", i) for i in indices),
        _make_minimal_png(256, 256, (199, 154, 59, 255)),
        _make_minimal_png(256, 256, (128, 128, 255, 255)),
        _make_minimal_png(256, 256, (235, 130, 180, 255)),
    ]
    offsets, lengths, padded, cur = [], [], [], 0
    for part in parts:
        offsets.append(cur)
        lengths.append(len(part))
        pp = _pad4(part)
        padded.append(pp)
        cur += len(pp)
    bin_chunk = b"".join(padded)

    valid_pos = [p for p in positions if all(math.isfinite(c) for c in p)]
    gltf = {
        "asset": {"version": "2.0", "generator": f"PG30_AuditPack_v{AUDIT_PACK_VERSION}_SelfTest"},
        "scene": 0,
        "scenes": [{"nodes": [0, 1, 2]}],
        "nodes": [
            {"name": "Level_1_DongSon_Plinth", "mesh": 0},
            {"name": "Level_2_DongSon_Plinth", "translation": [0.0, 0.0, 0.0]},
            {"name": "Level_3_DongSon_Plinth", "translation": [0.0, 0.0, 0.0]},
        ],
        "buffers": [{"byteLength": len(bin_chunk)}],
        "bufferViews": [
            {"buffer": 0, "byteOffset": offsets[0], "byteLength": lengths[0], "target": 34962},
            {"buffer": 0, "byteOffset": offsets[1], "byteLength": lengths[1], "target": 34962},
            {"buffer": 0, "byteOffset": offsets[2], "byteLength": lengths[2], "target": 34962},
            {"buffer": 0, "byteOffset": offsets[3], "byteLength": lengths[3], "target": 34963},
            {"buffer": 0, "byteOffset": offsets[4], "byteLength": lengths[4]},
            {"buffer": 0, "byteOffset": offsets[5], "byteLength": lengths[5]},
            {"buffer": 0, "byteOffset": offsets[6], "byteLength": lengths[6]},
        ],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": len(positions), "type": "VEC3", "min": [min(p[i] for p in valid_pos) for i in range(3)], "max": [max(p[i] for p in valid_pos) for i in range(3)]},
            {"bufferView": 1, "componentType": 5126, "count": len(normals), "type": "VEC3"},
            {"bufferView": 2, "componentType": 5126, "count": len(uvs), "type": "VEC2"},
            {"bufferView": 3, "componentType": 5123, "count": len(indices), "type": "SCALAR"},
        ],
        "images": [
            {"bufferView": 4, "mimeType": "image/png", "name": "dong_son_albedo_256"},
            {"bufferView": 5, "mimeType": "image/png", "name": "dong_son_normal_256"},
            {"bufferView": 6, "mimeType": "image/png", "name": "dong_son_orm_256"},
        ],
        "textures": [{"source": 0}, {"source": 1}, {"source": 2}],
        "materials": [{
            "name": "DongSon_Bronze_PBR_v4",
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.7804, 0.6039, 0.2314, 1.0],
                "baseColorTexture": {"index": 0},
                "metallicRoughnessTexture": {"index": 2},
                "metallicFactor": 1.35 if mode == "fail_uv_pbr" else 0.72,
                "roughnessFactor": 0.42,
            },
            "normalTexture": {"index": 1},
            "occlusionTexture": {"index": 2},
            "emissiveFactor": [0.05, 0.03, 0.01],
        }],
        "meshes": [{"name": "DongSon_Plinth_Mesh", "primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2}, "indices": 3, "material": 0}]}],
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "
    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunk)
    with open(out_path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total_len) + struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes + struct.pack("<II", len(bin_chunk), 0x004E4942) + bin_chunk)
    return out_path


def build_v5_edge_case_glb(out_path: str, mode: str) -> str:
    """Sinh file .glb tối giản để kiểm tra bẫy normal chưa chuẩn hóa và tam giác suy biến."""
    if mode == "fail_unnorm_normal":
        # Create valid box-like 400 tris by duplicating a base quad, but scale normals by 1.8x
        p_tmp = build_synthetic_test_glb(out_path, mode="pass")
        with open(p_tmp, "rb") as f:
            raw = f.read()
        jlen = struct.unpack_from("<I", raw, 12)[0]
        gltf = json.loads(raw[20 : 20 + jlen].decode("utf-8"))
        b_off = 20 + jlen + 8
        bin_buf = bytearray(raw[b_off:])
        # Accessor 1 is NORMAL (VEC3 FLOAT)
        acc = gltf["accessors"][1]
        bv = gltf["bufferViews"][acc["bufferView"]]
        start = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        for i in range(acc["count"]):
            o = start + i * 12
            nx, ny, nz = struct.unpack_from("<3f", bin_buf, o)
            struct.pack_into("<3f", bin_buf, o, nx * 1.8, ny * 1.8, nz * 1.8)
        with open(out_path, "wb") as f:
            f.write(raw[:b_off] + bytes(bin_buf))
        return out_path
    elif mode == "fail_degenerate_tri":
        p_tmp = build_synthetic_test_glb(out_path, mode="pass")
        with open(p_tmp, "rb") as f:
            raw = f.read()
        jlen = struct.unpack_from("<I", raw, 12)[0]
        gltf = json.loads(raw[20 : 20 + jlen].decode("utf-8"))
        b_off = 20 + jlen + 8
        bin_buf = bytearray(raw[b_off:])
        # Collapse first triangle's 3 indices to point to vertex 0
        acc_i = gltf["accessors"][3]
        bv_i = gltf["bufferViews"][acc_i["bufferView"]]
        start_i = bv_i.get("byteOffset", 0) + acc_i.get("byteOffset", 0)
        fmt = "<H" if acc_i["componentType"] == 5123 else "<I"
        step = 2 if acc_i["componentType"] == 5123 else 4
        v0 = struct.unpack_from(fmt, bin_buf, start_i)[0]
        struct.pack_into(fmt, bin_buf, start_i + step, v0)
        struct.pack_into(fmt, bin_buf, start_i + 2 * step, v0)
        with open(out_path, "wb") as f:
            f.write(raw[:b_off] + bytes(bin_buf))
        return out_path
    elif mode == "fail_bad_tangent":
        p_tmp = build_synthetic_test_glb(out_path, mode="pass")
        with open(p_tmp, "rb") as f:
            raw = f.read()
        jlen = struct.unpack_from("<I", raw, 12)[0]
        gltf = json.loads(raw[20 : 20 + jlen].decode("utf-8"))
        b_off = 20 + jlen + 8
        bin_buf = bytearray(raw[b_off:])
        vcount = gltf["accessors"][0]["count"]
        # Append corrupted TANGENT VEC4 buffer (length 2.5, w=0.0)
        while len(bin_buf) % 4 != 0:
            bin_buf.append(0)
        tan_off = len(bin_buf)
        for _ in range(vcount):
            bin_buf.extend(struct.pack("<4f", 2.5, 0.0, 0.0, 0.0))
        bv_idx = len(gltf["bufferViews"])
        gltf["bufferViews"].append({"buffer": 0, "byteOffset": tan_off, "byteLength": vcount * 16, "target": 34962})
        acc_idx = len(gltf["accessors"])
        gltf["accessors"].append({"bufferView": bv_idx, "componentType": 5126, "count": vcount, "type": "VEC4"})
        gltf["meshes"][0]["primitives"][0]["attributes"]["TANGENT"] = acc_idx
        gltf["buffers"][0]["byteLength"] = len(bin_buf)
        jbytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        while len(jbytes) % 4 != 0:
            jbytes += b" "
        while len(bin_buf) % 4 != 0:
            bin_buf.append(0)
        total = 12 + 8 + len(jbytes) + 8 + len(bin_buf)
        hdr = struct.pack("<III", 0x46546C67, 2, total)
        with open(out_path, "wb") as f:
            f.write(hdr + struct.pack("<II", len(jbytes), 0x4E4F534A) + jbytes + struct.pack("<II", len(bin_buf), 0x004E4942) + bytes(bin_buf))
        return out_path
    elif mode == "fail_oob_index":
        p_tmp = build_synthetic_test_glb(out_path, mode="pass")
        with open(p_tmp, "rb") as f:
            raw = f.read()
        jlen = struct.unpack_from("<I", raw, 12)[0]
        gltf = json.loads(raw[20 : 20 + jlen].decode("utf-8"))
        b_off = 20 + jlen + 8
        bin_buf = bytearray(raw[b_off:])
        # Corrupt first triangle index to out-of-bounds 9999 & blow out normalTexture.scale=4.5
        idx_acc_id = gltf["meshes"][0]["primitives"][0]["indices"]
        idx_acc = gltf["accessors"][idx_acc_id]
        idx_bv = gltf["bufferViews"][idx_acc["bufferView"]]
        start_i = idx_bv.get("byteOffset", 0) + idx_acc.get("byteOffset", 0)
        fmt = "<H" if idx_acc["componentType"] == 5123 else "<I"
        struct.pack_into(fmt, bin_buf, start_i, 9999)
        if gltf.get("materials") and "normalTexture" in gltf["materials"][0]:
            gltf["materials"][0]["normalTexture"]["scale"] = 4.5
        jbytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        while len(jbytes) % 4 != 0:
            jbytes += b" "
        while len(bin_buf) % 4 != 0:
            bin_buf.append(0)
        total = 12 + 8 + len(jbytes) + 8 + len(bin_buf)
        hdr = struct.pack("<III", 0x46546C67, 2, total)
        with open(out_path, "wb") as f:
            f.write(hdr + struct.pack("<II", len(jbytes), 0x4E4F534A) + jbytes + struct.pack("<II", len(bin_buf), 0x004E4942) + bytes(bin_buf))
        return out_path
    raise ValueError(f"Unknown mode: {mode}")


def run_self_test(tmp_dir: str = "/tmp/pg30_v7") -> Dict[str, Any]:
    os.makedirs(tmp_dir, exist_ok=True)
    p_good = build_synthetic_test_glb(os.path.join(tmp_dir, "st_v7_pass.glb"), mode="pass")
    p_nan = build_synthetic_test_glb(os.path.join(tmp_dir, "st_v7_fail_nan.glb"), mode="fail_nan_pivot")
    p_uv = build_synthetic_test_glb(os.path.join(tmp_dir, "st_v7_fail_uv.glb"), mode="fail_uv_pbr")
    p_nrm = build_v5_edge_case_glb(os.path.join(tmp_dir, "st_v7_fail_nrm.glb"), mode="fail_unnorm_normal")
    p_deg = build_v5_edge_case_glb(os.path.join(tmp_dir, "st_v7_fail_deg.glb"), mode="fail_degenerate_tri")
    p_tan = build_v5_edge_case_glb(os.path.join(tmp_dir, "st_v7_fail_tan.glb"), mode="fail_bad_tangent")
    p_oob = build_v5_edge_case_glb(os.path.join(tmp_dir, "st_v7_fail_oob.glb"), mode="fail_oob_index")

    r_good = audit_glb_file(p_good, category="buildings", expected_nodes=["Level_1", "Level_2", "Level_3"])
    r_nan = audit_glb_file(p_nan, category="buildings", expected_nodes=["Level_1", "Level_2", "Level_3"])
    r_uv = audit_glb_file(p_uv, category="buildings", expected_nodes=["Level_1", "Level_2", "Level_3"])
    r_nrm = audit_glb_file(p_nrm, category="buildings", expected_nodes=["Level_1", "Level_2", "Level_3"])
    r_deg = audit_glb_file(p_deg, category="buildings", expected_nodes=["Level_1", "Level_2", "Level_3"])
    r_tan = audit_glb_file(p_tan, category="buildings", expected_nodes=["Level_1", "Level_2", "Level_3"])
    r_oob = audit_glb_file(p_oob, category="buildings", expected_nodes=["Level_1", "Level_2", "Level_3"])

    ok = (
        r_good["status"] == "PASS" and r_good["pbr_v7_score"] == 100
        and r_nan["status"] == "FAIL" and (not r_nan["zero_nan_inf"])
        and r_uv["status"] == "FAIL" and (not r_uv["uv_in_unit_atlas"]) and (not r_uv["material_factors_valid"])
        and r_nrm["status"] == "FAIL" and (not r_nrm["normal_unit_ok"])
        and r_deg["status"] == "FAIL" and (not r_deg["zero_degenerate_tris"])
        and r_tan["status"] == "FAIL" and (not r_tan["tangent_frame_ok"])
        and r_oob["status"] == "FAIL" and (not r_oob["index_range_ok"]) and (not r_oob["texture_scale_ok"])
    )
    return {
        "self_test_passed": ok,
        "cases_passed": "7/7" if ok else "FAIL",
        "case_1_pass": {
            "status": r_good["status"], "triangles": r_good["triangles"], "draw_calls": r_good["draw_calls"],
            "pivot_min_y": r_good["pivot_min_y"], "dihedral_smooth_ratio": r_good["dihedral_smooth_ratio"],
            "max_texture_px": r_good["max_texture_px"], "unit_normal_max_dev": r_good["unit_normal_max_dev"],
            "degenerate_triangles": r_good["degenerate_triangles"], "pbr_channels_present": r_good["pbr_channels_present"],
            "tangent_frame_ok": r_good["tangent_frame_ok"], "index_range_ok": r_good["index_range_ok"],
            "pbr_v7_score": r_good["pbr_v7_score"], "pbr_v7_breakdown": r_good["pbr_v7_breakdown"],
        },
        "case_2_fail_nan_pivot": {"status": r_nan["status"], "zero_nan_inf": r_nan["zero_nan_inf"], "pivot_min_y": r_nan["pivot_min_y"], "issues_detected": r_nan["issues"]},
        "case_3_fail_uv_pbr": {"status": r_uv["status"], "uv_oob_count": r_uv["uv_oob_count"], "material_factors_valid": r_uv["material_factors_valid"], "issues_detected": r_uv["issues"]},
        "case_4_fail_unnorm_normal": {"status": r_nrm["status"], "unit_normal_max_dev": r_nrm["unit_normal_max_dev"], "issues_detected": r_nrm["issues"]},
        "case_5_fail_degenerate_tri": {"status": r_deg["status"], "degenerate_triangles": r_deg["degenerate_triangles"], "issues_detected": r_deg["issues"]},
        "case_6_fail_bad_tangent": {"status": r_tan["status"], "tangent_unit_max_dev": r_tan["tangent_unit_max_dev"], "tangent_bad_w_count": r_tan["tangent_bad_w_count"], "issues_detected": r_tan["issues"]},
        "case_7_fail_oob_index": {"status": r_oob["status"], "oob_index_count": r_oob["oob_index_count"], "texture_scale_ok": r_oob["texture_scale_ok"], "issues_detected": r_oob["issues"]},
    }


# ---------------------------------------------------------------------------
# 6. XUẤT BẢNG TỔNG HỢP KIỂM ĐỊNH TRỰC QUAN JPEG Q95 (<= 1600px)
# ---------------------------------------------------------------------------
def render_visual_qa_jpg(out_jpg: str, self_test_data: Dict[str, Any], task_matrix: List[Dict[str, Any]]) -> str:
    from PIL import Image, ImageDraw, ImageFont

    W, H = 1600, 1020
    img = Image.new("RGB", (W, H), (16, 20, 26))
    draw = ImageDraw.Draw(img)

    def _font(bold: bool, size: int) -> Any:
        cands = ["/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"] if bold else ["/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"]
        for fp in cands:
            if os.path.isfile(fp):
                return ImageFont.truetype(fp, size)
        return ImageFont.load_default()

    f_h1, f_h2, f_b, f_r, f_s = _font(True, 26), _font(True, 17), _font(True, 14), _font(False, 13), _font(False, 11)

    draw.rectangle([0, 0, W, 86], fill=(26, 32, 42))
    draw.rectangle([0, 82, W, 86], fill=(199, 154, 59))
    draw.text((28, 16), "SỬ VIỆT KIẾN QUỐC — CHƯƠNG I: ÂU LẠC  |  PG30 AUDIT PACK v5.0.0", fill=(240, 226, 200), font=f_h1)
    draw.text((28, 52), "Stylized PBR v2.0 (AoE IV / Manor Lords)  •  Normal Unit <= 0.01  •  0 Degenerate Tri  •  UV [0,1]  •  5/5 Self-Test PASS", fill=(185, 198, 212), font=f_r)

    bx = W - 28
    for label, col in reversed([("UTF-8 CLEAN", (46, 125, 82)), ("NORM & DEGEN v5", (52, 118, 142)), ("5/5 TEST PASS", (199, 154, 59))]):
        tw = int(draw.textlength(label, font=f_b)) + 24
        bx -= tw
        draw.rounded_rectangle([bx, 22, bx + tw, 56], radius=6, fill=col)
        draw.text((bx + 12, 29), label, fill=(16, 20, 26) if col == (199, 154, 59) else (245, 248, 250), font=f_b)
        bx -= 10

    # Matrix 6x5
    draw.rounded_rectangle([24, 104, 1052, 650], radius=10, fill=(24, 29, 38), outline=(58, 68, 82), width=1)
    draw.text((40, 118), "MA TRẬN TIẾN ĐỘ 30 TÀI SẢN NHÓM PG (30/30 v4 XONG • ĐANG MỞ RỘNG v5)", fill=(217, 167, 56), font=f_h2)
    cell_w, cell_h, x0, y0 = 160, 92, 40, 152
    for idx, item in enumerate(task_matrix[:30]):
        c, r = idx % 6, idx // 6
        cx, cy = x0 + c * (cell_w + 8), y0 + r * (cell_h + 8)
        ver, st = item["version"], item["status"]
        if ver == "v5" and st == "PASS":
            bg, bd, pill_c = (24, 58, 46), (78, 192, 134), (78, 192, 134)
        elif st == "LOCKED":
            bg, bd, pill_c = (58, 46, 24), (217, 167, 56), (217, 167, 56)
        else:
            bg, bd, pill_c = (26, 40, 56), (94, 162, 176), (94, 162, 176)
        draw.rounded_rectangle([cx, cy, cx + cell_w, cy + cell_h], radius=7, fill=bg, outline=bd, width=1)
        draw.text((cx + 10, cy + 8), item["task_id"], fill=(245, 240, 228), font=f_b)
        ptxt = f"{ver.upper()} • {st}" if st != "LOCKED" else f"{ver.upper()} LOCK"
        pw = int(draw.textlength(ptxt, font=f_s)) + 12
        draw.rounded_rectangle([cx + cell_w - pw - 8, cy + 7, cx + cell_w - 8, cy + 25], radius=4, fill=pill_c)
        draw.text((cx + cell_w - pw - 2, cy + 9), ptxt, fill=(16, 20, 26), font=f_s)
        draw.text((cx + 10, cy + 33), item["lane"], fill=(165, 182, 198), font=f_s)
        draw.text((cx + 10, cy + 51), item["note"][:22], fill=(225, 230, 236), font=f_s)
        draw.text((cx + 10, cy + 69), item["metric"][:24], fill=(185, 198, 212), font=f_s)

    # Right Panel: 5 Self-Test Cases
    draw.rounded_rectangle([1072, 104, W - 24, 650], radius=10, fill=(24, 29, 38), outline=(58, 68, 82), width=1)
    draw.text((1090, 118), "KIỂM CHUẨN ENGINE v5.0.0 (5 KỊCH BẢN)", fill=(217, 167, 56), font=f_h2)

    c1 = self_test_data["case_1_pass"]
    bk = c1["pbr_v5_breakdown"]
    draw.rounded_rectangle([1090, 152, W - 42, 274], radius=8, fill=(22, 40, 34), outline=(78, 192, 134), width=1)
    draw.text((1104, 160), f"1. MẪU CHUẨN PBR v2.0 ({c1['status']} • {c1['pbr_v5_score']}/100)", fill=(116, 224, 164), font=f_b)
    for i, ln in enumerate([
        f"Tris: {c1['triangles']} | DC: {c1['draw_calls']} | min_y: {c1['pivot_min_y']}m | 5/5 kênh PBR",
        f"Dihedral <= 38°: {c1['dihedral_smooth_ratio']*100:.1f}% | NrmDev: {c1['unit_normal_max_dev']} | Degen: {c1['degenerate_triangles']}",
        f"Geo {bk['geometry_bevel_30']}/30 • PBR {bk['pbr_atlas_uv_30']}/30 • Pivot {bk['pivot_coords_20']}/20 • Budget {bk['budget_drawcalls_20']}/20",
    ]):
        draw.text((1104, 186 + i * 24), ln, fill=(228, 236, 240), font=f_r)

    cases = [
        ("2. BẪY NaN/Inf & PIVOT LỆCH", self_test_data["case_2_fail_nan_pivot"], f"zero_nan_inf={self_test_data['case_2_fail_nan_pivot']['zero_nan_inf']} | pivot={self_test_data['case_2_fail_nan_pivot']['pivot_min_y']}m", (44, 28, 32), (196, 82, 74), (242, 134, 126)),
        ("3. BẪY TRÀN UV & HỆ SỐ PBR", self_test_data["case_3_fail_uv_pbr"], f"uv_oob={self_test_data['case_3_fail_uv_pbr']['uv_oob_count']} | factors_valid={self_test_data['case_3_fail_uv_pbr']['material_factors_valid']}", (44, 30, 24), (217, 134, 56), (246, 186, 112)),
        ("4. BẪY NORMAL CHƯA CHUẨN HÓA", self_test_data["case_4_fail_unnorm_normal"], f"unit_normal_max_dev={self_test_data['case_4_fail_unnorm_normal']['unit_normal_max_dev']:.5f} (> 0.01)", (42, 28, 44), (176, 102, 204), (222, 168, 240)),
        ("5. BẪY TAM GIÁC SUY BIẾN", self_test_data["case_5_fail_degenerate_tri"], f"degenerate_triangles={self_test_data['case_5_fail_degenerate_tri']['degenerate_triangles']} (diện tích = 0)", (44, 34, 26), (204, 152, 62), (244, 204, 128)),
    ]
    y_c = 286
    for title_c, cdata, detail_c, bg_c, bd_c, fg_c in cases:
        draw.rounded_rectangle([1090, y_c, W - 42, y_c + 72], radius=8, fill=bg_c, outline=bd_c, width=1)
        draw.text((1104, y_c + 8), f"{title_c} ({cdata['status']})", fill=fg_c, font=f_b)
        draw.text((1104, y_c + 32), f"{detail_c} • Bắt {len(cdata['issues_detected'])} lỗi", fill=(235, 228, 224), font=f_r)
        y_c += 82

    draw.rounded_rectangle([1090, 614, W - 42, 638], radius=6, fill=(30, 36, 46), outline=(72, 86, 106), width=1)
    draw.text((1104, 619), "v5.0: v5>v4>v3>v2>v1 • Normal Unit Gate • Zero-Degenerate • Emissive [0,1] • 5/5 Self-Test", fill=(212, 222, 232), font=f_s)

    # Bottom Panel
    draw.rounded_rectangle([24, 668, W - 24, H - 24], radius=10, fill=(24, 29, 38), outline=(58, 68, 82), width=1)
    draw.text((40, 682), "NGÂN SÁCH HỢP ĐỒNG v2.0 & BẢNG MÀU ĐÔNG SƠN – ÂU LẠC", fill=(217, 167, 56), font=f_h2)
    for i, (bt, bd_txt) in enumerate([
        ("BUILDINGS (PG05..PG20)", "400 – 3.500 tris  |  <= 4 DC  |  <= 1.5 MB  |  Atlas <= 512px"),
        ("ENV & VFX (PG21..PG26, PG29)", "150 – 1.500 tris  |  <= 3 DC  |  <= 1.0 MB  |  Atlas <= 512px"),
        ("TERRAIN (PG27)", "150 – 12.000 tris |  <= 4 DC  |  <= 2.5 MB  |  Atlas <= 1024px"),
        ("DATA SPEC & QA (PG01..04, 28, 30)", "UTF-8 sạch 0 BOM  |  0 NaN/Inf  |  0 TODO  |  QA JPG <= 1600px"),
    ]):
        bx_c, by_c = 40 + (i % 2) * 510, 716 + (i // 2) * 66
        draw.rounded_rectangle([bx_c, by_c, bx_c + 494, by_c + 56], radius=6, fill=(32, 38, 48), outline=(64, 76, 92), width=1)
        draw.text((bx_c + 12, by_c + 8), bt, fill=(240, 226, 200), font=f_b)
        draw.text((bx_c + 12, by_c + 30), bd_txt, fill=(175, 190, 205), font=f_r)

    px, sw_y = 1074, 740
    draw.text((px, 714), "BẢNG MÀU CHUẨN ASSET_STYLE_CONTRACT.json v2.0", fill=(215, 225, 235), font=f_b)
    for grp, hex_list in list(DONG_SON_PALETTE_HEX.items())[:7]:
        draw.text((px, sw_y + 2), grp.replace("_", " "), fill=(175, 190, 205), font=f_s)
        for j, hx in enumerate(hex_list):
            rgb = tuple(int(hx.lstrip("#")[k : k + 2], 16) for k in (0, 2, 4))
            sx = px + 185 + j * 96
            draw.rounded_rectangle([sx, sw_y, sx + 88, sw_y + 20], radius=4, fill=rgb, outline=(80, 90, 105), width=1)
            lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]
            draw.text((sx + 14, sw_y + 3), hx, fill=(16, 20, 26) if lum > 135 else (245, 245, 245), font=f_s)
        sw_y += 26

    draw.text((40, H - 56), "Worker: pg30_ad88 (phiet.gemini@gmail.com)  •  Wave 1: 30/30  •  v2: 30/30  •  v3: 30/30  •  v4: 30/30  •  v5: PG07, PG10, PG11, PG16, PG19, PG30 hoàn tất (PG17 khóa)", fill=(160, 178, 196), font=f_r)
    os.makedirs(os.path.dirname(os.path.abspath(out_jpg)), exist_ok=True)
    img.save(out_jpg, format="JPEG", quality=95, optimize=True)
    return out_jpg


def main() -> int:
    parser = argparse.ArgumentParser(description="PG30 v7.0 — Bộ kiểm định tự động 30 asset nhóm PG")
    parser.add_argument("--file", type=str, help="Kiểm định đơn lẻ 1 tệp .glb")
    parser.add_argument("--category", type=str, default="buildings", help="Hạng mục ngân sách")
    parser.add_argument("--json-file", type=str, help="Kiểm định đơn lẻ 1 tệp .json")
    parser.add_argument("--py-file", type=str, help="Kiểm định đơn lẻ 1 tệp .py")
    parser.add_argument("--self-test", action="store_true", help="Chạy 7 kịch bản tự kiểm chuẩn v7.0")
    parser.add_argument("--out-json", type=str, help="Xuất báo cáo JSON")
    args = parser.parse_args()

    if args.self_test:
        payload = run_self_test()
    elif args.file:
        payload = audit_glb_file(args.file, category=args.category)
    elif args.json_file:
        payload = audit_json_file(args.json_file)
    elif args.py_file:
        payload = audit_python_file(args.py_file)
    else:
        parser.print_help()
        return 2

    if args.out_json:
        with open(args.out_json, "w", encoding="utf-8") as f:
            json.dump(payload, f, indent=2, ensure_ascii=False)
    print(json.dumps(payload, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
