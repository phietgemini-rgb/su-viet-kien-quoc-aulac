#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
================================================================================
qa_units_ui_audit_pack.py — Bộ Kiểm Định Tự Động 30 Asset & Module Nhóm VO
================================================================================
Dự án: Sử Việt Kiến Quốc — Chương I: Âu Lạc (SU_VIET_KIEN_QUOC_AULAC)
Nhiệm vụ: VO30 (UI_CODE_PACKAGING — Pha 12 Definitive Edition v12.0.0) | Tài khoản phụ trách: phiet.veo01@gmail.com
Phiên bản bộ kiểm định: 12.0.0 (Definitive Edition Steam 1.2 Audit Pack)

Chức năng kiểm định tự động toàn diện cho nhóm VO01..VO30 (không cần thư viện ngoài):
  1. Mô hình 3D nhị phân glTF 2.0 (.glb):
     - Xác thực header magic 'glTF', version == 2, kích thước chunk JSON/BIN.
     - Giải mã trực tiếp bufferView/accessor và ma trận biến đổi cây node (T*R*S / matrix).
     - Kiểm tra pivot tâm đáy (0.0, min_y = 0.0, 0.0), 0 giá trị NaN/Inf trên mọi thuộc tính.
     - Kiểm tra ngân sách đa giác (250–1200 tris), draw calls (<= 3), dung lượng (<= 0.6 MB).
     - Kiểm tra độ sẵn sàng Stylized PBR v2.0.0 (normal mượt, 3 kênh Albedo/Normal/ORM, texture nhúng <= 512px).
     - Kiểm tra nâng cấp Pha 3 Masterwork/Tactical PBR v3.0.0 (--strict-v3): độ phân giải texture HD (>= 224px), thuộc tính TANGENT VEC4 trực chuẩn Gram-Schmidt (w in {-1, +1}), điểm neo socket liên-module (Socket_* / glTF extras), và kênh emissiveFactor hợp lệ [0..1].
     - Kiểm tra nâng cấp Pha 4 Masterwork Integration v4.0.0 (--strict-v4): hình học chỉ mục hóa (indexed uint16/uint32), TANGENT VEC4 bắt buộc, texture PBR HD >= 256px (<= 512px), tối thiểu 2 điểm neo Socket_*/extras liên-module, kênh emissive/extras chiến thuật và schema đồng bộ VO22 v4.0.0.
     - Kiểm tra nâng cấp Pha 5–11 (--strict-v5..--strict-v11) và Pha 12 Definitive Edition v12.0.0 (--strict-v12): đủ mọi cổng v2..v11, metadata kép gltf.extras/asset.extras chuẩn 12.0.0 (phase_12_definitive_edition_v12 / definitive-edition-v12 / rc-steam-1.2-v12 / Steam Workshop Mod API v1.2 / Co-Op 2P), tối thiểu 8 điểm neo Socket_*/extras, hỗ trợ JS ESM fallback, đối chiếu JS/JSON Definitive Edition v12.0.0 và trạng thái 00_STATE Pha 1..Pha 12.
  2. Ảnh kiểm định đa góc (.jpg):
     - Kiểm tra định dạng JPEG chuẩn (cấm PNG/WebP), kích thước cạnh lớn nhất <= 1600px.
  3. Mã nguồn JavaScript (.js — VO26..VO29):
     - Kiểm tra UTF-8 sạch (0 ký tự \ufffd), không chứa TODO/placeholder.
     - Kiểm tra cú pháp bằng `node --check` (nếu có Node.js) kết hợp bộ phân tích từ vựng
       và cân bằng ngoặc/chuỗi/comment thuần Python.
  4. Dữ liệu JSON (.json — VO12, VO22, VO23, VO24) & Đặc tả Markdown (.md — VO25):
     - Kiểm tra UTF-8 sạch, cú pháp JSON hợp lệ, số lượng icon SVG (>= 16), thành tựu Steam (>= 15).
  5. Trạng thái Zero-Overlap Create-Only (`00_STATE/results/` & `00_STATE/locks/`):
     - Đối chiếu đồng bộ Pha 1 (`VOxx_result.json`), Pha 2 (`VOxx_v2_result.json`), Pha 3 (`VOxx_v3_result.json`), Pha 4 (`VOxx_v4_result.json`), Pha 5 (`VOxx_v5_result.json`) cùng khóa hoạt động `.lock.json` / `.released.json`.

Cách dùng:
  python3 04_QA_BUILDS/reports/qa_units_ui_audit_pack.py
  python3 04_QA_BUILDS/reports/qa_units_ui_audit_pack.py --project-root /path/to/SU_VIET_KIEN_QUOC_AULAC
  python3 04_QA_BUILDS/reports/qa_units_ui_audit_pack.py --tasks VO01,VO16,VO26 --no-write
  python3 04_QA_BUILDS/reports/qa_units_ui_audit_pack.py --self-test
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


# ==============================================================================
# HẰNG SỐ & DANH MỤC CHUẨN 30 NHIỆM VỤ NHÓM VO (VO01..VO30)
# ==============================================================================

SCHEMA_VERSION = "12.0.0"
AUDIT_PACK_VERSION = "12.0.0"

DEFAULT_UNIT_BUDGET = {
    "tris_min": 250,
    "tris_max": 1200,
    "max_draw_calls": 3,
    "max_mb": 0.6,
    "max_texture_px": 512,
    "max_qa_image_px": 1600,
    "pivot_y_tolerance": 0.005,
    "normal_len_min": 0.95,
    "normal_len_max": 1.05,
    "v3_hd_texture_min_px": 224,
    "v4_hd_texture_min_px": 256,
    "v4_min_sockets": 2,
    "v5_hd_texture_min_px": 256,
    "v5_gold_max_px": 512,
    "v5_min_sockets": 6,
    "v5_min_embedded_textures": 9,
    "v10_min_sockets": 8,
    "v11_min_sockets": 8,
    "v12_min_sockets": 8,
}

# Bảng màu chuẩn ASSET_STYLE_CONTRACT.json v2.0.0 (Stylized PBR Painterly Realism)
STYLE_CONTRACT_PALETTE_V2: Dict[str, List[str]] = {
    "earth_rammed_coloa": ["#B99164", "#8F6A43"],
    "thatch_and_warm_wood": ["#C89B54", "#7D522D", "#54361E"],
    "dong_son_bronze": ["#C79A3B", "#8C6824", "#4A7C6F"],
    "bamboo_and_rice": ["#5E8C3E", "#85AD4E", "#DFB94C"],
    "water_moat_hoang_giang": ["#3B7A8C", "#5EA2B0"],
    "aulac_lacquer_red_gold": ["#B33228", "#D9A738", "#F0E2C8"],
    "enemy_qin_iron_crimson": ["#2C303A", "#5C2A35", "#8E95A3"],
}
STYLE_PALETTE_HEX_SET = {
    hx.lower() for hexes in STYLE_CONTRACT_PALETTE_V2.values() for hx in hexes
}

# Danh mục dự phòng đầy đủ 30 nhiệm vụ VO01..VO30 theo TASK_BOARD.json
CANONICAL_VO_TASKS: List[Dict[str, Any]] = [
    {
        "task_id": "VO01",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Mô hình 3D Tướng An Dương Vương (Hero)",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/char_hero_an_duong_vuong.glb",
            "04_QA_BUILDS/contact_sheets/VO01_adv_qa.jpg",
        ],
    },
    {
        "task_id": "VO02",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Mô hình 3D Danh tướng Cao Lỗ (Tướng chế nỏ)",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/char_hero_cao_lo.glb",
            "04_QA_BUILDS/contact_sheets/VO02_caolo_qa.jpg",
        ],
    },
    {
        "task_id": "VO03",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Mô hình 3D Bộ binh giáo đồng Âu Lạc",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/unit_aulac_spearman.glb",
            "04_QA_BUILDS/contact_sheets/VO03_spearman_qa.jpg",
        ],
    },
    {
        "task_id": "VO04",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Mô hình 3D Xạ thủ nỏ liên châu",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/unit_aulac_crossbowman.glb",
            "04_QA_BUILDS/contact_sheets/VO04_crossbow_qa.jpg",
        ],
    },
    {
        "task_id": "VO05",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Mô hình 3D Chiến binh rìu chiến Đông Sơn",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/unit_aulac_axeman.glb",
            "04_QA_BUILDS/contact_sheets/VO05_axeman_qa.jpg",
        ],
    },
    {
        "task_id": "VO06",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Mô hình 3D Voi chiến Âu Lạc",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/unit_aulac_war_elephant.glb",
            "04_QA_BUILDS/contact_sheets/VO06_elephant_qa.jpg",
        ],
    },
    {
        "task_id": "VO07",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Mô hình 3D Chiến thuyền mũi cong Đông Sơn",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/unit_aulac_warboat.glb",
            "04_QA_BUILDS/contact_sheets/VO07_warboat_qa.jpg",
        ],
    },
    {
        "task_id": "VO08",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Mô hình 3D Dân làng & thợ đắp thành",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/unit_aulac_villager_builder.glb",
            "04_QA_BUILDS/contact_sheets/VO08_villager_qa.jpg",
        ],
    },
    {
        "task_id": "VO09",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Mô hình 3D Kỵ binh trinh sát Âu Lạc",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/unit_aulac_cavalry_scout.glb",
            "04_QA_BUILDS/contact_sheets/VO09_cavalry_qa.jpg",
        ],
    },
    {
        "task_id": "VO10",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Mô hình 3D Đội trống đồng cổ vũ",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/unit_aulac_drummer_buff.glb",
            "04_QA_BUILDS/contact_sheets/VO10_drummer_qa.jpg",
        ],
    },
    {
        "task_id": "VO11",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Mô hình 3D Hiệu kỳ thủ Chim Lạc",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/unit_aulac_bannerman.glb",
            "04_QA_BUILDS/contact_sheets/VO11_bannerman_qa.jpg",
        ],
    },
    {
        "task_id": "VO12",
        "lane": "ASSET_UNIT_AULAC",
        "title": "Bộ tham số animation procedural cho InstancedMesh",
        "deliverables": [
            "02_ASSETS_3D/units_aulac/char_rig_pose_pack_aulac.json",
        ],
    },
    {
        "task_id": "VO13",
        "lane": "ASSET_UNIT_ENEMY",
        "title": "Mô hình 3D Bộ binh giáo quân Tần/Triệu",
        "deliverables": [
            "02_ASSETS_3D/units_enemy/enemy_qin_infantry.glb",
            "04_QA_BUILDS/contact_sheets/VO13_qin_infantry_qa.jpg",
        ],
    },
    {
        "task_id": "VO14",
        "lane": "ASSET_UNIT_ENEMY",
        "title": "Mô hình 3D Lính khiên nặng quân Tần",
        "deliverables": [
            "02_ASSETS_3D/units_enemy/enemy_qin_shieldbearer.glb",
            "04_QA_BUILDS/contact_sheets/VO14_qin_shield_qa.jpg",
        ],
    },
    {
        "task_id": "VO15",
        "lane": "ASSET_UNIT_ENEMY",
        "title": "Mô hình 3D Cung/nỏ thủ quân địch",
        "deliverables": [
            "02_ASSETS_3D/units_enemy/enemy_qin_archer.glb",
            "04_QA_BUILDS/contact_sheets/VO15_qin_archer_qa.jpg",
        ],
    },
    {
        "task_id": "VO16",
        "lane": "ASSET_UNIT_ENEMY",
        "title": "Mô hình 3D Kỵ binh giáp sắt quân địch",
        "deliverables": [
            "02_ASSETS_3D/units_enemy/enemy_qin_cavalry.glb",
            "04_QA_BUILDS/contact_sheets/VO16_qin_cav_qa.jpg",
        ],
    },
    {
        "task_id": "VO17",
        "lane": "ASSET_UNIT_ENEMY",
        "title": "Mô hình 3D Xe công thành đục cổng",
        "deliverables": [
            "02_ASSETS_3D/units_enemy/enemy_qin_ram.glb",
            "04_QA_BUILDS/contact_sheets/VO17_qin_ram_qa.jpg",
        ],
    },
    {
        "task_id": "VO18",
        "lane": "ASSET_UNIT_ENEMY",
        "title": "Mô hình 3D Tháp công thành gỗ",
        "deliverables": [
            "02_ASSETS_3D/units_enemy/enemy_qin_siege_tower.glb",
            "04_QA_BUILDS/contact_sheets/VO18_qin_tower_qa.jpg",
        ],
    },
    {
        "task_id": "VO19",
        "lane": "ASSET_UNIT_ENEMY",
        "title": "Mô hình 3D Thuyền đổ bộ sông Hoàng Giang",
        "deliverables": [
            "02_ASSETS_3D/units_enemy/enemy_qin_assault_boat.glb",
            "04_QA_BUILDS/contact_sheets/VO19_qin_boat_qa.jpg",
        ],
    },
    {
        "task_id": "VO20",
        "lane": "ASSET_UNIT_ENEMY",
        "title": "Mô hình 3D Chủ tướng địch (Boss Đợt cuối)",
        "deliverables": [
            "02_ASSETS_3D/units_enemy/enemy_qin_general_boss.glb",
            "04_QA_BUILDS/contact_sheets/VO20_qin_boss_qa.jpg",
        ],
    },
    {
        "task_id": "VO21",
        "lane": "ASSET_UNIT_ENEMY",
        "title": "Mô hình 3D Công binh đuốc đốt bẫy",
        "deliverables": [
            "02_ASSETS_3D/units_enemy/enemy_qin_sapper_torch.glb",
            "04_QA_BUILDS/contact_sheets/VO21_qin_sapper_qa.jpg",
        ],
    },
    {
        "task_id": "VO22",
        "lane": "ASSET_UNIT_ENEMY",
        "title": "Đặc tả đội hình, khắc chế & AI đường đi",
        "deliverables": [
            "02_ASSETS_3D/units_enemy/enemy_formation_ai_specs.json",
        ],
    },
    {
        "task_id": "VO23",
        "lane": "UI_CODE_PACKAGING",
        "title": "16 Icon vector SVG công trình & bẫy Cổ Loa",
        "deliverables": [
            "03_SOURCE_CODE/ui/ui_icons_buildings_svg.json",
        ],
    },
    {
        "task_id": "VO24",
        "lane": "UI_CODE_PACKAGING",
        "title": "16 Icon vector SVG quân đội, kỹ năng & tài nguyên",
        "deliverables": [
            "03_SOURCE_CODE/ui/ui_icons_units_skills_svg.json",
        ],
    },
    {
        "task_id": "VO25",
        "lane": "UI_CODE_PACKAGING",
        "title": "Đặc tả đóng gói Electron/Steamworks & 15 Thành tựu",
        "deliverables": [
            "03_SOURCE_CODE/packaging/ui_steam_packaging_spec.md",
        ],
    },
    {
        "task_id": "VO26",
        "lane": "UI_CODE_PACKAGING",
        "title": "Module Web Audio ngũ cung & trống trận",
        "deliverables": [
            "03_SOURCE_CODE/audio/code_audio_procedural.js",
        ],
    },
    {
        "task_id": "VO27",
        "lane": "UI_CODE_PACKAGING",
        "title": "Module hiệu ứng hạt 3D VFX (mưa tên, bụi, sóng)",
        "deliverables": [
            "03_SOURCE_CODE/vfx/code_vfx_particles.js",
        ],
    },
    {
        "task_id": "VO28",
        "lane": "UI_CODE_PACKAGING",
        "title": "Module Minimap chiến thuật 3 vòng thành Cổ Loa",
        "deliverables": [
            "03_SOURCE_CODE/ui/code_minimap_tactical.js",
        ],
    },
    {
        "task_id": "VO29",
        "lane": "UI_CODE_PACKAGING",
        "title": "Module Bách Khoa Sử Việt song ngữ Việt/Anh",
        "deliverables": [
            "03_SOURCE_CODE/ui/code_campaign_codex.js",
        ],
    },
    {
        "task_id": "VO30",
        "lane": "UI_CODE_PACKAGING",
        "title": "Bộ kiểm định tự động 30 asset & module nhóm VO",
        "deliverables": [
            "04_QA_BUILDS/reports/qa_units_ui_audit_pack.py",
        ],
    },
]

# Bảng ánh xạ componentType và type trong đặc tả glTF 2.0
GLTF_COMPONENT_TYPES: Dict[int, Tuple[str, int]] = {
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

PLACEHOLDER_PATTERNS = [
    re.compile(r"\bTODO\b"),
    re.compile(r"\bFIXME\b"),
    re.compile(r"\bXXX\b"),
    re.compile(r"\[Insert\s+[^\]]+\]", re.IGNORECASE),
    re.compile(r"\bTBD\b"),
]


# ==============================================================================
# CẤU TRÚC KẾT QUẢ KIỂM ĐỊNH
# ==============================================================================

@dataclass
class FileAuditResult:
    task_id: str
    rel_path: str
    file_type: str
    exists: bool = False
    status: str = "PASS"  # PASS, WARN, FAIL, MISSING
    size_bytes: int = 0
    sha256: str = ""
    metrics: Dict[str, Any] = field(default_factory=dict)
    errors: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)

    def finalize(self) -> None:
        if not self.exists:
            self.status = "MISSING"
        elif self.errors:
            self.status = "FAIL"
        elif self.warnings:
            self.status = "WARN"
        else:
            self.status = "PASS"

    def to_dict(self) -> Dict[str, Any]:
        return {
            "task_id": self.task_id,
            "rel_path": self.rel_path,
            "file_type": self.file_type,
            "exists": self.exists,
            "status": self.status,
            "size_bytes": self.size_bytes,
            "sha256": self.sha256,
            "metrics": self.metrics,
            "errors": self.errors,
            "warnings": self.warnings,
        }


# ==============================================================================
# TIỆN ÍCH CHUNG: ĐỊNH VỊ DỰ ÁN, BĂM SHA-256, TOÁN MA TRẬN 4x4
# ==============================================================================

def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def find_project_root(start: Path) -> Optional[Path]:
    cur = start.resolve()
    for cand in [cur] + list(cur.parents):
        if (cand / "00_STATE" / "TASK_BOARD.json").exists():
            return cand
        if (cand / "02_ASSETS_3D").exists() and (cand / "03_SOURCE_CODE").exists():
            return cand
    return None


def load_style_contract(project_root: Path) -> Dict[str, Any]:
    budget = dict(DEFAULT_UNIT_BUDGET)
    contract_path = project_root / "01_DATA_REFS" / "architecture" / "ASSET_STYLE_CONTRACT.json"
    if not contract_path.exists():
        return {"schema_version": SCHEMA_VERSION, "units_and_heroes": budget, "loaded_from_disk": False}
    try:
        data = json.loads(contract_path.read_text(encoding="utf-8").lstrip("\ufeff"))
        u_budget = data.get("glb_geometry_rules", {}).get("poly_budgets", {}).get("units_and_heroes", {})
        for k in ("tris_min", "tris_max", "max_draw_calls", "max_mb"):
            if k in u_budget:
                budget[k] = u_budget[k]
        return {
            "schema_version": data.get("schema_version", SCHEMA_VERSION),
            "units_and_heroes": budget,
            "loaded_from_disk": True,
        }
    except Exception:
        return {"schema_version": SCHEMA_VERSION, "units_and_heroes": budget, "loaded_from_disk": False}


def load_vo_tasks(project_root: Path) -> List[Dict[str, Any]]:
    board_path = project_root / "00_STATE" / "TASK_BOARD.json"
    if board_path.exists():
        try:
            board = json.loads(board_path.read_text(encoding="utf-8").lstrip("\ufeff"))
            vo_tasks = [t for t in board.get("tasks", []) if str(t.get("task_id", "")).startswith("VO")]
            if vo_tasks:
                vo_tasks.sort(key=lambda x: x.get("task_id", ""))
                return vo_tasks
        except Exception:
            pass
    return list(CANONICAL_VO_TASKS)


def mat4_identity() -> List[float]:
    return [
        1.0, 0.0, 0.0, 0.0,
        0.0, 1.0, 0.0, 0.0,
        0.0, 0.0, 1.0, 0.0,
        0.0, 0.0, 0.0, 1.0,
    ]


def mat4_mul(a: Sequence[float], b: Sequence[float]) -> List[float]:
    """Nhân 2 ma trận 4x4 lưu theo thứ tự cột (column-major chuẩn glTF)."""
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
    translation: Sequence[float],
    rotation: Sequence[float],
    scale: Sequence[float],
) -> List[float]:
    """Tạo ma trận column-major T * R * S từ translation, quaternion (x,y,z,w), scale."""
    tx, ty, tz = float(translation[0]), float(translation[1]), float(translation[2])
    qx, qy, qz, qw = float(rotation[0]), float(rotation[1]), float(rotation[2]), float(rotation[3])
    sx, sy, sz = float(scale[0]), float(scale[1]), float(scale[2])

    x2, y2, z2 = qx + qx, qy + qy, qz + qz
    xx, xy, xz = qx * x2, qx * y2, qx * z2
    yy, yz, zz = qy * y2, qy * z2, qz * z2
    wx, wy, wz = qw * x2, qw * y2, qw * z2

    return [
        (1.0 - (yy + zz)) * sx,
        (xy + wz) * sx,
        (xz - wy) * sx,
        0.0,
        (xy - wz) * sy,
        (1.0 - (xx + zz)) * sy,
        (yz + wx) * sy,
        0.0,
        (xz + wy) * sz,
        (yz - wx) * sz,
        (1.0 - (xx + yy)) * sz,
        0.0,
        tx,
        ty,
        tz,
        1.0,
    ]


def mat4_transform_point(m: Sequence[float], x: float, y: float, z: float) -> Tuple[float, float, float]:
    nx = m[0] * x + m[4] * y + m[8] * z + m[12]
    ny = m[1] * x + m[5] * y + m[9] * z + m[13]
    nz = m[2] * x + m[6] * y + m[10] * z + m[14]
    return nx, ny, nz


# ==============================================================================
# KIỂM ĐỊNH 1: MÔ HÌNH 3D GLTF 2.0 NHỊ PHÂN (.glb)
# ==============================================================================

def parse_image_dimensions_bytes(data: bytes) -> Tuple[str, Optional[int], Optional[int]]:
    """Đọc kích thước ảnh PNG hoặc JPEG trực tiếp từ bytes mà không cần Pillow."""
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n":
        w, h = struct.unpack(">II", data[16:24])
        return "PNG", w, h
    if len(data) >= 4 and data[:2] == b"\xff\xd8":
        i = 2
        n = len(data)
        while i + 3 < n:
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
                if seg_len >= 7:
                    h, w = struct.unpack(">HH", data[i + 3 : i + 7])
                    return "JPEG", w, h
            i += seg_len
        return "JPEG", None, None
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "WEBP", None, None
    return "UNKNOWN", None, None


