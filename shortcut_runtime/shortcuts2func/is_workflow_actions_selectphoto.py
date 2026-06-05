def is_workflow_actions_selectphoto(
    WFPhotoPickerTypes: list[str] | None = None,
    WFSelectMultiplePhotos: bool = False,
) -> tuple[object, str]:
    """
    Prompt the user to select photos or videos from the photo library.
    """
    import random

    allowed_types = {"Images", "Live Photos", "Videos"}

    if isinstance(WFPhotoPickerTypes, str):
        WFPhotoPickerTypes = [WFPhotoPickerTypes]

    if WFPhotoPickerTypes is None:
        normalized_types = ["Images", "Live Photos", "Videos"]
    else:
        if not isinstance(WFPhotoPickerTypes, list):
            raise TypeError("WFPhotoPickerTypes must be a list of strings or None.")
        normalized_types = []
        for item in WFPhotoPickerTypes:
            if not isinstance(item, str):
                raise TypeError("Each item in WFPhotoPickerTypes must be a string.")
            if item not in allowed_types:
                raise ValueError(
                    f"Invalid media type in WFPhotoPickerTypes: {item!r}. "
                    f"Allowed values are: {sorted(allowed_types)}"
                )
            if item not in normalized_types:
                normalized_types.append(item)
        if not normalized_types:
            normalized_types = ["Images", "Live Photos", "Videos"]

    if not isinstance(WFSelectMultiplePhotos, bool):
        raise TypeError("WFSelectMultiplePhotos must be a bool.")

    sample_pool = {
        "Images": ["IMG_0101.jpg", "IMG_0102.jpg", "IMG_0103.png"],
        "Live Photos": ["IMG_0015.livp", "IMG_0016.livp"],
        "Videos": ["IMG_0121.mp4", "IMG_0122.mp4"],
    }

    candidate_items: list[str] = []
    for media_type in normalized_types:
        candidate_items.extend(sample_pool.get(media_type, []))

    if not candidate_items:
        raise ValueError("No selectable media items available for the given WFPhotoPickerTypes.")

    def _build_media_item(name: str) -> dict[str, object]:
        extension = name.rsplit(".", 1)[-1].lower() if "." in name else ""
        return {
            "Name": name,
            "name": name,
            "File Extension": extension,
            "File Path": f"/mock/photos/{name}",
            "File Size": 245760,
            "Date Taken": "2026-01-01",
            "path": f"/mock/photos/{name}",
            "file_path": f"/mock/photos/{name}",
            "url": f"file:///mock/photos/{name}",
            "Frame Rate": 30,
            "PixelWidth": 1179,
            "PixelHeight": 2556,
            "Width": 1179,
            "Height": 2556,
            "Orientation": "Up",
            "Depth": 24,
            "{TIFF}.Software": "iOS 18.0",
            "{TIFF}.DateTime": "2024:01:01 12:00:00",
            "{TIFF}.Orientation": "1",
            "{TIFF}.Model": "iPhone",
            "{TIFF}.Make": "Apple",
            "{Exif}.BrightnessValue": "4.2",
            "{Exif}.ExposureTime": "1/120",
            "{Exif}. MeteringMode": "5",
            "{Exif}.FNumber": "1.8",
            "{Exif}.FocalLength": "5.7",
            "{Exif}.ShutterSpeedValue": "6.9",
            "{Exif}.SceneType": "Directly photographed image",
            "{Exif}.ApertureValue": "1.8",
            "{Exif}.PixelYDimension": "2556",
            "{Exif}.WhiteBalance": "Auto",
            "{Exif}.ISOSpeedRatings": "125",
            "{Exif}.ExposureMode": "Auto",
            "{Exif}.LensModel": "iPhone Camera",
            "{Exif}.PixelXDimension": "1179",
            "{Exif}.SensingMethod": "One-chip color area sensor",
            "{Exif}.FocalLenIn35mmFilm": "26",
            "{Exif}.ExposureBiasValue": "0",
        }

    if WFSelectMultiplePhotos:
        max_count = min(3, len(candidate_items))
        selected_count = max(1, max_count)
        output = [_build_media_item(name) for name in candidate_items[:selected_count]]
    else:
        output = _build_media_item(candidate_items[0])

    selection_mode = "multiple selection" if WFSelectMultiplePhotos else "single selection"
    media_types_text = ", ".join(normalized_types)
    phone_state = (
        f"[phone action] Open the photo library picker filtered to: {media_types_text}, "
        f"with {selection_mode}. Simulated user selection returned."
    )

    return output, phone_state
