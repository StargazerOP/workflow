def is_workflow_actions_makezip(
    WFArchiveFormat: str = "zip",
    WFInput: object = None,
    WFZIPName: str | None = None,
) -> tuple[object, str]:
    """
    Simulate creating an archive from input files and return the archive file name.
    """
    valid_formats = {"zip", "tar.gz", "tar.bz2", "tar.xz", "tar", "gz", "cpio", "iso"}
    if WFArchiveFormat not in valid_formats:
        raise ValueError(
            f"Invalid WFArchiveFormat: {WFArchiveFormat}. Must be one of {sorted(valid_formats)}"
        )

    archive_base_name = str(WFZIPName).strip() if WFZIPName is not None else "Archive"
    archive_base_name = archive_base_name or "Archive"

    extension_map = {
        "zip": ".zip",
        "tar.gz": ".tar.gz",
        "tar.bz2": ".tar.bz2",
        "tar.xz": ".tar.xz",
        "tar": ".tar",
        "gz": ".gz",
        "cpio": ".cpio",
        "iso": ".iso",
    }
    expected_extension = extension_map[WFArchiveFormat]
    output = archive_base_name if archive_base_name.lower().endswith(expected_extension) else f"{archive_base_name}{expected_extension}"
    return output, "<none>"
