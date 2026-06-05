def is_workflow_actions_count(
    WFCountType: str = "Items",
    Input: object = "Input",
    **kwargs: object,
) -> tuple[object, str]:
    """
    Count the number of items, characters, words, sentences, or lines in the input.
    """
    _ = kwargs

    normalized_count_type = str(WFCountType).strip()
    normalized_aliases = {
        "item": "Items",
        "items": "Items",
        "character": "Characters",
        "characters": "Characters",
        "char": "Characters",
        "chars": "Characters",
        "word": "Words",
        "words": "Words",
        "sentence": "Sentences",
        "sentences": "Sentences",
        "line": "Lines",
        "lines": "Lines",
        "default": "default",
    }
    normalized_count_type = normalized_aliases.get(normalized_count_type.lower(), normalized_count_type)

    valid_count_types = {"Items", "Characters", "Words", "Sentences", "Lines", "default"}
    if normalized_count_type not in valid_count_types:
        normalized_count_type = "Items"

    count_type = "Items" if normalized_count_type == "default" else normalized_count_type

    if count_type == "Items":
        if Input is None:
            output = 0
        elif isinstance(Input, (str, bytes, bytearray)):
            output = 1
        else:
            try:
                output = len(Input)
            except TypeError:
                output = 1
        return output, "<none>"

    if Input is None:
        text = ""
    elif isinstance(Input, str):
        text = Input
    elif isinstance(Input, (list, tuple)):
        text = "\n".join("" if item is None else str(item) for item in Input)
    else:
        text = str(Input)

    if count_type == "Characters":
        output = len(text)
    elif count_type == "Words":
        output = len(text.split())
    elif count_type == "Sentences":
        import re

        sentence_parts = re.split(r"[.!?]+(?:\s+|$)", text.strip())
        output = len([part for part in sentence_parts if part.strip()])
    elif count_type == "Lines":
        output = len(text.splitlines())
    else:
        raise ValueError(f"Unsupported WFCountType after normalization: {count_type}")

    return output, "<none>"
