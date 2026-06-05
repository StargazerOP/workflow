# -*- coding: utf-8 -*-
from __future__ import annotations

import argparse
import copy
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

# 避免运行 grounding 脚本时继续生成 __pycache__。
sys.dont_write_bytecode = True

try:
    from .grounding_utils import (
        DEFAULT_DATASET_PATH,
        action_id,
        action_params,
        create_output_dir,
        ensure_utf8_stdio,
        get_uuid,
        make_uuid,
        resolve_predictions_path,
        run_grounding_pipeline,
    )
except ImportError:  # Allows running this file directly as a script.
    from grounding_utils import (
    DEFAULT_DATASET_PATH,
    action_id,
    action_params,
    create_output_dir,
    ensure_utf8_stdio,
    get_uuid,
    make_uuid,
    resolve_predictions_path,
    run_grounding_pipeline,
    )


CONTROL_SPECS = {
    "is.workflow.actions.conditional": {
        "kind": "if",
        "start": 0,
        "branch": 1,
        "end": 2,
    },
    "is.workflow.actions.choosefrommenu": {
        "kind": "menu",
        "start": 0,
        "branch": 1,
        "end": 2,
    },
    "is.workflow.actions.repeat.count": {
        "kind": "loop",
        "start": 0,
        "branch": None,
        "end": 2,
    },
    "is.workflow.actions.repeat.each": {
        "kind": "loop",
        "start": 0,
        "branch": None,
        "end": 2,
    },
}


def is_control_action(action: Dict[str, Any]) -> bool:
    """判断动作是否属于可做块平衡修复的控制流动作。"""
    return action_id(action) in CONTROL_SPECS


