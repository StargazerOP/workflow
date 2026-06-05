from __future__ import annotations


def is_workflow_actions_addnewevent(
    WFCalendarItemStartDate: object = None,
    WFCalendarItemEndDate: object = None,
    WFCalendarItemTitle: object = None,
    WFCalendarDescriptor: object = None,
    WFCalendarItemLocation: object | None = None,
    WFCalendarItemAllDay: bool | str = False,
    WFAlertTime: str = "None",
    WFAlertCustomTime: object | None = None,
    WFCalendarItemNotes: object | None = None,
    ShowWhenRun: bool = True,
) -> tuple[object, str]:
    """
    Create a new calendar event in the selected calendar.

    For the local shortcut runtime we allow omitted title/start/end values and
    fill stable defaults so simple one-action calendar shortcuts can execute.
    """

    valid_alert_times = {
        "None",
        "At time of event",
        "5 minutes before",
        "15 minutes before",
        "30 minutes before",
        "1 hour before",
        "2 hours before",
        "1 day before",
        "2 days before",
        "1 week before",
        "Custom",
    }

    if WFCalendarItemStartDate is None:
        WFCalendarItemStartDate = "2026-04-24 10:00:00"
    if WFCalendarItemEndDate is None:
        WFCalendarItemEndDate = "2026-04-24 11:00:00"
    if WFCalendarItemTitle is None:
        WFCalendarItemTitle = "New Event"
    if WFCalendarDescriptor is None:
        WFCalendarDescriptor = "Default Calendar"

    if not isinstance(ShowWhenRun, bool):
        raise TypeError("ShowWhenRun must be a bool.")
    if WFAlertTime not in valid_alert_times:
        raise ValueError(f"Invalid WFAlertTime: {WFAlertTime}")
    if WFAlertTime == "Custom" and WFAlertCustomTime is None:
        raise ValueError("WFAlertCustomTime is required when WFAlertTime is 'Custom'.")

    if isinstance(WFCalendarItemAllDay, str):
        lowered = WFCalendarItemAllDay.strip().lower()
        if lowered in {"true", "yes", "1"}:
            normalized_all_day = True
        elif lowered in {"false", "no", "0"}:
            normalized_all_day = False
        else:
            normalized_all_day = WFCalendarItemAllDay
    else:
        normalized_all_day = WFCalendarItemAllDay

    title_str = str(WFCalendarItemTitle)
    calendar_str = str(WFCalendarDescriptor)
    start_str = str(WFCalendarItemStartDate)
    end_str = str(WFCalendarItemEndDate)
    location_str = None if WFCalendarItemLocation is None else str(WFCalendarItemLocation)
    notes_str = None if WFCalendarItemNotes is None else str(WFCalendarItemNotes)
    custom_alert_str = None if WFAlertCustomTime is None else str(WFAlertCustomTime)

    event_output = {
        "title": title_str,
        "calendar": calendar_str,
        "start_date": start_str,
        "end_date": end_str,
        "all_day": normalized_all_day,
        "alert": WFAlertTime,
        "location": location_str,
        "notes": notes_str,
        "show_when_run": ShowWhenRun,
    }
    if WFAlertTime == "Custom":
        event_output["alert_custom_time"] = custom_alert_str

    details = [
        f"create a new calendar event titled '{title_str}'",
        f"in calendar '{calendar_str}'",
        f"starting at '{start_str}'",
        f"and ending at '{end_str}'",
    ]
    if normalized_all_day is True:
        details.append("as an all-day event")
    elif normalized_all_day is False:
        details.append("as a timed event")
    else:
        details.append(f"with all-day setting '{normalized_all_day}'")
    if location_str:
        details.append(f"at location '{location_str}'")
    if notes_str:
        details.append(f"with notes '{notes_str}'")
    if WFAlertTime == "None":
        details.append("with no alert")
    elif WFAlertTime == "Custom":
        details.append(f"with a custom alert at '{custom_alert_str}'")
    else:
        details.append(f"with an alert '{WFAlertTime}'")
    if ShowWhenRun:
        details.append("and show the event editor before saving")
    else:
        details.append("and save without showing the editor")

    phone_state = "[phone action] " + ", ".join(details) + "."
    return event_output, phone_state
