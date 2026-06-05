from urllib.parse import urlsplit


def is_workflow_actions_geturlcomponent(
    WFURL: object,
    WFURLComponent: str = "Scheme",
) -> tuple[object, str]:
    """
    Extract the specified component from a URL.

    URL structure:
        scheme://user:password@host:port/path?query#fragment

    Returns:
        output: the requested URL component as a string
        phone_state: "<none>"
    """
    valid_components = {
        "Scheme",
        "User",
        "Password",
        "Host",
        "Port",
        "Path",
        "Query",
        "Fragment",
    }
    if WFURLComponent not in valid_components:
        raise ValueError(f"Invalid WFURLComponent: {WFURLComponent}")

    if WFURL is None:
        raise ValueError("WFURL is required")

    url_text = str(WFURL).strip()
    if not url_text:
        raise ValueError("WFURL cannot be empty")

    parsed = urlsplit(url_text)

    if WFURLComponent == "Scheme":
        output = parsed.scheme
    elif WFURLComponent == "User":
        output = parsed.username or ""
    elif WFURLComponent == "Password":
        output = parsed.password or ""
    elif WFURLComponent == "Host":
        output = parsed.hostname or ""
    elif WFURLComponent == "Port":
        output = "" if parsed.port is None else str(parsed.port)
    elif WFURLComponent == "Path":
        output = parsed.path
    elif WFURLComponent == "Query":
        output = parsed.query
    elif WFURLComponent == "Fragment":
        output = parsed.fragment
    else:
        output = ""

    return output, "<none>"