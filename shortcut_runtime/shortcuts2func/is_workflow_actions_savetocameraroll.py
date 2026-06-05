def is_workflow_actions_savetocameraroll(
    WFInput: object = None,
    WFCameraRollSelectedGroup: str | object = "Recent",
    **kwargs: object,
) -> tuple[object, str]:
    if WFInput is None:
        WFInput = "mock_media_item"

    if isinstance(WFCameraRollSelectedGroup, str):
        album_name = WFCameraRollSelectedGroup.strip() or "Recent"
    elif WFCameraRollSelectedGroup is None:
        album_name = "Recent"
    else:
        album_name = str(WFCameraRollSelectedGroup).strip() or "Recent"

    if isinstance(WFInput, (list, tuple, set)):
        item_count = len(list(WFInput)) or 1
        media_kind = "media items"
    else:
        item_count = 1
        media_kind = "media item"

    phone_state = f'[phone action] Save {item_count} {media_kind} to the photo album "{album_name}" in the Photos library.'
    return WFInput, phone_state
