def is_workflow_actions_flashlight(
    operation: str = "set",
    state: bool | int = True,
    WFFlashlightLevel: float = 0.5,
) -> tuple[object, str]:
    """
    Set the flashlight state or toggle it, with optional brightness adjustment.

    Returns:
        output: "<none>"
        phone_state: a phone action description string
    """
    valid_operations = {"set", "toggle"}
    if operation not in valid_operations:
        raise ValueError(f"Invalid operation: {operation}. Expected one of {sorted(valid_operations)}")

    if isinstance(state, bool):
        normalized_state = state
    elif isinstance(state, int) and state in (0, 1):
        normalized_state = bool(state)
    else:
        raise ValueError("state must be a bool or int 0/1")

    if not isinstance(WFFlashlightLevel, (int, float)) or isinstance(WFFlashlightLevel, bool):
        raise ValueError("WFFlashlightLevel must be a float in the range 0.0 to 1.0")
    brightness_level = float(WFFlashlightLevel)
    if not 0.0 <= brightness_level <= 1.0:
        raise ValueError("WFFlashlightLevel must be in the range 0.0 to 1.0")

    output = "<none>"

    if operation == "toggle":
        phone_state = f"[phone action] Toggle the flashlight. Set brightness to {brightness_level:.2f} if supported."
    else:
        state_text = "on" if normalized_state else "off"
        if normalized_state:
            phone_state = f"[phone action] Turn the flashlight {state_text} with brightness set to {brightness_level:.2f}."
        else:
            phone_state = f"[phone action] Turn the flashlight {state_text}."

    return output, phone_state