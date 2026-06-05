"""快捷指令到 Python 的核心转换工具集。

这里承担三件事：
1. 把 Shortcuts 里形态复杂的参数值转换为安全的 Python 表达式；
2. 把扁平的动作列表解析成带层级的控制流树；
3. 在输出前补齐 Shortcuts 的隐式输入、隐式输出和空分支，保证生成代码可编译。

代码生成器面对的是开放数据集：同一个字段可能是字符串、plist 二进制、魔法变量、
动作输出引用或嵌套结构。因此本文件的注释重点解释“为什么要这样兜底”，而不是
重复语法本身。
"""

import ast
import copy
import hashlib
import pickle
import plistlib
import re
import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Set

last_uuid: Optional[str] = None

GLOBAL_IGNORED_ACTION_PARAMETER_KEYS = {
    "UUID",
}

ACTION_SPECIFIC_IGNORED_PARAMETER_KEYS = {
    "is.workflow.actions.getitemfromlist": {"WFVariable", "WFRepeatCount"},
    "is.workflow.actions.text.replace": {"WFVariable"},
    "is.workflow.actions.text.split": {"Show-text", "Show_text"},
    "is.workflow.actions.text.combine": {"Show-text", "Show_text"},
    "is.workflow.actions.url": {"Show-WFURLActionURL", "Show_WFURLActionURL"},
    "is.workflow.actions.openurl": {"Show-WFInput", "Show_WFInput"},
}

IMPLICIT_INPUT_ACTIONS = {
    "is.workflow.actions.text.split",
    "is.workflow.actions.text.combine",
    "is.workflow.actions.text.match",
    "is.workflow.actions.text.replace",
}

METADATA_DIR = Path(__file__).resolve().parents[1] / "metadata"


def _load_action_schema() -> Dict[str, Any]:
    with open(METADATA_DIR / "action_127.json", "r", encoding="utf-8") as f:
        return json.load(f)


def _derive_identifier2keyparams(schema: Dict[str, Any]) -> Dict[str, str]:
    preferred = [
        "WFInput",
        "Input",
        "text",
        "WFText",
        "WFURL",
        "WFContentItemInputParameter",
        "WFImage",
        "WFFile",
        "WFItems",
    ]
    result: Dict[str, str] = {}
    for action_id, spec in schema.items():
        paras = spec.get("paras", {}) or {}
        chosen = ""
        for key in preferred:
            if key in paras:
                chosen = key
                break
        if not chosen:
            for key in paras:
                lowered = key.lower()
                if "input" in lowered or lowered in {"text", "url"}:
                    chosen = key
                    break
        result[action_id.replace(".", "_")] = chosen
    return result


def _derive_identifier2output(schema: Dict[str, Any]) -> Dict[str, str]:
    result: Dict[str, str] = {}
    for action_id, spec in schema.items():
        output_name = spec.get("default_output_name")
        if output_name:
            result[action_id.replace(".", "_")] = str(output_name)
    return result


actions_tool = _load_action_schema()
identifier2keyparams = _derive_identifier2keyparams(actions_tool)
identifier2output = _derive_identifier2output(actions_tool)


UUID_RE = re.compile(r"\b[A-F0-9]{8}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{12}\b")
_PY_KEYWORDS = {
    "False", "None", "True", "and", "as", "assert", "async", "await",
    "break", "class", "continue", "def", "del", "elif", "else", "except",
    "finally", "for", "from", "global", "if", "import", "in", "is",
    "lambda", "nonlocal", "not", "or", "pass", "raise", "return",
    "try", "while", "with", "yield", "match", "case",
}

# 统一固定 CurrentDate 的转换结果，便于做可复现的数据构造与测试。
# 固定 CurrentDate 的生成结果，让批量转换和回归检查具备可复现性。
_FIXED_CURRENT_DATETIME_EXPR = "datetime.datetime(2026, 1, 1, 0, 0, 0)"

