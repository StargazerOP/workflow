def is_workflow_actions_getitemtype(
    WFInput: object = "Item",
) -> tuple[object, str]:
    """
    Return the type name of the provided input item.

    This action mirrors the Shortcut behavior of reporting the content type of
    the incoming item, such as "URL" for a URL-like value.

    Returns:
        output: a string type name, or a list of type names if the input is a list
        phone_state: "<none>"
    """

    def infer_type_name(value: object) -> str:
        """Infer a human-readable Shortcut-like type name."""
        from datetime import date, datetime, time
        from pathlib import Path
        from urllib.parse import urlparse

        if value is None:
            return "Nothing"

        if isinstance(value, bool):
            return "Boolean"

        if isinstance(value, int) and not isinstance(value, bool):
            return "Number"

        if isinstance(value, float):
            return "Number"

        if isinstance(value, complex):
            return "Number"

        if isinstance(value, bytes):
            return "Data"

        if isinstance(value, bytearray):
            return "Data"

        if isinstance(value, memoryview):
            return "Data"

        if isinstance(value, str):
            stripped = value.strip()
            if stripped:
                parsed = urlparse(stripped)
                if parsed.scheme and (parsed.netloc or parsed.scheme in {"mailto", "tel", "sms", "file"}):
                    return "URL"
            return "Text"

        if isinstance(value, Path):
            return "File"

        if isinstance(value, datetime):
            return "Date"

        if isinstance(value, date):
            return "Date"

        if isinstance(value, time):
            return "Date"

        if isinstance(value, dict):
            return "Dictionary"

        if isinstance(value, list):
            return "List"

        if isinstance(value, tuple):
            return "List"

        if isinstance(value, set):
            return "List"

        if isinstance(value, frozenset):
            return "List"

        return type(value).__name__

    if isinstance(WFInput, list):
        output = [infer_type_name(item) for item in WFInput]
    else:
        output = infer_type_name(WFInput)

    return output, "<none>"