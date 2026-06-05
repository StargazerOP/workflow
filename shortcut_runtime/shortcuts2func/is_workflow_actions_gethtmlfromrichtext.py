def is_workflow_actions_gethtmlfromrichtext(
    WFInput: object,
    WFMakeFullDocument: bool = True,
    CustomOutputName: str | None = None,
) -> tuple[object, str]:
    """
    Convert rich text input to HTML text.
    """
    import html

    if not isinstance(WFMakeFullDocument, bool):
        raise ValueError("WFMakeFullDocument must be a bool.")
    if CustomOutputName is not None and not isinstance(CustomOutputName, str):
        CustomOutputName = str(CustomOutputName)

    if WFInput is None:
        rich_text = ""
    elif isinstance(WFInput, str):
        rich_text = WFInput
    else:
        rich_text = str(WFInput)

    stripped_text = rich_text.lstrip()
    if (
        stripped_text.startswith("<html")
        or stripped_text.startswith("<!DOCTYPE html")
        or stripped_text.startswith("<strong")
        or stripped_text.startswith("<span")
        or stripped_text.startswith("<a ")
    ):
        return rich_text, "<none>"

    normalized_text = rich_text.replace("\r\n", "\n").replace("\r", "\n")
    paragraphs = normalized_text.split("\n\n")
    html_blocks: list[str] = []
    for paragraph in paragraphs:
        lines = paragraph.split("\n")
        escaped_lines = [html.escape(line, quote=True) for line in lines]
        html_blocks.append(f"<p>{'<br>'.join(escaped_lines)}</p>")

    fragment = "\n".join(html_blocks) if html_blocks else "<p></p>"
    if WFMakeFullDocument:
        output = (
            "<!DOCTYPE html>\n"
            "<html>\n"
            "<head>\n"
            '  <meta charset="utf-8">\n'
            "  <title>HTML from Rich Text</title>\n"
            "</head>\n"
            "<body>\n"
            f"{fragment}\n"
            "</body>\n"
            "</html>"
        )
    else:
        output = fragment

    return output, "<none>"
