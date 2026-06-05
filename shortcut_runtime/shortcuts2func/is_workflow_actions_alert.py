def is_workflow_actions_alert(
    WFAlertActionMessage: str = "",
    WFAlertActionTitle: str | None = None,
    WFAlertActionCancelButtonShown: bool = True,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Display an alert dialog with a message and optional title.
    """
    if WFAlertActionMessage is None:
        WFAlertActionMessage = ""
    if not isinstance(WFAlertActionMessage, str):
        WFAlertActionMessage = str(WFAlertActionMessage)
    if WFAlertActionTitle is not None and not isinstance(WFAlertActionTitle, str):
        WFAlertActionTitle = str(WFAlertActionTitle)
    if not isinstance(WFAlertActionCancelButtonShown, bool):
        raise ValueError("WFAlertActionCancelButtonShown must be a boolean.")

    title_part = f' titled "{WFAlertActionTitle}"' if WFAlertActionTitle else ""
    cancel_part = "with both OK and Cancel buttons" if WFAlertActionCancelButtonShown else "with only an OK button"
    phone_state = (
        f'[phone action] Display an alert dialog{title_part} showing the message '
        f'"{WFAlertActionMessage}" {cancel_part}. If the user taps Cancel, '
        f"the shortcut stops; otherwise it continues."
    )
    return "<none>", phone_state
