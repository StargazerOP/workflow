def is_workflow_actions_openin(
    WFInput: object,
    WFOpenInAskWhenRun: bool = True,
    WFSelectedApp: dict | object = "default",
) -> tuple[object, str]:
    """
    Open the input file in a specified app, or show the system Open In menu.

    This action represents a phone/system operation and cannot be directly executed
    in standard Python. It validates inputs and returns a phone action description.

    Returns:
        output: "<none>"
        phone_state: a phone action string describing the open-file request
    """
    if not isinstance(WFOpenInAskWhenRun, bool):
        raise TypeError("WFOpenInAskWhenRun must be a bool.")

    if WFInput is None:
        raise ValueError("WFInput is required and cannot be None.")

    def _describe_file_input(file_input: object) -> str:
        if isinstance(file_input, str):
            file_text = file_input.strip()
            if not file_text:
                raise ValueError("WFInput cannot be an empty string.")
            return file_text
        if isinstance(file_input, dict):
            if not file_input:
                raise ValueError("WFInput dictionary cannot be empty.")
            for key in ("path", "file_path", "name", "filename", "url"):
                value = file_input.get(key)
                if isinstance(value, str) and value.strip():
                    return value.strip()
            return "the provided file"
        return str(file_input)

    def _describe_app(app_value: object) -> str:
        if isinstance(app_value, dict):
            for key in ("name", "app_name", "bundle_display_name", "bundle_name", "id", "bundle_id"):
                value = app_value.get(key)
                if isinstance(value, str) and value.strip():
                    return value.strip()
            return "the specified app"
        if isinstance(app_value, str):
            app_text = app_value.strip()
            if not app_text or app_text.lower() in {"default", "ask"}:
                return "the selected app"
            return app_text
        return str(app_value)

    file_description = _describe_file_input(WFInput)

    if WFOpenInAskWhenRun:
        phone_state = f"[phone action] Show the Open In menu for file '{file_description}'."
    else:
        app_description = _describe_app(WFSelectedApp)
        phone_state = f"[phone action] Open file '{file_description}' in {app_description}."

    output = "<none>"
    return output, phone_state