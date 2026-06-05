def is_workflow_actions_text_replace(
    WFInput: object = "",
    WFReplaceTextFind: object | None = None,
    WFReplaceTextReplace: object | None = None,
    WFReplaceTextCaseSensitive: bool = True,
    WFReplaceTextRegularExpression: bool = False,
    CustomOutputName: str | None = None,
) -> tuple[object, str]:
    """
    Replace matching parts of the input text with another text.

    This action returns the updated text as a Python string.
    There is no phone/system state change.
    """
    import re

    if WFInput is None:
        input_text = ""
    elif isinstance(WFInput, str):
        input_text = WFInput
    else:
        input_text = str(WFInput)

    if WFReplaceTextFind is None:
        return input_text, "<none>"

    find_text = WFReplaceTextFind if isinstance(WFReplaceTextFind, str) else str(WFReplaceTextFind)
    replace_text = "" if WFReplaceTextReplace is None else (
        WFReplaceTextReplace if isinstance(WFReplaceTextReplace, str) else str(WFReplaceTextReplace)
    )
    if input_text == "" and WFInput is None:
        input_text = find_text

    if not isinstance(WFReplaceTextCaseSensitive, bool):
        raise ValueError("WFReplaceTextCaseSensitive must be a bool.")
    if not isinstance(WFReplaceTextRegularExpression, bool):
        raise ValueError("WFReplaceTextRegularExpression must be a bool.")

    if find_text == "":
        raise ValueError("WFReplaceTextFind cannot be empty.")

    if WFReplaceTextRegularExpression:
        flags = 0 if WFReplaceTextCaseSensitive else re.IGNORECASE
        try:
            def _shortcuts_replacement(match: re.Match[str]) -> str:
                # Shortcuts regex replacements use $1 / $2 style capture references.
                result = replace_text
                for group_index in range(len(match.groups()), 0, -1):
                    result = result.replace(f"${group_index}", match.group(group_index) or "")
                return result

            output = re.sub(find_text, _shortcuts_replacement, input_text, flags=flags)
        except re.error as exc:
            raise ValueError(f"Invalid regular expression in WFReplaceTextFind: {exc}") from exc
    else:
        if WFReplaceTextCaseSensitive:
            output = input_text.replace(find_text, replace_text)
        else:
            pattern = re.compile(re.escape(find_text), re.IGNORECASE)
            output = pattern.sub(replace_text, input_text)

    return output, "<none>"
