# -*- coding: utf-8 -*-
"""
Dựng 4 tài sản 3D PBR chi tiết cao (Stylized AAA — xóa bỏ khối phẳng gấp giấy)
bằng Blender 5.3 Headless, áp texture PBR vừa sinh từ AGY + Smooth/Bevel/Weighted normals:
  1. bld_palace.glb   (Level_1, Level_2, Level_3)
  2. bld_tower.glb    (Level_1, Level_2, Level_3 — mỗi cấp có node 'turret' đúng tên cho battle_engine.js)
  3. bld_house.glb    (Level_1, Level_2, Level_3)
  4. char_hero_an_duong_vuong.glb

Xuất trực tiếp .glb (Y-Up, min_y=0.0, JPEG-packed textures gọn nhẹ) và render 4 ảnh preview -> contact sheet.
"""

from __future__ import annotations

import json
import math
import os
import struct
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

TEX_DIR = Path(r"D:\MAA\SU_VIET_KIEN_QUOC_AULAC\OUTPUT\01_SAN_PHAM_TRUC_QUAN\SuViet_KienQuoc_AuLac\assets\textures")
MODEL_DIR = Path(r"D:\MAA\SU_VIET_KIEN_QUOC_AULAC\OUTPUT\01_SAN_PHAM_TRUC_QUAN\SuViet_KienQuoc_AuLac\assets\models")
QA_DIR = Path(r"D:\MAA\SU_VIET_KIEN_QUOC_AULAC\OUTPUT\02_NHAT_KY_HE_THONG_AI\GAME_QA")

MODEL_DIR.mkdir(parents=True, exist_ok=True)
QA_DIR.mkdir(parents=True, exist_ok=True)


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for col in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.lights, bpy.data.cameras):
        for item in list(col):
            try:
                col.remove(item)
            except Exception:
                pass


def load_image_cached(path: Path, colorspace: str) -> Optional[bpy.types.Image]:
    if not path.exists():
        return None
    for im in bpy.data.images:
        if im.filepath == str(path):
            im.colorspace_settings.name = colorspace
            return im
    im = bpy.data.images.load(str(path))
    im.colorspace_settings.name = colorspace
    return im


