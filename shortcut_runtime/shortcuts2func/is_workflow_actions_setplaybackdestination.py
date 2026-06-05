def is_workflow_actions_setplaybackdestination(
    WFMediaRouteOperation: str = "Set",
    WFMediaRoute: object = "default",
) -> tuple[object, str]:
    """
    Change the current audio playback destination.

    This action represents a phone/system-level operation such as replacing,
    adding, or removing an audio output route (for example AirPods, Bluetooth
    speakers, HomePod, or AirPlay devices).

    Returns:
        output: "<none>" because this action has no meaningful direct data output
        phone_state: a descriptive phone action string
    """
    valid_operations = {"Set", "Add", "Remove"}
    if WFMediaRouteOperation not in valid_operations:
        raise ValueError(
            f"Invalid WFMediaRouteOperation: {WFMediaRouteOperation}. "
            f"Expected one of {sorted(valid_operations)}."
        )

    def describe_media_route(media_route: object) -> str:
        if media_route == "default":
            return "a playback destination chosen at runtime"
        if isinstance(media_route, dict):
            route_name_keys = (
                "name",
                "deviceName",
                "routeName",
                "displayName",
                "title",
                "identifier",
                "id",
            )
            for key in route_name_keys:
                value = media_route.get(key)
                if value not in (None, ""):
                    return str(value)
            return "the specified playback destination"
        if media_route is None:
            raise ValueError("WFMediaRoute is required.")
        return str(media_route)

    route_description = describe_media_route(WFMediaRoute)

    if WFMediaRouteOperation == "Set":
        action_text = f"[phone action] Set the audio playback destination to {route_description}."
    elif WFMediaRouteOperation == "Add":
        action_text = f"[phone action] Add {route_description} to the current audio playback destinations."
    else:  # Remove
        action_text = f"[phone action] Remove {route_description} from the current audio playback destinations."

    output = "<none>"
    phone_state = action_text
    return output, phone_state