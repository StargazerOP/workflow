def is_workflow_actions_setvolume(
    WFVolume: float | int | object,
    WFVolumeSetting: str = "Media",
    **kwargs: object,
) -> tuple[object, str]:
    """
    Set the device volume.
    """
    _ = kwargs

    valid_volume_settings = {"Media", "Ringtone"}

    if not isinstance(WFVolumeSetting, str):
        WFVolumeSetting = str(WFVolumeSetting)

    if WFVolumeSetting not in valid_volume_settings:
        WFVolumeSetting = "Media"

    try:
        volume_value = float(WFVolume)
    except (TypeError, ValueError):
        raise ValueError("WFVolume must be a numeric value between 0 and 1.") from None

    if 1 < volume_value <= 100:
        volume_value = volume_value / 100.0

    if not 0 <= volume_value <= 1:
        raise ValueError("WFVolume must be between 0 and 1 inclusive.")

    volume_percent = round(volume_value * 100)
    volume_target = "media volume" if WFVolumeSetting == "Media" else "ringtone volume"
    phone_state = f"[phone action] Set the device {volume_target} to {volume_percent}%."

    output = "<none>"
    return output, phone_state
