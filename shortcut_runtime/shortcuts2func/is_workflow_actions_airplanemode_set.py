def is_workflow_actions_airplanemode_set(
    operation: str = "set",
    OnValue: bool | int = True,
) -> tuple[object, str]:
    """
    Set or toggle Airplane Mode on the device.

    This action does not produce a meaningful data output. Since Airplane Mode is a
    phone/system setting that cannot be directly changed by standard Python, the
    function validates inputs and returns a descriptive phone action string.

    Returns:
        tuple[object, str]:
            - output: "<none>"
            - phone_state: a phone action description starting with "[phone action]"
    """
    valid_operations = {"set", "toggle"}
    if operation not in valid_operations:
        raise ValueError(f"Invalid operation: {operation}. Must be one of {sorted(valid_operations)}.")

    if isinstance(OnValue, bool):
        normalized_on_value = OnValue
    elif isinstance(OnValue, int) and OnValue in (0, 1):
        normalized_on_value = bool(OnValue)
    else:
        raise ValueError("OnValue must be a bool or an int 0/1.")

    output = "<none>"

    if operation == "toggle":
        phone_state = "[phone action] Toggle Airplane Mode on the device."
    else:
        target_state = "on" if normalized_on_value else "off"
        phone_state = f"[phone action] Set Airplane Mode to {target_state} on the device."

    return output, phone_state