def decode_accessor(
    gltf: Dict[str, Any],
    bin_data: bytes,
    accessor_idx: int,
) -> Tuple[List[Tuple[float, ...]], int]:
    """Giải mã dữ liệu accessor glTF 2.0 và đếm số giá trị NaN/Inf."""
    accessors = gltf.get("accessors", [])
    buffer_views = gltf.get("bufferViews", [])
    if accessor_idx < 0 or accessor_idx >= len(accessors):
        raise ValueError(f"accessor index vượt giới hạn: {accessor_idx}")
    acc = accessors[accessor_idx]
    comp_type = acc.get("componentType")
    acc_type = acc.get("type")
    count = int(acc.get("count", 0))
    if comp_type not in GLTF_COMPONENT_TYPES:
        raise ValueError(f"componentType không hợp lệ: {comp_type}")
    if acc_type not in GLTF_TYPE_COUNTS:
        raise ValueError(f"accessor type không hợp lệ: {acc_type}")

    fmt_char, comp_size = GLTF_COMPONENT_TYPES[comp_type]
    num_comps = GLTF_TYPE_COUNTS[acc_type]
    elem_size = comp_size * num_comps

    bv_idx = acc.get("bufferView")
    if bv_idx is None:
        return [tuple([0.0] * num_comps)] * count, 0

    bv = buffer_views[bv_idx]
    bv_offset = int(bv.get("byteOffset", 0))
    acc_offset = int(acc.get("byteOffset", 0))
    stride = int(bv.get("byteStride") or elem_size)
    base_offset = bv_offset + acc_offset

    if count > 0 and (base_offset + (count - 1) * stride + elem_size > len(bin_data)):
        raise ValueError(
            f"accessor {accessor_idx} đọc vượt kích thước BIN ({base_offset + count * stride} > {len(bin_data)})"
        )

    elem_fmt = "<" + (fmt_char * num_comps)
    unpack_from = struct.unpack_from
    rows: List[Tuple[float, ...]] = []
    nan_inf = 0
    is_float = comp_type == 5126

    for idx in range(count):
        vals = unpack_from(elem_fmt, bin_data, base_offset + idx * stride)
        if is_float:
            for v in vals:
                if math.isnan(v) or math.isinf(v):
                    nan_inf += 1
        rows.append(vals)

    return rows, nan_inf


def compute_node_world_matrices(gltf: Dict[str, Any]) -> Tuple[Dict[int, List[float]], int]:
    """Tính ma trận thế giới cho mọi node trong scene và kiểm tra NaN/Inf trong transform."""
    nodes = gltf.get("nodes", [])
    world_mats: Dict[int, List[float]] = {}
    nan_inf_transforms = 0

    def local_matrix(node: Dict[str, Any]) -> List[float]:
        nonlocal nan_inf_transforms
        if "matrix" in node:
            m = [float(x) for x in node["matrix"]]
            for v in m:
                if math.isnan(v) or math.isinf(v):
                    nan_inf_transforms += 1
            return m if len(m) == 16 else mat4_identity()
        t = node.get("translation", [0.0, 0.0, 0.0])
        r = node.get("rotation", [0.0, 0.0, 0.0, 1.0])
        s = node.get("scale", [1.0, 1.0, 1.0])
        for arr in (t, r, s):
            for v in arr:
                if math.isnan(float(v)) or math.isinf(float(v)):
                    nan_inf_transforms += 1
        return mat4_from_trs(t, r, s)

    def dfs(node_idx: int, parent_mat: List[float], depth: int = 0) -> None:
        if depth > 64 or node_idx < 0 or node_idx >= len(nodes):
            return
        cur = mat4_mul(parent_mat, local_matrix(nodes[node_idx]))
        world_mats[node_idx] = cur
        for child_idx in nodes[node_idx].get("children", []):
            dfs(int(child_idx), cur, depth + 1)

    scenes = gltf.get("scenes", [])
    default_scene_idx = int(gltf.get("scene", 0))
    if scenes and 0 <= default_scene_idx < len(scenes):
        for root_idx in scenes[default_scene_idx].get("nodes", []):
            dfs(int(root_idx), mat4_identity())
    else:
        for i in range(len(nodes)):
            if i not in world_mats:
                dfs(i, mat4_identity())

    return world_mats, nan_inf_transforms


