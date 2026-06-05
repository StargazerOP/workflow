import inspect
from urllib.parse import urlparse


def is_workflow_actions_getitemname(
    WFInput: object = None,
    GetWebPageTitle: bool = True,
) -> tuple[object, str]:
    """
    Return the name/title of the passed item.

    Depending on the input, this may be a file name, a web page title,
    a calendar event title, or a generic object name.

    Returns:
        output: extracted name as a string, or a list of strings if the input is a list
        phone_state: "<none>"
    """

    def _is_probable_url(value: str) -> bool:
        try:
            parsed = urlparse(value.strip())
            return bool(parsed.scheme and parsed.netloc)
        except Exception:
            return False

    def _extract_name(item: object) -> str:
        if item is None:
            return "None"

        if isinstance(item, str):
            text = item.strip()
            if not text:
                return ""

            if _is_probable_url(text):
                parsed = urlparse(text)
                if GetWebPageTitle:
                    return parsed.netloc or text
                path = parsed.path.rstrip("/")
                if path:
                    last_segment = path.split("/")[-1]
                    return last_segment or parsed.netloc or text
                return parsed.netloc or text

            normalized = text.rstrip("/\\")
            if "/" in normalized or "\\" in normalized:
                parts = normalized.replace("\\", "/").split("/")
                return parts[-1] if parts[-1] else normalized

            return text

        if isinstance(item, dict):
            for key in ("name", "Name", "title", "Title"):
                value = item.get(key)
                if isinstance(value, str):
                    return value
            return item.__class__.__name__

        for attr in ("name", "title"):
            if hasattr(item, attr):
                value = getattr(item, attr)
                if isinstance(value, str):
                    return value

        return item.__class__.__name__

    if not isinstance(GetWebPageTitle, bool):
        raise ValueError("GetWebPageTitle must be a boolean.")

    if WFInput is None:
        frame = inspect.currentframe()
        try:
            current = frame.f_back if frame is not None else None
            while current is not None and WFInput is None:
                for candidate_name in ("file", "item", "chosen_item", "contents_of_url", "url", "provided_input", "runtime_input_1"):
                    if candidate_name in current.f_locals:
                        WFInput = current.f_locals[candidate_name]
                        break
                current = current.f_back
        finally:
            del frame

    if isinstance(WFInput, (list, tuple)):
        output = [_extract_name(item) for item in WFInput]
    else:
        output = _extract_name(WFInput)

    return output, "<none>"
