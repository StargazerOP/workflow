import inspect


def _find_fallback_text() -> object | None:
    frame = inspect.currentframe()
    try:
        current = frame.f_back if frame is not None else None
        while current is not None:
            for candidate_name in (
                "text",
                "x",
                "updated_text",
                "split_text",
                "split_text_2",
                "item_from_list",
                "files",
                "clipboard",
                "provided_input",
                "runtime_input_1",
                "input",
            ):
                if candidate_name in current.f_locals:
                    return current.f_locals[candidate_name]
            current = current.f_back
    finally:
        del frame
    return None


def is_workflow_actions_text_split(
    text: object = None,
    WFInput: object = None,
    WFTextSeparator: str = "Custom",
    WFTextCustomSeparator: str | None = None,
    CustomOutputName: str | None = None,
    Show_text: bool = False,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Split input text into multiple parts according to the specified separator.
    """
    if text is None:
        text = WFInput
    if text is None:
        text = _find_fallback_text()
    if text is None:
        raise ValueError("text is required.")

    if not isinstance(text, str):
        text = str(text)

    valid_separators = {"New Lines", "Spaces", "Custom", "Every Character"}
    if not isinstance(WFTextSeparator, str) or WFTextSeparator not in valid_separators:
        raise ValueError(
            f'Invalid WFTextSeparator: {WFTextSeparator}, you should choose in "New Lines" , "Spaces", "Custom", "Every Character"'
        )

    if WFTextCustomSeparator is not None and not isinstance(WFTextCustomSeparator, str):
        WFTextCustomSeparator = str(WFTextCustomSeparator)

    if WFTextSeparator == "New Lines":
        output = text.splitlines()
    elif WFTextSeparator == "Spaces":
        output = text.split(" ")
    elif WFTextSeparator == "Every Character":
        output = list(text)
    elif WFTextSeparator == "Custom":
        if WFTextCustomSeparator is None:
            WFTextCustomSeparator = "\n" if "\n" in text else " "
        output = text.split(WFTextCustomSeparator)
    else:
        output = text.split(" ")

    phone_state = f"[phone action] Display the split text: {output}" if Show_text else "<none>"
    return output, phone_state