def py_str_literal(s: Any, max_len: int = 384) -> str:
    """把任意输入压成合法 Python 字符串字面量，并限制过长文本的输出体积。"""
    if s is None:
        s = ""
    if not isinstance(s, str):
        s = str(s)

    if max_len and len(s) > max_len:
        s = s[: max_len // 2] + s[-max_len // 2 :]

    # repr 会自动处理引号、换行和反斜杠，是生成普通字符串参数的安全出口。
    return repr(s)


def py_fstring_literal(s: Any, max_len: int = 384) -> str:
    """生成可嵌入表达式的三引号字符串片段，主要供魔法变量拼接场景使用。"""
    if s is None:
        s = ""
    if not isinstance(s, str):
        s = str(s)

    if max_len and len(s) > max_len:
        s = s[: max_len // 2] + s[-max_len // 2 :]

    # 使用三引号保留复杂表达式上下文，同时转义反斜杠以避免字面内容被误解释。
    s = s.replace("\\", "\\\\")
    s = s.replace('"""', '\\"\\"\\"')
    return f'"""{s}"""'

def escape_single_quotes(input_string: Any, max_len: int = 384) -> str:
    """保留旧调用方需要的单引号转义工具。"""
    if isinstance(input_string, list):
        return str([escape_single_quotes(x, max_len=max_len) for x in input_string])

    if not isinstance(input_string, str):
        input_string = str(input_string)

    placeholder = "<triple_quotes_placeholder>"
    input_string = input_string.replace("'''", placeholder)
    input_string = input_string.replace("'", "\\'")
    input_string = input_string.replace(placeholder, "'''")

    if len(input_string) > max_len:
        input_string = input_string[: max_len // 2] + input_string[-max_len // 2 :]

    return input_string


def normalize_var_name(name: str) -> str:
    """把 Shortcuts 中的自然语言名称清洗成 Python 变量名。"""
    name = "" if name is None else str(name)
    name = name.strip().lower()
    name = re.sub(r"\s+", "_", name)
    name = re.sub(r"[^\w]", "_", name, flags=re.UNICODE)
    name = re.sub(r"_+", "_", name).strip("_")
    if not name:
        return ""
    if name[0].isdigit():
        name = f"var_{name}"
    if name in {k.lower() for k in _PY_KEYWORDS}:
        name = f"{name}_"
    return name


def normalize_ref_name(name: str) -> str:
    """
    把被引用的 Shortcuts 变量名规范化为生成器使用的 Python 标识符。

    例如 Shortcuts 中的 ``{Query}`` 和生成变量 ``query`` 应该指向同一个值。
    """
    v = normalize_var_name(name)
    return v if v else re.sub(r"[^a-zA-Z0-9_]", "_", str(name or ""))


def _is_probable_python_expr(s: str) -> bool:
    """快速筛出“可能真的是表达式”的字符串，避免把普通文本误当代码。"""
    if s in {"None", "True", "False"}:
        return True
    if "[" in s or "(" in s:
        return True
    if "." in s:
        segments = s.split(".")
        if all(seg.isidentifier() for seg in segments):
            return any(any(ch.isupper() for ch in seg) for seg in segments[1:])
    return False


class FixedUUIDGenerator:
    """确定性的 UUID 生成器，用于给隐式输出补一个稳定引用。"""

    def __init__(self) -> None:
        self.index = 0

    def generate_uuid(self) -> str:
        """按递增序号生成形状合法的 UUID 字符串。"""
        self.index += 1

        part5 = self.index & 0xFFFFFFFFFFFF
        part4 = (self.index >> 48) & 0xFFFF
        part3 = (self.index >> 64) & 0xFFFF
        part2 = (self.index >> 80) & 0xFFFF
        part1 = (self.index >> 96) & 0xFFFFFFFF

        part1_str = format(part1, "08X")
        part2_str = format(part2, "04X")
        part3_str = format(part3, "04X")
        part4_str = format(part4, "04X")
        part5_str = format(part5, "012X")

        return f"{part1_str}-{part2_str}-{part3_str}-{part4_str}-{part5_str}"


# 将快捷指令里的数字文本转为 Python 数字字面量；解析失败时返回 None。
def _to_python_number_literal(s: str):
    """
    输入: "80", "1,8", "42.0"
    输出: "80", "1.8", "42.0"  (注意：返回的是“代码字符串”，不是 float)
    解析失败返回 None
    """
    if s is None:
        return None
    if isinstance(s, (int, float)):
        # 转成最短可读字面量
        return str(s)

    s = str(s).strip()
    if not re.compile(r"^-?\d+(?:[.,]\d+)?$").match(s):
        return None
    s = s.replace(",", ".")
    # 可选：把 "80.0" 变 "80"
    try:
        f = float(s)
        if f.is_integer():
            return str(int(f))
        return str(f)
    except ValueError:
        return None

# 先做低成本形态判断，真正保留为表达式前还会进行语法编译校验。
def _looks_like_python_expr(x: str) -> bool:
    """
    粗略判断 x 是否已经是 Python 表达式（变量、下标、函数调用等）。
    如果是表达式，就不应该再加引号/再解析数字。
    """
    if x is None:
        return False
    x = str(x).strip()
    if not x:
        return False
    # 已经是字符串字面量
    if len(x) >= 2 and ((x[0] == x[-1] == "'") or (x[0] == x[-1] == '"')):
        return True
    # 变量名/属性/下标/调用的常见字符
    return bool(re.match(r"^[A-Za-z_][A-Za-z0-9_]*(?:[\.\[\(].*)?$", x))


def ensure_nonempty_python_blocks(lines: List[str]) -> List[str]:
    """整理生成后的代码块，补齐 Python 语法要求但 Shortcuts 允许省略的结构。"""
    fixed = list(lines)
    i = 0
    while i < len(fixed):
        line = fixed[i]
        stripped = line.strip()
        if stripped.endswith(":") and not stripped.startswith("#"):
            block_indent = len(line) - len(line.lstrip(" "))
            child_indent = block_indent + 4
            insert_at = i + 1
            has_statement = False
            j = i + 1

            while j < len(fixed):
                candidate = fixed[j]
                candidate_stripped = candidate.strip()
                if not candidate_stripped:
                    j += 1
                    continue

                candidate_indent = len(candidate) - len(candidate.lstrip(" "))
                if candidate_indent <= block_indent:
                    break

                if candidate_stripped.startswith("#"):
                    insert_at = j + 1
                    j += 1
                    continue

                has_statement = True
                break

            if not has_statement:
                # Shortcuts 分支里可能只有注释；Python 需要一个真实语句占位。
                fixed.insert(insert_at, " " * child_indent + "pass")

        i += 1

    i = 0
    while i < len(fixed):
        line = fixed[i]
        stripped = line.strip()
        if stripped.startswith("match ") and stripped.endswith(":"):
            match_indent = len(line) - len(line.lstrip(" "))
            direct_indent = match_indent + 4
            j = i + 1
            while j < len(fixed):
                candidate = fixed[j]
                candidate_stripped = candidate.strip()
                if not candidate_stripped:
                    j += 1
                    continue

                candidate_indent = len(candidate) - len(candidate.lstrip(" "))
                if candidate_indent <= match_indent:
                    break

                if candidate_indent == direct_indent and not candidate_stripped.startswith("case "):
                    # match 语句的直接子节点必须是 case；孤立语句归入默认分支。
                    fixed.insert(j, " " * direct_indent + "case _:")
                    j += 1
                    while j < len(fixed):
                        nested = fixed[j]
                        nested_stripped = nested.strip()
                        if not nested_stripped:
                            j += 1
                            continue
                        nested_indent = len(nested) - len(nested.lstrip(" "))
                        if nested_indent <= match_indent:
                            break
                        if nested_indent == direct_indent and nested_stripped.startswith("case "):
                            break
                        fixed[j] = "    " + nested
                        j += 1
                    continue

                j += 1

        i += 1
    return fixed


class Node:
    """转换树中的一个动作节点，负责把自身及子节点渲染为 Python 代码。"""

    def __init__(
        self,
        action: str,
        params: Dict[str, Any],
        index_id: Optional[int] = None,
        children: Optional[List["Node"]] = None,
    ) -> None:
        self.action = action
        self.params = params
        self.index_id = index_id
        self.children = children if children is not None else []
        self.max_len = 384

    def _alloc_auto_name(self, uuid: str) -> str:
        """为没有显式名称的 UUID 生成稳定的自动变量名。"""
        normalized_uuid = re.sub(r"[^A-Fa-f0-9]", "", str(uuid))
        if normalized_uuid:
            return f"auto_out_{normalized_uuid[:8].lower()}"
        digest = hashlib.md5(str(uuid).encode("utf-8")).hexdigest()[:8]
        return f"auto_out_{digest}"

    def uuid_to_var(self, uuid: Optional[str], uuid_var_map: Optional[Dict[str, str]]) -> str:
        """把动作输出 UUID 翻译成当前代码里的变量名。"""
        if not uuid:
            return "None"
        if uuid_var_map is not None and uuid in uuid_var_map:
            v = uuid_var_map[uuid]
            if isinstance(v, str) and v.isidentifier() and v not in _PY_KEYWORDS:
                return v
        v = self._alloc_auto_name(uuid)
        if not v.isidentifier() or v in _PY_KEYWORDS:
            v = "auto_out"
        return v

    def _find_last_output_var(self, uuid_var_map: Optional[Dict[str, str]]) -> Optional[str]:
        for child in reversed(self.children):
            nested = child._find_last_output_var(uuid_var_map)
            if nested:
                return nested
            child_uuid = child.params.get("UUID")
            if child_uuid:
                return child.uuid_to_var(child_uuid, uuid_var_map)
        return None

    def process_value(self, value: Any) -> str:
        """把普通 Python 值安全地转成可嵌入函数调用的代码片段。"""
        if value == "nothing":
            return "None"
        if isinstance(value, str):
            # f-string 通常来自上游显式构造，保留原样能避免重复转义。
            if value.startswith(("f'", 'f"', "f'''", 'f"""')):
                return value
            stripped = value.strip()
            if stripped:
                # 只有能被 Python 解析的字面量才原样保留；否则按普通文本转义。
                if (
                    len(stripped) >= 2
                    and stripped[0] == stripped[-1]
                    and stripped[0] in ("'", '"')
                ):
                    try:
                        ast.literal_eval(stripped)
                        return stripped
                    except Exception:
                        pass
                if stripped[0] in ("[", "{", "("):
                    try:
                        ast.literal_eval(stripped)
                        return stripped
                    except Exception:
                        pass
                if _looks_like_python_expr(stripped) and _is_probable_python_expr(stripped):
                    try:
                        # 形态像表达式还不够，必须能按 eval 模式编译。
                        compile(stripped, "<shortcut_expr>", "eval")
                        return stripped
                    except SyntaxError:
                        pass
            return py_str_literal(value, max_len=self.max_len)

        if isinstance(value, list):
            return "[" + ", ".join(self.process_value(v) for v in value) + "]"

        if isinstance(value, dict):
            return "{" + ", ".join(
                f"{py_str_literal(str(k), max_len=self.max_len)}: {self.process_value(v)}"
                for k, v in value.items()
            ) + "}"

        return repr(value)

    def handle_aggrandizements(self, init_value: str, aggrandizements: List[Dict[str, Any]]) -> str:
        """应用 Shortcuts 的变量附加修饰，如属性读取、单位转换、类型转换。"""
        value = init_value
        for aggrandizement in aggrandizements:
            aggrandizement_type = aggrandizement["Type"]

            if aggrandizement_type == "WFPropertyVariableAggrandizement":
                property_name = aggrandizement["PropertyName"]
                if isinstance(property_name, str) and property_name.isidentifier():
                    value = f"{value}.{property_name}"
                else:
                    value = f"{value}[{self.process_value(property_name)}]"

            elif aggrandizement_type == "WFUnitVariableAggrandizement":
                unit_type = aggrandizement["WFMeasurementUnitType"]
                unit_symbol = aggrandizement["WFUnitSymbol"]
                value = f'unit_variable_transform(value={value}, unit_type="{unit_type}", unit_symbol="{unit_symbol}")'

            elif aggrandizement_type == "WFCoercionVariableAggrandizement":
                coercion_class = aggrandizement["CoercionItemClass"]
                if coercion_class == "WFStringContentItem":
                    value = f"str({value})"
                elif coercion_class == "WFDictionaryValueVariableAggrandizement":
                    value = f"dict({value})"
                elif coercion_class == "WFNumberContentItem":
                    value = f"float({value})"
                else:
                    value = f'coerce_variable(value={value}, coercion_class="{coercion_class}")'

            elif aggrandizement_type == "WFDateFormatVariableAggrandizement":
                date_format = aggrandizement.get("WFDateFormatStyle", None)
                time_format = aggrandizement.get("WFTimeFormatStyle", None)
                iso_include_time = aggrandizement.get("WFISO8601IncludeTime", None)

                value = f"format_date(value={value}"
                if date_format:
                    value += f", date_format='{date_format}'"
                if time_format:
                    value += f", time_format='{time_format}'"
                if iso_include_time is not None:
                    value += f", iso_include_time={iso_include_time}"
                value += ")"

            elif aggrandizement_type == "WFDictionaryValueVariableAggrandizement":
                dictionary_key = aggrandizement["DictionaryKey"]
                value = f"{value}[{self.process_value(dictionary_key)}]"

            else:
                raise ValueError(f"Unsupported aggrandizement type: {aggrandizement_type}")

        return value

    def handle_magic_value(self, value: Dict[str, Any], uuid_var_map: Optional[Dict[str, str]]) -> str:
        """展开带附件区间的“魔法变量”文本，拼成 Python 字符串表达式。"""
        base_string = value["string"]
        attachments = value["attachmentsByRange"]
        sorted_attachments = sorted(
            attachments.items(),
            key=lambda x: int(x[0].strip("{}").split(",")[0]),
        )
        parts: List[str] = []
        cursor = 0

        for range_key, attachment in sorted_attachments:
            start, length = map(int, range_key.strip("{}").split(","))
            if start > cursor:
                parts.append(py_str_literal(base_string[cursor:start], max_len=self.max_len))

            if attachment["Type"] == "Variable":
                # 引用变量名需要与生成变量名统一，例如 Query -> query。
                raw = attachment.get("VariableName", "")
                ans = normalize_ref_name(raw)
                aggrandizements = attachment.get("Aggrandizements", [])
                variable_expr = self.handle_aggrandizements(ans, aggrandizements)

            elif attachment["Type"] == "ActionOutput":
                out_uuid = attachment.get("OutputUUID")
                aggrandizements = attachment.get("Aggrandizements", [])
                base = self.uuid_to_var(out_uuid, uuid_var_map)
                variable_expr = self.handle_aggrandizements(base, aggrandizements)

            elif attachment["Type"] == "CurrentDate":
                variable_expr = _FIXED_CURRENT_DATETIME_EXPR

            elif attachment["Type"] == "ExtensionInput":
                variable_expr = 'input("Please enter the value: ")'

            elif attachment["Type"] == "Clipboard":
                variable_expr = "is_workflow_actions_getclipboard()"

            elif attachment["Type"] == "DeviceDetails":
                properties = [x["PropertyName"] for x in value.get("Aggrandizements", [])]
                if properties:
                    variable_expr = "is_workflow_actions_getdevicedetails(" + repr(properties) + ")"
                else:
                    variable_expr = "is_workflow_actions_getdevicedetails()"

            elif attachment["Type"] in {"Ask", "Input"}:
                variable_expr = 'input("Please enter the value:")'

            else:
                raise Exception(f"Magic value attachment type not implemented: {attachment['Type']}")

            parts.append(f"str({variable_expr})")
            cursor = start + length

        if cursor < len(base_string):
            parts.append(py_str_literal(base_string[cursor:], max_len=self.max_len))

        if len(parts) > 0:
            return " + ".join(parts)

        return py_str_literal(base_string, max_len=self.max_len)

    def get_variable(self, value: Any, uuid_var_map: Optional[Dict[str, str]]) -> Any:
        """递归解析 Shortcuts 参数值，返回可直接写入生成代码的表达式。"""
        if isinstance(value, str):
            return self.process_value(value)

        if isinstance(value, bytes):
            try:
                return self.process_value(plistlib.loads(value))
            except Exception:
                return self.process_value(value.decode(errors="ignore"))

        if isinstance(value, (int, float, bool)):
            return repr(value)

        if value is None:
            return "None"

        if isinstance(value, dict) and set(value.keys()) == {"string"}:
            # 数据集中常见 {'string': '...'} 包装，语义上就是一个普通文本值。
            return self.process_value(value["string"])

        if isinstance(value, dict) and value.get("WFSerializationType") == "WFDictionaryFieldValue":
            items = value.get("Value", {}).get("Value", {}).get("WFDictionaryFieldValueItems", [])
            parts = []
            for item in items:
                key, val = item["WFKey"], item["WFValue"]
                parts.append(f"{self.get_variable(key, uuid_var_map)}: {self.get_variable(val, uuid_var_map)}")
            return "{" + ", ".join(parts) + "}"

        if isinstance(value, dict) and value.get("WFSerializationType") == "WFArrayParameterState":
            items = value["Value"]
            parts = []
            for item in items:
                if isinstance(item, dict) and "WFItemType" in item and "WFValue" in item:
                    parts.append(str(self.get_variable(item["WFValue"], uuid_var_map)))
                else:
                    parts.append(self.process_value(item))
            return "[" + ", ".join(parts) + "]"

        if isinstance(value, dict) and "WFValue" in value:
            return self.get_variable(value["WFValue"], uuid_var_map)
        if isinstance(value, dict) and "Value" in value:
            return self.get_variable(value["Value"], uuid_var_map)

        if isinstance(value, dict) and "attachmentsByRange" in value and "string" in value:
            return self.handle_magic_value(value, uuid_var_map)

        if isinstance(value, dict) and "Type" in value:
            t = value["Type"]

            if t in {"ExtensionInput", "Ask", "Input"}:
                return 'input("Please enter the value:")'

            if t == "ActionOutput":
                out_uuid = value.get("OutputUUID")
                aggrandizements = value.get("Aggrandizements", [])
                base = self.uuid_to_var(out_uuid, uuid_var_map)
                return self.handle_aggrandizements(base, aggrandizements)

            if t == "Variable":
                # 引用变量名需要与生成变量名统一，避免大小写差异导致未定义变量。
                raw = value.get("VariableName", "")
                ans = normalize_ref_name(raw)
                if ans:
                    aggrandizements = value.get("Aggrandizements", [])
                    return self.handle_aggrandizements(ans, aggrandizements)
                if "Variable" in value:
                    return self.get_variable(value["Variable"], uuid_var_map)

            if t == "Clipboard":
                return "is_workflow_actions_getclipboard()"

            if t == "CurrentDate":
                return _FIXED_CURRENT_DATETIME_EXPR

            if t == "DeviceDetails":
                properties = [x.get("PropertyName", None) for x in value.get("Aggrandizements", [])]
                properties = [x for x in properties if x is not None]
                if len(properties) == 1:
                    return f"is_workflow_actions_getdevicedetails({self.process_value(properties[0])})"
                elif len(properties) > 1:
                    return f"is_workflow_actions_getdevicedetails({repr(properties)})"
                return "is_workflow_actions_getdevicedetails()"

            raise Exception(f"Value type not implemented: {t}")

        if isinstance(value, list):
            return "[" + ", ".join(str(self.get_variable(v, uuid_var_map)) for v in value) + "]"

        if isinstance(value, dict):
            return "{" + ", ".join(f"{self.process_value(str(k))}: {self.get_variable(v, uuid_var_map)}" for k, v in value.items()) + "}"

        return self.process_value(value)

    def get_input_var(self, params: Dict[str, Any], uuid_var_map: Optional[Dict[str, str]]) -> Any:
        """解析动作输入；没有显式输入时沿用上一动作输出，这是 Shortcuts 的隐式管道。"""
        global last_uuid

        if "WFInput" not in params:
            if last_uuid:
                return self.uuid_to_var(last_uuid, uuid_var_map)
            return "None"

        wf_input = params["WFInput"]
        if isinstance(wf_input, dict) and "Variable" in wf_input:
            wf_input = wf_input["Variable"]

        if isinstance(wf_input, dict) and "WFSerializationType" in wf_input:
            value = wf_input["Value"]
        else:
            value = wf_input

        expr = self.get_variable(value, uuid_var_map)
        return expr if expr not in ("", None) else "None"

    def action_to_function_call(
        self,
        action_identifier: str,
        parameters: Dict[str, Any],
        uuid_var_map: Optional[Dict[str, str]],
    ) -> List[str]:
        """把普通动作转换为同名 Python 函数调用。"""
        if action_identifier in IMPLICIT_INPUT_ACTIONS:
            patched_parameters = dict(parameters)
            if action_identifier in {"is.workflow.actions.text.split", "is.workflow.actions.text.combine"}:
                if "text" not in patched_parameters and "WFInput" in patched_parameters:
                    patched_parameters["text"] = patched_parameters["WFInput"]
            elif action_identifier == "is.workflow.actions.text.match":
                if "text" not in patched_parameters:
                    if "WFInput" in patched_parameters:
                        patched_parameters["text"] = patched_parameters["WFInput"]
                    else:
                        input_expr = self.get_input_var(parameters, uuid_var_map)
                        if input_expr not in {"None", "''"}:
                            patched_parameters["text"] = input_expr
            elif action_identifier == "is.workflow.actions.text.replace":
                if "WFInput" not in patched_parameters and "text" in patched_parameters:
                    patched_parameters["WFInput"] = patched_parameters["text"]
            parameters = patched_parameters

        action_func = action_identifier.replace(".", "_")
        uuid = parameters.get("UUID")
        out_var = self.uuid_to_var(uuid, uuid_var_map) if uuid else None

        args = []
        ignored_keys = set(GLOBAL_IGNORED_ACTION_PARAMETER_KEYS)
        ignored_keys.update(ACTION_SPECIFIC_IGNORED_PARAMETER_KEYS.get(action_identifier, set()))
        for key, value in parameters.items():
            if key in ignored_keys:
                continue
            if value == "" or value is None:
                continue

            # 将参数名中的连字符替换为下划线，以符合 Python 命名规范
            # 参数名中的连字符替换为下划线，保证符合 Python 命名规范。
            python_key = key.replace("-", "_")

            if key == "WFInput":
                value_expr = self.get_input_var(parameters, uuid_var_map)
            else:
                value_expr = self.get_variable(value, uuid_var_map)

            args.append(f"{python_key}={value_expr}")

        call_expr = f"{action_func}(" + (", ".join(args)) + ")"

        if out_var:
            return [f"{out_var} = {call_expr}"]
        return [call_expr]

    def to_python(self, level: int = -1, uuid_var_map: Optional[Dict[str, str]] = None) -> List[str]:
        """递归渲染节点和子节点，返回 Python 源码行列表。"""
        global last_uuid
        indent = "    " * level
        code_lines: List[str] = []

        if self.action == "root":
            code_lines.append("import datetime")
            code_lines.append("")
        elif self.action in {"pass", "is.workflow.actions.nothing"}:
            code_lines.append(f"{indent}pass")

        elif self.action == "is.workflow.actions.comment":
            # Shortcuts 注释动作天然对应 Python 注释，逐行保留作者说明。
            comment_text = self.params.get("WFCommentActionText", "")
            raw = str(comment_text).replace("\r\n", "\n").replace("\r", "\n")
            for line in raw.split("\n"):
                code_lines.append(f"{indent}# {line}")

        elif self.action == "is.workflow.actions.conditional":

            if self.params["WFControlFlowMode"] == 0:

                condition = self.params.get("WFCondition", "")

                operator_map = {
                    "0": "<",
                    "1": "<=",
                    "2": ">",
                    "3": ">=",
                    "4": "==",
                    "5": "!=",
                    "99": "contains",
                    "100": "exists",
                    "101": "not exists",
                    "999": "not contains",
                    "Contains": "contains",
                    "Is Greater Than": ">",
                    "Is Less Than": "<",
                    "Equals": "==",
                    "": "contains",
                }
                operator = operator_map.get(str(condition), "contains")

                # 条件左值必须是表达式，例如 battery_level 或上一步输出。
                input_var = self.get_input_var(self.params, uuid_var_map)  # 必须是代码表达式，比如 battery_level

                # 条件右值可能是字符串字面量、数字字面量或变量表达式。
                value = self.get_comparison_value(self.params, uuid_var_map)  # 可能是 "'80'" 或 "80" 或变量表达式

                # 关键：优先用 WFNumberValue（Shortcuts 的数值常量来源）

                wf_num = self.params.get("WFNumberValue", None)

                wf_num_lit = _to_python_number_literal(wf_num) if wf_num is not None else None

                if operator in {">", ">=", "<", "<="}:

                    # 对数值比较：value 必须是数字字面量或数值表达式

                    if wf_num_lit is not None:

                        value_expr = wf_num_lit

                    else:

                        # 尝试把 value 本身解析成数字字面量（仅当它不是明显的表达式/不是引号字符串）

                        v_lit = _to_python_number_literal(value) if not _looks_like_python_expr(value) else None

                        value_expr = v_lit if v_lit is not None else value

                    code_lines.append(f"{indent}if {input_var} {operator} {value_expr}:")  # 不注入 _sc_num


                elif operator in {"==", "!="}:

                    # 如果是 WFNumberValue，按数值等于生成，避免数字字符串混淆。

                    if wf_num_lit is not None:

                        value_expr = wf_num_lit

                    else:

                        value_expr = value

                    code_lines.append(f"{indent}if {input_var} {operator} {value_expr}:")


                elif operator == "contains":

                    code_lines.append(f"{indent}if {value} in {input_var}:")

                elif operator == "not contains":

                    code_lines.append(f"{indent}if {value} not in {input_var}:")

                elif operator == "exists":

                    code_lines.append(f"{indent}if {input_var}:")

                elif operator == "not exists":

                    code_lines.append(f"{indent}if not {input_var}:")

                else:

                    raise Exception("Conditional operator not implemented")

            else:

                code_lines.append(f"{indent}else:")

        elif self.action in {"is.workflow.actions.setvariable", "is.workflow.actions.appendvariable"}:
            var_name = normalize_var_name(self.params.get("WFVariableName", ""))
            value_expr = self.get_input_var(self.params, uuid_var_map)
            if not var_name:
                code_lines.append(f"{indent}{value_expr}")
            else:
                code_lines.append(f"{indent}{var_name} = {value_expr}")

        elif self.action == "is.workflow.actions.repeat.each":
            index_str = "" if self.params.get("repeats_num", 1) == 1 else f"_{self.params['repeats_num']}"
            input_var = self.get_input_var(self.params, uuid_var_map)
            uuid = self.params.get("UUID")
            out_var = self.uuid_to_var(uuid, uuid_var_map) if uuid else f"repeat_results{index_str}"
            code_lines.append(f"{indent}{out_var} = []")
            code_lines.append(f"{indent}for repeat_index{index_str}, repeat_item{index_str} in enumerate({input_var}, start=1):")

        elif self.action == "is.workflow.actions.repeat.count":
            index_str = "" if self.params.get("repeats_num", 1) == 1 else f"_{self.params['repeats_num']}"
            count = self.get_variable(self.params.get("WFRepeatCount", 1), uuid_var_map)
            uuid = self.params.get("UUID")
            out_var = self.uuid_to_var(uuid, uuid_var_map) if uuid else f"repeat_results{index_str}"
            code_lines.append(f"{indent}{out_var} = []")
            code_lines.append(f"{indent}for repeat_index{index_str} in range(int({count})):")

        elif self.action == "is.workflow.actions.choosefrommenu":
            if self.params["WFControlFlowMode"] == 0:
                uuid = self.params.get("UUID")
                out_var = self.uuid_to_var(uuid, uuid_var_map) if uuid else "menu_result"
                prompt = self.params.get("WFMenuPrompt", "")
                prompt_expr = self.get_variable(prompt, uuid_var_map) if prompt != "" else "None"
                menu_items = self.params.get("WFMenuItems", [])
                options_text = ", ".join(str(item) for item in menu_items) if isinstance(menu_items, list) else ""
                if options_text:
                    options_prompt_expr = self.process_value(f"Options: {options_text}\\nEnter one item: ")
                    match_prompt_expr = (
                        f"(str({prompt_expr}) + '\\n' if {prompt_expr} not in (None, '') else '') + "
                        f"{options_prompt_expr}"
                    )
                    code_lines.append(f"{indent}{out_var} = input({match_prompt_expr})")
                    code_lines.append(f"{indent}match {out_var}:")
                elif prompt_expr == "None":
                    code_lines.append(f"{indent}{out_var} = input()")
                    code_lines.append(f"{indent}match {out_var}:")
                else:
                    code_lines.append(f"{indent}{out_var} = input({prompt_expr})")
                    code_lines.append(f"{indent}match {out_var}:")
            elif self.params["WFControlFlowMode"] == 1:
                title = self.params.get("WFMenuItemTitle", "")
                code_lines.append(f"{indent}case {self.process_value(title)}:")

        elif self.action == "is.workflow.actions.gettext":
            text = self.params.get("WFTextActionText", "")
            text_expr = self.get_variable(text, uuid_var_map) if text != "" else "''"
            uuid = self.params.get("UUID", "")
            out_var = self.uuid_to_var(uuid, uuid_var_map) if uuid else None
            if out_var:
                code_lines.append(f"{indent}{out_var} = {text_expr}")
            else:
                code_lines.append(f"{indent}{text_expr}")

        elif self.action == "is.workflow.actions.dictionary":
            uuid = self.params.get("UUID")
            items = self.params.get("WFItems", {}).get("Value", {}).get("WFDictionaryFieldValueItems", [])
            pairs = []
            for item in items:
                key, val = item["WFKey"], item["WFValue"]
                pairs.append(f"{self.get_variable(key, uuid_var_map)}: {self.get_variable(val, uuid_var_map)}")
            dict_expr = "{" + ", ".join(pairs) + "}"

            out_var = self.uuid_to_var(uuid, uuid_var_map) if uuid else None
            if out_var:
                code_lines.append(f"{indent}{out_var} = {dict_expr}")
            else:
                code_lines.append(f"{indent}{dict_expr}")

        elif self.action == "is.workflow.actions.getvalueforkey":
            uuid = self.params.get("UUID")
            variable = self.get_input_var(self.params, uuid_var_map)

            if self.params.get("WFGetDictionaryValueType", "") in {"All Keys", "All Values"} or "WFDictionaryKey" not in self.params:
                expr = variable
            else:
                key = self.get_variable(self.params["WFDictionaryKey"], uuid_var_map)
                expr = f"{variable}[{key}]"

            out_var = self.uuid_to_var(uuid, uuid_var_map) if uuid else None
            if out_var:
                code_lines.append(f"{indent}{out_var} = {expr}")
            else:
                code_lines.append(f"{indent}{expr}")

        elif self.action == "is.workflow.actions.ask":
            prompt = self.params.get("WFAskActionPrompt", "")
            prompt_expr = self.get_variable(prompt, uuid_var_map) if prompt != "" else "''"
            uuid = self.params.get("UUID", "")
            out_var = self.uuid_to_var(uuid, uuid_var_map) if uuid else None
            call = f"input({prompt_expr})"
            if out_var:
                code_lines.append(f"{indent}{out_var} = {call}")
            else:
                code_lines.append(f"{indent}{call}")

        else:
            lines = self.action_to_function_call(self.action, self.params, uuid_var_map)
            code_lines.extend(f"{indent}{ln}" for ln in lines)

        if "UUID" in self.params and self.params["UUID"]:
            last_uuid = self.params["UUID"]
        else:
            last_uuid = None

        for child in self.children:
            code_lines.extend(child.to_python(level + 1, uuid_var_map=uuid_var_map))

        if self.action in {"is.workflow.actions.repeat.each", "is.workflow.actions.repeat.count"}:
            index_str = "" if self.params.get("repeats_num", 1) == 1 else f"_{self.params['repeats_num']}"
            uuid = self.params.get("UUID")
            out_var = self.uuid_to_var(uuid, uuid_var_map) if uuid else f"repeat_results{index_str}"
            last_child_var = self._find_last_output_var(uuid_var_map)
            append_expr = last_child_var or (f"repeat_item{index_str}" if self.action == "is.workflow.actions.repeat.each" else f"repeat_index{index_str}")
            code_lines.append(f"{indent}    {out_var}.append({append_expr})")

        return code_lines

    def get_comparison_value(self, params: Dict[str, Any], uuid_var_map: Optional[Dict[str, str]]) -> Any:
        if "WFConditionalActionString" in params:
            value = params["WFConditionalActionString"]
            if (
                isinstance(value, dict)
                and "Value" in value
                and isinstance(value["Value"], dict)
                and "string" in value["Value"]
                and "attachmentsByRange" in value["Value"]
            ):
                return self.handle_magic_value(value["Value"], uuid_var_map)
            return self.get_variable(value, uuid_var_map)

        if "WFNumberValue" in params:
            return self.get_variable(params["WFNumberValue"], uuid_var_map)

        if "WFDate" in params:
            return self.get_variable(params["WFDate"], uuid_var_map)

        if "WFEnumeration" in params:
            return self.get_variable(params["WFEnumeration"], uuid_var_map)

        return "''"


class ShortcutParser:
    """把 Shortcuts 的扁平动作序列解析成控制流树。"""

    def __init__(self, shortcut_json: List[Dict[str, Any]]) -> None:
        # node_map / node2parent 是后续回填 UUID、关闭控制流分支的索引基础。
        self.shortcut_json = shortcut_json
        self.node_map: Dict[int, Node] = {}
        self.node2parent: Dict[int, int] = {}
        self.root = Node("root", {}, index_id=-1)
        self.node_map[-1] = self.root
        self.current_node = self.root
        self.action_handlers = {
            "is.workflow.actions.conditional": self.handle_conditional,
            "is.workflow.actions.repeat.each": self.handle_repeat_each,
            "is.workflow.actions.repeat.count": self.handle_repeat_count,
            "is.workflow.actions.choosefrommenu": self.handle_choosefrommenu,
        }
        self.uuid_generator = FixedUUIDGenerator()

    def collect_output_uuids(self) -> List[str]:
        """收集树上所有显式或补齐后的输出 UUID。"""
        out: List[str] = []

        def dfs(n: Node):
            u = n.params.get("UUID")
            if u:
                out.append(u)
            for c in n.children:
                dfs(c)

        dfs(self.root)
        return out

    def collect_generated_uuid_var_map(self, existing: Dict[str, str]) -> Dict[str, str]:
        """为解析过程中临时生成的 UUID 补充变量名映射。"""
        gen: Dict[str, str] = {}
        used: Set[str] = set(existing.values())

        def alloc(base: str = "auto_out") -> str:
            base = normalize_var_name(base) or "auto_out"
            if base not in used and base.isidentifier() and base not in _PY_KEYWORDS:
                used.add(base)
                return base
            i = 2
            while True:
                v = f"{base}_{i}"
                if v not in used and v.isidentifier() and v not in _PY_KEYWORDS:
                    used.add(v)
                    return v
                i += 1

        for u in self.collect_output_uuids():
            if u not in existing and u not in gen:
                gen[u] = alloc("auto_out")
        return gen

    def parse(self) -> None:
        """遍历原始动作列表，并按动作类型委派给对应控制流处理器。"""
        for index_id, action in enumerate(self.shortcut_json):
            action_id = action["WFWorkflowActionIdentifier"]
            params = action.get("WFWorkflowActionParameters", {})
            handler = self.action_handlers.get(action_id, self.handle_default)
            handler(action_id, params, index_id)

    def close_current_node(self) -> bool:
        """回到当前节点的父节点；遇到不完整控制流时安全回退到 root。"""
        if self.current_node.index_id == -1:
            return False
        parent_id = self.node2parent.get(self.current_node.index_id)
        if parent_id is None:
            self.current_node = self.root
            return False
        self.current_node = self.node_map.get(parent_id, self.root)
        return True

    def add_empty_child(self, node: Node) -> None:
        """给空控制流节点补 ``pass``，避免输出空代码块。"""
        if node.action in {
            "is.workflow.actions.conditional",
            "is.workflow.actions.choosefrommenu",
            "is.workflow.actions.repeat.each",
            "is.workflow.actions.repeat.count",
        } and node.children == []:
            node.children.append(Node("pass", {}, index_id=-1))
            return
        for child in node.children:
            self.add_empty_child(child)

    def add_necessary_UUID(self, node: Node) -> None:
        """补齐动作缺失的输入引用，让 Shortcuts 的隐式管道在 Python 中显式化。"""
        if len(node.children):
            now = node.children[0]
            now_key_paras = identifier2keyparams.get(now.action.replace(".", "_"), "")
            if len(now_key_paras) > 0 and now_key_paras not in now.params:
                parent = self.node_map[self.node2parent[now.index_id]]
                if node.action == "is.workflow.actions.conditional" and "WFInput" in parent.params:
                    now.params[now_key_paras] = copy.deepcopy(parent.params["WFInput"])

        most_frequent_uuid = None
        if len(node.children) > 0 and "UUID" in node.children[0].params:
            most_frequent_uuid = node.children[0].params["UUID"]

        for index in range(1, len(node.children)):
            now = node.children[index]
            last = node.children[index - 1]
            now_key_paras = identifier2keyparams.get(now.action.replace(".", "_"), "")

            if len(now_key_paras) > 0 and now_key_paras not in now.params:
                if "UUID" in last.params and last.params["UUID"]:
                    now.params[now_key_paras] = {
                        "Value": {"OutputName": "_", "OutputUUID": last.params["UUID"], "Type": "ActionOutput"},
                        "WFSerializationType": "WFTextTokenAttachment",
                    }
                elif last.action.replace(".", "_") in identifier2output or (
                    last.action == "is.workflow.actions.conditional" and last.params.get("WFControlFlowMode") == 2
                ):
                    last.params["UUID"] = self.uuid_generator.generate_uuid()
                    now.params[now_key_paras] = {
                        "Value": {"OutputName": "_", "OutputUUID": last.params["UUID"], "Type": "ActionOutput"},
                        "WFSerializationType": "WFTextTokenAttachment",
                    }
                    most_frequent_uuid = last.params["UUID"]
                else:
                    now.params[now_key_paras] = {
                        "Value": {"OutputName": "_", "OutputUUID": most_frequent_uuid, "Type": "ActionOutput"},
                        "WFSerializationType": "WFTextTokenAttachment",
                    }

            if "UUID" in now.params and now.params["UUID"]:
                most_frequent_uuid = now.params["UUID"]

        for child in node.children:
            self.add_necessary_UUID(child)

    def handle_contrl_UUID(self, node: Node) -> None:
        """把控制流结束节点上的 UUID 转移给实际产生输出的分支尾动作。"""
        for index, child in enumerate(node.children):
            if "is.workflow.actions.conditional" in child.action and child.params.get("WFControlFlowMode") == 2:
                endif_uuid = child.params.get("UUID")
                if endif_uuid is not None:
                    if index > 0 and len(node.children[index - 1].children):
                        node_to_change = node.children[index - 1].children[-1]
                        if node_to_change.action.replace(".", "_") in identifier2output:
                            node_to_change.params["UUID"] = endif_uuid

                    if index > 1 and len(node.children[index - 2].children):
                        node_to_change = node.children[index - 2].children[-1]
                        if node_to_change.action.replace(".", "_") in identifier2output:
                            node_to_change.params["UUID"] = endif_uuid

            elif "is.workflow.actions.choosefrommenu" in child.action and child.params.get("WFControlFlowMode") == 0:
                if child.params.get("UUID"):
                    endmenu_uuid = child.params.get("UUID", None)
                else:
                    endmenu_uuid = child.children[-1].params.get("UUID", None) if len(child.children) > 0 else None

                if endmenu_uuid is not None:
                    for subchild in child.children[:-1]:
                        if len(subchild.children) > 0:
                            node_to_change = subchild.children[-1]
                            if node_to_change.action.replace(".", "_") in identifier2output:
                                node_to_change.params["UUID"] = endmenu_uuid

                child.children = child.children[:-1]

            elif child.action in {"is.workflow.actions.repeat.count", "is.workflow.actions.repeat.each"} and child.params.get("WFControlFlowMode") == 2:
                endfor_uuid = child.params.get("UUID")
                if endfor_uuid is not None and index > 0 and len(node.children[index - 1].children):
                    node_to_change = node.children[index - 1].children[-1]
                    if node_to_change.action.replace(".", "_") in identifier2output:
                        node_to_change.params["UUID"] = endfor_uuid

        node.children = [
            child
            for child in node.children
            if not (
                child.action in {
                    "is.workflow.actions.conditional",
                    "is.workflow.actions.repeat.count",
                    "is.workflow.actions.repeat.each",
                }
                and child.params.get("WFControlFlowMode") == 2
            )
        ]

        for child in node.children:
            self.handle_contrl_UUID(child)

    def mark_multi_repeat(self, node: Node) -> None:
        """标记嵌套 repeat 层级，生成不冲突的 repeat_index 变量名。"""
        if "is.workflow.actions.repeat" in node.action:
            repeats_num = 0
            temp_node = node
            while temp_node.index_id != -1:
                if "is.workflow.actions.repeat" in temp_node.action:
                    repeats_num += 1
                temp_node = self.node_map[self.node2parent[temp_node.index_id]]
            node.params["repeats_num"] = repeats_num

        for child in node.children:
            self.mark_multi_repeat(child)

    def handle_conditional(self, action_id: str, params: Dict[str, Any], index_id: int) -> None:
        """处理 if / else / endif 三段式控制流。"""
        mode = params.get("WFControlFlowMode")

        if mode == 0:
            self.add_node(action_id, params, index_id)
            self.current_node = self.node_map[index_id]
        elif mode == 1:
            if not self.close_current_node():
                return
            self.add_node(action_id, params, index_id)
            self.current_node = self.node_map[index_id]
        elif mode == 2:
            if not self.close_current_node():
                return
            self.add_node(action_id, params, index_id)

    def handle_choosefrommenu(self, action_id: str, params: Dict[str, Any], index_id: int) -> None:
        """处理 Choose from Menu，并把菜单项转换为 Python match/case。"""
        mode = params.get("WFControlFlowMode")

        if mode == 0:
            self.add_node(action_id, params, index_id)
            self.current_node = self.node_map[index_id]

        elif mode == 1:
            if self.current_node.action == "is.workflow.actions.choosefrommenu" and self.current_node.params["WFControlFlowMode"] == 0:
                pre_branch_children = list(self.current_node.children)
                self.add_node(action_id, params, index_id)
                branch_node = self.node_map[index_id]
                if pre_branch_children:
                    branch_node.children.extend(pre_branch_children)
                    self.current_node.children = [branch_node]
                    for moved_child in pre_branch_children:
                        if moved_child.index_id is not None:
                            self.node2parent[moved_child.index_id] = branch_node.index_id
                self.current_node = branch_node
            elif self.current_node.action == "is.workflow.actions.choosefrommenu" and self.current_node.params["WFControlFlowMode"] == 1:
                if not self.close_current_node():
                    return
                self.add_node(action_id, params, index_id)
                self.current_node = self.node_map[index_id]
            else:
                implicit_params = {
                    "WFControlFlowMode": 0,
                    "GroupingIdentifier": params.get("GroupingIdentifier"),
                    "WFMenuPrompt": params.get("WFMenuPrompt", ""),
                    "WFMenuItems": [],
                }
                implicit_index = -(len(self.node_map) + 1)
                self.add_node(action_id, implicit_params, implicit_index)
                self.current_node = self.node_map[implicit_index]
                self.add_node(action_id, params, index_id)
                self.current_node = self.node_map[index_id]

        elif mode == 2:
            if not self.close_current_node():
                return
            self.add_node(action_id, params, index_id)
            self.close_current_node()

    def handle_repeat_each(self, action_id: str, params: Dict[str, Any], index_id: int) -> None:
        """处理遍历列表的 Repeat Each 控制流。"""
        mode = params.get("WFControlFlowMode")
        if mode == 0:
            self.add_node(action_id, params, index_id)
            self.current_node = self.node_map[index_id]
        elif mode == 2:
            if not self.close_current_node():
                return
            self.add_node(action_id, params, index_id)

    def handle_repeat_count(self, action_id: str, params: Dict[str, Any], index_id: int) -> None:
        """处理固定次数的 Repeat 控制流。"""
        mode = params.get("WFControlFlowMode")
        if mode == 0:
            self.add_node(action_id, params, index_id)
            self.current_node = self.node_map[index_id]
        elif mode == 2:
            if not self.close_current_node():
                return
            self.add_node(action_id, params, index_id)

    def handle_default(self, action_id: str, params: Dict[str, Any], index_id: int) -> None:
        """普通动作直接挂到当前节点下。"""
        self.add_node(action_id, params, index_id)

    def add_node(self, action_id: str, params: Dict[str, Any], index_id: int) -> None:
        """创建节点并维护父子索引关系。"""
        node = Node(action_id, copy.deepcopy(params), index_id)
        self.current_node.children.append(node)
        self.node2parent[index_id] = self.current_node.index_id
        self.node_map[index_id] = node

    def to_python(self, uuid_var_map: Optional[Dict[str, str]] = None) -> str:
        """输出最终源码，并做最后一轮结构整理。"""
        return "\n".join(ensure_nonempty_python_blocks(self.root.to_python(uuid_var_map=uuid_var_map)))
