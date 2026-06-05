def is_workflow_actions_text_changecase(
    text: object = None,
    WFCaseType: str = "UPPERCASE",
    CustomOutputName: str | None = None,
    Show_text: object | None = None,
    WFInput: object | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Change the case of input text into the specified format.
    """
    _ = CustomOutputName, Show_text, kwargs

    if text is None:
        text = WFInput
    if text is None:
        text = ""
    elif not isinstance(text, str):
        text = str(text)

    valid_case_types = {
        "UPPERCASE",
        "lowercase",
        "Capitalize Every Word",
        "Capitalize with Title Case",
        "Capitalize with sentence case",
        "cApItAlIzE wItH aLtErNaTiNg cAsE",
        "cApItAlIzE wItH aLtErNaTiNg CaSe.",
    }
    if WFCaseType not in valid_case_types:
        raise ValueError(f"Invalid WFCaseType: {WFCaseType}")

    def capitalize_every_word(value: str) -> str:
        return " ".join(word[:1].upper() + word[1:].lower() if word else "" for word in value.split(" "))

    def sentence_case(value: str) -> str:
        lower_value = value.lower()
        result_chars = []
        should_capitalize = True
        for char in lower_value:
            if should_capitalize and char.isalpha():
                result_chars.append(char.upper())
                should_capitalize = False
            else:
                result_chars.append(char)
            if char in ".!?":
                should_capitalize = True
        return "".join(result_chars)

    def alternating_case(value: str) -> str:
        result_chars = []
        make_upper = False
        for char in value.lower():
            if char.isalpha():
                result_chars.append(char.upper() if make_upper else char.lower())
                make_upper = not make_upper
            else:
                result_chars.append(char)
        return "".join(result_chars)

    if WFCaseType == "UPPERCASE":
        output = text.upper()
    elif WFCaseType == "lowercase":
        output = text.lower()
    elif WFCaseType == "Capitalize Every Word":
        output = capitalize_every_word(text)
    elif WFCaseType == "Capitalize with Title Case":
        output = text.title()
    elif WFCaseType == "Capitalize with sentence case":
        output = sentence_case(text)
    else:
        output = alternating_case(text)

    return output, "<none>"
