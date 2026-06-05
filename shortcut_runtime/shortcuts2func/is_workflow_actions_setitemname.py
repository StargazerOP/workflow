def is_workflow_actions_setitemname(
    WFInput: object,
    WFName: object,
    WFDontIncludeFileExtension: bool = False,
) -> tuple[object, str]:
    """
    Set the name of the input item.
    """
    from pathlib import Path
    import os

    if WFInput is None:
        raise ValueError("WFInput is required.")
    if WFName is None:
        raise ValueError("WFName is required.")
    if not isinstance(WFDontIncludeFileExtension, bool):
        raise ValueError("WFDontIncludeFileExtension must be a bool.")

    new_name = str(WFName).strip()
    if not new_name:
        raise ValueError("WFName must not be empty.")

    def build_final_name(original_name: str | None, desired_name: str, drop_extension: bool) -> str:
        original_suffix = Path(original_name).suffix if original_name else ""
        if drop_extension:
            return Path(desired_name).stem if Path(desired_name).suffix else desired_name
        if Path(desired_name).suffix:
            return Path(desired_name).name
        return f"{desired_name}{original_suffix}" if original_suffix else desired_name

    input_text = str(WFInput)

    if isinstance(WFInput, (str, Path)) and "BEGIN:VCARD" not in input_text and "\n" not in input_text:
        input_path = Path(WFInput)
        original_name = input_path.name if input_path.name else str(WFInput)
        final_name = build_final_name(original_name, new_name, WFDontIncludeFileExtension)

        if input_path.name:
            renamed_path = input_path.with_name(final_name)
            if input_path.exists():
                renamed_path.parent.mkdir(parents=True, exist_ok=True)
                os.replace(str(input_path), str(renamed_path))
            output = str(renamed_path)
            phone_state = f"[phone action] Changed the name of the '{WFInput}' to '{final_name}'."
            return output, phone_state

    if isinstance(WFInput, dict):
        renamed_item = dict(WFInput)
        original_name = None
        if "name" in renamed_item and renamed_item["name"] is not None:
            original_name = str(renamed_item["name"])
        elif "path" in renamed_item and renamed_item["path"] is not None:
            original_name = Path(str(renamed_item["path"])).name

        final_name = build_final_name(original_name, new_name, WFDontIncludeFileExtension)
        renamed_item["name"] = final_name
        renamed_item["Name"] = final_name

        if isinstance(renamed_item.get("path"), str) and renamed_item["path"]:
            old_path = Path(renamed_item["path"])
            renamed_item["path"] = str(old_path.with_name(final_name))
            renamed_item["file_path"] = renamed_item["path"]

        output = renamed_item
        phone_state = f"[phone action] Changed the name of the '{WFInput}' to '{final_name}'."
        return output, phone_state

    for attr_name in ("name", "filename", "Name"):
        if hasattr(WFInput, attr_name):
            original_value = getattr(WFInput, attr_name)
            original_name = str(original_value) if original_value is not None else None
            final_name = build_final_name(original_name, new_name, WFDontIncludeFileExtension)
            try:
                setattr(WFInput, attr_name, final_name)
                output = WFInput
                phone_state = f"[phone action] Changed the name of the '{WFInput}' to '{final_name}'."
                return output, phone_state
            except Exception:
                break

    final_name = build_final_name(None, new_name, WFDontIncludeFileExtension)
    output = {
        "value": WFInput,
        "name": final_name,
        "Name": final_name,
    }
    phone_state = f"[phone action] Changed the name of '{WFInput}' to '{final_name}'."
    return output, phone_state
