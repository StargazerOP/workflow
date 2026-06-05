def is_workflow_actions_appearance(
    operation: str = "set",
    style: str = "default",
) -> tuple[object, str]:
    """
    Set or toggle the system appearance mode.

    Parameters:
        operation: Operation mode. Supported values: "set", "toggle".
        style: Appearance style when operation is "set". Supported values:
            "dark", "light", "default". Ignored when operation is "toggle".

    Returns:
        A tuple of:
        - output: "<none>" because this action has no meaningful direct output
        - phone_state: a phone action description string
    """
    if not isinstance(operation, str):
        operation = str(operation)
    if not isinstance(style, str):
        style = str(style)

    operation = operation.strip().lower()
    style = style.strip().lower()

    valid_operations = {"set", "toggle"}
    valid_styles = {"dark", "light", "default"}

    if operation not in valid_operations:
        raise ValueError(f"Invalid operation: {operation}. Expected one of {sorted(valid_operations)}")

    if style not in valid_styles:
        raise ValueError(f"Invalid style: {style}. Expected one of {sorted(valid_styles)}")

    output = "<none>"

    if operation == "toggle":
        phone_state = "[phone action] Toggle the system appearance between dark mode and light mode."
    else:
        if style == "dark":
            phone_state = "[phone action] Set the system appearance to dark mode."
        elif style == "light":
            phone_state = "[phone action] Set the system appearance to light mode."
        else:
            phone_state = "[phone action] Set the system appearance to the default automatic appearance."

    return output, phone_state