def is_workflow_actions_wifi_set(
    operation: str = "set",
    OnValue: bool | int | None = None,
) -> tuple[object, str]:
    """
    Set or toggle Wi‑Fi.

    Parameters:
        operation: Operation mode. Supported values:
            - "set": explicitly turn Wi‑Fi on or off
            - "toggle": toggle current Wi‑Fi state
        OnValue: Used only when operation="set".
            Accepts True/False or 1/0.
            If omitted, defaults to turning Wi‑Fi on.

    Returns:
        A tuple of:
        - output: "<none>"
        - phone_state: a phone action description in English
    """
    if not isinstance(operation, str):
        operation = str(operation)

    operation = operation.strip().lower()
    valid_operations = {"set", "toggle"}
    if operation not in valid_operations:
        raise ValueError(f"Invalid operation: {operation}. Expected one of {sorted(valid_operations)}")

    output = "<none>"

    if operation == "toggle":
        phone_state = "[phone action] Toggle Wi‑Fi."
        return output, phone_state

    if OnValue is None:
        wifi_enabled = True
    elif isinstance(OnValue, bool):
        wifi_enabled = OnValue
    elif isinstance(OnValue, int):
        if OnValue not in (0, 1):
            raise ValueError("OnValue must be True/False or 1/0 when operation='set'.")
        wifi_enabled = bool(OnValue)
    else:
        raise ValueError("OnValue must be True/False, 1/0, or None when operation='set'.")

    if wifi_enabled:
        phone_state = "[phone action] Turn on Wi‑Fi."
    else:
        phone_state = "[phone action] Turn off Wi‑Fi."

    return output, phone_state