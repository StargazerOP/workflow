def is_workflow_actions_list(
    WFItems: object,
) -> tuple[object, str]:
    """
    Create a list of items to pass to the next action.

    According to the action schema, WFItems may be:
    - a raw Python list
    - a variable/output reference already resolved into a Python object
    - a string containing interpolated variables/output text

    Returns:
        output: a Python list
        phone_state: "<none>"
    """
    if WFItems is None:
        raise ValueError("WFItems is required.")

    if isinstance(WFItems, list):
        output = WFItems
    elif isinstance(WFItems, tuple):
        output = list(WFItems)
    else:
        # If the input is a single resolved variable, string, or prior action output,
        # include it as one item in the resulting list.
        output = [WFItems]

    return output, "<none>"