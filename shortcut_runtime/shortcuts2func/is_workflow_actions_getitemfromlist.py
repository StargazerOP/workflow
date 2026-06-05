def is_workflow_actions_getitemfromlist(
    WFInput: object,
    WFItemSpecifier: str = "First Item",
    WFItemIndex: object | None = None,
    WFItemRangeStart: object | None = None,
    WFItemRangeEnd: object | None = None,
    CustomOutputName: object | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Return one or more items from an input list using Shortcuts-style 1-based indexing.
    """

    def _normalize_list(value: object) -> list:
        if isinstance(value, list):
            return value
        if isinstance(value, tuple):
            return list(value)
        if isinstance(value, str):
            return [value]
        if value is None:
            raise ValueError("WFInput is required and cannot be None.")
        try:
            return list(value)
        except TypeError:
            return [value]

    def _parse_shortcuts_index(value: object, param_name: str) -> int:
        if value is None:
            raise ValueError(f"{param_name} is required.")
        if isinstance(value, bool):
            raise ValueError(f"{param_name} must be an integer index, not a boolean.")
        if isinstance(value, int):
            index = value
        elif isinstance(value, float):
            if not value.is_integer():
                raise ValueError(f"{param_name} must be an integer value.")
            index = int(value)
        elif isinstance(value, str):
            stripped = value.strip()
            if stripped == "":
                raise ValueError(f"{param_name} cannot be empty.")
            numeric = float(stripped)
            if not numeric.is_integer():
                raise ValueError(f"{param_name} must be an integer value.")
            index = int(numeric)
        else:
            numeric = float(value)
            if not numeric.is_integer():
                raise ValueError(f"{param_name} must be an integer value.")
            index = int(numeric)
        if index < 0:
            raise ValueError(f"{param_name} must be >= 0.")
        return index

    items = _normalize_list(WFInput)
    valid_specifiers = {"First Item", "Last Item", "Random Item", "Item At Index", "Items in Range"}
    if WFItemSpecifier not in valid_specifiers:
        raise ValueError(f"Invalid WFItemSpecifier: {WFItemSpecifier}")
    if len(items) == 0:
        raise ValueError("WFInput must contain at least one item.")

    if WFItemSpecifier == "First Item":
        output = items[0]
    elif WFItemSpecifier == "Last Item":
        output = items[-1]
    elif WFItemSpecifier == "Random Item":
        output = items[0]
    elif WFItemSpecifier == "Item At Index":
        index_1_based = _parse_shortcuts_index(WFItemIndex, "WFItemIndex")
        if index_1_based == 0:
            index_1_based = 1
        if index_1_based > len(items):
            index_1_based = len(items)
        output = items[index_1_based - 1]
    else:
        if WFItemRangeStart is None and WFItemIndex is not None:
            WFItemRangeStart = WFItemIndex
        start_1_based = _parse_shortcuts_index(WFItemRangeStart, "WFItemRangeStart")
        try:
            end_1_based = _parse_shortcuts_index(WFItemRangeEnd, "WFItemRangeEnd")
        except ValueError:
            normalized_end = str(WFItemRangeEnd).strip() if WFItemRangeEnd is not None else ""
            try:
                normalized_end_float = float(normalized_end) if normalized_end != "" else 0.0
            except ValueError:
                normalized_end_float = None
            if WFItemRangeEnd in {0, "0", 0.0, None, ""} or (
                normalized_end_float is not None and normalized_end_float <= 0
            ):
                end_1_based = start_1_based
            else:
                raise
        if start_1_based > end_1_based:
            start_1_based, end_1_based = end_1_based, start_1_based
        if start_1_based > len(items):
            start_1_based = len(items)
        end_1_based = min(end_1_based, len(items))
        output = items[start_1_based - 1:end_1_based]

    return output, "<none>"
