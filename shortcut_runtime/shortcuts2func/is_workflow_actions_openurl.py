def is_workflow_actions_openurl(
    WFInput: object,
    Show_WFInput: bool | None = None,
) -> tuple[object, str]:
    """
    Open one or more URLs in Safari.

    This action represents a phone/system operation rather than a pure Python
    computation. It validates the provided URL input and returns a phone action
    description.

    Args:
        WFInput: A single URL or a list of URLs to open.
        Show_WFInput: Metadata emitted by some conversions; ignored by the mock runtime.

    Returns:
        A tuple of:
        - output: "<none>"
        - phone_state: a phone action description starting with "[phone action]"
    """

    def _normalize_url(value: object) -> str:
        if value is None:
            raise ValueError("WFInput contains None, which is not a valid URL.")
        if isinstance(value, str):
            url = value.strip()
        else:
            url = str(value).strip()

        if not url:
            url = "about:blank"

        return url

    if isinstance(WFInput, list):
        if not WFInput:
            raise ValueError("WFInput list cannot be empty.")
        urls = [_normalize_url(item) for item in WFInput]
    else:
        urls = [_normalize_url(WFInput)]

    phone_action = f"[phone action] Open {len(urls)} URL(s) in Safari: " + ", ".join(urls)
    output = "<none>"
    return output, phone_action
