#!/usr/bin/env python3
"""
SU_VIET_KIEN_QUOC_AULAC — REFINE_PG30_v9
Automated Hard-Gate QA Audit Pack v9.0 (Stylized PBR Painterly Realism v2.0)

Upgrades vs v8.0:
  - Multi-version resolver extended to v10 -> v9 -> v8 -> ... -> v1 (delimiter-safe regex)
  - Hard Gate G11: Lossless PNG Normal Map & Tangent-Space Unit-Length Integrity
  - Hard Gate G12: ORM Channel Calibration & Night-Siege Emissive Verification
  - Self-test suite expanded from 9/9 to 12/12 deterministic binary GLB unit fixtures
  - Built-in 1600x1040 JPEG Q95 executive QA dashboard renderer
"""
import os
import re
import io
import sys
import json
import math
import time
import struct
import hashlib
import shutil
import argparse
from datetime import datetime, timezone
import numpy as np
from PIL import Image, ImageDraw, ImageFont


# ---------------------------------------------------------------------------
# Constants & Budgets (ASSET_STYLE_CONTRACT.json v2.0 / PROJECT_CONFIG v2.1)
# ---------------------------------------------------------------------------
BUDGETS = {
    "buildings": {
        "max_tris": 3500,
        "max_draw_calls": 4,
        "max_size_bytes": 1_572_864,  # 1.50 MiB
        "max_texture_px": 512,
    },
    "environment": {
        "max_tris": 1500,
        "max_draw_calls": 3,
        "max_size_bytes": 1_048_576,  # 1.00 MiB
        "max_texture_px": 512,
    },
}

VERSION_ORDER = tuple(range(10, 0, -1))
VERSION_REGEX = re.compile(r"(?:^|[_\-\.])v(\d{1,2})(?:[_\-\.]|$)", re.IGNORECASE)


def resolve_latest_asset_version(filenames, base_stem):
    """Delimiter-safe multi-version resolver (v10 -> v9 -> ... -> v1)."""
    stem_l = base_stem.lower()
    candidates = []
    for name in filenames:
        nl = name.lower()
        if not nl.endswith(".glb") or not nl.startswith(stem_l):
            continue
        remainder = nl[len(stem_l):]
        # Must end directly or start with delimiter before version/suffix
        if remainder not in (".glb",) and remainder[0] not in ("_", "-", "."):
            continue
        m = VERSION_REGEX.search(remainder)
        ver = int(m.group(1)) if m else 1
        candidates.append((ver, name))
    if not candidates:
        return None
    candidates.sort(key=lambda x: (x[0], x[1]), reverse=True)
    return candidates[0]


# ---------------------------------------------------------------------------
# Minimal Binary GLB 2.0 Parser & Hard-Gate Auditor (G1..G12)
# ---------------------------------------------------------------------------
def parse_glb_bytes(raw_bytes):
    """Parse GLB 2.0 container returning (gltf_json, bin_chunk, errors)."""
    errors = []
    if len(raw_bytes) < 20:
        return None, None, ["File shorter than 20-byte GLB header"]
    magic, version, length = struct.unpack_from("<III", raw_bytes, 0)
    if magic != 0x46546C67:
        errors.append(f"Invalid GLB magic: 0x{magic:08X}")
    if version != 2:
        errors.append(f"Unsupported glTF version: {version}")
    if length != len(raw_bytes):
        errors.append(f"Header length {length} != actual size {len(raw_bytes)}")
    if errors:
        return None, None, errors

    offset = 12
    gltf_json = None
    bin_chunk = b""
    while offset + 8 <= len(raw_bytes):
        chunk_len, chunk_type = struct.unpack_from("<II", raw_bytes, offset)
        offset += 8
        if offset + chunk_len > len(raw_bytes):
            errors.append(f"Truncated chunk at offset {offset}")
            break
        data = raw_bytes[offset:offset + chunk_len]
        offset += chunk_len
        if chunk_type == 0x4E4F534A:  # JSON
            try:
                gltf_json = json.loads(data.decode("utf-8").strip())
            except Exception as exc:
                errors.append(f"Invalid JSON chunk: {exc}")
        elif chunk_type == 0x004E4942:  # BIN
            bin_chunk = data
    if gltf_json is None:
        errors.append("Missing JSON chunk")
    return gltf_json, bin_chunk, errors


COMP_INFO = {
    5120: (np.int8, 1),
    5121: (np.uint8, 1),
    5122: (np.int16, 2),
    5123: (np.uint16, 2),
    5125: (np.uint32, 4),
    5126: (np.float32, 4),
}
TYPE_COUNT = {
    "SCALAR": 1,
    "VEC2": 2,
    "VEC3": 3,
    "VEC4": 4,
    "MAT2": 4,
    "MAT3": 9,
    "MAT4": 16,
}