def audit_glb(
    file_path: Path,
    result: FileAuditResult,
    budget: Dict[str, Any],
    strict_pbr: bool = False,
    strict_v3: bool = False,
    strict_v4: bool = False,
    strict_v5: bool = False,
    strict_v6: bool = False,
    strict_v7: bool = False,
    strict_v8: bool = False,
    strict_v9: bool = False,
    strict_v10: bool = False,
    strict_v11: bool = False,
    strict_v12: bool = False,
) -> None:
    raw = file_path.read_bytes()
    size_kb = round(len(raw) / 1024.0, 2)
    size_mb = len(raw) / (1024.0 * 1024.0)

    if len(raw) < 20:
        result.errors.append(f"File GLB quá nhỏ ({len(raw)} bytes), thiếu header glTF 2.0.")
        return

    magic, version, total_len = struct.unpack_from("<4sII", raw, 0)
    if magic != b"glTF":
        result.errors.append(f"Magic header sai: {magic!r} (yêu cầu b'glTF').")
        return
    if version != 2:
        result.errors.append(f"Phiên bản glTF không hợp lệ: {version} (yêu cầu 2).")
        return
    if total_len != len(raw):
        result.errors.append(f"Độ dài khai báo trong header ({total_len}) khác kích thước thực tế ({len(raw)}).")

    # Đọc các chunk GLB (JSON và BIN)
    offset = 12
    gltf: Optional[Dict[str, Any]] = None
    bin_data = b""
    while offset + 8 <= len(raw):
        chunk_len, chunk_type = struct.unpack_from("<I4s", raw, offset)
        offset += 8
        chunk_bytes = raw[offset : offset + chunk_len]
        offset += chunk_len
        if chunk_type == b"JSON":
            try:
                gltf = json.loads(chunk_bytes.decode("utf-8").rstrip("\x00 "))
            except Exception as exc:
                result.errors.append(f"Lỗi giải mã chunk JSON trong GLB: {exc}")
                return
        elif chunk_type == b"BIN\x00":
            bin_data = chunk_bytes

    if gltf is None:
        result.errors.append("Thiếu chunk JSON trong file GLB.")
        return

    asset_ver = str(gltf.get("asset", {}).get("version", ""))
    if not asset_ver.startswith("2."):
        result.errors.append(f"asset.version không phải 2.0 (hiện là {asset_ver!r}).")

    meshes = gltf.get("meshes", [])
    nodes = gltf.get("nodes", [])
    if not meshes:
        result.errors.append("File GLB không chứa mesh nào.")
        return

    world_mats, nan_inf_total = compute_node_world_matrices(gltf)

    # Gán ma trận thế giới cho các mesh được tham chiếu bởi node
    mesh_instances: List[Tuple[int, List[float]]] = []
    for n_idx, node in enumerate(nodes):
        if "mesh" in node:
            mesh_instances.append((int(node["mesh"]), world_mats.get(n_idx, mat4_identity())))
    if not mesh_instances:
        for m_idx in range(len(meshes)):
            mesh_instances.append((m_idx, mat4_identity()))

    total_tris = 0
    total_verts = 0
    draw_calls = 0
    indexed_primitives = 0
    unindexed_primitives = 0
    has_normals = False
    has_uvs = False
    has_tangents = False
    zero_normal_count = 0
    non_unit_normal_count = 0
    zero_tangent_count = 0
    invalid_tangent_w_count = 0
    n_len_min = float(budget.get("normal_len_min", 0.95))
    n_len_max = float(budget.get("normal_len_max", 1.05))
    min_x = min_y = min_z = math.inf
    max_x = max_y = max_z = -math.inf

    for m_idx, wmat in mesh_instances:
        if m_idx < 0 or m_idx >= len(meshes):
            result.errors.append(f"Node tham chiếu mesh index không tồn tại: {m_idx}")
            continue
        mesh = meshes[m_idx]
        for prim in mesh.get("primitives", []):
            draw_calls += 1
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs:
                result.errors.append(f"Mesh '{mesh.get('name', m_idx)}' thiếu thuộc tính POSITION.")
                continue

            try:
                positions, n_nan = decode_accessor(gltf, bin_data, int(attrs["POSITION"]))
                nan_inf_total += n_nan
                total_verts += len(positions)
                for px, py, pz in positions:
                    wx, wy, wz = mat4_transform_point(wmat, px, py, pz)
                    if math.isnan(wx) or math.isnan(wy) or math.isnan(wz):
                        nan_inf_total += 1
                        continue
                    if wx < min_x:
                        min_x = wx
                    if wy < min_y:
                        min_y = wy
                    if wz < min_z:
                        min_z = wz
                    if wx > max_x:
                        max_x = wx
                    if wy > max_y:
                        max_y = wy
                    if wz > max_z:
                        max_z = wz
            except Exception as exc:
                result.errors.append(f"Lỗi đọc POSITION mesh '{mesh.get('name', m_idx)}': {exc}")

            # Kiểm tra NaN/Inf và chất lượng vector pháp tuyến (Smooth PBR v2.0.0)
            for attr_name in ("NORMAL", "TEXCOORD_0", "COLOR_0", "TANGENT"):
                if attr_name in attrs:
                    if attr_name == "NORMAL":
                        has_normals = True
                    if attr_name == "TEXCOORD_0":
                        has_uvs = True
                    if attr_name == "TANGENT":
                        has_tangents = True
                    try:
                        attr_vals, n_nan_a = decode_accessor(gltf, bin_data, int(attrs[attr_name]))
                        nan_inf_total += n_nan_a
                        if attr_name == "NORMAL":
                            for nv in attr_vals:
                                if len(nv) >= 3:
                                    nlen = math.sqrt(nv[0] * nv[0] + nv[1] * nv[1] + nv[2] * nv[2])
                                    if math.isnan(nlen) or nlen < 1e-6:
                                        zero_normal_count += 1
                                    elif nlen < n_len_min or nlen > n_len_max:
                                        non_unit_normal_count += 1
                        elif attr_name == "TANGENT":
                            for tv in attr_vals:
                                if len(tv) >= 4:
                                    tlen = math.sqrt(tv[0] * tv[0] + tv[1] * tv[1] + tv[2] * tv[2])
                                    if math.isnan(tlen) or tlen < 1e-6:
                                        zero_tangent_count += 1
                                    if abs(abs(tv[3]) - 1.0) > 1e-3:
                                        invalid_tangent_w_count += 1
                    except Exception as exc:
                        result.errors.append(f"Lỗi đọc {attr_name}: {exc}")

            # Đếm số tam giác & kiểm tra hình học chỉ mục hóa (indexed geometry v4.0.0)
            mode = int(prim.get("mode", 4))  # 4 = TRIANGLES
            if "indices" in prim:
                indexed_primitives += 1
                idx_acc = gltf["accessors"][int(prim["indices"])]
                idx_count = int(idx_acc.get("count", 0))
                if mode == 4:
                    total_tris += idx_count // 3
                elif mode in (5, 6):
                    total_tris += max(0, idx_count - 2)
            else:
                unindexed_primitives += 1
                pos_acc = gltf["accessors"][int(attrs["POSITION"])]
                v_count = int(pos_acc.get("count", 0))
                if mode == 4:
                    total_tris += v_count // 3
                elif mode in (5, 6):
                    total_tris += max(0, v_count - 2)

    # Kiểm tra ảnh PBR nhúng trong GLB
    images = gltf.get("images", [])
    buffer_views = gltf.get("bufferViews", [])
    texture_dims: List[Dict[str, Any]] = []
    max_tex_px = int(budget.get("max_texture_px", 512))
    for i_idx, img in enumerate(images):
        if "bufferView" in img:
            bv = buffer_views[int(img["bufferView"])]
            b_off = int(bv.get("byteOffset", 0))
            b_len = int(bv.get("byteLength", 0))
            fmt, w, h = parse_image_dimensions_bytes(bin_data[b_off : b_off + b_len])
            texture_dims.append({"index": i_idx, "format": fmt, "width": w, "height": h})
            if w and h and max(w, h) > max_tex_px:
                result.errors.append(
                    f"Texture nhúng #{i_idx} vượt giới hạn {max_tex_px}px ({w}x{h})."
                )

    # Kiểm tra quy tắc node đặc biệt nếu tên tệp yêu cầu
    node_names = [str(n.get("name", "")) for n in nodes]
    fname_lower = file_path.name.lower()
    if "_l1_l3.glb" in fname_lower:
        for req_node in ("Level_1", "Level_2", "Level_3"):
            if req_node not in node_names:
                result.errors.append(f"Thiếu node nâng cấp bắt buộc '{req_node}' cho tệp đa cấp.")
    if "tower" in fname_lower and "crossbow" in fname_lower:
        if "turret" not in node_names:
            result.errors.append("Thiếu node 'turret' cho tháp nỏ xoay được.")

    # Đánh giá ngân sách & pivot
    tris_min = int(budget.get("tris_min", 250))
    tris_max = int(budget.get("tris_max", 1200))
    max_dc = int(budget.get("max_draw_calls", 3))
    max_mb = float(budget.get("max_mb", 0.6))
    y_tol = float(budget.get("pivot_y_tolerance", 0.005))

    if nan_inf_total > 0:
        result.errors.append(f"Phát hiện {nan_inf_total} giá trị NaN/Inf trong dữ liệu hình học/transform.")
    if total_tris < tris_min or total_tris > tris_max:
        result.errors.append(
            f"Số tam giác ({total_tris}) ngoài ngân sách units_and_heroes ({tris_min}–{tris_max})."
        )
    if draw_calls > max_dc:
        result.errors.append(f"Số draw calls ({draw_calls}) vượt giới hạn ({max_dc}).")
    if size_mb > max_mb:
        result.errors.append(f"Dung lượng GLB ({size_kb:.2f} KB) vượt giới hạn {max_mb:.2f} MB.")

    if math.isfinite(min_y):
        if abs(min_y) > y_tol:
            result.errors.append(
                f"Pivot đáy sai chuẩn: min_y = {min_y:.4f}m (yêu cầu 0.0000 ± {y_tol}m)."
            )
    else:
        result.errors.append("Không tính được bounding box hợp lệ cho mô hình.")

    if zero_normal_count > 0:
        result.errors.append(
            f"Phát hiện {zero_normal_count} vector NORMAL suy biến (độ dài bằng 0), gây lỗi đổ bóng PBR."
        )
    elif non_unit_normal_count > 0:
        result.warnings.append(
            f"Có {non_unit_normal_count} vector NORMAL chưa chuẩn hóa độ dài đơn vị ({n_len_min}..{n_len_max})."
        )

    if zero_tangent_count > 0:
        result.errors.append(
            f"Phát hiện {zero_tangent_count} vector TANGENT suy biến (độ dài bằng 0)."
        )
    if invalid_tangent_w_count > 0:
        result.errors.append(
            f"Phát hiện {invalid_tangent_w_count} vector TANGENT có handedness w không thuộc {{-1, +1}}."
        )

    # Kiểm tra chi tiết kênh vật liệu PBR v2.0.0 & Emissive v3.0.0
    materials = gltf.get("materials", [])
    pbr_albedo_mats = 0
    pbr_normal_mats = 0
    pbr_orm_mats = 0
    pbr_ao_mats = 0
    pbr_emissive_mats = 0
    pbr_full_triplet_mats = 0
    for m_i, mat in enumerate(materials):
        pbr_mr = mat.get("pbrMetallicRoughness", {})
        has_alb = "baseColorTexture" in pbr_mr
        has_nrm = "normalTexture" in mat
        has_orm = "metallicRoughnessTexture" in pbr_mr
        has_ao = "occlusionTexture" in mat
        if has_alb:
            pbr_albedo_mats += 1
        if has_nrm:
            pbr_normal_mats += 1
        if has_orm:
            pbr_orm_mats += 1
        if has_ao:
            pbr_ao_mats += 1
        if has_alb and has_nrm and has_orm:
            pbr_full_triplet_mats += 1

        em_fac = mat.get("emissiveFactor")
        if em_fac is not None:
            if not isinstance(em_fac, list) or len(em_fac) != 3 or any(
                (not isinstance(v, (int, float))) or (not math.isfinite(float(v))) or float(v) < 0.0 or float(v) > 1.0
                for v in em_fac
            ):
                result.errors.append(
                    f"Vật liệu #{m_i} có emissiveFactor không hợp lệ (yêu cầu mảng 3 số trong [0.0, 1.0]): {em_fac!r}"
                )
            elif any(float(v) > 0.0 for v in em_fac):
                pbr_emissive_mats += 1
        elif "emissiveTexture" in mat:
            pbr_emissive_mats += 1

    # Kiểm tra điểm neo socket liên-module & siêu dữ liệu chiến thuật Pha 3 (v3.0.0)
    socket_prefixes = ("socket_", "anchor_", "mount_", "attach_", "vfx_", "hud_")
    socket_nodes = [nm for nm in node_names if nm.lower().startswith(socket_prefixes)]
    extras_socket_count = 0
    has_tactical_extras = False
    for extra_holder in (gltf.get("extras"), gltf.get("asset", {}).get("extras")):
        if isinstance(extra_holder, dict) and extra_holder:
            has_tactical_extras = True
            for k in ("sockets", "socket_anchors", "anchors", "vfx_sockets", "tactical_sockets"):
                val = extra_holder.get(k)
                if isinstance(val, (list, dict)):
                    extras_socket_count += len(val)
    for n in nodes:
        ne = n.get("extras")
        if isinstance(ne, dict) and ne:
            has_tactical_extras = True
            for k in ("sockets", "socket_anchors", "anchors"):
                val = ne.get(k)
                if isinstance(val, (list, dict)):
                    extras_socket_count += len(val)
    total_socket_anchors = len(socket_nodes) + extras_socket_count

    # Phân tầng độ phân giải texture PBR nhúng (v4 HD >= 256px, v3 HD >= 224px)
    valid_tex_dims = [max(int(t["width"]), int(t["height"])) for t in texture_dims if t.get("width") and t.get("height")]
    min_tex_px = min(valid_tex_dims) if valid_tex_dims else 0
    max_tex_found_px = max(valid_tex_dims) if valid_tex_dims else 0
    v3_hd_min_px = int(budget.get("v3_hd_texture_min_px", 224))
    v4_hd_min_px = int(budget.get("v4_hd_texture_min_px", 256))
    v5_gold_px = int(budget.get("v5_gold_max_px", 512))
    if max_tex_found_px >= v5_gold_px and min_tex_px >= v4_hd_min_px:
        texture_tier = "v5_gold_hd"
    elif max_tex_found_px >= v4_hd_min_px and min_tex_px >= v4_hd_min_px:
        texture_tier = "v4_hd"
    elif max_tex_found_px >= v3_hd_min_px and min_tex_px >= v3_hd_min_px:
        texture_tier = "v3_hd"
    elif max_tex_found_px >= 128:
        texture_tier = "v2_sd"
    elif max_tex_found_px > 0:
        texture_tier = "low_res"
    else:
        texture_tier = "none"

    # Kiểm tra cân tâm trục X/Z quanh gốc (0, 0)
    pivot_xz_offset = None
    if math.isfinite(min_x) and math.isfinite(max_x) and math.isfinite(min_z) and math.isfinite(max_z):
        cx = (min_x + max_x) * 0.5
        cz = (min_z + max_z) * 0.5
        pivot_xz_offset = round(math.hypot(cx, cz), 4)
        if pivot_xz_offset > 0.75 and not any(k in fname_lower for k in ("boat", "ram", "tower", "elephant")):
            result.warnings.append(
                f"Tâm ngang X/Z lệch khá xa gốc tọa độ ({pivot_xz_offset:.3f}m)."
            )

    pbr_channels_present = sum(1 for c in (pbr_albedo_mats, pbr_normal_mats, pbr_orm_mats) if c > 0)
    # Đánh giá mức độ sẵn sàng Stylized PBR v2.0.0 (Pha 2)
    pbr_v2_ready = (
        bool(images)
        and has_normals
        and has_uvs
        and zero_normal_count == 0
        and pbr_full_triplet_mats > 0
    )
    if not pbr_v2_ready:
        missing_parts: List[str] = []
        if not has_normals:
            missing_parts.append("NORMAL")
        if not has_uvs:
            missing_parts.append("TEXCOORD_0")
        if not images:
            missing_parts.append("texture nhúng")
        if pbr_albedo_mats == 0:
            missing_parts.append("baseColorTexture")
        if pbr_normal_mats == 0:
            missing_parts.append("normalTexture")
        if pbr_orm_mats == 0:
            missing_parts.append("metallicRoughnessTexture")
        detail = ", ".join(missing_parts) if missing_parts else "chưa đủ bộ 3 kênh PBR trên cùng vật liệu"
        msg = f"Chưa đạt chuẩn Stylized PBR v2.0.0 ({detail})."
        if strict_pbr or strict_v3 or strict_v4 or strict_v5 or strict_v6 or strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12:
            result.errors.append(msg)
        else:
            result.warnings.append(msg)

    # Đánh giá mức độ sẵn sàng Masterwork / Tactical PBR v3.0.0 (Pha 3)
    pbr_v3_ready = (
        pbr_v2_ready
        and zero_tangent_count == 0
        and invalid_tangent_w_count == 0
        and texture_tier in ("v3_hd", "v4_hd", "v5_gold_hd")
        and (has_tangents or total_socket_anchors >= 1 or pbr_emissive_mats >= 1 or has_tactical_extras)
    )
    if (strict_v3 or strict_v4 or strict_v5 or strict_v6 or strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not pbr_v3_ready:
        v3_missing: List[str] = []
        if texture_tier not in ("v3_hd", "v4_hd", "v5_gold_hd"):
            v3_missing.append(f"texture PBR HD >= {v3_hd_min_px}px (hiện min={min_tex_px}px)")
        if not (has_tangents or total_socket_anchors >= 1 or pbr_emissive_mats >= 1 or has_tactical_extras):
            v3_missing.append("thiếu nâng cấp Pha 3 (TANGENT VEC4 / Socket_* / tactical extras)")
        if v3_missing:
            result.errors.append(f"Chưa đạt chuẩn Masterwork PBR v3.0.0 ({', '.join(v3_missing)}).")

    # Đánh giá mức độ sẵn sàng Masterwork Integration v4.0.0 (Pha 4)
    v4_min_sockets = int(budget.get("v4_min_sockets", 2))
    pbr_v4_ready = (
        pbr_v3_ready
        and indexed_primitives > 0
        and unindexed_primitives == 0
        and has_tangents
        and texture_tier in ("v4_hd", "v5_gold_hd")
        and total_socket_anchors >= v4_min_sockets
        and (pbr_emissive_mats >= 1 or has_tactical_extras)
    )
    if (strict_v4 or strict_v5 or strict_v6 or strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not pbr_v4_ready:
        v4_missing: List[str] = []
        if unindexed_primitives > 0 or indexed_primitives == 0:
            v4_missing.append(f"hình học chỉ mục hóa indexed (unindexed={unindexed_primitives})")
        if not has_tangents:
            v4_missing.append("thuộc tính TANGENT VEC4 trực chuẩn Gram-Schmidt")
        if texture_tier not in ("v4_hd", "v5_gold_hd"):
            v4_missing.append(f"texture PBR HD >= {v4_hd_min_px}px (hiện min={min_tex_px}px)")
        if total_socket_anchors < v4_min_sockets:
            v4_missing.append(f"tối thiểu {v4_min_sockets} điểm neo Socket_*/extras (hiện {total_socket_anchors})")
        if not (pbr_emissive_mats >= 1 or has_tactical_extras):
            v4_missing.append("kênh emissive PBR hoặc gltf.extras liên-module")
        if v4_missing:
            result.errors.append(f"Chưa đạt chuẩn Masterwork Integration v4.0.0 ({', '.join(v4_missing)}).")

    # Đánh giá mức độ sẵn sàng Gold Master v5.0.0 (Pha 5)
    v5_min_sockets = int(budget.get("v5_min_sockets", 6))
    v5_min_tex = int(budget.get("v5_min_embedded_textures", 9))
    pbr_v5_ready = (
        pbr_v4_ready
        and pbr_ao_mats >= 1
        and pbr_emissive_mats >= 1
        and len(images) >= v5_min_tex
        and total_socket_anchors >= v5_min_sockets
        and has_tactical_extras
    )
    if (strict_v5 or strict_v6 or strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not pbr_v5_ready:
        v5_missing: List[str] = []
        if pbr_ao_mats < 1:
            v5_missing.append("occlusionTexture (AO) gắn trên vật liệu PBR")
        if pbr_emissive_mats < 1:
            v5_missing.append("kênh emissive PBR (emissiveFactor/emissiveTexture)")
        if len(images) < v5_min_tex:
            v5_missing.append(f"tối thiểu {v5_min_tex} bản đồ PBR nhúng (hiện {len(images)})")
        if total_socket_anchors < v5_min_sockets:
            v5_missing.append(f"tối thiểu {v5_min_sockets} điểm neo Socket_*/extras (hiện {total_socket_anchors})")
        if not has_tactical_extras:
            v5_missing.append("metadata chiến thuật gltf.extras/asset.extras")
        if v5_missing:
            result.errors.append(f"Chưa đạt chuẩn Gold Master v5.0.0 ({', '.join(v5_missing)}).")

    # Đánh giá mức độ sẵn sàng Release Candidate v6.0.0 (Pha 6 — Steam 1.0 RC)
    v6_min_sockets = int(budget.get("v6_min_sockets", 7))
    gltf_extras_dict = gltf.get("extras") if isinstance(gltf.get("extras"), dict) else {}
    asset_extras_dict = gltf.get("asset", {}).get("extras") if isinstance(gltf.get("asset", {}).get("extras"), dict) else {}
    dual_extras_ok = bool(gltf_extras_dict) and bool(asset_extras_dict)
    merged_extras_str = json.dumps({"g": gltf_extras_dict, "a": asset_extras_dict}, ensure_ascii=False).lower()
    has_v12_schema = (
        str(gltf_extras_dict.get("schema_version", "")).startswith("12.")
        or str(asset_extras_dict.get("schema_version", "")).startswith("12.")
        or "phase_12" in merged_extras_str
        or "definitive_edition" in merged_extras_str
        or "definitive-edition-v12" in merged_extras_str
        or "rc-steam-1.2-v12" in merged_extras_str
        or "definitive_edition_v12_ready" in merged_extras_str
    )
    has_v11_schema = (
        str(gltf_extras_dict.get("schema_version", "")).startswith("11.")
        or str(asset_extras_dict.get("schema_version", "")).startswith("11.")
        or "phase_11" in merged_extras_str
        or "post_launch" in merged_extras_str
        or "post-launch-v11" in merged_extras_str
        or "rc-steam-1.1-v11" in merged_extras_str
        or "post_launch_v11_ready" in merged_extras_str
        or has_v12_schema
    )
    has_v10_schema = (
        str(gltf_extras_dict.get("schema_version", "")).startswith("10.")
        or str(asset_extras_dict.get("schema_version", "")).startswith("10.")
        or "phase_10" in merged_extras_str
        or "day_one_master" in merged_extras_str
        or "day-one-master-v10" in merged_extras_str
        or "rc-steam-1.0-v10" in merged_extras_str
        or "day1_master" in merged_extras_str
        or "day_one_master_v10_ready" in merged_extras_str
        or has_v11_schema
    )
    has_v9_schema = (
        str(gltf_extras_dict.get("schema_version", "")).startswith("9.")
        or str(asset_extras_dict.get("schema_version", "")).startswith("9.")
        or "phase_9" in merged_extras_str
        or "launch_polish" in merged_extras_str
        or "launch-polish-v9" in merged_extras_str
        or "rc-steam-1.0-v9" in merged_extras_str
        or "desktop_4k_ready" in merged_extras_str
        or has_v10_schema
    )
    has_v8_schema = (
        str(gltf_extras_dict.get("schema_version", "")).startswith("8.")
        or str(asset_extras_dict.get("schema_version", "")).startswith("8.")
        or "phase_8" in merged_extras_str
        or "steam_launch_final" in merged_extras_str
        or "steam_1_0_final" in merged_extras_str
        or "rc-steam-1.0-v8" in merged_extras_str
        or "steam_final" in merged_extras_str
        or "steam_deck_oled_60fps_ready" in merged_extras_str
        or has_v9_schema
    )
    has_v7_schema = (
        str(gltf_extras_dict.get("schema_version", "")).startswith("7.")
        or str(asset_extras_dict.get("schema_version", "")).startswith("7.")
        or "phase_7" in merged_extras_str
        or "painterly_master" in merged_extras_str
        or "rc-steam-1.0-v7" in merged_extras_str
        or has_v8_schema
    )
    has_v6_schema = (
        str(gltf_extras_dict.get("schema_version", "")).startswith("6.")
        or str(asset_extras_dict.get("schema_version", "")).startswith("6.")
        or "phase_6" in merged_extras_str
        or "release_candidate" in merged_extras_str
        or has_v7_schema
    )
    has_512_hd_tex = max_tex_found_px >= 512
    pbr_v6_ready = (
        pbr_v5_ready
        and dual_extras_ok
        and has_v6_schema
        and has_512_hd_tex
        and total_socket_anchors >= v6_min_sockets
    )
    if (strict_v6 or strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not pbr_v6_ready:
        v6_missing: List[str] = []
        if not dual_extras_ok:
            v6_missing.append("metadata kép gltf.extras + asset.extras")
        if not has_v6_schema:
            v6_missing.append("dấu chuẩn schema_version 6.x / phase_6_release_candidate")
        if not has_512_hd_tex:
            v6_missing.append(f"tối thiểu 1 bản đồ PBR HD >= 512px (hiện max={max_tex_found_px}px)")
        if total_socket_anchors < v6_min_sockets:
            v6_missing.append(f"tối thiểu {v6_min_sockets} điểm neo Socket_*/extras (hiện {total_socket_anchors})")
        if v6_missing:
            result.errors.append(f"Chưa đạt chuẩn Release Candidate v6.0.0 ({', '.join(v6_missing)}).")

    # Đánh giá mức độ sẵn sàng Painterly Master v7.0.0 (Pha 7 — Steam 1.0 Painterly Master)
    v7_min_sockets = int(budget.get("v7_min_sockets", 8))
    pbr_v7_ready = (
        pbr_v6_ready
        and has_v7_schema
        and total_socket_anchors >= v7_min_sockets
    )
    if (strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not pbr_v7_ready:
        v7_missing: List[str] = []
        if not has_v7_schema:
            v7_missing.append("dấu chuẩn schema_version 7.x / phase_7_painterly_master / rc-steam-1.0-v7")
        if total_socket_anchors < v7_min_sockets:
            v7_missing.append(f"tối thiểu {v7_min_sockets} điểm neo Socket_*/extras (hiện {total_socket_anchors})")
        if v7_missing:
            result.errors.append(f"Chưa đạt chuẩn Painterly Master v7.0.0 ({', '.join(v7_missing)}).")

    # Đánh giá mức độ sẵn sàng Steam 1.0 Final v8.0.0 (Pha 8 — Steam Launch Final)
    v8_min_sockets = int(budget.get("v8_min_sockets", 8))
    pbr_v8_ready = (
        pbr_v7_ready
        and has_v8_schema
        and total_socket_anchors >= v8_min_sockets
    )
    if (strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not pbr_v8_ready:
        v8_missing: List[str] = []
        if not has_v8_schema:
            v8_missing.append("dấu chuẩn schema_version 8.x / phase_8_steam_1_0_final / rc-steam-1.0-v8")
        if total_socket_anchors < v8_min_sockets:
            v8_missing.append(f"tối thiểu {v8_min_sockets} điểm neo Socket_*/extras (hiện {total_socket_anchors})")
        if v8_missing:
            result.errors.append(f"Chưa đạt chuẩn Steam 1.0 Final v8.0.0 ({', '.join(v8_missing)}).")

    # Đánh giá mức độ sẵn sàng Launch Polish v9.0.0 (Pha 9 — SteamDeck_OLED_60FPS & Desktop_4K_Ready)
    v9_min_sockets = int(budget.get("v9_min_sockets", 8))
    pbr_v9_ready = (
        pbr_v8_ready
        and has_v9_schema
        and total_socket_anchors >= v9_min_sockets
    )
    if (strict_v9 or strict_v10 or strict_v11 or strict_v12) and not pbr_v9_ready:
        v9_missing: List[str] = []
        if not has_v9_schema:
            v9_missing.append("dấu chuẩn schema_version 9.x / phase_9_launch_polish_v9 / rc-steam-1.0-v9")
        if total_socket_anchors < v9_min_sockets:
            v9_missing.append(f"tối thiểu {v9_min_sockets} điểm neo Socket_*/extras (hiện {total_socket_anchors})")
        if v9_missing:
            result.errors.append(f"Chưa đạt chuẩn Launch Polish v9.0.0 ({', '.join(v9_missing)}).")

    # Đánh giá mức độ sẵn sàng Day-One Master v10.0.0 (Pha 10 — Steam 1.0 Day-One Master)
    v10_min_sockets = int(budget.get("v10_min_sockets", 8))
    pbr_v10_ready = (
        pbr_v9_ready
        and has_v10_schema
        and total_socket_anchors >= v10_min_sockets
    )
    if (strict_v10 or strict_v11 or strict_v12) and not pbr_v10_ready:
        v10_missing: List[str] = []
        if not has_v10_schema:
            v10_missing.append("dấu chuẩn schema_version 10.x / phase_10_day_one_master_v10 / rc-steam-1.0-v10")
        if total_socket_anchors < v10_min_sockets:
            v10_missing.append(f"tối thiểu {v10_min_sockets} điểm neo Socket_*/extras (hiện {total_socket_anchors})")
        if v10_missing:
            result.errors.append(f"Chưa đạt chuẩn Day-One Master v10.0.0 ({', '.join(v10_missing)}).")

    # Đánh giá mức độ sẵn sàng Post-Launch v11.0.0 (Pha 11 — Steam 1.1 Post-Launch)
    v11_min_sockets = int(budget.get("v11_min_sockets", 8))
    pbr_v11_ready = (
        pbr_v10_ready
        and has_v11_schema
        and total_socket_anchors >= v11_min_sockets
    )
    if (strict_v11 or strict_v12) and not pbr_v11_ready:
        v11_missing: List[str] = []
        if not has_v11_schema:
            v11_missing.append("dấu chuẩn schema_version 11.x / phase_11_post_launch_v11 / rc-steam-1.1-v11")
        if total_socket_anchors < v11_min_sockets:
            v11_missing.append(f"tối thiểu {v11_min_sockets} điểm neo Socket_*/extras (hiện {total_socket_anchors})")
        if v11_missing:
            result.errors.append(f"Chưa đạt chuẩn Post-Launch v11.0.0 ({', '.join(v11_missing)}).")

    # Đánh giá mức độ sẵn sàng Definitive Edition v12.0.0 (Pha 12 — Steam 1.2 Definitive Edition)
    v12_min_sockets = int(budget.get("v12_min_sockets", 8))
    pbr_v12_ready = (
        pbr_v11_ready
        and has_v12_schema
        and total_socket_anchors >= v12_min_sockets
    )
    if strict_v12 and not pbr_v12_ready:
        v12_missing: List[str] = []
        if not has_v12_schema:
            v12_missing.append("dấu chuẩn schema_version 12.x / phase_12_definitive_edition_v12 / rc-steam-1.2-v12")
        if total_socket_anchors < v12_min_sockets:
            v12_missing.append(f"tối thiểu {v12_min_sockets} điểm neo Socket_*/extras (hiện {total_socket_anchors})")
        if v12_missing:
            result.errors.append(f"Chưa đạt chuẩn Definitive Edition v12.0.0 ({', '.join(v12_missing)}).")

    result.metrics = {
        "gltf_version": version,
        "size_kb": size_kb,
        "triangles": total_tris,
        "vertices": total_verts,
        "draw_calls": draw_calls,
        "indexed_primitives": indexed_primitives,
        "unindexed_primitives": unindexed_primitives,
        "nan_inf_count": nan_inf_total,
        "zero_normal_count": zero_normal_count,
        "non_unit_normal_count": non_unit_normal_count,
        "has_tangents": has_tangents,
        "zero_tangent_count": zero_tangent_count,
        "invalid_tangent_w_count": invalid_tangent_w_count,
        "bounds_min_m": [round(min_x, 4), round(min_y, 4), round(min_z, 4)] if math.isfinite(min_y) else None,
        "bounds_max_m": [round(max_x, 4), round(max_y, 4), round(max_z, 4)] if math.isfinite(max_y) else None,
        "pivot_xz_offset_m": pivot_xz_offset,
        "nodes": node_names,
        "socket_nodes": socket_nodes,
        "extras_socket_count": extras_socket_count,
        "total_socket_anchors": total_socket_anchors,
        "has_tactical_extras": has_tactical_extras,
        "material_count": len(materials),
        "embedded_textures": len(images),
        "texture_dims": texture_dims,
        "min_texture_px": min_tex_px,
        "max_texture_px": max_tex_found_px,
        "texture_tier": texture_tier,
        "pbr_channels": {
            "albedo_materials": pbr_albedo_mats,
            "normal_materials": pbr_normal_mats,
            "orm_materials": pbr_orm_mats,
            "ao_materials": pbr_ao_mats,
            "emissive_materials": pbr_emissive_mats,
            "full_triplet_materials": pbr_full_triplet_mats,
            "score": f"{pbr_channels_present}/3",
        },
        "has_normals": has_normals,
        "has_uvs": has_uvs,
        "pbr_v2_ready": pbr_v2_ready,
        "pbr_v3_ready": pbr_v3_ready,
        "pbr_v4_ready": pbr_v4_ready,
        "pbr_v5_ready": pbr_v5_ready,
        "dual_gltf_asset_extras": dual_extras_ok,
        "pbr_v6_ready": pbr_v6_ready,
        "pbr_v7_ready": pbr_v7_ready,
        "pbr_v8_ready": pbr_v8_ready,
        "pbr_v9_ready": pbr_v9_ready,
        "pbr_v10_ready": pbr_v10_ready,
        "pbr_v11_ready": pbr_v11_ready,
        "pbr_v12_ready": pbr_v12_ready,
    }


# ==============================================================================
# KIỂM ĐỊNH 2: ẢNH KIỂM ĐỊNH ĐA GÓC (.jpg)
# ==============================================================================

def audit_qa_image(file_path: Path, result: FileAuditResult, max_px: int = 1600) -> None:
    raw = file_path.read_bytes()
    fmt, w, h = parse_image_dimensions_bytes(raw)
    result.metrics = {
        "detected_format": fmt,
        "width_px": w,
        "height_px": h,
        "size_kb": round(len(raw) / 1024.0, 2),
    }

    if file_path.suffix.lower() not in (".jpg", ".jpeg"):
        result.errors.append(f"Phần mở rộng ảnh QA phải là .jpg/.jpeg (hiện là {file_path.suffix}).")
    if fmt != "JPEG":
        result.errors.append(f"Định dạng nhị phân ảnh QA không phải JPEG chuẩn (phát hiện {fmt}; cấm PNG).")
    if w is None or h is None:
        result.errors.append("Không đọc được kích thước pixel từ header JPEG.")
    else:
        if max(w, h) > max_px:
            result.errors.append(f"Kích thước ảnh QA ({w}x{h}px) vượt giới hạn {max_px}px.")
        if min(w, h) < 256:
            result.warnings.append(f"Độ phân giải ảnh QA khá nhỏ ({w}x{h}px).")


# ==============================================================================
# KIỂM ĐỊNH 3: UTF-8 SẠCH & PLACEHOLDER CHUNG CHO FILE TEXT
# ==============================================================================

def check_text_utf8_clean(file_path: Path, result: FileAuditResult, check_placeholders: bool = True) -> Optional[str]:
    raw = file_path.read_bytes()
    if len(raw) == 0:
        result.errors.append("Tệp rỗng (0 bytes).")
        return None
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        result.errors.append(f"Lỗi giải mã UTF-8: {exc}")
        return None

    bad_count = text.count("\ufffd")
    if bad_count > 0:
        result.errors.append(f"Phát hiện {bad_count} ký tự lỗi mã hóa UTF-8 (\\ufffd).")

    if check_placeholders:
        for pat in PLACEHOLDER_PATTERNS:
            m = pat.search(text)
            if m:
                result.errors.append(f"Phát hiện chuỗi chưa hoàn thiện '{m.group(0)}' trong tệp.")

    return text


# ==============================================================================
# KIỂM ĐỊNH 4: MÃ NGUỒN JAVASCRIPT (.js — VO26..VO29)
# ==============================================================================

def js_pure_python_balance_check(code: str) -> List[str]:
    """Bộ kiểm tra cân bằng chuỗi, comment và ngoặc thuần Python cho mã nguồn JS."""
    errors: List[str] = []
    stack: List[Tuple[str, int]] = []
    pairs = {"(": ")", "[": "]", "{": "}"}
    closing = {")": "(", "]": "[", "}": "{"}

    i = 0
    n = len(code)
    line = 1
    state = "NORMAL"  # NORMAL, SINGLE, DOUBLE, TEMPLATE, LINE_COMMENT, BLOCK_COMMENT
    state_start_line = 1

    while i < n:
        ch = code[i]
        nxt = code[i + 1] if i + 1 < n else ""

        if ch == "\n":
            line += 1

        if state == "NORMAL":
            if ch == "/" and nxt == "/":
                state = "LINE_COMMENT"
                i += 2
                continue
            if ch == "/" and nxt == "*":
                state = "BLOCK_COMMENT"
                state_start_line = line
                i += 2
                continue
            if ch == "'":
                state = "SINGLE"
                state_start_line = line
                i += 1
                continue
            if ch == '"':
                state = "DOUBLE"
                state_start_line = line
                i += 1
                continue
            if ch == "`":
                state = "TEMPLATE"
                state_start_line = line
                i += 1
                continue
            if ch in pairs:
                stack.append((ch, line))
            elif ch in closing:
                if not stack or stack[-1][0] != closing[ch]:
                    errors.append(f"Ngoặc đóng '{ch}' không khớp tại dòng {line}.")
                else:
                    stack.pop()
            i += 1
            continue

        if state == "LINE_COMMENT":
            if ch == "\n":
                state = "NORMAL"
            i += 1
            continue

        if state == "BLOCK_COMMENT":
            if ch == "*" and nxt == "/":
                state = "NORMAL"
                i += 2
                continue
            i += 1
            continue

        if state == "SINGLE":
            if ch == "\\":
                i += 2
                continue
            if ch == "\n":
                errors.append(f"Chuỗi nháy đơn chưa đóng bắt đầu từ dòng {state_start_line}.")
                state = "NORMAL"
                i += 1
                continue
            if ch == "'":
                state = "NORMAL"
            i += 1
            continue

        if state == "DOUBLE":
            if ch == "\\":
                i += 2
                continue
            if ch == "\n":
                errors.append(f"Chuỗi nháy kép chưa đóng bắt đầu từ dòng {state_start_line}.")
                state = "NORMAL"
                i += 1
                continue
            if ch == '"':
                state = "NORMAL"
            i += 1
            continue

        if state == "TEMPLATE":
            if ch == "\\":
                i += 2
                continue
            if ch == "`":
                state = "NORMAL"
            i += 1
            continue

    if state == "BLOCK_COMMENT":
        errors.append(f"Comment khối /* chưa đóng từ dòng {state_start_line}.")
    elif state in ("SINGLE", "DOUBLE", "TEMPLATE"):
        errors.append(f"Chuỗi/template literal chưa đóng từ dòng {state_start_line}.")

    for op, ln in stack:
        errors.append(f"Ngoặc mở '{op}' chưa được đóng (từ dòng {ln}).")

    return errors


def audit_js(file_path: Path, result: FileAuditResult, strict_v5: bool = False, strict_v6: bool = False, strict_v7: bool = False, strict_v8: bool = False, strict_v9: bool = False, strict_v10: bool = False, strict_v11: bool = False, strict_v12: bool = False) -> None:
    text = check_text_utf8_clean(file_path, result, check_placeholders=True)
    if text is None:
        return

    lines = text.splitlines()
    node_bin = shutil.which("node")
    node_check_used = False

    if node_bin:
        node_check_used = True
        proc = subprocess.run(
            [node_bin, "--check", str(file_path)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=15,
        )
        if proc.returncode != 0:
            raw_err = (proc.stderr or proc.stdout).strip()
            if any(k in raw_err for k in ("To load an ES module", "Unexpected token 'export'", "Cannot use import statement")):
                proc_esm = subprocess.run(
                    [node_bin, "--input-type=module", "--check"],
                    input=text,
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    timeout=15,
                )
                if proc_esm.returncode != 0:
                    err_msg = (proc_esm.stderr or proc_esm.stdout).strip().splitlines()[:4]
                    result.errors.append("Lỗi cú pháp JS ESM (node --input-type=module --check): " + " | ".join(err_msg))
            else:
                err_msg = raw_err.splitlines()[:4]
                result.errors.append("Lỗi cú pháp JS (node --check): " + " | ".join(err_msg))
    else:
        bal_errs = js_pure_python_balance_check(text)
        result.errors.extend(bal_errs)

    if len(lines) < 20:
        result.warnings.append(f"Module JS có số dòng khá ngắn ({len(lines)} dòng).")

    has_export_or_global = bool(
        re.search(r"(?:\bwindow\.SVKQ\w*\b|\bexport\s+(?:default|const|class|function)\b|\bexport\s*\{|\bmodule\.exports\b)", text)
    )
    if not has_export_or_global:
        result.warnings.append("Chưa thấy khai báo export hoặc gắn namespace `window.SVKQ*`.")

    low_text = text.lower()
    v2_palette_hits = sorted({hx for hx in STYLE_PALETTE_HEX_SET if hx in low_text})
    has_v2_marker = ("2.0.0" in text) or ("stylized pbr" in low_text)
    has_v12_marker = ("12.0.0" in text) or ("runDefinitiveEditionSelfCheck" in text) or ("definitive_edition" in low_text) or ("definitive-edition-v12" in low_text) or ("rc-steam-1.2-v12" in low_text) or ("phase_12" in low_text) or ("v12_self_check" in low_text)
    has_v11_marker = ("11.0.0" in text) or ("runPostLaunchSelfCheck" in text) or ("post_launch" in low_text) or ("post-launch-v11" in low_text) or ("rc-steam-1.1-v11" in low_text) or ("phase_11" in low_text) or ("v11_self_check" in low_text) or has_v12_marker
    has_v10_marker = ("10.0.0" in text) or ("runDayOneMasterSelfCheck" in text) or ("day_one_master" in low_text) or ("day-one-master-v10" in low_text) or ("rc-steam-1.0-v10" in low_text) or ("phase_10" in low_text) or ("v10_self_check" in low_text) or ("day1_master" in low_text) or has_v11_marker
    has_v9_marker = ("9.0.0" in text) or ("runLaunchPolishSelfCheck" in text) or ("launch_polish" in low_text) or ("launch-polish-v9" in low_text) or ("rc-steam-1.0-v9" in low_text) or ("phase_9" in low_text) or ("v9_self_check" in low_text) or ("desktop_4k_ready" in low_text) or has_v10_marker
    has_v8_marker = ("8.0.0" in text) or ("runSteamFinalSelfCheck" in text) or ("runSteamLaunchSelfCheck" in text) or ("steam_launch_final" in low_text) or ("steam_1_0_final" in low_text) or ("rc-steam-1.0-v8" in low_text) or ("phase_8" in low_text) or ("v8_self_check" in low_text) or has_v9_marker
    has_v7_marker = ("7.0.0" in text) or ("runPainterlyMasterSelfCheck" in text) or ("painterly_master" in low_text) or ("rc-steam-1.0-v7" in low_text) or ("phase_7" in low_text) or has_v8_marker
    has_v6_marker = ("6.0.0" in text) or ("runReleaseCandidateSelfCheck" in text) or ("release_candidate" in low_text) or ("rc-steam-1.0" in low_text) or ("phase_6" in low_text) or has_v7_marker
    has_v5_marker = ("5.0.0" in text) or ("runGoldMasterSelfCheck" in text) or ("gold_master" in low_text) or has_v6_marker
    if (strict_v5 or strict_v6 or strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not has_v5_marker:
        result.errors.append("Module JS chưa có dấu chuẩn Gold Master v5.0.0 (thiếu 5.0.0 / runGoldMasterSelfCheck).")
    if (strict_v6 or strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not has_v6_marker:
        result.errors.append("Module JS chưa có dấu chuẩn Release Candidate v6.0.0 (thiếu 6.0.0 / release_candidate / runReleaseCandidateSelfCheck).")
    if (strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not has_v7_marker:
        result.errors.append("Module JS chưa có dấu chuẩn Painterly Master v7.0.0 (thiếu 7.0.0 / painterly_master / runPainterlyMasterSelfCheck).")
    if (strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not has_v8_marker:
        result.errors.append("Module JS chưa có dấu chuẩn Steam 1.0 Final v8.0.0 (thiếu 8.0.0 / rc-steam-1.0-v8 / runSteamFinalSelfCheck).")
    if (strict_v9 or strict_v10 or strict_v11 or strict_v12) and not has_v9_marker:
        result.errors.append("Module JS chưa có dấu chuẩn Launch Polish v9.0.0 (thiếu 9.0.0 / rc-steam-1.0-v9 / launch_polish / runLaunchPolishSelfCheck).")
    if (strict_v10 or strict_v11 or strict_v12) and not has_v10_marker:
        result.errors.append("Module JS chưa có dấu chuẩn Day-One Master v10.0.0 (thiếu 10.0.0 / rc-steam-1.0-v10 / day_one_master / runDayOneMasterSelfCheck).")
    if (strict_v11 or strict_v12) and not has_v11_marker:
        result.errors.append("Module JS chưa có dấu chuẩn Post-Launch v11.0.0 (thiếu 11.0.0 / rc-steam-1.1-v11 / post_launch / runPostLaunchSelfCheck).")
    if strict_v12 and not has_v12_marker:
        result.errors.append("Module JS chưa có dấu chuẩn Definitive Edition v12.0.0 (thiếu 12.0.0 / rc-steam-1.2-v12 / definitive_edition / runDefinitiveEditionSelfCheck).")

    result.metrics = {
        "lines": len(lines),
        "chars": len(text),
        "node_check_used": node_check_used,
        "has_export_or_global": has_export_or_global,
        "v2_palette_hits": len(v2_palette_hits),
        "has_v2_marker": has_v2_marker,
        "gold_master_v5_ready": has_v5_marker,
        "release_candidate_v6_ready": has_v6_marker,
        "painterly_master_v7_ready": has_v7_marker,
        "steam_final_v8_ready": has_v8_marker,
        "launch_polish_v9_ready": has_v9_marker,
        "day_one_master_v10_ready": has_v10_marker,
        "post_launch_v11_ready": has_v11_marker,
        "definitive_edition_v12_ready": has_v12_marker,
    }


# ==============================================================================
# KIỂM ĐỊNH 5: DỮ LIỆU JSON (.json — VO12, VO22, VO23, VO24)
# ==============================================================================

def count_svg_entries(obj: Any) -> int:
    """Đếm đệ quy các mục icon SVG hợp lệ trong cấu trúc JSON."""
    count = 0
    if isinstance(obj, dict):
        if any(
            isinstance(v, str) and "<svg" in v.lower()
            for v in obj.values()
        ):
            return 1
        for v in obj.values():
            count += count_svg_entries(v)
    elif isinstance(obj, list):
        for item in obj:
            count += count_svg_entries(item)
    elif isinstance(obj, str) and "<svg" in obj.lower():
        return 1
    return count


def audit_json(file_path: Path, result: FileAuditResult, strict_v4: bool = False, strict_v5: bool = False, strict_v6: bool = False, strict_v7: bool = False, strict_v8: bool = False, strict_v9: bool = False, strict_v10: bool = False, strict_v11: bool = False, strict_v12: bool = False) -> None:
    text = check_text_utf8_clean(file_path, result, check_placeholders=True)
    if text is None:
        return

    try:
        data = json.loads(text.lstrip("\ufeff"))
    except json.JSONDecodeError as exc:
        result.errors.append(f"Lỗi cú pháp JSON tại dòng {exc.lineno}, cột {exc.colno}: {exc.msg}")
        return

    if not data:
        result.errors.append("Nội dung JSON rỗng.")
        return

    metrics: Dict[str, Any] = {
        "top_level_type": type(data).__name__,
        "top_level_keys": len(data) if isinstance(data, (dict, list)) else 0,
    }

    fname = file_path.name.lower()
    if "svg" in fname:
        svg_count = count_svg_entries(data)
        metrics["svg_icon_count"] = svg_count
        if svg_count < 16:
            result.errors.append(f"Số lượng icon SVG ({svg_count}) nhỏ hơn mức yêu cầu tối thiểu 16.")
    elif "rig_pose_pack" in fname:
        serialized = json.dumps(data).lower()
        if "idle" not in serialized and "walk" not in serialized and "attack" not in serialized:
            result.warnings.append("Không tìm thấy các khóa pose cơ bản (idle/walk/attack) trong rig pack.")
    elif "formation_ai_specs" in fname:
        serialized = json.dumps(data).lower()
        if "formation" not in serialized and "counter" not in serialized and "path" not in serialized:
            result.warnings.append("Thiếu các khóa đặc tả đội hình/khắc chế/AI trong enemy_formation_ai_specs.json.")
        if isinstance(data, dict):
            reg = data.get("v4_masterwork_socket_and_bounds_registry")
            tel = data.get("v4_wave_director_and_performance_telemetry")
            v4_ok = isinstance(reg, dict) and bool(reg) and isinstance(tel, dict) and bool(tel)
            metrics["v4_masterwork_ready"] = v4_ok
            if isinstance(reg, dict):
                units_map = reg.get("measured_glb_bounds_and_sockets", reg.get("units", {}))
                if isinstance(units_map, dict):
                    metrics["v4_registered_units"] = len(units_map)
            if (strict_v4 or strict_v5 or strict_v6 or strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not v4_ok:
                result.errors.append(
                    "Thiếu khối tích hợp Masterwork v4.0.0 (v4_masterwork_socket_and_bounds_registry / v4_wave_director_and_performance_telemetry)."
                )
    if isinstance(data, dict):
        sv = str(data.get("schema_version", data.get("version", "")))
        rc_low = str(data.get("release_candidate", "")).lower()
        rt_low = str(data.get("release_tier", "")).lower()
        ph_low = str(data.get("phase", "")).lower()
        v12_json_ok = (
            sv.startswith("12.")
            or any("v12" in str(k).lower() or "definitive_edition" in str(k).lower() or "phase_12" in str(k).lower() for k in data.keys())
            or rc_low in ("rc-steam-1.2-v12", "definitive-edition-v12")
            or rt_low in ("rc-steam-1.2-v12", "definitive-edition-v12")
            or "phase_12" in ph_low
            or "definitive_edition" in ph_low
        )
        v11_json_ok = (
            sv.startswith("11.")
            or any("v11" in str(k).lower() or "post_launch" in str(k).lower() or "phase_11" in str(k).lower() for k in data.keys())
            or rc_low in ("rc-steam-1.1-v11", "post-launch-v11")
            or rt_low in ("rc-steam-1.1-v11", "post-launch-v11")
            or "phase_11" in ph_low
            or "post_launch" in ph_low
            or v12_json_ok
        )
        v10_json_ok = (
            sv.startswith("10.")
            or any("v10" in str(k).lower() or "day_one_master" in str(k).lower() or "phase_10" in str(k).lower() for k in data.keys())
            or rc_low in ("rc-steam-1.0-v10", "day-one-master-v10")
            or rt_low in ("rc-steam-1.0-v10", "day-one-master-v10")
            or "phase_10" in ph_low
            or "day_one_master" in ph_low
            or v11_json_ok
        )
        v9_json_ok = sv.startswith("9.") or any("v9" in str(k).lower() or "launch_polish" in str(k).lower() for k in data.keys()) or rc_low == "rc-steam-1.0-v9" or rt_low == "launch-polish-v9" or v10_json_ok
        v8_json_ok = sv.startswith("8.") or any("v8" in str(k).lower() or "steam_final" in str(k).lower() or "steam_launch_final" in str(k).lower() or "steam_1_0" in str(k).lower() for k in data.keys()) or v9_json_ok
        v7_json_ok = sv.startswith("7.") or any("v7" in str(k).lower() or "painterly_master" in str(k).lower() for k in data.keys()) or v8_json_ok
        v6_json_ok = sv.startswith("6.") or any("v6" in str(k).lower() or "release_candidate" in str(k).lower() for k in data.keys()) or v7_json_ok
        v5_json_ok = sv.startswith("5.") or any("v5" in str(k).lower() or "gold_master" in str(k).lower() for k in data.keys()) or v6_json_ok
        metrics["v5_gold_master_ready"] = v5_json_ok
        metrics["v6_release_candidate_ready"] = v6_json_ok
        metrics["v7_painterly_master_ready"] = v7_json_ok
        metrics["v8_steam_final_ready"] = v8_json_ok
        metrics["v9_launch_polish_ready"] = v9_json_ok
        metrics["v10_day_one_master_ready"] = v10_json_ok
        metrics["v11_post_launch_ready"] = v11_json_ok
        metrics["v12_definitive_edition_ready"] = v12_json_ok
        if (strict_v5 or strict_v6 or strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not v5_json_ok:
            result.errors.append(f"Tệp JSON chưa có dấu chuẩn Gold Master v5.0.0 (schema_version={sv!r}).")
        if (strict_v6 or strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not v6_json_ok:
            result.errors.append(f"Tệp JSON chưa có dấu chuẩn Release Candidate v6.0.0 (schema_version={sv!r}).")
        if (strict_v7 or strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not v7_json_ok:
            result.errors.append(f"Tệp JSON chưa có dấu chuẩn Painterly Master v7.0.0 (schema_version={sv!r}).")
        if (strict_v8 or strict_v9 or strict_v10 or strict_v11 or strict_v12) and not v8_json_ok:
            result.errors.append(f"Tệp JSON chưa có dấu chuẩn Steam 1.0 Final v8.0.0 (schema_version={sv!r}).")
        if (strict_v9 or strict_v10 or strict_v11 or strict_v12) and not v9_json_ok:
            result.errors.append(f"Tệp JSON chưa có dấu chuẩn Launch Polish v9.0.0 (schema_version={sv!r}).")
        if (strict_v10 or strict_v11 or strict_v12) and not v10_json_ok:
            result.errors.append(f"Tệp JSON chưa có dấu chuẩn Day-One Master v10.0.0 (schema_version={sv!r}).")
        if (strict_v11 or strict_v12) and not v11_json_ok:
            result.errors.append(f"Tệp JSON chưa có dấu chuẩn Post-Launch v11.0.0 (schema_version={sv!r}).")
        if strict_v12 and not v12_json_ok:
            result.errors.append(f"Tệp JSON chưa có dấu chuẩn Definitive Edition v12.0.0 (schema_version={sv!r}).")

    result.metrics = metrics


# ==============================================================================
# KIỂM ĐỊNH 6: ĐẶC TẢ MARKDOWN (.md — VO25) & PYTHON (.py — VO30)
# ==============================================================================

def audit_markdown(file_path: Path, result: FileAuditResult) -> None:
    text = check_text_utf8_clean(file_path, result, check_placeholders=True)
    if text is None:
        return

    lines = text.splitlines()
    headings = [ln for ln in lines if ln.lstrip().startswith("#")]
    metrics: Dict[str, Any] = {
        "lines": len(lines),
        "headings": len(headings),
        "chars": len(text),
    }

    if len(headings) < 2:
        result.warnings.append("Tệp Markdown có ít tiêu đề mục (< 2 headings).")

    if "steam_packaging_spec" in file_path.name.lower():
        low = text.lower()
        if "electron" not in low or "steam" not in low:
            result.errors.append("Thiếu nội dung bắt buộc về Electron hoặc Steamworks trong đặc tả VO25.")
        ach_matches = re.findall(r"(?im)^\s*(?:\|\s*\d+\s*\||[-*]\s*\*\*|#{2,4}\s*\d+\.|\d+\.\s+)", text)
        metrics["detected_list_or_table_items"] = len(ach_matches)
        if len(ach_matches) < 15:
            result.warnings.append(f"Số mục bảng/danh sách phát hiện ({len(ach_matches)}) < 15 thành tựu.")

    result.metrics = metrics


def audit_python(file_path: Path, result: FileAuditResult) -> None:
    text = check_text_utf8_clean(file_path, result, check_placeholders=False)
    if text is None:
        return
    try:
        compile(text, str(file_path), "exec")
    except SyntaxError as exc:
        result.errors.append(f"Lỗi cú pháp Python tại dòng {exc.lineno}: {exc.msg}")
    result.metrics = {"lines": len(text.splitlines()), "chars": len(text)}


# ==============================================================================
# KIỂM ĐỊNH TRẠNG THÁI ZERO-OVERLAP TRONG 00_STATE (RESULTS & LOCKS)
# ==============================================================================

def audit_state_records(project_root: Path, task_ids: Sequence[str]) -> Dict[str, Any]:
    results_dir = project_root / "00_STATE" / "results"
    locks_dir = project_root / "00_STATE" / "locks"
    state_summary: Dict[str, Any] = {
        "results_present": [],
        "results_missing": [],
        "active_unreleased_locks": [],
        "phase2_v2_results_present": [],
        "phase2_v2_results_missing": [],
        "phase2_active_unreleased_locks": [],
        "phase3_v3_results_present": [],
        "phase3_v3_results_missing": [],
        "phase3_active_unreleased_locks": [],
        "phase4_v4_results_present": [],
        "phase4_v4_results_missing": [],
        "phase4_active_unreleased_locks": [],
        "phase5_v5_results_present": [],
        "phase5_v5_results_missing": [],
        "phase5_active_unreleased_locks": [],
        "phase6_v6_results_present": [],
        "phase6_v6_results_missing": [],
        "phase6_active_unreleased_locks": [],
        "phase7_v7_results_present": [],
        "phase7_v7_results_missing": [],
        "phase7_active_unreleased_locks": [],
        "phase8_v8_results_present": [],
        "phase8_v8_results_missing": [],
        "phase8_active_unreleased_locks": [],
        "phase9_v9_results_present": [],
        "phase9_v9_results_missing": [],
        "phase9_active_unreleased_locks": [],
        "phase10_v10_results_present": [],
        "phase10_v10_results_missing": [],
        "phase10_active_unreleased_locks": [],
        "phase11_v11_results_present": [],
        "phase11_v11_results_missing": [],
        "phase11_active_unreleased_locks": [],
        "phase12_v12_results_present": [],
        "phase12_v12_results_missing": [],
        "phase12_active_unreleased_locks": [],
        "malformed_results": [],
    }

    for tid in task_ids:
        # Pha 1: <TASK_ID>_result.json & <TASK_ID>.lock.json
        rf = results_dir / f"{tid}_result.json"
        if rf.exists():
            state_summary["results_present"].append(tid)
            try:
                raw = rf.read_text(encoding="utf-8").lstrip("\ufeff")
                if "\ufffd" in raw:
                    state_summary["malformed_results"].append(f"{tid}_result.json (chứa \\ufffd)")
                else:
                    json.loads(raw)
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_result.json ({exc})")
        else:
            state_summary["results_missing"].append(tid)

        lf = locks_dir / f"{tid}.lock.json"
        relf = locks_dir / f"{tid}.released.json"
        if lf.exists() and not relf.exists():
            state_summary["active_unreleased_locks"].append(tid)

        # Pha 2: <TASK_ID>_v2_result.json & REFINE_<TASK_ID>_v2.lock.json
        rf2 = results_dir / f"{tid}_v2_result.json"
        if rf2.exists():
            state_summary["phase2_v2_results_present"].append(tid)
            try:
                raw2 = rf2.read_text(encoding="utf-8").lstrip("\ufeff")
                if "\ufffd" in raw2:
                    state_summary["malformed_results"].append(f"{tid}_v2_result.json (chứa \\ufffd)")
                else:
                    parsed2 = json.loads(raw2)
                    if str(parsed2.get("style_contract_version", "")) not in ("2.0.0", ""):
                        state_summary["malformed_results"].append(
                            f"{tid}_v2_result.json (style_contract_version != 2.0.0)"
                        )
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_v2_result.json ({exc})")
        else:
            state_summary["phase2_v2_results_missing"].append(tid)

        lf2 = locks_dir / f"REFINE_{tid}_v2.lock.json"
        relf2 = locks_dir / f"REFINE_{tid}_v2.released.json"
        if lf2.exists() and not relf2.exists():
            state_summary["phase2_active_unreleased_locks"].append(tid)

        # Pha 3: <TASK_ID>_v3_result.json & REFINE_<TASK_ID>_v3.lock.json
        rf3 = results_dir / f"{tid}_v3_result.json"
        if rf3.exists():
            state_summary["phase3_v3_results_present"].append(tid)
            try:
                raw3 = rf3.read_text(encoding="utf-8").lstrip("\ufeff")
                if "\ufffd" in raw3:
                    state_summary["malformed_results"].append(f"{tid}_v3_result.json (chứa \ufffd)")
                else:
                    json.loads(raw3)
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_v3_result.json ({exc})")
        else:
            state_summary["phase3_v3_results_missing"].append(tid)

        lf3 = locks_dir / f"REFINE_{tid}_v3.lock.json"
        relf3 = locks_dir / f"REFINE_{tid}_v3.released.json"
        if lf3.exists() and not relf3.exists():
            state_summary["phase3_active_unreleased_locks"].append(tid)

        # Pha 4: <TASK_ID>_v4_result.json & REFINE_<TASK_ID>_v4.lock.json
        rf4 = results_dir / f"{tid}_v4_result.json"
        if rf4.exists():
            state_summary["phase4_v4_results_present"].append(tid)
            try:
                raw4 = rf4.read_text(encoding="utf-8").lstrip("\ufeff")
                if "\ufffd" in raw4:
                    state_summary["malformed_results"].append(f"{tid}_v4_result.json (chứa \ufffd)")
                else:
                    json.loads(raw4)
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_v4_result.json ({exc})")
        else:
            state_summary["phase4_v4_results_missing"].append(tid)

        lf4 = locks_dir / f"REFINE_{tid}_v4.lock.json"
        relf4 = locks_dir / f"REFINE_{tid}_v4.released.json"
        if lf4.exists() and not relf4.exists():
            state_summary["phase4_active_unreleased_locks"].append(tid)

        # Pha 5: <TASK_ID>_v5_result.json & REFINE_<TASK_ID>_v5.lock.json
        rf5 = results_dir / f"{tid}_v5_result.json"
        if rf5.exists():
            state_summary["phase5_v5_results_present"].append(tid)
            try:
                raw5 = rf5.read_text(encoding="utf-8").lstrip("\ufeff")
                if "\ufffd" in raw5:
                    state_summary["malformed_results"].append(f"{tid}_v5_result.json (chứa \\ufffd)")
                else:
                    json.loads(raw5)
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_v5_result.json ({exc})")
        else:
            state_summary["phase5_v5_results_missing"].append(tid)

        lf5 = locks_dir / f"REFINE_{tid}_v5.lock.json"
        relf5 = locks_dir / f"REFINE_{tid}_v5.released.json"
        if lf5.exists() and not relf5.exists():
            state_summary["phase5_active_unreleased_locks"].append(tid)

        # Pha 6: <TASK_ID>_v6_result.json & REFINE_<TASK_ID>_v6.lock.json
        rf6 = results_dir / f"{tid}_v6_result.json"
        if rf6.exists():
            state_summary["phase6_v6_results_present"].append(tid)
            try:
                raw6 = rf6.read_text(encoding="utf-8").lstrip("\ufeff")
                if "\ufffd" in raw6:
                    state_summary["malformed_results"].append(f"{tid}_v6_result.json (chứa \\ufffd)")
                else:
                    json.loads(raw6)
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_v6_result.json ({exc})")
        else:
            state_summary["phase6_v6_results_missing"].append(tid)

        lf6 = locks_dir / f"REFINE_{tid}_v6.lock.json"
        relf6 = locks_dir / f"REFINE_{tid}_v6.released.json"
        if lf6.exists() and not relf6.exists():
            state_summary["phase6_active_unreleased_locks"].append(tid)

        # Pha 7: <TASK_ID>_v7_result.json & REFINE_<TASK_ID>_v7.lock.json
        rf7 = results_dir / f"{tid}_v7_result.json"
        if rf7.exists():
            state_summary["phase7_v7_results_present"].append(tid)
            try:
                raw7 = rf7.read_text(encoding="utf-8").lstrip("\ufeff")
                if "\ufffd" in raw7:
                    state_summary["malformed_results"].append(f"{tid}_v7_result.json (chứa \\ufffd)")
                else:
                    json.loads(raw7)
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_v7_result.json ({exc})")
        else:
            state_summary["phase7_v7_results_missing"].append(tid)

        lf7 = locks_dir / f"REFINE_{tid}_v7.lock.json"
        relf7 = locks_dir / f"REFINE_{tid}_v7.released.json"
        if lf7.exists() and not relf7.exists():
            state_summary["phase7_active_unreleased_locks"].append(tid)

        # Pha 8: <TASK_ID>_v8_result.json & REFINE_<TASK_ID>_v8.lock.json
        rf8 = results_dir / f"{tid}_v8_result.json"
        if rf8.exists():
            state_summary["phase8_v8_results_present"].append(tid)
            try:
                raw8 = rf8.read_text(encoding="utf-8")
                if "\ufffd" in raw8:
                    state_summary["malformed_results"].append(f"{tid}_v8_result.json (chứa \ufffd)")
                json.loads(raw8)
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_v8_result.json ({exc})")
        else:
            state_summary["phase8_v8_results_missing"].append(tid)
        lf8 = locks_dir / f"REFINE_{tid}_v8.lock.json"
        rel8 = locks_dir / f"REFINE_{tid}_v8.released.json"
        if lf8.exists() and not rel8.exists():
            state_summary["phase8_active_unreleased_locks"].append(tid)

        # Pha 9: <TASK_ID>_v9_result.json & REFINE_<TASK_ID>_v9.lock.json
        rf9 = results_dir / f"{tid}_v9_result.json"
        if rf9.exists():
            state_summary["phase9_v9_results_present"].append(tid)
            try:
                raw9 = rf9.read_text(encoding="utf-8").lstrip("\ufeff")
                if "\ufffd" in raw9:
                    state_summary["malformed_results"].append(f"{tid}_v9_result.json (chứa \ufffd)")
                else:
                    json.loads(raw9)
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_v9_result.json ({exc})")
        else:
            state_summary["phase9_v9_results_missing"].append(tid)

        lf9 = locks_dir / f"REFINE_{tid}_v9.lock.json"
        relf9 = locks_dir / f"REFINE_{tid}_v9.released.json"
        if lf9.exists() and not relf9.exists():
            state_summary["phase9_active_unreleased_locks"].append(tid)

        # Pha 10: <TASK_ID>_v10_result.json & REFINE_<TASK_ID>_v10.lock.json
        rf10 = results_dir / f"{tid}_v10_result.json"
        if rf10.exists():
            state_summary["phase10_v10_results_present"].append(tid)
            try:
                raw10 = rf10.read_text(encoding="utf-8").lstrip("\ufeff")
                if "\ufffd" in raw10:
                    state_summary["malformed_results"].append(f"{tid}_v10_result.json (chứa \\ufffd)")
                else:
                    json.loads(raw10)
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_v10_result.json ({exc})")
        else:
            state_summary["phase10_v10_results_missing"].append(tid)

        lf10 = locks_dir / f"REFINE_{tid}_v10.lock.json"
        relf10 = locks_dir / f"REFINE_{tid}_v10.released.json"
        if lf10.exists() and not relf10.exists():
            state_summary["phase10_active_unreleased_locks"].append(tid)

        # Pha 11: <TASK_ID>_v11_result.json & REFINE_<TASK_ID>_v11.lock.json
        rf11 = results_dir / f"{tid}_v11_result.json"
        if rf11.exists():
            state_summary["phase11_v11_results_present"].append(tid)
            try:
                raw11 = rf11.read_text(encoding="utf-8").lstrip("\ufeff")
                if "\ufffd" in raw11:
                    state_summary["malformed_results"].append(f"{tid}_v11_result.json (chứa \\ufffd)")
                else:
                    json.loads(raw11)
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_v11_result.json ({exc})")
        else:
            state_summary["phase11_v11_results_missing"].append(tid)

        lf11 = locks_dir / f"REFINE_{tid}_v11.lock.json"
        relf11 = locks_dir / f"REFINE_{tid}_v11.released.json"
        if lf11.exists() and not relf11.exists():
            state_summary["phase11_active_unreleased_locks"].append(tid)

        # Pha 12: <TASK_ID>_v12_result.json & REFINE_<TASK_ID>_v12.lock.json
        rf12 = results_dir / f"{tid}_v12_result.json"
        if rf12.exists():
            state_summary["phase12_v12_results_present"].append(tid)
            try:
                raw12 = rf12.read_text(encoding="utf-8").lstrip("\ufeff")
                if "\ufffd" in raw12:
                    state_summary["malformed_results"].append(f"{tid}_v12_result.json (chứa \\ufffd)")
                else:
                    json.loads(raw12)
            except Exception as exc:
                state_summary["malformed_results"].append(f"{tid}_v12_result.json ({exc})")
        else:
            state_summary["phase12_v12_results_missing"].append(tid)

        lf12 = locks_dir / f"REFINE_{tid}_v12.lock.json"
        relf12 = locks_dir / f"REFINE_{tid}_v12.released.json"
        if lf12.exists() and not relf12.exists():
            state_summary["phase12_active_unreleased_locks"].append(tid)

    total_n = max(1, len(task_ids))
    state_summary["phase1_completion_pct"] = round(len(state_summary["results_present"]) * 100.0 / total_n, 1)
    state_summary["phase2_completion_pct"] = round(len(state_summary["phase2_v2_results_present"]) * 100.0 / total_n, 1)
    state_summary["phase3_completion_pct"] = round(len(state_summary["phase3_v3_results_present"]) * 100.0 / total_n, 1)
    state_summary["phase4_completion_pct"] = round(len(state_summary["phase4_v4_results_present"]) * 100.0 / total_n, 1)
    state_summary["phase5_completion_pct"] = round(len(state_summary["phase5_v5_results_present"]) * 100.0 / total_n, 1)
    state_summary["phase6_completion_pct"] = round(len(state_summary["phase6_v6_results_present"]) * 100.0 / total_n, 1)
    state_summary["phase7_completion_pct"] = round(len(state_summary["phase7_v7_results_present"]) * 100.0 / total_n, 1)
    state_summary["phase8_completion_pct"] = round(len(state_summary["phase8_v8_results_present"]) * 100.0 / total_n, 1)
    state_summary["phase9_completion_pct"] = round(len(state_summary["phase9_v9_results_present"]) * 100.0 / total_n, 1)
    state_summary["phase10_completion_pct"] = round(len(state_summary["phase10_v10_results_present"]) * 100.0 / total_n, 1)
    state_summary["phase11_completion_pct"] = round(len(state_summary["phase11_v11_results_present"]) * 100.0 / total_n, 1)
    state_summary["phase12_completion_pct"] = round(len(state_summary["phase12_v12_results_present"]) * 100.0 / total_n, 1)
    return state_summary


# ==============================================================================
# ĐIỀU PHỐI TOÀN BỘ PHIÊN KIỂM ĐỊNH VO01..VO30
# ==============================================================================

def audit_single_deliverable(
    project_root: Path,
    task_id: str,
    rel_path: str,
    budget: Dict[str, Any],
    strict_pbr: bool = False,
    strict_v3: bool = False,
    strict_v4: bool = False,
    strict_v5: bool = False,
    strict_v6: bool = False,
    strict_v7: bool = False,
    strict_v8: bool = False,
    strict_v9: bool = False,
    strict_v10: bool = False,
    strict_v11: bool = False,
    strict_v12: bool = False,
) -> FileAuditResult:
    fp = project_root / rel_path
    ext = fp.suffix.lower()
    res = FileAuditResult(task_id=task_id, rel_path=rel_path, file_type=ext or "unknown")

    if not fp.exists() or not fp.is_file():
        res.exists = False
        res.finalize()
        return res

    res.exists = True
    res.size_bytes = fp.stat().st_size
    res.sha256 = sha256_file(fp)

    if ext == ".glb":
        audit_glb(fp, res, budget=budget, strict_pbr=strict_pbr, strict_v3=strict_v3, strict_v4=strict_v4, strict_v5=strict_v5, strict_v6=strict_v6, strict_v7=strict_v7, strict_v8=strict_v8, strict_v9=strict_v9, strict_v10=strict_v10, strict_v11=strict_v11, strict_v12=strict_v12)
    elif ext in (".jpg", ".jpeg", ".png"):
        audit_qa_image(fp, res, max_px=int(budget.get("max_qa_image_px", 1600)))
    elif ext in (".js", ".mjs"):
        audit_js(fp, res, strict_v5=strict_v5, strict_v6=strict_v6, strict_v7=strict_v7, strict_v8=strict_v8, strict_v9=strict_v9, strict_v10=strict_v10, strict_v11=strict_v11, strict_v12=strict_v12)
    elif ext == ".json":
        audit_json(fp, res, strict_v4=strict_v4, strict_v5=strict_v5, strict_v6=strict_v6, strict_v7=strict_v7, strict_v8=strict_v8, strict_v9=strict_v9, strict_v10=strict_v10, strict_v11=strict_v11, strict_v12=strict_v12)
    elif ext == ".md":
        audit_markdown(fp, res)
    elif ext == ".py":
        audit_python(fp, res)
    else:
        check_text_utf8_clean(fp, res, check_placeholders=False)

    res.finalize()
    return res


def render_markdown_report(report: Dict[str, Any]) -> str:
    s = report["summary"]
    lines = [
        "# BÁO CÁO KIỂM ĐỊNH TỰ ĐỘNG 30 ASSET & MODULE NHÓM VO (`VO01..VO30`)",
        "",
        f"- **Thời điểm kiểm định (UTC):** `{report['audited_at_utc']}`",
        f"- **Chuẩn hợp đồng nghệ thuật:** `ASSET_STYLE_CONTRACT.json v{report['style_contract']['schema_version']}`",
        f"- **Tổng số tệp kiểm tra:** `{s['total_files']}` | **PASS:** `{s['passed']}` | **WARN (chờ nâng cấp PBR v2):** `{s['warnings']}` | **FAIL:** `{s['failed']}` | **MISSING:** `{s['missing']}`",
        f"- **GLB đạt chuẩn Stylized PBR v2.0:** `{s['glb_pbr_v2_ready']} / {s['glb_total']}` | **v3.0:** `{s.get('glb_pbr_v3_ready', 0)} / {s['glb_total']}` | **v4.0:** `{s.get('glb_pbr_v4_ready', 0)} / {s['glb_total']}` | **v5.0:** `{s.get('glb_pbr_v5_ready', 0)} / {s['glb_total']}` | **RC v6.0:** `{s.get('glb_pbr_v6_ready', 0)} / {s['glb_total']}` | **PM v7.0:** `{s.get('glb_pbr_v7_ready', 0)} / {s['glb_total']}` | **SF v8.0:** `{s.get('glb_pbr_v8_ready', 0)} / {s['glb_total']}` | **LP v9.0:** `{s.get('glb_pbr_v9_ready', 0)} / {s['glb_total']}` | **DOM v10.0:** `{s.get('glb_pbr_v10_ready', 0)} / {s['glb_total']}` | **PL v11.0:** `{s.get('glb_pbr_v11_ready', 0)} / {s['glb_total']}` | **DE v12.0:** `{s.get('glb_pbr_v12_ready', 0)} / {s['glb_total']}`",
        "",
        "## Bảng Chi Tiết Từng Sản Phẩm",
        "",
        "| Task | Tệp đầu ra | Trạng thái | Chỉ số chính | Ghi chú / Lỗi |",
        "| :--- | :--- | :---: | :--- | :--- |",
    ]

    for item in report["files"]:
        m = item["metrics"]
        if item["file_type"] == ".glb" and item["exists"]:
            pbr_score = m.get("pbr_channels", {}).get("score", "0/3")
            metric_str = (
                f"{m.get('triangles', '?')} tris, {m.get('draw_calls', '?')} dc, "
                f"{m.get('size_kb', '?')} KB, tex={m.get('embedded_textures', 0)}, PBR={pbr_score}"
            )
        elif item["file_type"] in (".jpg", ".jpeg") and item["exists"]:
            metric_str = f"{m.get('width_px', '?')}x{m.get('height_px', '?')}px ({m.get('detected_format', '?')})"
        elif item["file_type"] == ".js" and item["exists"]:
            metric_str = f"{m.get('lines', '?')} dòng (node={m.get('node_check_used', False)})"
        elif item["file_type"] == ".json" and item["exists"]:
            extra = f", svg={m['svg_icon_count']}" if "svg_icon_count" in m else ""
            metric_str = f"{m.get('top_level_type', '?')} ({m.get('top_level_keys', 0)} mục{extra})"
        elif item["exists"]:
            metric_str = f"{item['size_bytes']} bytes"
        else:
            metric_str = "Chưa có trên ổ đĩa"

        notes = "; ".join(item["errors"] + item["warnings"]) if (item["errors"] or item["warnings"]) else "Đạt chuẩn"
        notes = notes.replace("|", "/")
        lines.append(
            f"| `{item['task_id']}` | `{item['rel_path']}` | **{item['status']}** | {metric_str} | {notes} |"
        )

    st = report.get("state_audit", {})
    if st:
        lines.extend([
            "",
            "## Trạng Thái Điều Phối `00_STATE`",
            "",
            f"- **Pha 1 (`VOxx_result.json`):** `{len(st.get('results_present', []))}` task ({st.get('phase1_completion_pct', 0.0)}%)",
            f"- **Pha 2 (`VOxx_v2_result.json`):** `{len(st.get('phase2_v2_results_present', []))}` task ({st.get('phase2_completion_pct', 0.0)}%)",
            f"- **Pha 3 (`VOxx_v3_result.json`):** `{len(st.get('phase3_v3_results_present', []))}` task ({st.get('phase3_completion_pct', 0.0)}%)",
            f"- **Pha 4 (`VOxx_v4_result.json`):** `{len(st.get('phase4_v4_results_present', []))}` task ({st.get('phase4_completion_pct', 0.0)}%)",
            f"- **Pha 5 Gold Master (`VOxx_v5_result.json`):** `{len(st.get('phase5_v5_results_present', []))}` task ({st.get('phase5_completion_pct', 0.0)}%)",
            f"- **Pha 6 Release Candidate (`VOxx_v6_result.json`):** `{len(st.get('phase6_v6_results_present', []))}` task ({st.get('phase6_completion_pct', 0.0)}%)",
            f"- **Chưa có `VOxx_v6_result.json`:** `{', '.join(st.get('phase6_v6_results_missing', [])) or 'Không có'}`",
            f"- **Pha 7 Painterly Master (`VOxx_v7_result.json`):** `{len(st.get('phase7_v7_results_present', []))}` task ({st.get('phase7_completion_pct', 0.0)}%)",
            f"- **Chưa có `VOxx_v7_result.json`:** `{', '.join(st.get('phase7_v7_results_missing', [])) or 'Không có'}`",
            f"- **Pha 8 Steam 1.0 Final (`VOxx_v8_result.json`):** `{len(st.get('phase8_v8_results_present', []))}` task ({st.get('phase8_completion_pct', 0.0)}%)",
            f"- **Chưa có `VOxx_v8_result.json`:** `{', '.join(st.get('phase8_v8_results_missing', [])) or 'Không có'}`",
            f"- **Pha 9 Launch Polish (`VOxx_v9_result.json`):** `{len(st.get('phase9_v9_results_present', []))}` task ({st.get('phase9_completion_pct', 0.0)}%)",
            f"- **Chưa có `VOxx_v9_result.json`:** `{', '.join(st.get('phase9_v9_results_missing', [])) or 'Không có'}`",
            f"- **Pha 10 Day-One Master (`VOxx_v10_result.json`):** `{len(st.get('phase10_v10_results_present', []))}` task ({st.get('phase10_completion_pct', 0.0)}%)",
            f"- **Chưa có `VOxx_v10_result.json`:** `{', '.join(st.get('phase10_v10_results_missing', [])) or 'Không có'}`",
            f"- **Pha 11 Post-Launch (`VOxx_v11_result.json`):** `{len(st.get('phase11_v11_results_present', []))}` task ({st.get('phase11_completion_pct', 0.0)}%)",
            f"- **Chưa có `VOxx_v11_result.json`:** `{', '.join(st.get('phase11_v11_results_missing', [])) or 'Không có'}`",
            f"- **Pha 12 Definitive Edition (`VOxx_v12_result.json`):** `{len(st.get('phase12_v12_results_present', []))}` task ({st.get('phase12_completion_pct', 0.0)}%)",
            f"- **Chưa có `VOxx_v12_result.json`:** `{', '.join(st.get('phase12_v12_results_missing', [])) or 'Không có'}`",
            f"- **Khóa Pha 1 chưa nhả:** `{', '.join(st.get('active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Khóa Pha 2 (`REFINE_VOxx_v2`) chưa nhả:** `{', '.join(st.get('phase2_active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Khóa Pha 3 (`REFINE_VOxx_v3`) chưa nhả:** `{', '.join(st.get('phase3_active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Khóa Pha 4 (`REFINE_VOxx_v4`) chưa nhả:** `{', '.join(st.get('phase4_active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Khóa Pha 5 (`REFINE_VOxx_v5`) chưa nhả:** `{', '.join(st.get('phase5_active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Khóa Pha 6 (`REFINE_VOxx_v6`) chưa nhả:** `{', '.join(st.get('phase6_active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Khóa Pha 7 (`REFINE_VOxx_v7`) chưa nhả:** `{', '.join(st.get('phase7_active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Khóa Pha 8 (`REFINE_VOxx_v8`) chưa nhả:** `{', '.join(st.get('phase8_active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Khóa Pha 9 (`REFINE_VOxx_v9`) chưa nhả:** `{', '.join(st.get('phase9_active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Khóa Pha 10 (`REFINE_VOxx_v10`) chưa nhả:** `{', '.join(st.get('phase10_active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Khóa Pha 11 (`REFINE_VOxx_v11`) chưa nhả:** `{', '.join(st.get('phase11_active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Khóa Pha 12 (`REFINE_VOxx_v12`) chưa nhả:** `{', '.join(st.get('phase12_active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Tệp result lỗi JSON/UTF-8:** `{len(st.get('malformed_results', []))}`",
        ])

    return "\n".join(lines) + "\n"


def run_audit(
    project_root: Path,
    task_filter: Optional[List[str]] = None,
    strict_pbr: bool = False,
    strict_v3: bool = False,
    strict_v4: bool = False,
    strict_v5: bool = False,
    strict_v6: bool = False,
    strict_v7: bool = False,
    strict_v8: bool = False,
    strict_v9: bool = False,
    strict_v10: bool = False,
    strict_v11: bool = False,
    strict_v12: bool = False,
    require_all: bool = False,
    write_reports: bool = True,
    json_out: Optional[Path] = None,
    md_out: Optional[Path] = None,
) -> Tuple[int, Dict[str, Any]]:
    contract = load_style_contract(project_root)
    budget = contract["units_and_heroes"]
    tasks = load_vo_tasks(project_root)

    if task_filter:
        wanted = {t.strip().upper() for t in task_filter if t.strip()}
        tasks = [t for t in tasks if t["task_id"].upper() in wanted]

    results: List[FileAuditResult] = []
    for t in tasks:
        tid = t["task_id"]
        for rel in t.get("deliverables", []):
            results.append(
                audit_single_deliverable(
                    project_root,
                    tid,
                    rel,
                    budget=budget,
                    strict_pbr=strict_pbr,
                    strict_v3=strict_v3,
                    strict_v4=strict_v4,
                    strict_v5=strict_v5,
                    strict_v6=strict_v6,
                    strict_v7=strict_v7,
                    strict_v8=strict_v8,
                    strict_v9=strict_v9,
                    strict_v10=strict_v10,
                    strict_v11=strict_v11,
                    strict_v12=strict_v12,
                )
            )

    glb_items = [r for r in results if r.file_type == ".glb" and r.exists]
    summary = {
        "total_tasks": len(tasks),
        "total_files": len(results),
        "passed": sum(1 for r in results if r.status == "PASS"),
        "warnings": sum(1 for r in results if r.status == "WARN"),
        "failed": sum(1 for r in results if r.status == "FAIL"),
        "missing": sum(1 for r in results if r.status == "MISSING"),
        "glb_total": len(glb_items),
        "glb_pbr_v2_ready": sum(1 for r in glb_items if r.metrics.get("pbr_v2_ready")),
        "glb_pbr_v3_ready": sum(1 for r in glb_items if r.metrics.get("pbr_v3_ready")),
        "glb_pbr_v4_ready": sum(1 for r in glb_items if r.metrics.get("pbr_v4_ready")),
        "glb_pbr_v5_ready": sum(1 for r in glb_items if r.metrics.get("pbr_v5_ready")),
        "glb_pbr_v6_ready": sum(1 for r in glb_items if r.metrics.get("pbr_v6_ready")),
        "glb_pbr_v7_ready": sum(1 for r in glb_items if r.metrics.get("pbr_v7_ready")),
        "glb_pbr_v8_ready": sum(1 for r in glb_items if r.metrics.get("pbr_v8_ready")),
        "glb_pbr_v9_ready": sum(1 for r in glb_items if r.metrics.get("pbr_v9_ready")),
        "glb_pbr_v10_ready": sum(1 for r in glb_items if r.metrics.get("pbr_v10_ready")),
        "glb_pbr_v11_ready": sum(1 for r in glb_items if r.metrics.get("pbr_v11_ready")),
        "glb_pbr_v12_ready": sum(1 for r in glb_items if r.metrics.get("pbr_v12_ready")),
    }

    state_audit = audit_state_records(project_root, [t["task_id"] for t in tasks])

    report = {
        "schema_version": SCHEMA_VERSION,
        "audit_pack_version": AUDIT_PACK_VERSION,
        "audited_at_utc": datetime.now(timezone.utc).isoformat(),
        "project_root": str(project_root),
        "style_contract": contract,
        "summary": summary,
        "state_audit": state_audit,
        "files": [r.to_dict() for r in results],
    }

    if write_reports:
        reports_dir = project_root / "04_QA_BUILDS" / "reports"
        reports_dir.mkdir(parents=True, exist_ok=True)
        j_path = json_out or (reports_dir / "qa_units_ui_audit_report.json")
        m_path = md_out or (reports_dir / "qa_units_ui_audit_report.md")
        j_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        m_path.write_text(render_markdown_report(report), encoding="utf-8")

    has_failure = summary["failed"] > 0 or (require_all and summary["missing"] > 0)
    return (1 if has_failure else 0), report


# ==============================================================================
# TỰ KIỂM THỬ NỘI BỘ (--self-test)
# ==============================================================================

def _build_minimal_png_header(width: int = 64, height: int = 64) -> bytes:
    """Tạo phần đầu PNG IHDR hợp lệ tối thiểu để kiểm thử parse kích thước texture nhúng."""
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    ihdr_chunk = struct.pack(">I", len(ihdr_data)) + b"IHDR" + ihdr_data + b"\x00\x00\x00\x00"
    iend_chunk = struct.pack(">I", 0) + b"IEND" + b"\x00\x00\x00\x00"
    return b"\x89PNG\r\n\x1a\n" + ihdr_chunk + iend_chunk


def _build_minimal_test_glb(
    min_y: float = 0.0,
    tris: int = 300,
    inject_nan: bool = False,
    with_pbr_v2: bool = False,
    tex_size: int = 64,
    zero_normal: bool = False,
    with_tangents: bool = False,
    bad_tangent_w: bool = False,
    with_sockets: bool = False,
    with_tactical_extras: bool = False,
    emissive_factor: Optional[List[float]] = None,
    indexed: bool = True,
) -> bytes:
    """Tạo file GLB tổng hợp (Pha 1 hoặc Stylized PBR v2.0.0 đầy đủ 3 kênh) để tự kiểm thử."""
    verts: List[Tuple[float, float, float]] = []
    norms: List[Tuple[float, float, float]] = []
    uvs: List[Tuple[float, float]] = []
    indices: List[int] = []
    for i in range(tris):
        angle = (i / max(1, tris)) * math.tau
        r = 0.4
        x0 = math.cos(angle) * r
        z0 = math.sin(angle) * r
        x1 = math.cos(angle + 0.05) * r
        z1 = math.sin(angle + 0.05) * r
        base = len(verts)
        y_val = float("nan") if (inject_nan and i == 0) else min_y
        verts.extend([(x0, y_val, z0), (x1, min_y, z1), (0.0, min_y + 1.8, 0.0)])
        n_vec = (0.0, 0.0, 0.0) if (zero_normal and i == 0) else (0.0, 1.0, 0.0)
        norms.extend([n_vec, (0.0, 1.0, 0.0), (0.0, 1.0, 0.0)])
        uvs.extend([(0.0, 0.0), (1.0, 0.0), (0.5, 1.0)])
        indices.extend([base, base + 1, base + 2])

    pos_bytes = b"".join(struct.pack("<fff", *v) for v in verts)
    nrm_bytes = b"".join(struct.pack("<fff", *n) for n in norms)
    uv_bytes = b"".join(struct.pack("<ff", *u) for u in uvs)
    idx_bytes = b"".join(struct.pack("<H", ix) for ix in indices)

    def pad4(b: bytes) -> bytes:
        rem = len(b) % 4
        return b + (b"\x00" * (4 - rem) if rem else b"")

    pos_bytes = pad4(pos_bytes)
    nrm_bytes = pad4(nrm_bytes)
    uv_bytes = pad4(uv_bytes)
    idx_bytes = pad4(idx_bytes)

    buf_chunks = [pos_bytes, nrm_bytes, idx_bytes]
    buffer_views = [
        {"buffer": 0, "byteOffset": 0, "byteLength": len(pos_bytes)},
        {"buffer": 0, "byteOffset": len(pos_bytes), "byteLength": len(nrm_bytes)},
        {"buffer": 0, "byteOffset": len(pos_bytes) + len(nrm_bytes), "byteLength": len(idx_bytes)},
    ]
    accessors = [
        {"bufferView": 0, "componentType": 5126, "count": len(verts), "type": "VEC3"},
        {"bufferView": 1, "componentType": 5126, "count": len(norms), "type": "VEC3"},
        {"bufferView": 2, "componentType": 5123, "count": len(indices), "type": "SCALAR"},
    ]
    prim_attrs: Dict[str, int] = {"POSITION": 0, "NORMAL": 1}
    prim: Dict[str, Any] = {"attributes": prim_attrs, "mode": 4}
    if indexed:
        prim["indices"] = 2

    gltf: Dict[str, Any] = {
        "asset": {"version": "2.0", "generator": "qa_self_test_v2"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": "TestUnit", "mesh": 0}],
        "meshes": [{"name": "TestMesh", "primitives": [prim]}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }

    if with_pbr_v2:
        cur_off = sum(len(c) for c in buf_chunks)
        buf_chunks.append(uv_bytes)
        uv_bv_idx = len(buffer_views)
        buffer_views.append({"buffer": 0, "byteOffset": cur_off, "byteLength": len(uv_bytes)})
        uv_acc_idx = len(accessors)
        accessors.append({"bufferView": uv_bv_idx, "componentType": 5126, "count": len(uvs), "type": "VEC2"})
        prim_attrs["TEXCOORD_0"] = uv_acc_idx
        prim["material"] = 0

        png_blob = pad4(_build_minimal_png_header(tex_size, tex_size))
        images_meta = []
        textures_meta = []
        for idx_tex in range(3):
            cur_off = sum(len(c) for c in buf_chunks)
            buf_chunks.append(png_blob)
            bv_i = len(buffer_views)
            buffer_views.append({"buffer": 0, "byteOffset": cur_off, "byteLength": len(png_blob)})
            images_meta.append({"bufferView": bv_i, "mimeType": "image/png"})
            textures_meta.append({"source": idx_tex})

        gltf["images"] = images_meta
        gltf["textures"] = textures_meta
        mat0: Dict[str, Any] = {
            "name": "DongSonBronzePBR",
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": 0},
                "metallicRoughnessTexture": {"index": 2},
            },
            "normalTexture": {"index": 1},
            "occlusionTexture": {"index": 2},
        }
        if emissive_factor is not None:
            mat0["emissiveFactor"] = emissive_factor
        gltf["materials"] = [mat0]

    if with_tangents:
        tw = 0.5 if bad_tangent_w else 1.0
        tan_bytes = pad4(b"".join(struct.pack("<ffff", 1.0, 0.0, 0.0, tw) for _ in verts))
        cur_off = sum(len(c) for c in buf_chunks)
        buf_chunks.append(tan_bytes)
        tan_bv_idx = len(buffer_views)
        buffer_views.append({"buffer": 0, "byteOffset": cur_off, "byteLength": len(tan_bytes)})
        tan_acc_idx = len(accessors)
        accessors.append({"bufferView": tan_bv_idx, "componentType": 5126, "count": len(verts), "type": "VEC4"})
        prim_attrs["TANGENT"] = tan_acc_idx

    if with_sockets:
        gltf["nodes"].extend([
            {"name": "Socket_Weapon_Muzzle", "translation": [0.0, 1.2, 0.5]},
            {"name": "Socket_Hero_Ground", "translation": [0.0, 0.0, 0.0]},
        ])
        gltf["scenes"][0]["nodes"].extend([1, 2])

    if with_tactical_extras:
        gltf["extras"] = {
            "tactical_morale_aura_radius_m": 12.0,
            "socket_anchors": ["Socket_Drum_Top", "Socket_Aura_Ring", "Socket_HUD_Banner"],
        }

    bin_blob = b"".join(buf_chunks)
    gltf["buffers"] = [{"byteLength": len(bin_blob)}]

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    j_rem = len(json_bytes) % 4
    if j_rem:
        json_bytes += b" " * (4 - j_rem)

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)
    header = struct.pack("<4sII", b"glTF", 2, total_len)
    j_chunk = struct.pack("<I4s", len(json_bytes), b"JSON") + json_bytes
    b_chunk = struct.pack("<I4s", len(bin_blob), b"BIN\x00") + bin_blob
    return header + j_chunk + b_chunk


def run_self_test() -> int:
    with tempfile.TemporaryDirectory(prefix="vo30_qa_selftest_v2_") as td:
        root = Path(td)
        budget = dict(DEFAULT_UNIT_BUDGET)

        # 1. GLB Pha 1 hợp lệ (WARN do chưa nhúng texture PBR v2, 0 error)
        p_ok = root / "ok.glb"
        p_ok.write_bytes(_build_minimal_test_glb(min_y=0.0, tris=300, inject_nan=False))
        r_ok = audit_single_deliverable(root, "TEST", "ok.glb", budget, strict_pbr=False)
        assert not r_ok.errors and r_ok.metrics["triangles"] == 300, f"GLB OK failed: {r_ok.errors}"

        # 2. GLB lỗi pivot + tris + NaN
        p_bad = root / "bad.glb"
        p_bad.write_bytes(_build_minimal_test_glb(min_y=0.25, tris=100, inject_nan=True))
        r_bad = audit_single_deliverable(root, "TEST", "bad.glb", budget)
        assert len(r_bad.errors) >= 3, f"GLB BAD should catch pivot/tris/NaN: {r_bad.errors}"

        # 3. JPEG hợp lệ (SOF0 1600x900)
        p_jpg = root / "qa.jpg"
        sof0 = b"\xff\xc0" + struct.pack(">HBHH", 11, 8, 900, 1600) + b"\x03\x01\x11\x00"
        p_jpg.write_bytes(b"\xff\xd8" + sof0 + b"\xff\xd9")
        r_jpg = audit_single_deliverable(root, "TEST", "qa.jpg", budget)
        assert r_jpg.status == "PASS" and r_jpg.metrics["width_px"] == 1600, f"JPG OK failed: {r_jpg}"

        # 4. PNG giả dạng JPG phải FAIL
        p_png_as_jpg = root / "fake.jpg"
        p_png_as_jpg.write_bytes(b"\x89PNG\r\n\x1a\n" + b"\x00" * 8 + struct.pack(">II", 800, 600))
        r_png = audit_single_deliverable(root, "TEST", "fake.jpg", budget)
        assert r_png.status == "FAIL", "PNG giả dạng JPG phải FAIL"

        # 5. JS hợp lệ kèm bảng màu v2.0.0
        p_js_ok = root / "mod.js"
        p_js_ok.write_text(
            "window.SVKQ_TEST = (function() {\n  const BRONZE = '#C79A3B';\n  const VER = '2.0.0';\n"
            + "  let x = 0;\n" + "  x += 1;\n" * 20
            + "  return { BRONZE, VER, x };\n})();\n",
            encoding="utf-8",
        )
        r_js_ok = audit_single_deliverable(root, "TEST", "mod.js", budget)
        assert r_js_ok.status == "PASS" and r_js_ok.metrics["v2_palette_hits"] >= 1, f"JS OK failed: {r_js_ok}"

        # 6. JS lỗi ngoặc phải FAIL
        p_js_bad = root / "broken.js"
        p_js_bad.write_text("function oops() { return (1 + 2; }\n", encoding="utf-8")
        r_js_bad = audit_single_deliverable(root, "TEST", "broken.js", budget)
        assert r_js_bad.status == "FAIL", "JS lỗi cú pháp phải FAIL"

        # 7. JSON SVG 16 icon
        p_svg = root / "ui_icons_test_svg.json"
        p_svg.write_text(
            json.dumps({"icons": [{"id": f"i{k}", "svg": "<svg viewBox='0 0 32 32'></svg>"} for k in range(16)]}),
            encoding="utf-8",
        )
        r_svg = audit_single_deliverable(root, "TEST", "ui_icons_test_svg.json", budget)
        assert r_svg.status == "PASS" and r_svg.metrics["svg_icon_count"] == 16, f"SVG JSON failed: {r_svg}"

        # 8. GLB Stylized PBR v2.0.0 đủ 3 kênh Albedo+Normal+ORM đạt PASS với --strict-pbr
        p_pbr_ok = root / "pbr_v2_ok.glb"
        p_pbr_ok.write_bytes(_build_minimal_test_glb(min_y=0.0, tris=420, with_pbr_v2=True, tex_size=256))
        r_pbr_ok = audit_single_deliverable(root, "TEST", "pbr_v2_ok.glb", budget, strict_pbr=True)
        assert (
            r_pbr_ok.status == "PASS"
            and r_pbr_ok.metrics["pbr_v2_ready"] is True
            and r_pbr_ok.metrics["pbr_channels"]["score"] == "3/3"
        ), f"GLB PBR v2 OK failed: {r_pbr_ok}"

        # 9. GLB thiếu PBR phải FAIL dưới --strict-pbr
        r_strict_fail = audit_single_deliverable(root, "TEST", "ok.glb", budget, strict_pbr=True)
        assert r_strict_fail.status == "FAIL", "GLB thiếu PBR phải FAIL dưới --strict-pbr"

        # 10. GLB texture nhúng vượt > 512px phải FAIL
        p_big_tex = root / "big_tex.glb"
        p_big_tex.write_bytes(_build_minimal_test_glb(min_y=0.0, tris=320, with_pbr_v2=True, tex_size=1024))
        r_big_tex = audit_single_deliverable(root, "TEST", "big_tex.glb", budget, strict_pbr=True)
        assert r_big_tex.status == "FAIL", "Texture > 512px phải FAIL"

        # 11. GLB chứa vector NORMAL suy biến (0,0,0) phải FAIL
        p_zero_n = root / "zero_norm.glb"
        p_zero_n.write_bytes(_build_minimal_test_glb(min_y=0.0, tris=320, with_pbr_v2=True, zero_normal=True))
        r_zero_n = audit_single_deliverable(root, "TEST", "zero_norm.glb", budget, strict_pbr=True)
        assert r_zero_n.status == "FAIL" and r_zero_n.metrics["zero_normal_count"] >= 1, "Zero normal phải FAIL"

        # 12. Kiểm định trạng thái 00_STATE Pha 1 + Pha 2 Zero-Overlap
        (root / "00_STATE" / "results").mkdir(parents=True, exist_ok=True)
        (root / "00_STATE" / "locks").mkdir(parents=True, exist_ok=True)
        (root / "00_STATE" / "results" / "VO09_result.json").write_text('{"task_id":"VO09"}', encoding="utf-8")
        (root / "00_STATE" / "results" / "VO09_v2_result.json").write_text(
            '{"task_id":"VO09","style_contract_version":"2.0.0"}', encoding="utf-8"
        )
        (root / "00_STATE" / "locks" / "REFINE_VO09_v2.lock.json").write_text('{"task_id":"VO09"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO09_v2.released.json").write_text('{"task_id":"VO09"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO14_v2.lock.json").write_text('{"task_id":"VO14"}', encoding="utf-8")
        st = audit_state_records(root, ["VO09", "VO14"])
        assert st["phase2_v2_results_present"] == ["VO09"], f"Phase 2 result mismatch: {st}"
        assert st["phase2_active_unreleased_locks"] == ["VO14"], f"Phase 2 active lock mismatch: {st}"
        assert st["phase2_completion_pct"] == 50.0, f"Phase 2 pct mismatch: {st}"

        # 13. GLB Masterwork PBR v3.0.0 (256px + TANGENT VEC4 + Socket_* + emissiveFactor) đạt PASS --strict-v3
        p_v3_ok = root / "pbr_v3_ok.glb"
        p_v3_ok.write_bytes(
            _build_minimal_test_glb(
                min_y=0.0, tris=480, with_pbr_v2=True, tex_size=256,
                with_tangents=True, with_sockets=True, emissive_factor=[0.14, 0.1, 0.02],
            )
        )
        r_v3_ok = audit_single_deliverable(root, "TEST", "pbr_v3_ok.glb", budget, strict_pbr=True, strict_v3=True)
        assert (
            r_v3_ok.status == "PASS"
            and r_v3_ok.metrics["pbr_v3_ready"] is True
            and r_v3_ok.metrics["has_tangents"] is True
            and r_v3_ok.metrics["total_socket_anchors"] == 2
            and r_v3_ok.metrics["pbr_channels"]["emissive_materials"] == 1
        ), f"GLB PBR v3 OK failed: {r_v3_ok}"

        # 14. GLB PBR v2 (64px, không tangent/socket) đạt --strict-pbr nhưng phải FAIL dưới --strict-v3
        p_v2_only = root / "pbr_v2_low.glb"
        p_v2_only.write_bytes(_build_minimal_test_glb(min_y=0.0, tris=420, with_pbr_v2=True, tex_size=64))
        r_v2_pbr = audit_single_deliverable(root, "TEST", "pbr_v2_low.glb", budget, strict_pbr=True, strict_v3=False)
        r_v2_v3fail = audit_single_deliverable(root, "TEST", "pbr_v2_low.glb", budget, strict_pbr=True, strict_v3=True)
        assert r_v2_pbr.status == "PASS" and r_v2_v3fail.status == "FAIL", "GLB v2-only phải FAIL dưới --strict-v3"

        # 15. GLB có TANGENT handedness w=0.5 phải FAIL
        p_bad_tan = root / "bad_tan.glb"
        p_bad_tan.write_bytes(
            _build_minimal_test_glb(min_y=0.0, tris=320, with_pbr_v2=True, tex_size=256, with_tangents=True, bad_tangent_w=True)
        )
        r_bad_tan = audit_single_deliverable(root, "TEST", "bad_tan.glb", budget, strict_pbr=True, strict_v3=True)
        assert r_bad_tan.status == "FAIL" and r_bad_tan.metrics["invalid_tangent_w_count"] >= 1, "Bad tangent w phải FAIL"

        # 16. GLB có emissiveFactor vượt [0..1] phải FAIL
        p_bad_em = root / "bad_emissive.glb"
        p_bad_em.write_bytes(
            _build_minimal_test_glb(min_y=0.0, tris=320, with_pbr_v2=True, tex_size=256, emissive_factor=[1.5, 0.0, 0.0])
        )
        r_bad_em = audit_single_deliverable(root, "TEST", "bad_emissive.glb", budget, strict_pbr=True)
        assert r_bad_em.status == "FAIL", "emissiveFactor > 1.0 phải FAIL"

        # 17. GLB chứa tactical extras (socket_anchors kiểu VO10 v3) được nhận diện chuẩn
        p_tact = root / "tactical_v3.glb"
        p_tact.write_bytes(
            _build_minimal_test_glb(min_y=0.0, tris=450, with_pbr_v2=True, tex_size=256, with_tactical_extras=True)
        )
        r_tact = audit_single_deliverable(root, "TEST", "tactical_v3.glb", budget, strict_pbr=True, strict_v3=True)
        assert (
            r_tact.status == "PASS"
            and r_tact.metrics["pbr_v3_ready"] is True
            and r_tact.metrics["extras_socket_count"] == 3
        ), f"Tactical v3 GLB failed: {r_tact}"

        # 18. Kiểm định trạng thái 00_STATE Pha 3 Zero-Overlap
        (root / "00_STATE" / "results" / "VO09_v3_result.json").write_text('{"task_id":"VO09","version":3}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO09_v3.lock.json").write_text('{"task_id":"VO09"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO09_v3.released.json").write_text('{"task_id":"VO09"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO14_v3.lock.json").write_text('{"task_id":"VO14"}', encoding="utf-8")
        st3 = audit_state_records(root, ["VO09", "VO14"])
        assert st3["phase3_v3_results_present"] == ["VO09"], f"Phase 3 result mismatch: {st3}"
        assert st3["phase3_active_unreleased_locks"] == ["VO14"], f"Phase 3 active lock mismatch: {st3}"
        assert st3["phase3_completion_pct"] == 50.0, f"Phase 3 pct mismatch: {st3}"

        # 19. GLB Masterwork Integration v4.0.0 (indexed + 256px + TANGENT VEC4 + 2 Socket_* + emissive + extras) đạt PASS --strict-v4
        p_v4_ok = root / "pbr_v4_ok.glb"
        p_v4_ok.write_bytes(
            _build_minimal_test_glb(
                min_y=0.0, tris=520, with_pbr_v2=True, tex_size=256,
                with_tangents=True, with_sockets=True, with_tactical_extras=True,
                emissive_factor=[0.18, 0.12, 0.03], indexed=True,
            )
        )
        r_v4_ok = audit_single_deliverable(root, "TEST", "pbr_v4_ok.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True)
        assert (
            r_v4_ok.status == "PASS"
            and r_v4_ok.metrics["pbr_v4_ready"] is True
            and r_v4_ok.metrics["indexed_primitives"] == 1
            and r_v4_ok.metrics["unindexed_primitives"] == 0
            and r_v4_ok.metrics["texture_tier"] == "v4_hd"
        ), f"GLB Masterwork v4 OK failed: {r_v4_ok}"

        # 20. GLB không chỉ mục hóa (unindexed) đạt --strict-v3 nhưng phải FAIL dưới --strict-v4
        p_unidx = root / "unindexed_v3.glb"
        p_unidx.write_bytes(
            _build_minimal_test_glb(
                min_y=0.0, tris=420, with_pbr_v2=True, tex_size=256,
                with_tangents=True, with_sockets=True, emissive_factor=[0.1, 0.1, 0.0], indexed=False,
            )
        )
        r_unidx_v3 = audit_single_deliverable(root, "TEST", "unindexed_v3.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=False)
        r_unidx_v4 = audit_single_deliverable(root, "TEST", "unindexed_v3.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True)
        assert r_unidx_v3.status == "PASS" and r_unidx_v4.status == "FAIL", "GLB unindexed phải FAIL dưới --strict-v4"

        # 21. GLB texture 224px (đạt v3 HD nhưng < 256px) phải FAIL dưới --strict-v4
        p_tex224 = root / "tex224_v3.glb"
        p_tex224.write_bytes(
            _build_minimal_test_glb(
                min_y=0.0, tris=420, with_pbr_v2=True, tex_size=224,
                with_tangents=True, with_sockets=True, emissive_factor=[0.1, 0.1, 0.0], indexed=True,
            )
        )
        r_224_v3 = audit_single_deliverable(root, "TEST", "tex224_v3.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=False)
        r_224_v4 = audit_single_deliverable(root, "TEST", "tex224_v3.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True)
        assert r_224_v3.status == "PASS" and r_224_v4.status == "FAIL", "GLB 224px phải FAIL dưới --strict-v4"

        # 22. GLB thiếu Socket_* (0 socket dù có 256px + TANGENT) phải FAIL dưới --strict-v4
        p_nosock = root / "nosocket_v3.glb"
        p_nosock.write_bytes(
            _build_minimal_test_glb(
                min_y=0.0, tris=420, with_pbr_v2=True, tex_size=256,
                with_tangents=True, with_sockets=False, emissive_factor=[0.1, 0.1, 0.0], indexed=True,
            )
        )
        r_nosock_v3 = audit_single_deliverable(root, "TEST", "nosocket_v3.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=False)
        r_nosock_v4 = audit_single_deliverable(root, "TEST", "nosocket_v3.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True)
        assert r_nosock_v3.status == "PASS" and r_nosock_v4.status == "FAIL", "GLB thiếu Socket_* phải FAIL dưới --strict-v4"

        # 23. Kiểm định JSON VO22 v4.0.0 (đạt khi có đủ khối v4, FAIL dưới --strict-v4 khi thiếu)
        p_vo22_ok = root / "enemy_formation_ai_specs.json"
        p_vo22_ok.write_text(
            json.dumps({
                "formation_rules": {"wedge": True},
                "counter_matrix": {"spear_vs_cav": 1.6},
                "v4_masterwork_socket_and_bounds_registry": {"measured_glb_bounds_and_sockets": {"VO13": {"sockets": 6}}},
                "v4_wave_director_and_performance_telemetry": {"target_fps": 60},
            }),
            encoding="utf-8",
        )
        r_vo22_ok = audit_single_deliverable(root, "VO22", "enemy_formation_ai_specs.json", budget, strict_v4=True)
        assert r_vo22_ok.status == "PASS" and r_vo22_ok.metrics.get("v4_masterwork_ready") is True, f"VO22 v4 OK failed: {r_vo22_ok}"
        p_vo22_old = root / "old_formation_ai_specs.json"
        p_vo22_old.write_text(json.dumps({"formation_rules": {"wedge": True}}), encoding="utf-8")
        r_vo22_old = audit_single_deliverable(root, "VO22", "old_formation_ai_specs.json", budget, strict_v4=True)
        assert r_vo22_old.status == "FAIL", "VO22 thiếu khối v4 phải FAIL dưới --strict-v4"

        # 24. Kiểm định trạng thái 00_STATE Pha 4 Zero-Overlap
        (root / "00_STATE" / "results" / "VO09_v4_result.json").write_text('{"task_id":"VO09","version":"4.0.0"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO09_v4.lock.json").write_text('{"task_id":"VO09"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO09_v4.released.json").write_text('{"task_id":"VO09"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO14_v4.lock.json").write_text('{"task_id":"VO14"}', encoding="utf-8")
        st4 = audit_state_records(root, ["VO09", "VO14"])
        assert st4["phase4_v4_results_present"] == ["VO09"], f"Phase 4 result mismatch: {st4}"
        assert st4["phase4_active_unreleased_locks"] == ["VO14"], f"Phase 4 active lock mismatch: {st4}"
        assert st4["phase4_completion_pct"] == 50.0, f"Phase 4 pct mismatch: {st4}"


        # 25. Gold Master v5.0.0 GLB (10 textures 512/256px, AO+Emissive, 6 Socket_*, extras, indexed + TANGENT)
        glb_v5_data = _build_minimal_test_glb(
            tris=320,
            with_pbr_v2=True,
            tex_size=512,
            with_tangents=True,
            with_sockets=True,
            with_tactical_extras=True,
            emissive_factor=[0.85, 0.35, 0.08],
            indexed=True,
        )
        # Inject extra embedded textures (total >= 9) & 6 Socket_* nodes into synthetic GLB
        import copy as _copy
        magic_g, ver_g, _ = struct.unpack_from("<4sII", glb_v5_data, 0)
        jlen_g, jtype_g = struct.unpack_from("<II", glb_v5_data, 12)
        g5 = json.loads(glb_v5_data[20:20 + jlen_g].decode("utf-8"))
        blen_g, btype_g = struct.unpack_from("<II", glb_v5_data, 20 + jlen_g)
        bin_g = glb_v5_data[28 + jlen_g:28 + jlen_g + blen_g]
        while len(g5["images"]) < 10:
            g5["images"].append(_copy.deepcopy(g5["images"][0]))
            g5["textures"].append({"source": len(g5["images"]) - 1})
        g5["materials"][0]["occlusionTexture"] = {"index": 2}
        base_n = len(g5["nodes"])
        extra_socks = ["Socket_Weapon_L", "Socket_Shield_R", "Socket_Helmet", "Socket_Ground_L", "Socket_Ground_R", "Socket_Unit_HUD"]
        for sn in extra_socks:
            g5["nodes"].append({"name": sn, "translation": [0.0, 1.0, 0.0]})
        g5["scenes"][0]["nodes"].extend(range(base_n, len(g5["nodes"])))
        g5["extras"] = {"schema_version": "5.0.0", "masterwork_phase": "phase_5_gold_master"}
        j5_b = json.dumps(g5, separators=(",", ":")).encode("utf-8")
        while len(j5_b) % 4 != 0:
            j5_b += b" "
        tot5 = 12 + 8 + len(j5_b) + 8 + len(bin_g)
        glb_v5_path = root / "gold_master_v5.glb"
        glb_v5_path.write_bytes(
            struct.pack("<4sII", b"glTF", 2, tot5)
            + struct.pack("<II", len(j5_b), 0x4E4F534A) + j5_b
            + struct.pack("<II", len(bin_g), 0x004E4942) + bin_g
        )
        r_v5_ok = audit_single_deliverable(root, "VO01", "gold_master_v5.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True)
        assert r_v5_ok.status == "PASS", f"GLB v5.0.0 hợp lệ phải PASS: {r_v5_ok.errors}"
        assert r_v5_ok.metrics.get("pbr_v5_ready") is True, "pbr_v5_ready phải True"
        assert r_v5_ok.metrics.get("texture_tier") == "v5_gold_hd", f"texture_tier phải v5_gold_hd: {r_v5_ok.metrics.get('texture_tier')}"

        # 26. GLB v4.0.0 (thiếu đủ 9 texture / 6 sockets) phải PASS v4 nhưng FAIL --strict-v5
        (root / "v4_only_under_v5.glb").write_bytes(
            _build_minimal_test_glb(tris=320, with_pbr_v2=True, tex_size=256, with_tangents=True, with_sockets=True, with_tactical_extras=True, indexed=True)
        )
        r_v4_only_under_v5 = audit_single_deliverable(root, "VO01", "v4_only_under_v5.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True)
        assert r_v4_only_under_v5.status == "FAIL", "GLB chỉ đạt v4 (< 9 tex / < 6 sockets) phải FAIL dưới --strict-v5"

        # 27. Module JS Gold Master v5.0.0 PASS vs cũ FAIL dưới --strict-v5
        js_v5 = root / "mod_v5.js"
        js_v5.write_text(chr(10).join(["const VERSION = '5.0.0';"] + [f"// line {i}" for i in range(20)] + ["window.SVKQ_V5_TEST = { VERSION, runGoldMasterSelfCheck() { return true; } };"]), encoding="utf-8")
        r_js5 = audit_single_deliverable(root, "VO29", "mod_v5.js", budget, strict_v5=True)
        assert r_js5.status == "PASS" and r_js5.metrics.get("gold_master_v5_ready") is True, f"JS v5 phải PASS: {r_js5.errors}"
        js_old = root / "mod_old.js"
        js_old.write_text('window.SVKQ_OLD = { VERSION: "2.0.0" };\n', encoding="utf-8")
        r_js_old = audit_single_deliverable(root, "VO29", "mod_old.js", budget, strict_v5=True)
        assert r_js_old.status == "FAIL", "JS cũ thiếu dấu v5 phải FAIL dưới --strict-v5"

        # 28. Kiểm định trạng thái 00_STATE Pha 5 Gold Master Zero-Overlap
        (root / "00_STATE" / "results" / "VO08_v5_result.json").write_text('{"task_id":"VO08","schema_version":"5.0.0"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO08_v5.lock.json").write_text('{"task_id":"VO08"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO08_v5.released.json").write_text('{"task_id":"VO08"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO30_v5.lock.json").write_text('{"task_id":"VO30"}', encoding="utf-8")
        st5 = audit_state_records(root, ["VO08", "VO30"])
        assert st5["phase5_v5_results_present"] == ["VO08"], f"Phase 5 result mismatch: {st5}"
        assert st5["phase5_active_unreleased_locks"] == ["VO30"], f"Phase 5 active lock mismatch: {st5}"
        assert st5["phase5_completion_pct"] == 50.0, f"Phase 5 pct mismatch: {st5}"

        # 29. GLB Release Candidate v6.0.0 (dual extras + schema 6.0.0 + 512px HD + >=7 sockets) PASS --strict-v6
        g6 = json.loads(json.dumps(g5))
        g6["nodes"].append({"name": "Socket_Unit_Audio", "translation": [0.0, 1.2, 0.0]})
        g6["scenes"][0]["nodes"].append(len(g6["nodes"]) - 1)
        g6["extras"] = {"schema_version": "6.0.0", "phase": "phase_6_release_candidate_v6", "steam_deck_60fps_ready": True}
        g6["asset"]["extras"] = {"schema_version": "6.0.0", "phase": "phase_6_release_candidate_v6"}
        j6_b = json.dumps(g6, separators=(",", ":")).encode("utf-8")
        while len(j6_b) % 4 != 0:
            j6_b += b" "
        tot6 = 12 + 8 + len(j6_b) + 8 + len(bin_g)
        (root / "rc_v6_ok.glb").write_bytes(
            struct.pack("<4sII", b"glTF", 2, tot6)
            + struct.pack("<II", len(j6_b), 0x4E4F534A) + j6_b
            + struct.pack("<II", len(bin_g), 0x004E4942) + bin_g
        )
        r_v6_ok = audit_single_deliverable(root, "VO01", "rc_v6_ok.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True, strict_v6=True)
        assert r_v6_ok.status == "PASS" and r_v6_ok.metrics.get("pbr_v6_ready") is True, f"GLB v6.0.0 hợp lệ phải PASS: {r_v6_ok.errors}"

        # 30. GLB chỉ đạt v5.0.0 (thiếu dual extras / schema 6.0.0) phải FAIL dưới --strict-v6
        r_v5_under_v6 = audit_single_deliverable(root, "VO01", "gold_master_v5.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True, strict_v6=True)
        assert r_v5_under_v6.status == "FAIL", "GLB chỉ đạt v5 phải FAIL dưới --strict-v6"

        # 31. Module JS & JSON Release Candidate v6.0.0 PASS vs v5 FAIL dưới --strict-v6
        js_v6 = root / "mod_v6.js"
        js_v6.write_text(chr(10).join(["const VERSION = '6.0.0';"] + [f"// line {i}" for i in range(20)] + ["window.SVKQ_V6_TEST = { VERSION, runReleaseCandidateSelfCheck() { return true; } };"]), encoding="utf-8")
        r_js6 = audit_single_deliverable(root, "VO29", "mod_v6.js", budget, strict_v5=True, strict_v6=True)
        assert r_js6.status == "PASS" and r_js6.metrics.get("release_candidate_v6_ready") is True, f"JS v6 phải PASS: {r_js6.errors}"
        r_js5_under_v6 = audit_single_deliverable(root, "VO29", "mod_v5.js", budget, strict_v6=True)
        assert r_js5_under_v6.status == "FAIL", "JS v5 thiếu dấu v6 phải FAIL dưới --strict-v6"
        json_v6 = root / "spec_v6.json"
        json_v6.write_text('{"schema_version":"6.0.0","phase":"phase_6_release_candidate_v6"}', encoding="utf-8")
        r_json6 = audit_single_deliverable(root, "VO24", "spec_v6.json", budget, strict_v5=True, strict_v6=True)
        assert r_json6.status == "PASS" and r_json6.metrics.get("v6_release_candidate_ready") is True, f"JSON v6 phải PASS: {r_json6.errors}"

        # 32. Kiểm định trạng thái 00_STATE Pha 6 Release Candidate Zero-Overlap
        (root / "00_STATE" / "results" / "VO01_v6_result.json").write_text('{"task_id":"VO01","schema_version":"6.0.0"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO01_v6.lock.json").write_text('{"task_id":"VO01"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO01_v6.released.json").write_text('{"task_id":"VO01"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO30_v6.lock.json").write_text('{"task_id":"VO30"}', encoding="utf-8")
        st6 = audit_state_records(root, ["VO01", "VO30"])
        assert st6["phase6_v6_results_present"] == ["VO01"], f"Phase 6 result mismatch: {st6}"
        assert st6["phase6_active_unreleased_locks"] == ["VO30"], f"Phase 6 active lock mismatch: {st6}"
        assert st6["phase6_completion_pct"] == 50.0, f"Phase 6 pct mismatch: {st6}"

        # 33. GLB Painterly Master v7.0.0 (dual extras + schema 7.0.0 + 512px HD + >=8 sockets) PASS --strict-v7 & --strict-v6
        g7 = json.loads(json.dumps(g6))
        g7["nodes"].append({"name": "Socket_Painterly_Aura", "translation": [0.0, 0.2, 0.0]})
        g7["scenes"][0]["nodes"].append(len(g7["nodes"]) - 1)
        g7["extras"] = {"schema_version": "7.0.0", "phase": "phase_7_painterly_master_v7", "release_candidate": "rc-steam-1.0-v7", "steam_deck_60fps_ready": True}
        g7["asset"]["extras"] = {"schema_version": "7.0.0", "phase": "phase_7_painterly_master_v7", "release_candidate": "rc-steam-1.0-v7"}
        j7_b = json.dumps(g7, separators=(",", ":")).encode("utf-8")
        while len(j7_b) % 4 != 0:
            j7_b += b" "
        tot7 = 12 + 8 + len(j7_b) + 8 + len(bin_g)
        (root / "pm_v7_ok.glb").write_bytes(
            struct.pack("<4sII", b"glTF", 2, tot7)
            + struct.pack("<II", len(j7_b), 0x4E4F534A) + j7_b
            + struct.pack("<II", len(bin_g), 0x004E4942) + bin_g
        )
        r_v7_ok = audit_single_deliverable(root, "VO06", "pm_v7_ok.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True, strict_v6=True, strict_v7=True)
        assert r_v7_ok.status == "PASS" and r_v7_ok.metrics.get("pbr_v7_ready") is True and r_v7_ok.metrics.get("pbr_v6_ready") is True, f"GLB v7.0.0 hợp lệ phải PASS: {r_v7_ok.errors}"

        # 34. GLB chỉ đạt v6.0.0 (thiếu schema 7.x / >=8 sockets) phải FAIL dưới --strict-v7
        r_v6_under_v7 = audit_single_deliverable(root, "VO01", "rc_v6_ok.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True, strict_v6=True, strict_v7=True)
        assert r_v6_under_v7.status == "FAIL", "GLB chỉ đạt v6 phải FAIL dưới --strict-v7"

        # 35. Module JS & JSON Painterly Master v7.0.0 PASS vs v6 FAIL dưới --strict-v7
        js_v7 = root / "mod_v7.js"
        js_v7.write_text(chr(10).join(["const VERSION = '7.0.0';"] + [f"// line {i}" for i in range(20)] + ["window.SVKQ_V7_TEST = { VERSION, runPainterlyMasterSelfCheck() { return true; } };"]), encoding="utf-8")
        r_js7 = audit_single_deliverable(root, "VO29", "mod_v7.js", budget, strict_v5=True, strict_v6=True, strict_v7=True)
        assert r_js7.status == "PASS" and r_js7.metrics.get("painterly_master_v7_ready") is True, f"JS v7 phải PASS: {r_js7.errors}"
        r_js6_under_v7 = audit_single_deliverable(root, "VO29", "mod_v6.js", budget, strict_v7=True)
        assert r_js6_under_v7.status == "FAIL", "JS v6 thiếu dấu v7 phải FAIL dưới --strict-v7"
        json_v7 = root / "spec_v7.json"
        json_v7.write_text('{"schema_version":"7.0.0","phase":"phase_7_painterly_master_v7"}', encoding="utf-8")
        r_json7 = audit_single_deliverable(root, "VO24", "spec_v7.json", budget, strict_v5=True, strict_v6=True, strict_v7=True)
        assert r_json7.status == "PASS" and r_json7.metrics.get("v7_painterly_master_ready") is True, f"JSON v7 phải PASS: {r_json7.errors}"
        r_json6_under_v7 = audit_single_deliverable(root, "VO24", "spec_v6.json", budget, strict_v7=True)
        assert r_json6_under_v7.status == "FAIL", "JSON v6 thiếu dấu v7 phải FAIL dưới --strict-v7"

        # 36. Kiểm định trạng thái 00_STATE Pha 7 Painterly Master Zero-Overlap
        (root / "00_STATE" / "results" / "VO06_v7_result.json").write_text('{"task_id":"VO06","schema_version":"7.0.0"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO06_v7.lock.json").write_text('{"task_id":"VO06"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO06_v7.released.json").write_text('{"task_id":"VO06"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO30_v7.lock.json").write_text('{"task_id":"VO30"}', encoding="utf-8")
        st7 = audit_state_records(root, ["VO06", "VO30"])
        assert st7["phase7_v7_results_present"] == ["VO06"], f"Phase 7 result mismatch: {st7}"
        assert st7["phase7_active_unreleased_locks"] == ["VO30"], f"Phase 7 active lock mismatch: {st7}"
        assert st7["phase7_completion_pct"] == 50.0, f"Phase 7 pct mismatch: {st7}"

        # 37. GLB Steam 1.0 Final v8.0.0 (dual extras + schema 8.0.0 + rc-steam-1.0-v8 + 512px HD + >=8 sockets) PASS --strict-v7 & --strict-v8
        g8 = json.loads(json.dumps(g7))
        g8["nodes"].append({"name": "Socket_Steam_Final_Anchor", "translation": [0.0, 0.4, 0.0]})
        g8["scenes"][0]["nodes"].append(len(g8["nodes"]) - 1)
        g8["extras"] = {"schema_version": "8.0.0", "phase": "phase_8_steam_1_0_final_v8", "release_candidate": "rc-steam-1.0-v8", "steam_deck_oled_60fps_ready": True}
        g8["asset"]["extras"] = {"schema_version": "8.0.0", "phase": "phase_8_steam_1_0_final_v8", "release_candidate": "rc-steam-1.0-v8"}
        j8_b = json.dumps(g8, separators=(",", ":")).encode("utf-8")
        while len(j8_b) % 4 != 0:
            j8_b += b" "
        tot8 = 12 + 8 + len(j8_b) + 8 + len(bin_g)
        (root / "sf_v8_ok.glb").write_bytes(
            struct.pack("<4sII", b"glTF", 2, tot8)
            + struct.pack("<II", len(j8_b), 0x4E4F534A) + j8_b
            + struct.pack("<II", len(bin_g), 0x004E4942) + bin_g
        )
        r_v8_ok = audit_single_deliverable(root, "VO15", "sf_v8_ok.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True)
        assert r_v8_ok.status == "PASS" and r_v8_ok.metrics.get("pbr_v8_ready") is True and r_v8_ok.metrics.get("pbr_v7_ready") is True, f"GLB v8 phải PASS cả v7 & v8: {r_v8_ok.errors}"

        # 38. GLB chỉ đạt v7.0.0 phải FAIL dưới --strict-v8
        r_v7_under_v8 = audit_single_deliverable(root, "VO15", "pm_v7_ok.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True)
        assert r_v7_under_v8.status == "FAIL", "GLB chỉ đạt v7 phải FAIL dưới --strict-v8"

        # 39. Module JS & JSON Steam 1.0 Final v8.0.0 PASS vs v7 FAIL dưới --strict-v8
        js_v8 = root / "mod_v8.js"
        js_v8.write_text(chr(10).join(["const VERSION = '8.0.0';", "const RELEASE = 'rc-steam-1.0-v8';"] + [f"// line {i}" for i in range(20)] + ["window.SVKQ_V8_TEST = { VERSION, RELEASE, runSteamFinalSelfCheck() { return true; } };"]), encoding="utf-8")
        r_js8 = audit_single_deliverable(root, "VO26", "mod_v8.js", budget, strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True)
        assert r_js8.status == "PASS" and r_js8.metrics.get("steam_final_v8_ready") is True, f"JS v8 phải PASS: {r_js8.errors}"
        r_js7_under_v8 = audit_single_deliverable(root, "VO26", "mod_v7.js", budget, strict_v8=True)
        assert r_js7_under_v8.status == "FAIL", "JS v7 thiếu dấu v8 phải FAIL dưới --strict-v8"

        (root / "spec_v8.json").write_text('{"schema_version":"8.0.0","phase":"phase_8_steam_1_0_final_v8","v4_masterwork_socket_and_bounds_registry":{},"v8_steam_final":{}}', encoding="utf-8")
        r_json8 = audit_single_deliverable(root, "VO24", "spec_v8.json", budget, strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True)
        assert r_json8.status == "PASS" and r_json8.metrics.get("v8_steam_final_ready") is True, f"JSON v8 phải PASS: {r_json8.errors}"
        r_json7_under_v8 = audit_single_deliverable(root, "VO24", "spec_v7.json", budget, strict_v8=True)
        assert r_json7_under_v8.status == "FAIL", "JSON v7 thiếu dấu v8 phải FAIL dưới --strict-v8"

        # 40. Kiểm định trạng thái 00_STATE Pha 8 Steam 1.0 Final Zero-Overlap
        (root / "00_STATE" / "results" / "VO15_v8_result.json").write_text('{"task_id":"VO15","schema_version":"8.0.0"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO15_v8.lock.json").write_text('{"task_id":"VO15"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO15_v8.released.json").write_text('{"task_id":"VO15"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO30_v8.lock.json").write_text('{"task_id":"VO30"}', encoding="utf-8")
        st8 = audit_state_records(root, ["VO15", "VO30"])
        assert st8["phase8_v8_results_present"] == ["VO15"], f"Phase 8 result mismatch: {st8}"
        assert st8["phase8_active_unreleased_locks"] == ["VO30"], f"Phase 8 active lock mismatch: {st8}"
        assert st8["phase8_completion_pct"] == 50.0, f"Phase 8 pct mismatch: {st8}"


        # 41. GLB Launch Polish v9.0.0 (dual extras + schema 9.0.0 + rc-steam-1.0-v9 + Desktop_4K_Ready + 512px HD + >=8 sockets) PASS --strict-v8 & --strict-v9
        g9 = json.loads(json.dumps(g8))
        g9["nodes"].append({"name": "Socket_Launch_Polish_Anchor", "translation": [0.0, 0.45, 0.0]})
        g9["scenes"][0]["nodes"].append(len(g9["nodes"]) - 1)
        g9["extras"] = {"schema_version": "9.0.0", "phase": "phase_9_launch_polish_v9", "release_candidate": "rc-steam-1.0-v9", "release_tier": "launch-polish-v9", "desktop_4k_ready": True}
        g9["asset"]["extras"] = {"schema_version": "9.0.0", "phase": "phase_9_launch_polish_v9", "release_candidate": "rc-steam-1.0-v9"}
        j9_b = json.dumps(g9, separators=(",", ":")).encode("utf-8")
        while len(j9_b) % 4 != 0:
            j9_b += b" "
        tot9 = 12 + 8 + len(j9_b) + 8 + len(bin_g)
        (root / "lp_v9_ok.glb").write_bytes(
            struct.pack("<4sII", b"glTF", 2, tot9)
            + struct.pack("<II", len(j9_b), 0x4E4F534A) + j9_b
            + struct.pack("<II", len(bin_g), 0x004E4942) + bin_g
        )
        r_v9_ok = audit_single_deliverable(root, "VO15", "lp_v9_ok.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True)
        assert r_v9_ok.status == "PASS" and r_v9_ok.metrics.get("pbr_v9_ready") is True and r_v9_ok.metrics.get("pbr_v8_ready") is True, f"GLB v9 phải PASS cả v8 & v9: {r_v9_ok.errors}"

        # 42. GLB chỉ đạt v8.0.0 phải FAIL dưới --strict-v9
        r_v8_under_v9 = audit_single_deliverable(root, "VO15", "sf_v8_ok.glb", budget, strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True)
        assert r_v8_under_v9.status == "FAIL", "GLB chỉ đạt v8 phải FAIL dưới --strict-v9"

        # 43. Module JS & JSON Launch Polish v9.0.0 PASS vs v8 FAIL dưới --strict-v9
        js_v9 = root / "mod_v9.js"
        js_v9.write_text(chr(10).join(["const VERSION = '9.0.0';", "const RELEASE = 'rc-steam-1.0-v9';"] + [f"// line {i}" for i in range(20)] + ["window.SVKQ_V9_TEST = { VERSION, RELEASE, runLaunchPolishSelfCheck() { return true; } };"]), encoding="utf-8")
        r_js9 = audit_single_deliverable(root, "VO26", "mod_v9.js", budget, strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True)
        assert r_js9.status == "PASS" and r_js9.metrics.get("launch_polish_v9_ready") is True, f"JS v9 phải PASS: {r_js9.errors}"
        r_js8_under_v9 = audit_single_deliverable(root, "VO26", "mod_v8.js", budget, strict_v9=True)
        assert r_js8_under_v9.status == "FAIL", "JS v8 thiếu dấu v9 phải FAIL dưới --strict-v9"

        (root / "spec_v9.json").write_text('{"schema_version":"9.0.0","phase":"phase_9_launch_polish_v9","release_candidate":"rc-steam-1.0-v9","v4_masterwork_socket_and_bounds_registry":{},"v9_launch_polish":{}}', encoding="utf-8")
        r_json9 = audit_single_deliverable(root, "VO24", "spec_v9.json", budget, strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True)
        assert r_json9.status == "PASS" and r_json9.metrics.get("v9_launch_polish_ready") is True, f"JSON v9 phải PASS: {r_json9.errors}"
        r_json8_under_v9 = audit_single_deliverable(root, "VO24", "spec_v8.json", budget, strict_v9=True)
        assert r_json8_under_v9.status == "FAIL", "JSON v8 thiếu dấu v9 phải FAIL dưới --strict-v9"

        # 44. Kiểm định trạng thái 00_STATE Pha 9 Launch Polish Zero-Overlap
        (root / "00_STATE" / "results" / "VO15_v9_result.json").write_text('{"task_id":"VO15","schema_version":"9.0.0"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO15_v9.lock.json").write_text('{"task_id":"VO15"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO15_v9.released.json").write_text('{"task_id":"VO15"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO30_v9.lock.json").write_text('{"task_id":"VO30"}', encoding="utf-8")
        st9 = audit_state_records(root, ["VO15", "VO30"])
        assert st9["phase9_v9_results_present"] == ["VO15"], f"Phase 9 result mismatch: {st9}"
        assert st9["phase9_active_unreleased_locks"] == ["VO30"], f"Phase 9 active lock mismatch: {st9}"
        assert st9["phase9_completion_pct"] == 50.0, f"Phase 9 pct mismatch: {st9}"

        # 45. GLB Day-One Master v10.0.0 (dual extras + schema 10.0.0 + day-one-master-v10 + rc-steam-1.0-v10 + 512px HD + >=8 sockets) PASS --strict-pbr..--strict-v10
        g10 = json.loads(json.dumps(g9))
        g10["nodes"].append({"name": "Socket_DayOne_Master_Anchor", "translation": [0.0, 0.5, 0.0]})
        g10["scenes"][0]["nodes"].append(len(g10["nodes"]) - 1)
        g10["extras"] = {
            "schema_version": "10.0.0",
            "phase": "phase_10_day_one_master_v10",
            "release_candidate": "day-one-master-v10",
            "release_tier": "rc-steam-1.0-v10",
            "day_one_master_v10_ready": True,
            "desktop_4k_ready": True,
        }
        g10["asset"]["extras"] = {
            "schema_version": "10.0.0",
            "phase": "phase_10_day_one_master_v10",
            "release_candidate": "day-one-master-v10",
            "release_tier": "rc-steam-1.0-v10",
            "day_one_master_v10_ready": True,
        }
        j10_b = json.dumps(g10, separators=(",", ":")).encode("utf-8")
        while len(j10_b) % 4 != 0:
            j10_b += b" "
        tot10 = 12 + 8 + len(j10_b) + 8 + len(bin_g)
        (root / "dom_v10_ok.glb").write_bytes(
            struct.pack("<4sII", b"glTF", 2, tot10)
            + struct.pack("<II", len(j10_b), 0x4E4F534A) + j10_b
            + struct.pack("<II", len(bin_g), 0x004E4942) + bin_g
        )
        r_v10_ok = audit_single_deliverable(
            root, "VO09", "dom_v10_ok.glb", budget,
            strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True,
            strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True, strict_v10=True,
        )
        assert r_v10_ok.status == "PASS" and r_v10_ok.metrics.get("pbr_v10_ready") is True and r_v10_ok.metrics.get("pbr_v9_ready") is True, f"GLB v10 phải PASS cả v9 & v10: {r_v10_ok.errors}"

        # 46. GLB chỉ đạt v9.0.0 phải FAIL dưới --strict-v10
        r_v9_under_v10 = audit_single_deliverable(
            root, "VO09", "lp_v9_ok.glb", budget,
            strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True,
            strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True, strict_v10=True,
        )
        assert r_v9_under_v10.status == "FAIL", "GLB chỉ đạt v9 phải FAIL dưới --strict-v10"

        # 47. Module JS (kể cả ESM) & JSON Day-One Master v10.0.0 PASS vs v9 FAIL dưới --strict-v10
        js_v10 = root / "mod_v10.js"
        js_v10.write_text(
            chr(10).join(
                ["const VERSION = '10.0.0';", "const RELEASE = 'rc-steam-1.0-v10';"]
                + [f"// line {i}" for i in range(20)]
                + ["function runDayOneMasterSelfCheck() { return true; }", "export { VERSION, RELEASE, runDayOneMasterSelfCheck };"]
            ),
            encoding="utf-8",
        )
        r_js10 = audit_single_deliverable(
            root, "VO26", "mod_v10.js", budget,
            strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True, strict_v10=True,
        )
        assert r_js10.status == "PASS" and r_js10.metrics.get("day_one_master_v10_ready") is True, f"JS v10 ESM phải PASS: {r_js10.errors}"
        r_js9_under_v10 = audit_single_deliverable(root, "VO26", "mod_v9.js", budget, strict_v10=True)
        assert r_js9_under_v10.status == "FAIL", "JS v9 thiếu dấu v10 phải FAIL dưới --strict-v10"

        (root / "spec_v10.json").write_text(
            '{"schema_version":"10.0.0","phase":"phase_10_day_one_master_v10","release_candidate":"rc-steam-1.0-v10","release_tier":"day-one-master-v10","v4_masterwork_socket_and_bounds_registry":{},"v10_day_one_master":{}}',
            encoding="utf-8",
        )
        r_json10 = audit_single_deliverable(
            root, "VO12", "spec_v10.json", budget,
            strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True, strict_v10=True,
        )
        assert r_json10.status == "PASS" and r_json10.metrics.get("v10_day_one_master_ready") is True, f"JSON v10 phải PASS: {r_json10.errors}"
        r_json9_under_v10 = audit_single_deliverable(root, "VO12", "spec_v9.json", budget, strict_v10=True)
        assert r_json9_under_v10.status == "FAIL", "JSON v9 thiếu dấu v10 phải FAIL dưới --strict-v10"

        # 48. Kiểm định trạng thái 00_STATE Pha 10 Day-One Master Zero-Overlap
        (root / "00_STATE" / "results" / "VO09_v10_result.json").write_text('{"task_id":"VO09","schema_version":"10.0.0"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO09_v10.lock.json").write_text('{"task_id":"VO09"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO09_v10.released.json").write_text('{"task_id":"VO09"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO30_v10.lock.json").write_text('{"task_id":"VO30"}', encoding="utf-8")
        st10 = audit_state_records(root, ["VO09", "VO30"])
        assert st10["phase10_v10_results_present"] == ["VO09"], f"Phase 10 result mismatch: {st10}"
        assert st10["phase10_active_unreleased_locks"] == ["VO30"], f"Phase 10 active lock mismatch: {st10}"
        assert st10["phase10_completion_pct"] == 50.0, f"Phase 10 pct mismatch: {st10}"

        # 49. GLB Post-Launch v11.0.0 (dual extras + schema 11.0.0 + post-launch-v11 + rc-steam-1.1-v11 + 512px HD + >=8 sockets) PASS --strict-pbr..--strict-v11
        g11 = json.loads(json.dumps(g10))
        g11["nodes"].append({"name": "Socket_Camera_KillCam", "translation": [0.0, 0.55, 0.0]})
        g11["scenes"][0]["nodes"].append(len(g11["nodes"]) - 1)
        g11["extras"] = {
            "schema_version": "11.0.0",
            "phase": "phase_11_post_launch_v11",
            "release_candidate": "post-launch-v11",
            "release_tier": "rc-steam-1.1-v11",
            "post_launch_v11_ready": True,
            "steam_deck_oled_90hz": True,
        }
        g11["asset"]["extras"] = {
            "schema_version": "11.0.0",
            "phase": "phase_11_post_launch_v11",
            "release_candidate": "post-launch-v11",
            "release_tier": "rc-steam-1.1-v11",
            "post_launch_v11_ready": True,
        }
        j11_b = json.dumps(g11, separators=(",", ":")).encode("utf-8")
        while len(j11_b) % 4 != 0:
            j11_b += b" "
        tot11 = 12 + 8 + len(j11_b) + 8 + len(bin_g)
        (root / "pl_v11_ok.glb").write_bytes(
            struct.pack("<4sII", b"glTF", 2, tot11)
            + struct.pack("<II", len(j11_b), 0x4E4F534A) + j11_b
            + struct.pack("<II", len(bin_g), 0x004E4942) + bin_g
        )
        r_v11_ok = audit_single_deliverable(
            root, "VO09", "pl_v11_ok.glb", budget,
            strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True,
            strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True, strict_v10=True, strict_v11=True,
        )
        assert r_v11_ok.status == "PASS" and r_v11_ok.metrics.get("pbr_v11_ready") is True and r_v11_ok.metrics.get("pbr_v10_ready") is True, f"GLB v11 phải PASS cả v10 & v11: {r_v11_ok.errors}"

        # 50. GLB chỉ đạt v10.0.0 phải FAIL dưới --strict-v11
        r_v10_under_v11 = audit_single_deliverable(
            root, "VO09", "dom_v10_ok.glb", budget,
            strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True,
            strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True, strict_v10=True, strict_v11=True,
        )
        assert r_v10_under_v11.status == "FAIL", "GLB chỉ đạt v10 phải FAIL dưới --strict-v11"

        # 51. Module JS (ESM) & JSON Post-Launch v11.0.0 PASS vs v10 FAIL dưới --strict-v11
        js_v11 = root / "mod_v11.js"
        js_v11.write_text(
            chr(10).join(
                ["const VERSION = '11.0.0';", "const RELEASE = 'rc-steam-1.1-v11';"]
                + [f"// line {i}" for i in range(20)]
                + ["function runPostLaunchSelfCheck() { return true; }", "export { VERSION, RELEASE, runPostLaunchSelfCheck };"]
            ),
            encoding="utf-8",
        )
        r_js11 = audit_single_deliverable(
            root, "VO26", "mod_v11.js", budget,
            strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True, strict_v10=True, strict_v11=True,
        )
        assert r_js11.status == "PASS" and r_js11.metrics.get("post_launch_v11_ready") is True, f"JS v11 ESM phải PASS: {r_js11.errors}"
        r_js10_under_v11 = audit_single_deliverable(root, "VO26", "mod_v10.js", budget, strict_v11=True)
        assert r_js10_under_v11.status == "FAIL", "JS v10 thiếu dấu v11 phải FAIL dưới --strict-v11"

        (root / "spec_v11.json").write_text(
            '{"schema_version":"11.0.0","phase":"phase_11_post_launch_v11","release_candidate":"rc-steam-1.1-v11","release_tier":"post-launch-v11","v4_masterwork_socket_and_bounds_registry":{},"v11_post_launch":{}}',
            encoding="utf-8",
        )
        r_json11 = audit_single_deliverable(
            root, "VO12", "spec_v11.json", budget,
            strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True, strict_v10=True, strict_v11=True,
        )
        assert r_json11.status == "PASS" and r_json11.metrics.get("v11_post_launch_ready") is True, f"JSON v11 phải PASS: {r_json11.errors}"
        r_json10_under_v11 = audit_single_deliverable(root, "VO12", "spec_v10.json", budget, strict_v11=True)
        assert r_json10_under_v11.status == "FAIL", "JSON v10 thiếu dấu v11 phải FAIL dưới --strict-v11"

        # 52. Kiểm định trạng thái 00_STATE Pha 11 Post-Launch Zero-Overlap
        (root / "00_STATE" / "results" / "VO09_v11_result.json").write_text('{"task_id":"VO09","schema_version":"11.0.0"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO09_v11.lock.json").write_text('{"task_id":"VO09"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO09_v11.released.json").write_text('{"task_id":"VO09"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO30_v11.lock.json").write_text('{"task_id":"VO30"}', encoding="utf-8")
        st11 = audit_state_records(root, ["VO09", "VO30"])
        assert st11["phase11_v11_results_present"] == ["VO09"], f"Phase 11 result mismatch: {st11}"
        assert st11["phase11_active_unreleased_locks"] == ["VO30"], f"Phase 11 active lock mismatch: {st11}"
        assert st11["phase11_completion_pct"] == 50.0, f"Phase 11 pct mismatch: {st11}"

        # 53. GLB Definitive Edition v12.0.0 (dual extras + schema 12.0.0 + definitive-edition-v12 + rc-steam-1.2-v12 + 512px HD + >=8 sockets) PASS --strict-pbr..--strict-v12
        g12 = json.loads(json.dumps(g11))
        g12["nodes"].append({"name": "Socket_Mod_AccessorySlot", "translation": [0.0, 0.6, 0.0]})
        g12["scenes"][0]["nodes"].append(len(g12["nodes"]) - 1)
        g12["extras"] = {
            "schema_version": "12.0.0",
            "phase": "phase_12_definitive_edition_v12",
            "release_candidate": "rc-steam-1.2-v12",
            "release_tier": "definitive-edition-v12",
            "definitive_edition_v12_ready": True,
            "coop_2p_team_tint_ready": True,
        }
        g12["asset"]["extras"] = {
            "schema_version": "12.0.0",
            "phase": "phase_12_definitive_edition_v12",
            "release_candidate": "rc-steam-1.2-v12",
            "release_tier": "definitive-edition-v12",
            "definitive_edition_v12_ready": True,
        }
        j12_b = json.dumps(g12, separators=(",", ":")).encode("utf-8")
        while len(j12_b) % 4 != 0:
            j12_b += b" "
        tot12 = 12 + 8 + len(j12_b) + 8 + len(bin_g)
        (root / "de_v12_ok.glb").write_bytes(
            struct.pack("<4sII", b"glTF", 2, tot12)
            + struct.pack("<II", len(j12_b), 0x4E4F534A) + j12_b
            + struct.pack("<II", len(bin_g), 0x004E4942) + bin_g
        )
        r_v12_ok = audit_single_deliverable(
            root, "VO20", "de_v12_ok.glb", budget,
            strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True,
            strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True,
            strict_v10=True, strict_v11=True, strict_v12=True,
        )
        assert r_v12_ok.status == "PASS" and r_v12_ok.metrics.get("pbr_v12_ready") is True and r_v12_ok.metrics.get("pbr_v11_ready") is True, f"GLB v12 phải PASS cả v11 & v12: {r_v12_ok.errors}"

        # 54. GLB chỉ đạt v11.0.0 phải FAIL dưới --strict-v12
        r_v11_under_v12 = audit_single_deliverable(
            root, "VO20", "pl_v11_ok.glb", budget,
            strict_pbr=True, strict_v3=True, strict_v4=True, strict_v5=True,
            strict_v6=True, strict_v7=True, strict_v8=True, strict_v9=True,
            strict_v10=True, strict_v11=True, strict_v12=True,
        )
        assert r_v11_under_v12.status == "FAIL", "GLB chỉ đạt v11 phải FAIL dưới --strict-v12"

        # 55. Module JS (ESM) & JSON Definitive Edition v12.0.0 PASS vs v11 FAIL dưới --strict-v12
        js_v12 = root / "mod_v12.js"
        js_v12.write_text(
            chr(10).join(
                ["const VERSION = '12.0.0';", "const RELEASE = 'rc-steam-1.2-v12';"]
                + [f"// line {i}" for i in range(20)]
                + ["function runDefinitiveEditionSelfCheck() { return true; }", "export { VERSION, RELEASE, runDefinitiveEditionSelfCheck };"]
            ),
            encoding="utf-8",
        )
        r_js12 = audit_single_deliverable(
            root, "VO26", "mod_v12.js", budget,
            strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True,
            strict_v9=True, strict_v10=True, strict_v11=True, strict_v12=True,
        )
        assert r_js12.status == "PASS" and r_js12.metrics.get("definitive_edition_v12_ready") is True, f"JS v12 ESM phải PASS: {r_js12.errors}"
        r_js11_under_v12 = audit_single_deliverable(root, "VO26", "mod_v11.js", budget, strict_v12=True)
        assert r_js11_under_v12.status == "FAIL", "JS v11 thiếu dấu v12 phải FAIL dưới --strict-v12"

        (root / "spec_v12.json").write_text(
            '{"schema_version":"12.0.0","phase":"phase_12_definitive_edition_v12","release_candidate":"definitive-edition-v12","release_tier":"rc-steam-1.2-v12","v4_masterwork_socket_and_bounds_registry":{},"v12_definitive_edition":{}}',
            encoding="utf-8",
        )
        r_json12 = audit_single_deliverable(
            root, "VO22", "spec_v12.json", budget,
            strict_v5=True, strict_v6=True, strict_v7=True, strict_v8=True,
            strict_v9=True, strict_v10=True, strict_v11=True, strict_v12=True,
        )
        assert r_json12.status == "PASS" and r_json12.metrics.get("v12_definitive_edition_ready") is True, f"JSON v12 phải PASS: {r_json12.errors}"
        r_json11_under_v12 = audit_single_deliverable(root, "VO22", "spec_v11.json", budget, strict_v12=True)
        assert r_json11_under_v12.status == "FAIL", "JSON v11 thiếu dấu v12 phải FAIL dưới --strict-v12"

        # 56. Kiểm định trạng thái 00_STATE Pha 12 Definitive Edition Zero-Overlap
        (root / "00_STATE" / "results" / "VO20_v12_result.json").write_text('{"task_id":"VO20","schema_version":"12.0.0"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO20_v12.lock.json").write_text('{"task_id":"VO20"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO20_v12.released.json").write_text('{"task_id":"VO20"}', encoding="utf-8")
        (root / "00_STATE" / "locks" / "REFINE_VO30_v12.lock.json").write_text('{"task_id":"VO30"}', encoding="utf-8")
        st12 = audit_state_records(root, ["VO20", "VO30"])
        assert st12["phase12_v12_results_present"] == ["VO20"], f"Phase 12 result mismatch: {st12}"
        assert st12["phase12_active_unreleased_locks"] == ["VO30"], f"Phase 12 active lock mismatch: {st12}"
        assert st12["phase12_completion_pct"] == 50.0, f"Phase 12 pct mismatch: {st12}"

    print("[SELF-TEST PASS] Tất cả 56/56 ca kiểm thử Definitive Edition v12.0.0 (GLB/PBR v2..v12/DualExtras/TexHD512/Sockets>=8/JSv12-ESM/JSONv12/Pivot/NaN/JPEG/PNG/SVG/StateP1-P12) đều đạt 100%.")
    return 0

def main() -> int:
    parser = argparse.ArgumentParser(
        description="Bộ kiểm định tự động 30 asset & module nhóm VO (VO01..VO30) — Sử Việt Kiến Quốc: Âu Lạc"
    )
    parser.add_argument("--project-root", type=Path, default=None, help="Đường dẫn thư mục gốc dự án")
    parser.add_argument("--tasks", default="", help="Lọc danh sách task (vd: VO01,VO16,VO26)")
    parser.add_argument("--strict-pbr", action="store_true", help="Báo FAIL nếu GLB chưa có texture PBR v2.0.0")
    parser.add_argument("--strict-v3", action="store_true", help="Báo FAIL nếu GLB chưa đạt chuẩn Masterwork/Tactical PBR v3.0.0")
    parser.add_argument("--strict-v4", action="store_true", help="Báo FAIL nếu GLB/JSON chưa đạt chuẩn Masterwork Integration v4.0.0")
    parser.add_argument("--strict-v5", action="store_true", help="Báo FAIL nếu GLB/JS/JSON chưa đạt chuẩn Gold Master v5.0.0")
    parser.add_argument("--strict-v6", action="store_true", help="Báo FAIL nếu GLB/JS/JSON chưa đạt chuẩn Release Candidate v6.0.0")
    parser.add_argument("--strict-v7", action="store_true", help="Báo FAIL nếu GLB/JS/JSON chưa đạt chuẩn Painterly Master v7.0.0")
    parser.add_argument("--strict-v8", action="store_true", help="Báo FAIL nếu GLB/JS/JSON chưa đạt chuẩn Steam 1.0 Final v8.0.0")
    parser.add_argument("--strict-v9", action="store_true", help="Báo FAIL nếu GLB/JS/JSON chưa đạt chuẩn Launch Polish v9.0.0")
    parser.add_argument("--strict-v10", action="store_true", help="Báo FAIL nếu GLB/JS/JSON chưa đạt chuẩn Day-One Master v10.0.0")
    parser.add_argument("--strict-v11", action="store_true", help="Báo FAIL nếu GLB/JS/JSON chưa đạt chuẩn Post-Launch v11.0.0")
    parser.add_argument("--strict-v12", action="store_true", help="Báo FAIL nếu GLB/JS/JSON chưa đạt chuẩn Definitive Edition v12.0.0")
    parser.add_argument("--require-all", action="store_true", help="Trả mã lỗi 1 nếu thiếu bất kỳ tệp đầu ra nào")
    parser.add_argument("--no-write", action="store_true", help="Chỉ in kết quả ra màn hình, không ghi tệp báo cáo")
    parser.add_argument("--json-out", type=Path, default=None, help="Đường dẫn tùy chọn xuất báo cáo JSON")
    parser.add_argument("--md-out", type=Path, default=None, help="Đường dẫn tùy chọn xuất báo cáo Markdown")
    parser.add_argument("--self-test", action="store_true", help="Chạy bộ tự kiểm thử nội bộ")
    args = parser.parse_args()

    if args.self_test:
        return run_self_test()

    root = args.project_root.resolve() if args.project_root else find_project_root(Path(__file__).resolve().parent)
    if root is None:
        print("[ERROR] Không tìm thấy thư mục gốc dự án (thiếu 00_STATE/TASK_BOARD.json). Hãy dùng --project-root.", file=sys.stderr)
        return 2

    task_filter = [x.strip() for x in args.tasks.split(",") if x.strip()] if args.tasks else None
    code, report = run_audit(
        project_root=root,
        task_filter=task_filter,
        strict_pbr=args.strict_pbr,
        strict_v3=args.strict_v3,
        strict_v4=args.strict_v4,
        strict_v5=args.strict_v5,
        strict_v6=args.strict_v6,
        strict_v7=args.strict_v7,
        strict_v8=args.strict_v8,
        strict_v9=args.strict_v9,
        strict_v10=args.strict_v10,
        strict_v11=args.strict_v11,
        strict_v12=args.strict_v12,
        require_all=args.require_all,
        write_reports=not args.no_write,
        json_out=args.json_out,
        md_out=args.md_out,
    )

    s = report["summary"]
    print(
        f"[VO30 QA] Tasks: {s['total_tasks']} | Files: {s['total_files']} | "
        f"PASS: {s['passed']} | WARN: {s['warnings']} | FAIL: {s['failed']} | MISSING: {s['missing']} | "
        f"GLB PBR v2: {s['glb_pbr_v2_ready']}/{s['glb_total']} | v3: {s.get('glb_pbr_v3_ready', 0)}/{s['glb_total']} | v4: {s.get('glb_pbr_v4_ready', 0)}/{s['glb_total']} | v5: {s.get('glb_pbr_v5_ready', 0)}/{s['glb_total']} | v6: {s.get('glb_pbr_v6_ready', 0)}/{s['glb_total']} | v7: {s.get('glb_pbr_v7_ready', 0)}/{s['glb_total']} | v8: {s.get('glb_pbr_v8_ready', 0)}/{s['glb_total']} | v9: {s.get('glb_pbr_v9_ready', 0)}/{s['glb_total']} | v10: {s.get('glb_pbr_v10_ready', 0)}/{s['glb_total']} | v11: {s.get('glb_pbr_v11_ready', 0)}/{s['glb_total']} | v12: {s.get('glb_pbr_v12_ready', 0)}/{s['glb_total']}"
    )
    return code


if __name__ == "__main__":
    raise SystemExit(main())
