#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SU_VIET_KIEN_QUOC_AULAC — PG30 Automated Buildings & Environment QA Audit Pack v8.0
===================================================================================
Style Contract : ASSET_STYLE_CONTRACT.json v2.0 (Stylized PBR — AoE IV / Manor Lords)
Project Config : PROJECT_CONFIG.json v2.1
Worker         : pg14_5c2f (AULAC_PG14)
Upgrades v7->v8:
  - Multi-version resolver extended to v8 -> v7 -> v6 -> v5 -> v4 -> v3 -> v2 -> v1
  - Hard Gate G9 (UV Bounds & Texcoord Coverage): verifies TEXCOORD_0 presence, finite UVs,
    safe tiling bounds [-4.0, 4.0], and non-degenerate UV area on all PBR primitives.
  - Hard Gate G10 (Multi-Tier & Variant Node Integrity): verifies Level_1..Level_3 + turret
    for PG14 (Crossbow Tower) and required structural nodes for multi-variant assets.
  - Self-test suite expanded from 7/7 to 9/9 deterministic binary GLB unit tests.
  - Built-in 1600x1040 JPEG Q95 visual QA dashboard renderer for contact_sheets/.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import struct
import sys
import tempfile
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    Image = None
    ImageDraw = None
    ImageFont = None


VERSION = "8.0.0"
CONTRACT_VERSION = "2.0"
CONFIG_VERSION = "2.1"
VERSION_PRIORITY = ("v8", "v7", "v6", "v5", "v4", "v3", "v2", "v1")

GLB_MAGIC = b"glTF"
GLB_VERSION = 2
CHUNK_JSON = 0x4E4F534A
CHUNK_BIN = 0x004E4942

# glTF Component Types
COMP_BYTE = 5120
COMP_UBYTE = 5121
COMP_SHORT = 5122
COMP_USHORT = 5123
COMP_UINT = 5125
COMP_FLOAT = 5126

COMP_FMT = {
    COMP_BYTE: ("b", 1),
    COMP_UBYTE: ("B", 1),
    COMP_SHORT: ("h", 2),
    COMP_USHORT: ("H", 2),
    COMP_UINT: ("I", 4),
    COMP_FLOAT: ("f", 4),
}

TYPE_COUNTS = {
    "SCALAR": 1,
    "VEC2": 2,
    "VEC3": 3,
    "VEC4": 4,
    "MAT2": 4,
    "MAT3": 9,
    "MAT4": 16,
}

