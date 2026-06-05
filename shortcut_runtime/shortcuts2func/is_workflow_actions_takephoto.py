def is_workflow_actions_takephoto(
    WFCameraCaptureDevice: str = "Back",
    WFPhotoCount: int | float = 1,
    WFCameraCaptureShowPreview: bool = True,
) -> tuple[object, str]:
    """
    Use the camera to take photo(s).
    """
    valid_devices = {"Front", "Back"}
    if WFCameraCaptureDevice not in valid_devices:
        raise ValueError(
            f"Invalid WFCameraCaptureDevice: {WFCameraCaptureDevice}. "
            f"Expected one of {sorted(valid_devices)}."
        )

    if not isinstance(WFCameraCaptureShowPreview, bool):
        raise TypeError("WFCameraCaptureShowPreview must be a bool.")

    if not isinstance(WFPhotoCount, (int, float)) or isinstance(WFPhotoCount, bool):
        raise TypeError("WFPhotoCount must be an int or float.")
    if WFPhotoCount <= 0:
        raise ValueError("WFPhotoCount must be greater than 0.")

    photo_count = int(WFPhotoCount)

    def _make_item(index: int) -> dict[str, object]:
        name = f"IMG_{index + 1:04d}.jpeg"
        return {
            "Name": name,
            "name": name,
            "path": f"/mock/camera/{name}",
            "file_path": f"/mock/camera/{name}",
            "PixelWidth": 1179,
            "PixelHeight": 2556,
            "Width": 1179,
            "Height": 2556,
        }

    if photo_count == 1:
        output = _make_item(0)
    else:
        output = [_make_item(index) for index in range(photo_count)]

    if WFCameraCaptureShowPreview:
        phone_state = (
            f"[phone action] Open the {WFCameraCaptureDevice.lower()} camera preview "
            f"and let the user take {photo_count} photo{'s' if photo_count != 1 else ''}."
        )
    else:
        phone_state = (
            f"[phone action] Use the {WFCameraCaptureDevice.lower()} camera to automatically "
            f"capture {photo_count} photo{'s' if photo_count != 1 else ''} without showing a preview."
        )

    return output, phone_state
