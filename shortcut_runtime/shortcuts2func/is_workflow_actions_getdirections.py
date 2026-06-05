def is_workflow_actions_getdirections(
    WFLocation: object | None = None,
    WFDestination: object = None,
    WFGetDirectionsActionMode: str = "Driving",
) -> tuple[object, str]:
    """
    Open navigation directions in the default Apple Maps app.

    Parameters:
        WFLocation: Optional starting location. If omitted, the current location is used.
        WFDestination: Required destination address, place, or location-like value.
        WFGetDirectionsActionMode: Travel mode. One of: Driving, Walking, Transit, Biking.

    Returns:
        A tuple of:
        - output: "<none>" because this action does not produce a meaningful data output
        - phone_state: a phone action description string
    """
    if WFDestination is None:
        raise ValueError("WFDestination is required.")

    valid_modes = {"Driving", "Walking", "Transit", "Biking"}
    if not isinstance(WFGetDirectionsActionMode, str):
        WFGetDirectionsActionMode = str(WFGetDirectionsActionMode)

    if WFGetDirectionsActionMode not in valid_modes:
        raise ValueError(
            f"Invalid WFGetDirectionsActionMode: {WFGetDirectionsActionMode}. "
            f"Expected one of {sorted(valid_modes)}."
        )

    destination_text = str(WFDestination).strip()
    if not destination_text:
        raise ValueError("WFDestination cannot be empty.")

    start_text = None
    if WFLocation is not None:
        start_text = str(WFLocation).strip()
        if not start_text:
            start_text = None

    mode_text = WFGetDirectionsActionMode.lower()

    if start_text is None:
        phone_state = (
            f"[phone action] Open Apple Maps and start {mode_text} directions "
            f"to {destination_text} from the current location."
        )
    else:
        phone_state = (
            f"[phone action] Open Apple Maps and show {mode_text} directions "
            f"from {start_text} to {destination_text}."
        )

    output = "<none>"
    return output, phone_state