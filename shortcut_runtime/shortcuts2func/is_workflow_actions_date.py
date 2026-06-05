from __future__ import annotations

import datetime


FIXED_CURRENT_DATETIME = datetime.datetime(2026, 1, 1, 0, 0, 0)
FRENCH_MONTH_ALIASES = {
    "janvier": "January",
    "fevrier": "February",
    "février": "February",
    "mars": "March",
    "avril": "April",
    "mai": "May",
    "juin": "June",
    "juillet": "July",
    "aout": "August",
    "août": "August",
    "septembre": "September",
    "octobre": "October",
    "novembre": "November",
    "decembre": "December",
    "décembre": "December",
}


def _normalize_multilingual_date_text(date_text: str) -> str:
    normalized = " ".join(date_text.replace(",", " ").split())
    lowered = normalized.lower()
    for source, target in FRENCH_MONTH_ALIASES.items():
        if source in lowered:
            lowered = lowered.replace(source, target.lower())
    return lowered.title().replace("Utc", "UTC")


def _parse_natural_date_text(date_text: str) -> datetime.datetime | None:
    normalized = _normalize_multilingual_date_text(date_text)
    if not normalized:
        return None

    placeholder_texts = {
        "Dd/Mm Or Mm/Dd",
        "Dd/Mm",
        "Mm/Dd",
        "Date",
        "Event Day",
    }
    if normalized in placeholder_texts:
        return datetime.datetime(FIXED_CURRENT_DATETIME.year, 12, 31, 0, 0, 0)

    for time_only_fmt in ("%H:%M", "%H:%M:%S", "%I:%M %p", "%I %p"):
        try:
            parsed_time = datetime.datetime.strptime(normalized, time_only_fmt).time()
            return FIXED_CURRENT_DATETIME.replace(
                hour=parsed_time.hour,
                minute=parsed_time.minute,
                second=parsed_time.second,
                microsecond=0,
            )
        except ValueError:
            continue

    formats_without_year = (
        "%A %B %d %H:%M:%S",
        "%A %b %d %H:%M:%S",
        "%A %B %d %H:%M",
        "%A %b %d %H:%M",
        "%d %B %I%p",
        "%d %b %I%p",
        "%d %B %I:%M%p",
        "%d %b %I:%M%p",
        "%d %B %H:%M",
        "%d %b %H:%M",
        "%d %B",
        "%d %b",
    )
    for fmt in formats_without_year:
        try:
            parsed = datetime.datetime.strptime(normalized, fmt)
            return parsed.replace(year=FIXED_CURRENT_DATETIME.year)
        except ValueError:
            continue

    month_day_formats = (
        "%A %B %d",
        "%A %b %d",
        "%A %B %d %H:%M:%S",
        "%A %b %d %H:%M:%S",
        "%B %d",
        "%b %d",
        "%B %d %I%p",
        "%b %d %I%p",
        "%B %d %I:%M%p",
        "%b %d %I:%M%p",
        "%B %d %H:%M",
        "%b %d %H:%M",
    )
    for fmt in month_day_formats:
        try:
            parsed = datetime.datetime.strptime(normalized, fmt)
            return parsed.replace(year=FIXED_CURRENT_DATETIME.year)
        except ValueError:
            continue

    formats_with_year = (
        "%b %d %Y %I%p",
        "%B %d %Y %I%p",
        "%b %d %Y %I:%M%p",
        "%B %d %Y %I:%M%p",
        "%b %d %Y %H:%M",
        "%B %d %Y %H:%M",
        "%b %d %Y",
        "%B %d %Y",
        "%d %B %Y %I%p",
        "%d %b %Y %I%p",
        "%d %B %Y %I:%M%p",
        "%d %b %Y %I:%M%p",
        "%d %B %Y %H:%M",
        "%d %b %Y %H:%M",
        "%d %B %Y",
        "%d %b %Y",
        "%d %B %Y %H:%M %Z",
        "%d %b %Y %H:%M %Z",
        "%d %B %Y %H:%M:%S",
        "%d %b %Y %H:%M:%S",
        "%d %B %Y, %H:%M:%S",
        "%d %b %Y, %H:%M:%S",
        "%d %B %Y, %I:%M:%S %p",
        "%d %b %Y, %I:%M:%S %p",
        "%d %B %Y, %I:%M %p",
        "%d %b %Y, %I:%M %p",
        "%m/%d/%Y, %I:%M:%S %p",
        "%m/%d/%Y, %I:%M %p",
        "%m/%d/%y, %I:%M:%S %p",
        "%m/%d/%y, %I:%M %p",
    )
    for fmt in formats_with_year:
        try:
            return datetime.datetime.strptime(normalized, fmt)
        except ValueError:
            continue

    return None


