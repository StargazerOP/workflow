def is_workflow_actions_getwifi(
    WFNetworkDetailsNetwork: str = "Wi-Fi",
    WFWiFiDetail: str = "Network Name",
    WFCellularDetail: str = "Carrier Name",
    CustomOutputName: str | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    valid_networks = {"Wi-Fi", "Cellular", "Wifi"}
    valid_wifi_details = {
        "Network Name", "BSSID", "Wi‑Fi Standard", "Wi-Fi Standard", "RX Rate",
        "TX Rate", "RSSI", "Noise", "Channel Number", "Hardware MAC Address",
    }
    valid_cellular_details = {
        "Carrier Name", "Radio Technology", "Country Code", "Is Roaming Abroad", "Number of Signal Bars",
    }

    if not isinstance(WFNetworkDetailsNetwork, str):
        WFNetworkDetailsNetwork = str(WFNetworkDetailsNetwork)
    if WFNetworkDetailsNetwork == "Wifi":
        WFNetworkDetailsNetwork = "Wi-Fi"
    if not isinstance(WFWiFiDetail, str):
        WFWiFiDetail = str(WFWiFiDetail)
    if not isinstance(WFCellularDetail, str):
        WFCellularDetail = str(WFCellularDetail)

    if WFNetworkDetailsNetwork not in valid_networks:
        raise ValueError(f"Invalid WFNetworkDetailsNetwork: {WFNetworkDetailsNetwork}. Expected one of ['Cellular', 'Wi-Fi'].")

    if WFNetworkDetailsNetwork == "Wi-Fi":
        if WFWiFiDetail not in valid_wifi_details:
            WFWiFiDetail = "Network Name"
        wifi_detail_map = {
            "Network Name": "Home_WLAN_5G",
            "BSSID": "A4:5E:60:1B:2C:3D",
            "Wi‑Fi Standard": "802.11ax",
            "Wi-Fi Standard": "802.11ax",
            "RX Rate": "866 Mbps",
            "TX Rate": "780 Mbps",
            "RSSI": -51,
            "Noise": -92,
            "Channel Number": 36,
            "Hardware MAC Address": "F0:18:98:AA:BB:CC",
        }
        return wifi_detail_map[WFWiFiDetail], "<none>"

    if WFCellularDetail not in valid_cellular_details:
        WFCellularDetail = "Carrier Name"
    cellular_detail_map = {
        "Carrier Name": "XX Mobile",
        "Radio Technology": "5G NR",
        "Country Code": "AA",
        "Is Roaming Abroad": False,
        "Number of Signal Bars": 4,
    }
    return cellular_detail_map[WFCellularDetail], "<none>"
