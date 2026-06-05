def is_workflow_actions_filter_photos(
    WFContentItemInputParameter: object = "Library",
    WFContentItemFilter: dict | None = None,
    WFContentItemSortProperty: str = "None",
    WFContentItemSortEnabled: bool = False,
    WFContentItemSortOrder: str = "Latest First",
    WFContentItemLimitEnabled: bool = True,
    WFContentItemLimitNumber: int | float | object = 1,
    **kwargs: object,
) -> tuple[object, str]:
    if WFContentItemFilter is None:
        WFContentItemFilter = {}
    if not isinstance(WFContentItemFilter, dict):
        raise TypeError("WFContentItemFilter must be a dict.")

    valid_sort_properties = {
        "None", "Width", "Height", "Date Taken", "Time Taken", "Media Type", "Duration",
        "Frame Rate", "File Extension", "Creation Date", "File Path", "Last Modified Date", "Name", "Random",
    }
    if WFContentItemSortProperty not in valid_sort_properties:
        raise ValueError(f"Invalid WFContentItemSortProperty: {WFContentItemSortProperty}")

    valid_sort_orders = {"Latest First", "Oldest First", "A to Z", "Z to A"}
    if WFContentItemSortOrder not in valid_sort_orders:
        raise ValueError(f"Invalid WFContentItemSortOrder: {WFContentItemSortOrder}")

    sample_library = [
        {"Name": "IMG_0001.jpg", "File Path": "/mock/photos/IMG_0001.jpg", "file_path": "/mock/photos/IMG_0001.jpg", "path": "/mock/photos/IMG_0001.jpg", "url": "file:///mock/photos/IMG_0001.jpg", "File Extension": "jpg", "File Size": 245760, "Date Taken": "2026-01-01", "Time Taken": "08:30", "Media Type": "Image", "Width": 1179, "Height": 2556},
        {"Name": "IMG_0002.jpg", "File Path": "/mock/photos/IMG_0002.jpg", "file_path": "/mock/photos/IMG_0002.jpg", "path": "/mock/photos/IMG_0002.jpg", "url": "file:///mock/photos/IMG_0002.jpg", "File Extension": "jpg", "File Size": 262144, "Date Taken": "2026-01-02", "Time Taken": "09:45", "Media Type": "Image", "Width": 1179, "Height": 2556},
        {"Name": "VID_0003.mp4", "File Path": "/mock/photos/VID_0003.mp4", "file_path": "/mock/photos/VID_0003.mp4", "path": "/mock/photos/VID_0003.mp4", "url": "file:///mock/photos/VID_0003.mp4", "File Extension": "mp4", "File Size": 1048576, "Date Taken": "2026-01-03", "Time Taken": "11:15", "Media Type": "Video", "Width": 1179, "Height": 2556},
    ]

    if WFContentItemInputParameter in {"Library", None}:
        photo_items = list(sample_library)
    elif isinstance(WFContentItemInputParameter, list):
        photo_items = WFContentItemInputParameter
    elif isinstance(WFContentItemInputParameter, tuple):
        photo_items = list(WFContentItemInputParameter)
    else:
        photo_items = [WFContentItemInputParameter]

    if WFContentItemSortEnabled and WFContentItemSortProperty != "None":
        if WFContentItemSortProperty == "Random":
            import random
            random.shuffle(photo_items)
        else:
            reverse_sort = WFContentItemSortOrder in {"Latest First", "Z to A"}
            photo_items = sorted(photo_items, key=lambda item: str(item.get(WFContentItemSortProperty, item.get("Name", ""))), reverse=reverse_sort)

    if WFContentItemLimitEnabled:
        limit_number = int(float(WFContentItemLimitNumber))
        photo_items = photo_items[:limit_number]

    return photo_items, "<none>"
