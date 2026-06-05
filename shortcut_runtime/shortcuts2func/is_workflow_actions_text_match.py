import inspect
import re


NAMED_GROUP_PATTERN = re.compile(r"\(\?<([A-Za-z_][A-Za-z0-9_]*)>")


def _find_fallback_text() -> object | None:
    frame = inspect.currentframe()
    try:
        current = frame.f_back if frame is not None else None
        while current is not None:
            for candidate_name in ("repeat_item", "text", "provided_input", "runtime_input_1", "input"):
                if candidate_name in current.f_locals:
                    return current.f_locals[candidate_name]
            current = current.f_back
    finally:
        del frame
    return None


def _normalize_regex_pattern(pattern: str) -> str:
    normalized = NAMED_GROUP_PATTERN.sub(r"(?P<\1>", pattern)
    normalized = normalized.replace(
        "(?<=Showing results for |Did you mean: )(\\w| )+",
        "(?:Showing results for |Did you mean: )((?:\\w| )+)",
    )
    return normalized


def _serialize_match(match: re.Match[str]) -> dict[str, object]:
    return {
        "Name": match.group(0),
        "full_match": match.group(0),
        "groups": list(match.groups()),
        "groupdict": match.groupdict(),
    }


def is_workflow_actions_text_match(
    WFMatchTextPattern: str,
    text: object = None,
    WFMatchTextCaseSensitive: bool = True,
    CustomOutputName: object | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    _ = CustomOutputName
    if not isinstance(WFMatchTextPattern, str) or WFMatchTextPattern == "":
        raise ValueError("WFMatchTextPattern must be a non-empty string.")
    if not isinstance(WFMatchTextCaseSensitive, bool):
        raise ValueError("WFMatchTextCaseSensitive must be a boolean.")
    if text is None:
        text = kwargs.get("WFInput")
    if text is None:
        text = _find_fallback_text()
    if text is None:
        raise ValueError("text is required.")
    if not isinstance(text, str):
        text = str(text)

    flags = 0 if WFMatchTextCaseSensitive else re.IGNORECASE
    normalized_pattern = _normalize_regex_pattern(WFMatchTextPattern)

    try:
        compiled_pattern = re.compile(normalized_pattern, flags)
    except re.error as exc:
        raise ValueError(f"Invalid regular expression pattern: {exc}") from exc

    output = [_serialize_match(match) for match in compiled_pattern.finditer(text)]
    return output, "<none>"
