def is_workflow_actions_deletephotos(
    photos: object | None = None,
) -> tuple[object, str]:
    """
    Delete photos from the device's photo library after user confirmation.

    This action represents a device/photo-library operation and cannot be executed
    directly in standard Python. It validates the provided input and returns a
    phone action description.

    Returns:
        tuple[object, str]:
            - output: "<none>"
            - phone_state: English phone action description starting with "[phone action]"
    """
    if photos is None:
        raise ValueError("photos is required for deleting photos.")

    if isinstance(photos, (str, bytes)):
        normalized_photos = [photos]
    elif isinstance(photos, (list, tuple, set)):
        normalized_photos = list(photos)
    else:
        normalized_photos = [photos]

    if len(normalized_photos) == 0:
        raise ValueError("photos must contain at least one photo to delete.")

    photo_count = len(normalized_photos)
    phone_state = (
        f"[phone action] Ask the user to confirm deletion, then delete "
        f"{photo_count} photo(s) from the device photo library."
    )

    output = "<none>"
    return output, phone_state