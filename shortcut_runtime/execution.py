"""Debug-time mock execution for internal workflow graphs."""

from __future__ import annotations

from copy import deepcopy
from typing import Any, Dict, Iterable, List, Set, Tuple

from shortcut_runtime.action_registry import run_action_handler
from shortcut_runtime.shortcuts2python.Convert_ShortCut_to_Python import build_uuid_var_map, convert_shortcut


REFERENCE_TYPES = {"ActionOutput", "Variable"}
CODE_MARKER_PREFIX = "__WORKFLOW_UI_NODE__:"


def compact_value(value: Any) -> Any:
    if value is None:
        return None
    if isinstance(value, str):
        return value if len(value) <= 120 else f"{value[:120]}..."
    if isinstance(value, (int, float, bool)):
        return value
    if isinstance(value, list):
        return [compact_value(item) for item in value[:8]]
    if isinstance(value, dict):
        return {key: compact_value(item) for key, item in list(value.items())[:10]}
    return str(value)


def get_ordered_nodes(workflow: Dict[str, Any]) -> List[Tuple[str, Dict[str, Any]]]:
    nodes = workflow.get("nodes") or {}
    visited: Set[str] = set()
    ordered: List[Tuple[str, Dict[str, Any]]] = []

    start_id = next((node_id for node_id, node in nodes.items() if node.get("type") == "start"), None)

    def visit(node_id: str | None) -> None:
        if not node_id or node_id in visited or node_id not in nodes:
            return
        visited.add(node_id)
        node = nodes[node_id]
        ordered.append((node_id, node))
        for key in ("next", "true_branch", "false_branch", "next_in_loop", "next_after_loop", "back"):
            visit(node.get(key))

    visit(start_id)

    for node_id in sorted(nodes.keys(), key=_natural_node_key):
        visit(node_id)

    return ordered


