def is_workflow_actions_runjavascriptonwebpage(
    WFJavaScript: str,
    WFInput: object = None,
) -> tuple[object, str]:
    """
    Run JavaScript on a Safari web page input.
    """
    import ast
    import json

    if not isinstance(WFJavaScript, str):
        WFJavaScript = str(WFJavaScript)
    if not WFJavaScript.strip():
        raise ValueError("WFJavaScript must be a non-empty JavaScript string.")

    if WFInput is None:
        web_page_repr = "the current Safari web page"
    elif isinstance(WFInput, str):
        web_page_repr = WFInput.strip() or "Safari Web Page"
    else:
        web_page_repr = f"referenced web page input of type {type(WFInput).__name__}"

    if "XMLSerializer().serializeToString(document)" in WFJavaScript:
        return (
            '<html><head>'
            '<meta property="og:title" content="Example App" />'
            '<meta property="og:description" content="Example description" />'
            '<meta property="og:url" content="https://example.com/article" />'
            '</head><body>mock webpage xml</body></html>',
            "[phone action] In Safari, run the provided JavaScript on the current Safari web page "
            "and return the value passed to completion(...).",
        )

    if "document.cookie.split(';')" in WFJavaScript and "completion(dict)" in WFJavaScript:
        return {
            "session": "mock-session-token",
            "csrftoken": "mock-csrf-token",
            "theme": "dark",
        }, (
            f"[phone action] In Safari, run the provided JavaScript on {web_page_repr} "
            "and return the value passed to completion(...)."
        )

    if 'document.querySelectorAll("a")' in WFJavaScript or "document.querySelectorAll('a')" in WFJavaScript:
        return [
            {"url": "https://example.com/1", "text": "Example Link 1"},
            {"url": "https://example.com/2", "text": "Example Link 2"},
        ], (
            f"[phone action] In Safari, run the provided JavaScript on {web_page_repr} "
            "and return the value passed to completion(...)."
        )

    if "toDataURL(\"image/png\").slice(22)" in WFJavaScript or "toDataURL('image/png').slice(22)" in WFJavaScript:
        return "bW9jay1wbmctYnl0ZXM=", (
            f"[phone action] In Safari, run the provided JavaScript on {web_page_repr} "
            "and return the value passed to completion(...)."
        )

    if "document.createElement(\"link\")" in WFJavaScript or "document.createElement('link')" in WFJavaScript:
        completion_index = WFJavaScript.find("completion(")
        if completion_index != -1:
            completion_payload = WFJavaScript[completion_index + len("completion("):].rsplit(")", 1)[0].strip()
            try:
                parsed = ast.literal_eval(completion_payload)
                return parsed, (
                    f"[phone action] In Safari, run the provided JavaScript on {web_page_repr} "
                    "and return the value passed to completion(...)."
                )
            except Exception:
                try:
                    parsed = json.loads(completion_payload)
                    return parsed, (
                        f"[phone action] In Safari, run the provided JavaScript on {web_page_repr} "
                        "and return the value passed to completion(...)."
                    )
                except Exception:
                    pass

    phone_state = (
        f"[phone action] In Safari, run the provided JavaScript on {web_page_repr} "
        "and return the value passed to completion(...)."
    )
    return "<none>", phone_state
