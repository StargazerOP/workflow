def is_workflow_actions_image_combine(
    WFInput: object,
    WFImageCombineMode: str = "Horizontally",
    WFImageCombineSpacing: int | float = 0,
) -> tuple[object, str]:
    """
    Simulate combining multiple images horizontally, vertically, or in a grid.
    This function does not generate a real image; it returns a plausible PNG filename.

    Returns:
        output: a PNG filename string representing the combined image
        phone_state: "<none>"
    """
    mode_aliases = {
        "Horizontal": "Horizontally",
        "Horizontally": "Horizontally",
        "Vertical": "Vertically",
        "Vertically": "Vertically",
        "Grid": "In a Grid",
        "In a Grid": "In a Grid",
    }
    WFImageCombineMode = mode_aliases.get(str(WFImageCombineMode), WFImageCombineMode)

    valid_modes = {"Horizontally", "Vertically", "In a Grid"}
    if WFImageCombineMode not in valid_modes:
        raise ValueError(
            f"Invalid WFImageCombineMode: {WFImageCombineMode}. "
            f"Expected one of {sorted(valid_modes)}."
        )

    if isinstance(WFImageCombineSpacing, str):
        try:
            WFImageCombineSpacing = float(WFImageCombineSpacing.strip())
        except ValueError as exc:
            raise TypeError("WFImageCombineSpacing must be an int or float.") from exc
    if not isinstance(WFImageCombineSpacing, (int, float)):
        raise TypeError("WFImageCombineSpacing must be an int or float.")
    if WFImageCombineSpacing < 0:
        raise ValueError("WFImageCombineSpacing must be greater than or equal to 0.")

    def _flatten_input(value: object) -> list[object]:
        if isinstance(value, (list, tuple)):
            flattened: list[object] = []
            for item in value:
                if isinstance(item, (list, tuple)):
                    flattened.extend(_flatten_input(item))
                else:
                    flattened.append(item)
            return flattened
        return [value]

    input_items = _flatten_input(WFInput)
    if not input_items:
        raise ValueError("WFInput must contain at least one image reference.")

    image_count = len(input_items)
    mode_slug_map = {
        "Horizontally": "horizontal",
        "Vertically": "vertical",
        "In a Grid": "grid",
    }
    mode_slug = mode_slug_map[WFImageCombineMode]

    spacing_str = str(int(WFImageCombineSpacing)) if float(WFImageCombineSpacing).is_integer() else str(WFImageCombineSpacing)
    output = f"combined_image_{mode_slug}_{image_count}imgs_{spacing_str}px.png"

    return output, "<none>"
