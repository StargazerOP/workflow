import json


def is_workflow_actions_detect_text(
    WFInput: object = None,
    CustomOutputName: object | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Get text from the input.
    """
    if WFInput is None:
        import inspect

        frame = inspect.currentframe()
        try:
            current = frame.f_back if frame is not None else None
            while current is not None and WFInput is None:
                for candidate_name in ("text", "clipboard", "provided_input", "runtime_input_1", "input"):
                    if candidate_name in current.f_locals:
                        WFInput = current.f_locals[candidate_name]
                        break
                current = current.f_back
        finally:
            del frame

    if isinstance(WFInput, (dict, list)):
        return WFInput, "<none>"

    def extract_text(value: object) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            return value
        if isinstance(value, bytes):
            try:
                return value.decode("utf-8")
            except UnicodeDecodeError:
                return value.decode("utf-8", errors="replace")
        if isinstance(value, (int, float, bool)):
            return str(value)
        if isinstance(value, dict):
            try:
                return json.dumps(value, ensure_ascii=False)
            except Exception:
                return str(value)
        if isinstance(value, (list, tuple, set)):
            parts = []
            for item in value:
                nested_text = extract_text(item)
                if nested_text is not None and nested_text != "":
                    parts.append(nested_text)
            return "\n".join(parts) if parts else None
        for attr_name in ("text", "content", "body", "name", "title", "value"):
            if hasattr(value, attr_name):
                try:
                    attr_value = getattr(value, attr_name)
                    nested_text = extract_text(attr_value)
                    if nested_text is not None and nested_text != "":
                        return nested_text
                except Exception:
                    pass
        try:
            return str(value)
        except Exception:
            return None

    output = extract_text(WFInput)
    if output is None or output == "":
        output = "<none>"
    return output, "<none>"
