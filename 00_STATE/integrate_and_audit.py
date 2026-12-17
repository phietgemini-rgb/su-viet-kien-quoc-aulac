#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
================================================================================
integrate_and_audit.py (v2.0) — Trình Tổng Hợp & Kiểm Định Dành Cho 1 Task Điều Phối
================================================================================
Chạy tại Task Antigravity Điều Phối duy nhất:
  1. Quét `00_STATE/results/*_result.json` từ các Task Gemini Web (chịu lỗi BOM /
     markdown fence nếu được export từ Google Docs), cập nhật an toàn vào
     `00_STATE/TASK_BOARD.json` (không làm mất cờ `approved_stop`).
  2. Kiểm định UTF-8 sạch 100% (0 ký tự `\ufffd`) cho mã nguồn đa ngôn ngữ
     (.md, .py, .js, .ts, .html, .css, .json, .rs, .rb, .toml, .wgsl, .c/.cpp/.cs)
     và kiểm tra header `.glb`/`.gltf`.
  3. Xuất báo cáo `04_QA_BUILDS/reports/INTEGRATION_STATUS.md` + JSON report.
  4. Hỗ trợ `--approve <TASK_ID>` (chốt đạt) và `--rework <TASK_ID> --note "..."`.
"""

import argparse
import json
import os
import re
import struct
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def find_project_root(start: Path) -> Path:
    cur = start.resolve()
    for cand in [cur] + list(cur.parents):
        if (cand / "00_STATE" / "TASK_BOARD.json").exists():
            return cand
    if cur.name == "00_STATE" and (cur / "TASK_BOARD.json").exists():
        return cur.parent
    raise FileNotFoundError("Không tìm thấy `00_STATE/TASK_BOARD.json`.")


def load_json_resilient(path: Path) -> Optional[Dict[str, Any]]:
    """Parse JSON cleanly even if exported from Google Docs with BOM or ```json fences."""
    raw = path.read_text(encoding="utf-8", errors="replace").lstrip("\ufeff").strip()
    if not raw:
        return None
    try:
        data = json.loads(raw)
        return data if isinstance(data, dict) else None
    except json.JSONDecodeError:
        m = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", raw, flags=re.DOTALL | re.IGNORECASE)
        if m:
            try:
                data = json.loads(m.group(1))
                return data if isinstance(data, dict) else None
            except json.JSONDecodeError:
                return None
        first = raw.find("{")
        last = raw.rfind("}")
        if first != -1 and last > first:
            try:
                data = json.loads(raw[first : last + 1])
                return data if isinstance(data, dict) else None
            except json.JSONDecodeError:
                return None
    return None


def check_utf8_clean(project_root: Path) -> List[str]:
    errors: List[str] = []
    exts = {
        ".md", ".py", ".js", ".mjs", ".ts", ".jsx", ".tsx",
        ".html", ".css", ".json", ".yaml", ".yml",
        ".rs", ".rb", ".toml", ".wgsl", ".c", ".h", ".hpp", ".cpp", ".cs",
    }
    skip_dirs = {".git", "node_modules", ".venv", "venv", "__pycache__", "backups", "target"}
    for fp in project_root.rglob("*"):
        if not fp.is_file() or fp.suffix.lower() not in exts:
            continue
        if any(part in skip_dirs for part in fp.parts):
            continue
        try:
            txt = fp.read_text(encoding="utf-8")
            if "\ufffd" in txt:
                errors.append(f"Chứa ký tự lỗi UTF-8 (\\ufffd): {fp.relative_to(project_root)}")
        except UnicodeDecodeError as exc:
            errors.append(f"Không đọc được UTF-8 ({exc}): {fp.relative_to(project_root)}")
    return errors


def check_3d_assets(project_root: Path) -> Dict[str, Any]:
    assets_dir = project_root / "02_ASSETS_3D"
    valid: List[str] = []
    invalid: List[str] = []
    if not assets_dir.exists():
        return {"valid": valid, "invalid": invalid}

    for fp in sorted(assets_dir.rglob("*")):
        if not fp.is_file():
            continue
        rel = fp.relative_to(project_root).as_posix()
        ext = fp.suffix.lower()
        if ext == ".glb":
            raw = fp.read_bytes()
            if len(raw) >= 12 and raw[:4] == b"glTF":
                version, length = struct.unpack("<II", raw[4:12])
                if version == 2 and length <= len(raw):
                    valid.append(rel)
                else:
                    invalid.append(f"{rel} (header GLB sai version={version}, len={length})")
            else:
                invalid.append(f"{rel} (không phải file nhị phân GLB hợp lệ)")
        elif ext == ".gltf":
            try:
                data = json.loads(fp.read_text(encoding="utf-8"))
                if data.get("asset", {}).get("version") == "2.0":
                    valid.append(rel)
                else:
                    invalid.append(f"{rel} (thiếu asset.version == 2.0)")
            except Exception as exc:
                invalid.append(f"{rel} (lỗi JSON glTF: {exc})")
    return {"valid": valid, "invalid": invalid}


def run_integration(project_root: Path, approve_id: str = "", rework_id: str = "", rework_note: str = "") -> int:
    board_path = project_root / "00_STATE" / "TASK_BOARD.json"
    board = json.loads(board_path.read_text(encoding="utf-8"))
    by_id = {t["task_id"]: t for t in board.get("tasks", [])}

    # 1. Áp dụng quyết định duyệt từ Orchestrator / người dùng
    if approve_id:
        if approve_id not in by_id:
            raise KeyError(f"Không tìm thấy task_id '{approve_id}'")
        by_id[approve_id]["approved_stop"] = True
        by_id[approve_id]["status"] = "completed"
        by_id[approve_id]["orchestrator_note"] = ""
        print(f"[APPROVED] {approve_id} -> approved_stop=true, status=completed")

    if rework_id:
        if rework_id not in by_id:
            raise KeyError(f"Không tìm thấy task_id '{rework_id}'")
        by_id[rework_id]["approved_stop"] = False
        by_id[rework_id]["status"] = "needs_rework"
        by_id[rework_id]["orchestrator_note"] = rework_note
        print(f"[REWORK] {rework_id} -> status=needs_rework")

    # 2. Đồng bộ kết quả mới từ 00_STATE/results/*_result.json
    results_dir = project_root / "00_STATE" / "results"
    synced_results = 0
    if results_dir.exists():
        for rf in sorted(results_dir.glob("*_result.json")):
            rdata = load_json_resilient(rf)
            if not rdata:
                continue
            tid = rdata.get("task_id")
            if tid not in by_id:
                continue
            task = by_id[tid]
            if task.get("approved_stop"):
                continue  # Bảo vệ tuyệt đối cờ chốt đạt
            new_ver = int(rdata.get("version") or 0)
            if new_ver >= int(task.get("version") or 0):
                task["version"] = new_ver
                task["status"] = rdata.get("proposed_status", "ready_for_qa")
                task["last_worker_id"] = rdata.get("worker_id")
                task["last_result_notes"] = rdata.get("notes", "")
                task["last_result_at_utc"] = rdata.get("finished_at_utc")
                synced_results += 1

    completed = sum(1 for t in board["tasks"] if t.get("approved_stop") or t.get("status") == "completed")
    board["completed_tasks"] = completed
    board["updated_at_utc"] = datetime.now(timezone.utc).isoformat()
    tmp_board = board_path.with_suffix(".json.tmp")
    tmp_board.write_text(json.dumps(board, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp_board, board_path)

    # 3. Kiểm định UTF-8 & 3D assets
    utf8_errs = check_utf8_clean(project_root)
    assets_qa = check_3d_assets(project_root)

    reports_dir = project_root / "04_QA_BUILDS" / "reports"
    reports_dir.mkdir(parents=True, exist_ok=True)
    report_json = {
        "audited_at_utc": datetime.now(timezone.utc).isoformat(),
        "project_name": board.get("project_name"),
        "total_tasks": len(board["tasks"]),
        "completed_tasks": completed,
        "synced_results": synced_results,
        "utf8_errors": utf8_errs,
        "assets_3d": assets_qa,
    }
    (reports_dir / "last_integration_report.json").write_text(
        json.dumps(report_json, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    lines = [
        f"# BÁO CÁO TỔNG HỢP & KIỂM ĐỊNH — {board.get('project_name')}",
        "",
        f"- **Cập nhật UTC:** `{report_json['audited_at_utc']}`",
        f"- **Tiến độ hoàn tất:** `{completed} / {len(board['tasks'])}` task",
        f"- **Lỗi UTF-8:** `{len(utf8_errs)}` | **3D glTF/GLB hợp lệ:** `{len(assets_qa['valid'])}` | **3D lỗi:** `{len(assets_qa['invalid'])}`",
        "",
        "| Task ID | Làn | Trạng thái | Phiên bản | Chốt đạt | Ghi chú |",
        "| :--- | :---: | :---: | :---: | :---: | :--- |",
    ]
    for t in board["tasks"]:
        lines.append(
            f"| `{t['task_id']}` | `{t.get('lane','')}` | `{t.get('status')}` | `v{t.get('version',0)}` | "
            f"`{'YES' if t.get('approved_stop') else 'NO'}` | {t.get('last_result_notes','')[:80]} |"
        )
    (reports_dir / "INTEGRATION_STATUS.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(f"[QA] Hoàn tất: {completed}/{len(board['tasks'])} | UTF-8 err: {len(utf8_errs)} | 3D valid: {len(assets_qa['valid'])} | 3D invalid: {len(assets_qa['invalid'])}")
    return 1 if (utf8_errs or assets_qa["invalid"]) else 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Tổng hợp & Kiểm định tiến độ dự án Đa Tác Tử v2.0")
    parser.add_argument("--project-root", type=Path, default=None)
    parser.add_argument("--approve", default="", help="Đánh dấu task_id đã đạt (approved_stop=true)")
    parser.add_argument("--rework", default="", help="Đánh dấu task_id cần sửa lại")
    parser.add_argument("--note", default="", help="Nội dung orchestrator_note khi --rework")
    args = parser.parse_args()

    root = args.project_root.resolve() if args.project_root else find_project_root(Path(__file__).resolve().parent)
    return run_integration(root, approve_id=args.approve, rework_id=args.rework, rework_note=args.note)


if __name__ == "__main__":
    raise SystemExit(main())
