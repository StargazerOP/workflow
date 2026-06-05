from datetime import datetime
from typing import Any


def is_workflow_actions_filter_reminders(
    WFContentItemFilter: dict | None = None,
    WFContentItemInputParameter: object = None,
    WFContentItemSortProperty: str = "Due Date",
    WFContentItemSortOrder: str | None = None,
    WFContentItemLimitEnabled: bool = False,
    WFContentItemLimitNumber: object = 5,
) -> tuple[object, str]:
    """
    Filter mock reminder records by conditions, sort them, and optionally limit the result.

    This implementation uses an internal mock reminder database instead of the real
    Reminders app. Expected output is a Python list of matched reminder dictionaries.

    Reminder structure uses English keys, for example:
    {
        "title": "Buy milk",
        "notes": "2 bottles",
        "list": "Personal",
        "priority": "Medium",
        "flagged": False,
        "completed": False,
        "due_date": "2024-03-20T18:00:00",
        "creation_date": "2024-03-10T09:00:00",
        "modification_date": "2024-03-10T09:30:00",
        "completion_date": None,
        "url": None,
        "tags": ["shopping", "errand"]
    }

    Returns:
        output: list[dict]
        phone_state: "<none>"
    """

    mock_reminders_raw: list[dict[str, Any]] = [
        {
            "title": "Buy milk",
            "notes": "2 bottles of whole milk",
            "list": "Personal",
            "priority": "Medium",
            "flagged": False,
            "completed": False,
            "due_date": "2024-03-20T18:00:00",
            "creation_date": "2024-03-10T09:00:00",
            "modification_date": "2024-03-10T09:30:00",
            "completion_date": None,
            "url": None,
            "tags": ["shopping", "errand"],
        },
        {
            "title": "Finish quarterly report",
            "notes": "Send final PDF to finance team",
            "list": "Work",
            "priority": "High",
            "flagged": True,
            "completed": False,
            "due_date": "2024-03-22T17:00:00",
            "creation_date": "2024-03-01T08:15:00",
            "modification_date": "2024-03-15T11:00:00",
            "completion_date": None,
            "url": "https://example.com/report",
            "tags": ["work", "finance"],
        },
        {
            "title": "Call mom",
            "notes": "",
            "list": "Personal",
            "priority": "Low",
            "flagged": False,
            "completed": True,
            "due_date": "2024-03-12T19:00:00",
            "creation_date": "2024-03-11T10:00:00",
            "modification_date": "2024-03-12T19:05:00",
            "completion_date": "2024-03-12T19:04:00",
            "url": None,
            "tags": ["family"],
        },
        {
            "title": "Book dentist appointment",
            "notes": "Prefer Friday morning",
            "list": "Health",
            "priority": "Medium",
            "flagged": True,
            "completed": False,
            "due_date": "2024-03-28T09:00:00",
            "creation_date": "2024-03-05T14:20:00",
            "modification_date": "2024-03-05T14:20:00",
            "completion_date": None,
            "url": None,
            "tags": ["health"],
        },
        {
            "title": "Renew car insurance",
            "notes": "Compare three providers",
            "list": "Personal",
            "priority": "High",
            "flagged": True,
            "completed": False,
            "due_date": "2024-04-01T12:00:00",
            "creation_date": "2024-03-02T16:45:00",
            "modification_date": "2024-03-07T08:10:00",
            "completion_date": None,
            "url": "https://example.com/insurance",
            "tags": ["finance", "car"],
        },
        {
            "title": "Prepare team meeting agenda",
            "notes": "Include hiring updates",
            "list": "Work",
            "priority": "Medium",
            "flagged": False,
            "completed": False,
            "due_date": "2024-03-21T09:00:00",
            "creation_date": "2024-03-18T07:30:00",
            "modification_date": "2024-03-18T07:45:00",
            "completion_date": None,
            "url": None,
            "tags": ["work", "meeting"],
        },
        {
            "title": "Submit tax documents",
            "notes": "Upload receipts and invoices",
            "list": "Finance",
            "priority": "High",
            "flagged": True,
            "completed": False,
            "due_date": "2024-04-10T23:59:00",
            "creation_date": "2024-02-25T13:00:00",
            "modification_date": "2024-03-14T18:20:00",
            "completion_date": None,
            "url": None,
            "tags": ["finance", "tax"],
        },
        {
            "title": "Water plants",
            "notes": "Living room and balcony",
            "list": "Home",
            "priority": "Low",
            "flagged": False,
            "completed": True,
            "due_date": "2024-03-09T08:00:00",
            "creation_date": "2024-03-08T20:00:00",
            "modification_date": "2024-03-09T08:10:00",
            "completion_date": "2024-03-09T08:08:00",
            "url": None,
            "tags": ["home"],
        },
        {
            "title": "Read design proposal",
            "notes": "Focus on section 3 and 4",
            "list": "Work",
            "priority": "Low",
            "flagged": False,
            "completed": False,
            "due_date": "2024-03-25T15:00:00",
            "creation_date": "2024-03-17T12:00:00",
            "modification_date": "2024-03-17T12:15:00",
            "completion_date": None,
            "url": "https://example.com/design-proposal",
            "tags": ["work", "reading"],
        },
        {
            "title": "Pick up dry cleaning",
            "notes": "",
            "list": "Errands",
            "priority": "Medium",
            "flagged": False,
            "completed": False,
            "due_date": "2024-03-19T18:30:00",
            "creation_date": "2024-03-18T10:10:00",
            "modification_date": "2024-03-18T10:10:00",
            "completion_date": None,
            "url": None,
            "tags": ["errand"],
        },
        {
            "title": "Plan weekend trip",
            "notes": "Look for cabins near the lake",
            "list": "Personal",
            "priority": "Low",
            "flagged": False,
            "completed": False,
            "due_date": "2024-03-30T20:00:00",
            "creation_date": "2024-03-12T21:00:00",
            "modification_date": "2024-03-13T09:00:00",
            "completion_date": None,
            "url": None,
            "tags": ["travel", "personal"],
        },
        {
            "title": "Backup laptop",
            "notes": "Use external SSD",
            "list": "Tech",
            "priority": "Medium",
            "flagged": True,
            "completed": True,
            "due_date": "2024-03-08T22:00:00",
            "creation_date": "2024-03-06T18:00:00",
            "modification_date": "2024-03-08T22:30:00",
            "completion_date": "2024-03-08T22:25:00",
            "url": None,
            "tags": ["tech", "maintenance"],
        },
    ]

    valid_sort_properties = {
        "Title",
        "Due Date",
        "Creation Date",
        "Modification Date",
        "Completion Date",
        "List",
        "Priority",
        "Random",
        "File Extension",
        "File Path",
        "Last Modified Date",
        "Name",
    }
    valid_sort_orders = {
        "Oldest First",
        "Latest First",
        "A to Z",
        "Z to A",
        "Ascending",
        "Descending",
    }

    if not isinstance(WFContentItemFilter, dict):
        raise ValueError("WFContentItemFilter must be a dict.")

    if WFContentItemSortProperty not in valid_sort_properties:
        raise ValueError(f"Invalid WFContentItemSortProperty: {WFContentItemSortProperty}")

    if WFContentItemSortOrder is not None and WFContentItemSortOrder not in valid_sort_orders:
        raise ValueError(f"Invalid WFContentItemSortOrder: {WFContentItemSortOrder}")

    if not isinstance(WFContentItemLimitEnabled, bool):
        raise ValueError("WFContentItemLimitEnabled must be a bool")

    def _to_datetime(value: Any) -> datetime | None:
        if value is None:
            return None
        if isinstance(value, datetime):
            return value
        if isinstance(value, str):
            value = value.strip()
            if not value:
                return None
            return datetime.fromisoformat(value)
        return datetime.fromisoformat(str(value))

    def _datetime_to_iso(value: Any) -> str | None:
        if value is None:
            return None
        if isinstance(value, datetime):
            return value.isoformat()
        if isinstance(value, str):
            return value
        return str(value)

    def _normalize_priority(value: Any) -> str:
        if value is None:
            return "None"
        text = str(value).strip()
        if not text:
            return "None"

        lowered = text.lower()
        mapping = {
            "0": "None",
            "1": "Low",
            "2": "Medium",
            "3": "High",
            "none": "None",
            "low": "Low",
            "medium": "Medium",
            "high": "High",
        }
        return mapping.get(lowered, text)

    def _priority_rank(value: Any) -> int:
        normalized = _normalize_priority(value)
        ranks = {"None": 0, "Low": 1, "Medium": 2, "High": 3}
        return ranks.get(normalized, 0)

    def _to_bool(value: Any) -> bool:
        if isinstance(value, bool):
            return value
        if value is None:
            return False
        if isinstance(value, (int, float)):
            return bool(value)
        lowered = str(value).strip().lower()
        return lowered in {"true", "yes", "1", "completed", "flagged"}

    def _normalize_tags(value: Any) -> list[str]:
        if value is None:
            return []
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()]
        if isinstance(value, tuple):
            return [str(item).strip() for item in value if str(item).strip()]
        text = str(value).strip()
        if not text:
            return []
        if "," in text:
            return [part.strip() for part in text.split(",") if part.strip()]
        return [text]

    def _normalize_reminder_record(item: Any) -> dict[str, Any]:
        if isinstance(item, dict):
            title = (
                item.get("title")
                or item.get("Title")
                or item.get("name")
                or item.get("Name")
                or ""
            )
            notes = item.get("notes")
            if notes is None:
                notes = item.get("Notes", "")
            reminder_list = item.get("list")
            if reminder_list is None:
                reminder_list = item.get("List", "")
            priority = item.get("priority")
            if priority is None:
                priority = item.get("Priority")
            flagged = item.get("flagged")
            if flagged is None:
                flagged = item.get("Flagged", False)
            completed = item.get("completed")
            if completed is None:
                completed = item.get("Completed", False)
            due_date = item.get("due_date")
            if due_date is None:
                due_date = item.get("Due Date")
            creation_date = item.get("creation_date")
            if creation_date is None:
                creation_date = item.get("Creation Date")
            modification_date = item.get("modification_date")
            if modification_date is None:
                modification_date = item.get("Modification Date")
            completion_date = item.get("completion_date")
            if completion_date is None:
                completion_date = item.get("Completion Date")
            url = item.get("url")
            if url is None:
                url = item.get("URL")
            tags = item.get("tags")
            if tags is None:
                tags = item.get("Tags", [])

            return {
                "title": str(title).strip(),
                "notes": "" if notes is None else str(notes),
                "list": "" if reminder_list is None else str(reminder_list).strip(),
                "priority": _normalize_priority(priority),
                "flagged": _to_bool(flagged),
                "completed": _to_bool(completed),
                "due_date": _to_datetime(due_date),
                "creation_date": _to_datetime(creation_date),
                "modification_date": _to_datetime(modification_date),
                "completion_date": _to_datetime(completion_date),
                "url": None if url is None or str(url).strip() == "" else str(url),
                "tags": _normalize_tags(tags),
            }

        text = str(item).strip()
        return {
            "title": text or "Untitled Reminder",
            "notes": "",
            "list": "",
            "priority": "None",
            "flagged": False,
            "completed": False,
            "due_date": None,
            "creation_date": None,
            "modification_date": None,
            "completion_date": None,
            "url": None,
            "tags": [],
        }

    mock_reminders = [_normalize_reminder_record(item) for item in mock_reminders_raw]

    def _normalize_input_reminders(value: object) -> list[dict[str, Any]]:
        if value is None:
            return mock_reminders
        if isinstance(value, list):
            return [_normalize_reminder_record(item) for item in value]
        if isinstance(value, tuple):
            return [_normalize_reminder_record(item) for item in value]
        if isinstance(value, dict):
            return [_normalize_reminder_record(value)]
        if isinstance(value, str):
            lowered = value.strip().lower()
            if lowered in {"default", "mock_reminders", "all", ""}:
                return mock_reminders
            selected = [
                item for item in mock_reminders
                if item["title"] == value or item["list"] == value
            ]
            if selected:
                return [_normalize_reminder_record(item) for item in selected]
            return [_normalize_reminder_record(value)]
        return [_normalize_reminder_record(value)]

    def _compare_text(actual: str, operator: str, values: list[Any]) -> bool:
        actual_str = actual or ""
        compare_value = "" if not values else str(values[0])

        if operator in {"is", "equals", "=="}:
            return actual_str == compare_value
        if operator in {"is not", "!=", "does not equal"}:
            return actual_str != compare_value
        if operator == "contains":
            return compare_value in actual_str
        if operator == "does not contain":
            return compare_value not in actual_str
        if operator in {"begins with", "starts with"}:
            return actual_str.startswith(compare_value)
        if operator == "ends with":
            return actual_str.endswith(compare_value)
        if operator == "is empty":
            return actual_str == ""
        if operator == "is not empty":
            return actual_str != ""
        raise ValueError(f"Unsupported text operator: {operator}")

    def _compare_bool(actual: bool, operator: str, values: list[Any]) -> bool:
        if operator in {"is true", "true"}:
            return actual is True
        if operator in {"is false", "false"}:
            return actual is False

        if not values:
            raise ValueError(f"Operator '{operator}' requires a comparison value for boolean fields")

        compare_value = _to_bool(values[0])

        if operator in {"is", "equals", "=="}:
            return actual == compare_value
        if operator in {"is not", "!=", "does not equal"}:
            return actual != compare_value

        raise ValueError(f"Unsupported boolean operator: {operator}")

    def _compare_number(actual: float | int | None, operator: str, values: list[Any]) -> bool:
        if actual is None:
            return False
        if not values:
            raise ValueError(f"Operator '{operator}' requires a comparison value")

        try:
            compare_value = float(values[0])
        except (TypeError, ValueError) as exc:
            raise ValueError(f"Invalid numeric comparison value: {values[0]!r}") from exc

        actual_num = float(actual)

        if operator in {"is", "equals", "=="}:
            return actual_num == compare_value
        if operator in {"is not", "!=", "does not equal"}:
            return actual_num != compare_value
        if operator in {"is greater than", ">"}:
            return actual_num > compare_value
        if operator in {"is greater than or equal to", ">="}:
            return actual_num >= compare_value
        if operator in {"is less than", "<"}:
            return actual_num < compare_value
        if operator in {"is less than or equal to", "<="}:
            return actual_num <= compare_value
        raise ValueError(f"Unsupported numeric operator: {operator}")

    def _compare_date(actual: datetime | None, operator: str, values: list[Any]) -> bool:
        if operator == "is empty":
            return actual is None
        if operator == "is not empty":
            return actual is not None

        if actual is None:
            return False
        if not values:
            raise ValueError(f"Operator '{operator}' requires a date comparison value")

        compare_value = _to_datetime(values[0])
        if compare_value is None:
            raise ValueError("Date comparison value cannot be None")

        if operator in {"is", "equals", "=="}:
            return actual == compare_value
        if operator in {"is not", "!=", "does not equal"}:
            return actual != compare_value
        if operator in {"is after", "after", ">"}:
            return actual > compare_value
        if operator in {"is before", "before", "<"}:
            return actual < compare_value
        if operator in {"is on or after", ">="}:
            return actual >= compare_value
        if operator in {"is on or before", "<="}:
            return actual <= compare_value
        raise ValueError(f"Unsupported date operator: {operator}")

    def _compare_list_text(actual: list[str], operator: str, values: list[Any]) -> bool:
        compare_value = "" if not values else str(values[0])
        actual_values = [str(item) for item in actual]

        if operator in {"contains", "is"}:
            return compare_value in actual_values
        if operator in {"does not contain", "is not"}:
            return compare_value not in actual_values
        if operator == "is empty":
            return len(actual_values) == 0
        if operator == "is not empty":
            return len(actual_values) > 0
        raise ValueError(f"Unsupported list-text operator: {operator}")

    def _evaluate_single_rule(reminder_info: dict[str, Any], rule: dict[str, Any]) -> bool:
        property_name = rule.get("Property")
        operator = str(rule.get("Operator", "is")).strip().lower()
        values = rule.get("Values", [])
        if values is None:
            values = []
        if not isinstance(values, list):
            values = [values]

        property_map = {
            "Title": ("text", reminder_info["title"]),
            "Name": ("text", reminder_info["title"]),
            "List": ("text", reminder_info["list"]),
            "Priority": ("text", reminder_info["priority"]),
            "Due Date": ("date", reminder_info["due_date"]),
            "Creation Date": ("date", reminder_info["creation_date"]),
            "Modification Date": ("date", reminder_info["modification_date"]),
            "Last Modified Date": ("date", reminder_info["modification_date"]),
            "Completion Date": ("date", reminder_info["completion_date"]),
            "Completed": ("bool", reminder_info["completed"]),
            "Flagged": ("bool", reminder_info["flagged"]),
            "Notes": ("text", reminder_info["notes"]),
            "URL": ("text", reminder_info["url"] or ""),
            "Tags": ("list_text", reminder_info["tags"]),
            "File Extension": ("text", ""),
            "File Path": ("text", ""),
        }

        if property_name not in property_map:
            raise ValueError(f"Unsupported filter Property: {property_name}")

        value_type, actual_value = property_map[property_name]

        if value_type == "text":
            return _compare_text(str(actual_value or ""), operator, values)
        if value_type == "bool":
            return _compare_bool(bool(actual_value), operator, values)
        if value_type == "number":
            return _compare_number(actual_value, operator, values)
        if value_type == "date":
            return _compare_date(actual_value, operator, values)
        if value_type == "list_text":
            return _compare_list_text(actual_value, operator, values)
        return False

    def _matches_filter(reminder_info: dict[str, Any], filter_dict: dict | None) -> bool:
        if not filter_dict:
            return True

        if "Property" in filter_dict:
            return _evaluate_single_rule(reminder_info, filter_dict)

        rules = filter_dict.get("Rules") or filter_dict.get("Filters") or filter_dict.get("items") or []
        if not isinstance(rules, list):
            raise ValueError("WFContentItemFilter rules must be a list when using grouped filters")

        mode = str(filter_dict.get("Mode", filter_dict.get("FilterType", "and"))).strip().lower()
        if mode in {"all", "and"}:
            return all(_evaluate_single_rule(reminder_info, rule) for rule in rules)
        if mode in {"any", "or"}:
            return any(_evaluate_single_rule(reminder_info, rule) for rule in rules)
        raise ValueError(f"Unsupported filter combination mode: {mode}")

    def _default_sort_order(sort_property: str) -> str | None:
        if sort_property in {"Title", "List", "Name"}:
            return "A to Z"
        if sort_property in {"Due Date", "Creation Date", "Modification Date", "Completion Date", "Last Modified Date"}:
            return "Latest First"
        if sort_property == "Priority":
            return "Descending"
        if sort_property == "Random":
            return None
        return "A to Z"

    reminder_infos = _normalize_input_reminders(WFContentItemInputParameter)
    filtered = [item for item in reminder_infos if _matches_filter(item, WFContentItemFilter)]

    if WFContentItemSortProperty == "Random":
        import random
        random.shuffle(filtered)
    else:
        effective_sort_order = WFContentItemSortOrder or _default_sort_order(WFContentItemSortProperty)

        def _sort_key(reminder_info: dict[str, Any]) -> Any:
            if WFContentItemSortProperty in {"Title", "Name"}:
                return (reminder_info["title"] or "").lower()
            if WFContentItemSortProperty == "List":
                return (reminder_info["list"] or "").lower()
            if WFContentItemSortProperty == "Priority":
                return _priority_rank(reminder_info["priority"])
            if WFContentItemSortProperty == "Due Date":
                return reminder_info["due_date"] or datetime.min
            if WFContentItemSortProperty == "Creation Date":
                return reminder_info["creation_date"] or datetime.min
            if WFContentItemSortProperty in {"Modification Date", "Last Modified Date"}:
                return reminder_info["modification_date"] or datetime.min
            if WFContentItemSortProperty == "Completion Date":
                return reminder_info["completion_date"] or datetime.min
            if WFContentItemSortProperty == "File Extension":
                return ""
            if WFContentItemSortProperty == "File Path":
                return ""
            return (reminder_info["title"] or "").lower()

        reverse = effective_sort_order in {"Latest First", "Z to A", "Descending"}
        filtered = sorted(filtered, key=_sort_key, reverse=reverse)

    if WFContentItemLimitEnabled:
        try:
            limit_number = int(WFContentItemLimitNumber)
        except (TypeError, ValueError) as exc:
            raise ValueError("WFContentItemLimitNumber must be an integer or integer-like value") from exc
        if limit_number < 0:
            raise ValueError("WFContentItemLimitNumber must be >= 0")
        filtered = filtered[:limit_number]

    output = [
        {
            "title": item["title"],
            "Title": item["title"],
            "notes": item["notes"],
            "list": item["list"],
            "priority": item["priority"],
            "flagged": item["flagged"],
            "completed": item["completed"],
            "due_date": _datetime_to_iso(item["due_date"]),
            "Due Date": _datetime_to_iso(item["due_date"]),
            "creation_date": _datetime_to_iso(item["creation_date"]),
            "modification_date": _datetime_to_iso(item["modification_date"]),
            "completion_date": _datetime_to_iso(item["completion_date"]),
            "url": item["url"],
            "tags": list(item["tags"]),
            "File Size": item["title"],
        }
        for item in filtered
    ]

    return output, "<none>"
