#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
================================================================================
qa_units_ui_audit_pack.py — Bộ Kiểm Định Tự Động 30 Asset & Module Nhóm VO
================================================================================
Dự án: Sử Việt Kiến Quốc — Chương I: Âu Lạc (SU_VIET_KIEN_QUOC_AULAC)
Nhiệm vụ: VO30 (UI_CODE_PACKAGING) | Tài khoản phụ trách: phiet.veo01@gmail.com

Chức năng kiểm định tự động toàn diện cho nhóm VO01..VO30 (không cần thư viện ngoài):
  1. Mô hình 3D nhị phân glTF 2.0 (.glb):
     - Xác thực header magic 'glTF', version == 2, kích thước chunk JSON/BIN.
     - Giải mã trực tiếp bufferView/accessor và ma trận biến đổi cây node (T*R*S / matrix).
     - Kiểm tra pivot tâm đáy (0.0, min_y = 0.0, 0.0), 0 giá trị NaN/Inf trên mọi thuộc tính.
     - Kiểm tra ngân sách đa giác (250–1200 tris), draw calls (<= 3), dung lượng (<= 0.6 MB).
     - Kiểm tra độ sẵn sàng Stylized PBR v2.0.0 (normal mượt, texture nhúng <= 512px) để phục vụ Pha 2.
  2. Ảnh kiểm định đa góc (.jpg):
     - Kiểm tra định dạng JPEG chuẩn (cấm PNG/WebP), kích thước cạnh lớn nhất <= 1600px.
  3. Mã nguồn JavaScript (.js — VO26..VO29):
     - Kiểm tra UTF-8 sạch (0 ký tự \ufffd), không chứa TODO/placeholder.
     - Kiểm tra cú pháp bằng `node --check` (nếu có Node.js) kết hợp bộ phân tích từ vựng
       và cân bằng ngoặc/chuỗi/comment thuần Python.
  4. Dữ liệu JSON (.json — VO12, VO22, VO23, VO24) & Đặc tả Markdown (.md — VO25):
     - Kiểm tra UTF-8 sạch, cú pháp JSON hợp lệ, số lượng icon SVG (>= 16), thành tựu Steam (>= 15).
  5. Trạng thái Zero-Overlap Create-Only (`00_STATE/results/` & `00_STATE/locks/`):
     - Đối chiếu tệp `VOxx_result.json` và tình trạng khóa `VOxx.lock.json` / `VOxx.released.json`.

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

SCHEMA_VERSION = "2.0.0"

