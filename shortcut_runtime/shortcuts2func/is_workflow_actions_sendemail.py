def is_workflow_actions_sendemail(
    WFSendEmailActionSubject: str = "",
    WFSendEmailActionInputAttachments: object = None,
    WFSendEmailActionToRecipients: object = None,
    WFSendEmailActionShowComposeSheet: bool = True,
    WFEmailAccountActionSelectedAccount: object | None = None,
    WFSendEmailActionFrom: str | None = None,
    WFSendEmailActionCcRecipients: dict | None = None,
    WFSendEmailActionBccRecipients: dict | None = None,
    WFSendEmailActionSaveAsDraft: bool = False,
    **kwargs: object,
) -> tuple[object, str]:
    def _stringify(value: object) -> str:
        if value is None:
            return ""
        if isinstance(value, str):
            return value
        return str(value)

    def _normalize_recipients(value: object) -> list[str]:
        if value is None:
            return []
        if isinstance(value, str):
            cleaned = value.strip()
            return [cleaned] if cleaned else []
        if isinstance(value, dict):
            recipients: list[str] = []

            def _collect(obj: object) -> None:
                if isinstance(obj, str):
                    text = obj.strip()
                    if text:
                        recipients.append(text)
                elif isinstance(obj, list):
                    for item in obj:
                        _collect(item)
                elif isinstance(obj, dict):
                    for possible_key in (
                        "email", "emails", "value", "values", "address", "addresses",
                        "WFContactFieldValues", "SerializedEntry", "link.contentkit.emailaddress",
                    ):
                        if possible_key in obj:
                            _collect(obj[possible_key])

            _collect(value)
            return recipients
        if isinstance(value, list):
            recipients: list[str] = []
            for item in value:
                recipients.extend(_normalize_recipients(item))
            return recipients
        text = str(value).strip()
        return [text] if text else []

    if not isinstance(WFSendEmailActionSubject, str):
        WFSendEmailActionSubject = str(WFSendEmailActionSubject)
    if not isinstance(WFSendEmailActionShowComposeSheet, bool):
        raise TypeError("WFSendEmailActionShowComposeSheet must be a bool.")
    if not isinstance(WFSendEmailActionSaveAsDraft, bool):
        raise TypeError("WFSendEmailActionSaveAsDraft must be a bool.")

    to_recipients = _normalize_recipients(WFSendEmailActionToRecipients) or ["unspecified@example.com"]
    cc_recipients = _normalize_recipients(WFSendEmailActionCcRecipients)
    bcc_recipients = _normalize_recipients(WFSendEmailActionBccRecipients)
    subject = WFSendEmailActionSubject.strip()
    message_or_attachment = _stringify(WFSendEmailActionInputAttachments)
    selected_account = _stringify(WFEmailAccountActionSelectedAccount).strip()
    from_name = _stringify(WFSendEmailActionFrom).strip()

    action_parts: list[str] = []
    if WFSendEmailActionShowComposeSheet:
        action_parts.append("Open the email compose sheet")
    else:
        action_parts.append("Create an email draft without showing the compose sheet" if WFSendEmailActionSaveAsDraft else "Send an email without showing the compose sheet")
    if selected_account:
        action_parts.append(f"using account '{selected_account}'")
    if from_name and WFSendEmailActionShowComposeSheet:
        action_parts.append(f"with sender display name '{from_name}'")
    action_parts.append(f"to {to_recipients}")
    if cc_recipients:
        action_parts.append(f"cc {cc_recipients}")
    if bcc_recipients:
        action_parts.append(f"bcc {bcc_recipients}")
    action_parts.append(f"subject '{subject}'" if subject else "with an empty subject")
    if isinstance(WFSendEmailActionInputAttachments, str):
        action_parts.append(f"body '{message_or_attachment}'")
    else:
        action_parts.append("including non-text input as attachment(s)")

    return "<none>", "[phone action] " + ", ".join(action_parts) + "."
