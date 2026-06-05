def is_workflow_actions_urlencode(
    WFInput: object,
    WFEncodeMode: str = "Encode",
) -> tuple[object, str]:
    """
    URL-encode or URL-decode the input text.

    Parameters:
        WFInput: The text to encode or decode. May come from raw text, variables,
            previous action outputs, or interpolated expressions.
        WFEncodeMode: Either "Encode" or "Decode". Defaults to "Encode".

    Returns:
        A tuple of:
        - output: the encoded/decoded string
        - phone_state: "<none>"
    """
    from urllib.parse import quote, unquote

    valid_modes = {"Encode", "Decode"}
    if WFEncodeMode not in valid_modes:
        raise ValueError(f"Invalid WFEncodeMode: {WFEncodeMode}. Expected one of {sorted(valid_modes)}.")

    if WFInput is None:
        input_text = ""
    elif isinstance(WFInput, str):
        input_text = WFInput
    else:
        input_text = str(WFInput)

    if WFEncodeMode == "Encode":
        # Encode all non-unreserved characters for safe inclusion in URLs.
        output = quote(input_text, safe="")
    else:
        output = unquote(input_text)

    return output, "<none>"