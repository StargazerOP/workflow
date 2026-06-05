"""Shortcut JSON / .shortcut to Python conversion entrypoint."""

import json
import plistlib
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Union

from shortcut_runtime.shortcuts2python.utils import ShortcutParser, normalize_var_name

METADATA_DIR = Path(__file__).resolve().parents[1] / "metadata"

with open(METADATA_DIR / "action_127.json", "r", encoding="utf-8") as f:
    actions_tool = json.load(f)

_PY_KEYWORDS = {
    "False", "None", "True", "and", "as", "assert", "async", "await",
    "break", "class", "continue", "def", "del", "elif", "else", "except",
    "finally", "for", "from", "global", "if", "import", "in", "is",
    "lambda", "nonlocal", "not", "or", "pass", "raise", "return",
    "try", "while", "with", "yield", "match", "case",
}


def is_valid_identifier(name: str) -> bool:
    """判断候选变量名是否可以安全地出现在生成的 Python 代码中。"""
    return bool(name) and isinstance(name, str) and name.isidentifier() and name not in _PY_KEYWORDS


def _dedupe_name(base: str, used: Dict[str, int]) -> str:
    """
    基于原始名称生成唯一变量名，重名时追加递增后缀。

    Shortcuts 中不同动作可能声明相同输出名；Python 代码里必须唯一，因此这里
    用 ``used`` 记录出现次数，并在必要时回退到 ``result`` 系列名称。
    """
    base = normalize_var_name(base) or "result"
    if not is_valid_identifier(base):
        base = "result"

    if base in used:
        used[base] += 1
        candidate = f"{base}_{used[base]}"
    else:
        used[base] = 1
        candidate = base

    # 极端情况下后缀名仍可能不合法，统一回退到 result 系列名称。
    if not is_valid_identifier(candidate):
        base2 = "result"
        if base2 in used:
            used[base2] += 1
            candidate = f"{base2}_{used[base2]}"
        else:
            used[base2] = 1
            candidate = base2

    return candidate


def pick_best_name_for_action(action: Dict[str, Any]) -> str:
    """按“用户命名优先、系统默认兜底”的顺序挑选动作输出变量名。"""
    action_id = action.get("WFWorkflowActionIdentifier", "") or ""
    params = action.get("WFWorkflowActionParameters", {}) or {}

    # 1. 快捷指令里显式设置的变量名最贴近作者意图。
    wf_var_name = params.get("WFVariableName")
    if wf_var_name:
        nm = normalize_var_name(wf_var_name)
        if is_valid_identifier(nm):
            return nm

    # 2. 某些动作会把自定义输出名放在不同字段里，逐个兼容。
    for key in ("WFOutputName", "OutputName", "CustomOutputName", "WFResultName"):
        if params.get(key):
            nm = normalize_var_name(params.get(key))
            if is_valid_identifier(nm):
                return nm

    # 3. 动作定义表里的默认输出名通常比动作 ID 更可读。
    default_name = actions_tool.get(action_id, {}).get("default_output_name")
    if default_name:
        nm = normalize_var_name(default_name)
        if is_valid_identifier(nm):
            return nm

    # 4. 最后使用动作标识符尾段兜底。
    suffix = action_id.split(".")[-1] if action_id else "result"
    nm = normalize_var_name(suffix) or "result"
    if not is_valid_identifier(nm):
        nm = "result"
    return nm


def build_uuid_var_map(actions: List[Dict[str, Any]]) -> Dict[str, str]:
    """建立 Shortcuts 动作 UUID 到 Python 变量名的映射表。"""
    uuid2var: Dict[str, str] = {}
    used: Dict[str, int] = {}

    for action in actions:
        params = action.get("WFWorkflowActionParameters", {}) or {}
        u = params.get("UUID")
        if not u:
            continue

        base = pick_best_name_for_action(action) or "result"
        var = _dedupe_name(base, used)
        uuid2var[u] = var

    return uuid2var


def _normalize_shortcut_input(
    shortcut_input: Union[Dict[str, Any], List[Dict[str, Any]], str, Path]
) -> Dict[str, Any]:
    """把 dict、动作列表、JSON、plist、shortcut 文件统一归一化为 workflow dict。"""
    if isinstance(shortcut_input, dict):
        if "WFWorkflowActions" in shortcut_input:
            return shortcut_input
        if "WFWorkflowActionIdentifier" in shortcut_input:
            return {"WFWorkflowActions": [shortcut_input]}
        raise ValueError("Input dict must contain 'WFWorkflowActions' or be a single action dict.")

    if isinstance(shortcut_input, list):
        return {"WFWorkflowActions": shortcut_input}

    if isinstance(shortcut_input, (str, Path)):
        path = Path(shortcut_input)
        if not path.exists():
            raise FileNotFoundError(f"Input file not found: {path}")

        suffix = path.suffix.lower()
        if suffix == ".json":
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            return _normalize_shortcut_input(data)

        if suffix in {".plist", ".shortcut"}:
            with open(path, "rb") as f:
                data = plistlib.loads(f.read())
            return _normalize_shortcut_input(data)

        raise ValueError(f"Unsupported file suffix: {suffix}")

    raise TypeError("shortcut_input must be dict/list/path")


def convert_shortcut(
    shortcut_input: Union[Dict[str, Any], List[Dict[str, Any]], str, Path]
) -> Optional[str]:
    """转换单个快捷指令，返回可编译的 Python 源码字符串。"""
    shortcut_dict = _normalize_shortcut_input(shortcut_input)
    actions = shortcut_dict["WFWorkflowActions"]

    # 先构建控制流树，再补齐隐式输入、输出 UUID 和空分支。
    parser = ShortcutParser(actions)
    parser.parse()
    parser.add_necessary_UUID(parser.root)
    parser.handle_contrl_UUID(parser.root)
    parser.add_empty_child(parser.root)
    parser.mark_multi_repeat(parser.root)

    uuid2var = build_uuid_var_map(actions)
    # 解析过程中可能临时生成 UUID，这里补上对应变量名。
    uuid2var.update(parser.collect_generated_uuid_var_map(uuid2var))

    return parser.to_python(uuid_var_map=uuid2var)
