def com_apple_TVRemoteUIService_LaunchApplicationIntent(
    application: dict | None = None,
    device: dict | None = None,
    ShowWhenRun: bool = True,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Open an app on a specified Apple TV device.
    """
    _ = kwargs

    if application is None:
        application = {
            "displayString": "TV",
            "identifier": "com.apple.TVWatchList",
        }
    if device is None:
        device = {
            "displayString": "Living Room Apple TV",
            "identifier": "mock.apple-tv.living-room",
        }

    if not isinstance(application, dict):
        raise TypeError("application must be a dict in home_dict format")
    if not isinstance(device, dict):
        raise TypeError("device must be a dict in home_dict format")
    if not isinstance(ShowWhenRun, bool):
        raise TypeError("ShowWhenRun must be a bool")

    app_identifier = application.get("identifier") or "com.apple.TVWatchList"
    device_identifier = device.get("identifier") or "mock.apple-tv.living-room"
    app_name = application.get("displayString") or app_identifier
    device_name = device.get("displayString") or device_identifier

    if not isinstance(app_identifier, str):
        app_identifier = str(app_identifier)
    if not isinstance(device_identifier, str):
        device_identifier = str(device_identifier)
    if not isinstance(app_name, str):
        app_name = str(app_name)
    if not isinstance(device_name, str):
        device_name = str(device_name)

    ui_text = "showing the action UI" if ShowWhenRun else "without showing the action UI"
    phone_state = (
        f"[phone action] Launch the app '{app_name}' "
        f"(bundle ID: {app_identifier}) on Apple TV device '{device_name}' "
        f"(identifier: {device_identifier}), {ui_text}."
    )

    return "<none>", phone_state