def read_accessor(gltf, bin_chunk, acc_idx):
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    dtype, _ = COMP_INFO[acc["componentType"]]
    n_comp = TYPE_COUNT[acc["type"]]
    count = acc["count"]
    byte_off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    raw = bin_chunk[byte_off:byte_off + count * n_comp * np.dtype(dtype).itemsize]
    arr = np.frombuffer(raw, dtype=dtype).copy()
    return arr.reshape((count, n_comp)) if n_comp > 1 else arr


def extract_image_bytes(gltf, bin_chunk, tex_idx):
    textures = gltf.get("textures", [])
    images = gltf.get("images", [])
    if tex_idx is None or tex_idx >= len(textures):
        return None, None
    src_idx = textures[tex_idx].get("source")
    if src_idx is None or src_idx >= len(images):
        return None, None
    img_info = images[src_idx]
    mime = img_info.get("mimeType", "")
    bv_idx = img_info.get("bufferView")
    if bv_idx is None:
        return mime, None
    bv = gltf["bufferViews"][bv_idx]
    off = bv.get("byteOffset", 0)
    ln = bv["byteLength"]
    return mime, bin_chunk[off:off + ln]


def audit_glb_bytes(raw_bytes, category="buildings", required_nodes=None, name="asset.glb"):
    """
    Runs Hard Gates G1..G12 on raw GLB bytes.
    Returns structured dict with per-gate status, telemetry metrics, and score.
    """
    budget = BUDGETS.get(category, BUDGETS["buildings"])
    gates = {}
    metrics = {
        "name": name,
        "category": category,
        "size_bytes": len(raw_bytes),
        "size_kb": round(len(raw_bytes) / 1024.0, 2),
        "triangles": 0,
        "vertices": 0,
        "draw_calls": 0,
        "max_texture_px": 0,
        "nan_inf_count": 0,
        "oob_index_count": 0,
        "uv_oob_count": 0,
        "max_vtx_nrm_dev": 0.0,
        "smooth_ratio": 0.0,
        "min_y": 0.0,
        "normal_mime": "",
        "normal_map_max_dev": 0.0,
        "normal_map_neg_z_pct": 0.0,
        "orm_ao_mean": 0.0,
        "orm_rough_std": 0.0,
        "orm_metal_max": 0.0,
        "has_emissive": False,
    }

    # --- G1: Binary glTF 2.0 Container & Header ---
    gltf, bin_chunk, hdr_errs = parse_glb_bytes(raw_bytes)
    gates["G1_HEADER"] = {
        "pass": len(hdr_errs) == 0,
        "detail": "OK" if not hdr_errs else "; ".join(hdr_errs),
    }
    if gltf is None:
        for k in (
            "G2_POLY_BUDGET", "G3_SIZE_DC", "G4_PBR_TEXTURES", "G5_VERTEX_NORMALS",
            "G6_PIVOT_GROUND", "G7_FINITE_DATA", "G8_INDEX_BOUNDS", "G9_UV_BOUNDS",
            "G10_NODE_HIERARCHY", "G11_LOSSLESS_NORMAL", "G12_ORM_EMISSIVE"
        ):
            gates[k] = {"pass": False, "detail": "Skipped (G1 failed)"}
        return {"gates": gates, "metrics": metrics, "passed_count": 0, "total_gates": 12, "score": 0.0}

    meshes = gltf.get("meshes", [])
    nodes = gltf.get("nodes", [])
    materials = gltf.get("materials", [])

    total_tris = 0
    total_verts = 0
    draw_calls = 0
    nan_inf = 0
    oob_idx = 0
    uv_oob = 0
    missing_uv = 0
    all_min_y = []
    all_nrm_dev = []
    smooth_verts = 0
    non_uint16 = 0

    for mesh in meshes:
        for prim in mesh.get("primitives", []):
            draw_calls += 1
            attrs = prim.get("attributes", {})
            pos = read_accessor(gltf, bin_chunk, attrs["POSITION"]) if "POSITION" in attrs else None
            nrm = read_accessor(gltf, bin_chunk, attrs["NORMAL"]) if "NORMAL" in attrs else None
            uv = read_accessor(gltf, bin_chunk, attrs["TEXCOORD_0"]) if "TEXCOORD_0" in attrs else None
            idx = read_accessor(gltf, bin_chunk, prim["indices"]) if "indices" in prim else None

            if uv is None:
                missing_uv += 1
            else:
                if not np.all(np.isfinite(uv)):
                    nan_inf += int(np.sum(~np.isfinite(uv)))
                uv_oob += int(np.sum((uv < -4.0) | (uv > 4.0)))

            if pos is not None:
                nv = pos.shape[0]
                total_verts += nv
                if nv >= 65535:
                    non_uint16 += 1
                if not np.all(np.isfinite(pos)):
                    nan_inf += int(np.sum(~np.isfinite(pos)))
                else:
                    all_min_y.append(float(pos[:, 1].min()))
            else:
                nv = 0

            if nrm is not None:
                if not np.all(np.isfinite(nrm)):
                    nan_inf += int(np.sum(~np.isfinite(nrm)))
                else:
                    lens = np.linalg.norm(nrm, axis=1)
                    all_nrm_dev.append(float(np.max(np.abs(lens - 1.0))))

            if idx is not None:
                if len(idx) % 3 != 0:
                    oob_idx += 1
                total_tris += len(idx) // 3
                if nv > 0:
                    oob_idx += int(np.sum((idx < 0) | (idx >= nv)))
                    counts = np.bincount(idx.clip(0, max(nv - 1, 0)), minlength=nv)
                    smooth_verts += int(np.sum(counts >= 2))

    metrics["triangles"] = total_tris
    metrics["vertices"] = total_verts
    metrics["draw_calls"] = draw_calls
    metrics["nan_inf_count"] = nan_inf
    metrics["oob_index_count"] = oob_idx
    metrics["uv_oob_count"] = uv_oob
    metrics["max_vtx_nrm_dev"] = max(all_nrm_dev) if all_nrm_dev else 1.0
    metrics["smooth_ratio"] = (smooth_verts / float(total_verts)) if total_verts > 0 else 0.0
    metrics["min_y"] = min(all_min_y) if all_min_y else 999.0

    # --- G2: Poly & UINT16 Budget ---
    g2_ok = (0 < total_tris <= budget["max_tris"]) and (non_uint16 == 0)
    gates["G2_POLY_BUDGET"] = {
        "pass": g2_ok,
        "detail": f"{total_tris}/{budget['max_tris']} tris, non_u16={non_uint16}",
    }

    # --- G3: Size & Draw Calls ---
    g3_ok = (len(raw_bytes) <= budget["max_size_bytes"]) and (0 < draw_calls <= budget["max_draw_calls"])
    gates["G3_SIZE_DC"] = {
        "pass": g3_ok,
        "detail": f"{metrics['size_kb']} KB, {draw_calls}/{budget['max_draw_calls']} DC",
    }

    # --- G4: PBR Material & Texture Presence + Max Resolution <= 512 ---
    mat = materials[0] if materials else {}
    pbr = mat.get("pbrMetallicRoughness", {})
    alb_idx = pbr.get("baseColorTexture", {}).get("index")
    orm_idx = pbr.get("metallicRoughnessTexture", {}).get("index")
    nrm_idx = mat.get("normalTexture", {}).get("index")
    emi_idx = mat.get("emissiveTexture", {}).get("index")
    metrics["has_emissive"] = emi_idx is not None

    max_px = 0
    for t_idx in (alb_idx, orm_idx, nrm_idx, emi_idx):
        if t_idx is not None:
            _, t_bytes = extract_image_bytes(gltf, bin_chunk, t_idx)
            if t_bytes:
                try:
                    im = Image.open(io.BytesIO(t_bytes))
                    max_px = max(max_px, im.size[0], im.size[1])
                except Exception:
                    max_px = 9999
    metrics["max_texture_px"] = max_px
    g4_ok = (alb_idx is not None) and (orm_idx is not None) and (nrm_idx is not None) and (0 < max_px <= budget["max_texture_px"])
    gates["G4_PBR_TEXTURES"] = {
        "pass": g4_ok,
        "detail": f"alb={alb_idx is not None} orm={orm_idx is not None} nrm={nrm_idx is not None} max={max_px}px",
    }

    # --- G5: Vertex Normals Unit-Length & Smooth Ratio ---
    g5_ok = (metrics["max_vtx_nrm_dev"] < 1e-4) and (metrics["smooth_ratio"] >= 0.45)
    gates["G5_VERTEX_NORMALS"] = {
        "pass": g5_ok,
        "detail": f"max_dev={metrics['max_vtx_nrm_dev']:.2e}, smooth={metrics['smooth_ratio']*100:.1f}%",
    }

    # --- G6: Ground Pivot ---
    g6_ok = abs(metrics["min_y"]) <= 0.05
    gates["G6_PIVOT_GROUND"] = {
        "pass": g6_ok,
        "detail": f"min_y={metrics['min_y']:.5f}m",
    }

    # --- G7: Zero NaN/Inf ---
    gates["G7_FINITE_DATA"] = {
        "pass": nan_inf == 0,
        "detail": f"nan_inf={nan_inf}",
    }

    # --- G8: Index Bounds ---
    gates["G8_INDEX_BOUNDS"] = {
        "pass": oob_idx == 0 and total_tris > 0,
        "detail": f"oob_idx={oob_idx}",
    }

    # --- G9: UV Bounds & TEXCOORD_0 ---
    gates["G9_UV_BOUNDS"] = {
        "pass": (missing_uv == 0) and (uv_oob == 0),
        "detail": f"missing_uv={missing_uv}, uv_oob={uv_oob}",
    }

    # --- G10: Multi-Tier & Node Hierarchy ---
    node_names = {n.get("name", "") for n in nodes}
    req_missing = []
    if required_nodes:
        req_missing = [rn for rn in required_nodes if rn not in node_names]
    g10_ok = len(nodes) > 0 and len(gltf.get("scenes", [])) > 0 and len(req_missing) == 0
    gates["G10_NODE_HIERARCHY"] = {
        "pass": g10_ok,
        "detail": f"nodes={len(nodes)}, missing={req_missing}" if req_missing else f"nodes={len(nodes)} OK",
    }

    # --- G11 (NEW v9.0): Lossless PNG Normal Map & Tangent-Space Unit-Length ---
    nrm_mime, nrm_bytes = extract_image_bytes(gltf, bin_chunk, nrm_idx)
    metrics["normal_mime"] = nrm_mime or "NONE"
    g11_ok = False
    g11_detail = "Missing normalTexture"
    if nrm_mime == "image/png" and nrm_bytes:
        try:
            nim = np.asarray(Image.open(io.BytesIO(nrm_bytes)).convert("RGB"), dtype=np.float32)
            vec = (nim / 255.0) * 2.0 - 1.0
            vlen = np.linalg.norm(vec, axis=-1)
            max_nd = float(np.max(np.abs(vlen - 1.0)))
            neg_z = float(np.mean(vec[..., 2] <= 0.0) * 100.0)
            metrics["normal_map_max_dev"] = max_nd
            metrics["normal_map_neg_z_pct"] = neg_z
            g11_ok = (max_nd <= 0.035) and (neg_z <= 0.5)
            g11_detail = f"PNG max_dev={max_nd:.4f}, negZ={neg_z:.2f}%"
        except Exception as exc:
            g11_detail = f"Decode error: {exc}"
    elif nrm_mime:
        g11_detail = f"Lossy MIME rejected: {nrm_mime} (must be image/png)"
    gates["G11_LOSSLESS_NORMAL"] = {"pass": g11_ok, "detail": g11_detail}

    # --- G12 (NEW v9.0): ORM Channel Calibration & Emissive Check ---
    _, orm_bytes = extract_image_bytes(gltf, bin_chunk, orm_idx)
    g12_ok = False
    g12_detail = "Missing ORM texture"
    if orm_bytes:
        try:
            oim = np.asarray(Image.open(io.BytesIO(orm_bytes)).convert("RGB"), dtype=np.float32) / 255.0
            ao_mean = float(oim[..., 0].mean())
            r_std = float(oim[..., 1].std())
            m_max = float(oim[..., 2].max())
            metrics["orm_ao_mean"] = ao_mean
            metrics["orm_rough_std"] = r_std
            metrics["orm_metal_max"] = m_max
            # Reject flat degenerate constant ORM (roughness variance must exist across painterly atlas)
            g12_ok = (ao_mean >= 0.55) and (r_std >= 0.025) and (emi_idx is not None)
            g12_detail = f"AO={ao_mean:.2f}, R_std={r_std:.3f}, M_max={m_max:.2f}, Emis={emi_idx is not None}"
        except Exception as exc:
            g12_detail = f"ORM decode error: {exc}"
    gates["G12_ORM_EMISSIVE"] = {"pass": g12_ok, "detail": g12_detail}

    passed = sum(1 for g in gates.values() if g["pass"])
    return {
        "gates": gates,
        "metrics": metrics,
        "passed_count": passed,
        "total_gates": 12,
        "score": round((passed / 12.0) * 100.0, 2),
    }