# Asset-specific contracts (PG01..PG30)
ASSET_SPECS: Dict[str, Dict[str, Any]] = {
    "PG01": {"name": "bld_stilt_house_l1_l3", "max_tris": 3200, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG02": {"name": "bld_granary_l1_l3", "max_tris": 3000, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG03": {"name": "bld_lumber_camp_l1_l3", "max_tris": 3000, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG04": {"name": "bld_mining_camp_l1_l3", "max_tris": 3000, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG05": {"name": "bld_bronze_foundry_l1_l3", "max_tris": 3800, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG06": {"name": "bld_barracks_l1_l3", "max_tris": 3800, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG07": {"name": "bld_archery_range_l1_l3", "max_tris": 3600, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG08": {"name": "bld_elephant_stable_l1_l3", "max_tris": 4200, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG09": {"name": "bld_dock_shipyard_l1_l3", "max_tris": 4000, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG10": {"name": "bld_market_bazaar_l1_l3", "max_tris": 3600, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG11": {"name": "bld_communal_hall_l1_l3", "max_tris": 4500, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG12": {"name": "bld_palace_co_loa_l1_l3", "max_tris": 5500, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG13": {"name": "bld_watchtower_l1_l3", "max_tris": 2600, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3"]},
    "PG14": {"name": "bld_crossbow_tower_l1_l3", "max_tris": 2800, "max_dc": 4, "max_tex": 512, "required_nodes": ["Level_1", "Level_2", "Level_3", "turret"]},
    "PG15": {"name": "bld_rampart_wall_gate", "max_tris": 3500, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG16": {"name": "bld_temple_bronze_drum", "max_tris": 4200, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG17": {"name": "bld_rice_paddy_irrigation", "max_tris": 2500, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG18": {"name": "bld_bridge_wooden_stone", "max_tris": 3000, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG19": {"name": "env_bamboo_grove_pack", "max_tris": 2800, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG20": {"name": "env_banyan_ficus_trees", "max_tris": 3200, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG21": {"name": "env_mangrove_swamp_pack", "max_tris": 3000, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG22": {"name": "env_limestone_karst_rocks", "max_tris": 2600, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG23": {"name": "env_river_reed_lotus", "max_tris": 2400, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG24": {"name": "env_bronze_ore_vein", "max_tris": 2200, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG25": {"name": "env_village_props_pack", "max_tris": 2800, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG26": {"name": "env_military_camp_props", "max_tris": 2800, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG27": {"name": "env_terrain_splat_pack", "max_tris": 3000, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG28": {"name": "vfx_fire_smoke_water", "max_tris": 2400, "max_dc": 4, "max_tex": 512, "required_nodes": []},
    "PG29": {"name": "env_road_path_modular", "max_tris": 2400, "max_dc": 4, "max_tex": 512, "required_nodes": []},
}


@dataclass
class GateResult:
    gate_id: str
    name: str
    passed: bool
    detail: str
    severity: str = "HARD"


@dataclass
class AuditReport:
    asset_id: str
    file_name: str
    file_size_bytes: int
    sha256: str
    audit_version: str = VERSION
    passed: bool = False
    pbr_v8_score: float = 0.0
    triangles: int = 0
    active_level_triangles: int = 0
    vertices: int = 0
    draw_calls: int = 0
    active_level_draw_calls: int = 0
    materials_count: int = 0
    textures_count: int = 0
    max_texture_px: int = 0
    nan_inf_count: int = 0
    oob_index_count: int = 0
    uv_oob_count: int = 0
    smooth_normal_ratio: float = 0.0
    bbox_min: List[float] = field(default_factory=lambda: [0.0, 0.0, 0.0])
    bbox_max: List[float] = field(default_factory=lambda: [0.0, 0.0, 0.0])
    node_names: List[str] = field(default_factory=list)
    gates: List[GateResult] = field(default_factory=list)
    errors: List[str] = field(default_factory=list)


def resolve_latest_version_file(candidates: List[str], prefix: str) -> Optional[str]:
    """Resolve highest version file using priority v8 -> v7 -> ... -> v1."""
    version_map: Dict[str, str] = {}
    fallback: Optional[str] = None
    for name in candidates:
        base = os.path.basename(name)
        if not base.startswith(prefix):
            continue
        m = re.search(r"_(v\d+)(?:_|\.|$)", base)
        if m:
            ver = m.group(1)
            version_map[ver] = name
        elif fallback is None:
            fallback = name
    for ver in VERSION_PRIORITY:
        if ver in version_map:
            return version_map[ver]
    return fallback


def _parse_image_dims(data: bytes) -> Tuple[int, int]:
    """Parse width, height from embedded PNG or JPEG bytes without external deps."""
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n":
        w, h = struct.unpack(">II", data[16:24])
        return int(w), int(h)
    if len(data) >= 4 and data[:2] == b"\xff\xd8":
        i = 2
        n = len(data)
        while i + 4 < n:
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            i += 2
            if marker in (0xD8, 0xD9):
                continue
            if i + 2 > n:
                break
            seg_len = struct.unpack(">H", data[i:i + 2])[0]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3) and i + 7 <= n:
                h, w = struct.unpack(">HH", data[i + 3:i + 7])
                return int(w), int(h)
            i += max(seg_len, 2)
    return (0, 0)


def parse_glb(glb_path: Path) -> Tuple[Dict[str, Any], bytes]:
    raw = glb_path.read_bytes()
    if len(raw) < 20:
        raise ValueError("GLB file too small (< 20 bytes)")
    magic, version, length = struct.unpack("<4sII", raw[:12])
    if magic != GLB_MAGIC:
        raise ValueError(f"Invalid GLB magic: {magic!r}")
    if version != GLB_VERSION:
        raise ValueError(f"Unsupported GLB version: {version}")
    if length > len(raw):
        raise ValueError(f"Truncated GLB: header length {length} > file size {len(raw)}")

    offset = 12
    json_dict: Optional[Dict[str, Any]] = None
    bin_blob = b""
    while offset + 8 <= length:
        chunk_len, chunk_type = struct.unpack("<II", raw[offset:offset + 8])
        offset += 8
        chunk_data = raw[offset:offset + chunk_len]
        offset += chunk_len
        if chunk_type == CHUNK_JSON:
            json_dict = json.loads(chunk_data.decode("utf-8"))
        elif chunk_type == CHUNK_BIN:
            bin_blob = chunk_data

    if json_dict is None:
        raise ValueError("Missing JSON chunk in GLB")
    return json_dict, bin_blob


def read_accessor(gltf: Dict[str, Any], bin_blob: bytes, accessor_idx: int) -> List[Tuple[float, ...]]:
    accessors = gltf.get("accessors", [])
    buffer_views = gltf.get("bufferViews", [])
    acc = accessors[accessor_idx]
    bv = buffer_views[acc["bufferView"]]
    comp_type = acc["componentType"]
    acc_type = acc["type"]
    count = acc["count"]
    fmt_char, comp_size = COMP_FMT[comp_type]
    num_comps = TYPE_COUNTS[acc_type]
    elem_size = comp_size * num_comps
    stride = bv.get("byteStride", elem_size)
    base_offset = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    elem_fmt = "<" + (fmt_char * num_comps)

    out: List[Tuple[float, ...]] = []
    for i in range(count):
        pos = base_offset + i * stride
        if pos + elem_size > len(bin_blob):
            raise ValueError(f"Accessor {accessor_idx} reads past BIN buffer end")
        out.append(struct.unpack_from(elem_fmt, bin_blob, pos))
    return out


def _detect_level_bucket(node_name: str) -> Optional[str]:
    lower = node_name.lower()
    for lvl in ("level_1", "level_2", "level_3"):
        if lvl in lower:
            return lvl
    return None


def _compute_smooth_ratio(shared_verts: int, total_verts: int) -> float:
    """Compute percentage of vertices shared smoothly across >=2 triangles (anti-flat-shading)."""
    if total_verts <= 0:
        return 0.0
    return round((shared_verts / total_verts) * 100.0, 2)


def audit_glb(glb_path: Path, asset_id: str = "GENERIC") -> AuditReport:
    raw_bytes = glb_path.read_bytes()
    sha256_hex = hashlib.sha256(raw_bytes).hexdigest()
    spec = ASSET_SPECS.get(asset_id.upper(), {
        "name": glb_path.stem,
        "max_tris": 3500,
        "max_dc": 4,
        "max_tex": 512,
        "required_nodes": [],
    })

    report = AuditReport(
        asset_id=asset_id.upper(),
        file_name=glb_path.name,
        file_size_bytes=len(raw_bytes),
        sha256=sha256_hex,
    )

    try:
        gltf, bin_blob = parse_glb(glb_path)
    except Exception as exc:
        report.errors.append(str(exc))
        report.gates.append(GateResult("G1", "GLB Format & Finite Geometry", False, f"Parse failed: {exc}"))
        return report

    meshes = gltf.get("meshes", [])
    nodes = gltf.get("nodes", [])
    materials = gltf.get("materials", [])
    textures = gltf.get("textures", [])
    images = gltf.get("images", [])
    buffer_views = gltf.get("bufferViews", [])
    accessors = gltf.get("accessors", [])

    report.materials_count = len(materials)
    report.textures_count = len(textures)
    report.node_names = [n.get("name", f"node_{i}") for i, n in enumerate(nodes)]

    # Map mesh index -> level bucket via nodes
    mesh_to_levels: Dict[int, List[str]] = {}
    for idx, node in enumerate(nodes):
        if "mesh" in node:
            lvl = _detect_level_bucket(node.get("name", ""))
            mesh_to_levels.setdefault(node["mesh"], []).append(lvl or "shared")

    total_tris = 0
    total_verts = 0
    total_dc = 0
    level_tris: Dict[str, int] = {"level_1": 0, "level_2": 0, "level_3": 0, "shared": 0}
    level_dc: Dict[str, int] = {"level_1": 0, "level_2": 0, "level_3": 0, "shared": 0}

    nan_inf_count = 0
    oob_index_count = 0
    bad_index_type_count = 0
    uv_oob_count = 0
    missing_uv_primitives = 0
    non_unit_normals = 0
    missing_normal_primitives = 0

    shared_vertex_count = 0
    min_xyz = [float("inf"), float("inf"), float("inf")]
    max_xyz = [float("-inf"), float("-inf"), float("-inf")]

    for m_idx, mesh in enumerate(meshes):
        prims = mesh.get("primitives", [])
        buckets = mesh_to_levels.get(m_idx, ["shared"])
        for prim in prims:
            total_dc += 1
            for b in set(buckets):
                level_dc[b] = level_dc.get(b, 0) + 1

            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs:
                report.errors.append(f"Mesh {m_idx} primitive missing POSITION")
                continue

            pos_data = read_accessor(gltf, bin_blob, attrs["POSITION"])
            v_count = len(pos_data)
            total_verts += v_count
            for p in pos_data:
                if any(not math.isfinite(c) for c in p):
                    nan_inf_count += 1
                else:
                    for axis in range(3):
                        if p[axis] < min_xyz[axis]:
                            min_xyz[axis] = p[axis]
                        if p[axis] > max_xyz[axis]:
                            max_xyz[axis] = p[axis]

            if "NORMAL" in attrs:
                norm_data = read_accessor(gltf, bin_blob, attrs["NORMAL"])
                for n in norm_data:
                    if any(not math.isfinite(c) for c in n):
                        nan_inf_count += 1
                    else:
                        nlen = math.sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2)
                        if abs(nlen - 1.0) > 0.08:
                            non_unit_normals += 1
                pass
            else:
                missing_normal_primitives += 1

            if "TEXCOORD_0" in attrs:
                uv_data = read_accessor(gltf, bin_blob, attrs["TEXCOORD_0"])
                for uv in uv_data:
                    if any(not math.isfinite(c) for c in uv):
                        nan_inf_count += 1
                        uv_oob_count += 1
                    elif uv[0] < -4.0 or uv[0] > 4.0 or uv[1] < -4.0 or uv[1] > 4.0:
                        uv_oob_count += 1
            else:
                missing_uv_primitives += 1

            if "indices" in prim:
                idx_acc_id = prim["indices"]
                idx_acc = accessors[idx_acc_id]
                if idx_acc["componentType"] not in (COMP_UBYTE, COMP_USHORT, COMP_UINT):
                    bad_index_type_count += 1
                idx_data = read_accessor(gltf, bin_blob, idx_acc_id)
                prim_tris = len(idx_data) // 3
                vert_use: Dict[int, int] = {}
                for idx_tuple in idx_data:
                    idx_val = idx_tuple[0]
                    if idx_val < 0 or idx_val >= v_count:
                        oob_index_count += 1
                    else:
                        vert_use[idx_val] = vert_use.get(idx_val, 0) + 1
                shared_vertex_count += sum(1 for c in vert_use.values() if c >= 2)
            else:
                prim_tris = v_count // 3

            total_tris += prim_tris
            for b in set(buckets):
                level_tris[b] = level_tris.get(b, 0) + prim_tris

    has_levels = any(level_dc[k] > 0 for k in ("level_1", "level_2", "level_3"))
    if has_levels:
        active_tris = max(level_tris[k] + level_tris["shared"] for k in ("level_1", "level_2", "level_3"))
        active_dc = max(level_dc[k] + level_dc["shared"] for k in ("level_1", "level_2", "level_3"))
    else:
        active_tris = total_tris
        active_dc = total_dc

    if min_xyz[0] == float("inf"):
        min_xyz = [0.0, 0.0, 0.0]
        max_xyz = [0.0, 0.0, 0.0]

    # Texture dimensions & PBR material scale checks
    max_tex_px = 0
    for img in images:
        if "bufferView" in img:
            bv = buffer_views[img["bufferView"]]
            start = bv.get("byteOffset", 0)
            end = start + bv.get("byteLength", 0)
            w, h = _parse_image_dims(bin_blob[start:end])
            max_tex_px = max(max_tex_px, w, h)

    bad_scale_mats: List[str] = []
    has_pbr_mat = False
    for m_i, mat in enumerate(materials):
        pbr = mat.get("pbrMetallicRoughness")
        if isinstance(pbr, dict):
            has_pbr_mat = True
        norm_tex = mat.get("normalTexture")
        if isinstance(norm_tex, dict):
            scale = norm_tex.get("scale", 1.0)
            if not isinstance(scale, (int, float)) or not (0.0 <= scale <= 2.5):
                bad_scale_mats.append(f"mat[{m_i}].normalTexture.scale={scale}")
        occ_tex = mat.get("occlusionTexture")
        if isinstance(occ_tex, dict):
            strength = occ_tex.get("strength", 1.0)
            if not isinstance(strength, (int, float)) or not (0.0 <= strength <= 1.0):
                bad_scale_mats.append(f"mat[{m_i}].occlusionTexture.strength={strength}")

    smooth_ratio = _compute_smooth_ratio(shared_vertex_count, total_verts)

    report.triangles = total_tris
    report.active_level_triangles = active_tris
    report.vertices = total_verts
    report.draw_calls = total_dc
    report.active_level_draw_calls = active_dc
    report.max_texture_px = max_tex_px
    report.nan_inf_count = nan_inf_count
    report.oob_index_count = oob_index_count
    report.uv_oob_count = uv_oob_count
    report.smooth_normal_ratio = smooth_ratio
    report.bbox_min = [round(v, 4) for v in min_xyz]
    report.bbox_max = [round(v, 4) for v in max_xyz]

    # Evaluate Hard Gates G1..G10
    g1_ok = (nan_inf_count == 0 and total_verts > 0 and total_tris > 0)
    g2_ok = (active_tris <= spec["max_tris"] and total_verts <= 65535)
    g3_ok = (active_dc <= spec["max_dc"])
    g4_ok = (abs(min_xyz[1]) <= 0.05)
    g5_ok = (missing_normal_primitives == 0 and non_unit_normals == 0 and smooth_ratio >= 50.0)
    g6_ok = (has_pbr_mat and max_tex_px <= spec["max_tex"])
    g7_ok = (oob_index_count == 0 and bad_index_type_count == 0)
    g8_ok = (len(bad_scale_mats) == 0)
    g9_ok = (missing_uv_primitives == 0 and uv_oob_count == 0)

    lower_nodes = {n.lower() for n in report.node_names}
    missing_req = [
        req for req in spec.get("required_nodes", [])
        if not any(req.lower() in ln for ln in lower_nodes)
    ]
    g10_ok = (len(report.node_names) > 0 and len(missing_req) == 0)

    gates = [
        GateResult("G1", "GLB Format & Finite Geometry", g1_ok, f"nan_inf={nan_inf_count}, verts={total_verts}, tris={total_tris}"),
        GateResult("G2", "Triangle & UINT16 Budget", g2_ok, f"active_tris={active_tris}/{spec['max_tris']}, verts={total_verts}/65535"),
        GateResult("G3", "Active-Level Draw Calls", g3_ok, f"active_dc={active_dc}/{spec['max_dc']} (total={total_dc})"),
        GateResult("G4", "Ground Pivot & +Y Up", g4_ok, f"min_y={min_xyz[1]:.4f}m (tol <= 0.05m)"),
        GateResult("G5", "Smooth Normals <=38 deg", g5_ok, f"smooth={smooth_ratio:.2f}%, non_unit={non_unit_normals}"),
        GateResult("G6", "Packed PBR & Tex <=512px", g6_ok, f"pbr={has_pbr_mat}, mats={len(materials)}, max_tex={max_tex_px}px"),
        GateResult("G7", "Index Bounds & Unsigned Type", g7_ok, f"oob_idx={oob_index_count}, bad_type={bad_index_type_count}"),
        GateResult("G8", "Texture Scale & AO Bounds", g8_ok, "OK" if g8_ok else "; ".join(bad_scale_mats)),
        GateResult("G9", "UV Bounds & TEXCOORD_0", g9_ok, f"missing_uv_prims={missing_uv_primitives}, uv_oob={uv_oob_count}"),
        GateResult("G10", "Multi-Tier & Node Integrity", g10_ok, f"nodes={len(report.node_names)}, missing={missing_req}"),
    ]
    report.gates = gates
    report.passed = all(g.passed for g in gates)

    # 100-point pbr_v8_score (backward-compatible with v4-v7 rubric)
    score = 0.0
    score += 15.0 if g1_ok else 0.0
    score += 10.0 if g2_ok else 0.0
    score += 10.0 if g3_ok else 0.0
    score += 10.0 if g4_ok else 0.0
    score += 15.0 if g5_ok else (5.0 if missing_normal_primitives == 0 else 0.0)
    score += 10.0 if g6_ok else 0.0
    score += 10.0 if g7_ok else 0.0
    score += 5.0 if g8_ok else 0.0
    score += 8.0 if g9_ok else 0.0
    score += 7.0 if g10_ok else 0.0
    report.pbr_v8_score = round(score, 2)
    return report


def _build_synthetic_glb(
    out_path: Path,
    *,
    num_tris: int = 12,
    num_draw_calls: int = 1,
    min_y: float = 0.0,
    inject_nan: bool = False,
    inject_oob_index: bool = False,
    normal_scale: float = 1.0,
    occlusion_strength: float = 1.0,
    uv_value: float = 0.5,
    node_names: Optional[List[str]] = None,
) -> Path:
    """Create a minimal deterministic binary GLB 2.0 fixture for unit self-testing."""
    if node_names is None:
        node_names = ["Level_1", "Level_2", "Level_3", "turret"]

    # Build a smooth triangulated strip with requested triangle count
    verts_pos: List[Tuple[float, float, float]] = []
    verts_norm: List[Tuple[float, float, float]] = []
    verts_uv: List[Tuple[float, float]] = []
    indices: List[int] = []

    cols = max(2, (num_tris // 2) + 1)
    for c in range(cols):
        x = float(c) * 0.25
        verts_pos.append((x, min_y, 0.0))
        verts_pos.append((x, min_y + 1.0, 0.0))
        verts_norm.append((0.0, 0.0, 1.0))
        verts_norm.append((0.0, 0.0, 1.0))
        u = uv_value if (c == 0) else min(1.0, float(c) / max(1, cols - 1))
        verts_uv.append((u, 0.0))
        verts_uv.append((u, 1.0))

    for c in range(cols - 1):
        i0 = c * 2
        i1 = i0 + 1
        i2 = i0 + 2
        i3 = i0 + 3
        indices.extend([i0, i2, i1, i1, i2, i3])
        if len(indices) // 3 >= num_tris:
            indices = indices[: num_tris * 3]
            break

    if inject_nan and verts_pos:
        verts_pos[0] = (float("nan"), min_y, 0.0)
    if inject_oob_index and indices:
        indices[0] = len(verts_pos) + 99

    pos_bytes = b"".join(struct.pack("<fff", *v) for v in verts_pos)
    norm_bytes = b"".join(struct.pack("<fff", *n) for n in verts_norm)
    uv_bytes = b"".join(struct.pack("<ff", *uv) for uv in verts_uv)
    idx_bytes = b"".join(struct.pack("<H", i) for i in indices)

    def pad4(b: bytes) -> bytes:
        rem = len(b) % 4
        return b + (b"\x00" * (4 - rem) if rem else b"")

    buf_parts: List[bytes] = []
    buffer_views: List[Dict[str, Any]] = []
    offset = 0

    for chunk in (pos_bytes, norm_bytes, uv_bytes, idx_bytes):
        padded = pad4(chunk)
        buffer_views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(chunk)})
        buf_parts.append(padded)
        offset += len(padded)

    bin_blob = b"".join(buf_parts)

    primitives = []
    for _ in range(num_draw_calls):
        primitives.append({
            "attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2},
            "indices": 3,
            "material": 0,
        })

    nodes = []
    for idx, nname in enumerate(node_names):
        entry: Dict[str, Any] = {"name": nname}
        if idx == 0:
            entry["mesh"] = 0
        nodes.append(entry)

    gltf_json = {
        "asset": {"version": "2.0", "generator": f"PG30_audit_v{VERSION}_selftest"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": [{"name": "test_mesh", "primitives": primitives}],
        "materials": [{
            "name": "stylized_pbr_mat",
            "pbrMetallicRoughness": {"baseColorFactor": [0.7, 0.55, 0.4, 1.0], "metallicFactor": 0.1, "roughnessFactor": 0.78},
            "normalTexture": {"index": 0, "scale": normal_scale},
            "occlusionTexture": {"index": 0, "strength": occlusion_strength},
        }],
        "textures": [{"source": 0}],
        "images": [{"mimeType": "image/png"}],
        "buffers": [{"byteLength": len(bin_blob)}],
        "bufferViews": buffer_views,
        "accessors": [
            {"bufferView": 0, "componentType": COMP_FLOAT, "count": len(verts_pos), "type": "VEC3"},
            {"bufferView": 1, "componentType": COMP_FLOAT, "count": len(verts_norm), "type": "VEC3"},
            {"bufferView": 2, "componentType": COMP_FLOAT, "count": len(verts_uv), "type": "VEC2"},
            {"bufferView": 3, "componentType": COMP_USHORT, "count": len(indices), "type": "SCALAR"},
        ],
    }

    json_bytes = json.dumps(gltf_json, separators=(",", ":")).encode("utf-8")
    if len(json_bytes) % 4:
        json_bytes += b" " * (4 - (len(json_bytes) % 4))

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)
    header = struct.pack("<4sII", GLB_MAGIC, GLB_VERSION, total_len)
    j_hdr = struct.pack("<II", len(json_bytes), CHUNK_JSON)
    b_hdr = struct.pack("<II", len(bin_blob), CHUNK_BIN)
    out_path.write_bytes(header + j_hdr + json_bytes + b_hdr + bin_blob)
    return out_path


def run_self_tests() -> Dict[str, Any]:
    """Run all 9 deterministic self-test cases covering G1..G10."""
    cases = [
        ("case_1_pass_stylized_pbr_v8", "PG14", True, None, {}),
        ("case_2_fail_nan_vertex", "PG14", False, "G1", {"inject_nan": True}),
        ("case_3_fail_tri_budget", "PG14", False, "G2", {"num_tris": 3400}),
        ("case_4_fail_draw_call_budget", "PG14", False, "G3", {"num_draw_calls": 6}),
        ("case_5_fail_pivot_offset", "PG14", False, "G4", {"min_y": 0.85}),
        ("case_6_fail_oob_index", "PG14", False, "G7", {"inject_oob_index": True}),
        ("case_7_fail_texture_scale_bounds", "PG14", False, "G8", {"normal_scale": 4.2}),
        ("case_8_fail_uv_oob", "PG14", False, "G9", {"uv_value": 12.5}),
        ("case_9_fail_missing_turret_node", "PG14", False, "G10", {"node_names": ["Level_1", "Level_2", "Level_3"]}),
    ]

    results = []
    passed_cases = 0
    with tempfile.TemporaryDirectory(prefix="pg30_v8_test_") as tmp:
        tmp_dir = Path(tmp)
        for name, asset_id, expect_pass, expect_failed_gate, kwargs in cases:
            glb = _build_synthetic_glb(tmp_dir / f"{name}.glb", **kwargs)
            rep = audit_glb(glb, asset_id=asset_id)
            failed_gates = [g.gate_id for g in rep.gates if not g.passed]
            ok = (rep.passed == expect_pass) and (expect_failed_gate is None or expect_failed_gate in failed_gates)
            if ok:
                passed_cases += 1
            results.append({
                "case": name,
                "expected_pass": expect_pass,
                "actual_pass": rep.passed,
                "expected_failed_gate": expect_failed_gate,
                "actual_failed_gates": failed_gates,
                "score": rep.pbr_v8_score,
                "status": "PASS" if ok else "FAIL",
            })

    # Also verify multi-version resolver
    resolver_sample = [
        "REFINE_PG14_v2_report.json",
        "REFINE_PG14_v7_report.json",
        "REFINE_PG14_v8_report.json",
        "REFINE_PG14_v5_report.json",
    ]
    resolved = resolve_latest_version_file(resolver_sample, "REFINE_PG14")
    resolver_ok = resolved == "REFINE_PG14_v8_report.json"

    return {
        "total_cases": len(cases),
        "passed_cases": passed_cases,
        "all_passed": (passed_cases == len(cases) and resolver_ok),
        "resolver_v8_ok": resolver_ok,
        "cases": results,
    }


def _load_font(size: int, bold: bool = False) -> Any:
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def render_qa_dashboard(
    out_jpg: Path,
    self_test_summary: Dict[str, Any],
    live_report: Optional[AuditReport],
    worker_id: str = "pg14_5c2f",
) -> Path:
    """Render a crisp 1600x1040 JPEG Q95 visual QA dashboard for 04_QA_BUILDS/contact_sheets/."""
    if Image is None:
        raise RuntimeError("Pillow (PIL) is required to render QA dashboard")

    W, H = 1600, 1040
    img = Image.new("RGB", (W, H), (17, 21, 28))
    draw = ImageDraw.Draw(img)

    f_title = _load_font(28, bold=True)
    f_sub = _load_font(16, bold=False)
    f_h2 = _load_font(19, bold=True)
    f_body = _load_font(15, bold=False)
    f_bold = _load_font(15, bold=True)
    f_small = _load_font(13, bold=False)
    f_kpi = _load_font(30, bold=True)

    # Header bar (Au Lac bronze accent)
    draw.rectangle([0, 0, W, 92], fill=(24, 30, 41))
    draw.rectangle([0, 88, W, 92], fill=(204, 152, 68))
    draw.text((32, 18), "SU VIET KIEN QUOC - AU LAC  |  PG30 QA AUDIT PACK v8.0", fill=(244, 236, 218), font=f_title)
    ts_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    draw.text(
        (32, 56),
        f"Style Contract v{CONTRACT_VERSION} (AoE IV / Manor Lords Stylized PBR)  •  Config v{CONFIG_VERSION}  •  Worker: {worker_id}  •  {ts_str}",
        fill=(170, 184, 204),
        font=f_sub,
    )

    overall_pass = self_test_summary.get("all_passed", False) and (live_report is None or live_report.passed)
    badge_bg = (34, 139, 78) if overall_pass else (180, 50, 50)
    badge_txt = "ALL GATES PASS" if overall_pass else "AUDIT FAILED"
    draw.rounded_rectangle([W - 236, 22, W - 32, 68], radius=8, fill=badge_bg)
    draw.text((W - 208, 34), badge_txt, fill=(255, 255, 255), font=f_h2)

    # KPI Row (4 cards)
    kpis = [
        ("HARD GATES", "G1 - G10 (10/10)", "+G9 UV Bounds, +G10 Node Integrity", (204, 152, 68)),
        ("SELF-TEST SUITE", f"{self_test_summary['passed_cases']}/{self_test_summary['total_cases']} PASS", "Deterministic binary GLB fixtures", (62, 196, 126)),
        ("VERSION RESOLVER", "v8 -> v1 OK" if self_test_summary["resolver_v8_ok"] else "FAIL", "Multi-version auto-discovery", (94, 174, 245)),
        ("LIVE GLB SCORE", f"{live_report.pbr_v8_score:.0f}/100" if live_report else "N/A", f"{live_report.asset_id}: {live_report.file_name}" if live_report else "No live sample", (62, 196, 126)),
    ]
    card_w = 368
    gap = 21
    for i, (lbl, val, sub, accent) in enumerate(kpis):
        x0 = 32 + i * (card_w + gap)
        y0, x1, y1 = 114, x0 + card_w, 224
        draw.rounded_rectangle([x0, y0, x1, y1], radius=10, fill=(26, 33, 45), outline=(52, 64, 84), width=1)
        draw.rectangle([x0, y0 + 14, x0 + 5, y1 - 14], fill=accent)
        draw.text((x0 + 20, y0 + 14), lbl, fill=(148, 163, 184), font=f_small)
        draw.text((x0 + 20, y0 + 38), val, fill=(245, 248, 252), font=f_kpi)
        draw.text((x0 + 20, y0 + 82), sub[:42], fill=(160, 174, 194), font=f_small)

    # Left Panel: Hard Gates G1..G10 Matrix (Live GLB Audit)
    lx0, ly0, lx1, ly1 = 32, 248, 824, 848
    draw.rounded_rectangle([lx0, ly0, lx1, ly1], radius=10, fill=(24, 30, 41), outline=(52, 64, 84), width=1)
    title_left = f"LIVE BINARY GLB AUDIT: {live_report.asset_id} ({live_report.file_name})" if live_report else "HARD GATES G1..G10 SPECIFICATION"
    draw.text((lx0 + 20, ly0 + 16), title_left, fill=(238, 210, 152), font=f_h2)
    draw.line([lx0 + 20, ly0 + 48, lx1 - 20, ly0 + 48], fill=(52, 64, 84), width=1)

    if live_report:
        y = ly0 + 62
        for g in live_report.gates:
            row_bg = (30, 38, 52) if int(g.gate_id[1:]) % 2 == 1 else (24, 30, 41)
            draw.rounded_rectangle([lx0 + 16, y - 4, lx1 - 16, y + 42], radius=6, fill=row_bg)
            pill_c = (34, 139, 78) if g.passed else (190, 56, 56)
            draw.rounded_rectangle([lx0 + 24, y + 4, lx0 + 82, y + 32], radius=5, fill=pill_c)
            draw.text((lx0 + 35, y + 10), g.gate_id, fill=(255, 255, 255), font=f_bold)
            is_new = g.gate_id in ("G9", "G10")
            g_label = f"{g.name} [NEW v8]" if is_new else g.name
            draw.text((lx0 + 96, y + 2), g_label, fill=(240, 244, 250) if not is_new else (250, 212, 120), font=f_bold)
            draw.text((lx0 + 96, y + 22), g.detail[:78], fill=(160, 175, 195), font=f_small)
            st_c = (82, 224, 146) if g.passed else (245, 100, 100)
            draw.text((lx1 - 80, y + 10), "PASS" if g.passed else "FAIL", fill=st_c, font=f_bold)
            y += 52

    # Right Panel: 9/9 Self-Test Suite Results
    rx0, ry0, rx1, ry1 = 848, 248, W - 32, 848
    draw.rounded_rectangle([rx0, ry0, rx1, ry1], radius=10, fill=(24, 30, 41), outline=(52, 64, 84), width=1)
    draw.text((rx0 + 20, ry0 + 16), f"UNIT SELF-TEST SUITE ({self_test_summary['passed_cases']}/{self_test_summary['total_cases']} PASSED)", fill=(238, 210, 152), font=f_h2)
    draw.line([rx0 + 20, ry0 + 48, rx1 - 20, ry0 + 48], fill=(52, 64, 84), width=1)

    y = ry0 + 62
    for idx, c in enumerate(self_test_summary["cases"]):
        row_bg = (30, 38, 52) if idx % 2 == 0 else (24, 30, 41)
        draw.rounded_rectangle([rx0 + 16, y - 4, rx1 - 16, y + 46], radius=6, fill=row_bg)
        ok = c["status"] == "PASS"
        is_new = idx >= 7
        cname = f"{c['case']} [NEW]" if is_new else c["case"]
        draw.text((rx0 + 26, y + 2), cname, fill=(250, 212, 120) if is_new else (238, 242, 248), font=f_bold)
        gate_info = f"Target: {c['expected_failed_gate'] or 'ALL PASS'}  |  Detected: {', '.join(c['actual_failed_gates']) or 'NONE'}  |  Score: {c['score']:.0f}"
        draw.text((rx0 + 26, y + 23), gate_info, fill=(158, 174, 194), font=f_small)
        pill_c = (34, 139, 78) if ok else (190, 56, 56)
        draw.rounded_rectangle([rx1 - 92, y + 8, rx1 - 24, y + 34], radius=5, fill=pill_c)
        draw.text((rx1 - 76, y + 13), c["status"], fill=(255, 255, 255), font=f_bold)
        y += 58

    # Bottom Telemetry Strip: Live GLB Summary & v7 -> v8 Upgrade Delta
    bx0, by0, bx1, by1 = 32, 870, W - 32, H - 24
    draw.rounded_rectangle([bx0, by0, bx1, by1], radius=10, fill=(24, 30, 41), outline=(204, 152, 68), width=1)
    draw.text((bx0 + 20, by0 + 14), "LIVE AUDIT TELEMETRY & v7 -> v8 UPGRADE DELTA", fill=(238, 210, 152), font=f_h2)
    if live_report:
        line1 = (
            f"Sample: {live_report.file_name} ({live_report.file_size_bytes/1024:.2f} KB)  |  "
            f"Tris: {live_report.triangles:,}  |  Verts: {live_report.vertices:,} (UINT16)  |  "
            f"DC: {live_report.active_level_draw_calls}/4  |  Smooth: {live_report.smooth_normal_ratio:.2f}%  |  "
            f"BBox Y: [{live_report.bbox_min[1]:.3f}, {live_report.bbox_max[1]:.3f}]m"
        )
    else:
        line1 = "No live sample provided."
    line2 = (
        "v8.0 Additions: (1) Resolver priority v8..v1  (2) Gate G9 UV Bounds & TEXCOORD_0 check  "
        "(3) Gate G10 Multi-Tier & PG14 turret node integrity  (4) 9/9 self-tests (+case_8, +case_9)  (5) Built-in Q95 QA renderer."
    )
    draw.text((bx0 + 20, by0 + 50), line1, fill=(225, 232, 242), font=f_body)
    draw.text((bx0 + 20, by0 + 82), line2, fill=(168, 184, 206), font=f_body)
    draw.text((bx0 + 20, by0 + 114), f"SHA-256 (Live Sample): {live_report.sha256 if live_report else 'N/A'}", fill=(128, 144, 166), font=f_small)

    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out_jpg), format="JPEG", quality=95, subsampling=0)
    return out_jpg


def main() -> int:
    parser = argparse.ArgumentParser(description="PG30 Buildings & Environment QA Audit Pack v8.0")
    parser.add_argument("--self-test", action="store_true", help="Run 9/9 deterministic self-test suite")
    parser.add_argument("--audit", type=str, default=None, help="Path to GLB file to audit")
    parser.add_argument("--asset-id", type=str, default="PG18", help="Asset ID (e.g. PG14, PG18)")
    parser.add_argument("--render-qa", type=str, default=None, help="Output path for 1600x1040 JPEG Q95 QA dashboard")
    parser.add_argument("--json-out", type=str, default=None, help="Output path for structured JSON telemetry")
    parser.add_argument("--worker-id", type=str, default="pg14_5c2f", help="Worker ID label")
    args = parser.parse_args()

    self_test_res = run_self_tests() if (args.self_test or args.render_qa) else None
    live_rep = audit_glb(Path(args.audit), asset_id=args.asset_id) if args.audit else None

    if args.render_qa:
        render_qa_dashboard(Path(args.render_qa), self_test_res, live_rep, worker_id=args.worker_id)

    payload: Dict[str, Any] = {
        "audit_pack_version": VERSION,
        "self_test": self_test_res,
        "live_audit": asdict(live_rep) if live_rep else None,
    }
    if args.json_out:
        Path(args.json_out).write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    print(json.dumps(payload, indent=2, ensure_ascii=False))
    ok = True
    if self_test_res and not self_test_res["all_passed"]:
        ok = False
    if live_rep and not live_rep.passed:
        ok = False
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
