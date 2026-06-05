def is_workflow_actions_addnewreminder(
    WFCalendarItemTitle: str,
    WFCalendarDescriptor: str | dict | object | None = None,
    WFAlertEnabled: str = "No Alert",
    WFAlertCondition: str = "At Time",
    WFAlertCustomTime: str | object | None = None,
    WFAlertLocation: dict | None = None,
    WFAlertLocationRadius: dict | None = None,
    WFAlertPerson: dict | None = None,
    WFPriority: str = "None",
    WFFlag: bool = False,
    WFURL: str | object | None = None,
    WFImages: object | None = None,
    WFParentTask: object | None = None,
    WFTags: str | object | None = None,
    WFCalendarItemNotes: str | object | None = None,
) -> tuple[object, str]:
    """
    Create a new reminder in a reminders list.

    This action mainly represents a phone/app operation that cannot be executed
    directly in standard Python, so it returns:
    - output: a structured Python representation of the new reminder
    - phone_state: an English phone action description starting with "[phone action]"
    """
    if not isinstance(WFCalendarItemTitle, str):
        WFCalendarItemTitle = str(WFCalendarItemTitle)
    if not WFCalendarItemTitle.strip():
        raise ValueError("WFCalendarItemTitle is required and cannot be empty.")

    valid_alert_enabled = {"No Alert", "Alert"}
    if WFAlertEnabled not in valid_alert_enabled:
        raise ValueError(f"Invalid WFAlertEnabled: {WFAlertEnabled}")

    valid_alert_conditions = {"At Time", "When I Arrive", "When I Leave", "When Messaging"}
    if WFAlertCondition not in valid_alert_conditions:
        raise ValueError(f"Invalid WFAlertCondition: {WFAlertCondition}")

    valid_priorities = {"None", "Low", "Medium", "High"}
    if WFPriority not in valid_priorities:
        raise ValueError(f"Invalid WFPriority: {WFPriority}")

    if not isinstance(WFFlag, bool):
        raise ValueError("WFFlag must be a bool.")

    if WFAlertEnabled == "Alert":
        if WFAlertCondition == "At Time" and WFAlertCustomTime is None:
            raise ValueError("WFAlertCustomTime is required when alerts are enabled with WFAlertCondition='At Time'.")
        if WFAlertCondition in {"When I Arrive", "When I Leave"} and WFAlertLocation is None:
            raise ValueError(
                "WFAlertLocation is required when alerts are enabled with location-based WFAlertCondition."
            )
        if WFAlertCondition == "When Messaging" and WFAlertPerson is None:
            raise ValueError("WFAlertPerson is required when alerts are enabled with WFAlertCondition='When Messaging'.")

    if WFAlertLocation is not None and not isinstance(WFAlertLocation, dict):
        raise ValueError("WFAlertLocation must be a dict when provided.")

    if WFAlertLocationRadius is not None:
        if not isinstance(WFAlertLocationRadius, dict):
            raise ValueError("WFAlertLocationRadius must be a dict when provided.")
        if "Value" not in WFAlertLocationRadius or "WFSerializationType" not in WFAlertLocationRadius:
            raise ValueError(
                "WFAlertLocationRadius must include 'Value' and 'WFSerializationType' keys."
            )

    if WFAlertPerson is not None and not isinstance(WFAlertPerson, dict):
        raise ValueError("WFAlertPerson must be a dict when provided.")

    list_name = None
    if WFCalendarDescriptor is not None:
        if isinstance(WFCalendarDescriptor, dict):
            list_name = (
                WFCalendarDescriptor.get("Title")
                or WFCalendarDescriptor.get("title")
                or WFCalendarDescriptor.get("Name")
                or WFCalendarDescriptor.get("name")
                or str(WFCalendarDescriptor)
            )
        else:
            list_name = str(WFCalendarDescriptor)

    alert_details = None
    if WFAlertEnabled == "Alert":
        if WFAlertCondition == "At Time":
            alert_details = {"type": "time", "time": str(WFAlertCustomTime)}
        elif WFAlertCondition in {"When I Arrive", "When I Leave"}:
            radius_value = WFAlertLocationRadius if WFAlertLocationRadius is not None else {
                "Value": {"Magnitude": "1000", "Unit": "m"},
                "WFSerializationType": "WFQuantityFieldValue",
            }
            alert_details = {
                "type": "location",
                "condition": WFAlertCondition,
                "location": WFAlertLocation,
                "radius": radius_value,
            }
        elif WFAlertCondition == "When Messaging":
            alert_details = {"type": "person", "condition": WFAlertCondition, "person": WFAlertPerson}

    output = {
        "title": WFCalendarItemTitle,
        "list": list_name,
        "alert_enabled": WFAlertEnabled == "Alert",
        "alert_condition": WFAlertCondition if WFAlertEnabled == "Alert" else None,
        "alert": alert_details,
        "priority": WFPriority,
        "flagged": WFFlag,
        "url": None if WFURL is None else str(WFURL),
        "images": WFImages,
        "parent_task": WFParentTask,
        "tags": None if WFTags is None else str(WFTags),
        "notes": None if WFCalendarItemNotes is None else str(WFCalendarItemNotes),
    }

    phone_action_parts = [f'create a new reminder titled "{WFCalendarItemTitle}"']
    if list_name:
        phone_action_parts.append(f'in the reminders list "{list_name}"')

    if WFAlertEnabled == "Alert":
        if WFAlertCondition == "At Time":
            phone_action_parts.append(f'with a time alert at "{WFAlertCustomTime}"')
        elif WFAlertCondition in {"When I Arrive", "When I Leave"}:
            phone_action_parts.append(f'with a location alert set to "{WFAlertCondition}"')
        elif WFAlertCondition == "When Messaging":
            person_display = None
            if isinstance(WFAlertPerson, dict):
                person_display = (
                    WFAlertPerson.get("FullName")
                    or WFAlertPerson.get("Name")
                    or WFAlertPerson.get("name")
                    or str(WFAlertPerson)
                )
            else:
                person_display = str(WFAlertPerson)
            phone_action_parts.append(f'with a messaging alert for "{person_display}"')
    else:
        phone_action_parts.append("with no alert")

    if WFPriority != "None":
        phone_action_parts.append(f'with priority "{WFPriority}"')
    if WFFlag:
        phone_action_parts.append("flagged")
    if WFParentTask is not None:
        phone_action_parts.append("as a subtask of the specified parent reminder")
    if WFTags is not None and str(WFTags).strip():
        phone_action_parts.append(f'with tags "{WFTags}"')
    if WFURL is not None and str(WFURL).strip():
        phone_action_parts.append(f'with attached URL "{WFURL}"')
    if WFCalendarItemNotes is not None and str(WFCalendarItemNotes).strip():
        phone_action_parts.append("with notes")
    if WFImages is not None:
        phone_action_parts.append("with attached images")

    phone_state = "[phone action] " + ", ".join(phone_action_parts) + "."

    return output, phone_state