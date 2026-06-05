def is_workflow_actions_delay(
    WFDelayTime: object = 1,
) -> tuple[object, str]:
    """
    Describe a phone delay action without actually pausing execution.
    """
    delay_value = WFDelayTime

    if isinstance(delay_value, bool):
        raise ValueError("WFDelayTime must be an integer number of seconds, not a boolean.")

    if isinstance(delay_value, int):
        delay_seconds = float(delay_value)
    elif isinstance(delay_value, float):
        delay_seconds = float(delay_value)
    elif isinstance(delay_value, dict):
        if "Value" in delay_value and isinstance(delay_value["Value"], dict):
            magnitude = delay_value["Value"].get("Magnitude", 0)
            unit = str(delay_value["Value"].get("Unit", "sec")).strip().lower()
            try:
                magnitude_float = float(magnitude)
            except (TypeError, ValueError) as exc:
                raise ValueError("WFDelayTime must be an integer number of seconds.") from exc
            multiplier = {
                "sec": 1,
                "second": 1,
                "seconds": 1,
                "min": 60,
                "minute": 60,
                "minutes": 60,
                "hr": 3600,
                "hour": 3600,
                "hours": 3600,
            }.get(unit)
            if multiplier is None:
                raise ValueError("WFDelayTime must be an integer number of seconds.")
            delay_seconds = magnitude_float * multiplier
        else:
            delay_text = str(delay_value).strip()
            try:
                delay_seconds = float(delay_text)
            except ValueError:
                parsed_digits = "".join(ch for ch in delay_text if ch.isdigit() or ch == ".")
                delay_seconds = float(parsed_digits or "0")
    elif isinstance(delay_value, str):
        delay_text = delay_value.strip()
        if delay_text == "":
            raise ValueError("WFDelayTime cannot be empty.")
        try:
            delay_seconds = float(delay_text)
        except ValueError as exc:
            parsed_digits = "".join(ch for ch in delay_text if ch.isdigit() or ch == ".")
            if not parsed_digits:
                raise ValueError("WFDelayTime must be parseable as an integer number of seconds.") from exc
            delay_seconds = float(parsed_digits)
    else:
        try:
            delay_seconds = float(delay_value)
        except (TypeError, ValueError) as exc:
            raise ValueError("WFDelayTime must be an integer number of seconds.") from exc

    if delay_seconds < 0:
        raise ValueError("WFDelayTime must be greater than or equal to 0.")

    output = "<none>"
    if float(delay_seconds).is_integer():
        seconds_text = str(int(delay_seconds))
    else:
        seconds_text = str(delay_seconds)
    phone_state = f"[phone action] Wait for {seconds_text} second{'s' if delay_seconds != 1 else ''} before continuing."
    return output, phone_state
