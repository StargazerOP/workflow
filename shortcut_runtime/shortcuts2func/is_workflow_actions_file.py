def is_workflow_actions_file(
    WFFile: object | None = None,
) -> tuple[object, str]:
    """
    Return the specified file or folder as output.

    This action represents Shortcuts' File action, which passes through a chosen
    file or folder. The input may be:
    - a fixed file-location dictionary
    - a previous action's output
    - a variable
    - a runtime-provided value

    Returns:
        output: the provided file/folder reference
        phone_state: "<none>"
    """
    if WFFile is None:
        WFFile = {
            "name": "Mock Folder",
            "path": "/mock/documents",
            "file_extension": "",
        }

    output = WFFile
    phone_state = "<none>"
    return output, phone_state
