def is_workflow_actions_dnd_set(
    FocusModes: dict | None = None,
    Operation: str = "Turn",
    Enabled: bool | int = False,
    AssertionType: str = "Turned Off",
    Event: object | None = None,
    Time: object | None = None,
) -> tuple[object, str]:
    """
    Set or toggle a Focus mode on a phone/system.

    This action represents a mobile system operation rather than executable Python logic.
    Returns:
        output: "<none>"
        phone_state: a descriptive phone action string beginning with "[phone action]"
    """
    valid_operations = {"Turn", "Toggle"}
    valid_assertion_types = {"Turned Off", "Time", "I Leave", "Event Ends"}

    if Operation not in valid_operations:
        raise ValueError(f"Invalid Operation: {Operation}. Expected one of {sorted(valid_operations)}")

    if AssertionType not in valid_assertion_types:
        raise ValueError(
            f"Invalid AssertionType: {AssertionType}. Expected one of {sorted(valid_assertion_types)}"
        )

    if isinstance(Enabled, bool):
        enabled_bool = Enabled
    elif Enabled in (0, 1):
        enabled_bool = bool(Enabled)
    else:
        raise ValueError("Enabled must be a bool or 0/1.")

    if FocusModes is not None and not isinstance(FocusModes, dict):
        raise ValueError("FocusModes must be a dict or None.")

    focus_mode_desc = "the selected Focus mode"
    if isinstance(FocusModes, dict) and FocusModes:
        identifier = FocusModes.get("Identifier") or FocusModes.get("identifier")
        name = (
            FocusModes.get("Name")
            or FocusModes.get("name")
            or FocusModes.get("DisplayName")
            or FocusModes.get("display_name")
        )
        if name and identifier:
            focus_mode_desc = f'Focus mode "{name}" ({identifier})'
        elif name:
            focus_mode_desc = f'Focus mode "{name}"'
        elif identifier:
            focus_mode_desc = f'Focus mode with identifier "{identifier}"'

    if Operation == "Toggle":
        phone_state = f"[phone action] Toggle {focus_mode_desc}."
        return "<none>", phone_state

    if enabled_bool:
        if AssertionType == "Turned Off":
            until_clause = "until it is turned off manually"
        elif AssertionType == "I Leave":
            until_clause = "until leaving the current location"
        elif AssertionType == "Event Ends":
            if Event is None:
                raise ValueError("Event is required when AssertionType='Event Ends'.")
            until_clause = f'until the event ends ({Event})'
        elif AssertionType == "Time":
            if Time is None:
                raise ValueError("Time is required when AssertionType='Time'.")
            until_clause = f"until {Time}"
        else:
            until_clause = "for the configured duration"

        phone_state = f"[phone action] Turn on {focus_mode_desc} {until_clause}."
    else:
        phone_state = f"[phone action] Turn off {focus_mode_desc}."

    return "<none>", phone_state