def _parse_mixed_datetime_text(date_text: str) -> datetime.datetime | None:
    text = date_text.strip()
    if not text or "," not in text:
        return None

    left, right = [part.strip() for part in text.split(",", 1)]
    if not left or not right:
        return None

    try:
        base_dt = datetime.datetime.fromisoformat(left.replace("Z", "+00:00"))
    except ValueError:
        return None

    time_formats = ("%H:%M", "%H:%M:%S", "%I%p", "%I:%M%p")
    for fmt in time_formats:
        try:
            parsed_time = datetime.datetime.strptime(right, fmt).time()
            return base_dt.replace(
                hour=parsed_time.hour,
                minute=parsed_time.minute,
                second=parsed_time.second,
                microsecond=0,
            )
        except ValueError:
            continue

    return None


def _parse_slash_datetime_text(date_text: str) -> datetime.datetime | None:
    import re

    text = " ".join(date_text.strip().split())
    if not text:
        return None

    compact_text = text.replace(" - ", "-").replace(", ", ",")
    mixed_match = re.fullmatch(r"(\d{1,2})/(\d{1,2})/(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2})?))?", compact_text)
    if mixed_match:
        day_text, month_text, iso_date_text, time_text = mixed_match.groups()
        try:
            base_date = datetime.date.fromisoformat(iso_date_text)
            hour = 0
            minute = 0
            second = 0
            if time_text:
                parsed_time = datetime.time.fromisoformat(time_text)
                hour = parsed_time.hour
                minute = parsed_time.minute
                second = parsed_time.second
            return datetime.datetime(base_date.year, int(month_text), int(day_text), hour, minute, second)
        except ValueError:
            pass

    candidate_formats = (
        "%d/%m-%Y",
        "%d/%m/%Y",
        "%d/%m",
    )
    for fmt in candidate_formats:
        try:
            parsed = datetime.datetime.strptime(compact_text, fmt)
            if fmt == "%d/%m":
                return parsed.replace(year=FIXED_CURRENT_DATETIME.year)
            return parsed
        except ValueError:
            continue
    return None


def is_workflow_actions_date(
    WFDateActionMode: str = "Current Date",
    WFDateActionDate: object | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Output the current date/time or a specified date/time.

    Returns:
        output: a datetime.datetime object
        phone_state: "<none>"
    """
    _ = kwargs

    valid_modes = {"Current Date", "Specified Date"}
    if WFDateActionMode not in valid_modes:
        raise ValueError(f"Invalid WFDateActionMode: {WFDateActionMode}")

    if WFDateActionMode == "Current Date":
        return FIXED_CURRENT_DATETIME, "<none>"

    if WFDateActionDate is None:
        return FIXED_CURRENT_DATETIME, "<none>"

    if isinstance(WFDateActionDate, datetime.datetime):
        return WFDateActionDate, "<none>"

    if isinstance(WFDateActionDate, datetime.date):
        output = datetime.datetime.combine(WFDateActionDate, datetime.time.min)
        return output, "<none>"

    if isinstance(WFDateActionDate, str):
        date_text = WFDateActionDate.strip()
        if not date_text:
            return FIXED_CURRENT_DATETIME, "<none>"

        lowered = date_text.lower()
        if lowered == "today":
            return datetime.datetime.combine(FIXED_CURRENT_DATETIME.date(), datetime.time.min), "<none>"
        if lowered.startswith("today "):
            time_text = date_text[6:].strip()
            for fmt in ("%H:%M", "%H:%M:%S", "%I:%M %p", "%I %p"):
                try:
                    parsed_time = datetime.datetime.strptime(time_text, fmt).time()
                    return FIXED_CURRENT_DATETIME.replace(
                        hour=parsed_time.hour,
                        minute=parsed_time.minute,
                        second=parsed_time.second,
                        microsecond=0,
                    ), "<none>"
                except ValueError:
                    continue

        normalized_text = date_text.replace("Z", "+00:00") if date_text.endswith("Z") else date_text
        parse_attempts = (
            lambda s: datetime.datetime.fromisoformat(s),
            lambda s: datetime.date.fromisoformat(s),
        )

        last_error = None
        for parser in parse_attempts:
            try:
                parsed_value = parser(normalized_text)
                if isinstance(parsed_value, datetime.datetime):
                    return parsed_value, "<none>"
                return datetime.datetime.combine(parsed_value, datetime.time.min), "<none>"
            except (ValueError, TypeError) as exc:
                last_error = exc

        parsed_natural = _parse_natural_date_text(date_text)
        if parsed_natural is not None:
            return parsed_natural, "<none>"

        parsed_mixed = _parse_mixed_datetime_text(date_text)
        if parsed_mixed is not None:
            return parsed_mixed, "<none>"

        parsed_slash = _parse_slash_datetime_text(date_text)
        if parsed_slash is not None:
            return parsed_slash, "<none>"

        raise ValueError(
            f"WFDateActionDate must be a valid ISO 8601 or supported natural-language date/datetime string; got {WFDateActionDate!r}"
        ) from last_error

    raise TypeError(
        "WFDateActionDate must be a datetime.datetime, datetime.date, or supported date string "
        "when WFDateActionMode='Specified Date'"
    )
