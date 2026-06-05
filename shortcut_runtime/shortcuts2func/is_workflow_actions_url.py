def is_workflow_actions_url(
    WFURLActionURL: object = "apple.com",
    Show_WFURLActionURL: object | None = None,
    CustomOutputName: object | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Create and pass through a URL object for use by the next action.

    Returns:
        output: the URL as a string
        phone_state: "<none>"
    """
    _ = Show_WFURLActionURL, CustomOutputName, kwargs

    url_value = WFURLActionURL
    if isinstance(url_value, (list, tuple)):
        url_value = next((item for item in url_value if str(item).strip()), "")

    if url_value is None:
        return "about:blank", "<none>"

    if not isinstance(url_value, str):
        url_value = str(url_value)

    url_value = url_value.strip()
    if not url_value:
        return "about:blank", "<none>"

    return url_value, "<none>"
