# -*- coding: utf-8 -*-
from __future__ import annotations

import argparse
import copy
import re
import sys
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

# 避免运行 grounding 脚本时继续生成 __pycache__。
sys.dont_write_bytecode = True

try:
    from .control_flow_post_grouding import apply_control_flow_grounding, get_control_mode
    from .grounding_utils import (
        DEFAULT_ACTION_SCHEMA_PATH,
        DEFAULT_DATASET_PATH,
        PROJECT_ROOT,
        action_id,
        action_params,
        create_output_dir,
        ensure_utf8_stdio,
        get_uuid,
        load_json,
        make_uuid,
        resolve_predictions_path,
        run_grounding_pipeline,
    )
except ImportError:  # Allows running this file directly as a script.
    from control_flow_post_grouding import apply_control_flow_grounding, get_control_mode
    from grounding_utils import (
    DEFAULT_ACTION_SCHEMA_PATH,
    DEFAULT_DATASET_PATH,
    PROJECT_ROOT,
    action_id,
    action_params,
    create_output_dir,
    ensure_utf8_stdio,
    get_uuid,
    load_json,
    make_uuid,
    resolve_predictions_path,
    run_grounding_pipeline,
    )


CHINESE_PUNCT_TRANSLATION = str.maketrans(
    {
        "，": ",",
        "。": ".",
        "：": ":",
        "；": ";",
        "（": "(",
        "）": ")",
        "【": "[",
        "】": "]",
        "“": '"',
        "”": '"',
        "‘": "'",
        "’": "'",
    }
)

SYSTEM_INPUT_TYPES = {"ExtensionInput", "CurrentDate", "Clipboard", "DeviceDetails", "Ask", "CurrentAPP"}


def load_action_schema(schema_path: Path = DEFAULT_ACTION_SCHEMA_PATH) -> Dict[str, Any]:
    """读取 action_127 schema。"""
    return load_json(schema_path)


def get_allowed_params(action_identifier: str, schema: Dict[str, Any]) -> Dict[str, Any]:
    """读取某动作允许的参数 schema。"""
    return schema.get(action_identifier, {}).get("paras", {}) or {}


def parse_param_rule(rule: Any) -> Tuple[List[Any], str, str]:
    """把 action_127 中的参数规则规范成 allowed_types / required / desc。"""
    if isinstance(rule, list) and len(rule) >= 3:
        allowed = rule[0] if isinstance(rule[0], list) else [rule[0]]
        required = str(rule[1])
        desc = str(rule[2])
        return allowed, required, desc
    return [], "optional", str(rule)


def is_required_param(rule: Any) -> bool:
    """判断参数是否必填。"""
    _, required, _ = parse_param_rule(rule)
    return required.strip().lower() == "required"


def flatten_allowed_type_names(value: Any) -> List[str]:
    """把 allowed_types 展平成字符串列表，便于规则判断。"""
    names: List[str] = []
    if isinstance(value, str):
        names.append(value)
    elif isinstance(value, dict):
        for key in ("type", "name", "format", "key", "serialization_type"):
            if isinstance(value.get(key), str):
                names.append(value[key])
        if len(value) == 1:
            only_key = next(iter(value.keys()))
            if isinstance(only_key, str):
                names.append(only_key)
    elif isinstance(value, Iterable) and not isinstance(value, (str, bytes)):
        for item in value:
            names.extend(flatten_allowed_type_names(item))
    return names


def ensure_action_uuid(actions: List[Dict[str, Any]], report: Dict[str, Any]) -> None:
    """保证每个动作都有唯一 UUID，并同步记录冲突修复。"""
    seen: Dict[str, int] = {}
    rewrite_map: Dict[str, str] = {}

    for index, action in enumerate(actions):
        params = action_params(action)
        old_uuid = params.get("UUID")
        if not old_uuid:
            new_uuid = make_uuid()
            params["UUID"] = new_uuid
            report["changes"].append({"rule": "ensure_action_uuid", "index": index, "to": new_uuid})
            continue

        old_uuid = str(old_uuid)
        if old_uuid in seen:
            new_uuid = make_uuid()
            params["UUID"] = new_uuid
            rewrite_map[old_uuid] = new_uuid
            report["changes"].append(
                {
                    "rule": "ensure_action_uuid",
                    "index": index,
                    "from": old_uuid,
                    "to": new_uuid,
                    "reason": "duplicate_uuid",
                }
            )
        else:
            seen[old_uuid] = index

    if rewrite_map:
        rewrite_output_uuid_references(actions, rewrite_map, report)


