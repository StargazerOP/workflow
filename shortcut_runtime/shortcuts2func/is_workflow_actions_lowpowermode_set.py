def is_workflow_actions_lowpowermode_set(
    operation: str = "set",
    OnValue: bool | int = True,
) -> tuple[object, str]:
    """
    Set, disable, or toggle Low Power Mode on the phone.

    Parameters:
        operation: "set" to explicitly enable/disable Low Power Mode, or "toggle" to switch its current state.
        OnValue: Used only when operation="set". Target Low Power Mode state as bool or 0/1.

    Returns:
        A tuple of:
        - output: "<none>"
        - phone_state: a phone action description string
    """
    if not isinstance(operation, str):
        operation = str(operation)

    operation = operation.strip().lower()
    valid_operations = {"set", "toggle"}
    if operation not in valid_operations:
        raise ValueError(f"Invalid operation: {operation}. Expected one of {sorted(valid_operations)}.")

    if operation == "toggle":
        output = "<none>"
        phone_state = "[phone action] Toggle Low Power Mode."
        return output, phone_state

    if isinstance(OnValue, bool):
        target_state = OnValue
    elif isinstance(OnValue, int):
        if OnValue not in (0, 1):
            raise ValueError("OnValue must be True/False or 0/1 when operation='set'.")
        target_state = bool(OnValue)
    else:
        raise ValueError("OnValue must be a bool or int (0 or 1) when operation='set'.")

    state_text = "enable" if target_state else "disable"
    output = "<none>"
    phone_state = f"[phone action] {state_text.capitalize()} Low Power Mode."
    return output, phone_state