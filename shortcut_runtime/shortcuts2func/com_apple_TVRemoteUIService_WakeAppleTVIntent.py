def com_apple_TVRemoteUIService_WakeAppleTVIntent(
    device: dict | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Wake the specified Apple TV device.
    """
    _ = kwargs

    if device is None:
        device = {
            "displayString": "Living Room Apple TV",
            "identifier": "mock.apple-tv.living-room",
        }

    if not isinstance(device, dict):
        raise TypeError("device must be a dict")

    identifier = device.get("identifier") or "mock.apple-tv.living-room"
    display_string = device.get("displayString") or "Living Room Apple TV"

    if not isinstance(identifier, str):
        identifier = str(identifier)
    if not isinstance(display_string, str):
        display_string = str(display_string)

    phone_state = f'[phone action] Wake Apple TV "{display_string}" (identifier: {identifier}).'
    return "<none>", phone_state
