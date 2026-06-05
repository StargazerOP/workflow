def is_workflow_actions_image_resize(
    WFImage: object,
    WFImageResizeKey: str = "Size",
    WFImageResizeWidth: int | float | str | object = 640,
    WFImageResizeHeight: int | float | str | object | None = None,
    WFImageResizePercentage: int | float | object = 100,
    WFImageResizeLength: int | float | object = 640,
) -> tuple[object, str]:
    """
    Simulate resizing an image by explicit size, percentage, or longest edge.

    This function does not perform real image processing. It validates inputs and
    returns a descriptive placeholder output name for the resized image.

    Returns:
        output: a simulated resized image name string
        phone_state: "<none>"
    """

    def _to_number(value: object, name: str) -> float:
        if isinstance(value, bool):
            raise ValueError(f"{name} must be a number, not bool.")
        if isinstance(value, (int, float)):
            return float(value)
        if isinstance(value, str):
            text = value.strip()
            if text == "":
                raise ValueError(f"{name} cannot be empty.")
            try:
                return float(text)
            except ValueError as exc:
                raise ValueError(f"{name} must be numeric, got {value!r}.") from exc
        raise ValueError(f"{name} must be numeric or numeric text, got {type(value).__name__}.")

    valid_modes = {"Size", "Percentage", "Longest Edge"}
    if WFImageResizeKey not in valid_modes:
        raise ValueError(
            f"Invalid WFImageResizeKey: {WFImageResizeKey!r}. Expected one of {sorted(valid_modes)}."
        )

    if WFImage is None or WFImage == "":
        raise ValueError("WFImage is required.")

    if WFImageResizeKey == "Size":
        width_missing = WFImageResizeWidth is None or WFImageResizeWidth == ""
        height_missing = WFImageResizeHeight is None or WFImageResizeHeight == ""

        if width_missing and height_missing:
            raise ValueError(
                "At least one of WFImageResizeWidth or WFImageResizeHeight must be provided in Size mode."
            )

        width_text = "auto"
        height_text = "auto"

        if not width_missing:
            width_value = _to_number(WFImageResizeWidth, "WFImageResizeWidth")
            if width_value <= 0:
                raise ValueError("WFImageResizeWidth must be greater than 0.")
            width_text = str(int(width_value)) if width_value.is_integer() else str(width_value)

        if not height_missing:
            height_value = _to_number(WFImageResizeHeight, "WFImageResizeHeight")
            if height_value <= 0:
                raise ValueError("WFImageResizeHeight must be greater than 0.")
            height_text = str(int(height_value)) if height_value.is_integer() else str(height_value)

        output = f"Resized_Image_({width_text}x{height_text}).png"

    elif WFImageResizeKey == "Percentage":
        percentage_value = _to_number(WFImageResizePercentage, "WFImageResizePercentage")
        if percentage_value <= 0:
            raise ValueError("WFImageResizePercentage must be greater than 0.")
        percentage_text = str(int(percentage_value)) if percentage_value.is_integer() else str(percentage_value)
        output = f"Resized_Image_({percentage_text}%).png"

    else:
        length_value = _to_number(WFImageResizeLength, "WFImageResizeLength")
        if length_value <= 0:
            raise ValueError("WFImageResizeLength must be greater than 0.")
        length_text = str(int(length_value)) if length_value.is_integer() else str(length_value)
        output = f"Resized_Image_(longest edge {length_text}).png"

    return output, "<none>"
