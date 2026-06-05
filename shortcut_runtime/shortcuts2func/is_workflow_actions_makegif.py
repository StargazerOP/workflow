def is_workflow_actions_makegif(
    WFInput: object,
    WFMakeGIFActionDelayTime: float | int | str = 0.2,
    WFMakeGIFActionLoopEnabled: bool = True,
    WFMakeGIFActionLoopCount: int | object | None = None,
    WFMakeGIFActionAutoSize: bool = True,
    WFMakeGIFActionManualSizeWidth: int | str | object = 500,
    WFMakeGIFActionManualSizeHeight: int | str | object = 500,
) -> tuple[object, str]:
    """
    Simulate the Make GIF shortcut action.

    This function validates the input parameters and returns a simulated GIF filename
    instead of creating a real GIF file.

    Returns:
        output: simulated GIF filename string
        phone_state: "<none>"
    """

    def _to_float(value: object, name: str) -> float:
        # Convert supported numeric-like input to float
        try:
            result = float(value)
        except (TypeError, ValueError) as exc:
            raise ValueError(f"{name} must be a number, got {value!r}") from exc
        if result < 0:
            raise ValueError(f"{name} must be >= 0")
        return result

    def _to_int(value: object, name: str, *, min_value: int | None = None) -> int:
        # Convert supported numeric-like input to int
        try:
            if isinstance(value, bool):
                raise TypeError
            result = int(value)
        except (TypeError, ValueError) as exc:
            raise ValueError(f"{name} must be an integer, got {value!r}") from exc
        if min_value is not None and result < min_value:
            raise ValueError(f"{name} must be >= {min_value}")
        return result

    def _sanitize_for_filename(value: object) -> str:
        # Keep the filename simple and safe
        text = str(value).strip()
        if not text:
            return "input"
        allowed = []
        for ch in text:
            if ch.isalnum() or ch in ("-", "_"):
                allowed.append(ch)
            elif ch.isspace():
                allowed.append("_")
        sanitized = "".join(allowed).strip("_")
        return sanitized or "input"

    # Validate WFInput presence
    if WFInput is None:
        raise ValueError("WFInput is required")

    # Validate delay time
    delay_time = _to_float(WFMakeGIFActionDelayTime, "WFMakeGIFActionDelayTime")

    # Validate loop mode
    if not isinstance(WFMakeGIFActionLoopEnabled, bool):
        raise ValueError("WFMakeGIFActionLoopEnabled must be a bool")

    loop_part = "loop_forever"
    if WFMakeGIFActionLoopEnabled:
        loop_count_value = None
    else:
        if WFMakeGIFActionLoopCount is None:
            loop_count_value = 1
        else:
            loop_count_value = _to_int(WFMakeGIFActionLoopCount, "WFMakeGIFActionLoopCount", min_value=1)
        loop_part = f"loop_{loop_count_value}"

    # Validate size mode
    if not isinstance(WFMakeGIFActionAutoSize, bool):
        raise ValueError("WFMakeGIFActionAutoSize must be a bool")

    if WFMakeGIFActionAutoSize:
        size_part = "auto"
    else:
        width_value = _to_int(WFMakeGIFActionManualSizeWidth, "WFMakeGIFActionManualSizeWidth", min_value=1)
        height_value = _to_int(WFMakeGIFActionManualSizeHeight, "WFMakeGIFActionManualSizeHeight", min_value=1)
        size_part = f"{width_value}x{height_value}"

    # Build a simple input descriptor for the simulated filename
    if isinstance(WFInput, (list, tuple)):
        input_part = f"frames_{len(WFInput)}"
    else:
        input_part = _sanitize_for_filename(WFInput)

    delay_part = str(delay_time).replace(".", "p")

    # Simulate the GIF result as a filename only
    output = f"gif_{input_part}_{delay_part}s_{loop_part}_{size_part}.gif"

    return output, "<none>"
