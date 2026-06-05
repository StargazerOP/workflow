def is_workflow_actions_timer_start(
    IntentAppDefinition: dict | None = None,
    WFDuration: dict | int | float | object = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Start a timer in the Clock app for a specified duration.
    """
    if IntentAppDefinition is None:
        IntentAppDefinition = {
            "BundleIdentifier": "com.apple.mobiletimer",
            "Name": "Clock",
            "TeamIdentifier": "0000000000",
        }
    if not isinstance(IntentAppDefinition, dict):
        raise TypeError("IntentAppDefinition must be a dict or None.")
    if WFDuration is None:
        raise ValueError("WFDuration is required.")

    magnitude = None
    unit = None
    if isinstance(WFDuration, dict):
        value = WFDuration.get("Value")
        if isinstance(value, dict):
            magnitude = value.get("Magnitude")
            unit = value.get("Unit")
        else:
            magnitude = WFDuration.get("Magnitude")
            unit = WFDuration.get("Unit")
        if magnitude is None:
            raise ValueError("WFDuration magnitude is required.")
        if unit is None:
            raise ValueError("WFDuration unit is required.")
    elif isinstance(WFDuration, (int, float)):
        magnitude = WFDuration
        unit = "sec"
    else:
        magnitude = WFDuration
        unit = "sec"

    valid_units = {"sec": "seconds", "min": "minutes", "hr": "hours"}
    if unit not in valid_units:
        raise ValueError("WFDuration unit must be one of: 'sec', 'min', 'hr'.")

    if isinstance(magnitude, (int, float)):
        if magnitude <= 0:
            raise ValueError("WFDuration magnitude must be greater than 0.")
        magnitude_text = str(int(magnitude)) if isinstance(magnitude, float) and magnitude.is_integer() else str(magnitude)
    else:
        magnitude_text = str(magnitude).strip()
        if not magnitude_text:
            raise ValueError("WFDuration magnitude cannot be empty.")

    app_name = IntentAppDefinition.get("Name") or "Clock"
    bundle_identifier = IntentAppDefinition.get("BundleIdentifier") or "com.apple.mobiletimer"
    phone_state = f"[phone action] Start a timer in the {app_name} app ({bundle_identifier}) for {magnitude_text} {valid_units[unit]}."
    return "<none>", phone_state
