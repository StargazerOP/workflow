"""Action handler registry for mock execution.

The copied PrepStation action functions use filenames derived from Shortcut
action identifiers, for example ``is.workflow.actions.notification`` maps to
``is_workflow_actions_notification``. Most handlers return
``(output, phone_state)`` where ``phone_state`` is either ``"<none>"`` or a
human-readable phone/system side effect.
"""

from __future__ import annotations

import importlib
import inspect
from dataclasses import dataclass
from typing import Any, Callable, Dict, Optional


Handler = Callable[..., tuple[Any, str]]

INTERNAL_PARAM_KEYS = {
    "UUID",
    "CustomOutputName",
    "WFOutputName",
    "OutputName",
    "WFResultName",
    "WFSerializationType",
}


@dataclass
class ActionRunResult:
    output: Any
    phone_state: str
    kind: str


def action_identifier_to_function_name(action_identifier: str) -> str:
    return str(action_identifier or "").replace(".", "_")


def load_action_handler(action_identifier: str) -> Optional[Handler]:
    function_name = action_identifier_to_function_name(action_identifier)
    if not function_name:
        return None
    try:
        module = importlib.import_module(f"shortcut_runtime.shortcuts2func.{function_name}")
    except ModuleNotFoundError:
        return None
    handler = getattr(module, function_name, None)
    return handler if callable(handler) else None


def run_action_handler(action_identifier: str, params: Dict[str, Any]) -> ActionRunResult:
    handler = load_action_handler(action_identifier)
    if handler is None:
        return ActionRunResult(
            output=f"<mock output for {action_identifier}>",
            phone_state="<unsupported>",
            kind="unsupported",
        )

    output, phone_state = handler(**_adapt_handler_params(handler, params or {}))
    kind = "phone_state_change" if phone_state and phone_state != "<none>" else "data_return"
    return ActionRunResult(output=output, phone_state=phone_state, kind=kind)


def _adapt_handler_params(handler: Handler, params: Dict[str, Any]) -> Dict[str, Any]:
    """Drop Shortcut bookkeeping fields and adapt simple WFInput aliases."""
    clean_params = {
        key: value
        for key, value in params.items()
        if key not in INTERNAL_PARAM_KEYS and value is not None
    }
    signature = inspect.signature(handler)
    parameters = signature.parameters
    accepts_kwargs = any(param.kind is inspect.Parameter.VAR_KEYWORD for param in parameters.values())
    accepted_names = {
        name
        for name, param in parameters.items()
        if param.kind in {inspect.Parameter.POSITIONAL_OR_KEYWORD, inspect.Parameter.KEYWORD_ONLY}
    }
    required_names = [
        name
        for name, param in parameters.items()
        if param.default is inspect.Parameter.empty
        and param.kind in {inspect.Parameter.POSITIONAL_OR_KEYWORD, inspect.Parameter.KEYWORD_ONLY}
    ]

    if "WFInput" in clean_params:
        if "Text" in accepted_names and "Text" not in clean_params:
            clean_params["Text"] = clean_params["WFInput"]
        elif "Input" in accepted_names and "Input" not in clean_params:
            clean_params["Input"] = clean_params["WFInput"]
        elif len(required_names) == 1 and required_names[0] not in clean_params:
            clean_params[required_names[0]] = clean_params["WFInput"]

    if accepts_kwargs:
        return clean_params
    return {key: value for key, value in clean_params.items() if key in accepted_names}
