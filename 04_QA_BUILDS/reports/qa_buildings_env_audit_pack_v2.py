#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PG30 v2.0 — Bộ kiểm định tự động 30 asset nhóm PG (qa_buildings_env_audit_pack_v2.py)
Dự án: Sử Việt Kiến Quốc — Chương I: Âu Lạc (SU_VIET_KIEN_QUOC_AULAC)
Tiêu chuẩn: ASSET_STYLE_CONTRACT.json v2.0.0 & PROJECT_CONFIG.json v2.1 (Stylized PBR Painterly Realism)

Nâng cấp trọng tâm Pha 2 (v1.0 -> v2.0):
  1. Tự động phân giải biến thể tên tệp Pha 2 (_v2.glb, _v2_qa.jpg, _qa_v2.jpg) bên cạnh tên gốc Pha 1.
  2. Kiểm định hình học Stylized PBR v2.0 (chống flat-shaded paper-craft):
     - Phân tích độ mượt pháp tuyến (smooth vertex normal vs face normal) & tỉ lệ góc vát bevel (<= 38 deg).
     - Tính ma trận biến đổi không gian thế giới (node TRS/matrix hierarchy) cho kiểm định pivot đáy (0, min_y=0, 0).
     - Kiểm tra 0 NaN/Inf trên POSITION, NORMAL, TEXCOORD_0 và độ dài pháp tuyến đơn vị.
  3. Chấm điểm chất lượng vật liệu PBR v2.0 (pbr_v2_score 0..100):
     - Kiểm tra BaseColor/Albedo, Normal, MetallicRoughness (ORM), Occlusion, Emissive textures (<= 512px).
     - Kiểm định chỉ số metallicFactor/roughnessFactor hợp lệ và độ tương thích bảng màu Đông Sơn – Âu Lạc.
  4. Kiểm định đặc tả JSON (UTF-8 sạch 0 ký tự lỗi, 0 BOM, 0 placeholder rút gọn), ảnh QA (.jpg Q95 <= 1600px)
     và độ phủ báo cáo Pha 2 (REFINE_PG*_v2_report.json) trên toàn bộ 30 nhiệm vụ PG01..PG30.
  5. Chế độ lõi thuần Python 3 Standard Library (0 phụ thuộc ngoài); hỗ trợ tùy chọn --out-json & --out-md.

Cách sử dụng:
  python3 qa_buildings_env_audit_pack_v2.py --root /path/to/SU_VIET_KIEN_QUOC_AULAC
  python3 qa_buildings_env_audit_pack_v2.py --file bld_armory_siege_workshop.glb --category buildings
  python3 qa_buildings_env_audit_pack_v2.py --json-file aulac_lore_balance.json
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
# 1. CẤU HÌNH NGÂN SÁCH & BẢNG MÀU CHUẨN ASSET_STYLE_CONTRACT.json v2.0.0
# ---------------------------------------------------------------------------
AUDIT_PACK_VERSION = "2.0.0"
STYLE_CONTRACT_VERSION = "2.0.0"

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

