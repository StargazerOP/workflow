def is_workflow_actions_notification(
    WFNotificationActionBody: str = "",
    WFNotificationActionTitle: str | None = None,
    WFNotificationActionSound: bool = True,
    WFInput: object | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Display a local notification.
    """
    if WFNotificationActionBody is None:
        WFNotificationActionBody = ""
    if not isinstance(WFNotificationSound := WFNotificationActionSound, bool):
        raise TypeError("WFNotificationActionSound must be a bool.")

    body_text = str(WFNotificationActionBody).strip()
    title_text = None if WFNotificationActionTitle is None else str(WFNotificationActionTitle).strip()
    if title_text == "":
        title_text = None
    if not body_text:
        body_text = str(WFInput).strip() if WFInput is not None else ""

    attachment_desc = f" with attachment {repr(WFInput)}" if WFInput is not None else ""
    sound_desc = "with sound" if WFNotificationSound else "without sound"

    if title_text is not None:
        phone_state = f"[phone action] Show a local notification titled {title_text!r} with body {body_text!r}, {sound_desc}{attachment_desc}."
    else:
        phone_state = f"[phone action] Show a local notification with body {body_text!r}, {sound_desc}{attachment_desc}."
    return "<none>", phone_state
