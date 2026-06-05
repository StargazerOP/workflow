def is_workflow_actions_setbrightness(WFBrightness: object = 0.5) -> tuple[object, str]:
    """
    Set the device screen brightness to the specified value.

    Parameters:
        WFBrightness: Screen brightness value in the range 0 to 1.
            May be a numeric value or a referenced variable/output that resolves to one.

    Returns:
        A tuple of:
        - output: "<none>"
        - phone_state: a phone action description
    """
    if isinstance(WFBrightness, dict):
        for candidate_key in ("brightness", "value", "Magnitude", "Width", "Height"):
            if candidate_key in WFBrightness:
                WFBrightness = WFBrightness[candidate_key]
                break
        else:
            WFBrightness = 0.0

    if isinstance(WFBrightness, (bytes, bytearray, memoryview)):
        WFBrightness = 0.0

    if isinstance(WFBrightness, str):
        text = WFBrightness.strip().rstrip("%")
        try:
            brightness = float(text)
        except (TypeError, ValueError):
            brightness = 0.0
    else:
        try:
            brightness = float(WFBrightness)
        except (TypeError, ValueError):
            brightness = 0.0

    if brightness > 1:
        brightness = brightness / 100.0

    if not 0 <= brightness <= 1:
        raise ValueError("WFBrightness must be between 0 and 1 inclusive.")

    output = "<none>"
    phone_state = f"[phone action] Set the device screen brightness to {brightness:.3f}."

    return output, phone_state