def rewrite_output_uuid_references(actions: List[Dict[str, Any]], rewrite_map: Dict[str, str], report: Dict[str, Any]) -> None:
    """递归重写 OutputUUID 引用。"""
    def walk(value: Any, path: str) -> None:
        if isinstance(value, dict):
            if "OutputUUID" in value and value["OutputUUID"] in rewrite_map:
                old = value["OutputUUID"]
                value["OutputUUID"] = rewrite_map[old]
                report["changes"].append(
                    {
                        "rule": "rewrite_output_uuid_references",
                        "path": path,
                        "from": old,
                        "to": value["OutputUUID"],
                    }
                )
            for key, child in value.items():
                walk(child, f"{path}.{key}")
        elif isinstance(value, list):
            for idx, child in enumerate(value):
                walk(child, f"{path}[{idx}]")

    for index, action in enumerate(actions):
        walk(action_params(action), f"actions[{index}].params")


def clean_chinese_punctuation_in_value(value: Any) -> Tuple[Any, bool]:
    """递归清洗中文标点，避免明显不合法的 key path 或参数值。"""
    if isinstance(value, str):
        cleaned = value.translate(CHINESE_PUNCT_TRANSLATION)
        return cleaned, cleaned != value
    if isinstance(value, dict):
        changed = False
        new_value: Dict[str, Any] = {}
        for key, child in value.items():
            new_child, child_changed = clean_chinese_punctuation_in_value(child)
            new_value[key] = new_child
            changed = changed or child_changed
        return new_value, changed
    if isinstance(value, list):
        changed = False
        new_items = []
        for child in value:
            new_child, child_changed = clean_chinese_punctuation_in_value(child)
            new_items.append(new_child)
            changed = changed or child_changed
        return new_items, changed
    return value, False


def clean_chinese_punctuation(actions: List[Dict[str, Any]], report: Dict[str, Any]) -> None:
    """清洗所有参数中的中文标点。"""
    for index, action in enumerate(actions):
        params = action_params(action)
        cleaned, changed = clean_chinese_punctuation_in_value(params)
        if changed:
            action["WFWorkflowActionParameters"] = cleaned
            report["changes"].append({"rule": "clean_chinese_punctuation", "index": index})


def best_param_name_match(name: str, allowed_names: Iterable[str], threshold: float = 0.82) -> Optional[str]:
    """用字符串相似度把非法参数名映射到 schema 里的合法参数名。"""
    best_name = None
    best_score = 0.0
    for candidate in allowed_names:
        score = SequenceMatcher(None, name.lower(), candidate.lower()).ratio()
        if score > best_score:
            best_name = candidate
            best_score = score
    return best_name if best_name and best_score >= threshold else None


def repair_similar_parameter_names(actions: List[Dict[str, Any]], schema: Dict[str, Any], report: Dict[str, Any]) -> None:
    """把明显相似但不合法的参数名替换成合法参数名。"""
    for index, action in enumerate(actions):
        allowed = get_allowed_params(action_id(action), schema)
        if not allowed:
            continue
        params = action_params(action)
        for name in list(params.keys()):
            if name == "UUID" or name in allowed:
                continue
            match = best_param_name_match(name, allowed.keys())
            if match and match not in params:
                params[match] = params.pop(name)
                report["changes"].append(
                    {
                        "rule": "repair_similar_parameter_names",
                        "index": index,
                        "action_id": action_id(action),
                        "from": name,
                        "to": match,
                    }
                )


def drop_disallowed_parameters(actions: List[Dict[str, Any]], schema: Dict[str, Any], report: Dict[str, Any]) -> None:
    """删除 schema 不允许的参数；UUID 始终保留。"""
    for index, action in enumerate(actions):
        allowed = get_allowed_params(action_id(action), schema)
        if not allowed:
            continue
        params = action_params(action)
        for name in list(params.keys()):
            if name == "UUID" or name in allowed:
                continue
            params.pop(name, None)
            report["changes"].append(
                {
                    "rule": "drop_disallowed_parameters",
                    "index": index,
                    "action_id": action_id(action),
                    "param": name,
                }
            )