def make_pbr_tex_mat(
    name: str,
    tex_prefix: str,
    tint_rgb: Tuple[float, float, float] = (1.0, 1.0, 1.0),
    rough_mult: float = 1.0,
    metallic: float = 0.0,
    normal_strength: float = 0.85,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    diff_im = load_image_cached(TEX_DIR / f"{tex_prefix}_diffuse.jpg", "sRGB")
    norm_im = load_image_cached(TEX_DIR / f"{tex_prefix}_normal.jpg", "Non-Color")
    rough_im = load_image_cached(TEX_DIR / f"{tex_prefix}_roughness.jpg", "Non-Color")

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")

    if diff_im:
        tex_d = nt.nodes.new("ShaderNodeTexImage")
        tex_d.image = diff_im
        nt.links.new(tex_coord.outputs["UV"], tex_d.inputs["Vector"])
        if tint_rgb != (1.0, 1.0, 1.0):
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            in_fac = [s for s in mix.inputs if s.name == "Factor" and s.type == "VALUE"][0]
            in_a = [s for s in mix.inputs if s.name == "A" and s.type == "RGBA"][0]
            in_b = [s for s in mix.inputs if s.name == "B" and s.type == "RGBA"][0]
            out_res = [s for s in mix.outputs if s.name == "Result" and s.type == "RGBA"][0]
            in_fac.default_value = 1.0
            in_b.default_value = (*tint_rgb, 1.0)
            nt.links.new(tex_d.outputs["Color"], in_a)
            nt.links.new(out_res, bsdf.inputs["Base Color"])
        else:
            nt.links.new(tex_d.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (*tint_rgb, 1.0)

    if rough_im:
        tex_r = nt.nodes.new("ShaderNodeTexImage")
        tex_r.image = rough_im
        nt.links.new(tex_coord.outputs["UV"], tex_r.inputs["Vector"])
        if abs(rough_mult - 1.0) > 0.01:
            math_n = nt.nodes.new("ShaderNodeMath")
            math_n.operation = "MULTIPLY"
            math_n.use_clamp = True
            math_n.inputs[1].default_value = rough_mult
            nt.links.new(tex_r.outputs["Color"], math_n.inputs[0])
            nt.links.new(math_n.outputs["Value"], bsdf.inputs["Roughness"])
        else:
            nt.links.new(tex_r.outputs["Color"], bsdf.inputs["Roughness"])

    if norm_im:
        tex_n = nt.nodes.new("ShaderNodeTexImage")
        tex_n.image = norm_im
        nt.links.new(tex_coord.outputs["UV"], tex_n.inputs["Vector"])
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_strength
        nt.links.new(tex_n.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_solid_pbr_mat(
    name: str,
    rgba: Tuple[float, float, float, float],
    metallic: float = 0.0,
    roughness: float = 0.45,
    emission_rgb: Optional[Tuple[float, float, float]] = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission_rgb and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission_rgb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def hex_rgba(hex_str: str, a: float = 1.0) -> Tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r, g, b = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    # sRGB -> Linear cho Blender RGBA
    def to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (to_lin(r), to_lin(g), to_lin(b), a)


def build_palette() -> Dict[str, bpy.types.Material]:
    return {
        "stone": make_pbr_tex_mat("M_Stone_Coloa", "tex_ancient_stone_road", (0.92, 0.90, 0.86), rough_mult=1.05, normal_strength=0.95),
        "earth": make_pbr_tex_mat("M_Earth_Coloa", "tex_rammed_earth", (1.0, 0.96, 0.92), rough_mult=1.0, normal_strength=0.95),
        "wood": make_pbr_tex_mat("M_Ironwood_Carved", "tex_dark_wood_carved", (1.05, 0.95, 0.88), rough_mult=0.92, normal_strength=0.9),
        "roof": make_pbr_tex_mat("M_DongSon_Roof", "tex_dongson_roof_tiles", (1.05, 0.98, 0.94), rough_mult=0.95, normal_strength=1.05),
        "thatch": make_pbr_tex_mat("M_Thatch_Roof", "tex_rammed_earth", (1.16, 1.04, 0.72), rough_mult=1.08, normal_strength=0.75),
        "lacquer_red": make_solid_pbr_mat("M_Lacquer_Red", hex_rgba("#8e241d"), metallic=0.05, roughness=0.36),
        "bronze_gold": make_solid_pbr_mat("M_DongSon_Gold", hex_rgba("#d19c34"), metallic=0.84, roughness=0.28),
        "bronze_dark": make_solid_pbr_mat("M_DongSon_Bronze_Dark", hex_rgba("#7c5c26"), metallic=0.78, roughness=0.36),
        "patina_teal": make_solid_pbr_mat("M_Patina_Teal", hex_rgba("#437365"), metallic=0.35, roughness=0.48),
        "cloth_crimson": make_solid_pbr_mat("M_Cloth_Crimson", hex_rgba("#9c231c"), metallic=0.0, roughness=0.68),
        "skin": make_solid_pbr_mat("M_Hero_Skin", hex_rgba("#d69f76"), metallic=0.0, roughness=0.58),
        "leather": make_solid_pbr_mat("M_Leather_Dark", hex_rgba("#452b1b"), metallic=0.0, roughness=0.62),
        "glow_gold": make_solid_pbr_mat("M_Magic_Crossbow_Glow", hex_rgba("#ffd86b"), metallic=0.65, roughness=0.2, emission_rgb=(1.0, 0.72, 0.16), emission_strength=2.2),
        "wood_plain": make_solid_pbr_mat("M_Wood_Warm", hex_rgba("#6e4324"), metallic=0.0, roughness=0.66),
        "ceramic": make_solid_pbr_mat("M_Ceramic_Pot", hex_rgba("#9e5c3b"), metallic=0.0, roughness=0.48),
    }


def uv_box_project_bmesh(bm: bmesh.types.BMesh, uv_scale: float = 0.35) -> None:
    uv_layer = bm.loops.layers.uv.verify()
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * uv_scale, co.y * uv_scale
            elif ax >= ay and ax >= az:
                u, v = co.y * uv_scale, co.z * uv_scale
            else:
                u, v = co.x * uv_scale, co.z * uv_scale
            loop[uv_layer].uv = (u, v)


def finalize_bmesh_to_object(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    parent: Optional[bpy.types.Object],
    uv_scale: float = 0.35,
    split_angle_deg: float = 40.0,
) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv_box_project_bmesh(bm, uv_scale=uv_scale)

    # Tách cạnh sắc có góc nhị diện > split_angle_deg để Shade Smooth không bị đen mép khi sang glTF
    thresh = math.radians(split_angle_deg)
    sharp_edges = []
    for e in bm.edges:
        if len(e.link_faces) == 2:
            ang = e.calc_face_angle(0.0)
            if ang > thresh:
                sharp_edges.append(e)
    if sharp_edges:
        bmesh.ops.split_edges(bm, edges=sharp_edges)

    for f in bm.faces:
        f.smooth = True

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def add_bevel_box(
    name: str,
    size: Tuple[float, float, float],
    center_xy_zbase: Tuple[float, float, float],
    mat: bpy.types.Material,
    parent: bpy.types.Object,
    bevel: float = 0.06,
    rot_z: float = 0.0,
    uv_scale: float = 0.35,
) -> bpy.types.Object:
    sx, sy, sz = size
    cx, cy, zb = center_xy_zbase
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0.002 and min(sx, sy, sz) > bevel * 2.5:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    obj = finalize_bmesh_to_object(name, bm, mat, parent, uv_scale=uv_scale)
    obj.location = (cx, cy, zb + sz * 0.5)
    if rot_z:
        obj.rotation_euler = (0.0, 0.0, rot_z)
    return obj


def add_cyl(
    name: str,
    r_bot: float,
    r_top: float,
    h: float,
    segs: int,
    pos_zbase: Tuple[float, float, float],
    mat: bpy.types.Material,
    parent: bpy.types.Object,
    bevel: float = 0.015,
    rot_euler: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    uv_scale: float = 0.45,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=h
    )
    if bevel > 0.002 and h > bevel * 3:
        cap_edges = [e for e in bm.edges if e.is_contiguous and abs(e.verts[0].co.z - e.verts[1].co.z) < 0.01]
        if cap_edges:
            bmesh.ops.bevel(bm, geom=cap_edges, offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    obj = finalize_bmesh_to_object(name, bm, mat, parent, uv_scale=uv_scale)
    x, y, zb = pos_zbase
    obj.location = (x, y, zb + h * 0.5)
    if rot_euler != (0.0, 0.0, 0.0):
        obj.rotation_euler = rot_euler
    return obj


def add_curved_dongson_roof(
    name: str,
    w: float,
    d: float,
    h: float,
    z_eave: float,
    mat_roof: bpy.types.Material,
    mat_trim: bpy.types.Material,
    parent: bpy.types.Object,
    thickness: float = 0.16,
    eave_flare: float = 0.65,
    nx: int = 18,
    ny: int = 12,
    add_ridge_decor: bool = True,
    mat_gold: Optional[bpy.types.Material] = None,
    center_xy: Tuple[float, float] = (0.0, 0.0),
) -> None:
    """
    Mái đao cong hình thuyền Đông Sơn thật bằng lưới BMesh mượt:
    - Hai mái dốc có độ võng lõm tự nhiên theo phương ngang & phương dọc.
    - 4 góc đao hất cong vút lên đặc trưng kiến trúc Việt cổ.
    - Có bờ nóc, bờ chảy và tượng Chim Lạc / Mặt trời Đông Sơn.
    """
    bm = bmesh.new()
    top_grid: List[List[bmesh.types.BMVert]] = []
    bot_grid: List[List[bmesh.types.BMVert]] = []

    for ix in range(nx + 1):
        u = (ix / nx) * 2.0 - 1.0  # -1..1 (chiều rộng trái-phải)
        row_t = []
        row_b = []
        for iy in range(ny + 1):
            v = (iy / ny) * 2.0 - 1.0  # -1..1 (chiều sâu trước-sau)
            # Độ dốc chính theo chiều sâu |v| -> 0 ở nóc, 1 ở diềm mái
            # Dạng võng mềm (concavity) + hất góc đao ở |u|>0.55 và |v|>0.55
            slope = (1.0 - abs(v)) ** 1.32
            # Bờ nóc hơi võng hình thuyền ở giữa, cong vút ở 2 đầu hồi
            boat_saddle = 0.28 * (u * u)
            corner_kick = eave_flare * (abs(u) ** 2.2) * (abs(v) ** 1.8)
            x = u * (w * 0.5) * (1.0 + 0.06 * (abs(v) ** 2))
            y = v * (d * 0.5) * (1.0 + 0.04 * (abs(u) ** 2))
            z = z_eave + h * slope + boat_saddle + corner_kick
            row_t.append(bm.verts.new((x, y, z)))
            row_b.append(bm.verts.new((x, y, z - thickness)))
        top_grid.append(row_t)
        bot_grid.append(row_b)

    for ix in range(nx):
        for iy in range(ny):
            bm.faces.new((top_grid[ix][iy], top_grid[ix + 1][iy], top_grid[ix + 1][iy + 1], top_grid[ix][iy + 1]))
            bm.faces.new((bot_grid[ix][iy], bot_grid[ix][iy + 1], bot_grid[ix + 1][iy + 1], bot_grid[ix + 1][iy]))

    # Bịt diềm quanh 4 cạnh mái
    for ix in range(nx):
        bm.faces.new((top_grid[ix][0], bot_grid[ix][0], bot_grid[ix + 1][0], top_grid[ix + 1][0]))
        bm.faces.new((top_grid[ix + 1][ny], bot_grid[ix + 1][ny], bot_grid[ix][ny], top_grid[ix][ny]))
    for iy in range(ny):
        bm.faces.new((top_grid[0][iy + 1], bot_grid[0][iy + 1], bot_grid[0][iy], top_grid[0][iy]))
        bm.faces.new((top_grid[nx][iy], bot_grid[nx][iy], bot_grid[nx][iy + 1], top_grid[nx][iy + 1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv_layer = bm.loops.layers.uv.verify()
    for ix in range(nx):
        for iy in range(ny):
            pass
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_layer].uv = (co.x * 0.55, co.y * 0.55)

    for f in bm.faces:
        f.smooth = True

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat_roof)
    obj.parent = parent
    obj.location = (center_xy[0], center_xy[1], 0.0)

    # Bờ nóc cong đồng/sơn son
    ridge_bm = bmesh.new()
    prev_ring = None
    segs_r = 16
    for ix in range(segs_r + 1):
        u = (ix / segs_r) * 2.0 - 1.0
        x = u * (w * 0.51)
        z = z_eave + h + 0.28 * (u * u) + 0.08
        r_pts = [
            Vector((x, -0.14, z - 0.05)),
            Vector((x, 0.14, z - 0.05)),
            Vector((x, 0.10, z + 0.16)),
            Vector((x, -0.10, z + 0.16)),
        ]
        ring = [ridge_bm.verts.new(p) for p in r_pts]
        if prev_ring:
            for k in range(4):
                kn = (k + 1) % 4
                ridge_bm.faces.new((prev_ring[k], prev_ring[kn], ring[kn], ring[k]))
        else:
            ridge_bm.faces.new(ring[::-1])
        prev_ring = ring
    if prev_ring:
        ridge_bm.faces.new(prev_ring)
    r_obj = finalize_bmesh_to_object(f"{name}_Ridge", ridge_bm, mat_trim, parent, uv_scale=0.5, split_angle_deg=45.0)
    r_obj.location = (center_xy[0], center_xy[1], 0.0)

    if add_ridge_decor and mat_gold:
        z_top = z_eave + h + 0.28
        # Đĩa mặt trời Đông Sơn ở giữa bờ nóc
        add_cyl(
            f"{name}_SunDisc",
            0.34, 0.34, 0.10, 16,
            (center_xy[0], center_xy[1], z_top + 0.12),
            mat_gold, parent, bevel=0.02, rot_euler=(math.pi * 0.5, 0.0, 0.0)
        )
        # 2 Chim Lạc vàng đồng đậu 2 đầu nóc hướng ra ngoài
        for side in (-1.0, 1.0):
            bx = center_xy[0] + side * (w * 0.38)
            by = center_xy[1]
            bz = z_eave + h + 0.28 * (0.76 ** 2) + 0.16
            add_cyl(f"{name}_LacBody_{side}", 0.08, 0.12, 0.36, 8, (bx, by, bz), mat_gold, parent, bevel=0.01)
            add_bevel_box(f"{name}_LacWings_{side}", (0.52, 0.12, 0.16), (bx, by, bz + 0.22), mat_gold, parent, bevel=0.02, rot_z=0.0)
            add_cyl(f"{name}_LacHead_{side}", 0.06, 0.02, 0.32, 8, (bx + side * 0.12, by, bz + 0.28), mat_gold, parent, bevel=0.005, rot_euler=(0.0, side * 0.5, 0.0))


def build_palace_level(lvl: int, pal: Dict[str, bpy.types.Material], root: bpy.types.Object) -> None:
    # Bệ tam cấp đá cổ vát mép + bậc thềm mặt trước (-Y trong Blender = +Z Three.js)
    add_bevel_box(f"Plinth1_L{lvl}", (11.6, 11.2, 0.55), (0, 0, 0.0), pal["stone"], root, bevel=0.07)
    add_bevel_box(f"Plinth2_L{lvl}", (9.8, 9.2, 0.50), (0, 0, 0.55), pal["stone"], root, bevel=0.06)
    add_bevel_box(f"Plinth3_L{lvl}", (8.6, 7.6, 0.40), (0, 0, 1.05), pal["stone"], root, bevel=0.05)

    # Bậc thang chính điện hướng mặt trước (-Y)
    for step_i in range(6):
        st_z = step_i * 0.24
        st_y = -5.6 + step_i * 0.34
        add_bevel_box(f"Stair_{step_i}_L{lvl}", (3.2, 0.42, 0.26), (0, st_y, st_z), pal["stone"], root, bevel=0.03)
    for sx in (-1.75, 1.75):
        add_bevel_box(f"StairRail_{sx}_L{lvl}", (0.28, 2.2, 0.75), (sx, -4.7, 0.35), pal["stone"], root, bevel=0.04)

    z_floor = 1.45
    body_h = 2.5 + (lvl - 1) * 0.35
    # Khối điện gỗ chạm khắc
    add_bevel_box(f"HallBody_L{lvl}", (7.2, 5.6, body_h), (0, 0.2, z_floor), pal["wood"], root, bevel=0.06)
    # Cửa chính sơn son thếp vàng
    add_bevel_box(f"MainDoor_L{lvl}", (2.2, 0.18, body_h * 0.78), (0, -2.62, z_floor), pal["lacquer_red"], root, bevel=0.03)
    add_bevel_box(f"DoorFrame_L{lvl}", (2.5, 0.22, 0.18), (0, -2.64, z_floor + body_h * 0.76), pal["bronze_gold"], root, bevel=0.02)

    # Hàng cột tròn sơn son chân tảng đá bao quanh hiên
    col_xs = [-3.6, -1.8, 1.8, 3.6]
    for cx in col_xs:
        for cy in (-3.25, 3.35):
            add_cyl(f"ColBase_{cx}_{cy}_L{lvl}", 0.30, 0.24, 0.24, 12, (cx, cy, z_floor), pal["stone"], root, bevel=0.02)
            add_cyl(f"Col_{cx}_{cy}_L{lvl}", 0.19, 0.17, body_h + 0.15, 14, (cx, cy, z_floor + 0.22), pal["lacquer_red"], root, bevel=0.015)

    # Mái tầng 1 cong hình thuyền Đông Sơn
    add_curved_dongson_roof(
        f"Roof1_L{lvl}",
        w=10.2, d=8.8, h=2.45, z_eave=z_floor + body_h - 0.1,
        mat_roof=pal["roof"] if lvl >= 2 else pal["thatch"],
        mat_trim=pal["bronze_gold"] if lvl >= 2 else pal["lacquer_red"],
        parent=root, thickness=0.18, eave_flare=0.72,
        add_ridge_decor=(lvl == 1), mat_gold=pal["bronze_gold"]
    )

    if lvl >= 2:
        z_l2 = z_floor + body_h + 1.15
        add_bevel_box(f"UpperHall_L{lvl}", (4.8, 3.8, 1.85), (0, 0.1, z_l2), pal["wood"], root, bevel=0.05)
        for cx in (-2.4, -0.8, 0.8, 2.4):
            add_cyl(f"UpCol_{cx}_L{lvl}", 0.13, 0.12, 1.8, 10, (cx, -2.0, z_l2), pal["lacquer_red"], root, bevel=0.01)
        add_bevel_box(f"UpBalustrade_L{lvl}", (5.3, 0.18, 0.55), (0, -2.05, z_l2), pal["lacquer_red"], root, bevel=0.02)
        add_curved_dongson_roof(
            f"Roof2_L{lvl}",
            w=7.2, d=6.2, h=2.15, z_eave=z_l2 + 1.75,
            mat_roof=pal["roof"], mat_trim=pal["bronze_gold"],
            parent=root, thickness=0.16, eave_flare=0.68,
            add_ridge_decor=True, mat_gold=pal["bronze_gold"]
        )

    if lvl >= 3:
        # 2 lầu trống đồng hai bên góc trước (đẩy gọn ra ngoài mái tầng 1, cột nằm gọn dưới mái STRoof)
        for sx in (-5.05, 5.05):
            add_bevel_box(f"SideTowerBase_{sx}", (2.25, 2.25, 1.45), (sx, -4.35, 0.0), pal["stone"], root, bevel=0.06)
            for px in (sx - 0.62, sx + 0.62):
                for py in (-4.97, -3.73):
                    add_cyl(f"STCol_{px:.2f}_{py:.2f}", 0.11, 0.10, 1.85, 10, (px, py, 1.45), pal["lacquer_red"], root)
            add_curved_dongson_roof(
                f"STRoof_{sx}",
                w=2.85, d=2.85, h=1.18, z_eave=3.20,
                mat_roof=pal["roof"], mat_trim=pal["bronze_gold"],
                parent=root, thickness=0.12, eave_flare=0.45,
                nx=10, ny=8, add_ridge_decor=False, center_xy=(sx, -4.35)
            )
            add_cyl(f"BronzeDrum_{sx}", 0.42, 0.46, 0.55, 16, (sx, -4.35, 1.45), pal["bronze_gold"], root, bevel=0.02)


def build_tower_level(lvl: int, pal: Dict[str, bpy.types.Material], root: bpy.types.Object) -> None:
    base_w = 3.8 + (lvl - 1) * 0.45
    stone_h = 1.6 + (lvl - 1) * 0.85
    # Chân bệ đá tảng vát cạnh + 4 trụ góc đá giật cấp giống concept
    add_bevel_box(f"StoneBase_L{lvl}", (base_w, base_w, stone_h), (0, 0, 0.0), pal["stone"], root, bevel=0.08)
    for gx in (-base_w * 0.46, base_w * 0.46):
        for gy in (-base_w * 0.46, base_w * 0.46):
            add_bevel_box(f"Buttress_{gx:.2f}_{gy:.2f}_L{lvl}", (0.55, 0.55, stone_h * 0.85), (gx, gy, 0.0), pal["stone"], root, bevel=0.05)
    add_bevel_box(f"StoneCornice_L{lvl}", (base_w + 0.42, base_w + 0.42, 0.28), (0, 0, stone_h), pal["stone"], root, bevel=0.05)

    # Khung giàn gỗ lim 4 cột + giằng chéo chữ X từng mặt
    z_timber = stone_h + 0.28
    timber_h = 2.55
    off = base_w * 0.36
    for px in (-off, off):
        for py in (-off, off):
            add_cyl(f"Post_{px:.2f}_{py:.2f}_L{lvl}", 0.19, 0.17, timber_h, 12, (px, py, z_timber), pal["wood"], root, bevel=0.015)

    diag_len = math.hypot(off * 2, timber_h)
    ang_d = math.atan2(timber_h, off * 2)
    for side in (-1.0, 1.0):
        for sgn in (-1.0, 1.0):
            # Giằng mặt trước/sau (song song X)
            bx = add_bevel_box(
                f"BraceX_{side}_{sgn}_L{lvl}", (diag_len * 0.88, 0.12, 0.14),
                (0.0, side * off, z_timber + timber_h * 0.5 - 0.07), pal["wood"], root, bevel=0.02
            )
            bx.rotation_euler = (0.0, sgn * ang_d, 0.0)
            # Giằng mặt trái/phải (song song Y)
            by = add_bevel_box(
                f"BraceY_{side}_{sgn}_L{lvl}", (0.12, diag_len * 0.88, 0.14),
                (side * off, 0.0, z_timber + timber_h * 0.5 - 0.07), pal["wood"], root, bevel=0.02
            )
            by.rotation_euler = (sgn * ang_d, 0.0, 0.0)

    # Sàn bắn + lan can con tiện sơn son thoáng để thấy rõ Đại Liên Nỏ
    z_deck = z_timber + timber_h
    add_bevel_box(f"Deck_L{lvl}", (base_w + 0.55, base_w + 0.55, 0.32), (0, 0, z_deck), pal["wood"], root, bevel=0.05)
    rw = base_w + 0.45
    for ry in (-rw * 0.47, rw * 0.47):
        add_bevel_box(f"RailTopFB_{ry:.2f}_L{lvl}", (rw, 0.14, 0.14), (0, ry, z_deck + 0.80), pal["lacquer_red"], root, bevel=0.02)
        add_bevel_box(f"RailLowFB_{ry:.2f}_L{lvl}", (rw, 0.14, 0.18), (0, ry, z_deck + 0.32), pal["lacquer_red"], root, bevel=0.02)
    for rx in (-rw * 0.47, rw * 0.47):
        add_bevel_box(f"RailTopLR_{rx:.2f}_L{lvl}", (0.14, rw, 0.14), (rx, 0, z_deck + 0.80), pal["lacquer_red"], root, bevel=0.02)
        add_bevel_box(f"RailLowLR_{rx:.2f}_L{lvl}", (0.14, rw, 0.18), (rx, 0, z_deck + 0.32), pal["lacquer_red"], root, bevel=0.02)
    for gx in (-rw * 0.47, 0.0, rw * 0.47):
        for gy in (-rw * 0.47, rw * 0.47):
            add_bevel_box(f"RailPostFB_{gx:.2f}_{gy:.2f}_L{lvl}", (0.16, 0.16, 0.62), (gx, gy, z_deck + 0.32), pal["lacquer_red"], root, bevel=0.02)
    for gy in (0.0,):
        for gx in (-rw * 0.47, rw * 0.47):
            add_bevel_box(f"RailPostLR_{gx:.2f}_{gy:.2f}_L{lvl}", (0.16, 0.16, 0.62), (gx, gy, z_deck + 0.32), pal["lacquer_red"], root, bevel=0.02)

    if lvl >= 2:
        for px in (-off, off):
            add_cyl(f"CanopyPost_{px:.2f}_L{lvl}", 0.12, 0.11, 2.0, 10, (px, off * 0.72, z_deck + 0.32), pal["lacquer_red"], root)
            add_cyl(f"CanopyPostF_{px:.2f}_L{lvl}", 0.12, 0.11, 2.0, 10, (px, -off * 0.15, z_deck + 0.32), pal["lacquer_red"], root)
        add_curved_dongson_roof(
            f"TowerRoof_L{lvl}",
            w=base_w + 1.25, d=base_w * 0.85, h=1.45, z_eave=z_deck + 2.25,
            mat_roof=pal["roof"] if lvl >= 3 else pal["thatch"],
            mat_trim=pal["bronze_gold"],
            parent=root, thickness=0.14, eave_flare=0.52,
            nx=12, ny=8, add_ridge_decor=(lvl >= 3), mat_gold=pal["bronze_gold"]
        )

    # NODE 'turret' — KHỚP CHÍNH XÁC TÊN CHO battle_engine.js XOAY THEO ĐỊCH
    turret = bpy.data.objects.new("turret", None)
    turret.empty_display_type = "PLAIN_AXES"
    bpy.context.scene.collection.objects.link(turret)
    turret.parent = root
    turret_z = z_deck + 0.38
    turret.location = (0.0, 0.0, turret_z)

    add_cyl(f"TurretPedestal_L{lvl}", 0.55, 0.42, 0.58, 14, (0, 0, 0.0), pal["bronze_dark"], turret, bevel=0.02)
    add_bevel_box(f"CrossbowStock_L{lvl}", (0.48, 2.35, 0.38), (0, -0.25, 0.52), pal["wood"], turret, bevel=0.05)
    add_bevel_box(f"CrossbowInlay_L{lvl}", (0.54, 1.5, 0.14), (0, -0.4, 0.82), pal["bronze_gold"], turret, bevel=0.02)
    bow_span = 1.25 + (lvl - 1) * 0.28
    for sx in (-1.0, 1.0):
        add_bevel_box(
            f"BowArm_{sx}_L{lvl}", (bow_span, 0.22, 0.20),
            (sx * bow_span * 0.52, -1.0, 0.68),
            pal["bronze_gold"], turret, bevel=0.03, rot_z=sx * 0.28
        )
    for ax in (-0.18, 0.0, 0.18):
        add_cyl(
            f"MagicBolt_{ax}_L{lvl}", 0.04, 0.04, 1.85, 8,
            (ax, -0.50, 0.94), pal["glow_gold"] if lvl >= 3 else pal["bronze_gold"], turret,
            bevel=0.005, rot_euler=(math.pi * 0.5, 0.0, 0.0)
        )


def build_house_level(lvl: int, pal: Dict[str, bpy.types.Material], root: bpy.types.Object) -> None:
    z_deck = 1.15
    for cx in (-2.1, 0.0, 2.1):
        for cy in (-1.5, 1.5):
            add_cyl(f"Stilt_{cx}_{cy}_L{lvl}", 0.16, 0.14, z_deck + 0.15, 10, (cx, cy, 0.0), pal["wood"], root, bevel=0.015)

    add_bevel_box(f"DeckFloor_L{lvl}", (5.4, 4.4, 0.28), (0, 0, z_deck), pal["wood"], root, bevel=0.05)
    # Thang nối sát mép hiên (-2.2)
    for st in range(4):
        add_bevel_box(f"Ladder_{st}_L{lvl}", (1.25, 0.36, 0.14), (0, -3.0 + st * 0.27, 0.12 + st * 0.27), pal["wood_plain"], root, bevel=0.02)
    for sx in (-0.68, 0.68):
        lr = add_bevel_box(f"LadderRail_{sx}_L{lvl}", (0.10, 1.55, 0.14), (sx, -2.55, 0.55), pal["wood"], root, bevel=0.02)
        lr.rotation_euler = (-0.72, 0.0, 0.0)

    wall_h = 1.75 + (lvl - 1) * 0.25
    add_bevel_box(f"HouseBody_L{lvl}", (4.3, 3.3, wall_h), (0, 0.1, z_deck + 0.28), pal["wood"], root, bevel=0.06)
    add_bevel_box(f"HouseDoor_L{lvl}", (1.1, 0.14, wall_h * 0.72), (0, -1.58, z_deck + 0.28), pal["lacquer_red"], root, bevel=0.02)

    add_curved_dongson_roof(
        f"HouseRoof_L{lvl}",
        w=6.2 + (lvl - 1) * 0.4, d=5.0 + (lvl - 1) * 0.3, h=2.05,
        z_eave=z_deck + 0.28 + wall_h - 0.1,
        mat_roof=pal["roof"] if lvl >= 3 else pal["thatch"],
        mat_trim=pal["bronze_gold"] if lvl >= 2 else pal["lacquer_red"],
        parent=root, thickness=0.14, eave_flare=0.58,
        nx=14, ny=10, add_ridge_decor=(lvl >= 3), mat_gold=pal["bronze_gold"]
    )

    if lvl >= 2:
        # Chái hiên bên hông có cột gỗ & sàn mở (không để cục hộp đặc)
        for ax in (2.3, 3.6):
            for ay in (-0.9, 1.1):
                add_cyl(f"AnnexStilt_{ax}_{ay}_L{lvl}", 0.11, 0.10, z_deck + 1.35, 8, (ax, ay, 0.0), pal["wood"], root)
        add_bevel_box(f"AnnexFloor_L{lvl}", (1.6, 2.3, 0.22), (2.95, 0.1, z_deck - 0.15), pal["wood_plain"], root, bevel=0.03)
        add_curved_dongson_roof(
            f"AnnexRoof_L{lvl}",
            w=2.3, d=2.8, h=0.95, z_eave=z_deck + 1.25,
            mat_roof=pal["thatch"], mat_trim=pal["wood"],
            parent=root, thickness=0.11, eave_flare=0.25,
            nx=10, ny=8, add_ridge_decor=False, center_xy=(2.95, 0.1)
        )
        add_cyl(f"Pot1_L{lvl}", 0.24, 0.18, 0.55, 12, (-1.8, -1.8, z_deck + 0.28), pal["ceramic"], root, bevel=0.02)


def build_hero_adv(pal: Dict[str, bpy.types.Material]) -> bpy.types.Object:
    root = bpy.data.objects.new("Hero_AnDuongVuong", None)
    bpy.context.scene.collection.objects.link(root)

    for sx in (-0.28, 0.28):
        add_cyl(f"Boot_{sx}", 0.16, 0.14, 0.65, 12, (sx, 0.0, 0.0), pal["leather"], root, bevel=0.02)
        add_cyl(f"Greave_{sx}", 0.16, 0.18, 0.45, 12, (sx, -0.02, 0.55), pal["bronze_gold"], root, bevel=0.02)

    add_cyl("WaistTasset", 0.56, 0.44, 0.58, 16, (0.0, 0.0, 0.90), pal["cloth_crimson"], root, bevel=0.02)
    add_cyl("ScaleSkirt", 0.52, 0.45, 0.42, 16, (0.0, 0.0, 0.98), pal["bronze_dark"], root, bevel=0.02)
    add_cyl("TorsoArmor", 0.44, 0.54, 0.88, 16, (0.0, 0.0, 1.38), pal["bronze_gold"], root, bevel=0.03)
    # Mặt trời Đông Sơn đặt tách hẳn phía trước ngực (-0.52) tránh chìm giao
    add_cyl("ChestMedallion", 0.22, 0.20, 0.10, 18, (0.0, -0.52, 1.85), pal["glow_gold"], root, bevel=0.02, rot_euler=(math.pi * 0.5, 0.0, 0.0))

    # Cầu vai bo cầu mượt + tay
    for sx in (-0.58, 0.58):
        bm_sp = bmesh.new()
        bmesh.ops.create_icosphere(bm_sp, subdivisions=2, radius=0.25)
        bmesh.ops.scale(bm_sp, vec=(1.15, 0.95, 0.85), verts=bm_sp.verts)
        sp_obj = finalize_bmesh_to_object(f"Pauldron_{sx}", bm_sp, pal["bronze_gold"], root, split_angle_deg=60.0)
        sp_obj.location = (sx, 0.0, 2.08)
        add_cyl(f"Arm_{sx}", 0.14, 0.12, 0.68, 12, (sx * 1.02, -0.14, 1.38), pal["cloth_crimson"], root, bevel=0.015, rot_euler=(0.45, 0.0, 0.0))

    bm = bmesh.new()
    nx_c, nz_c = 10, 10
    grid = []
    for iz in range(nz_c + 1):
        tz = iz / nz_c
        z = 0.22 + tz * 1.92
        y_base = 0.38 + (1.0 - tz) * 0.42
        half_w = 0.48 + (1.0 - tz) * 0.35
        row = []
        for ix in range(nx_c + 1):
            tx = (ix / nx_c) * 2.0 - 1.0
            wave = 0.10 * math.sin(tx * math.pi * 2.5) * (1.0 - tz * 0.7)
            row.append(bm.verts.new((tx * half_w, y_base + wave, z)))
        grid.append(row)
    for iz in range(nz_c):
        for ix in range(nx_c):
            bm.faces.new((grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]))
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.08)
    finalize_bmesh_to_object("RoyalCloakWave", bm, pal["cloth_crimson"], root, uv_scale=0.5, split_angle_deg=55.0)

    add_cyl("HeroHead", 0.25, 0.24, 0.48, 14, (0.0, -0.02, 2.24), pal["skin"], root, bevel=0.03)
    add_bevel_box("HeroBeard", (0.28, 0.18, 0.22), (0.0, -0.22, 2.22), pal["leather"], root, bevel=0.03)
    add_cyl("HelmetDome", 0.30, 0.21, 0.34, 16, (0.0, 0.0, 2.58), pal["bronze_gold"], root, bevel=0.025)
    add_bevel_box("HelmetBrow", (0.48, 0.24, 0.10), (0.0, -0.18, 2.55), pal["bronze_dark"], root, bevel=0.02)
    # Cánh mũ Chim Lạc bẹt mảnh vút về sau
    for sx in (-1.0, 1.0):
        w_obj = add_bevel_box(f"HelmetWing_{sx}", (0.06, 0.36, 0.56), (sx * 0.29, 0.12, 2.78), pal["bronze_gold"], root, bevel=0.015)
        w_obj.rotation_euler = (-0.58, sx * 0.32, 0.0)
    for fi, ang in enumerate((-0.34, -0.17, 0.0, 0.17, 0.34)):
        add_cyl(f"Plume_{fi}", 0.06, 0.015, 0.56 - abs(ang) * 0.35, 8, (math.sin(ang) * 0.18, 0.06, 2.86), pal["cloth_crimson"] if fi % 2 == 1 else pal["bronze_gold"], root, bevel=0.005, rot_euler=(-0.18, ang, 0.0))

    add_bevel_box("MagicCrossbow_Stock", (0.20, 1.35, 0.20), (0.58, -0.62, 1.48), pal["wood"], root, bevel=0.03)
    add_bevel_box("MagicCrossbow_Core", (0.26, 0.72, 0.12), (0.58, -0.75, 1.62), pal["bronze_gold"], root, bevel=0.02)
    for sx in (-1.0, 1.0):
        add_bevel_box(f"MagicCrossbow_Arc_{sx}", (0.62, 0.14, 0.12), (0.58 + sx * 0.32, -1.16, 1.56), pal["glow_gold"], root, bevel=0.02, rot_z=sx * 0.32)

    return root


def collect_hierarchy(root_obj: bpy.types.Object) -> List[bpy.types.Object]:
    out = [root_obj]
    for ch in root_obj.children:
        out.extend(collect_hierarchy(ch))
    return out


def export_selected_glb(objs: List[bpy.types.Object], out_path: Path) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_jpeg_quality=88,
        export_normals=True,
        export_texcoords=True,
    )


def inspect_glb_header(glb_path: Path) -> Dict[str, object]:
    data = glb_path.read_bytes()
    magic, version, length = struct.unpack("<4sII", data[:12])
    chunk_len, chunk_type = struct.unpack("<II", data[12:20])
    gltf_json = json.loads(data[20:20 + chunk_len].decode("utf-8"))
    node_names = [n.get("name", "") for n in gltf_json.get("nodes", [])]
    min_y = min((acc.get("min", [0, 999, 0])[1] for acc in gltf_json.get("accessors", []) if acc.get("type") == "VEC3" and "min" in acc), default=0.0)
    return {
        "file": glb_path.name,
        "kb": round(glb_path.stat().st_size / 1024.0, 1),
        "nodes_sample": node_names[:20],
        "has_turret": "turret" in node_names,
        "has_levels": all(f"Level_{i}" in node_names for i in (1, 2, 3)),
        "min_y": round(float(min_y), 4),
    }


def setup_studio_render_and_snap(focus_objs: List[bpy.types.Object], target_center: Vector, cam_dist: float, out_jpg: Path) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 800
    scene.render.resolution_y = 640
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 95

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.14, 0.13, 0.12, 1.0)
        bg.inputs[1].default_value = 1.2

    def add_sun(name: str, rot_deg: Tuple[float, float, float], energy: float, col: Tuple[float, float, float]):
        ld = bpy.data.lights.new(name, type="SUN")
        ld.energy = energy
        ld.color = col
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        return lo

    l1 = add_sun("KeySun", (50, 0, -40), 3.6, (1.0, 0.92, 0.80))
    l2 = add_sun("FillRim", (65, 0, 140), 1.4, (0.68, 0.82, 1.0))

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 42
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    cam_pos = target_center + Vector((cam_dist * 0.62, -cam_dist * 0.72, cam_dist * 0.48))
    cam_obj.location = cam_pos
    direction = target_center - cam_pos
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    # Ẩn các object khác không thuộc focus_objs
    focus_set = {o.name for o in focus_objs}
    prev_hide = {}
    for o in bpy.data.objects:
        if o.type in ("MESH", "EMPTY"):
            prev_hide[o.name] = o.hide_render
            o.hide_render = o.name not in focus_set

    scene.render.filepath = str(out_jpg)
    bpy.ops.render.render(write_still=True)

    for o in bpy.data.objects:
        if o.name in prev_hide:
            o.hide_render = prev_hide[o.name]
    for tmp in (l1, l2, cam_obj):
        bpy.data.objects.remove(tmp, do_unlink=True)


def stitch_preview_sheet(paths: List[Tuple[str, Path]], out_sheet: Path) -> None:
    try:
        from PIL import Image, ImageDraw, ImageFont
    except Exception:
        return
    pad, hdr, tw = 20, 40, 720
    ims = []
    for label, p in paths:
        im = Image.open(p).convert("RGB")
        nh = int(im.height * (tw / im.width))
        ims.append((label, im.resize((tw, nh), Image.Resampling.LANCZOS)))
    cols = 2
    rows = 2
    rh = max(im.height for _, im in ims) + hdr
    canvas = Image.new("RGB", (cols * tw + (cols + 1) * pad, rows * rh + (rows + 1) * pad), (22, 18, 15))
    draw = ImageDraw.Draw(canvas)
    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 20)
    except Exception:
        font = ImageFont.load_default()
    for i, (label, im) in enumerate(ims):
        r, c = i // cols, i % cols
        x = pad + c * (tw + pad)
        y = pad + r * (rh + pad)
        draw.text((x + 6, y + 8), label, fill=(244, 214, 120), font=font)
        canvas.paste(im, (x, y + hdr))
    canvas.save(out_sheet, format="JPEG", quality=95, subsampling=0, optimize=True)


def main() -> None:
    clear_scene()
    pal = build_palette()
    previews: List[Tuple[str, Path]] = []
    reports = []

    # 1. bld_palace.glb (Level_1..3)
    palace_objs: List[bpy.types.Object] = []
    palace_l3 = None
    for lvl in (1, 2, 3):
        lvl_root = bpy.data.objects.new(f"Level_{lvl}", None)
        bpy.context.scene.collection.objects.link(lvl_root)
        build_palace_level(lvl, pal, lvl_root)
        ch = collect_hierarchy(lvl_root)
        palace_objs.extend(ch)
        if lvl == 3:
            palace_l3 = ch
    export_selected_glb(palace_objs, MODEL_DIR / "bld_palace.glb")
    reports.append(inspect_glb_header(MODEL_DIR / "bld_palace.glb"))
    p_jpg = QA_DIR / "blender_preview_palace.jpg"
    setup_studio_render_and_snap(palace_l3, Vector((0, -0.5, 3.6)), 23.5, p_jpg)
    previews.append(("1. Điện An Dương Vương Cấp 3 (Blender PBR)", p_jpg))

    # 2. bld_tower.glb (Level_1..3 + turret)
    clear_scene()
    pal = build_palette()
    tower_objs: List[bpy.types.Object] = []
    tower_l3 = None
    for lvl in (1, 2, 3):
        lvl_root = bpy.data.objects.new(f"Level_{lvl}", None)
        bpy.context.scene.collection.objects.link(lvl_root)
        build_tower_level(lvl, pal, lvl_root)
        ch = collect_hierarchy(lvl_root)
        tower_objs.extend(ch)
        if lvl == 3:
            tower_l3 = ch
    export_selected_glb(tower_objs, MODEL_DIR / "bld_tower.glb")
    reports.append(inspect_glb_header(MODEL_DIR / "bld_tower.glb"))
    t_jpg = QA_DIR / "blender_preview_tower.jpg"
    setup_studio_render_and_snap(tower_l3, Vector((0, 0, 4.4)), 17.5, t_jpg)
    previews.append(("2. Tháp Nỏ Liên Châu Cấp 3 (Blender PBR)", t_jpg))

    # 3. bld_house.glb (Level_1..3)
    clear_scene()
    pal = build_palette()
    house_objs: List[bpy.types.Object] = []
    house_l3 = None
    for lvl in (1, 2, 3):
        lvl_root = bpy.data.objects.new(f"Level_{lvl}", None)
        bpy.context.scene.collection.objects.link(lvl_root)
        build_house_level(lvl, pal, lvl_root)
        ch = collect_hierarchy(lvl_root)
        house_objs.extend(ch)
        if lvl == 3:
            house_l3 = ch
    export_selected_glb(house_objs, MODEL_DIR / "bld_house.glb")
    reports.append(inspect_glb_header(MODEL_DIR / "bld_house.glb"))
    h_jpg = QA_DIR / "blender_preview_house.jpg"
    setup_studio_render_and_snap(house_l3, Vector((0.3, -0.2, 2.5)), 12.8, h_jpg)
    previews.append(("3. Nhà Sàn Lạc Việt Cấp 3 (Blender PBR)", h_jpg))

    # 4. char_hero_an_duong_vuong.glb
    clear_scene()
    pal = build_palette()
    hero_root = build_hero_adv(pal)
    hero_objs = collect_hierarchy(hero_root)
    export_selected_glb(hero_objs, MODEL_DIR / "char_hero_an_duong_vuong.glb")
    reports.append(inspect_glb_header(MODEL_DIR / "char_hero_an_duong_vuong.glb"))
    a_jpg = QA_DIR / "blender_preview_hero.jpg"
    setup_studio_render_and_snap(hero_objs, Vector((0, -0.2, 1.5)), 5.4, a_jpg)
    previews.append(("4. Tướng An Dương Vương (Blender PBR)", a_jpg))

    sheet_path = QA_DIR / "blender_pbr_pilot_sheet.jpg"
    stitch_preview_sheet(previews, sheet_path)
    (QA_DIR / "BLENDER_EXPORT_REPORT.json").write_text(json.dumps(reports, ensure_ascii=False, indent=2), encoding="utf-8")
    print("BLENDER_EXPORT_DONE:", json.dumps(reports, ensure_ascii=False))


if __name__ == "__main__":
    main()
