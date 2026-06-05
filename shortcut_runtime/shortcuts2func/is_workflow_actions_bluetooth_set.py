def is_workflow_actions_bluetooth_set(
    operation: str = "set",
    OnValue: bool | int = True,
) -> tuple[object, str]:
    """
    Set Bluetooth: turn Bluetooth on, off, or toggle its current state.

    Parameters:
        operation: Operation mode. Must be "set" or "toggle".
        OnValue: Desired Bluetooth state when operation="set".
            Accepts True/False or 1/0.

    Returns:
        A tuple of:
        - output: "<none>"
        - phone_state: a phone action description string
    """
    valid_operations = {"set", "toggle"}
    if operation not in valid_operations:
        raise ValueError(f"Invalid operation: {operation}. Expected one of {sorted(valid_operations)}.")

    if operation == "set":
        if isinstance(OnValue, bool):
            on_value_bool = OnValue
        elif isinstance(OnValue, int) and OnValue in (0, 1):
            on_value_bool = bool(OnValue)
        else:
            raise ValueError("OnValue must be one of: True, False, 1, 0 when operation='set'.")

        state_text = "on" if on_value_bool else "off"
        phone_state = f"[phone action] Set Bluetooth to {state_text}."
    else:
        phone_state = "[phone action] Toggle Bluetooth."

    output = "<none>"
    return output, phone_state