def is_workflow_actions_showwebpage(
    WFURL: object,
    WFEnterSafariReader: bool = False,
) -> tuple[object, str]:
    """
    Show a web page in an in-app Safari web view controller.

    This action does not produce a meaningful data output. It represents a
    phone/app UI operation that opens the given URL, optionally requesting
    Safari Reader mode when available.

    Returns:
        tuple[object, str]:
            - output: "<none>"
            - phone_state: a phone action description
    """
    if WFURL is None:
        raise ValueError("WFURL is required.")

    if isinstance(WFURL, str):
        url = WFURL.strip()
    else:
        url = str(WFURL).strip()

    if not url:
        raise ValueError("WFURL must be a non-empty URL string.")

    if not isinstance(WFEnterSafariReader, bool):
        raise ValueError("WFEnterSafariReader must be a bool.")

    if WFEnterSafariReader:
        phone_state = (
            f'[phone action] Open the URL "{url}" in an in-app Safari web view '
            f'and enter Safari Reader mode if the page supports it.'
        )
    else:
        phone_state = f'[phone action] Open the URL "{url}" in an in-app Safari web view.'

    output = "<none>"
    return output, phone_state