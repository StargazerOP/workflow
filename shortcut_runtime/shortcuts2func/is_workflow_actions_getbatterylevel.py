def is_workflow_actions_getbatterylevel(
    Subject: str = "Battery Level",
    CustomOutputName: object | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    valid_subjects = {"Battery Level", "Is Charging", "Is Connected to Charger"}
    if Subject not in valid_subjects:
        raise ValueError(f"Invalid Subject: {Subject!r}. Expected one of {sorted(valid_subjects)}")

    simulated_battery_level = 42.0
    simulated_is_connected_to_charger = True
    simulated_is_charging = True

    if Subject == "Battery Level":
        output = simulated_battery_level
    elif Subject == "Is Charging":
        output = "Yes" if simulated_is_charging else "No"
    else:
        output = "Yes" if simulated_is_connected_to_charger else "No"

    return output, "<none>"
