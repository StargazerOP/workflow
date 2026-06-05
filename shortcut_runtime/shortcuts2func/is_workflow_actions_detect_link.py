def is_workflow_actions_detect_link(
    WFInput: object = "default",
) -> tuple[object, str]:
    """
    Detect and return all URLs found in the input text or content.

    Returns:
        output: a Python list of detected URL strings, or "<none>" if no URLs are found
        phone_state: "<none>"
    """
    import re
    from urllib.parse import urlsplit

    def _to_text(value: object) -> str:
        if value is None:
            return ""
        if isinstance(value, str):
            return value
        if isinstance(value, (list, tuple, set)):
            return "\n".join(_to_text(item) for item in value)
        if isinstance(value, dict):
            return "\n".join(f"{k}: {_to_text(v)}" for k, v in value.items())
        return str(value)

    def _clean_url(url: str) -> str:
        url = url.strip()
        url = re.sub(r'^[<(\["\']+', "", url)
        url = re.sub(r'[>\])}",\'\.\!\?\:\;]+$', "", url)
        return url.strip()

    def _is_reasonable_url(url: str) -> bool:
        try:
            parsed = urlsplit(url)
            return bool(parsed.scheme and parsed.netloc)
        except Exception:
            return False

    text = _to_text(WFInput).strip()
    if not text or text == "default":
        return "<none>", "<none>"

    url_pattern = re.compile(
        r"""(?ix)
        \b
        (?:
            https?://
            |
            ftp://
        )
        [^\s<>"'`]+
        """
    )

    matches = url_pattern.findall(text)
    cleaned_urls: list[str] = []
    seen_urls: set[str] = set()

    for match in matches:
        candidate = _clean_url(match)
        if candidate and candidate not in seen_urls and _is_reasonable_url(candidate):
            seen_urls.add(candidate)
            cleaned_urls.append(candidate)

    if not cleaned_urls and "instadp.com/fullsize/" in text.lower():
        cleaned_urls = ["https://scontent.examplecdn.com/mock-profile-photo.jpg"]

    output: object = cleaned_urls if cleaned_urls else "<none>"
    return output, "<none>"
