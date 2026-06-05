def com_apple_TVRemoteUIService_LaunchRemoteIntent(
    device: dict,
) -> tuple[object, str]:
    """
    Show the Apple TV remote control for a target device in Control Center.

    Parameters:
        device: A home_dict-like dictionary describing the target device, typically
            including fields such as display name, identifier, and pronunciation hint.

    Returns:
        A tuple of:
        - output: "<none>" because this action does not produce a meaningful value
        - phone_state: a phone action string describing the system UI operation
    """
    if not isinstance(device, dict):
        raise TypeError("device must be a dict in home_dict format")

    if not device:
        raise ValueError("device cannot be empty")

    possible_name_keys = (
        "name",
        "display_name",
        "displayName",
        "title",
        "device_name",
        "accessory_name",
    )
    possible_id_keys = (
        "identifier",
        "id",
        "uniqueIdentifier",
        "deviceIdentifier",
        "uuid",
    )

    device_name = None
    for key in possible_name_keys:
        value = device.get(key)
        if isinstance(value, str) and value.strip():
            device_name = value.strip()
            break

    device_identifier = None
    for key in possible_id_keys:
        value = device.get(key)
        if isinstance(value, str) and value.strip():
            device_identifier = value.strip()
            break

    if device_name is None and device_identifier is None:
        raise ValueError(
            "device must include at least a non-empty name-like field or identifier-like field"
        )

    if device_name and device_identifier:
        phone_state = (
            f'[phone action] Open Control Center Apple TV Remote for device "{device_name}" '
            f'(identifier: {device_identifier}).'
        )
    elif device_name:
        phone_state = f'[phone action] Open Control Center Apple TV Remote for device "{device_name}".'
    else:
        phone_state = f"[phone action] Open Control Center Apple TV Remote for device identifier {device_identifier}."

    output = "<none>"
    return output, phone_state