DEFAULT_UNIT_BUDGET = {
    "tris_min": 250,
    "tris_max": 1200,
    "max_draw_calls": 3,
    "max_mb": 0.6,
    "max_texture_px": 512,
    "max_qa_image_px": 1600,
    "pivot_y_tolerance": 0.005,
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
    has_normals = False
    has_uvs = False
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

            # Kiểm tra NaN/Inf cho các thuộc tính float khác
            for attr_name in ("NORMAL", "TEXCOORD_0", "COLOR_0", "TANGENT"):
                if attr_name in attrs:
                    if attr_name == "NORMAL":
                        has_normals = True
                    if attr_name == "TEXCOORD_0":
                        has_uvs = True
                    try:
                        _, n_nan_a = decode_accessor(gltf, bin_data, int(attrs[attr_name]))
                        nan_inf_total += n_nan_a
                    except Exception as exc:
                        result.errors.append(f"Lỗi đọc {attr_name}: {exc}")

            # Đếm số tam giác
            mode = int(prim.get("mode", 4))  # 4 = TRIANGLES
            if "indices" in prim:
                idx_acc = gltf["accessors"][int(prim["indices"])]
                idx_count = int(idx_acc.get("count", 0))
                if mode == 4:
                    total_tris += idx_count // 3
                elif mode in (5, 6):
                    total_tris += max(0, idx_count - 2)
            else:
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

    # Đánh giá mức độ sẵn sàng Stylized PBR v2.0.0 (Pha 2)
    pbr_v2_ready = bool(images) and has_normals and has_uvs
    if not pbr_v2_ready:
        msg = "Chưa có bộ texture PBR nhúng + UV/Normal v2.0.0 (ứng viên nâng cấp Stylized PBR Pha 2)."
        if strict_pbr:
            result.errors.append(msg)
        else:
            result.warnings.append(msg)

    result.metrics = {
        "gltf_version": version,
        "size_kb": size_kb,
        "triangles": total_tris,
        "vertices": total_verts,
        "draw_calls": draw_calls,
        "nan_inf_count": nan_inf_total,
        "bounds_min_m": [round(min_x, 4), round(min_y, 4), round(min_z, 4)] if math.isfinite(min_y) else None,
        "bounds_max_m": [round(max_x, 4), round(max_y, 4), round(max_z, 4)] if math.isfinite(max_y) else None,
        "nodes": node_names,
        "embedded_textures": len(images),
        "texture_dims": texture_dims,
        "has_normals": has_normals,
        "has_uvs": has_uvs,
        "pbr_v2_ready": pbr_v2_ready,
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


def audit_js(file_path: Path, result: FileAuditResult) -> None:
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
            err_msg = (proc.stderr or proc.stdout).strip().splitlines()[:4]
            result.errors.append("Lỗi cú pháp JS (node --check): " + " | ".join(err_msg))
    else:
        bal_errs = js_pure_python_balance_check(text)
        result.errors.extend(bal_errs)

    if len(lines) < 20:
        result.warnings.append(f"Module JS có số dòng khá ngắn ({len(lines)} dòng).")

    has_export_or_global = bool(
        re.search(r"\b(window\.SVKQ\w*|export\s+(default|const|class|function)|module\.exports)\b", text)
    )
    if not has_export_or_global:
        result.warnings.append("Chưa thấy khai báo export hoặc gắn namespace `window.SVKQ*`.")

    result.metrics = {
        "lines": len(lines),
        "chars": len(text),
        "node_check_used": node_check_used,
        "has_export_or_global": has_export_or_global,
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


def audit_json(file_path: Path, result: FileAuditResult) -> None:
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
        "malformed_results": [],
    }

    for tid in task_ids:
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
        audit_glb(fp, res, budget=budget, strict_pbr=strict_pbr)
    elif ext in (".jpg", ".jpeg", ".png"):
        audit_qa_image(fp, res, max_px=int(budget.get("max_qa_image_px", 1600)))
    elif ext in (".js", ".mjs"):
        audit_js(fp, res)
    elif ext == ".json":
        audit_json(fp, res)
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
        f"- **GLB đạt chuẩn Stylized PBR v2.0:** `{s['glb_pbr_v2_ready']} / {s['glb_total']}`",
        "",
        "## Bảng Chi Tiết Từng Sản Phẩm",
        "",
        "| Task | Tệp đầu ra | Trạng thái | Chỉ số chính | Ghi chú / Lỗi |",
        "| :--- | :--- | :---: | :--- | :--- |",
    ]

    for item in report["files"]:
        m = item["metrics"]
        if item["file_type"] == ".glb" and item["exists"]:
            metric_str = (
                f"{m.get('triangles', '?')} tris, {m.get('draw_calls', '?')} dc, "
                f"{m.get('size_kb', '?')} KB, tex={m.get('embedded_textures', 0)}"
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
            f"- **Có `VOxx_result.json`:** `{len(st.get('results_present', []))}` task",
            f"- **Chưa có `VOxx_result.json`:** `{', '.join(st.get('results_missing', [])) or 'Không có'}`",
            f"- **Khóa chưa nhả (`.lock.json` chưa có `.released.json`):** `{', '.join(st.get('active_unreleased_locks', [])) or 'Không có'}`",
            f"- **Tệp result lỗi JSON/UTF-8:** `{len(st.get('malformed_results', []))}`",
        ])

    return "\n".join(lines) + "\n"