def make_action_output_attachment(output_uuid: str, output_name: str = "Result") -> Dict[str, Any]:
    """构造评测脚本认可的 ActionOutput 引用结构。"""
    return {
        "Value": {
            "Type": "ActionOutput",
            "OutputUUID": output_uuid,
            "OutputName": output_name,
        },
        "WFSerializationType": "WFTextTokenAttachment",
    }


def make_system_input_attachment(input_type: str) -> Dict[str, Any]:
    """构造系统/用户输入引用结构。"""
    return {
        "Value": {
            "Type": input_type,
        },
        "WFSerializationType": "WFTextTokenAttachment",
    }


def producer_output_name(action: Dict[str, Any], schema: Dict[str, Any]) -> str:
    """读取动作默认输出名，变量动作会尽量使用变量名。"""
    params = action_params(action)
    if action_id(action) == "is.workflow.actions.setvariable":
        return str(params.get("WFVariableName") or "Variable")
    return str(schema.get(action_id(action), {}).get("default_output_name") or "Result")


def is_output_producer(action: Dict[str, Any], schema: Dict[str, Any]) -> bool:
    """判断动作是否可以作为上游输出 producer。"""
    default_name = schema.get(action_id(action), {}).get("default_output_name")
    if default_name:
        return True
    return action_id(action) in {
        "is.workflow.actions.gettext",
        "is.workflow.actions.url",
        "is.workflow.actions.downloadurl",
        "is.workflow.actions.getvalueforkey",
        "is.workflow.actions.ask",
        "is.workflow.actions.choosefromlist",
    }


