def is_workflow_actions_cellulardata_set(
    operation: str = "set",
    OnValue: bool | int = True,
) -> tuple[object, str]:
    """
    Set or toggle cellular data.

    This action represents a phone/system setting change that cannot be executed
    directly in standard Python. It validates inputs and returns a descriptive
    phone action string.

    Returns:
        output: "<none>"
        phone_state: a phone action description starting with "[phone action]"
    """
    if not isinstance(operation, str):
        raise TypeError("operation must be a string.")

    operation = operation.strip().lower()
    valid_operations = {"set", "toggle"}
    if operation not in valid_operations:
        raise ValueError(f"Invalid operation: {operation}. Expected one of {sorted(valid_operations)}.")

    if isinstance(OnValue, bool):
        normalized_on_value = OnValue
    elif isinstance(OnValue, int):
        if OnValue not in (0, 1):
            raise ValueError("OnValue as int must be 0 or 1.")
        normalized_on_value = bool(OnValue)
    else:
        raise TypeError("OnValue must be a bool or int (0 or 1).")

    output = "<none>"

    if operation == "toggle":
        phone_state = "[phone action] Toggle cellular data."
    else:
        target_state = "on" if normalized_on_value else "off"
        phone_state = f"[phone action] Turn cellular data {target_state}."

    return output, phone_state