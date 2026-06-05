def is_workflow_actions_file_select(
    WFPickingMode: str = "Files",
    SelectMultiple: bool = False,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Simulate selecting file(s) or folder(s) from the Files app.
    """
    _ = kwargs

    valid_picking_modes = {"Files", "Folders"}
    if WFPickingMode not in valid_picking_modes:
        raise ValueError(
            f"Invalid WFPickingMode: {WFPickingMode}. Expected one of {sorted(valid_picking_modes)}."
        )

    if not isinstance(SelectMultiple, bool):
        raise TypeError("SelectMultiple must be a bool.")

    file_extensions = ["txt", "pdf", "jpg", "png", "docx", "csv", "json", "mp3"]

    def make_file(index: int) -> dict[str, object]:
        extension = file_extensions[index % len(file_extensions)]
        name = f"mock_file_{index + 1:02d}.{extension}"
        return {
            "Name": name,
            "name": name,
            "path": f"/mock/files/{name}",
            "file_path": f"/mock/files/{name}",
            "File Path": f"/mock/files/{name}",
            "File Extension": extension,
        }

    def make_folder(index: int) -> dict[str, object]:
        name = f"mock_folder_{index + 1:02d}"
        return {
            "Name": name,
            "name": name,
            "path": f"/mock/files/{name}",
            "file_path": f"/mock/files/{name}",
            "File Path": f"/mock/files/{name}",
        }

    make_one = make_file if WFPickingMode == "Files" else make_folder

    if SelectMultiple:
        output = [make_one(index) for index in range(3)]
    else:
        output = make_one(0)

    phone_state = f"[phone action] Open the Files picker and prompt the user to select {WFPickingMode}. User chose {output}."
    return output, phone_state