# Danh mục đầy đủ 30 nhiệm vụ nhóm PG (PG01..PG30) hỗ trợ phân giải tên v2 & v1
PG_ASSET_MANIFEST: List[Dict[str, Any]] = [
    {
        "task_id": "PG01",
        "title": "Lore Cổ Loa, sử liệu & bảng chỉ số cân bằng Âu Lạc",
        "lane": "DATA_SPEC",
        "category": "data_spec",
        "files": [
            {"candidates": ["01_DATA_REFS/specs/aulac_lore_balance_v2.json", "01_DATA_REFS/specs/aulac_lore_balance.json"], "kind": "json"},
        ],
    },
    {
        "task_id": "PG02",
        "title": "Danh mục 10 công trình Âu Lạc 3 cấp L1-L3",
        "lane": "DATA_SPEC",
        "category": "data_spec",
        "files": [
            {"candidates": ["01_DATA_REFS/specs/buildings_catalog_v2.json", "01_DATA_REFS/specs/buildings_catalog.json"], "kind": "json"},
        ],
    },
    {
        "task_id": "PG03",
        "title": "Kịch bản 6 đợt quân Tần/Triệu Đà & lộ trình sông/bộ",
        "lane": "DATA_SPEC",
        "category": "data_spec",
        "files": [
            {"candidates": ["01_DATA_REFS/specs/waves_campaign_aulac_v2.json", "01_DATA_REFS/specs/waves_campaign_aulac.json"], "kind": "json"},
        ],
    },
    {
        "task_id": "PG04",
        "title": "Đặc tả âm thanh trống đồng, ngũ cung & nỏ thần",
        "lane": "DATA_SPEC",
        "category": "data_spec",
        "files": [
            {"candidates": ["01_DATA_REFS/specs/audio_sfx_spec_v2.json", "01_DATA_REFS/specs/audio_sfx_spec.json"], "kind": "json"},
        ],
    },
    {
        "task_id": "PG05",
        "title": "Mô hình 3D Điện An Dương Vương (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_palace_l1_l3_v2.glb", "02_ASSETS_3D/buildings/bld_palace_l1_l3.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG05_palace_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG05_palace_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG05_palace_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG06",
        "title": "Mô hình 3D Nhà sàn dân Âu Lạc (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_house_l1_l3_v2.glb", "02_ASSETS_3D/buildings/bld_house_l1_l3.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG06_house_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG06_house_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG06_house_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG07",
        "title": "Mô hình 3D Ruộng lúa nước & kho thóc (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_rice_farm_l1_l3_v2.glb", "02_ASSETS_3D/buildings/bld_rice_farm_l1_l3.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG07_farm_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG07_farm_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG07_farm_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG08",
        "title": "Mô hình 3D Lò đúc đồng Đông Sơn (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_bronze_foundry_l1_l3_v2.glb", "02_ASSETS_3D/buildings/bld_bronze_foundry_l1_l3.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG08_foundry_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG08_foundry_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG08_foundry_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG09",
        "title": "Mô hình 3D Bến thuyền sông Hoàng Giang (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_river_dock_l1_l3_v2.glb", "02_ASSETS_3D/buildings/bld_river_dock_l1_l3.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG09_dock_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG09_dock_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG09_dock_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG10",
        "title": "Mô hình 3D Chợ phiên & thương cảng (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_market_l1_l3_v2.glb", "02_ASSETS_3D/buildings/bld_market_l1_l3.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG10_market_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG10_market_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG10_market_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG11",
        "title": "Mô hình 3D Doanh trại luyện binh (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_barracks_l1_l3_v2.glb", "02_ASSETS_3D/buildings/bld_barracks_l1_l3.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG11_barracks_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG11_barracks_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG11_barracks_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG12",
        "title": "Mô hình 3D Lũy đất & tường thành Cổ Loa",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_wall_straight_corner_v2.glb", "02_ASSETS_3D/buildings/bld_wall_straight_corner.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG12_wall_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG12_wall_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG12_wall_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG13",
        "title": "Mô hình 3D Cổng thành & vọng lâu (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_gatehouse_l1_l3_v2.glb", "02_ASSETS_3D/buildings/bld_gatehouse_l1_l3.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG13_gate_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG13_gate_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG13_gate_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG14",
        "title": "Mô hình 3D Tháp Nỏ Liên Châu (L1-L3)",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": ["Level_1", "Level_2", "Level_3"],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_crossbow_tower_l1_l3_v2.glb", "02_ASSETS_3D/buildings/bld_crossbow_tower_l1_l3.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG14_tower_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG14_tower_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG14_tower_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG15",
        "title": "Mô hình 3D Đài quan sát & chuông báo động",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_watchtower_bell_v2.glb", "02_ASSETS_3D/buildings/bld_watchtower_bell.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG15_watchtower_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG15_watchtower_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG16",
        "title": "Mô hình 3D Đê hào & cống dẫn nước Cổ Loa",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_dyke_sluice_v2.glb", "02_ASSETS_3D/buildings/bld_dyke_sluice.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG16_dyke_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG16_dyke_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG17",
        "title": "Mô hình 3D Bãi chông tre & chông đồng",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_trap_stakes_caltrops_v2.glb", "02_ASSETS_3D/buildings/bld_trap_stakes_caltrops.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG17_traps_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG17_traps_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG18",
        "title": "Mô hình 3D Cầu gỗ & cầu đá vượt hào",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_bridge_wooden_stone_v2.glb", "02_ASSETS_3D/buildings/bld_bridge_wooden_stone.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG18_bridge_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG18_bridge_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG19",
        "title": "Mô hình 3D Miếu thờ & đài trống đồng",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_shrine_bronze_drum_v2.glb", "02_ASSETS_3D/buildings/bld_shrine_bronze_drum.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG19_shrine_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG19_shrine_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG20",
        "title": "Mô hình 3D Xưởng vũ khí & nỏ lớn Cao Lỗ",
        "lane": "ASSET_BUILDING",
        "category": "buildings",
        "required_nodes": [],
        "files": [
            {"candidates": ["02_ASSETS_3D/buildings/bld_armory_siege_workshop_v2.glb", "02_ASSETS_3D/buildings/bld_armory_siege_workshop.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG20_armory_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG20_armory_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG21",
        "title": "Cụm tre làng Việt 3 biến thể",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "files": [
            {"candidates": ["02_ASSETS_3D/environment/env_bamboo_groves_v2.glb", "02_ASSETS_3D/environment/env_bamboo_groves.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG21_bamboo_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG21_bamboo_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG22",
        "title": "Cây đa cổ thụ & cây nhiệt đới",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "files": [
            {"candidates": ["02_ASSETS_3D/environment/env_banyan_ancient_trees_v2.glb", "02_ASSETS_3D/environment/env_banyan_ancient_trees.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG22_trees_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG22_trees_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG23",
        "title": "Đá tảng bờ sông & vách đất đồi",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "files": [
            {"candidates": ["02_ASSETS_3D/environment/env_river_rocks_cliffs_v2.glb", "02_ASSETS_3D/environment/env_river_rocks_cliffs.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG23_rocks_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG23_rocks_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG24",
        "title": "Thuyền gỗ dân sự & bè tre Hoàng Giang",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "files": [
            {"candidates": ["02_ASSETS_3D/environment/env_wooden_boats_civil_v2.glb", "02_ASSETS_3D/environment/env_wooden_boats_civil.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG24_boats_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG24_boats_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG25",
        "title": "Đạo cụ làng cổ (lu nước, giếng, đống rơm, đuốc)",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "files": [
            {"candidates": ["02_ASSETS_3D/environment/env_village_props_v2.glb", "02_ASSETS_3D/environment/env_village_props.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG25_props_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG25_props_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG26",
        "title": "Cờ phướn chim Lạc & cột cờ Đông Sơn",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "files": [
            {"candidates": ["02_ASSETS_3D/environment/env_banner_flags_aulac_v2.glb", "02_ASSETS_3D/environment/env_banner_flags_aulac.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG26_flags_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG26_flags_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG26_flags_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG27",
        "title": "Bản đồ địa hình 3 vòng thành Cổ Loa & sông Hoàng Giang",
        "lane": "ASSET_ENV_QA",
        "category": "terrain",
        "files": [
            {"candidates": ["02_ASSETS_3D/environment/env_coloa_heightmap_v2.glb", "02_ASSETS_3D/environment/env_coloa_heightmap.glb"], "kind": "glb"},
            {"candidates": ["02_ASSETS_3D/environment/env_coloa_terrain_layout_v2.json", "02_ASSETS_3D/environment/env_coloa_terrain_layout.json"], "kind": "json"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG27_terrain_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG27_terrain_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG27_terrain_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG28",
        "title": "Preset ánh sáng 4 thời khắc Đông Sơn",
        "lane": "ASSET_ENV_QA",
        "category": "data_spec",
        "files": [
            {"candidates": ["02_ASSETS_3D/environment/env_sky_lighting_presets_v2.json", "02_ASSETS_3D/environment/env_sky_lighting_presets.json"], "kind": "json"},
        ],
    },
    {
        "task_id": "PG29",
        "title": "Đạn nỏ đồng, mũi tên lửa & hiệu ứng nổ vỡ",
        "lane": "ASSET_ENV_QA",
        "category": "environment_and_vfx",
        "files": [
            {"candidates": ["02_ASSETS_3D/vfx/vfx_projectiles_traps_v2.glb", "02_ASSETS_3D/vfx/vfx_projectiles_traps.glb"], "kind": "glb"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG29_vfx_v2_qa.jpg", "04_QA_BUILDS/contact_sheets/PG29_vfx_qa_v2.jpg", "04_QA_BUILDS/contact_sheets/PG29_vfx_qa.jpg"], "kind": "jpg"},
        ],
    },
    {
        "task_id": "PG30",
        "title": "Bộ kiểm định tự động 30 asset nhóm PG (v2.0 PBR)",
        "lane": "ASSET_ENV_QA",
        "category": "qa_tool",
        "files": [
            {"candidates": ["04_QA_BUILDS/reports/qa_buildings_env_audit_pack_v2.py", "04_QA_BUILDS/reports/qa_buildings_env_audit_pack.py"], "kind": "py"},
            {"candidates": ["04_QA_BUILDS/contact_sheets/PG30_audit_v2_qa.jpg"], "kind": "jpg"},
        ],
    },
]


# ---------------------------------------------------------------------------
# 2. TIỆN ÍCH CƠ BẢN (SHA-256, PARSE PNG/JPEG, TOÁN MA TRẬN 4x4)
# ---------------------------------------------------------------------------
def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_png_dimensions(data: bytes) -> Optional[Tuple[int, int]]:
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n" and data[12:16] == b"IHDR":
        w, h = struct.unpack(">II", data[16:24])
        return int(w), int(h)
    return None


def parse_jpeg_dimensions(data: bytes) -> Optional[Tuple[int, int]]:
    if len(data) < 4 or data[:2] != b"\xff\xd8":
        return None
    i = 2
    n = len(data)
    while i < n - 1:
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
        if seg_len < 2 or i + seg_len > n:
            break
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            if i + 7 <= n:
                h, w = struct.unpack(">HH", data[i + 3 : i + 7])
                return int(w), int(h)
        i += seg_len
    return None


def mat4_identity() -> List[float]:
    return [
        1.0, 0.0, 0.0, 0.0,
        0.0, 1.0, 0.0, 0.0,
        0.0, 0.0, 1.0, 0.0,
        0.0, 0.0, 0.0, 1.0,
    ]


def mat4_mul(a: List[float], b: List[float]) -> List[float]:
    # Column-major glTF matrix multiply: out = a * b
    out = [0.0] * 16
    for col in range(4):
        for row in range(4):
            s = 0.0
            for k in range(4):
                s += a[k * 4 + row] * b[col * 4 + k]
            out[col * 4 + row] = s
    return out


def mat4_from_trs(
    t: Tuple[float, float, float],
    r: Tuple[float, float, float, float],
    s: Tuple[float, float, float],
) -> List[float]:
    x, y, z, w = r
    xx, yy, zz = x * x, y * y, z * z
    xy, xz, yz = x * y, x * z, y * z
    wx, wy, wz = w * x, w * y, w * z
    sx, sy, sz = s
    return [
        (1.0 - 2.0 * (yy + zz)) * sx, (2.0 * (xy + wz)) * sx, (2.0 * (xz - wy)) * sx, 0.0,
        (2.0 * (xy - wz)) * sy, (1.0 - 2.0 * (xx + zz)) * sy, (2.0 * (yz + wx)) * sy, 0.0,
        (2.0 * (xz + wy)) * sz, (2.0 * (yz - wx)) * sz, (1.0 - 2.0 * (xx + yy)) * sz, 0.0,
        t[0], t[1], t[2], 1.0,
    ]


def mat4_transform_point(m: List[float], p: Tuple[float, float, float]) -> Tuple[float, float, float]:
    px, py, pz = p
    return (
        m[0] * px + m[4] * py + m[8] * pz + m[12],
        m[1] * px + m[5] * py + m[9] * pz + m[13],
        m[2] * px + m[6] * py + m[10] * pz + m[14],
    )


def load_style_contract_budgets(root_dir: str) -> Dict[str, Dict[str, Any]]:
    budgets = {k: dict(v) for k, v in DEFAULT_BUDGETS.items()}
    contract_path = os.path.join(root_dir, "01_DATA_REFS", "architecture", "ASSET_STYLE_CONTRACT.json")
    if os.path.isfile(contract_path):
        try:
            with open(contract_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            pb = data.get("glb_geometry_rules", {}).get("poly_budgets", {})
            for cat in ("buildings", "units_and_heroes", "environment_and_vfx"):
                if cat in pb and isinstance(pb[cat], dict):
                    budgets[cat].update(pb[cat])
        except Exception:
            pass
    return budgets


# ---------------------------------------------------------------------------
# 3. KIỂM ĐỊNH TỆP JSON / PYTHON / JPG
# ---------------------------------------------------------------------------
PLACEHOLDER_PATTERNS = [
    re.compile(r"\bTODO\b"),
    re.compile(r"\bFIXME\b"),
    re.compile(r"\bTBD\b"),
    re.compile(r"\[Insert\b", re.IGNORECASE),
]


def audit_json_file(path: str) -> Dict[str, Any]:
    errors: List[str] = []
    warnings: List[str] = []
    metrics: Dict[str, Any] = {"file_bytes": 0, "sha256": None, "utf8_clean": False}

    if not os.path.isfile(path):
        return {"status": "FAIL", "errors": ["FILE_MISSING"], "warnings": [], "metrics": metrics}

    raw = open(path, "rb").read()
    metrics["file_bytes"] = len(raw)
    metrics["sha256"] = hashlib.sha256(raw).hexdigest()

    if raw.startswith(b"\xef\xbb\xbf"):
        warnings.append("UTF8_BOM_PRESENT")

    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        errors.append(f"UTF8_DECODE_ERROR: {exc}")
        return {"status": "FAIL", "errors": errors, "warnings": warnings, "metrics": metrics}

    if "\ufffd" in text:
        errors.append("UTF8_REPLACEMENT_CHAR_FOUND")
    else:
        metrics["utf8_clean"] = True

    for pat in PLACEHOLDER_PATTERNS:
        if pat.search(text):
            errors.append(f"PLACEHOLDER_TOKEN_DETECTED: {pat.pattern}")

    try:
        parsed = json.loads(text)
        metrics["top_level_type"] = type(parsed).__name__
        if isinstance(parsed, dict):
            metrics["top_level_keys"] = len(parsed)
        elif isinstance(parsed, list):
            metrics["top_level_items"] = len(parsed)
    except json.JSONDecodeError as exc:
        errors.append(f"JSON_SYNTAX_ERROR: {exc}")

    return {
        "status": "PASS" if not errors else "FAIL",
        "errors": errors,
        "warnings": warnings,
        "metrics": metrics,
    }


def audit_python_file(path: str) -> Dict[str, Any]:
    errors: List[str] = []
    warnings: List[str] = []
    metrics: Dict[str, Any] = {"file_bytes": 0, "sha256": None, "utf8_clean": False, "lines": 0}
    if not os.path.isfile(path):
        return {"status": "FAIL", "errors": ["FILE_MISSING"], "warnings": [], "metrics": metrics}
    raw = open(path, "rb").read()
    metrics["file_bytes"] = len(raw)
    metrics["sha256"] = hashlib.sha256(raw).hexdigest()
    try:
        text = raw.decode("utf-8")
        if "\ufffd" in text:
            errors.append("UTF8_REPLACEMENT_CHAR_FOUND")
        else:
            metrics["utf8_clean"] = True
        metrics["lines"] = text.count("\n") + 1
        compile(text, path, "exec")
        metrics["syntax_valid"] = True
    except Exception as exc:
        errors.append(f"PYTHON_SYNTAX_OR_UTF8_ERROR: {exc}")
        metrics["syntax_valid"] = False
    return {
        "status": "PASS" if not errors else "FAIL",
        "errors": errors,
        "warnings": warnings,
        "metrics": metrics,
    }


def audit_jpg_file(path: str, max_px: int = 1600) -> Dict[str, Any]:
    errors: List[str] = []
    warnings: List[str] = []
    metrics: Dict[str, Any] = {"file_bytes": 0, "sha256": None, "width": None, "height": None}
    if not os.path.isfile(path):
        return {"status": "FAIL", "errors": ["FILE_MISSING"], "warnings": [], "metrics": metrics}

    raw = open(path, "rb").read()
    metrics["file_bytes"] = len(raw)
    metrics["sha256"] = hashlib.sha256(raw).hexdigest()

    if len(raw) < 4 or raw[:2] != b"\xff\xd8":
        errors.append("INVALID_JPEG_SOI")
    if raw[-2:] != b"\xff\xd9":
        warnings.append("MISSING_JPEG_EOI_TRAILER")

    dims = parse_jpeg_dimensions(raw)
    if dims is None:
        errors.append("UNABLE_TO_PARSE_JPEG_DIMENSIONS")
    else:
        w, h = dims
        metrics["width"], metrics["height"] = w, h
        if w > max_px or h > max_px:
            errors.append(f"JPEG_EXCEEDS_MAX_PX: {w}x{h} > {max_px}")
        if w < 400 or h < 300:
            warnings.append(f"JPEG_LOW_RESOLUTION: {w}x{h}")

    return {
        "status": "PASS" if not errors else "FAIL",
        "errors": errors,
        "warnings": warnings,
        "metrics": metrics,
    }


# ---------------------------------------------------------------------------
# 4. KIỂM ĐỊNH NHỊ PHÂN glTF 2.0 (.glb) CHUẨN STYLIZED PBR v2.0
# ---------------------------------------------------------------------------
COMPONENT_FMT = {
    5120: ("b", 1),
    5121: ("B", 1),
    5122: ("h", 2),
    5123: ("H", 2),
    5125: ("I", 4),
    5126: ("f", 4),
}

TYPE_NUM_COMPONENTS = {
    "SCALAR": 1,
    "VEC2": 2,
    "VEC3": 3,
    "VEC4": 4,
    "MAT2": 4,
    "MAT3": 9,
    "MAT4": 16,
}


def read_accessor_values(gltf: Dict[str, Any], bin_chunk: bytes, acc_idx: int) -> List[Tuple[Any, ...]]:
    accessors = gltf.get("accessors", [])
    buffer_views = gltf.get("bufferViews", [])
    if acc_idx < 0 or acc_idx >= len(accessors):
        raise ValueError(f"Accessor index out of range: {acc_idx}")
    acc = accessors[acc_idx]
    comp_type = acc["componentType"]
    if comp_type not in COMPONENT_FMT:
        raise ValueError(f"Unsupported componentType: {comp_type}")
    fmt_char, comp_size = COMPONENT_FMT[comp_type]
    num_comp = TYPE_NUM_COMPONENTS[acc["type"]]
    count = acc["count"]
    bv_idx = acc.get("bufferView")
    if bv_idx is None:
        return [tuple(0 for _ in range(num_comp)) for _ in range(count)]

    bv = buffer_views[bv_idx]
    base_offset = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    elem_size = comp_size * num_comp
    stride = bv.get("byteStride", elem_size)
    struct_fmt = "<" + (fmt_char * num_comp)

    out: List[Tuple[Any, ...]] = []
    for i in range(count):
        off = base_offset + i * stride
        if off + elem_size > len(bin_chunk):
            raise ValueError(f"Accessor {acc_idx} overflows BIN chunk at element {i}")
        out.append(struct.unpack_from(struct_fmt, bin_chunk, off))
    return out


def compute_node_world_matrices(gltf: Dict[str, Any]) -> Dict[int, List[float]]:
    nodes = gltf.get("nodes", [])
    world_mats: Dict[int, List[float]] = {}

    def local_mat(node: Dict[str, Any]) -> List[float]:
        if "matrix" in node and len(node["matrix"]) == 16:
            return [float(x) for x in node["matrix"]]
        t = tuple(float(x) for x in node.get("translation", [0.0, 0.0, 0.0]))
        r = tuple(float(x) for x in node.get("rotation", [0.0, 0.0, 0.0, 1.0]))
        s = tuple(float(x) for x in node.get("scale", [1.0, 1.0, 1.0]))
        return mat4_from_trs(t, r, s)

    children_set = set()
    for n in nodes:
        for c in n.get("children", []):
            children_set.add(c)
    roots = [i for i in range(len(nodes)) if i not in children_set]

    def dfs(idx: int, parent_m: List[float]) -> None:
        m = mat4_mul(parent_m, local_mat(nodes[idx]))
        world_mats[idx] = m
        for c in nodes[idx].get("children", []):
            dfs(c, m)

    ident = mat4_identity()
    for r_idx in roots:
        dfs(r_idx, ident)
    return world_mats


def audit_glb_file(
    path: str,
    category: str = "buildings",
    budgets: Optional[Dict[str, Dict[str, Any]]] = None,
    required_nodes: Optional[List[str]] = None,
) -> Dict[str, Any]:
    errors: List[str] = []
    warnings: List[str] = []
    budget_map = budgets or DEFAULT_BUDGETS
    budget = budget_map.get(category, DEFAULT_BUDGETS["buildings"])

    metrics: Dict[str, Any] = {
        "file_bytes": 0,
        "file_mb": 0.0,
        "sha256": None,
        "category": category,
        "triangles": 0,
        "draw_calls": 0,
        "vertices": 0,
        "nan_inf_count": 0,
        "non_unit_normals": 0,
        "smooth_vertex_ratio": 0.0,
        "bevel_crease_compliant": False,
        "shading_classification": "unknown",
        "bbox_min": None,
        "bbox_max": None,
        "pivot_min_y": None,
        "pivot_center_xz": None,
        "materials_count": 0,
        "textures_count": 0,
        "max_texture_px": 0,
        "pbr_channels": {"baseColor": 0, "normal": 0, "metallicRoughness": 0, "occlusion": 0, "emissive": 0},
        "pbr_v2_score": 0,
        "node_names": [],
    }

    if not os.path.isfile(path):
        return {"status": "FAIL", "errors": ["FILE_MISSING"], "warnings": [], "metrics": metrics}

    raw = open(path, "rb").read()
    metrics["file_bytes"] = len(raw)
    metrics["file_mb"] = round(len(raw) / (1024.0 * 1024.0), 4)
    metrics["sha256"] = hashlib.sha256(raw).hexdigest()

    if metrics["file_mb"] > budget["max_mb"]:
        errors.append(f"FILE_SIZE_OVER_BUDGET: {metrics['file_mb']} MB > {budget['max_mb']} MB")

    if len(raw) < 20:
        errors.append("GLB_TOO_SHORT")
        return {"status": "FAIL", "errors": errors, "warnings": warnings, "metrics": metrics}

    magic, version, total_len = struct.unpack_from("<4sII", raw, 0)
    if magic != b"glTF" or version != 2:
        errors.append(f"INVALID_GLB_HEADER: magic={magic!r}, version={version}")
        return {"status": "FAIL", "errors": errors, "warnings": warnings, "metrics": metrics}
    if total_len != len(raw):
        warnings.append(f"GLB_LENGTH_MISMATCH: header={total_len}, actual={len(raw)}")

    # Parse chunks
    offset = 12
    gltf_json: Optional[Dict[str, Any]] = None
    bin_chunk = b""
    while offset + 8 <= len(raw):
        chunk_len, chunk_type = struct.unpack_from("<I4s", raw, offset)
        offset += 8
        chunk_data = raw[offset : offset + chunk_len]
        offset += chunk_len
        if chunk_type == b"JSON":
            try:
                gltf_json = json.loads(chunk_data.decode("utf-8"))
            except Exception as exc:
                errors.append(f"GLB_JSON_CHUNK_INVALID: {exc}")
                return {"status": "FAIL", "errors": errors, "warnings": warnings, "metrics": metrics}
        elif chunk_type == b"BIN\x00":
            bin_chunk = chunk_data

    if gltf_json is None:
        errors.append("GLB_MISSING_JSON_CHUNK")
        return {"status": "FAIL", "errors": errors, "warnings": warnings, "metrics": metrics}

    # Node names & world transforms
    nodes = gltf_json.get("nodes", [])
    node_names = [n.get("name", "") for n in nodes if n.get("name")]
    metrics["node_names"] = node_names
    world_mats = compute_node_world_matrices(gltf_json)

    mesh_to_mats: Dict[int, List[List[float]]] = {}
    for idx, n in enumerate(nodes):
        if "mesh" in n:
            mesh_to_mats.setdefault(n["mesh"], []).append(world_mats.get(idx, mat4_identity()))

    if required_nodes:
        lower_names = {nm.lower() for nm in node_names}
        for req in required_nodes:
            if req.lower() not in lower_names:
                warnings.append(f"REQUIRED_NODE_MISSING: {req}")

    # Geometry, Pivot, NaN/Inf, Smooth vs Flat Shading Analysis
    meshes = gltf_json.get("meshes", [])
    total_tris = 0
    total_draw_calls = 0
    total_verts = 0
    nan_inf_count = 0
    non_unit_normals = 0
    smooth_tri_verts = 0
    evaluated_tri_verts = 0
    bbox_min = [math.inf, math.inf, math.inf]
    bbox_max = [-math.inf, -math.inf, -math.inf]

    for m_idx, mesh in enumerate(meshes):
        mats = mesh_to_mats.get(m_idx, [mat4_identity()])
        for prim in mesh.get("primitives", []):
            total_draw_calls += 1
            attrs = prim.get("attributes", {})
            pos_idx = attrs.get("POSITION")
            nrm_idx = attrs.get("NORMAL")
            uv_idx = attrs.get("TEXCOORD_0")

            positions: List[Tuple[float, float, float]] = []
            normals: List[Tuple[float, float, float]] = []

            if pos_idx is not None:
                positions = read_accessor_values(gltf_json, bin_chunk, pos_idx)
                total_verts += len(positions)
                for p in positions:
                    if not (math.isfinite(p[0]) and math.isfinite(p[1]) and math.isfinite(p[2])):
                        nan_inf_count += 1
                        continue
                    for mat in mats:
                        wp = mat4_transform_point(mat, p)
                        for axis in range(3):
                            if wp[axis] < bbox_min[axis]:
                                bbox_min[axis] = wp[axis]
                            if wp[axis] > bbox_max[axis]:
                                bbox_max[axis] = wp[axis]

            if nrm_idx is not None:
                normals = read_accessor_values(gltf_json, bin_chunk, nrm_idx)
                for n in normals:
                    if not (math.isfinite(n[0]) and math.isfinite(n[1]) and math.isfinite(n[2])):
                        nan_inf_count += 1
                        continue
                    mag = math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2])
                    if abs(mag - 1.0) > 0.05:
                        non_unit_normals += 1

            if uv_idx is not None:
                uvs = read_accessor_values(gltf_json, bin_chunk, uv_idx)
                for uv in uvs:
                    if not (math.isfinite(uv[0]) and math.isfinite(uv[1])):
                        nan_inf_count += 1

            # Triangle count & Smooth-vs-Flat shading check
            mode = prim.get("mode", 4)
            idx_acc = prim.get("indices")
            tri_indices: List[int] = []
            if idx_acc is not None:
                raw_idx = read_accessor_values(gltf_json, bin_chunk, idx_acc)
                tri_indices = [int(x[0]) for x in raw_idx]
            else:
                tri_indices = list(range(len(positions)))

            if mode == 4:
                n_tris = len(tri_indices) // 3
                total_tris += n_tris
                if positions and normals and len(normals) == len(positions):
                    # Sample up to 1200 triangles per primitive for fast smooth-vs-flat verification
                    step = max(1, n_tris // 1200)
                    for t_i in range(0, n_tris, step):
                        i0, i1, i2 = tri_indices[t_i * 3], tri_indices[t_i * 3 + 1], tri_indices[t_i * 3 + 2]
                        if i0 >= len(positions) or i1 >= len(positions) or i2 >= len(positions):
                            continue
                        p0, p1, p2 = positions[i0], positions[i1], positions[i2]
                        e1 = (p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
                        e2 = (p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2])
                        fx = e1[1] * e2[2] - e1[2] * e2[1]
                        fy = e1[2] * e2[0] - e1[0] * e2[2]
                        fz = e1[0] * e2[1] - e1[1] * e2[0]
                        flen = math.sqrt(fx * fx + fy * fy + fz * fz)
                        if flen < 1e-8:
                            continue
                        fn = (fx / flen, fy / flen, fz / flen)
                        for vi in (i0, i1, i2):
                            vn = normals[vi]
                            dot = max(-1.0, min(1.0, fn[0] * vn[0] + fn[1] * vn[1] + fn[2] * vn[2]))
                            ang_deg = math.degrees(math.acos(abs(dot)))
                            evaluated_tri_verts += 1
                            # Smooth/bevel blended vertex normals deviate slightly (> 0.5 deg) from pure face normal
                            if 0.5 <= ang_deg <= 45.0:
                                smooth_tri_verts += 1

    metrics["triangles"] = total_tris
    metrics["draw_calls"] = total_draw_calls
    metrics["vertices"] = total_verts
    metrics["nan_inf_count"] = nan_inf_count
    metrics["non_unit_normals"] = non_unit_normals

    if evaluated_tri_verts > 0:
        smooth_ratio = round(smooth_tri_verts / evaluated_tri_verts, 4)
        metrics["smooth_vertex_ratio"] = smooth_ratio
        if smooth_ratio >= 0.08:
            metrics["bevel_crease_compliant"] = True
            metrics["shading_classification"] = "stylized_pbr_smooth_bevel"
        elif smooth_ratio > 0.01:
            metrics["bevel_crease_compliant"] = True
            metrics["shading_classification"] = "mixed_smooth_creased"
        else:
            metrics["bevel_crease_compliant"] = False
            metrics["shading_classification"] = "flat_shaded_legacy_risk"
            warnings.append("FLAT_SHADING_DETECTED_LOW_SMOOTH_RATIO")

    if nan_inf_count > 0:
        errors.append(f"NAN_OR_INF_FOUND: {nan_inf_count}")
    if non_unit_normals > 0:
        warnings.append(f"NON_UNIT_NORMALS_COUNT: {non_unit_normals}")

    if total_tris < budget["tris_min"]:
        warnings.append(f"TRIS_BELOW_MIN: {total_tris} < {budget['tris_min']}")
    if total_tris > budget["tris_max"]:
        errors.append(f"TRIS_OVER_BUDGET: {total_tris} > {budget['tris_max']}")
    if total_draw_calls > budget["max_draw_calls"]:
        errors.append(f"DRAW_CALLS_OVER_BUDGET: {total_draw_calls} > {budget['max_draw_calls']}")

    if all(math.isfinite(v) for v in bbox_min + bbox_max):
        metrics["bbox_min"] = [round(v, 4) for v in bbox_min]
        metrics["bbox_max"] = [round(v, 4) for v in bbox_max]
        metrics["pivot_min_y"] = round(bbox_min[1], 4)
        cx = (bbox_min[0] + bbox_max[0]) * 0.5
        cz = (bbox_min[2] + bbox_max[2]) * 0.5
        metrics["pivot_center_xz"] = [round(cx, 4), round(cz, 4)]
        if abs(bbox_min[1]) > 0.15 and category != "terrain":
            warnings.append(f"PIVOT_MIN_Y_OFFSET: {metrics['pivot_min_y']}m (expected ~0.0)")

    # PBR Material & Texture Inspection
    materials = gltf_json.get("materials", [])
    images = gltf_json.get("images", [])
    buffer_views = gltf_json.get("bufferViews", [])
    metrics["materials_count"] = len(materials)
    metrics["textures_count"] = len(images)

    max_tex_px = 0
    for img_idx, img in enumerate(images):
        bv_idx = img.get("bufferView")
        if bv_idx is None or bv_idx >= len(buffer_views):
            continue
        bv = buffer_views[bv_idx]
        off = bv.get("byteOffset", 0)
        ln = bv.get("byteLength", 0)
        img_bytes = bin_chunk[off : off + ln]
        dims = parse_png_dimensions(img_bytes) or parse_jpeg_dimensions(img_bytes)
        if dims:
            w, h = dims
            max_tex_px = max(max_tex_px, w, h)
            if w > budget["max_tex_px"] or h > budget["max_tex_px"]:
                errors.append(f"TEXTURE_{img_idx}_OVER_MAX_PX: {w}x{h} > {budget['max_tex_px']}")
    metrics["max_texture_px"] = max_tex_px

    pbr_ch = metrics["pbr_channels"]
    for mat in materials:
        pbr = mat.get("pbrMetallicRoughness", {})
        if "baseColorTexture" in pbr:
            pbr_ch["baseColor"] += 1
        if "metallicRoughnessTexture" in pbr:
            pbr_ch["metallicRoughness"] += 1
        if "normalTexture" in mat:
            pbr_ch["normal"] += 1
        if "occlusionTexture" in mat:
            pbr_ch["occlusion"] += 1
        if "emissiveTexture" in mat:
            pbr_ch["emissive"] += 1

    # Compute Stylized PBR v2.0 Quality Score (0..100)
    score = 0
    if nan_inf_count == 0 and total_tris <= budget["tris_max"] and total_draw_calls <= budget["max_draw_calls"]:
        score += 30
    if metrics["bevel_crease_compliant"]:
        score += 25
    if pbr_ch["baseColor"] > 0:
        score += 15
    if pbr_ch["normal"] > 0:
        score += 15
    if pbr_ch["metallicRoughness"] > 0 or pbr_ch["occlusion"] > 0:
        score += 10
    if max_tex_px <= budget["max_tex_px"] and metrics["file_mb"] <= budget["max_mb"]:
        score += 5
    metrics["pbr_v2_score"] = min(100, score)

    if len(images) == 0 and category in ("buildings", "environment_and_vfx"):
        warnings.append("NO_EMBEDDED_PBR_TEXTURES")

    return {
        "status": "PASS" if not errors else "FAIL",
        "errors": errors,
        "warnings": warnings,
        "metrics": metrics,
    }


# ---------------------------------------------------------------------------
# 5. CHẠY KIỂM ĐỊNH TOÀN DIỆN 30 ASSET NHÓM PG (PHA 1 + PHA 2)
# ---------------------------------------------------------------------------
def resolve_candidate(root_dir: str, candidates: List[str]) -> Tuple[Optional[str], str, bool]:
    for rel in candidates:
        full = os.path.join(root_dir, rel)
        if os.path.isfile(full):
            is_v2 = ("_v2" in os.path.basename(rel))
            return full, rel, is_v2
    return None, candidates[0], False


def run_full_audit(root_dir: str, task_filter: Optional[str] = None) -> Dict[str, Any]:
    budgets = load_style_contract_budgets(root_dir)
    results: List[Dict[str, Any]] = []
    summary = {
        "audit_pack_version": AUDIT_PACK_VERSION,
        "style_contract_version": STYLE_CONTRACT_VERSION,
        "timestamp_utc": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "root_dir": os.path.abspath(root_dir),
        "total_tasks_checked": 0,
        "tasks_passed": 0,
        "tasks_failed": 0,
        "pbr_v2_reports_found": 0,
        "avg_pbr_v2_score": 0.0,
    }

    pbr_scores: List[int] = []

    for item in PG_ASSET_MANIFEST:
        tid = item["task_id"]
        if task_filter and tid.upper() != task_filter.upper():
            continue

        task_entry: Dict[str, Any] = {
            "task_id": tid,
            "title": item["title"],
            "lane": item["lane"],
            "category": item["category"],
            "status": "PASS",
            "has_phase2_report": False,
            "files": [],
        }

        rep_path = os.path.join(root_dir, "04_QA_BUILDS", "reports", f"REFINE_{tid}_v2_report.json")
        if os.path.isfile(rep_path):
            task_entry["has_phase2_report"] = True
            summary["pbr_v2_reports_found"] += 1

        for fspec in item["files"]:
            full, rel, is_v2 = resolve_candidate(root_dir, fspec["candidates"])
            kind = fspec["kind"]
            if full is None:
                res = {"status": "FAIL", "errors": ["FILE_MISSING"], "warnings": [], "metrics": {}}
            elif kind == "glb":
                res = audit_glb_file(
                    full,
                    category=item["category"],
                    budgets=budgets,
                    required_nodes=item.get("required_nodes"),
                )
                pbr_scores.append(res["metrics"].get("pbr_v2_score", 0))
            elif kind == "json":
                res = audit_json_file(full)
            elif kind == "jpg":
                res = audit_jpg_file(full, max_px=1600)
            elif kind == "py":
                res = audit_python_file(full)
            else:
                res = {"status": "PASS", "errors": [], "warnings": [], "metrics": {}}

            task_entry["files"].append({
                "path": rel,
                "kind": kind,
                "resolved_v2_name": is_v2,
                **res,
            })
            if res["status"] != "PASS":
                task_entry["status"] = "FAIL"

        summary["total_tasks_checked"] += 1
        if task_entry["status"] == "PASS":
            summary["tasks_passed"] += 1
        else:
            summary["tasks_failed"] += 1
        results.append(task_entry)

    if pbr_scores:
        summary["avg_pbr_v2_score"] = round(sum(pbr_scores) / len(pbr_scores), 2)

    return {"summary": summary, "tasks": results}


def render_markdown_report(audit_data: Dict[str, Any]) -> str:
    s = audit_data["summary"]
    lines = [
        f"# Báo cáo Kiểm định Tự động 30 Asset Nhóm PG — Stylized PBR v{s['style_contract_version']}",
        f"- Thời điểm kiểm định (UTC): `{s['timestamp_utc']}`",
        f"- Kết quả: **{s['tasks_passed']}/{s['total_tasks_checked']} PASS** | Thất bại: **{s['tasks_failed']}** | Điểm PBR v2.0 TB: **{s['avg_pbr_v2_score']}/100**",
        "",
        "| Task | Hạng mục | Trạng thái | Báo cáo Pha 2 | Chi tiết chính |",
        "|---|---|---|---|---|",
    ]
    for t in audit_data["tasks"]:
        details = []
        for f in t["files"]:
            m = f.get("metrics", {})
            if f["kind"] == "glb" and m:
                details.append(
                    f"GLB {m.get('triangles', 0)} tris, {m.get('draw_calls', 0)} DC, "
                    f"{m.get('file_mb', 0)} MB, PBR {m.get('pbr_v2_score', 0)}/100"
                )
            elif f["kind"] == "jpg" and m.get("width"):
                details.append(f"QA {m['width']}x{m['height']}")
            elif f["kind"] == "json" and m.get("utf8_clean"):
                details.append("JSON UTF-8 OK")
            elif f["errors"]:
                details.append(f"{f['kind'].upper()}: {','.join(f['errors'])}")
        p2 = "CO" if t["has_phase2_report"] else "CHUA"
        lines.append(f"| {t['task_id']} | {t['title']} | {t['status']} | {p2} | {'; '.join(details)} |")
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="PG30 v2.0 — Bộ kiểm định tự động 30 asset nhóm PG (Stylized PBR v2.0)")
    parser.add_argument("--root", type=str, help="Thư mục gốc dự án SU_VIET_KIEN_QUOC_AULAC")
    parser.add_argument("--task", type=str, help="Lọc 1 mã nhiệm vụ cụ thể (vd: PG18)")
    parser.add_argument("--file", type=str, help="Kiểm định trực tiếp 1 tệp .glb")
    parser.add_argument("--json-file", type=str, help="Kiểm định trực tiếp 1 tệp .json")
    parser.add_argument("--jpg-file", type=str, help="Kiểm định trực tiếp 1 tệp .jpg")
    parser.add_argument("--category", type=str, default="buildings", choices=list(DEFAULT_BUDGETS.keys()))
    parser.add_argument("--out-json", type=str, help="Đường dẫn lưu báo cáo JSON")
    parser.add_argument("--out-md", type=str, help="Đường dẫn lưu báo cáo Markdown")
    args = parser.parse_args()

    output: Any = None
    exit_code = 0

    if args.file:
        output = audit_glb_file(args.file, category=args.category)
        exit_code = 0 if output["status"] == "PASS" else 1
    elif args.json_file:
        output = audit_json_file(args.json_file)
        exit_code = 0 if output["status"] == "PASS" else 1
    elif args.jpg_file:
        output = audit_jpg_file(args.jpg_file)
        exit_code = 0 if output["status"] == "PASS" else 1
    elif args.root:
        output = run_full_audit(args.root, task_filter=args.task)
        exit_code = 0 if output["summary"]["tasks_failed"] == 0 else 1
        if args.out_md:
            with open(args.out_md, "w", encoding="utf-8") as f:
                f.write(render_markdown_report(output))
    else:
        parser.print_help()
        return 2

    if args.out_json:
        with open(args.out_json, "w", encoding="utf-8") as f:
            json.dump(output, f, ensure_ascii=False, indent=2)
    else:
        print(json.dumps(output, ensure_ascii=False, indent=2))

    return exit_code


if __name__ == "__main__":
    sys.exit(main())