def run_audit(
    project_root: Path,
    task_filter: Optional[List[str]] = None,
    strict_pbr: bool = False,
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
                audit_single_deliverable(project_root, tid, rel, budget=budget, strict_pbr=strict_pbr)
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
    }

    state_audit = audit_state_records(project_root, [t["task_id"] for t in tasks])

    report = {
        "schema_version": SCHEMA_VERSION,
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

def _build_minimal_test_glb(min_y: float = 0.0, tris: int = 300, inject_nan: bool = False) -> bytes:
    """Tạo file GLB tổng hợp tối thiểu để kiểm thử bộ giải mã & quy tắc QA."""
    verts: List[Tuple[float, float, float]] = []
    norms: List[Tuple[float, float, float]] = []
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
        norms.extend([(0.0, 1.0, 0.0), (0.0, 1.0, 0.0), (0.0, 1.0, 0.0)])
        indices.extend([base, base + 1, base + 2])

    pos_bytes = b"".join(struct.pack("<fff", *v) for v in verts)
    nrm_bytes = b"".join(struct.pack("<fff", *n) for n in norms)
    idx_bytes = b"".join(struct.pack("<H", ix) for ix in indices)

    def pad4(b: bytes) -> bytes:
        rem = len(b) % 4
        return b + (b"\x00" * (4 - rem) if rem else b"")

    pos_bytes = pad4(pos_bytes)
    nrm_bytes = pad4(nrm_bytes)
    idx_bytes = pad4(idx_bytes)
    bin_blob = pos_bytes + nrm_bytes + idx_bytes

    gltf = {
        "asset": {"version": "2.0", "generator": "qa_self_test"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": "TestUnit", "mesh": 0}],
        "meshes": [{
            "name": "TestMesh",
            "primitives": [{
                "attributes": {"POSITION": 0, "NORMAL": 1},
                "indices": 2,
                "mode": 4,
            }],
        }],
        "buffers": [{"byteLength": len(bin_blob)}],
        "bufferViews": [
            {"buffer": 0, "byteOffset": 0, "byteLength": len(pos_bytes)},
            {"buffer": 0, "byteOffset": len(pos_bytes), "byteLength": len(nrm_bytes)},
            {"buffer": 0, "byteOffset": len(pos_bytes) + len(nrm_bytes), "byteLength": len(idx_bytes)},
        ],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": len(verts), "type": "VEC3"},
            {"bufferView": 1, "componentType": 5126, "count": len(norms), "type": "VEC3"},
            {"bufferView": 2, "componentType": 5123, "count": len(indices), "type": "SCALAR"},
        ],
    }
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
    with tempfile.TemporaryDirectory(prefix="vo30_qa_selftest_") as td:
        root = Path(td)
        budget = dict(DEFAULT_UNIT_BUDGET)

        # 1. GLB hợp lệ (WARN do chưa nhúng texture PBR v2, 0 error)
        p_ok = root / "ok.glb"
        p_ok.write_bytes(_build_minimal_test_glb(min_y=0.0, tris=300, inject_nan=False))
        r_ok = audit_single_deliverable(root, "TEST", "ok.glb", budget)
        assert not r_ok.errors and r_ok.metrics["triangles"] == 300, f"GLB OK failed: {r_ok.errors}"

        # 2. GLB lỗi pivot + NaN
        p_bad = root / "bad.glb"
        p_bad.write_bytes(_build_minimal_test_glb(min_y=0.25, tris=100, inject_nan=True))
        r_bad = audit_single_deliverable(root, "TEST", "bad.glb", budget)
        assert len(r_bad.errors) >= 3, f"GLB BAD should catch pivot/tris/NaN: {r_bad.errors}"

        # 3. JPEG hợp lệ (SOF0 1600x900) vs PNG bị từ chối
        p_jpg = root / "qa.jpg"
        sof0 = b"\xff\xc0" + struct.pack(">HBHH", 11, 8, 900, 1600) + b"\x03\x01\x11\x00"
        p_jpg.write_bytes(b"\xff\xd8" + sof0 + b"\xff\xd9")
        r_jpg = audit_single_deliverable(root, "TEST", "qa.jpg", budget)
        assert r_jpg.status == "PASS" and r_jpg.metrics["width_px"] == 1600, f"JPG OK failed: {r_jpg}"

        p_png_as_jpg = root / "fake.jpg"
        p_png_as_jpg.write_bytes(b"\x89PNG\r\n\x1a\n" + b"\x00" * 8 + struct.pack(">II", 800, 600))
        r_png = audit_single_deliverable(root, "TEST", "fake.jpg", budget)
        assert r_png.status == "FAIL", "PNG giả dạng JPG phải FAIL"

        # 4. JS hợp lệ vs JS lỗi ngoặc
        p_js_ok = root / "mod.js"
        p_js_ok.write_text(
            "window.SVKQ_TEST = (function() {\n  let x = 0;\n" + "  x += 1;\n" * 20 + "  return { x };\n})();\n",
            encoding="utf-8",
        )
        r_js_ok = audit_single_deliverable(root, "TEST", "mod.js", budget)
        assert r_js_ok.status == "PASS", f"JS OK failed: {r_js_ok.errors}"

        p_js_bad = root / "broken.js"
        p_js_bad.write_text("function oops() { return (1 + 2; }\n", encoding="utf-8")
        r_js_bad = audit_single_deliverable(root, "TEST", "broken.js", budget)
        assert r_js_bad.status == "FAIL", "JS lỗi cú pháp phải FAIL"

        # 5. JSON SVG 16 icon
        p_svg = root / "ui_icons_test_svg.json"
        p_svg.write_text(
            json.dumps({"icons": [{"id": f"i{k}", "svg": "<svg viewBox='0 0 32 32'></svg>"} for k in range(16)]}),
            encoding="utf-8",
        )
        r_svg = audit_single_deliverable(root, "TEST", "ui_icons_test_svg.json", budget)
        assert r_svg.status == "PASS" and r_svg.metrics["svg_icon_count"] == 16, f"SVG JSON failed: {r_svg}"

    print("[SELF-TEST PASS] Tất cả 7 ca kiểm thử (GLB/Pivot/NaN/JPEG/PNG/JS/JSON-SVG) đều đạt 100%.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Bộ kiểm định tự động 30 asset & module nhóm VO (VO01..VO30) — Sử Việt Kiến Quốc: Âu Lạc"
    )
    parser.add_argument("--project-root", type=Path, default=None, help="Đường dẫn thư mục gốc dự án")
    parser.add_argument("--tasks", default="", help="Lọc danh sách task (vd: VO01,VO16,VO26)")
    parser.add_argument("--strict-pbr", action="store_true", help="Báo FAIL nếu GLB chưa có texture PBR v2.0.0")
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
        require_all=args.require_all,
        write_reports=not args.no_write,
        json_out=args.json_out,
        md_out=args.md_out,
    )

    s = report["summary"]
    print(
        f"[VO30 QA] Tasks: {s['total_tasks']} | Files: {s['total_files']} | "
        f"PASS: {s['passed']} | WARN: {s['warnings']} | FAIL: {s['failed']} | MISSING: {s['missing']} | "
        f"GLB PBR v2: {s['glb_pbr_v2_ready']}/{s['glb_total']}"
    )
    return code


if __name__ == "__main__":
    raise SystemExit(main())
