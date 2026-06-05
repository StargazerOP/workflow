def is_workflow_actions_text_match_getgroup(
    matches: object,
    WFGetGroupType: str = "Group At Index",
    WFGroupIndex: int | str | object = 1,
) -> tuple[object, str]:
    """
    Get capture group(s) from regex match results.

    This action extracts either:
    - one capture group at a 1-based index, or
    - all capture groups
    """
    valid_group_types = {"Group At Index", "All Groups"}
    if WFGetGroupType not in valid_group_types:
        raise ValueError(f"Invalid WFGetGroupType: {WFGetGroupType}")

    def _normalize_group_index(value: object) -> int:
        if isinstance(value, bool):
            raise ValueError("WFGroupIndex must be an integer starting from 1, not a boolean")
        try:
            index = int(value)
        except (TypeError, ValueError):
            raise ValueError("WFGroupIndex must be an integer starting from 1") from None
        if index < 1:
            raise ValueError("WFGroupIndex must be >= 1")
        return index

    def _extract_groups(source: object) -> list[object]:
        if source is None:
            return []

        if hasattr(source, "groups") and callable(getattr(source, "groups")):
            try:
                return list(source.groups())
            except Exception:
                pass

        if isinstance(source, dict):
            if "groups" in source and isinstance(source["groups"], (list, tuple)):
                return list(source["groups"])
            if "captures" in source and isinstance(source["captures"], (list, tuple)):
                return list(source["captures"])
            if "matches" in source and isinstance(source["matches"], (list, tuple)):
                return list(source["matches"])
            return list(source.values())

        if isinstance(source, list):
            if source and isinstance(source[0], dict) and "groups" in source[0]:
                return list(source[0].get("groups", []))
            return list(source)

        if isinstance(source, tuple):
            return list(source)

        if isinstance(source, str):
            return [source]

        return [source]

    groups = _extract_groups(matches)

    if WFGetGroupType == "All Groups":
        output = ["" if group is None else str(group) for group in groups]
        return output, "<none>"

    group_index = _normalize_group_index(WFGroupIndex)
    zero_based_index = group_index - 1

    if zero_based_index >= len(groups):
        output = ""
    else:
        selected_group = groups[zero_based_index]
        output = "" if selected_group is None else str(selected_group)

    return output, "<none>"
