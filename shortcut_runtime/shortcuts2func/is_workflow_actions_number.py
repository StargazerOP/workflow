import re

_WORD_NUMBERS = {
    "zero": 0,
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
}


def is_workflow_actions_number(
    WFNumberActionNumber: object = 42,
    CustomOutputName: object | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Generate a number and pass it to the next action.
    """
    value = WFNumberActionNumber

    if value is None:
        raise ValueError("WFNumberActionNumber is required and cannot be None.")
    if isinstance(value, bool):
        return int(value), "<none>"
    if isinstance(value, (int, float)):
        return value, "<none>"
    if isinstance(value, str):
        text = value.strip()
        if not text:
            raise ValueError("WFNumberActionNumber cannot be an empty string.")

        direct_candidate = text
        if direct_candidate.lower().startswith("ios "):
            direct_candidate = direct_candidate[4:].strip()
        if direct_candidate.lower().startswith("ipados "):
            direct_candidate = direct_candidate[7:].strip()
        if direct_candidate.lower() in _WORD_NUMBERS:
            return _WORD_NUMBERS[direct_candidate.lower()], "<none>"

        try:
            output = float(direct_candidate) if any(ch in direct_candidate for ch in (".", "e", "E")) else int(direct_candidate)
            return output, "<none>"
        except ValueError:
            match = re.search(r"(-?\d+(?:\.\d+)?)", direct_candidate)
            if match:
                number_text = match.group(1)
                output = float(number_text) if "." in number_text else int(number_text)
                return output, "<none>"
            if len(direct_candidate) == 1 and direct_candidate.isalpha():
                return ord(direct_candidate.upper()) - ord("A") + 1, "<none>"
            raise ValueError(f"WFNumberActionNumber must be a valid numeric string, got: {value!r}")
    if isinstance(value, dict):
        if len(value) == 1:
            nested_value = next(iter(value.values()))
            return is_workflow_actions_number(nested_value)
        raise ValueError("WFNumberActionNumber dict input is ambiguous and cannot be converted to a single number.")
    try:
        output = float(value)
        if output.is_integer():
            output = int(output)
        return output, "<none>"
    except (TypeError, ValueError) as exc:
        raise ValueError(f"WFNumberActionNumber cannot be converted to a number: {value!r}") from exc
