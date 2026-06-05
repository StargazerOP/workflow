def is_workflow_actions_getvariable(
    WFVariable: object,
) -> tuple[object, str]:
    """
    Get the value of a specified variable and pass it to the next action.

    The input may be a user-defined variable value, a previous action output,
    or a built-in variable reference that has already been resolved by the
    surrounding workflow runtime. Aggrandizements such as type conversion,
    property access, or dictionary-key access are assumed to be handled before
    this function is called when applicable.

    Returns:
        output: the resolved variable value
        phone_state: "<none>"
    """
    if WFVariable is None:
        return None, "<none>"

    output = WFVariable
    phone_state = "<none>"
    return output, phone_state