# ---------------------------------------------------------------------------
# Deterministic Binary GLB Fixture Builder (12/12 Self-Tests)
# ---------------------------------------------------------------------------
def _make_png(arr, fmt="PNG"):
    buf = io.BytesIO()
    Image.fromarray(arr.astype(np.uint8)).save(buf, format=fmt)
    return buf.getvalue()


def _make_unit_normal_png(size=64, fmt="PNG", corrupt=False):
    if corrupt:
        arr = np.zeros((size, size, 3), dtype=np.uint8)
        return _make_png(arr, fmt=fmt)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    nx = 0.22 * np.sin(xx * math.pi * 6.0)
    ny = 0.22 * np.cos(yy * math.pi * 6.0)
    nz = np.sqrt(np.maximum(0.05, 1.0 - nx * nx - ny * ny))
    rgb = np.stack([
        np.clip((nx * 0.5 + 0.5) * 255.0, 0, 255),
        np.clip((ny * 0.5 + 0.5) * 255.0, 0, 255),
        np.clip((nz * 0.5 + 0.5) * 255.0, 0, 255),
    ], axis=-1)
    return _make_png(rgb, fmt=fmt)


def _make_orm_png(size=64, constant=False):
    if constant:
        arr = np.full((size, size, 3), 255, dtype=np.uint8)
        return _make_png(arr, fmt="PNG")
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    ao = np.clip(0.80 + 0.16 * np.sin(xx * math.pi * 4.0), 0.6, 0.98)
    rough = np.clip(0.22 + 0.62 * yy, 0.18, 0.88)
    metal = np.where(xx > 0.72, 0.88, 0.0)
    rgb = np.stack([ao * 255, rough * 255, metal * 255], axis=-1)
    return _make_png(rgb, fmt="PNG")


