def is_workflow_actions_wallpaper_set(
    WFInput: object,
    WFWallpaperLocation: list[str] | str = "Lock Screen",
    WFWallpaperShowPreview: bool = True,
    WFWallpaperPerspectiveZoom: bool = False,
    WFSelectedPoster: object | None = None,
    WFWallpaperSmartCrop: bool = True,
    WFWallpaperLegibilityBlur: bool = True,
) -> tuple[object, str]:
    """
    Set the device wallpaper to the specified image.

    This action represents a phone/system operation and cannot be executed directly
    in standard Python. It validates inputs and returns a descriptive phone action.

    Returns:
        output: "<none>"
        phone_state: English phone action description starting with "[phone action]"
    """
    if WFInput is None:
        raise ValueError("WFInput is required and must be an image-like object or reference.")

    if not isinstance(WFWallpaperShowPreview, bool):
        raise ValueError("WFWallpaperShowPreview must be a bool.")
    if not isinstance(WFWallpaperPerspectiveZoom, bool):
        raise ValueError("WFWallpaperPerspectiveZoom must be a bool.")
    if not isinstance(WFWallpaperSmartCrop, bool):
        raise ValueError("WFWallpaperSmartCrop must be a bool.")
    if not isinstance(WFWallpaperLegibilityBlur, bool):
        raise ValueError("WFWallpaperLegibilityBlur must be a bool.")

    valid_locations = {"Lock Screen", "Home Screen", "Both"}

    if isinstance(WFWallpaperLocation, str):
        normalized_locations = [WFWallpaperLocation]
    elif isinstance(WFWallpaperLocation, list):
        if not WFWallpaperLocation:
            raise ValueError("WFWallpaperLocation must not be an empty list.")
        if not all(isinstance(item, str) for item in WFWallpaperLocation):
            raise ValueError("All items in WFWallpaperLocation must be strings.")
        normalized_locations = WFWallpaperLocation
    else:
        raise ValueError("WFWallpaperLocation must be a string or a list of strings.")

    for location in normalized_locations:
        if location not in valid_locations:
            raise ValueError(
                f"Invalid wallpaper location: {location}. "
                f"Valid values are {sorted(valid_locations)}."
            )

    # Deduplicate while preserving order.
    expanded_locations = []
    for location in normalized_locations:
        if location == "Both":
            expanded_locations.extend(["Lock Screen", "Home Screen"])
        else:
            expanded_locations.append(location)

    deduped_locations = list(dict.fromkeys(expanded_locations))

    show_preview_effective = WFWallpaperShowPreview if "Home Screen" in deduped_locations else False
    perspective_zoom_effective = WFWallpaperPerspectiveZoom and not show_preview_effective
    legibility_blur_effective = WFWallpaperLegibilityBlur if "Lock Screen" in deduped_locations else False

    if isinstance(WFSelectedPoster, dict):
        poster_name = WFSelectedPoster.get("name") or "specified poster"
    elif WFSelectedPoster is not None:
        poster_name = str(WFSelectedPoster)
    else:
        poster_name = None

    input_desc = str(WFInput)
    location_desc = " and ".join(deduped_locations)

    details: list[str] = []
    details.append(f"set the {location_desc} wallpaper to {input_desc}")

    if poster_name is not None and "Lock Screen" in deduped_locations:
        details.append(f"use lock screen poster {poster_name}")

    if "Home Screen" in deduped_locations:
        details.append(f"show preview {'enabled' if show_preview_effective else 'disabled'}")

    details.append(
        f"perspective zoom {'enabled' if perspective_zoom_effective else 'disabled'}"
    )
    details.append(
        f"smart crop {'enabled' if WFWallpaperSmartCrop else 'disabled'}"
    )

    if "Lock Screen" in deduped_locations:
        details.append(
            f"legibility blur {'enabled' if legibility_blur_effective else 'disabled'}"
        )

    phone_state = "[phone action] " + "; ".join(details) + "."
    output = "<none>"
    return output, phone_state
