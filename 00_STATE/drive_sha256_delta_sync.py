#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
================================================================================
drive_sha256_delta_sync.py (v2.0) — Bộ Đồng Bộ SHA-256 Delta Tổng Quát (Project-Agnostic)
================================================================================
Đọc cấu hình động từ `00_STATE/PROJECT_CONFIG.json` (không hardcode tên hay ID
của bất kỳ dự án cũ nào). Hỗ trợ:
  - `--status`     : Kiểm định file hợp lệ, file đổi SHA-256 và mục rác bị chặn.
  - `--push`       : Đồng bộ SHA-256 delta các file chốt lên Google Drive (update in-place).
  - `--pull`       : Kéo các file mới/thay đổi từ Drive về workspace cục bộ (tự động export
                     Google Docs -> UTF-8 text sạch BOM và Google Sheets -> CSV nếu Gemini Web
                     lưu file dưới định dạng Google Workspace).
  - `--bundle-git` : Đóng gói `.git` thành 01 file `.bundle` duy nhất.
  - `--dry-run`    : Mô phỏng không ghi lên Drive / không ghi đè cục bộ.
"""

import argparse
import hashlib
import json
import os
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def find_project_root(start: Path) -> Path:
    cur = start.resolve()
    for cand in [cur] + list(cur.parents):
        if (cand / "00_STATE" / "PROJECT_CONFIG.json").exists():
            return cand
    if cur.name == "00_STATE" and (cur / "PROJECT_CONFIG.json").exists():
        return cur.parent
    raise FileNotFoundError("Không tìm thấy `00_STATE/PROJECT_CONFIG.json` trong cây thư mục dự án.")


SCRIPT_DIR = Path(__file__).resolve().parent
MIME_MAP = {
    ".md": "text/markdown",
    ".py": "text/x-python",
    ".js": "application/javascript",
    ".mjs": "application/javascript",
    ".ts": "text/typescript",
    ".tsx": "text/typescript",
    ".jsx": "application/javascript",
    ".json": "application/json",
    ".html": "text/html",
    ".css": "text/css",
    ".gltf": "model/gltf+json",
    ".glb": "model/gltf-binary",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".txt": "text/plain",
    ".gitignore": "text/plain",
    ".bundle": "application/octet-stream",
    ".rs": "text/plain",
    ".rb": "text/x-ruby",
    ".toml": "text/plain",
    ".wgsl": "text/plain",
    ".rbz": "application/zip",
    ".c": "text/plain",
    ".h": "text/plain",
    ".hpp": "text/plain",
    ".cpp": "text/plain",
    ".cs": "text/plain",
    ".yaml": "text/yaml",
    ".yml": "text/yaml",
}


def load_json(path: Path, default: Any = None) -> Any:
    if not path.exists():
        return default
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def save_json_atomic(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    os.replace(tmp, path)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(1024 * 1024)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def is_excluded_path(rel_path: str, cfg: Dict[str, Any]) -> Tuple[bool, str]:
    policy = cfg["anti_bottleneck_policy"]
    excluded_dirs = set(policy.get("excluded_directories_never_on_drive", []))
    excluded_exts = {e.lower() for e in policy.get("excluded_extensions_never_on_drive", [])}
    excluded_names = set(policy.get("excluded_filenames_never_on_drive", []))

    norm = rel_path.replace("\\", "/")
    parts = [p for p in norm.split("/") if p]
    if not parts:
        return True, "empty path"

    for dir_part in parts[:-1]:
        if dir_part in excluded_dirs:
            return True, f"directory '{dir_part}' is excluded"

    fname = parts[-1]
    if fname in excluded_names:
        return True, f"filename '{fname}' is excluded"

    _, ext = os.path.splitext(fname)
    if ext.lower() in excluded_exts:
        return True, f"extension '{ext}' is excluded"

    return False, ""


def is_eligible_file(rel_path: str, cfg: Dict[str, Any]) -> Tuple[bool, str]:
    blocked, reason = is_excluded_path(rel_path, cfg)
    if blocked:
        return False, reason

    norm = rel_path.replace("\\", "/")
    if norm == "00_STATE/drive_sync_manifest.json":
        return False, "manifest tracked separately"

    parts = norm.split("/")
    policy = cfg["anti_bottleneck_policy"]

    if len(parts) == 1:
        if parts[0] in set(policy.get("allowed_root_files", [])):
            return True, "allowed root file"
        return False, f"root file '{parts[0]}' not in allowed_root_files"

    top_tier = parts[0]
    zones_allow = policy.get("allowed_extensions_by_tier", {})
    if top_tier not in zones_allow:
        return False, f"top folder '{top_tier}' is not a synced tier"

    _, ext = os.path.splitext(parts[-1])
    allowed_exts = {e.lower() for e in zones_allow[top_tier]}
    if ext.lower() not in allowed_exts:
        return False, f"extension '{ext}' not allowed in {top_tier}"

    return True, "OK"


def scan_workspace(project_root: Path, cfg: Dict[str, Any]) -> Dict[str, Any]:
    eligible: List[Dict[str, Any]] = []
    blocked: List[Dict[str, str]] = []
    policy = cfg["anti_bottleneck_policy"]
    max_bytes = policy.get("max_single_file_size_mb", 100) * 1024 * 1024
    excluded_dirs = set(policy.get("excluded_directories_never_on_drive", []))

    for root, dirs, files in os.walk(project_root, topdown=True):
        rel_root = os.path.relpath(root, project_root).replace("\\", "/")
        for d in list(dirs):
            if d in excluded_dirs:
                rel_d = d if rel_root == "." else f"{rel_root}/{d}"
                blocked.append({"kind": "DIR", "path": rel_d, "reason": f"directory '{d}' is excluded"})
                dirs.remove(d)

        for fname in sorted(files):
            fp = Path(root) / fname
            rel_p = fname if rel_root == "." else f"{rel_root}/{fname}"
            ok, reason = is_eligible_file(rel_p, cfg)
            if not ok:
                if rel_p != "00_STATE/drive_sync_manifest.json":
                    blocked.append({"kind": "FILE", "path": rel_p, "reason": reason})
                continue
            size = fp.stat().st_size
            if size > max_bytes:
                blocked.append({"kind": "FILE", "path": rel_p, "reason": f"exceeds {max_bytes} bytes"})
                continue
            eligible.append({
                "rel_path": rel_p,
                "abs_path": str(fp),
                "size": size,
                "sha256": sha256_file(fp),
            })

    return {"eligible": sorted(eligible, key=lambda x: x["rel_path"]), "blocked": blocked}


def run_gdrive(args: List[str]) -> Any:
    proc = subprocess.run(["gdrive"] + args, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if proc.returncode != 0:
        raise RuntimeError(f"gdrive {' '.join(args)} lỗi ({proc.returncode}): {proc.stderr or proc.stdout}")
    out = (proc.stdout or "").strip()
    if "--json" in args:
        if not out:
            return {}
        try:
            return json.loads(out)
        except json.JSONDecodeError:
            return {"raw": out}
    return out


def list_drive_children(folder_id: str) -> Dict[str, Dict[str, Any]]:
    items = run_gdrive(["readonly", "ls", folder_id, "--max", "0", "--json"])
    if not isinstance(items, list):
        return {}
    by_name: Dict[str, Dict[str, Any]] = {}
    for item in items:
        name = item.get("name")
        if not name:
            continue
        prev = by_name.get(name)
        if prev is None or item.get("modifiedTime", "") > prev.get("modifiedTime", ""):
            by_name[name] = item
    return by_name


def ensure_drive_folder(
    rel_folder: str,
    root_folder_id: str,
    manifest: Dict[str, Any],
    cache: Dict[str, Dict[str, Dict[str, Any]]],
    dry_run: bool = False,
) -> str:
    if not rel_folder or rel_folder == ".":
        return root_folder_id
    if rel_folder in manifest.get("folders", {}):
        return manifest["folders"][rel_folder]

    curr_id = root_folder_id
    curr_rel = ""
    for part in [p for p in rel_folder.replace("\\", "/").split("/") if p]:
        curr_rel = part if not curr_rel else f"{curr_rel}/{part}"
        if curr_rel in manifest["folders"]:
            curr_id = manifest["folders"][curr_rel]
            continue
        if curr_id.startswith("DRY_RUN_"):
            return f"DRY_RUN_FOLDER({curr_rel})"
        if curr_id not in cache:
            cache[curr_id] = list_drive_children(curr_id)
        existing = cache[curr_id].get(part)
        if existing and existing.get("mimeType") == "application/vnd.google-apps.folder":
            curr_id = existing["id"]
        else:
            if dry_run:
                return f"DRY_RUN_FOLDER({curr_rel})"
            res = run_gdrive(["mutate", "mkdir", part, "--parent", curr_id, "--json"])
            if not isinstance(res, dict) or not res.get("id"):
                cache[curr_id] = list_drive_children(curr_id)
                res = cache[curr_id].get(part, {})
            if not res.get("id"):
                raise RuntimeError(f"Không tạo được thư mục '{part}' trên Drive.")
            parent_id = curr_id
            curr_id = res["id"]
            cache[curr_id] = {}
            cache.setdefault(parent_id, {})[part] = res
        manifest["folders"][curr_rel] = curr_id
    return curr_id


def upload_or_update(
    local_path: Path,
    parent_id: str,
    children_map: Dict[str, Dict[str, Any]],
    known_id: Optional[str] = None,
) -> str:
    ext = local_path.suffix.lower() if local_path.suffix else local_path.name.lower()
    mime = MIME_MAP.get(ext)
    existing = children_map.get(local_path.name)
    file_id = known_id or (existing["id"] if existing else None)

    if file_id:
        args = ["mutate", "update", file_id, str(local_path), "--json"]
        if mime:
            args.extend(["--mime-type", mime])
        res = run_gdrive(args)
        return res["id"] if isinstance(res, dict) and res.get("id") else file_id

    args = ["mutate", "upload", str(local_path), "--parent", parent_id, "--json"]
    if mime:
        args.extend(["--mime-type", mime])
    res = run_gdrive(args)
    if not isinstance(res, dict) or not res.get("id"):
        refreshed = list_drive_children(parent_id)
        children_map.update(refreshed)
        if local_path.name in refreshed:
            return refreshed[local_path.name]["id"]
        raise RuntimeError(f"Upload {local_path.name} không trả về File ID.")
    children_map[local_path.name] = res
    return res["id"]


def create_git_bundle(project_root: Path, cfg: Dict[str, Any]) -> Optional[Path]:
    if not (project_root / ".git").exists():
        print("[INFO] Không có .git cục bộ — bỏ qua tạo bundle.")
        return None
    bundle_rel = cfg["anti_bottleneck_policy"].get("git_bundle_path", "00_STATE/GIT_BUNDLE_SNAPSHOT/project.bundle")
    bundle_abs = project_root / bundle_rel
    bundle_abs.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.run(
        ["git", "bundle", "create", str(bundle_abs), "--all"],
        cwd=str(project_root),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if proc.returncode != 0:
        print(f"[WARN] Không thể tạo git bundle: {proc.stderr.strip()}")
        return None
    print(f"[OK] Git 1-file bundle -> {bundle_rel} ({bundle_abs.stat().st_size:,} bytes)")
    return bundle_abs


def cmd_status(project_root: Path, cfg: Dict[str, Any], manifest: Dict[str, Any]) -> int:
    scan = scan_workspace(project_root, cfg)
    known = manifest.get("files", {})
    new_f, mod_f, same_f = [], [], []
    for it in scan["eligible"]:
        rec = known.get(it["rel_path"])
        if not rec:
            new_f.append(it["rel_path"])
        elif rec.get("sha256") != it["sha256"]:
            mod_f.append(it["rel_path"])
        else:
            same_f.append(it["rel_path"])

    print("=" * 72)
    print(f"  SHA-256 DELTA SYNC STATUS (v2.0) — {cfg.get('project_name')}")
    print("=" * 72)
    print(f"  - Drive Project ID  : {cfg['drive']['project_folder_id']}")
    print(f"  - File chốt hợp lệ  : {len(scan['eligible'])}")
    print(f"  - Trùng SHA-256     : {len(same_f)} (bỏ qua)")
    print(f"  - Cần tải mới       : {len(new_f)}")
    print(f"  - Cần cập nhật      : {len(mod_f)}")
    print(f"  - Rác đã chặn       : {len(scan['blocked'])}")
    print("=" * 72)
    return 0


def cmd_push(project_root: Path, cfg: Dict[str, Any], manifest: Dict[str, Any], manifest_path: Path, dry_run: bool) -> int:
    root_id = cfg["drive"]["project_folder_id"]
    if not root_id:
        raise ValueError("PROJECT_CONFIG.json chưa có drive.project_folder_id!")
    manifest["project_folder_id"] = root_id
    for k, v in cfg["drive"].get("tier_folder_ids", {}).items():
        if v:
            manifest["folders"].setdefault(k, v)

    scan = scan_workspace(project_root, cfg)
    max_batch = cfg["anti_bottleneck_policy"].get("max_files_per_sync_batch", 150)
    cache: Dict[str, Dict[str, Dict[str, Any]]] = {}

    uploaded = updated = skipped = processed = 0
    for item in scan["eligible"]:
        rel = item["rel_path"]
        sha = item["sha256"]
        prev = manifest["files"].get(rel)
        if prev and prev.get("sha256") == sha and prev.get("drive_file_id"):
            skipped += 1
            continue
        if processed >= max_batch:
            print(f"[INFO] Đạt ngưỡng batch ({max_batch}) — phần còn lại chạy lượt sau.")
            break

        rel_dir = os.path.dirname(rel).replace("\\", "/")
        folder_id = ensure_drive_folder(rel_dir, root_id, manifest, cache, dry_run=dry_run)
        if dry_run:
            act = "UPDATE" if (prev and prev.get("drive_file_id")) else "UPLOAD"
            print(f"  [DRY-RUN {act}] {rel} ({sha[:12]}...)")
            processed += 1
            continue

        if folder_id not in cache:
            cache[folder_id] = list_drive_children(folder_id)
        known_fid = prev.get("drive_file_id") if prev else None
        is_existing = bool(known_fid or Path(rel).name in cache[folder_id])
        fid = upload_or_update(Path(item["abs_path"]), folder_id, cache[folder_id], known_id=known_fid)
        manifest["files"][rel] = {
            "sha256": sha,
            "size": item["size"],
            "drive_file_id": fid,
            "drive_folder_id": folder_id,
            "synced_at": datetime.now(timezone.utc).isoformat(),
        }
        if is_existing:
            updated += 1
            print(f"  [UPDATED] {rel} -> {fid}")
        else:
            uploaded += 1
            print(f"  [UPLOADED] {rel} -> {fid}")
        processed += 1

    if not dry_run and (uploaded > 0 or updated > 0 or not manifest.get("manifest_drive_file_id")):
        manifest["updated_at"] = datetime.now(timezone.utc).isoformat()
        save_json_atomic(manifest_path, manifest)
        state_id = ensure_drive_folder("00_STATE", root_id, manifest, cache, dry_run=False)
        if state_id not in cache:
            cache[state_id] = list_drive_children(state_id)
        mfid = upload_or_update(manifest_path, state_id, cache[state_id], known_id=manifest.get("manifest_drive_file_id") or None)
        manifest["manifest_drive_file_id"] = mfid
        save_json_atomic(manifest_path, manifest)

    print(f"[PUSH DONE] Mới: {uploaded} | Cập nhật: {updated} | Trùng SHA-256: {skipped} | Chặn rác: {len(scan['blocked'])}")
    return 0


def cmd_pull(project_root: Path, cfg: Dict[str, Any], manifest: Dict[str, Any], manifest_path: Path, dry_run: bool) -> int:
    """Kéo các tệp sản phẩm mới/thay đổi từ Drive về cục bộ (tự export Google Docs/Sheets)."""
    root_id = cfg["drive"]["project_folder_id"]
    if not root_id:
        raise ValueError("PROJECT_CONFIG.json chưa có drive.project_folder_id!")

    downloaded = skipped = 0

    def walk_pull(folder_id: str, rel_prefix: str) -> None:
        nonlocal downloaded, skipped
        items = run_gdrive(["readonly", "ls", folder_id, "--max", "0", "--json"])
        if not isinstance(items, list):
            return
        # Deduplicate by name keeping latest modifiedTime
        latest_by_name: Dict[str, Dict[str, Any]] = {}
        for it in items:
            name = it.get("name", "")
            if not name:
                continue
            prev_it = latest_by_name.get(name)
            if prev_it is None or it.get("modifiedTime", "") > prev_it.get("modifiedTime", ""):
                latest_by_name[name] = it

        for name in sorted(latest_by_name.keys()):
            it = latest_by_name[name]
            fid = it.get("id", "")
            mime = it.get("mimeType", "")
            remote_mtime = it.get("modifiedTime", "")
            rel = name if not rel_prefix else f"{rel_prefix}/{name}"
            if mime == "application/vnd.google-apps.folder":
                if rel in {"00_STATE/locks"} or name in cfg["anti_bottleneck_policy"].get("excluded_directories_never_on_drive", []):
                    continue
                walk_pull(fid, rel)
                continue

            ok, _ = is_eligible_file(rel, cfg)
            if not ok and rel != "00_STATE/TASK_BOARD.json":
                continue

            local_fp = project_root / rel
            prev_mf = manifest.get("files", {}).get(rel, {})
            remote_md5 = it.get("md5Checksum")
            if local_fp.exists():
                if remote_md5:
                    local_md5 = hashlib.md5(local_fp.read_bytes()).hexdigest()
                    if local_md5 == remote_md5:
                        skipped += 1
                        continue
                elif prev_mf.get("drive_file_id") == fid and prev_mf.get("remote_mtime") == remote_mtime:
                    skipped += 1
                    continue

            if dry_run:
                print(f"  [DRY-RUN PULL] {rel} ({mime})")
                downloaded += 1
                continue

            local_fp.parent.mkdir(parents=True, exist_ok=True)
            try:
                if mime == "application/vnd.google-apps.document":
                    run_gdrive(["readonly", "export", fid, str(local_fp), "--format", "txt"])
                    if local_fp.exists():
                        raw_txt = local_fp.read_bytes()
                        if raw_txt.startswith(b"\xef\xbb\xbf"):
                            local_fp.write_bytes(raw_txt[3:])
                    downloaded += 1
                    print(f"  [EXPORTED GDOC->TXT] {rel}")
                elif mime == "application/vnd.google-apps.spreadsheet":
                    run_gdrive(["readonly", "export", fid, str(local_fp), "--format", "csv"])
                    downloaded += 1
                    print(f"  [EXPORTED GSHEET->CSV] {rel}")
                elif mime.startswith("application/vnd.google-apps."):
                    print(f"  [SKIP GWORKSPACE] {rel} ({mime})")
                    continue
                else:
                    run_gdrive(["readonly", "download", fid, "--out", str(local_fp)])
                    downloaded += 1
                    print(f"  [PULLED] {rel}")

                if local_fp.exists():
                    manifest["files"][rel] = {
                        "sha256": sha256_file(local_fp),
                        "size": local_fp.stat().st_size,
                        "drive_file_id": fid,
                        "drive_folder_id": folder_id,
                        "remote_mtime": remote_mtime,
                        "synced_at": datetime.now(timezone.utc).isoformat(),
                    }
            except Exception as exc:
                print(f"  [WARN PULL FAILED] {rel}: {exc}")

    walk_pull(root_id, "")
    if not dry_run:
        manifest["updated_at"] = datetime.now(timezone.utc).isoformat()
        save_json_atomic(manifest_path, manifest)
    print(f"[PULL DONE] Tải về/cập nhật: {downloaded} | Giữ nguyên: {skipped}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="SHA-256 Delta Sync Tổng Quát v2.0 Qua gdrive CLI")
    parser.add_argument("--project-root", type=Path, default=None)
    parser.add_argument("--status", action="store_true")
    parser.add_argument("--push", action="store_true")
    parser.add_argument("--pull", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--bundle-git", action="store_true")
    args = parser.parse_args()

    project_root = args.project_root.resolve() if args.project_root else find_project_root(SCRIPT_DIR)
    cfg = load_json(project_root / "00_STATE" / "PROJECT_CONFIG.json")
    manifest_path = project_root / "00_STATE" / "drive_sync_manifest.json"
    manifest = load_json(manifest_path, {"updated_at": None, "project_folder_id": "", "manifest_drive_file_id": "", "folders": {}, "files": {}})
    manifest.setdefault("folders", {})
    manifest.setdefault("files", {})

    if args.bundle_git:
        create_git_bundle(project_root, cfg)
    if args.pull:
        cmd_pull(project_root, cfg, manifest, manifest_path, dry_run=args.dry_run)
    if args.push:
        cmd_push(project_root, cfg, manifest, manifest_path, dry_run=args.dry_run)
    if args.status or not any([args.push, args.pull, args.bundle_git]):
        cmd_status(project_root, cfg, manifest)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
