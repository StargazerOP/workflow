def is_workflow_actions_image_convert(
    WFImageFormat: str = "JPEG",
    WFImageCompressionQuality: float | int = 0.75,
    WFImagePreserveMetadata: bool = True,
    WFInput: object = "Image",
    **kwargs: object,
) -> tuple[object, str]:
    """
    Simulate the Shortcuts action 'Convert Image'.
    """
    valid_formats = {"JPEG", "PNG", "TIFF", "GIF", "BMP", "PDF", "HEIF"}

    if not isinstance(WFImageFormat, str):
        raise TypeError("WFImageFormat must be a string.")
    image_format = WFImageFormat.upper()

    def _infer_format_from_input(image_input: object) -> str:
        if isinstance(image_input, (list, tuple)) and image_input:
            image_input = image_input[0]
        input_text = str(image_input).lower()
        if "." not in input_text:
            return "JPEG"
        ext = input_text.rsplit(".", 1)[-1]
        return {
            "jpg": "JPEG",
            "jpeg": "JPEG",
            "png": "PNG",
            "gif": "GIF",
            "bmp": "BMP",
            "tiff": "TIFF",
            "tif": "TIFF",
            "heif": "HEIF",
            "pdf": "PDF",
        }.get(ext, "JPEG")

    if image_format == "DEFAULT":
        image_format = "JPEG"
    elif image_format == "MATCH INPUT":
        image_format = _infer_format_from_input(WFInput)

    if image_format not in valid_formats:
        raise ValueError(f"Invalid WFImageFormat: {WFImageFormat}")

    if not isinstance(WFImageCompressionQuality, (int, float)):
        raise TypeError("WFImageCompressionQuality must be a float or int.")
    compression_quality = float(WFImageCompressionQuality)
    if not 0 <= compression_quality <= 1:
        raise ValueError("WFImageCompressionQuality must be in the range 0 to 1.")

    if not isinstance(WFImagePreserveMetadata, bool):
        raise TypeError("WFImagePreserveMetadata must be a bool.")

    extension_map = {
        "JPEG": "jpg",
        "PNG": "png",
        "TIFF": "tiff",
        "GIF": "gif",
        "BMP": "bmp",
        "PDF": "pdf",
        "HEIF": "heif",
    }

    def _is_missing_image(value: object) -> bool:
        if value is None:
            return True
        if isinstance(value, str) and value.strip() in {"", "Image", "<none>"}:
            return True
        if isinstance(value, (list, tuple)) and len(value) == 0:
            return True
        return False

    def _build_filename(image_input: object, index: int | None = None) -> str:
        base_name = "converted_image"
        input_name = str(image_input).strip()

        if input_name:
            normalized = input_name.split("/")[-1].split("\\")[-1]
            if "." in normalized:
                normalized = ".".join(normalized.split(".")[:-1]) or "image"
            safe_name = "".join(ch if ch.isalnum() or ch in {"-", "_"} else "_" for ch in normalized).strip("_")
            if safe_name:
                base_name = safe_name

        parts = [base_name, "converted", image_format.lower()]
        if image_format == "JPEG":
            parts.append(f"q{int(round(compression_quality * 100))}")
        if image_format in {"JPEG", "PNG", "TIFF", "HEIF"}:
            parts.append("meta" if WFImagePreserveMetadata else "no-meta")
        if index is not None:
            parts.append(str(index))
        return f"{'_'.join(parts)}.{extension_map[image_format]}"

    if _is_missing_image(WFInput):
        output = "<none>"
    elif isinstance(WFInput, (list, tuple)):
        valid_items = [item for item in WFInput if not _is_missing_image(item)]
        output = [_build_filename(item, index=i + 1) for i, item in enumerate(valid_items)] if valid_items else "<none>"
    else:
        output = _build_filename(WFInput)

    return output, "<none>"
