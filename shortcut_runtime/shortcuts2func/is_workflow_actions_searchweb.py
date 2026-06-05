def is_workflow_actions_searchweb(
    WFSearchWebDestination: str = "Google",
    WFInputText: object = "Text",
) -> tuple[object, str]:
    """
    Search the web for the given input text using the specified service.

    This action represents opening a web search in a chosen service, which is a
    phone/app operation rather than a direct Python-computable result.

    Returns:
        output: "<none>"
        phone_state: a phone action description beginning with "[phone action]"
    """
    valid_destinations = {
        "Amazon",
        "Bing",
        "DuckDuckGo",
        "eBay",
        "Google",
        "Reddit",
        "Twitter",
        "Yahoo!",
        "YouTube",
        "default",
        "Ask",  # allowed at runtime per schema note
    }

    if not isinstance(WFSearchWebDestination, str):
        raise TypeError("WFSearchWebDestination must be a string.")

    destination = WFSearchWebDestination.strip()
    if destination not in valid_destinations:
        raise ValueError(
            f"Invalid WFSearchWebDestination: {WFSearchWebDestination!r}. "
            f"Expected one of: {sorted(valid_destinations)}"
        )

    if WFInputText is None:
        raise ValueError("WFInputText is required and cannot be None.")

    search_text = str(WFInputText).strip()
    if not search_text:
        raise ValueError("WFInputText is required and cannot be empty.")

    if destination == "default":
        destination_text = "the default web search service"
    elif destination == "Ask":
        destination_text = "a user-selected web search service"
    else:
        destination_text = destination

    output = "<none>"
    phone_state = f'[phone action] Open {destination_text} and search the web for "{search_text}".'
    return output, phone_state