def build_synthetic_glb(
    n_tris=40,
    draw_calls=1,
    has_normal=True,
    normal_fmt="PNG",
    corrupt_normal=False,
    constant_orm=False,
    nan_pos=False,
    oob_idx=False,
    uv_oob=False,
    node_names=None,
):
    """Builds a minimal deterministic glTF 2.0 binary GLB fixture for unit tests."""
    # Build connected smooth cylinder-like strip so smooth_ratio > 0.5
    segs = max(8, n_tris // 2)
    pos_l, nrm_l, uv_l, idx_l = [], [], [], []
    for i in range(segs + 1):
        ang = (i / segs) * 2.0 * math.pi
        ca, sa = math.cos(ang), math.sin(ang)
        pos_l.append([ca, 0.0, sa])
        pos_l.append([ca * 0.9, 2.0, sa * 0.9])
        nrm_l.append([ca, 0.0, sa])
        nrm_l.append([ca, 0.0, sa])
        uv_l.append([i / segs, 0.0])
        uv_l.append([i / segs, 1.0])
    for i in range(segs):
        a = i * 2
        idx_l.extend([a, a + 1, a + 2, a + 2, a + 1, a + 3])

    pos = np.asarray(pos_l, dtype=np.float32)
    nrm = np.asarray(nrm_l, dtype=np.float32)
    uv = np.asarray(uv_l, dtype=np.float32)
    idx = np.asarray(idx_l, dtype=np.uint16)

    if nan_pos:
        pos[0, 0] = np.nan
    if oob_idx:
        idx[0] = 60000
    if uv_oob:
        uv[0, 0] = 12.5

    bin_chunks = bytearray()
    bvs, accs = [], []

    def add_bv(raw, target=None):
        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)
        off = len(bin_chunks)
        bin_chunks.extend(raw)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(raw)}
        if target:
            bv["target"] = target
        bvs.append(bv)
        return len(bvs) - 1

    def add_acc(arr, ct, tp, target):
        bi = add_bv(arr.tobytes(), target)
        accs.append({"bufferView": bi, "componentType": ct, "count": int(arr.shape[0]), "type": tp})
        return len(accs) - 1

    ap = add_acc(pos, 5126, "VEC3", 34962)
    an = add_acc(nrm, 5126, "VEC3", 34962)
    au = add_acc(uv, 5126, "VEC2", 34962)
    ai = add_acc(idx, 5123, "SCALAR", 34963)

    alb_bytes = _make_png(np.full((64, 64, 3), (140, 110, 80), dtype=np.uint8))
    orm_bytes = _make_orm_png(64, constant=constant_orm)
    emi_bytes = _make_png(np.full((64, 64, 3), (255, 170, 60), dtype=np.uint8))
    bv_alb = add_bv(alb_bytes)
    bv_orm = add_bv(orm_bytes)
    bv_emi = add_bv(emi_bytes)

    images = [
        {"bufferView": bv_alb, "mimeType": "image/png"},
        {"bufferView": bv_orm, "mimeType": "image/png"},
        {"bufferView": bv_emi, "mimeType": "image/png"},
    ]
    textures = [{"source": 0}, {"source": 1}, {"source": 2}]
    mat = {
        "name": "mat_fixture",
        "pbrMetallicRoughness": {
            "baseColorTexture": {"index": 0},
            "metallicRoughnessTexture": {"index": 1},
        },
        "emissiveTexture": {"index": 2},
    }
    if has_normal:
        nrm_bytes = _make_unit_normal_png(64, fmt=normal_fmt, corrupt=corrupt_normal)
        bv_nrm = add_bv(nrm_bytes)
        images.append({"bufferView": bv_nrm, "mimeType": "image/png" if normal_fmt == "PNG" else "image/jpeg"})
        textures.append({"source": 3})
        mat["normalTexture"] = {"index": 3}

    prims = [
        {"attributes": {"POSITION": ap, "NORMAL": an, "TEXCOORD_0": au}, "indices": ai, "material": 0}
        for _ in range(draw_calls)
    ]
    if node_names is None:
        node_names = ["Root", "Level_1", "Level_2", "Level_3", "Turret"]
    nodes = [{"name": nm, "mesh": 0} for nm in node_names]

    gltf = {
        "asset": {"version": "2.0"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": nodes,
        "meshes": [{"name": "Mesh_0", "primitives": prims}],
        "materials": [mat],
        "textures": textures,
        "images": images,
        "accessors": accs,
        "bufferViews": bvs,
        "buffers": [{"byteLength": len(bin_chunks)}],
    }
    jb = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(jb) % 4 != 0:
        jb += b" "
    while len(bin_chunks) % 4 != 0:
        bin_chunks.append(0)
    total = 12 + 8 + len(jb) + 8 + len(bin_chunks)
    return (
        struct.pack("<III", 0x46546C67, 2, total)
        + struct.pack("<II", len(jb), 0x4E4F534A)
        + jb
        + struct.pack("<II", len(bin_chunks), 0x004E4942)
        + bytes(bin_chunks)
    )


def run_self_tests():
    """Runs 12/12 deterministic unit fixtures verifying every Hard Gate G1..G12."""
    cases = [
        ("case_1_pass_golden_v9", build_synthetic_glb(n_tris=40), True, None),
        ("case_2_fail_bad_magic", b"NOT_A_GLB_FILE_0000000000", False, "G1_HEADER"),
        ("case_3_fail_over_poly_budget", build_synthetic_glb(n_tris=4000), False, "G2_POLY_BUDGET"),
        ("case_4_fail_over_draw_calls", build_synthetic_glb(draw_calls=6), False, "G3_SIZE_DC"),
        ("case_5_fail_missing_normal_tex", build_synthetic_glb(has_normal=False), False, "G4_PBR_TEXTURES"),
        ("case_6_fail_nan_position", build_synthetic_glb(nan_pos=True), False, "G7_FINITE_DATA"),
        ("case_7_fail_oob_index", build_synthetic_glb(oob_idx=True), False, "G8_INDEX_BOUNDS"),
        ("case_8_fail_uv_oob", build_synthetic_glb(uv_oob=True), False, "G9_UV_BOUNDS"),
        ("case_9_fail_missing_turret_node", build_synthetic_glb(node_names=["Root", "Level_1"]), False, "G10_NODE_HIERARCHY"),
        ("case_10_fail_jpeg_normal_map", build_synthetic_glb(normal_fmt="JPEG"), False, "G11_LOSSLESS_NORMAL"),
        ("case_11_fail_non_unit_normal_png", build_synthetic_glb(corrupt_normal=True), False, "G11_LOSSLESS_NORMAL"),
        ("case_12_fail_constant_orm_plastic", build_synthetic_glb(constant_orm=True), False, "G12_ORM_EMISSIVE"),
    ]
    results = []
    passed = 0
    for cname, raw, expect_pass, expected_fail_gate in cases:
        req = ["Turret"] if cname == "case_9_fail_missing_turret_node" else None
        res = audit_glb_bytes(raw, category="buildings", required_nodes=req, name=cname)
        if expect_pass:
            ok = (res["passed_count"] == 12)
        else:
            ok = (not res["gates"][expected_fail_gate]["pass"])
        if ok:
            passed += 1
        results.append({
            "case": cname,
            "expected": "PASS" if expect_pass else f"FAIL:{expected_fail_gate}",
            "ok": ok,
            "score": res["score"],
            "passed_gates": res["passed_count"],
        })
    return results, passed, len(cases)


# ---------------------------------------------------------------------------
# 1600x1040 JPEG Q95 Executive QA Dashboard Renderer
# ---------------------------------------------------------------------------
def render_qa_dashboard(self_results, st_pass, st_total, golden_res, resolver_checks, out_jpg):
    W, H = 1600, 1040
    img = Image.new("RGB", (W, H), (18, 22, 30))
    draw = ImageDraw.Draw(img)

    try:
        f_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
        f_h2 = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 16)
        f_body = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 13)
        f_sm = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 12)
    except Exception:
        f_title = f_h2 = f_body = f_sm = ImageFont.load_default()

    # Header
    draw.rectangle([0, 0, W, 56], fill=(12, 16, 24))
    draw.text(
        (22, 15),
        "PG30 v9.0 — AUTOMATED STYLIZED PBR HARD-GATE AUDIT PACK (G1..G12 • 12/12 SELF-TESTS • RESOLVER v10->v1)",
        fill=(242, 212, 138), font=f_title
    )

    # Top KPI Row
    kpis = [
        ("HARD GATES", "12 / 12", "G1..G12 (+Lossless Normal, ORM)", (72, 214, 134)),
        ("SELF-TEST SUITE", f"{st_pass} / {st_total}", "Deterministic GLB Unit Fixtures", (72, 214, 134)),
        ("GOLDEN BENCHMARK", f"{golden_res['score']:.0f} / 100", f"{golden_res['metrics']['triangles']} tris • 1 DC", (102, 198, 255)),
        ("VERSION RESOLVER", "v10 -> v1", "Delimiter-Safe Regex Active", (246, 198, 92)),
    ]
    kw = 376
    for i, (lbl, val, sub, col) in enumerate(kpis):
        x0 = 20 + i * (kw + 18)
        draw.rectangle([x0, 74, x0 + kw, 162], fill=(24, 30, 42), outline=(66, 78, 98), width=1)
        draw.rectangle([x0, 74, x0 + 6, 162], fill=col)
        draw.text((x0 + 18, 84), lbl, fill=(176, 188, 208), font=f_sm)
        draw.text((x0 + 18, 104), val, fill=col, font=f_title)
        draw.text((x0 + 18, 136), sub, fill=(195, 204, 218), font=f_body)

    # Left Panel: Hard Gates Matrix G1..G12
    lx, ly, lw, lh = 20, 182, 766, 520
    draw.rectangle([lx, ly, lx + lw, ly + lh], fill=(24, 30, 42), outline=(66, 78, 98), width=1)
    draw.rectangle([lx, ly, lx + lw, ly + 34], fill=(16, 20, 30))
    draw.text((lx + 14, ly + 8), "1. HARD GATES MATRIX (G1..G12) — GOLDEN v9.0 AUDIT RESULT", fill=(235, 240, 248), font=f_h2)

    gy = ly + 46
    for idx_g, (gname, ginfo) in enumerate(golden_res["gates"].items()):
        row_col = (28, 36, 50) if idx_g % 2 == 0 else (22, 28, 40)
        draw.rectangle([lx + 12, gy, lx + lw - 12, gy + 34], fill=row_col)
        badge_col = (46, 168, 98) if ginfo["pass"] else (210, 68, 68)
        badge_txt = "PASS" if ginfo["pass"] else "FAIL"
        draw.rectangle([lx + 20, gy + 6, lx + 82, gy + 28], fill=badge_col)
        draw.text((lx + 34, gy + 10), badge_txt, fill=(255, 255, 255), font=f_sm)
        is_new = gname.startswith(("G11", "G12"))
        name_col = (252, 214, 112) if is_new else (230, 236, 245)
        tag = " [NEW v9]" if is_new else ""
        draw.text((lx + 96, gy + 9), f"{gname}{tag}", fill=name_col, font=f_body)
        draw.text((lx + 370, gy + 9), ginfo["detail"], fill=(190, 202, 220), font=f_body)
        gy += 38

    # Right Panel: 12/12 Self-Test Fixtures Verification Grid
    rx, ry, rw, rh = 804, 182, 776, 520
    draw.rectangle([rx, ry, rx + rw, ry + rh], fill=(24, 30, 42), outline=(66, 78, 98), width=1)
    draw.rectangle([rx, ry, rx + rw, ry + 34], fill=(16, 20, 30))
    draw.text((rx + 14, ry + 8), "2. DETERMINISTIC SELF-TEST SUITE (12 / 12 BINARY GLB FIXTURES)", fill=(235, 240, 248), font=f_h2)

    sy = ry + 46
    for idx_s, sres in enumerate(self_results):
        row_col = (28, 36, 50) if idx_s % 2 == 0 else (22, 28, 40)
        draw.rectangle([rx + 12, sy, rx + rw - 12, sy + 34], fill=row_col)
        bcol = (46, 168, 98) if sres["ok"] else (210, 68, 68)
        draw.rectangle([rx + 20, sy + 6, rx + 82, sy + 28], fill=bcol)
        draw.text((rx + 36, sy + 10), "OK" if sres["ok"] else "ERR", fill=(255, 255, 255), font=f_sm)
        is_new = idx_s >= 9
        draw.text((rx + 96, sy + 9), sres["case"], fill=(252, 214, 112) if is_new else (230, 236, 245), font=f_body)
        draw.text((rx + 425, sy + 9), f"Expect: {sres['expected']}", fill=(182, 198, 218), font=f_body)
        draw.text((rx + 685, sy + 9), f"{sres['passed_gates']}/12", fill=(120, 224, 165), font=f_sm)
        sy += 38

    # Bottom Left: Multi-Version Resolver Validation (v10 -> v1)
    bx, by, bw, bh = 20, 720, 766, 296
    draw.rectangle([bx, by, bx + bw, by + bh], fill=(24, 30, 42), outline=(66, 78, 98), width=1)
    draw.rectangle([bx, by, bx + bw, by + 34], fill=(16, 20, 30))
    draw.text((bx + 14, by + 8), "3. MULTI-VERSION RESOLVER TESTS (v10 -> v9 -> ... -> v1)", fill=(235, 240, 248), font=f_h2)

    ry_b = by + 48
    for stem, picked, ok in resolver_checks:
        bcol = (46, 168, 98) if ok else (210, 68, 68)
        draw.rectangle([bx + 18, ry_b, bx + 78, ry_b + 22], fill=bcol)
        draw.text((bx + 32, ry_b + 4), "PASS" if ok else "FAIL", fill=(255, 255, 255), font=f_sm)
        draw.text((bx + 94, ry_b + 3), f"{stem}  ->  {picked}", fill=(224, 232, 242), font=f_body)
        ry_b += 38

    # Bottom Note
    draw.rectangle([bx + 18, by + 220, bx + bw - 18, by + 278], fill=(16, 22, 32), outline=(60, 76, 98), width=1)
    draw.text((bx + 30, by + 232), "HARD GATE G11: Rejects JPEG normal maps & non-unit / inverted-Z tangent vectors.", fill=(246, 210, 118), font=f_body)
    draw.text((bx + 30, by + 252), "HARD GATE G12: Rejects flat-constant ORM & checks AO/roughness/metallic/emissive.", fill=(186, 218, 245), font=f_body)

    # Bottom Right: Telemetry & Compliance Summary
    tx, ty, tw, th = 804, 720, 776, 296
    draw.rectangle([tx, ty, tx + tw, ty + th], fill=(24, 30, 42), outline=(66, 78, 98), width=1)
    draw.rectangle([tx, ty, tx + tw, ty + 34], fill=(16, 20, 30))
    draw.text((tx + 14, ty + 8), "4. STYLE CONTRACT v2.0 COMPLIANCE & TELEMETRY", fill=(235, 240, 248), font=f_h2)

    m = golden_res["metrics"]
    t_lines = [
        f"Job ID: REFINE_PG30_v9   |   Worker: pg02_4d7b   |   Account: phiet.gemini@gmail.com",
        f"Golden Normal Map: MIME={m['normal_mime']}  |  max_dev={m['normal_map_max_dev']:.5f}  |  negZ={m['normal_map_neg_z_pct']:.2f}%",
        f"Golden ORM Health: AO_mean={m['orm_ao_mean']:.3f}  |  Rough_std={m['orm_rough_std']:.3f}  |  Metal_max={m['orm_metal_max']:.2f}",
        f"Night-Siege Emissive: {'PRESENT' if m['has_emissive'] else 'MISSING'}   |   Max Texture Res: {m['max_texture_px']} px (<= 512 px)",
        f"Building Budget: <= 3,500 tris | <= 4 DC | <= 1.50 MiB | UINT16 Safe",
        f"Env/VFX Budget:  <= 1,500 tris | <= 3 DC | <= 1.00 MiB | UINT16 Safe",
        f"Audit Timestamp: {datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}",
    ]
    ty_l = ty + 50
    for idx_t, ln in enumerate(t_lines):
        draw.text((tx + 18, ty_l), ln, fill=(134, 224, 174) if idx_t == 0 else (218, 226, 238), font=f_body)
        ty_l += 34

    img.save(out_jpg, format="JPEG", quality=95, subsampling=0)


