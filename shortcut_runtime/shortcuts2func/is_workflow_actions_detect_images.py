def is_workflow_actions_detect_images(
    WFInput: object = "Input",
) -> tuple[object, str]:
    """
    Extract images from the provided input.

    Returns:
        output: a list of extracted image-like objects, or an empty list if none are found
        phone_state: "<none>"
    """

    def _is_image_like(item: object) -> bool:
        if item is None:
            return False
        if isinstance(item, (bytes, bytearray, memoryview)):
            return True
        if isinstance(item, dict):
            image_keys = {
                "image",
                "images",
                "artwork",
                "thumbnail",
                "cover",
                "album_art",
                "poster",
                "icon",
                "photo",
                "picture",
                "src",
                "url",
                "path",
                "file_path",
                "file extension",
                "file path",
                "mime_type",
                "content_type",
                "data",
            }
            lower_keys = {str(k).lower(): k for k in item.keys()}
            if set(lower_keys.keys()) & image_keys:
                mime_key = lower_keys.get("mime_type") or lower_keys.get("content_type")
                mime_value = item.get(mime_key) if mime_key is not None else None
                if isinstance(mime_value, str) and mime_value.lower().startswith("image/"):
                    return True

                if "width" in lower_keys or "height" in lower_keys:
                    return True

                if any(k in lower_keys for k in {"image", "artwork", "thumbnail", "cover", "photo", "picture"}):
                    return True

                src_candidates = [
                    "src",
                    "url",
                    "path",
                    "file_path",
                    "file path",
                ]
                for candidate in src_candidates:
                    key = lower_keys.get(candidate)
                    if key is None:
                        continue
                    src_value = item.get(key)
                    if isinstance(src_value, str):
                        lowered = src_value.lower()
                        if lowered.startswith(("http://", "https://", "file://", "data:image/")):
                            return True
                        if lowered.endswith((".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".tiff", ".heic", ".svg")):
                            return True

                extension_key = lower_keys.get("file extension")
                extension_value = item.get(extension_key) if extension_key is not None else item.get("file_extension")
                if isinstance(extension_value, str) and extension_value.lower().lstrip(".") in {
                    "png",
                    "jpg",
                    "jpeg",
                    "gif",
                    "webp",
                    "bmp",
                    "tiff",
                    "heic",
                    "svg",
                }:
                    return True
            return False

        if isinstance(item, str):
            lowered = item.strip().lower()
            if lowered.startswith("data:image/"):
                return True
            if lowered.startswith(("http://", "https://", "file://")) and lowered.endswith(
                (".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".tiff", ".heic", ".svg")
            ):
                return True
        return False

    def _extract_images(value: object) -> list[object]:
        if value is None:
            return []

        if _is_image_like(value):
            return [value]

        if isinstance(value, dict):
            extracted: list[object] = []
            prioritized_keys = [
                "artwork",
                "image",
                "images",
                "thumbnail",
                "cover",
                "album_art",
                "poster",
                "photo",
                "picture",
            ]
            for key in prioritized_keys:
                if key in value:
                    extracted.extend(_extract_images(value[key]))

            for key, nested_value in value.items():
                if key not in prioritized_keys and isinstance(nested_value, (list, tuple, set, dict)):
                    extracted.extend(_extract_images(nested_value))
            return extracted

        if isinstance(value, (list, tuple, set)):
            extracted: list[object] = []
            for item in value:
                extracted.extend(_extract_images(item))
            return extracted

        return []

    output = _extract_images(WFInput)
    return output, "<none>"
