from __future__ import annotations

import calendar
import datetime


def is_workflow_actions_adjustdate(
    WFDate: object,
    WFAdjustOperation: str = "Add",
    WFDuration: dict | None = None,
    WFAdjustOffsetPicker: object | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Adjust a date by adding/subtracting a duration, or return the start of a time unit.
    """
    valid_operations = {
        "Add",
        "Subtract",
        "Get Start of Minute",
        "Get Start of Hour",
        "Get Start of Day",
        "Get Start of Week",
        "Get Start of Month",
        "Get Start of Year",
    }

    if WFDuration is None:
        WFDuration = {"Value": {"Magnitude": 0, "Unit": "days"}}

    if WFAdjustOffsetPicker is not None:
        if isinstance(WFAdjustOffsetPicker, bool):
            offset_seconds = int(WFAdjustOffsetPicker)
        elif isinstance(WFAdjustOffsetPicker, (int, float)):
            offset_seconds = float(WFAdjustOffsetPicker)
        elif isinstance(WFAdjustOffsetPicker, str):
            offset_seconds = float(WFAdjustOffsetPicker.strip())
        else:
            raise TypeError("WFAdjustOffsetPicker must be numeric or numeric-like.")
        WFAdjustOperation = "Add"
        WFDuration = {"Value": {"Magnitude": offset_seconds, "Unit": "sec"}}

    if WFAdjustOperation not in valid_operations:
        raise ValueError(f"Invalid WFAdjustOperation: {WFAdjustOperation}")

    def _coerce_datetime(value: object) -> datetime.datetime:
        if isinstance(value, datetime.datetime):
            return value
        if isinstance(value, datetime.date):
            return datetime.datetime.combine(value, datetime.time())
        if value == "curr_date":
            return datetime.datetime.now()
        if value is None:
            raise ValueError("WFDate is required")
        if isinstance(value, str):
            text = value.strip()
            if not text:
                raise ValueError("WFDate cannot be an empty string")
            if text == "curr_date":
                return datetime.datetime.now()
            for time_fmt in ("%H:%M", "%H:%M:%S", "%I:%M %p", "%I:%M:%S %p"):
                try:
                    parsed_time = datetime.datetime.strptime(text, time_fmt).time()
                    return datetime.datetime.combine(datetime.date.today(), parsed_time)
                except ValueError:
                    continue
            if "," in text:
                date_part, _, time_part = text.partition(",")
                if time_part.strip() in {"", "None"}:
                    text = date_part.strip()
            try:
                return datetime.datetime.fromisoformat(text)
            except ValueError:
                pass
            for fmt in (
                "%m/%d/%y, %I:%M %p",
                "%m/%d/%y, %I:%M:%S %p",
                "%m/%d/%Y, %I:%M:%S %p",
                "%d %B %Y",
                "%d %b %Y",
                "%d %B %Y, %I:%M %p",
                "%d %b %Y, %I:%M %p",
                "%m/%d/%y",
                "%b %d, %Y, %I:%M %p",
                "%b %d, %Y",
                "%Y-%m-%d %H:%M:%S",
                "%Y-%m-%d %H:%M",
                "%Y-%m-%d",
                "%m/%d/%Y %H:%M:%S",
                "%m/%d/%Y %H:%M",
                "%m/%d/%Y",
                "%A, %d %b %Y",
                "%A, %d %B %Y",
                "%A, %d %b %Y %I:%M %p",
                "%A, %d %B %Y %I:%M %p",
                "%A, %d %b %Y %H:%M",
                "%A, %d %B %Y %H:%M",
            ):
                try:
                    return datetime.datetime.strptime(text, fmt)
                except ValueError:
                    continue
        raise TypeError("WFDate must be a datetime, date, ISO-like date string, or 'curr_date'")

    def _extract_duration(duration: dict | None) -> tuple[float, str]:
        if duration is None:
            raise ValueError("WFDuration is required when WFAdjustOperation is 'Add' or 'Subtract'")
        if not isinstance(duration, dict):
            raise TypeError("WFDuration must be a dict in WFQuantityFieldValue-style format")
        value_container = duration.get("Value", duration)
        if not isinstance(value_container, dict):
            raise TypeError("WFDuration['Value'] must be a dict")
        magnitude = value_container.get("Magnitude", 0)
        unit = value_container.get("Unit")
        if unit is None:
            raise ValueError("WFDuration unit is required")
        if isinstance(magnitude, bool):
            magnitude_value = int(magnitude)
        elif isinstance(magnitude, (int, float)):
            magnitude_value = float(magnitude)
        elif isinstance(magnitude, datetime.datetime):
            magnitude_value = float(magnitude.hour * 3600 + magnitude.minute * 60 + magnitude.second)
        elif isinstance(magnitude, datetime.date):
            magnitude_value = 0.0
        elif isinstance(magnitude, str):
            magnitude_value = float(magnitude.strip())
        else:
            raise TypeError("WFDuration magnitude must be numeric")
        valid_units = {"sec", "min", "hr", "days", "weeks", "months", "years"}
        if unit not in valid_units:
            raise ValueError(f"Invalid WFDuration unit: {unit}")
        return magnitude_value, unit

    def _add_months(dt: datetime.datetime, months: int) -> datetime.datetime:
        month_index = dt.month - 1 + months
        year = dt.year + month_index // 12
        month = month_index % 12 + 1
        day = min(dt.day, calendar.monthrange(year, month)[1])
        return dt.replace(year=year, month=month, day=day)

    def _add_years(dt: datetime.datetime, years: int) -> datetime.datetime:
        target_year = dt.year + years
        day = dt.day
        if dt.month == 2 and dt.day == 29 and not calendar.isleap(target_year):
            day = 28
        return dt.replace(year=target_year, day=day)

    date_value = _coerce_datetime(WFDate)

    if WFAdjustOperation in {"Add", "Subtract"}:
        magnitude_value, unit = _extract_duration(WFDuration)
        sign = 1 if WFAdjustOperation == "Add" else -1
        signed_magnitude = sign * magnitude_value
        if unit == "sec":
            output = date_value + datetime.timedelta(seconds=signed_magnitude)
        elif unit == "min":
            output = date_value + datetime.timedelta(minutes=signed_magnitude)
        elif unit == "hr":
            output = date_value + datetime.timedelta(hours=signed_magnitude)
        elif unit == "days":
            output = date_value + datetime.timedelta(days=signed_magnitude)
        elif unit == "weeks":
            output = date_value + datetime.timedelta(weeks=int(signed_magnitude))
        elif unit == "months":
            output = _add_months(date_value, int(signed_magnitude))
        elif unit == "years":
            output = _add_years(date_value, int(signed_magnitude))
        else:
            raise ValueError(f"Unsupported WFDuration unit: {unit}")
    elif WFAdjustOperation == "Get Start of Minute":
        output = date_value.replace(second=0, microsecond=0)
    elif WFAdjustOperation == "Get Start of Hour":
        output = date_value.replace(minute=0, second=0, microsecond=0)
    elif WFAdjustOperation == "Get Start of Day":
        output = date_value.replace(hour=0, minute=0, second=0, microsecond=0)
    elif WFAdjustOperation == "Get Start of Week":
        start_of_day = date_value.replace(hour=0, minute=0, second=0, microsecond=0)
        output = start_of_day - datetime.timedelta(days=start_of_day.weekday())
    elif WFAdjustOperation == "Get Start of Month":
        output = date_value.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    else:
        output = date_value.replace(month=1, day=1, hour=0, minute=0, second=0, microsecond=0)

    return output, "<none>"
