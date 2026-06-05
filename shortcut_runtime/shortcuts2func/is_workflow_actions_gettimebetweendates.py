from __future__ import annotations

import calendar
import datetime
import re


FIXED_CURRENT_DATETIME = datetime.datetime(2026, 1, 1, 0, 0, 0)


def _parse_datetime(value: object) -> datetime.datetime:
    if isinstance(value, datetime.datetime):
        return value

    if isinstance(value, datetime.date):
        return datetime.datetime.combine(value, datetime.time.min)

    if value is None:
        raise ValueError("Date value cannot be None")

    if isinstance(value, str):
        text = value.strip()
        if not text:
            raise ValueError("Date string cannot be empty")

        if text.startswith("datetime.date(") and text.endswith(")"):
            inner = text[len("datetime.date("):-1]
            parts = [part.strip() for part in inner.split(",")]
            if len(parts) == 3:
                try:
                    year, month, day = (int(part) for part in parts)
                    return datetime.datetime(year, month, day)
                except ValueError:
                    pass

        if text.startswith("datetime.datetime(") and text.endswith(")"):
            inner = text[len("datetime.datetime("):-1]
            parts = [part.strip() for part in inner.split(",")]
            try:
                values = [int(part) for part in parts]
                return datetime.datetime(*values)
            except (TypeError, ValueError):
                pass

        if re.fullmatch(r"-?\d+(?:\.\d+)?", text):
            seconds = float(text)
            return FIXED_CURRENT_DATETIME + datetime.timedelta(seconds=seconds)

        lowered = text.lower()
        if lowered in {"now", "current date", "current datetime"}:
            return FIXED_CURRENT_DATETIME
        if lowered == "today":
            return datetime.datetime.combine(FIXED_CURRENT_DATETIME.date(), datetime.time.min)

        iso_candidate = text.replace("Z", "+00:00")
        try:
            return datetime.datetime.fromisoformat(iso_candidate)
        except ValueError:
            pass

        date_formats = (
            "%Y-%m-%d",
            "%Y/%m/%d",
            "%m/%d/%Y",
            "%m/%d/%y",
            "%d/%m/%Y",
            "%m/%d/%y, %I:%M %p",
            "%m/%d/%y, %I:%M:%S %p",
            "%m/%d/%Y, %I:%M %p",
            "%m/%d/%Y, %I:%M:%S %p",
            "%m/%d/%Y at %I:%M %p",
            "%Y-%m-%d %I:%M %p",
            "%Y-%m-%d %H:%M",
            "%Y-%m-%d %H:%M:%S",
            "%Y/%m/%d %H:%M",
            "%Y/%m/%d %H:%M:%S",
            "%m/%d/%Y %H:%M",
            "%m/%d/%Y %H:%M:%S",
            "%d/%m/%Y %H:%M",
            "%d/%m/%Y %H:%M:%S",
            "%d %B %Y",
            "%d %b %Y",
            "%d %B %Y,%H:%M",
            "%d %b %Y,%H:%M",
            "%d %B %Y, %H:%M",
            "%d %b %Y, %H:%M",
        )
        for fmt in date_formats:
            try:
                parsed = datetime.datetime.strptime(text.title(), fmt) if "%B" in fmt or "%b" in fmt else datetime.datetime.strptime(text, fmt)
                if "%H" not in fmt and "%I" not in fmt:
                    return datetime.datetime.combine(parsed.date(), datetime.time.min)
                return parsed
            except ValueError:
                continue

    raise ValueError(f"Unsupported date input: {value!r}")


def _last_day_of_month(year: int, month: int) -> int:
    return calendar.monthrange(year, month)[1]


def _add_months(dt: datetime.datetime, months: int) -> datetime.datetime:
    total_month = dt.month - 1 + months
    year = dt.year + total_month // 12
    month = total_month % 12 + 1
    day = min(dt.day, _last_day_of_month(year, month))
    return dt.replace(year=year, month=month, day=day)


def _months_between(start_dt: datetime.datetime, end_dt: datetime.datetime) -> float:
    if start_dt == end_dt:
        return 0.0

    sign = 1.0
    earlier = start_dt
    later = end_dt
    if later < earlier:
        sign = -1.0
        earlier, later = later, earlier

    whole_months = (later.year - earlier.year) * 12 + (later.month - earlier.month)
    anchor = _add_months(earlier, whole_months)

    if anchor > later:
        whole_months -= 1
        anchor = _add_months(earlier, whole_months)

    next_anchor = _add_months(anchor, 1)
    remainder_seconds = (later - anchor).total_seconds()
    month_span_seconds = (next_anchor - anchor).total_seconds()
    fractional = 0.0 if month_span_seconds == 0 else remainder_seconds / month_span_seconds
    return sign * (whole_months + fractional)


def _format_total_time(delta: datetime.timedelta) -> str:
    total_seconds = int(abs(delta.total_seconds()))
    sign = "-" if delta.total_seconds() < 0 else ""
    days, remainder = divmod(total_seconds, 86400)
    hours, remainder = divmod(remainder, 3600)
    minutes, seconds = divmod(remainder, 60)
    return f"{sign}{days} days, {hours} hours, {minutes} minutes, {seconds} seconds"


def is_workflow_actions_gettimebetweendates(
    WFInput: object,
    WFTimeUntilFromDate: object | None = None,
    WFTimeUntilUnit: str = "Minutes",
    WFTimeUntilCustomDate: object | None = None,
    WFTimeUntilReferenceDate: str | None = None,
) -> tuple[object, str]:
    """
    Calculate the interval between two dates.

    Compatible with both direct converted calls and more verbose Shortcuts-style
    calls that specify a reference date via `WFTimeUntilReferenceDate`.
    """
    valid_units = {
        "Total Time",
        "Seconds",
        "Minutes",
        "Hours",
        "Days",
        "Weeks",
        "Months",
        "Years",
    }
    if WFTimeUntilUnit not in valid_units:
        raise ValueError(f"Invalid WFTimeUntilUnit: {WFTimeUntilUnit}")

    reference_date = (WFTimeUntilReferenceDate or "").strip().lower()
    if reference_date == "right now":
        start_dt = FIXED_CURRENT_DATETIME
    elif WFTimeUntilFromDate is not None:
        start_dt = _parse_datetime(WFTimeUntilFromDate)
    elif WFTimeUntilCustomDate is not None:
        start_dt = _parse_datetime(WFTimeUntilCustomDate)
    else:
        start_dt = FIXED_CURRENT_DATETIME

    end_dt = _parse_datetime(WFInput)
    delta = end_dt - start_dt
    total_seconds = delta.total_seconds()

    if WFTimeUntilUnit == "Total Time":
        output = _format_total_time(delta)
    elif WFTimeUntilUnit == "Seconds":
        output = total_seconds
    elif WFTimeUntilUnit == "Minutes":
        output = total_seconds / 60.0
    elif WFTimeUntilUnit == "Hours":
        output = total_seconds / 3600.0
    elif WFTimeUntilUnit == "Days":
        output = total_seconds / 86400.0
    elif WFTimeUntilUnit == "Weeks":
        output = total_seconds / (86400.0 * 7.0)
    elif WFTimeUntilUnit == "Months":
        output = _months_between(start_dt, end_dt)
    else:
        output = _months_between(start_dt, end_dt) / 12.0

    return output, "<none>"