def producer_before(actions: List[Dict[str, Any]], index: int, schema: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """寻找 consumer 前最近的可用 producer。"""
    for pos in range(index - 1, -1, -1):
        candidate = actions[pos]
        if get_uuid(candidate) and is_output_producer(candidate, schema):
            return candidate
    return None


def normalize_bare_uuid_or_variable_reference(
    value: Any,
    actions: List[Dict[str, Any]],
    index: int,
    schema: Dict[str, Any],
) -> Tuple[Any, bool]:
    """
    把裸 UUID / 简单变量名修成标准引用结构。

    只做高置信度修复：裸 UUID 必须指向前序动作；普通变量名必须能匹配前序 setvariable。
    """
    uuid_to_action = {get_uuid(action): action for action in actions[:index] if get_uuid(action)}

    if isinstance(value, str):
        stripped = value.strip()
        if stripped in uuid_to_action:
            producer = uuid_to_action[stripped]
            return make_action_output_attachment(stripped, producer_output_name(producer, schema)), True

        variable_producer = find_setvariable_by_name(actions, index, stripped)
        if variable_producer:
            uuid_value = get_uuid(variable_producer)
            if uuid_value:
                return make_action_output_attachment(uuid_value, producer_output_name(variable_producer, schema)), True

    if isinstance(value, dict):
        if "OutputUUID" in value and "Value" not in value:
            output_uuid = str(value.get("OutputUUID"))
            if output_uuid in uuid_to_action:
                producer = uuid_to_action[output_uuid]
                return make_action_output_attachment(output_uuid, producer_output_name(producer, schema)), True

        if value.get("Type") in SYSTEM_INPUT_TYPES and "Value" not in value:
            return make_system_input_attachment(value["Type"]), True

    return value, False


def find_setvariable_by_name(actions: List[Dict[str, Any]], index: int, variable_name: str) -> Optional[Dict[str, Any]]:
    """查找前序 setvariable，支持大小写/空格归一。"""
    target = normalize_variable_name(variable_name)
    for pos in range(index - 1, -1, -1):
        action = actions[pos]
        if action_id(action) != "is.workflow.actions.setvariable":
            continue
        name = action_params(action).get("WFVariableName")
        if normalize_variable_name(str(name)) == target:
            return action
    return None


def normalize_variable_name(name: str) -> str:
    """变量名归一化，用于大小写和空格差异修复。"""
    return re.sub(r"[\s_-]+", "", name or "").lower()


def repair_reference_parameter_shapes(actions: List[Dict[str, Any]], schema: Dict[str, Any], report: Dict[str, Any]) -> None:
    """修复裸 UUID、裸变量名、裸系统输入等不合法引用格式。"""
    for index, action in enumerate(actions):
        params = action_params(action)
        for name, value in list(params.items()):
            if name == "UUID":
                continue
            new_value, changed = normalize_bare_uuid_or_variable_reference(value, actions, index, schema)
            if changed:
                params[name] = new_value
                report["changes"].append(
                    {
                        "rule": "repair_reference_parameter_shapes",
                        "index": index,
                        "action_id": action_id(action),
                        "param": name,
                    }
                )


def validate_source_target_consistency(actions: List[Dict[str, Any]], schema: Dict[str, Any], report: Dict[str, Any]) -> None:
    """检查 source-target consistency：来源类型、拓扑顺序、引用对象是否存在。"""
    uuid_to_index = {get_uuid(action): idx for idx, action in enumerate(actions) if get_uuid(action)}

    def walk(value: Any, consumer_index: int, path: str) -> None:
        if isinstance(value, dict):
            inner = value.get("Value")
            if isinstance(inner, dict) and inner.get("Type") == "ActionOutput":
                output_uuid = inner.get("OutputUUID")
                if not output_uuid or output_uuid not in uuid_to_index:
                    report["warnings"].append(
                        {
                            "rule": "source_target_consistency",
                            "index": consumer_index,
                            "path": path,
                            "message": "ActionOutput 指向不存在的 producer。",
                        }
                    )
                elif uuid_to_index[output_uuid] >= consumer_index:
                    report["warnings"].append(
                        {
                            "rule": "source_target_consistency",
                            "index": consumer_index,
                            "path": path,
                            "message": "ActionOutput 指向了当前或后序动作，时序不合法。",
                        }
                    )
            for key, child in value.items():
                walk(child, consumer_index, f"{path}.{key}")
        elif isinstance(value, list):
            for pos, child in enumerate(value):
                walk(child, consumer_index, f"{path}[{pos}]")

    for index, action in enumerate(actions):
        walk(action_params(action), index, f"actions[{index}].params")


def should_fill_with_previous_output(param_name: str, allowed_types: List[Any]) -> bool:
    """判断缺失必填参数是否适合用前序输出回填。"""
    names = set(flatten_allowed_type_names(allowed_types))
    if any("cite" in name for name in names):
        return True
    return param_name.lower() in {"wfinput", "wfurl", "wfrequestvariable", "input"}


def default_value_for_allowed_types(allowed_types: List[Any]) -> Any:
    """为必填但不确定的参数生成保守默认值。"""
    flat = flatten_allowed_type_names(allowed_types)
    if "raw_text" in flat or "str" in flat or "default" in flat:
        return ""
    if "raw_int" in flat or "int" in flat:
        return 0
    if "raw_float" in flat or "float" in flat:
        return 0.0
    if "raw_bool" in flat or "bool" in flat:
        return False
    numeric_enums = [item for item in allowed_types if isinstance(item, int)]
    if numeric_enums:
        return numeric_enums[0]
    if allowed_types and all(isinstance(item, str) for item in allowed_types):
        return allowed_types[0]
    return ""


def fill_required_fixed_parameters(actions: List[Dict[str, Any]], schema: Dict[str, Any], report: Dict[str, Any]) -> None:
    """
    补齐必填固定结构参数。

    不确定结构不调用 LLM，按最近 producer 或 schema 默认值保守回退。
    """
    for index, action in enumerate(actions):
        allowed = get_allowed_params(action_id(action), schema)
        params = action_params(action)
        for param_name, rule in allowed.items():
            if param_name in params or not is_required_param(rule):
                continue
            allowed_types, _, _ = parse_param_rule(rule)
            producer = producer_before(actions, index, schema) if should_fill_with_previous_output(param_name, allowed_types) else None
            if producer and get_uuid(producer):
                params[param_name] = make_action_output_attachment(get_uuid(producer), producer_output_name(producer, schema))
                source = "previous_output"
            else:
                params[param_name] = default_value_for_allowed_types(allowed_types)
                source = "default"
            report["changes"].append(
                {
                    "rule": "fill_required_fixed_parameters",
                    "index": index,
                    "action_id": action_id(action),
                    "param": param_name,
                    "source": source,
                }
            )


def split_illegal_key_path(actions: List[Dict[str, Any]], schema: Dict[str, Any], report: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    修复 `iOS.summary` 这类通用编程 key path。

    策略：把当前 getvalueforkey 的 key 改为第一段，并插入后续 getvalueforkey 链。
    """
    output: List[Dict[str, Any]] = []
    for index, action in enumerate(actions):
        output.append(action)
        if action_id(action) != "is.workflow.actions.getvalueforkey":
            continue
        params = action_params(action)
        key = params.get("WFDictionaryKey")
        if not isinstance(key, str):
            continue
        cleaned = key.strip().translate(CHINESE_PUNCT_TRANSLATION)
        if not re.fullmatch(r"[A-Za-z0-9_ -]+([./][A-Za-z0-9_ -]+)+", cleaned):
            continue
        parts = [part.strip() for part in re.split(r"[./]", cleaned) if part.strip()]
        if len(parts) <= 1:
            continue
        params["WFDictionaryKey"] = parts[0]
        current_uuid = get_uuid(action) or make_uuid()
        action_params(action)["UUID"] = current_uuid
        previous_uuid = current_uuid
        for part in parts[1:]:
            new_uuid = make_uuid()
            new_action = {
                "WFWorkflowActionIdentifier": "is.workflow.actions.getvalueforkey",
                "WFWorkflowActionParameters": {
                    "UUID": new_uuid,
                    "WFInput": make_action_output_attachment(previous_uuid, "Dictionary Value"),
                    "WFDictionaryKey": part,
                },
            }
            output.append(new_action)
            previous_uuid = new_uuid
        report["changes"].append(
            {
                "rule": "split_illegal_key_path",
                "index": index,
                "from": key,
                "parts": parts,
            }
        )
    return output


def normalize_bool_and_enum_values(actions: List[Dict[str, Any]], schema: Dict[str, Any], report: Dict[str, Any]) -> None:
    """把明显的 bool / enum 字符串写法规范为 schema 更容易接受的值。"""
    bool_map = {
        "true": True,
        "false": False,
        "yes": True,
        "no": False,
        "on": True,
        "off": False,
        "开": True,
        "关": False,
        "开启": True,
        "关闭": False,
    }
    condition_map = {
        "equals": "Equals",
        "equal": "Equals",
        "is equal to": "Equals",
        "contains": "Contains",
        "greater": "Is Greater Than",
        "greater than": "Is Greater Than",
        ">": "Is Greater Than",
        "less": "Is Less Than",
        "less than": "Is Less Than",
        "<": "Is Less Than",
    }
    for index, action in enumerate(actions):
        allowed = get_allowed_params(action_id(action), schema)
        params = action_params(action)
        for param_name, value in list(params.items()):
            if isinstance(value, str) and value.strip().lower() in bool_map:
                params[param_name] = bool_map[value.strip().lower()]
                report["changes"].append(
                    {"rule": "normalize_bool_and_enum_values", "index": index, "param": param_name, "to": params[param_name]}
                )
                continue

            if param_name == "WFCondition" and isinstance(value, str):
                normalized = condition_map.get(value.strip().lower())
                if normalized:
                    params[param_name] = normalized
                    report["changes"].append(
                        {"rule": "normalize_bool_and_enum_values", "index": index, "param": param_name, "to": normalized}
                    )


def check_semantic_consistency_for_bool_enum(actions: List[Dict[str, Any]], report: Dict[str, Any]) -> None:
    """
    轻量语义一致性检查。

    无 LLM 版本只做高置信度检测：分支标题和布尔开关方向明显冲突时报警。
    """
    branch_context: List[str] = []
    for index, action in enumerate(actions):
        params = action_params(action)
        if action_id(action) == "is.workflow.actions.choosefrommenu" and get_control_mode(action) == 1:
            title = str(params.get("WFMenuItemTitle") or params.get("WFMenuItemAttributedTitle") or "")
            if title:
                branch_context.append(title.lower())
        if action_id(action) == "is.workflow.actions.choosefrommenu" and get_control_mode(action) == 2 and branch_context:
            branch_context.pop()

        if "OnValue" not in params:
            continue
        context = " ".join(branch_context)
        value = params.get("OnValue")
        if any(token in context for token in ["off", "stop", "关闭", "停止"]) and value is True:
            report["warnings"].append(
                {
                    "rule": "semantic_consistency_bool_enum",
                    "index": index,
                    "param": "OnValue",
                    "message": "当前分支标题像 Off/Stop，但 OnValue=True；可能存在语义反转。",
                }
            )
        if any(token in context for token in ["on", "start", "开启", "启动"]) and value is False:
            report["warnings"].append(
                {
                    "rule": "semantic_consistency_bool_enum",
                    "index": index,
                    "param": "OnValue",
                    "message": "当前分支标题像 On/Start，但 OnValue=False；可能存在语义反转。",
                }
            )


def apply_data_flow_grounding(
    actions: List[Dict[str, Any]],
    *,
    schema: Optional[Dict[str, Any]] = None,
    control_first: bool = False,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """对单条样本执行 data-flow grounding。"""
    schema = schema or load_action_schema()
    grounded = copy.deepcopy(actions or [])
    report: Dict[str, Any] = {"changes": [], "warnings": []}

    if control_first:
        grounded, control_report = apply_control_flow_grounding(grounded)
        report["changes"].extend({**item, "rule": f"control_first.{item.get('rule')}"} for item in control_report["changes"])
        report["warnings"].extend({**item, "rule": f"control_first.{item.get('rule')}"} for item in control_report["warnings"])

    ensure_action_uuid(grounded, report)
    clean_chinese_punctuation(grounded, report)
    repair_similar_parameter_names(grounded, schema, report)
    drop_disallowed_parameters(grounded, schema, report)
    repair_reference_parameter_shapes(grounded, schema, report)
    grounded = split_illegal_key_path(grounded, schema, report)
    ensure_action_uuid(grounded, report)
    fill_required_fixed_parameters(grounded, schema, report)
    normalize_bool_and_enum_values(grounded, schema, report)
    validate_source_target_consistency(grounded, schema, report)
    check_semantic_consistency_for_bool_enum(grounded, report)
    return grounded, report


def main() -> None:
    ensure_utf8_stdio()
    parser = argparse.ArgumentParser(description="参数与变量引用 grounding：结构合法化、来源一致性、保守语义检查。")
    parser.add_argument("--predictions", default=None, help="predictions.jsonl 路径或 run 目录路径。")
    parser.add_argument("--baseline", default=None, help="未传 predictions 时，用 code/json/direct-code/direct-json 定位目录。")
    parser.add_argument("--model-prefix", default=None, help="未传 predictions 时，用模型名前缀定位目录，如 qwen3-32b。")
    parser.add_argument("--dataset", default=str(DEFAULT_DATASET_PATH), help="GT 数据集路径。")
    parser.add_argument("--schema", default=str(DEFAULT_ACTION_SCHEMA_PATH), help="action_127 schema 路径。")
    parser.add_argument("--output-dir", default=None, help="输出目录；默认写入 PrepStation/Grounding/runs。")
    parser.add_argument("--control-first", action="store_true", help="先调用 control_flow_post_grouding，再做 data-flow grounding。")
    args = parser.parse_args()

    predictions_path = resolve_predictions_path(
        predictions=args.predictions,
        baseline=args.baseline,
        model_prefix=args.model_prefix,
    )
    dataset_path = Path(args.dataset)
    schema_path = Path(args.schema)
    if not dataset_path.is_absolute():
        dataset_path = PROJECT_ROOT / dataset_path
    if not schema_path.is_absolute():
        schema_path = PROJECT_ROOT / schema_path
    schema = load_action_schema(schema_path)
    output_dir = create_output_dir("data_flow_grounding", predictions_path, args.output_dir)

    summary = run_grounding_pipeline(
        predictions_path=predictions_path,
        dataset_path=dataset_path,
        output_dir=output_dir,
        grounding_name="data_flow_grounding",
        apply_one=lambda sample_id, actions, record: apply_data_flow_grounding(
            actions,
            schema=schema,
            control_first=args.control_first,
        ),
    )

    print("data_flow_grounding 完成")
    print(f"输出目录: {output_dir}")
    print(f"修复前: {summary['original_metrics']}")
    print(f"修复后: {summary['grounded_metrics']}")
    print(f"规则统计: {summary['report_summary']}")


if __name__ == "__main__":
    main()