def get_control_spec(action: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """读取控制流动作的规则配置。"""
    return CONTROL_SPECS.get(action_id(action))


def get_control_mode(action: Dict[str, Any]) -> Optional[int]:
    """读取 WFControlFlowMode，并兼容字符串数字。"""
    value = action_params(action).get("WFControlFlowMode")
    if isinstance(value, int):
        return value
    if isinstance(value, str):
        stripped = value.strip()
        if stripped.isdigit():
            return int(stripped)
    return None


def set_control_mode(action: Dict[str, Any], mode: int) -> None:
    """设置 WFControlFlowMode。"""
    action_params(action)["WFControlFlowMode"] = mode


def get_group_id(action: Dict[str, Any]) -> Optional[str]:
    """读取控制块 GroupingIdentifier。"""
    value = action_params(action).get("GroupingIdentifier")
    return str(value) if value else None


def set_group_id(action: Dict[str, Any], group_id: str) -> None:
    """设置控制块 GroupingIdentifier。"""
    action_params(action)["GroupingIdentifier"] = group_id


def infer_missing_mode(action: Dict[str, Any], stack: List[Dict[str, Any]]) -> int:
    """
    为缺失的 WFControlFlowMode 做保守推断。

    只根据动作自身字段和当前栈推断，不改变高层规划方向。
    """
    spec = get_control_spec(action)
    if not spec:
        return 0

    params = action_params(action)
    identifier = action_id(action)

    if identifier == "is.workflow.actions.choosefrommenu":
        if "WFMenuItems" in params or "WFMenuPrompt" in params and not stack:
            return 0
        if "WFMenuItemTitle" in params or "WFMenuItemAttributedTitle" in params:
            return 1
        return 2 if stack and stack[-1]["kind"] == "menu" else 0

    if identifier == "is.workflow.actions.conditional":
        if stack and stack[-1]["kind"] == "if" and "WFCondition" not in params:
            return 2
        return 0

    if identifier in {"is.workflow.actions.repeat.count", "is.workflow.actions.repeat.each"}:
        return 2 if stack and stack[-1]["action_id"] == identifier else 0

    return 0


def normalize_control_modes(actions: List[Dict[str, Any]], report: Dict[str, Any]) -> List[Dict[str, Any]]:
    """修复缺失或明显非法的 WFControlFlowMode。"""
    stack: List[Dict[str, Any]] = []

    for index, action in enumerate(actions):
        if not is_control_action(action):
            continue

        spec = get_control_spec(action) or {}
        mode = get_control_mode(action)
        valid_modes = {spec["start"], spec["end"]}
        if spec.get("branch") is not None:
            valid_modes.add(spec["branch"])

        if mode not in valid_modes:
            inferred = infer_missing_mode(action, stack)
            set_control_mode(action, inferred)
            report["changes"].append(
                {
                    "rule": "normalize_control_modes",
                    "index": index,
                    "action_id": action_id(action),
                    "from": mode,
                    "to": inferred,
                }
            )
            mode = inferred

        if mode == spec["start"]:
            stack.append(
                {
                    "kind": spec["kind"],
                    "action_id": action_id(action),
                    "group_id": get_group_id(action),
                }
            )
        elif mode == spec["end"]:
            for pos in range(len(stack) - 1, -1, -1):
                if stack[pos]["kind"] == spec["kind"]:
                    del stack[pos:]
                    break

    return actions


def ensure_control_group_ids(actions: List[Dict[str, Any]], report: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    让同一控制块内的 start / branch / end 共用 GroupingIdentifier。

    这一步只修正结构字段，不推断分支语义。
    """
    stack: List[Dict[str, Any]] = []

    for index, action in enumerate(actions):
        if not is_control_action(action):
            continue

        spec = get_control_spec(action) or {}
        mode = get_control_mode(action)
        if mode == spec["start"]:
            group_id = get_group_id(action) or make_uuid()
            if get_group_id(action) != group_id:
                set_group_id(action, group_id)
                report["changes"].append(
                    {
                        "rule": "ensure_control_group_ids",
                        "index": index,
                        "action_id": action_id(action),
                        "field": "GroupingIdentifier",
                        "to": group_id,
                    }
                )
            stack.append(
                {
                    "kind": spec["kind"],
                    "action_id": action_id(action),
                    "group_id": group_id,
                }
            )
            continue

        if mode in {spec.get("branch"), spec.get("end")}:
            match = next((item for item in reversed(stack) if item["kind"] == spec["kind"]), None)
            if match:
                old_group = get_group_id(action)
                if old_group != match["group_id"]:
                    set_group_id(action, match["group_id"])
                    report["changes"].append(
                        {
                            "rule": "ensure_control_group_ids",
                            "index": index,
                            "action_id": action_id(action),
                            "field": "GroupingIdentifier",
                            "from": old_group,
                            "to": match["group_id"],
                        }
                    )
            else:
                report["warnings"].append(
                    {
                        "rule": "orphan_control_node",
                        "index": index,
                        "action_id": action_id(action),
                        "mode": mode,
                        "message": "找不到可复用的父控制块；为避免改规划方向，未自动补 start。",
                    }
                )

        if mode == spec["end"]:
            for pos in range(len(stack) - 1, -1, -1):
                if stack[pos]["kind"] == spec["kind"]:
                    del stack[pos]
                    break

    return actions


def build_control_end_action(action_identifier: str, group_id: str) -> Dict[str, Any]:
    """构造缺失的控制块结束动作。"""
    return {
        "WFWorkflowActionIdentifier": action_identifier,
        "WFWorkflowActionParameters": {
            "UUID": make_uuid(),
            "WFControlFlowMode": 2,
            "GroupingIdentifier": group_id,
        },
    }


def close_stack_until_kind(
    output: List[Dict[str, Any]],
    stack: List[Dict[str, Any]],
    target_kind: str,
    report: Dict[str, Any],
    insert_index: int,
) -> None:
    """
    遇到交叉闭合时，按栈结构补齐内层缺失 end。

    这是 parser error recovery：只插入缺失结束符，不重排、不删除。
    """
    while stack and stack[-1]["kind"] != target_kind:
        item = stack.pop()
        output.append(build_control_end_action(item["action_id"], item["group_id"]))
        report["changes"].append(
            {
                "rule": "close_stack_until_kind",
                "insert_before_original_index": insert_index,
                "action_id": item["action_id"],
                "group_id": item["group_id"],
            }
        )


def repair_block_balance_minimal(actions: List[Dict[str, Any]], report: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    最小编辑块平衡修复。

    允许：插入缺失 end。
    禁止：重排、删除、替换高层意图节点、把 if 改 menu、推断分支语义。
    """
    output: List[Dict[str, Any]] = []
    stack: List[Dict[str, Any]] = []

    for index, action in enumerate(actions):
        if not is_control_action(action):
            output.append(action)
            continue

        spec = get_control_spec(action) or {}
        mode = get_control_mode(action)

        if mode == spec["start"]:
            group_id = get_group_id(action) or make_uuid()
            set_group_id(action, group_id)
            output.append(action)
            stack.append(
                {
                    "kind": spec["kind"],
                    "action_id": action_id(action),
                    "group_id": group_id,
                }
            )
            continue

        if mode == spec.get("branch"):
            match = next((item for item in reversed(stack) if item["kind"] == spec["kind"]), None)
            if match:
                set_group_id(action, match["group_id"])
            else:
                report["warnings"].append(
                    {
                        "rule": "orphan_branch_not_repaired",
                        "index": index,
                        "action_id": action_id(action),
                        "message": "分支节点缺少父 start；按最小编辑原则不自动补 start。",
                    }
                )
            output.append(action)
            continue

        if mode == spec["end"]:
            if not any(item["kind"] == spec["kind"] for item in stack):
                report["warnings"].append(
                    {
                        "rule": "orphan_end_not_repaired",
                        "index": index,
                        "action_id": action_id(action),
                        "message": "结束节点缺少父 start；保留原节点但不新增 start。",
                    }
                )
                output.append(action)
                continue

            close_stack_until_kind(output, stack, spec["kind"], report, index)
            item = stack.pop()
            set_group_id(action, item["group_id"])
            output.append(action)
            continue

        output.append(action)

    while stack:
        item = stack.pop()
        output.append(build_control_end_action(item["action_id"], item["group_id"]))
        report["changes"].append(
            {
                "rule": "append_missing_control_end",
                "action_id": item["action_id"],
                "group_id": item["group_id"],
            }
        )

    return output


def detect_empty_or_suspicious_branches(actions: List[Dict[str, Any]], report: Dict[str, Any]) -> None:
    """只检测空分支或可疑分支，不自动插业务动作。"""
    last_control_index: Optional[int] = None
    last_control_mode: Optional[int] = None
    non_control_seen = False

    for index, action in enumerate(actions):
        if is_control_action(action):
            mode = get_control_mode(action)
            if last_control_index is not None and last_control_mode in {0, 1} and not non_control_seen and mode in {1, 2}:
                report["warnings"].append(
                    {
                        "rule": "empty_branch_detected",
                        "from_index": last_control_index,
                        "to_index": index,
                        "message": "相邻控制节点之间没有普通动作，疑似空分支。",
                    }
                )
            last_control_index = index
            last_control_mode = mode
            non_control_seen = False
        else:
            non_control_seen = True


def apply_control_flow_grounding(actions: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """对单条样本执行控制流 post-grounding。"""
    grounded = copy.deepcopy(actions or [])
    report: Dict[str, Any] = {"changes": [], "warnings": []}
    grounded = normalize_control_modes(grounded, report)
    grounded = ensure_control_group_ids(grounded, report)
    grounded = repair_block_balance_minimal(grounded, report)
    detect_empty_or_suspicious_branches(grounded, report)
    return grounded, report


def main() -> None:
    ensure_utf8_stdio()
    parser = argparse.ArgumentParser(description="控制流完整生成后 grounding：只做最小块平衡和控制字段合法化。")
    parser.add_argument("--predictions", default=None, help="predictions.jsonl 路径或 run 目录路径。")
    parser.add_argument("--baseline", default=None, help="未传 predictions 时，用 code/json/direct-code/direct-json 定位目录。")
    parser.add_argument("--model-prefix", default=None, help="未传 predictions 时，用模型名前缀定位目录，如 qwen3-32b。")
    parser.add_argument("--dataset", default=str(DEFAULT_DATASET_PATH), help="GT 数据集路径。")
    parser.add_argument("--output-dir", default=None, help="输出目录；默认写入 PrepStation/Grounding/runs。")
    args = parser.parse_args()

    predictions_path = resolve_predictions_path(
        predictions=args.predictions,
        baseline=args.baseline,
        model_prefix=args.model_prefix,
    )
    dataset_path = Path(args.dataset)
    if not dataset_path.is_absolute():
        try:
            from .grounding_utils import PROJECT_ROOT
        except ImportError:
            from grounding_utils import PROJECT_ROOT

        dataset_path = PROJECT_ROOT / dataset_path
    output_dir = create_output_dir("control_flow_post_grouding", predictions_path, args.output_dir)

    summary = run_grounding_pipeline(
        predictions_path=predictions_path,
        dataset_path=dataset_path,
        output_dir=output_dir,
        grounding_name="control_flow_post_grouding",
        apply_one=lambda sample_id, actions, record: apply_control_flow_grounding(actions),
    )

    print("control_flow_post_grouding 完成")
    print(f"输出目录: {output_dir}")
    print(f"修复前: {summary['original_metrics']}")
    print(f"修复后: {summary['grounded_metrics']}")
    print(f"规则统计: {summary['report_summary']}")


if __name__ == "__main__":
    main()
