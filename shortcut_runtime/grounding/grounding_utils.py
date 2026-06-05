# -*- coding: utf-8 -*-
from __future__ import annotations

import copy
import json
import os
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple


sys.dont_write_bytecode = True

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RESULTS_ROOT = PROJECT_ROOT / "Baselines" / "results"
DEFAULT_DATASET_PATH = PROJECT_ROOT / "actions" / "evaluation_filtered_with_llm_filter_30.jsonl"
DEFAULT_ACTION_SCHEMA_PATH = PROJECT_ROOT / "actions" / "action_127.json"
GROUNDING_ROOT = PROJECT_ROOT / "shortcut_runtime" / "grounding"

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

try:
    from Baselines.direct_code import evaluate as evaluate_module
except Exception:  # Baselines are optional in this UI project.
    evaluate_module = None

def ensure_utf8_stdio() -> None:
    """避免 Windows 控制台在打印特殊占位符或中文时因为编码失败而中断。"""
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")


def load_json(path: Path) -> Any:
    """读取 UTF-8 JSON 文件。"""
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def read_jsonl(path: Path) -> List[Dict[str, Any]]:
    """读取 JSONL 文件，跳过空行，遇到坏行直接抛出带行号的错误。"""
    rows: List[Dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as f:
        for line_no, line in enumerate(f, start=1):
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError as exc:
                raise ValueError(f"{path} 第 {line_no} 行不是合法 JSON。") from exc
    return rows


def write_json(path: Path, data: Any) -> None:
    """写入漂亮格式 JSON。"""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def write_jsonl(path: Path, rows: Iterable[Dict[str, Any]]) -> None:
    """写入 JSONL 文件。"""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


def now_tag() -> str:
    """生成适合目录命名的时间戳。"""
    return datetime.now().strftime("%Y%m%d_%H%M%S")


def normalize_baseline_name(value: str) -> str:
    """把用户输入的 code/json 规范化为结果目录前缀。"""
    value = value.strip().lower().replace("_", "-")
    if value in {"code", "direct-code"}:
        return "direct-code"
    if value in {"json", "direct-json"}:
        return "direct-json"
    raise ValueError("baseline 只支持 code/json/direct-code/direct-json。")


def resolve_predictions_path(
    *,
    predictions: Optional[str],
    baseline: Optional[str],
    model_prefix: Optional[str],
    results_root: Path = RESULTS_ROOT,
) -> Path:
    """
    定位 predictions.jsonl。

    优先使用显式 --predictions；否则按 baseline + model_prefix 在 Baselines/results 下选最新目录。
    """
    if predictions:
        path = Path(predictions)
        if not path.is_absolute():
            path = PROJECT_ROOT / path
        if path.is_dir():
            path = path / "predictions.jsonl"
        if not path.exists():
            raise FileNotFoundError(f"找不到 predictions 文件：{path}")
        return path

    if not baseline or not model_prefix:
        raise ValueError("未传 --predictions 时，必须同时提供 --baseline 和 --model-prefix。")

    prefix = f"{normalize_baseline_name(baseline)}_{model_prefix}"
    candidates = [
        item / "predictions.jsonl"
        for item in results_root.iterdir()
        if item.is_dir() and item.name.startswith(prefix) and (item / "predictions.jsonl").exists()
    ]
    if not candidates:
        raise FileNotFoundError(f"未在 {results_root} 下找到前缀为 {prefix!r} 的 predictions.jsonl。")
    candidates.sort(key=lambda p: (p.parent.stat().st_mtime, p.parent.name), reverse=True)
    return candidates[0]


def action_id(action: Dict[str, Any]) -> str:
    """读取 Shortcut 动作标识。"""
    return str(action.get("WFWorkflowActionIdentifier") or action.get("tool_name") or "")


def action_params(action: Dict[str, Any]) -> Dict[str, Any]:
    """读取并确保动作参数字典存在。"""
    if "WFWorkflowActionParameters" not in action or not isinstance(action.get("WFWorkflowActionParameters"), dict):
        action["WFWorkflowActionParameters"] = {}
    return action["WFWorkflowActionParameters"]


def get_uuid(action: Dict[str, Any]) -> Optional[str]:
    """读取动作 UUID。"""
    value = action_params(action).get("UUID")
    return str(value) if value else None


def make_uuid() -> str:
    """生成大写 UUID，保持与现有结果格式一致。"""
    import uuid

    return str(uuid.uuid4()).upper()


def clone_actions(actions: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """深拷贝动作列表，避免污染原 predictions。"""
    return copy.deepcopy(actions or [])


def extract_actions_from_prediction_record(record: Dict[str, Any]) -> Tuple[str, List[Dict[str, Any]]]:
    """
    兼容 direct-json 和 direct-code 的 predictions.jsonl 记录。

    direct-json: pred_data 是 [{"id": ..., "actions": [...]}]
    direct-code: pred_data 是 {"sample_id": {"id": ..., "actions": [...]}}
    """
    sample_id = str(record.get("sample_id") or record.get("url") or record.get("id") or "")
    pred_data = record.get("pred_data")

    if isinstance(pred_data, list) and pred_data:
        item = pred_data[0]
        sample_id = str(item.get("id") or sample_id)
        return sample_id, clone_actions(item.get("actions", []))

    if isinstance(pred_data, dict) and pred_data:
        if sample_id in pred_data:
            item = pred_data[sample_id]
        else:
            item = next(iter(pred_data.values()))
        sample_id = str(item.get("id") or sample_id)
        return sample_id, clone_actions(item.get("actions", []))

    if "actions" in record:
        return sample_id or str(record.get("id", "")), clone_actions(record.get("actions", []))

    return sample_id, []


def load_prediction_records(predictions_path: Path) -> List[Dict[str, Any]]:
    """读取原始 predictions.jsonl。"""
    return read_jsonl(predictions_path)


def standard_prediction_rows(grounded_items: Iterable[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """把 grounding 后的内部记录转成评测脚本可直接读取的标准预测格式。"""
    rows = []
    for item in grounded_items:
        rows.append(
            {
                "id": item["sample_id"],
                "actions": item["actions"],
            }
        )
    return rows


def original_prediction_rows(records: Iterable[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """从原始 predictions 记录抽取标准评测格式。"""
    rows = []
    for record in records:
        sample_id, actions = extract_actions_from_prediction_record(record)
        if sample_id:
            rows.append({"id": sample_id, "actions": actions})
    return rows


def load_ground_truth(dataset_path: Path = DEFAULT_DATASET_PATH) -> Dict[str, Dict[str, Any]]:
    """复用原评测脚本读取 GT，保证评估口径一致。"""
    if evaluate_module is None:
        raise RuntimeError("Baselines.direct_code.evaluate is not available in this project.")
    return evaluate_module.load_ground_truth_sequences(str(dataset_path))


def evaluate_prediction_rows(
    prediction_rows: List[Dict[str, Any]],
    *,
    dataset_path: Path = DEFAULT_DATASET_PATH,
) -> Dict[str, Any]:
    """对标准预测行执行原始 LCS 评测。"""
    if evaluate_module is None:
        raise RuntimeError("Baselines.direct_code.evaluate is not available in this project.")
    gt_data = load_ground_truth(dataset_path)
    pred_data = {
        str(row["id"]): {
            "id": str(row["id"]),
            "actions": row.get("actions", []),
        }
        for row in prediction_rows
    }
    return evaluate_module.evaluate_all_samples(gt_data, pred_data, verbose=False)


def compact_metrics(results: Dict[str, Any]) -> Dict[str, Any]:
    """抽取最关心的汇总指标，便于快速对比修复前后。"""
    summary = results.get("summary", {})
    exp1 = summary.get("exp1", {})
    return {
        "strict_f1": exp1.get("strict_ordered", {}).get("f1"),
        "unordered_f1": exp1.get("unordered_multiset", {}).get("f1"),
        "basic_accuracy": summary.get("exp2_basic", {}).get("accuracy"),
        "return_accuracy": summary.get("exp2_return", {}).get("accuracy"),
        "system_input_accuracy": summary.get("exp3", {}).get("accuracy"),
        "num_common_samples": results.get("meta", {}).get("num_common_samples"),
    }


def create_output_dir(script_name: str, predictions_path: Path, output_dir: Optional[str]) -> Path:
    """创建本次 grounding 输出目录。"""
    if output_dir:
        path = Path(output_dir)
        if not path.is_absolute():
            path = PROJECT_ROOT / path
    else:
        run_name = predictions_path.parent.name if predictions_path.parent.name else predictions_path.stem
        path = GROUNDING_ROOT / "runs" / f"{run_name}_{script_name}_{now_tag()}"
    path.mkdir(parents=True, exist_ok=True)
    return path


def summarize_reports(items: Iterable[Dict[str, Any]]) -> Dict[str, Any]:
    """聚合逐样本 grounding 报告里的计数。"""
    total_samples = 0
    total_changes = 0
    rule_counts: Dict[str, int] = {}
    warning_counts: Dict[str, int] = {}

    for item in items:
        total_samples += 1
        report = item.get("report", {})
        changes = report.get("changes", [])
        warnings = report.get("warnings", [])
        total_changes += len(changes)
        for change in changes:
            rule = str(change.get("rule", "unknown"))
            rule_counts[rule] = rule_counts.get(rule, 0) + 1
        for warning in warnings:
            rule = str(warning.get("rule", "unknown"))
            warning_counts[rule] = warning_counts.get(rule, 0) + 1

    return {
        "samples": total_samples,
        "total_changes": total_changes,
        "rule_counts": dict(sorted(rule_counts.items())),
        "warning_counts": dict(sorted(warning_counts.items())),
    }


def run_grounding_pipeline(
    *,
    predictions_path: Path,
    dataset_path: Path,
    output_dir: Path,
    grounding_name: str,
    apply_one,
) -> Dict[str, Any]:
    """
    通用批处理入口。

    apply_one(sample_id, actions, record) -> (grounded_actions, report)
    """
    records = load_prediction_records(predictions_path)
    grounded_items: List[Dict[str, Any]] = []

    for record in records:
        sample_id, actions = extract_actions_from_prediction_record(record)
        grounded_actions, report = apply_one(sample_id, actions, record)
        grounded_items.append(
            {
                "sample_id": sample_id,
                "actions": grounded_actions,
                "report": report,
            }
        )

    original_rows = original_prediction_rows(records)
    grounded_rows = standard_prediction_rows(grounded_items)

    original_eval = evaluate_prediction_rows(original_rows, dataset_path=dataset_path)
    grounded_eval = evaluate_prediction_rows(grounded_rows, dataset_path=dataset_path)

    write_jsonl(output_dir / "grounded_predictions.jsonl", grounded_rows)
    write_jsonl(
        output_dir / "grounding_reports.jsonl",
        [
            {
                "sample_id": item["sample_id"],
                "report": item["report"],
            }
            for item in grounded_items
        ],
    )
    write_json(output_dir / "original_eval.json", original_eval)
    write_json(output_dir / "grounded_eval.json", grounded_eval)

    summary = {
        "grounding_name": grounding_name,
        "predictions_path": str(predictions_path),
        "dataset_path": str(dataset_path),
        "output_dir": str(output_dir),
        "report_summary": summarize_reports(grounded_items),
        "original_metrics": compact_metrics(original_eval),
        "grounded_metrics": compact_metrics(grounded_eval),
    }
    write_json(output_dir / "summary.json", summary)
    return summary