def execute_debug_run(
    workflow: Dict[str, Any],
    selected_node_id: str | None,
    mode: str = "all",
    user_inputs: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    ordered = get_ordered_nodes(workflow)
    debug_view = build_shortcuts2python_debug_view(workflow)
    readable_output_vars = debug_view["output_vars"]
    execution_ids = _get_execution_ids(ordered, selected_node_id, mode)
    context_input = (user_inputs or {}).get("shortcut_input", "<mock shortcut input>")
    variables: Dict[str, Any] = {}
    outputs_by_uuid: Dict[str, Any] = {}
    outputs_by_name: Dict[str, Any] = {"ExtensionInput": context_input, "ShortcutInput": context_input}
    phone_state_changes: List[Dict[str, Any]] = []
    trace: List[Dict[str, Any]] = []
    stopped = False

    for index, (node_id, node) in enumerate(ordered, start=1):
        tool = node.get("tool") or {}
        params = deepcopy(tool.get("params") or {})
        references = _find_references(params)
        should_execute = node_id in execution_ids and not stopped
        action_name = tool.get("name") or node.get("type") or "unknown"
        legacy_output_var = tool.get("output_var")
        output_var = readable_output_vars.get(node_id) or legacy_output_var or f"step_{index}"
        uuid = params.get("UUID")

        trace_item = {
            "node_id": node_id,
            "index": index,
            "name": node.get("name") or node_id,
            "action": action_name,
            "status": "skipped",
            "input": {
                "params": compact_value(params),
                "references": references,
            },
            "output": None,
            "output_var": output_var,
            "variables": dict(variables),
            "state_change": {},
            "error": None,
        }

        if not should_execute:
            trace.append(trace_item)
            continue

        if mode == "node" and references:
            trace_item.update(
                status="error",
                error={
                    "reason": "当前节点依赖前序 ActionOutput，单节点运行无法自动获得该输入。",
                    "suggestion": "请改用 Run To Here，从头执行到当前节点以自动传递前序输出。",
                    "missing_references": references,
                },
            )
            stopped = True
            trace.append(trace_item)
            continue

        if node.get("type") == "start":
            output = context_input
            trace_item.update(
                status="success",
                output={"kind": "data_return", "value": compact_value(output)},
            )
            _remember_output(output, output_var, uuid, node_id, variables, outputs_by_uuid, outputs_by_name)
            _remember_output_alias(output, legacy_output_var, output_var, variables, outputs_by_name)
            trace_item["variables"] = dict(variables)
            trace.append(trace_item)
            continue

        try:
            resolved_params = _resolve_references(params, variables, outputs_by_uuid, outputs_by_name)
        except MissingReferenceError as exc:
            trace_item.update(
                status="error",
                error={
                    "reason": str(exc),
                    "suggestion": "检查前序节点是否已执行，或切换到 Run To Here / Run All。",
                    "missing_references": exc.references,
                },
            )
            stopped = True
            trace.append(trace_item)
            continue

        try:
            result = run_action_handler(action_name, resolved_params)
            status = "warning" if result.kind == "unsupported" else "success"
            output_kind = "data_return" if result.kind == "unsupported" else result.kind
            trace_item["status"] = status
            trace_item["input"] = {
                "params": compact_value(resolved_params),
                "references": references,
            }
            trace_item["output"] = {
                "kind": output_kind,
                "value": compact_value(result.output),
            }
            if status == "warning":
                trace_item["error"] = {
                    "reason": f"未覆盖动作：{action_name}",
                    "suggestion": "当前使用 fallback mock output；后续可补充对应 action handler。",
                }
            if result.phone_state and result.phone_state not in {"<none>", "<unsupported>"}:
                state_change = {"target": action_name, "effect": result.phone_state}
                trace_item["state_change"] = state_change
                phone_state_changes.append({"node_id": node_id, **state_change})
            _remember_output(
                result.output,
                output_var,
                uuid,
                node_id,
                variables,
                outputs_by_uuid,
                outputs_by_name,
            )
            _remember_output_alias(result.output, legacy_output_var, output_var, variables, outputs_by_name)
            trace_item["variables"] = dict(variables)
            trace.append(trace_item)
        except Exception as exc:  # Keep debug execution contained and explainable.
            trace_item.update(
                status="error",
                error={
                    "reason": f"{type(exc).__name__}: {exc}",
                    "suggestion": "检查该 action handler 的参数格式，或补充更稳健的 mock 输入。",
                },
            )
            stopped = True
            trace.append(trace_item)

    return {
        "mode": mode,
        "selected_node_id": selected_node_id,
        "trace": trace,
        "code_lines": debug_view["code_lines"],
        "final_output": _last_executed_output(trace),
        "phone_state_changes": phone_state_changes,
    }


def build_shortcuts2python_code_lines(workflow: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Render workflow code through shortcuts2python and map lines back to node ids."""
    return build_shortcuts2python_debug_view(workflow)["code_lines"]


def build_shortcuts2python_debug_view(workflow: Dict[str, Any]) -> Dict[str, Any]:
    """Render code lines and readable output variables in one shortcuts2python pass."""
    actions, node_actions = _build_shortcut_actions(workflow, include_markers=True)

    if not actions:
        return {
            "code_lines": [
                {"text": "import datetime", "node_id": None},
                {"text": "", "node_id": None},
                {"text": "# No executable Shortcut actions.", "node_id": None},
            ],
            "output_vars": {},
        }

    try:
        code = convert_shortcut({"WFWorkflowActions": actions}) or ""
    except Exception as exc:
        fallback_output_vars = _fallback_output_vars(workflow)
        return {
            "code_lines": _build_fallback_code_lines(workflow, exc),
            "output_vars": fallback_output_vars,
        }

    node_output_vars = _node_output_vars_from_actions(node_actions)
    mapped_lines: List[Dict[str, Any]] = []
    current_node_id: str | None = None
    for raw_line in code.splitlines():
        stripped = raw_line.strip()
        if stripped.startswith(f"# {CODE_MARKER_PREFIX}"):
            current_node_id = stripped.replace("# ", "", 1).split(CODE_MARKER_PREFIX, 1)[1]
            continue
        mapped_lines.append(
            {
                "text": raw_line,
                "node_id": current_node_id,
                "output_var": node_output_vars.get(current_node_id) if current_node_id else None,
            }
        )

    return {
        "code_lines": mapped_lines,
        "output_vars": node_output_vars or _fallback_output_vars(workflow),
    }


def build_shortcuts2python_output_vars(workflow: Dict[str, Any]) -> Dict[str, str]:
    """Return the readable output variable name used by shortcuts2python for each node."""
    return build_shortcuts2python_debug_view(workflow)["output_vars"]


def _build_shortcut_actions(
    workflow: Dict[str, Any],
    include_markers: bool,
) -> Tuple[List[Dict[str, Any]], List[Tuple[str, Dict[str, Any]]]]:
    actions: List[Dict[str, Any]] = []
    node_actions: List[Tuple[str, Dict[str, Any]]] = []
    for node_id, node in get_ordered_nodes(workflow):
        tool = node.get("tool") or {}
        action_id = tool.get("name")
        if node.get("type") == "start" or not action_id:
            continue
        params = deepcopy(tool.get("params") or {})
        if include_markers:
            marker = f"{CODE_MARKER_PREFIX}{node_id}"
            actions.append(
                {
                    "WFWorkflowActionIdentifier": "is.workflow.actions.comment",
                    "WFWorkflowActionParameters": {"WFCommentActionText": marker},
                }
            )
        action = {
            "WFWorkflowActionIdentifier": action_id,
            "WFWorkflowActionParameters": params,
        }
        actions.append(action)
        node_actions.append((node_id, action))
    return actions, node_actions


def _node_output_vars_from_actions(node_actions: List[Tuple[str, Dict[str, Any]]]) -> Dict[str, str]:
    uuid2var = build_uuid_var_map([action for _, action in node_actions])
    node_output_vars: Dict[str, str] = {}
    for node_id, action in node_actions:
        params = action.get("WFWorkflowActionParameters", {}) or {}
        uuid = params.get("UUID")
        if uuid and uuid in uuid2var:
            node_output_vars[node_id] = uuid2var[uuid]
    return node_output_vars


def _fallback_output_vars(workflow: Dict[str, Any]) -> Dict[str, str]:
    output_vars: Dict[str, str] = {}
    for node_id, node in get_ordered_nodes(workflow):
        tool = node.get("tool") or {}
        output_var = tool.get("output_var")
        if output_var:
            output_vars[node_id] = output_var
    return output_vars


def _build_fallback_code_lines(workflow: Dict[str, Any], error: Exception) -> List[Dict[str, Any]]:
    lines: List[Dict[str, Any]] = [
        {"text": "# shortcuts2python conversion failed; using safe fallback code view", "node_id": None},
        {"text": f"# {type(error).__name__}: {error}", "node_id": None},
        {"text": "import datetime", "node_id": None},
        {"text": "", "node_id": None},
    ]
    for node_id, node in get_ordered_nodes(workflow):
        tool = node.get("tool") or {}
        action_id = tool.get("name")
        if node.get("type") == "start" or not action_id:
            continue
        params = tool.get("params") or {}
        param_names = [
            key.replace("-", "_")
            for key, value in params.items()
            if key not in {"UUID", "CustomOutputName"} and value not in ("", None)
        ]
        args = ", ".join(f"{name}=..." for name in param_names[:8])
        function_name = str(action_id).replace(".", "_")
        output_var = tool.get("output_var") or f"{node_id}_output"
        lines.append({"text": f"# {node.get('name') or node_id}", "node_id": node_id, "output_var": output_var})
        lines.append({"text": f"{output_var} = {function_name}({args})", "node_id": node_id, "output_var": output_var})
        lines.append({"text": "", "node_id": None})
    return lines


class MissingReferenceError(Exception):
    def __init__(self, message: str, references: List[Dict[str, Any]]):
        super().__init__(message)
        self.references = references


def _get_execution_ids(
    ordered: Iterable[Tuple[str, Dict[str, Any]]],
    selected_node_id: str | None,
    mode: str,
) -> Set[str]:
    ordered_ids = [node_id for node_id, _ in ordered]
    if mode == "all":
        return set(ordered_ids)
    if not selected_node_id:
        return set()
    if mode == "node":
        return {selected_node_id}
    if selected_node_id not in ordered_ids:
        return set()
    target_index = ordered_ids.index(selected_node_id)
    return set(ordered_ids[: target_index + 1])


def _find_references(value: Any) -> List[Dict[str, Any]]:
    refs: List[Dict[str, Any]] = []
    seen: Set[Tuple[Any, Any, Any]] = set()

    def append_ref(ref: Dict[str, Any]) -> None:
        key = (ref.get("type"), ref.get("outputName"), ref.get("outputUUID"))
        if key in seen:
            return
        seen.add(key)
        refs.append(ref)

    def visit(item: Any) -> None:
        if isinstance(item, list):
            for child in item:
                visit(child)
            return
        if not isinstance(item, dict):
            return
        value_obj = item.get("Value")
        if isinstance(value_obj, dict) and value_obj.get("Type") in REFERENCE_TYPES:
            append_ref(
                {
                    "type": value_obj.get("Type"),
                    "outputName": value_obj.get("OutputName") or value_obj.get("VariableName"),
                    "outputUUID": value_obj.get("OutputUUID"),
                }
            )
        if item.get("Type") in REFERENCE_TYPES or item.get("VariableName"):
            append_ref(
                {
                    "type": item.get("Type") or "Variable",
                    "outputName": item.get("OutputName") or item.get("VariableName"),
                    "outputUUID": item.get("OutputUUID"),
                }
            )
        for child in item.values():
            visit(child)

    visit(value)
    return refs


def _resolve_references(
    value: Any,
    variables: Dict[str, Any],
    outputs_by_uuid: Dict[str, Any],
    outputs_by_name: Dict[str, Any],
) -> Any:
    missing: List[Dict[str, Any]] = []

    def resolve(item: Any) -> Any:
        if isinstance(item, list):
            return [resolve(child) for child in item]
        if not isinstance(item, dict):
            return item

        if item.get("Type") == "ExtensionInput":
            return outputs_by_name.get("ExtensionInput", "<mock shortcut input>")

        if item.get("WFSerializationType") == "WFTextTokenString":
            return _resolve_text_token_string(item, variables, outputs_by_uuid, outputs_by_name, missing)

        reference = _extract_reference(item)
        if reference is not None:
            resolved = _lookup_reference(reference, variables, outputs_by_uuid, outputs_by_name)
            if resolved is _MISSING:
                missing.append(reference)
                return item
            return resolved

        return {key: resolve(child) for key, child in item.items()}

    resolved_value = resolve(value)
    if missing:
        raise MissingReferenceError("无法解析前序 ActionOutput / Variable 引用。", missing)
    return resolved_value


def _resolve_text_token_string(
    item: Dict[str, Any],
    variables: Dict[str, Any],
    outputs_by_uuid: Dict[str, Any],
    outputs_by_name: Dict[str, Any],
    missing: List[Dict[str, Any]],
) -> Any:
    value_obj = item.get("Value")
    if not isinstance(value_obj, dict):
        return item

    base_string = value_obj.get("string", "")
    attachments = value_obj.get("attachmentsByRange") or {}
    if not attachments:
        return base_string

    resolved_attachments: List[Tuple[int, int, Any]] = []
    for range_key, attachment in sorted(attachments.items(), key=lambda pair: _range_start(pair[0])):
        if not isinstance(attachment, dict):
            continue
        start, length = _parse_range(range_key)
        if attachment.get("Type") == "ExtensionInput":
            resolved_attachments.append((start, length, outputs_by_name.get("ExtensionInput", "<mock shortcut input>")))
            continue
        reference = _extract_reference(attachment)
        if reference is None:
            resolved_attachments.append((start, length, attachment))
            continue
        resolved = _lookup_reference(reference, variables, outputs_by_uuid, outputs_by_name)
        if resolved is _MISSING:
            missing.append(reference)
            resolved_attachments.append((start, length, attachment))
        else:
            resolved_attachments.append((start, length, resolved))

    stripped_base = base_string.replace("\ufffc", "")
    if len(resolved_attachments) == 1 and stripped_base == "":
        return resolved_attachments[0][2]

    parts: List[str] = []
    cursor = 0
    for start, length, resolved in resolved_attachments:
        if start > cursor:
            parts.append(base_string[cursor:start])
        parts.append(_token_to_text(resolved))
        cursor = start + length
    if cursor < len(base_string):
        parts.append(base_string[cursor:])
    return "".join(parts)


def _parse_range(range_key: str) -> Tuple[int, int]:
    try:
        start, length = str(range_key).strip("{}").split(",", 1)
        return int(start.strip()), int(length.strip())
    except Exception:
        return 0, 0


def _range_start(range_key: str) -> int:
    return _parse_range(range_key)[0]


def _token_to_text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, (list, tuple, set)):
        return "\n".join(_token_to_text(item) for item in value)
    return str(value)


def _extract_reference(item: Dict[str, Any]) -> Dict[str, Any] | None:
    value_obj = item.get("Value")
    if isinstance(value_obj, dict) and value_obj.get("Type") in REFERENCE_TYPES:
        return {
            "type": value_obj.get("Type"),
            "outputName": value_obj.get("OutputName") or value_obj.get("VariableName"),
            "outputUUID": value_obj.get("OutputUUID"),
        }
    if item.get("Type") in REFERENCE_TYPES or item.get("VariableName"):
        return {
            "type": item.get("Type") or "Variable",
            "outputName": item.get("OutputName") or item.get("VariableName"),
            "outputUUID": item.get("OutputUUID"),
        }
    return None


_MISSING = object()


def _lookup_reference(
    reference: Dict[str, Any],
    variables: Dict[str, Any],
    outputs_by_uuid: Dict[str, Any],
    outputs_by_name: Dict[str, Any],
) -> Any:
    output_uuid = reference.get("outputUUID")
    output_name = reference.get("outputName")
    if output_uuid and output_uuid in outputs_by_uuid:
        return outputs_by_uuid[output_uuid]
    if output_name and output_name in outputs_by_name:
        return outputs_by_name[output_name]
    if output_name and output_name in variables:
        return variables[output_name]
    return _MISSING


def _remember_output(
    output: Any,
    output_var: str | None,
    uuid: str | None,
    node_id: str,
    variables: Dict[str, Any],
    outputs_by_uuid: Dict[str, Any],
    outputs_by_name: Dict[str, Any],
) -> None:
    variables[f"{node_id}_output"] = compact_value(output)
    if output_var:
        variables[output_var] = compact_value(output)
        outputs_by_name[output_var] = output
    if uuid:
        outputs_by_uuid[uuid] = output


def _remember_output_alias(
    output: Any,
    alias: str | None,
    primary_output_var: str | None,
    variables: Dict[str, Any],
    outputs_by_name: Dict[str, Any],
) -> None:
    if not alias or alias == primary_output_var:
        return
    variables[alias] = compact_value(output)
    outputs_by_name[alias] = output


def _last_executed_output(trace: List[Dict[str, Any]]) -> Any:
    for item in reversed(trace):
        if item.get("status") in {"success", "warning"} and item.get("output") is not None:
            return item["output"]
    return None


def _natural_node_key(node_id: str) -> Tuple[str, int]:
    prefix, _, suffix = node_id.rpartition("_")
    if suffix.isdigit():
        return prefix, int(suffix)
    return node_id, 0
