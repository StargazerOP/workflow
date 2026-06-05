def is_workflow_actions_file_createfolder(
    WFFilePath: str,
    WFFolder: object | None = None,
) -> tuple[object, str]:
    """
    Simulate creating a folder at the specified path.

    This action represents a file-system operation in a mobile workflow context.
    It validates and normalizes the input, returns the created folder as a string
    path-like output, and describes the state change as a phone action without
    actually creating anything on the host machine.

    Returns:
        output: the created folder path as a string
        phone_state: English phone action description
    """
    import os
    from pathlib import PurePath

    if WFFilePath is None:
        raise ValueError("WFFilePath is required.")

    if not isinstance(WFFilePath, str):
        WFFilePath = str(WFFilePath)

    folder_path_text = WFFilePath.strip()
    if not folder_path_text:
        raise ValueError("WFFilePath cannot be empty.")

    def _extract_base_path(folder_value: object) -> str | None:
        """
        Best-effort extraction of a base path from WFFolder.
        Supports:
        - string / Path-like values
        - common file location dictionaries
        """
        if folder_value is None:
            return None

        if isinstance(folder_value, (str, os.PathLike)):
            base_text = os.fspath(folder_value).strip()
            return base_text or None

        if isinstance(folder_value, dict):
            candidate_keys = (
                "path",
                "Path",
                "file_path",
                "filePath",
                "WFFilePath",
                "base_path",
                "basePath",
                "root_path",
                "rootPath",
            )
            for key in candidate_keys:
                value = folder_value.get(key)
                if isinstance(value, (str, os.PathLike)):
                    base_text = os.fspath(value).strip()
                    if base_text:
                        return base_text

            for value in folder_value.values():
                if isinstance(value, dict):
                    nested_path = _extract_base_path(value)
                    if nested_path:
                        return nested_path

        return None

    base_path = _extract_base_path(WFFolder)

    if base_path:
        normalized_output = str(PurePath(base_path) / folder_path_text)
        phone_state = f"[phone action] Create a folder at {normalized_output}."
    else:
        normalized_output = str(PurePath(folder_path_text))
        phone_state = f"[phone action] Create a folder at {normalized_output}."

    output = normalized_output
    return output, phone_state