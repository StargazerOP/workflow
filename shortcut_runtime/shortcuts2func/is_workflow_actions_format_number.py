def is_workflow_actions_format_number(
    WFNumber: object,
    WFNumberFormatDecimalPlaces: int = 2,
) -> tuple[object, str]:
    """
    Format a number into text with a specified number of decimal places.

    Args:
        WFNumber: The numeric value to format. May come from a previous action output,
            variable, or direct input.
        WFNumberFormatDecimalPlaces: Number of decimal places to keep. Defaults to 2.
            Use 0 to produce no decimal part.

    Returns:
        A tuple of:
        - output: formatted number as a string
        - phone_state: "<none>"
    """
    if not isinstance(WFNumberFormatDecimalPlaces, int):
        try:
            WFNumberFormatDecimalPlaces = int(WFNumberFormatDecimalPlaces)
        except (TypeError, ValueError):
            raise ValueError("WFNumberFormatDecimalPlaces must be an integer.")

    if WFNumberFormatDecimalPlaces < 0:
        raise ValueError("WFNumberFormatDecimalPlaces cannot be negative.")

    if WFNumberFormatDecimalPlaces > 12:

        WFNumberFormatDecimalPlaces = 12

    if isinstance(WFNumber, dict):
        if "latitude" in WFNumber and "longitude" in WFNumber:
            output = f"{WFNumber['latitude']:.{WFNumberFormatDecimalPlaces}f}, {WFNumber['longitude']:.{WFNumberFormatDecimalPlaces}f}"
            return output, "<none>"
        if len(WFNumber) == 1:
            nested_value = next(iter(WFNumber.values()))
            return is_workflow_actions_format_number(nested_value, WFNumberFormatDecimalPlaces)
        raise ValueError("WFNumber must be a numeric value or convertible to a number.")

    if isinstance(WFNumber, bool):
        number_value = int(WFNumber)
    elif isinstance(WFNumber, (int, float)):
        number_value = WFNumber
    else:
        try:
            raw_text = str(WFNumber).strip()
            number_value = float(raw_text)
        except (TypeError, ValueError):
            import re

            match = re.search(r"-?\d+(?:\.\d+)?", raw_text)
            if match is None:
                raise ValueError("WFNumber must be a numeric value or convertible to a number.")
            number_value = float(match.group(0))

    if WFNumberFormatDecimalPlaces == 0:
        output = f"{number_value:.0f}"
    else:
        output = f"{number_value:.{WFNumberFormatDecimalPlaces}f}"

    return output, "<none>"
