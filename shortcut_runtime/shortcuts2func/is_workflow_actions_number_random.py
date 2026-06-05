def is_workflow_actions_number_random(
    WFRandomNumberMinimum: int | float | str | object = 0,
    WFRandomNumberMaximum: int | float | str | object = 100,
) -> tuple[object, str]:
    """
    Generate a random number between the given minimum and maximum, inclusive.

    The action schema allows numbers, numeric text, variable/output references, and
    default-style inputs. Empty minimum text is treated as 0 per schema guidance.

    Returns:
        output: int if both bounds are integer-like, otherwise float
        phone_state: "<none>"
    """

    def _coerce_number(value: object, param_name: str, *, empty_as_zero: bool = False) -> int | float:
        if value is None:
            if empty_as_zero:
                return 0
            raise ValueError(f"{param_name} is required.")

        if isinstance(value, bool):
            return int(value)

        if isinstance(value, (int, float)):
            if isinstance(value, float) and not (value == value and value not in (float("inf"), float("-inf"))):
                raise ValueError(f"{param_name} must be a finite number.")
            return value

        if isinstance(value, str):
            stripped = value.strip()
            if stripped == "":
                if empty_as_zero:
                    return 0
                raise ValueError(f"{param_name} cannot be empty.")

            try:
                number = float(stripped)
            except ValueError as exc:
                raise ValueError(f"{param_name} must be numeric or numeric text.") from exc

            if not (number == number and number not in (float("inf"), float("-inf"))):
                raise ValueError(f"{param_name} must be a finite number.")

            if any(ch in stripped.lower() for ch in (".", "e")):
                return number
            if number.is_integer():
                return int(number)
            return number

        try:
            number = float(value)
        except (TypeError, ValueError) as exc:
            raise ValueError(f"{param_name} must be convertible to a number.") from exc

        if not (number == number and number not in (float("inf"), float("-inf"))):
            raise ValueError(f"{param_name} must be a finite number.")

        if number.is_integer():
            return int(number)
        return number

    minimum = _coerce_number(WFRandomNumberMinimum, "WFRandomNumberMinimum", empty_as_zero=True)
    maximum = _coerce_number(WFRandomNumberMaximum, "WFRandomNumberMaximum")

    if minimum > maximum:
        raise ValueError("WFRandomNumberMinimum cannot be greater than WFRandomNumberMaximum.")

    both_integers = isinstance(minimum, int) and not isinstance(minimum, bool) and isinstance(maximum, int) and not isinstance(maximum, bool)

    if both_integers:
        output = (minimum + maximum) // 2
    else:
        output = (float(minimum) + float(maximum)) / 2.0

    return output, "<none>"
