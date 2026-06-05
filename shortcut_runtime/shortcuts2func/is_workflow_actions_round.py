def is_workflow_actions_round(
    WFInput: object,
    WFRoundTo: str = "Ones Place",
    WFRoundMode: str = "Normal",
    TenToThePowerOf: int | str | object = 0,
) -> tuple[object, str]:
    """
    Round a number to a specified place using normal rounding, always round up, or always round down.
    """
    import re
    from decimal import Decimal, ROUND_CEILING, ROUND_FLOOR, ROUND_HALF_UP, InvalidOperation

    valid_round_to = {
        "Millions",
        "Hundred Thousands",
        "Ten Thousands",
        "Thousands",
        "Hundreds Place",
        "Tens Place",
        "Ones Place",
        "Tenths",
        "Hundredths",
        "Thousandths",
        "Ten Thousandths",
        "Hundred Thousandths",
        "Millionths",
        "Ten Millionths",
        "Hundred Millionths",
        "Billionths",
        "10 ^",
    }
    valid_round_mode = {"Normal", "Always Round Up", "Always Round Down"}

    if WFRoundTo not in valid_round_to:
        raise ValueError(f"Invalid WFRoundTo: {WFRoundTo}")
    if WFRoundMode not in valid_round_mode:
        raise ValueError(f"Invalid WFRoundMode: {WFRoundMode}")

    try:
        input_decimal = Decimal(str(WFInput))
    except (InvalidOperation, ValueError, TypeError):
        match = re.search(r"-?\d[\d,]*(?:\.\d+)?", str(WFInput))
        if not match:
            raise ValueError("WFInput must be a numeric value") from None
        input_decimal = Decimal(match.group(0).replace(",", ""))

    place_to_exponent = {
        "Millions": 6,
        "Hundred Thousands": 5,
        "Ten Thousands": 4,
        "Thousands": 3,
        "Hundreds Place": 2,
        "Tens Place": 1,
        "Ones Place": 0,
        "Tenths": -1,
        "Hundredths": -2,
        "Thousandths": -3,
        "Ten Thousandths": -4,
        "Hundred Thousandths": -5,
        "Millionths": -6,
        "Ten Millionths": -7,
        "Hundred Millionths": -8,
        "Billionths": -9,
    }

    if WFRoundTo == "10 ^":
        try:
            exponent = int(str(TenToThePowerOf))
        except (ValueError, TypeError):
            raise ValueError("TenToThePowerOf must be an integer when WFRoundTo='10 ^'") from None
    else:
        exponent = place_to_exponent[WFRoundTo]

    quantum = Decimal(f"1e{exponent}")
    if WFRoundMode == "Normal":
        rounding_mode = ROUND_HALF_UP
    elif WFRoundMode == "Always Round Up":
        rounding_mode = ROUND_CEILING
    else:
        rounding_mode = ROUND_FLOOR

    rounded_decimal = input_decimal.quantize(quantum, rounding=rounding_mode)
    if exponent >= 0 and rounded_decimal == rounded_decimal.to_integral_value():
        output = int(rounded_decimal)
    else:
        output = float(rounded_decimal)
    return output, "<none>"
