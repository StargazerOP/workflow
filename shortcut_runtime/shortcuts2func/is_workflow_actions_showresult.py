def is_workflow_actions_showresult(
    Text: object,
) -> tuple[object, str]:
    """
    Show a preview of the provided content.

    This action primarily presents content to the user and, when run via Siri,
    may speak text aloud. In a Python simulation, we preserve and return the
    provided content as the action output and describe the UI/system effect as
    a phone action.

    Returns:
        output: the same content that was provided
        phone_state: a phone action description indicating the content is shown
    """
    if Text is None:
        raise ValueError("Text is required.")

    output = Text

    if isinstance(Text, str):
        preview = Text.strip()
        if len(preview) > 120:
            preview = preview[:117] + "..."
        phone_state = f'[phone action] Show a result preview containing the text: "{preview}"'
    else:
        phone_state = "[phone action] Show a result preview for the provided content."

    return output, phone_state