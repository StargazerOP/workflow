def is_workflow_actions_getdevicedetails(
    WFDeviceDetail: str = "Device Name",
    **kwargs: object,
) -> tuple[object, str]:
    """
    Get mocked device information for the current device.
    """
    _ = kwargs

    detail_aliases = {
        "default": "Device Name",
        "name": "Device Name",
        "device name": "Device Name",
        "hostname": "Device Hostname",
        "device hostname": "Device Hostname",
        "model": "Device Model",
        "device model": "Device Model",
        "is watch": "Device Is Watch",
        "device is watch": "Device Is Watch",
        "system version": "System Version",
        "build number": "System Build Number",
        "system build number": "System Build Number",
        "screen width": "Screen Width",
        "screen height": "Screen Height",
        "current volume": "Current Volume",
        "current brightness": "Current Brightness",
        "appearance": "Current Appearance",
        "current appearance": "Current Appearance",
        "device type": "Device Type",
    }

    valid_details = {
        "Device Name",
        "Device Hostname",
        "Device Model",
        "Device Is Watch",
        "System Version",
        "System Build Number",
        "Screen Width",
        "Screen Height",
        "Current Volume",
        "Current Brightness",
        "Current Appearance",
        "Device Type",
    }

    if not isinstance(WFDeviceDetail, str):
        WFDeviceDetail = str(WFDeviceDetail)

    WFDeviceDetail = detail_aliases.get(WFDeviceDetail.strip().lower(), WFDeviceDetail)

    if WFDeviceDetail not in valid_details:
        raise ValueError(f"Invalid WFDeviceDetail: {WFDeviceDetail}")

    mocked_values: dict[str, object] = {
        "Device Name": "Admin's iPhone 14 Pro",
        "Device Hostname": "Admin-iPhone14Pro",
        "Device Model": "iPhone 14 Pro",
        "Device Is Watch": False,
        "System Version": "iOS 26.1.1",
        "System Build Number": "11A111",
        "Screen Width": 1179,
        "Screen Height": 2556,
        "Current Volume": 20,
        "Current Brightness": 60,
        "Current Appearance": {"Dark Mode Is On": "1"},
        "Device Type": "iPhone",
    }

    output = mocked_values[WFDeviceDetail]
    return output, "<none>"
