def is_workflow_actions_setclipboard(
    WFInput: object,
    WFLocalOnly: bool = False,
    WFExpirationDate: str = "",
) -> tuple[object, str]:
    """
    Copy content to the system clipboard.

    Parameters:
        WFInput: The content to copy. It may come from a previous action output,
            a variable, or a direct value.
        WFLocalOnly: Whether the clipboard content should remain only on this device.
            Defaults to False.
        WFExpirationDate: Optional expiration time as a string, such as
            "Today at 3 PM". An empty string means no expiration.

    Returns:
        tuple[object, str]:
            output: "<none>"
            phone_state: a phone action description for setting clipboard content
    """
    if not isinstance(WFLocalOnly, bool):
        raise TypeError("WFLocalOnly must be a bool.")

    if WFExpirationDate is None:
        WFExpirationDate = ""
    if not isinstance(WFExpirationDate, str):
        raise TypeError("WFExpirationDate must be a str.")

    if WFInput is None:
        content_str = ""
    elif isinstance(WFInput, str):
        content_str = WFInput
    else:
        content_str = str(WFInput)

    local_scope = "locally on this device only" if WFLocalOnly else "on the system clipboard with cross-device syncing allowed"
    if WFExpirationDate.strip():
        phone_state = (
            f"[phone action] Set the system clipboard content to {content_str!r}, "
            f"store it {local_scope}, and make it expire at {WFExpirationDate!r}."
        )
    else:
        phone_state = (
            f"[phone action] Set the system clipboard content to {content_str!r} "
            f"and store it {local_scope}."
        )

    output = "<none>"
    return output, phone_state