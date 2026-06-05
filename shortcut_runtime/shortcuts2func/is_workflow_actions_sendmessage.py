def is_workflow_actions_sendmessage(
    WFSendMessageActionRecipients: object = None,
    WFSendMessageContent: str = "",
    IntentAppDefinition: dict | None = None,
    IntentAppIdentifier: object = None,
    ShowWhenRun: bool = True,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Send a message via the Messages app or another supported messaging app.
    """
    if IntentAppDefinition is None:
        IntentAppDefinition = {
            "BundleIdentifier": str(IntentAppIdentifier or "com.apple.MobileSMS"),
            "Name": "Messages",
            "TeamIdentifier": "0000000000",
        }

    if not isinstance(IntentAppDefinition, dict):
        raise TypeError("IntentAppDefinition must be a dict.")
    if not isinstance(ShowWhenRun, bool):
        raise TypeError("ShowWhenRun must be a bool.")

    if WFSendMessageActionRecipients is None:
        WFSendMessageActionRecipients = "unspecified recipient"
    if WFSendMessageContent is None:
        WFSendMessageContent = ""
    if not isinstance(WFSendMessageContent, str):
        WFSendMessageContent = str(WFSendMessageContent)

    app_name = IntentAppDefinition.get("Name") or IntentAppDefinition.get("BundleIdentifier") or "Messages"

    if isinstance(WFSendMessageActionRecipients, dict):
        recipient_text = (
            WFSendMessageActionRecipients.get("name")
            or WFSendMessageActionRecipients.get("Name")
            or WFSendMessageActionRecipients.get("phone")
            or WFSendMessageActionRecipients.get("Phone")
            or str(WFSendMessageActionRecipients)
        )
    elif isinstance(WFSendMessageActionRecipients, (list, tuple)):
        recipient_text = ", ".join(str(item) for item in WFSendMessageActionRecipients)
    else:
        recipient_text = str(WFSendMessageActionRecipients)

    recipient_text = recipient_text.strip() or "unspecified recipient"
    send_mode = "showing the compose interface for confirmation" if ShowWhenRun else "sending silently without showing the compose interface"
    phone_state = (
        f'[phone action] Open or send a message via "{app_name}" to {recipient_text} '
        f'with content: "{WFSendMessageContent}" ({send_mode}).'
    )
    return "<none>", phone_state
