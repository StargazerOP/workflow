from datetime import datetime
from typing import Any


def is_workflow_actions_filter_files(
    WFContentItemInputParameter: object = None,
    WFContentItemSortProperty: str = "Name",
    WFContentItemFilter: dict | None = None,
    WFContentItemSortOrder: str | None = None,
    WFContentItemLimitEnabled: bool = False,
    WFContentItemLimitNumber: object = 5,
) -> tuple[object, str]:
    """
    Filter mock file records by conditions, sort them, and optionally limit the result.

    This implementation uses an internal mock file database instead of the real file system.
    Expected output is a Python list of matched file dictionaries.

    Returns:
        output: list[dict]
        phone_state: "<none>"
    """

    mock_files_raw: list[dict[str, Any]] = [
        {"name": "AnnualReport", "file_extension": "pdf", "file_path": "/mock/work/AnnualReport.pdf", "file_size": 1048576, "creation_date": "2024-01-10T08:00:00", "last_modified_date": "2024-02-05T14:20:00"},
        {"name": "MeetingNotes", "file_extension": "txt", "file_path": "/mock/work/MeetingNotes.txt", "file_size": 4096, "creation_date": "2024-03-02T09:15:00", "last_modified_date": "2024-03-02T09:45:00"},
        {"name": "ProjectPlan", "file_extension": "docx", "file_path": "/mock/work/ProjectPlan.docx", "file_size": 256000, "creation_date": "2024-01-22T11:30:00", "last_modified_date": "2024-02-18T16:10:00"},
        {"name": "Budget2024", "file_extension": "xlsx", "file_path": "/mock/finance/Budget2024.xlsx", "file_size": 88064, "creation_date": "2024-01-05T07:45:00", "last_modified_date": "2024-03-12T10:00:00"},
        {"name": "ClientList", "file_extension": "csv", "file_path": "/mock/finance/ClientList.csv", "file_size": 16384, "creation_date": "2023-12-28T13:00:00", "last_modified_date": "2024-01-03T08:40:00"},
        {"name": "VacationPhoto", "file_extension": "jpg", "file_path": "/mock/photos/VacationPhoto.jpg", "file_size": 3145728, "creation_date": "2023-08-16T17:20:00", "last_modified_date": "2023-08-16T17:20:00"},
        {"name": "TeamPortrait", "file_extension": "png", "file_path": "/mock/photos/TeamPortrait.png", "file_size": 2097152, "creation_date": "2024-02-01T12:00:00", "last_modified_date": "2024-02-01T12:05:00"},
        {"name": "LogoDraft", "file_extension": "svg", "file_path": "/mock/design/LogoDraft.svg", "file_size": 24576, "creation_date": "2024-01-18T15:10:00", "last_modified_date": "2024-01-19T09:25:00"},
        {"name": "InvoiceMarch", "file_extension": "pdf", "file_path": "/mock/finance/InvoiceMarch.pdf", "file_size": 54272, "creation_date": "2024-03-05T08:30:00", "last_modified_date": "2024-03-05T08:35:00"},
        {"name": "ArchiveBackup", "file_extension": "zip", "file_path": "/mock/archive/ArchiveBackup.zip", "file_size": 15728640, "creation_date": "2024-02-28T23:00:00", "last_modified_date": "2024-02-28T23:10:00"},
        {"name": "Readme", "file_extension": "md", "file_path": "/mock/dev/Readme.md", "file_size": 3072, "creation_date": "2023-11-15T10:10:00", "last_modified_date": "2024-03-01T11:11:00"},
        {"name": "ScriptRunner", "file_extension": "py", "file_path": "/mock/dev/ScriptRunner.py", "file_size": 12288, "creation_date": "2024-02-14T18:30:00", "last_modified_date": "2024-03-14T09:00:00"},
        {"name": "AppDemo", "file_extension": "mp4", "file_path": "/mock/media/AppDemo.mp4", "file_size": 52428800, "creation_date": "2024-01-30T20:00:00", "last_modified_date": "2024-02-02T08:00:00"},
        {"name": "ThemeSong", "file_extension": "mp3", "file_path": "/mock/media/ThemeSong.mp3", "file_size": 7340032, "creation_date": "2023-10-01T06:30:00", "last_modified_date": "2023-10-01T06:30:00"},
        {"name": "ServerLog", "file_extension": "log", "file_path": "/mock/system/ServerLog.log", "file_size": 1044480, "creation_date": "2024-03-10T00:00:00", "last_modified_date": "2024-03-15T23:59:00"},
        {"name": "UserGuide", "file_extension": "pdf", "file_path": "/mock/docs/UserGuide.pdf", "file_size": 786432, "creation_date": "2023-09-09T09:09:00", "last_modified_date": "2024-01-20T10:10:00"},
        {"name": "ProductSheet", "file_extension": "csv", "file_path": "/mock/docs/ProductSheet.csv", "file_size": 28672, "creation_date": "2024-02-07T14:00:00", "last_modified_date": "2024-02-07T14:05:00"},
        {"name": "DesignMockup", "file_extension": "png", "file_path": "/mock/design/DesignMockup.png", "file_size": 4194304, "creation_date": "2024-03-08T13:20:00", "last_modified_date": "2024-03-09T09:40:00"},
        {"name": "NotesArchive", "file_extension": "txt", "file_path": "/mock/archive/NotesArchive.txt", "file_size": 8192, "creation_date": "2023-07-21T16:45:00", "last_modified_date": "2023-12-01T08:00:00"},
        {"name": "PresentationFinal", "file_extension": "pptx", "file_path": "/mock/work/PresentationFinal.pptx", "file_size": 6291456, "creation_date": "2024-02-25T10:00:00", "last_modified_date": "2024-03-11T17:30:00"},
    ]

    valid_sort_properties = {"File Size", "File Extension", "Creation Date", "File Path", "Last Modified Date", "Name", "Random"}
    valid_sort_orders = {"A to Z", "Z to A", "Newest First", "Oldest First", "Smallest First", "Biggest First"}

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

    def _normalize_file_record(item: Any) -> Any:
        if isinstance(item, dict):
            file_like_keys = {"name", "file_extension", "file_path", "file_size", "creation_date", "last_modified_date"}
            if not any(key in item for key in file_like_keys):
                return item

            normalized = {
                "name": str(item.get("name", "")).strip(),
                "file_extension": str(item.get("file_extension", "")).strip(),
                "file_path": str(item.get("file_path", "")).strip(),
                "file_size": int(item.get("file_size", 0) or 0),
                "creation_date": _to_datetime(item.get("creation_date")),
                "last_modified_date": _to_datetime(item.get("last_modified_date")),
            }

            if not normalized["name"] and normalized["file_path"]:
                filename = normalized["file_path"].replace("\\", "/").rsplit("/", 1)[-1]
                normalized["name"] = filename.rsplit(".", 1)[0] if "." in filename else filename

            if not normalized["file_extension"] and normalized["file_path"]:
                filename = normalized["file_path"].replace("\\", "/").rsplit("/", 1)[-1]
                normalized["file_extension"] = filename.rsplit(".", 1)[-1] if "." in filename and not filename.startswith(".") else ""

            if not normalized["name"]:
                normalized["name"] = "unknown"
            return normalized

        item_str = str(item).strip()
        normalized_path = item_str.replace("\\", "/")
        filename = normalized_path.rsplit("/", 1)[-1] if normalized_path else ""
        extension = filename.rsplit(".", 1)[-1].strip() if "." in filename and not filename.startswith(".") else ""
        return {
            "name": filename,
            "file_extension": extension,
            "file_path": item_str or "unknown",
            "file_size": "unknown",
            "creation_date": None,
            "last_modified_date": None,
        }

    mock_files = [_normalize_file_record(item) for item in mock_files_raw]

    def _normalize_input_files(value: object) -> list[Any]:
        if value is None:
            return []
        if isinstance(value, list):
            return [_normalize_file_record(item) for item in value]
        if isinstance(value, tuple):
            return [_normalize_file_record(item) for item in value]
        if isinstance(value, dict):
            return [_normalize_file_record(value)]
        if isinstance(value, str):
            lowered = value.strip().lower()
            if lowered in {"default", "mock_files", "all", ""}:
                return mock_files
            selected = [item for item in mock_files if isinstance(item, dict) and item.get("file_path") == value or isinstance(item, dict) and item.get("name") == value]
            if selected:
                return [_normalize_file_record(item) for item in selected]
            return [_normalize_file_record(value)]
        return [_normalize_file_record(value)]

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

    def _compare_number(actual: float | int | None, operator: str, values: list[Any]) -> bool:
        if actual is None:
            return False
        if not values:
            if operator == "is empty":
                return False
            if operator == "is not empty":
                return True
            raise ValueError(f"Operator '{operator}' requires a comparison value")
        compare_value = float(values[0])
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
        if actual is None:
            return False
        if not values:
            raise ValueError(f"Operator '{operator}' requires a date comparison value")
        compare_value = _to_datetime(values[0])
        if compare_value is None:
            raise ValueError("Date comparison value cannot be None")
        if operator in {"is", "equals", "=="}:
            return actual == compare_value
        if operator in {"is after", "after", ">"}:
            return actual > compare_value
        if operator in {"is before", "before", "<"}:
            return actual < compare_value
        if operator in {"is on or after", ">="}:
            return actual >= compare_value
        if operator in {"is on or before", "<="}:
            return actual <= compare_value
        raise ValueError(f"Unsupported date operator: {operator}")

    def _evaluate_single_rule(file_info: dict[str, Any], rule: dict[str, Any]) -> bool:
        property_name = rule.get("Property")
        operator = str(rule.get("Operator", "is")).strip().lower()
        values = rule.get("Values", [])
        if values is None:
            values = []
        if not isinstance(values, list):
            values = [values]

        property_map = {
            "Name": ("text", file_info["name"]),
            "File Extension": ("text", file_info["file_extension"]),
            "File Path": ("text", file_info["file_path"]),
            "File Size": ("number", file_info["file_size"]),
            "Creation Date": ("date", file_info["creation_date"]),
            "Last Modified Date": ("date", file_info["last_modified_date"]),
        }
        if property_name not in property_map:
            raise ValueError(f"Unsupported filter Property: {property_name}")

        value_type, actual_value = property_map[property_name]
        if value_type == "text":
            return _compare_text(str(actual_value or ""), operator, values)
        if value_type == "number":
            return _compare_number(actual_value, operator, values)
        if value_type == "date":
            return _compare_date(actual_value, operator, values)
        return False

    def _matches_filter(file_info: Any, filter_dict: dict | None) -> bool:
        if not filter_dict:
            return True
        if not isinstance(file_info, dict) or "name" not in file_info or "file_path" not in file_info:
            return True
        if "Property" in filter_dict:
            return _evaluate_single_rule(file_info, filter_dict)
        rules = filter_dict.get("Rules") or filter_dict.get("Filters") or filter_dict.get("items") or []
        if not isinstance(rules, list):
            raise ValueError("WFContentItemFilter rules must be a list when using grouped filters")
        mode = str(filter_dict.get("Mode", filter_dict.get("FilterType", "and"))).strip().lower()
        if mode in {"all", "and"}:
            return all(_evaluate_single_rule(file_info, rule) for rule in rules)
        if mode in {"any", "or"}:
            return any(_evaluate_single_rule(file_info, rule) for rule in rules)
        raise ValueError(f"Unsupported filter combination mode: {mode}")

    def _default_sort_order(sort_property: str) -> str | None:
        if sort_property in {"Name", "File Path", "File Extension"}:
            return "A to Z"
        if sort_property in {"Creation Date", "Last Modified Date"}:
            return "Newest First"
        if sort_property == "File Size":
            return "Smallest First"
        if sort_property == "Random":
            return None
        return "A to Z"

    file_infos = _normalize_input_files(WFContentItemInputParameter)
    filtered = [file_info for file_info in file_infos if _matches_filter(file_info, WFContentItemFilter)]

    if WFContentItemSortProperty == "Random":
        # Keep mock runtime deterministic so repeated verification does not drift.
        filtered = sorted(
            filtered,
            key=lambda file_info: (
                str(file_info.get("name", "")).lower(),
                str(file_info.get("file_path", "")).lower(),
            ) if isinstance(file_info, dict) else str(file_info).lower(),
        )
    else:
        effective_sort_order = WFContentItemSortOrder or _default_sort_order(WFContentItemSortProperty)

        def _sort_key(file_info: Any) -> Any:
            if not isinstance(file_info, dict) or "name" not in file_info or "file_path" not in file_info:
                return str(file_info)
            if WFContentItemSortProperty == "File Size":
                return file_info["file_size"]
            if WFContentItemSortProperty == "File Extension":
                return (file_info["file_extension"] or "").lower()
            if WFContentItemSortProperty == "Creation Date":
                return file_info["creation_date"] or datetime.min
            if WFContentItemSortProperty == "File Path":
                return (file_info["file_path"] or "").lower()
            if WFContentItemSortProperty == "Last Modified Date":
                return file_info["last_modified_date"] or datetime.min
            return (file_info["name"] or "").lower()

        reverse = effective_sort_order in {"Z to A", "Newest First", "Biggest First"}
        filtered = sorted(filtered, key=_sort_key, reverse=reverse)

    if WFContentItemLimitEnabled:
        limit_number = int(WFContentItemLimitNumber)
        if limit_number < 0:
            raise ValueError("WFContentItemLimitNumber must be >= 0")
        filtered = filtered[:limit_number]

    output = [
        {
            "name": item["name"],
            "file_extension": item["file_extension"],
            "file_path": item["file_path"],
            "file_size": item["file_size"],
            "creation_date": _datetime_to_iso(item["creation_date"]),
            "last_modified_date": _datetime_to_iso(item["last_modified_date"]),
        }
        if isinstance(item, dict) and "name" in item and "file_path" in item
        else item
        for item in filtered
    ]

    return output, "<none>"