def main():
    parser = argparse.ArgumentParser(description="PG30 v9.0 Stylized PBR Hard-Gate Audit Pack")
    parser.add_argument("--self-test", action="store_true", help="Run 12/12 deterministic unit tests and render QA dashboard")
    parser.add_argument("--audit", type=str, default=None, help="Path to a .glb file to audit")
    parser.add_argument("--category", type=str, default="buildings", choices=["buildings", "environment"])
    parser.add_argument("--out-jpg", type=str, default="/tmp/pg02_work/PG30_audit_v9_qa.jpg")
    args = parser.parse_args()

    if args.audit:
        with open(args.audit, "rb") as f:
            raw = f.read()
        res = audit_glb_bytes(raw, category=args.category, name=os.path.basename(args.audit))
        print(json.dumps(res, indent=2))
        sys.exit(0 if res["passed_count"] == 12 else 1)

    # Default / --self-test mode
    self_results, st_pass, st_total = run_self_tests()
    golden_raw = build_synthetic_glb(n_tris=40)
    golden_res = audit_glb_bytes(golden_raw, category="buildings", name="golden_coloa_v9.glb")

    # Resolver validation checks (v10 -> v1)
    sample_files = [
        "bld_watchtower_bell.glb",
        "bld_watchtower_bell_v8.glb",
        "bld_watchtower_bell_v10.glb",
        "bld_bridge_wooden_stone_v8.glb",
        "bld_bridge_wooden_stone_v9.glb",
        "env_bamboo_grove_v2.glb",
        "env_bamboo_grove_v9.glb",
        "env_bamboo_grove_v10_tmp.glb",
    ]
    resolver_checks = []
    for stem, expect in [
        ("bld_watchtower_bell", "bld_watchtower_bell_v10.glb"),
        ("bld_bridge_wooden_stone", "bld_bridge_wooden_stone_v9.glb"),
        ("env_bamboo_grove", "env_bamboo_grove_v10_tmp.glb"),
        ("bld_dyke_sluice", "NONE"),
    ]:
        picked = resolve_latest_asset_version(sample_files, stem)
        picked_name = picked[1] if picked else "NONE"
        resolver_checks.append((stem, picked_name, picked_name == expect))

    os.makedirs(os.path.dirname(args.out_jpg), exist_ok=True)
    render_qa_dashboard(self_results, st_pass, st_total, golden_res, resolver_checks, args.out_jpg)

    summary = {
        "job_id": "REFINE_PG30_v9",
        "self_tests_passed": f"{st_pass}/{st_total}",
        "golden_score": golden_res["score"],
        "golden_gates": f"{golden_res['passed_count']}/12",
        "resolver_all_ok": all(ok for _, _, ok in resolver_checks),
        "qa_jpg": args.out_jpg,
        "qa_jpg_bytes": os.path.getsize(args.out_jpg),
    }
    print(json.dumps(summary, indent=2))
    assert st_pass == st_total, f"Self-tests failed: {st_pass}/{st_total}"
    assert golden_res["passed_count"] == 12, "Golden fixture did not pass 12/12!"
    assert summary["resolver_all_ok"], "Resolver checks failed!"
    print("PG30 v9.0 ALL CHECKS PASSED!")


if __name__ == "__main__":
    main()
