"""Action handler registry for mock execution.

The copied PrepStation action functions use filenames derived from Shortcut
action identifiers, for example ``is.workflow.actions.notification`` maps to
``is_workflow_actions_notification``. Most handlers return
``(output, phone_state)`` where ``phone_state`` is either ``"<none>"`` or a
human-readable phone/system side effect.
"""

from __future__ import annotations

import importlib
from dataclasses import dataclass
from typing import Any, Callable, Dict, Optional


Handler = Callable[..., tuple[Any, str]]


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

    output, phone_state = handler(**(params or {}))
    kind = "phone_state_change" if phone_state and phone_state != "<none>" else "data_return"
    return ActionRunResult(output=output, phone_state=phone_state, kind=kind)

