from __future__ import annotations


def is_workflow_actions_format_date(
    WFDate: object | None = None,
    WFDateFormatStyle: str | None = "Short",
    WFRelativeDateFormatStyle: str | None = "Medium",
    WFISO8601IncludeTime: bool = False,
    WFTimeFormatStyle: str | None = "Short",
    WFDateFormat: str | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Format a date/time value into text.

    Returns:
        output: formatted date string
        phone_state: "<none>"
    """
    import datetime
    import email.utils

    _ = kwargs

    if WFDateFormatStyle is None:
        WFDateFormatStyle = "None"
    if WFRelativeDateFormatStyle is None:
        WFRelativeDateFormatStyle = "Medium"
    if WFTimeFormatStyle is None:
        WFTimeFormatStyle = "None"

    valid_date_styles = {"None", "Short", "Medium", "Long", "Relative", "RFC 2822", "ISO 8601", "Custom"}
    valid_relative_styles = {"Short", "Medium", "Long"}
    valid_time_styles = {"None", "Short", "Medium", "Long", "Relative"}

    if WFDateFormatStyle not in valid_date_styles:
        raise ValueError(f"Invalid WFDateFormatStyle: {WFDateFormatStyle}")
    if WFRelativeDateFormatStyle not in valid_relative_styles:
        raise ValueError(f"Invalid WFRelativeDateFormatStyle: {WFRelativeDateFormatStyle}")
    if WFTimeFormatStyle not in valid_time_styles:
        raise ValueError(f"Invalid WFTimeFormatStyle: {WFTimeFormatStyle}")
    if WFDateFormatStyle == "Custom" and not WFDateFormat:
        WFDateFormat = "yyyy-MM-dd"

    def _coerce_to_datetime(value: object | None) -> datetime.datetime:
        if value is None:
            return datetime.datetime.now()
        if isinstance(value, datetime.datetime):
            return value
        if isinstance(value, datetime.date):
            return datetime.datetime.combine(value, datetime.time())
        if isinstance(value, (int, float)):
            return datetime.datetime.fromtimestamp(value)
        if isinstance(value, str):
            text = value.strip()
            text = text.lstrip("-* \t")
            if not text:
                raise ValueError("WFDate string cannot be empty")
            for time_fmt in ("%H:%M", "%H:%M:%S", "%I:%M %p", "%I:%M:%S %p"):
                try:
                    parsed_time = datetime.datetime.strptime(text, time_fmt)
                    return datetime.datetime.combine(datetime.date.today(), parsed_time.time())
                except ValueError:
                    continue
            try:
                hour_text, minute_text = [part.strip() for part in text.split(":", 1)]
                hour_value = int(float(hour_text))
                minute_value = int(float(minute_text))
                return datetime.datetime.combine(
                    datetime.date.today(),
                    datetime.time(hour_value % 24, minute_value % 60),
                )
            except Exception:
                pass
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
            try:
                return datetime.datetime.fromisoformat(text.replace("Z", "+00:00"))
            except ValueError:
                pass
            common_formats = [
                "%Y-%m-%d %H:%M:%S",
                "%Y-%m-%d %H:%M",
                "%Y-%m-%d",
                "%m/%d/%Y %H:%M:%S",
                "%m/%d/%Y %H:%M",
                "%m/%d/%Y",
                "%d/%m/%Y %H:%M:%S",
                "%d/%m/%Y %H:%M",
                "%d/%m/%Y",
                "%d/%m",
                "%b %d, %Y",
                "%B %d, %Y",
                "%d %B %Y",
                "%d %b %Y",
                "%d %B %Y %H:%M",
                "%d %b %Y %H:%M",
                "%d %B %Y,%H:%M",
                "%d %b %Y,%H:%M",
                "%d. %b %Y",
                "%d. %B %Y",
                "%A, %B %d",
                "%A, %b %d",
                "%B %d",
                "%b %d",
                "%a, %d %b %Y %H:%M:%S %z",
            ]
            for fmt in common_formats:
                try:
                    parsed = datetime.datetime.strptime(text, fmt)
                    if fmt == "%d/%m":
                        parsed = parsed.replace(year=datetime.datetime.now().year)
                    elif "%Y" not in fmt:
                        parsed = parsed.replace(year=datetime.datetime.now().year)
                    return parsed
                except ValueError:
                    continue
            parsed_email = email.utils.parsedate_to_datetime(text)
            if parsed_email is not None:
                return parsed_email
            raise ValueError(f"Unable to parse WFDate: {value!r}")
        raise TypeError("WFDate must be a date, datetime, timestamp, string, or None")

    def _format_date_part(dt: datetime.datetime, style: str) -> str:
        if style == "None":
            return ""
        if style == "Short":
            return f"{dt.month}/{dt.day}/{dt.strftime('%y')}"
        if style == "Medium":
            return dt.strftime("%b %d, %Y")
        if style == "Long":
            return dt.strftime("%B %d, %Y")
        raise ValueError(f"Unsupported date style: {style}")

    def _format_time_part(dt: datetime.datetime, style: str) -> str:
        if style == "None":
            return ""
        hour_12 = dt.hour % 12 or 12
        am_pm = "AM" if dt.hour < 12 else "PM"
        if style == "Short":
            return f"{hour_12}:{dt.minute:02d}"
        if style == "Medium":
            return f"{hour_12}:{dt.minute:02d}:{dt.second:02d} {am_pm}"
        if style == "Long":
            tz_name = dt.tzname() or ""
            return f"{hour_12}:{dt.minute:02d}:{dt.second:02d} {am_pm} {tz_name}".strip()
        if style == "Relative":
            now = datetime.datetime.now(dt.tzinfo) if dt.tzinfo else datetime.datetime.now()
            seconds = int(round((dt - now).total_seconds()))
            abs_seconds = abs(seconds)
            if abs_seconds < 60:
                return "just now" if seconds <= 0 else "in a moment"
            if abs_seconds < 3600:
                minutes = round(abs_seconds / 60)
                return f"in {minutes} minutes" if seconds > 0 else f"{minutes} minutes ago"
            hours = round(abs_seconds / 3600)
            return f"in {hours} hours" if seconds > 0 else f"{hours} hours ago"
        raise ValueError(f"Unsupported time style: {style}")

    def _relative_date_text(dt: datetime.datetime, style: str) -> str:
        now = datetime.datetime.now(dt.tzinfo) if dt.tzinfo else datetime.datetime.now()
        day_diff = (dt.date() - now.date()).days
        if day_diff == 0:
            return "Today"
        if day_diff == 1:
            return "Tomorrow"
        if day_diff == -1:
            return "Yesterday"
        abs_days = abs(day_diff)
        if style == "Short":
            return f"in {abs_days}d" if day_diff > 0 else f"{abs_days}d ago"
        if style == "Medium":
            return f"in {abs_days} days" if day_diff > 0 else f"{abs_days} days ago"
        if abs_days < 7:
            return f"in {abs_days} days" if day_diff > 0 else f"{abs_days} days ago"
        if abs_days < 30:
            weeks = round(abs_days / 7)
            return f"in {weeks} weeks" if day_diff > 0 else f"{weeks} weeks ago"
        if abs_days < 365:
            months = round(abs_days / 30)
            return f"in {months} months" if day_diff > 0 else f"{months} months ago"
        years = round(abs_days / 365)
        return f"in {years} years" if day_diff > 0 else f"{years} years ago"

    def _translate_tr35_to_strftime(pattern: str) -> str:
        token_map = {
            "yyyy": "%Y",
            "yyy": "%Y",
            "yy": "%y",
            "y": "%Y",
            "MMMM": "%B",
            "MMM": "%b",
            "MM": "%m",
            "M": "%m",
            "dd": "%d",
            "d": "%d",
            "ww": "%U",
            "w": "%U",
            "EEEE": "%A",
            "EEE": "%a",
            "HH": "%H",
            "H": "%H",
            "hh": "%I",
            "h": "%I",
            "mm": "%M",
            "m": "%M",
            "ss": "%S",
            "s": "%S",
            "a": "%p",
            "ZZZZ": "%z",
            "ZZZ": "%z",
            "ZZ": "%z",
            "Z": "%z",
        }
        ordered_tokens = sorted(token_map.keys(), key=len, reverse=True)
        parts: list[str] = []
        index = 0
        in_literal = False
        while index < len(pattern):
            char = pattern[index]
            if char == "'":
                if index + 1 < len(pattern) and pattern[index + 1] == "'":
                    parts.append("'")
                    index += 2
                    continue
                in_literal = not in_literal
                index += 1
                continue
            if in_literal:
                parts.append(char)
                index += 1
                continue
            matched_token = None
            for token in ordered_tokens:
                if pattern.startswith(token, index):
                    matched_token = token
                    break
            if matched_token is None:
                parts.append(char)
                index += 1
                continue
            parts.append(token_map[matched_token])
            index += len(matched_token)
        return "".join(parts)

    dt = _coerce_to_datetime(WFDate)

    if WFDateFormatStyle == "RFC 2822":
        if dt.tzinfo is None:
            local_tz = datetime.datetime.now().astimezone().tzinfo or datetime.timezone.utc
            dt = dt.replace(tzinfo=local_tz)
        return email.utils.format_datetime(dt), "<none>"

    if WFDateFormatStyle == "ISO 8601":
        return (dt.isoformat() if WFISO8601IncludeTime else dt.date().isoformat()), "<none>"

    if WFDateFormatStyle == "Custom":
        return dt.strftime(_translate_tr35_to_strftime(WFDateFormat or "")), "<none>"

    if WFDateFormatStyle == "Relative":
        date_text = _relative_date_text(dt, WFRelativeDateFormatStyle)
        if WFTimeFormatStyle == "None":
            return date_text, "<none>"
        return f"{date_text}, {_format_time_part(dt, WFTimeFormatStyle)}", "<none>"

    date_text = _format_date_part(dt, WFDateFormatStyle)
    time_text = _format_time_part(dt, WFTimeFormatStyle)
    if date_text and time_text:
        output = f"{date_text}, {time_text}"
    elif date_text:
        output = date_text
    elif time_text:
        output = time_text
    else:
        output = ""
    return output, "<none>"
