def is_workflow_actions_documentpicker_save(
    WFInput: object,
    WFAskWhereToSave: bool = True,
    WFFolder: object | None = None,
    WFFileDestinationPath: str | object | None = None,
    WFSaveFileOverwrite: bool = False,
) -> tuple[object, str]:
    """
    Save an input file to a destination folder or subpath.

    This action is best modeled as a phone/system file-save operation rather than a
    directly executable Python filesystem write, because Shortcut-style inputs may be
    opaque file objects or references to previous action outputs.

    Returns:
        output: the saved file reference (modeled as the original input object)
        phone_state: a phone action description, or "<none>"
    """
    if WFInput is None:
        raise ValueError("WFInput is required.")

    if not isinstance(WFAskWhereToSave, bool):
        raise TypeError("WFAskWhereToSave must be a bool.")

    if not isinstance(WFSaveFileOverwrite, bool):
        raise TypeError("WFSaveFileOverwrite must be a bool.")

    if not WFAskWhereToSave and WFFolder is None and WFFileDestinationPath is None:
        WFFileDestinationPath = "mock_saved_file"

    if WFFileDestinationPath is not None and not isinstance(WFFileDestinationPath, (str, int, float, bool)):
        try:
            WFFileDestinationPath = str(WFFileDestinationPath)
        except Exception as exc:
            raise TypeError("WFFileDestinationPath must be string-like.") from exc

    if isinstance(WFFileDestinationPath, str) and WFFileDestinationPath.strip() == "":
        raise ValueError("WFFileDestinationPath cannot be empty if provided.")

    if WFAskWhereToSave:
        overwrite_text = "overwrite existing files if needed" if WFSaveFileOverwrite else "do not overwrite existing files"
        phone_state = (
            "[phone action] Prompt the user to choose where to save the input file, "
            f"and {overwrite_text}."
        )
    else:
        destination_parts = []
        if WFFolder is not None:
            destination_parts.append(f"folder={WFFolder}")
        if WFFileDestinationPath is not None:
            destination_parts.append(f"subpath={WFFileDestinationPath}")

        destination_text = ", ".join(destination_parts) if destination_parts else "the specified destination"
        overwrite_text = "overwriting any existing file" if WFSaveFileOverwrite else "without overwriting any existing file"
        phone_state = (
            "[phone action] Save the input file to "
            f"{destination_text}, {overwrite_text}."
        )

    output = WFInput
    return output, phone_state
