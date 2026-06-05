def is_workflow_actions_output(
    WFOutput: object = "",
    WFNoOutputSurfaceBehavior: str = "Do Nothing",
    WFResponse: object | None = None,
) -> tuple[object, str]:
    """
    Stop shortcut execution and return content as the shortcut's output.

    This action ends the current shortcut immediately. If there is no destination
    capable of receiving output, an alternate behavior can be specified.

    Returns:
        tuple[object, str]:
            - output: the value to output from the shortcut
            - phone_state: a textual description of fallback system behavior when no
              output surface is available, or "<none>"
    """
    valid_behaviors = {"Respond", "Do Nothing", "Copy to Clipboard"}
    if WFNoOutputSurfaceBehavior not in valid_behaviors:
        raise ValueError(
            f"Invalid WFNoOutputSurfaceBehavior: {WFNoOutputSurfaceBehavior}. "
            f"Expected one of {sorted(valid_behaviors)}."
        )

    output = WFOutput

    if WFNoOutputSurfaceBehavior == "Do Nothing":
        phone_state = "<none>"
    elif WFNoOutputSurfaceBehavior == "Copy to Clipboard":
        text_to_copy = "" if output is None else str(output)
        phone_state = f"[phone action] Copy the shortcut output to the clipboard: {text_to_copy}"
    else:  # Respond
        if WFResponse is None:
            response_text = "" if output is None else str(output)
        else:
            response_text = str(WFResponse)
        phone_state = f"[phone action] Send a response body when no output surface is available: {response_text}"

    return output, phone_state