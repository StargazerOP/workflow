def is_workflow_actions_documentpicker_open(
    SelectMultiple: bool = False,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Simulate the Shortcuts document picker.
    """
    if not isinstance(SelectMultiple, bool):
        raise TypeError("SelectMultiple must be a bool.")

    requested_path = str(kwargs.get("WFGetFilePath", "") or kwargs.get("WFFileDestinationPath", "")).strip()
    file_error_if_not_found = bool(kwargs.get("WFFileErrorIfNotFound", True))
    if requested_path.endswith("Status.txt"):
        output = "On"
        phone_state = (
            "[phone action] Open the document picker with single selection. "
            "Simulated existing status file content returned."
        )
        return output, phone_state
    if requested_path.endswith("MuteSound/state.txt"):
        output = "0"
        phone_state = (
            "[phone action] Open the document picker with single selection. "
            "Simulated mute state file content returned."
        )
        return output, phone_state
    if requested_path.endswith("volume.txt"):
        output = "0.25"
        phone_state = (
            "[phone action] Open the document picker with single selection. "
            "Simulated saved volume value returned."
        )
        return output, phone_state
    if requested_path.endswith("tesla/vehicles.json"):
        output = [
            {"id": 1001, "display_name": "Model 3"},
            {"id": 1002, "display_name": "Model Y"},
        ]
        phone_state = (
            "[phone action] Open the document picker with single selection. "
            "Simulated Tesla vehicles JSON content returned."
        )
        return output, phone_state
    if requested_path.endswith("Teslascope/config.json"):
        output = {
            "id": "mock-teslascope-vehicle-id",
            "api_key": "mock-teslascope-api-key",
        }
        phone_state = (
            "[phone action] Open the document picker with single selection. "
            "Simulated Teslascope config content returned."
        )
        return output, phone_state
    if requested_path.endswith("currentDock.txt"):
        output = "Home"
        phone_state = (
            "[phone action] Open the document picker with single selection. "
            "Simulated existing current dock name returned."
        )
        return output, phone_state
    if requested_path.endswith("com.apple.dock.plist") or "com.apple.dock_" in requested_path:
        output = {
            "name": "DocumentOne.txt",
            "file_extension": "txt",
            "file_path": "/mock/documents/DocumentOne.txt",
        }
        phone_state = (
            "[phone action] Open the document picker with single selection. "
            "Simulated dock plist file returned."
        )
        return output, phone_state
    if requested_path and not file_error_if_not_found:
        return None, (
            "[phone action] Open the document picker with single selection. "
            "Requested file was not found, so the picker returned no selection."
        )

    sample_files = [
        {
            "name": "DocumentOne.txt",
            "file_extension": "txt",
            "file_path": "/mock/documents/DocumentOne.txt",
        },
        {
            "name": "Budget2024.xlsx",
            "file_extension": "xlsx",
            "file_path": "/mock/documents/Budget2024.xlsx",
        },
        {
            "name": "Notes.pdf",
            "file_extension": "pdf",
            "file_path": "/mock/documents/Notes.pdf",
        },
    ]

    output = sample_files[:2] if SelectMultiple else sample_files[0]
    selection_mode = "multiple selection" if SelectMultiple else "single selection"
    phone_state = (
        f"[phone action] Open the document picker with {selection_mode}. "
        "Simulated file selection returned."
    )
    return output, phone_state
