from __future__ import annotations

import inspect
import mimetypes
from datetime import datetime
from pathlib import Path
from typing import Any


def _find_fallback_media() -> object | None:
    frame = inspect.currentframe()
    try:
        current = frame.f_back if frame is not None else None
        while current is not None:
            for candidate_name in ("photo", "converted_image", "image", "WFVariable", "wfcontentitempropertyname"):
                if candidate_name in current.f_locals:
                    return current.f_locals[candidate_name]
            current = current.f_back
    finally:
        del frame
    return None


def is_workflow_actions_properties_images(
    WFContentItemPropertyName: str,
    WFInput: object = None,
) -> tuple[object, str]:
    """
    Get a specified property from an input image or video item.
    """
    property_aliases = {
        "Is a screenshot": "Is a Screenshot",
        "Is a screen recording": "Is a Screen Recording",
        "Is Favourite": "Is Favorite",
        "Is Hidden": "Is Hidden",
        "Last modified Date": "Last Modified Date",
    }
    WFContentItemPropertyName = property_aliases.get(WFContentItemPropertyName, WFContentItemPropertyName)

    valid_properties = {
        "Album",
        "Width",
        "Height",
        "Date Taken",
        "Media Type",
        "Photo Type",
        "Is a Screenshot",
        "Is a Screen Recording",
        "Location",
        "Duration",
        "Frame Rate",
        "Orientation",
        "Camera Make",
        "Camera Model",
        "Metadata Dictionary",
        "Is Favorite",
        "Is Hidden",
        "File Size",
        "File Extension",
        "Creation Date",
        "File Path",
        "Last Modified Date",
        "Name",
    }
    if WFContentItemPropertyName not in valid_properties:
        raise ValueError(f"Invalid WFContentItemPropertyName: {WFContentItemPropertyName}")

    if WFInput is None:
        WFInput = _find_fallback_media()

    def _normalize_path(value: object) -> Path | None:
        if isinstance(value, Path):
            return value
        if isinstance(value, str) and value.strip():
            return Path(value)
        if isinstance(value, dict):
            for key in ("file_path", "path", "filepath", "filename", "name", "File Path", "Name", "Value"):
                candidate = value.get(key)
                if isinstance(candidate, Path):
                    return candidate
                if isinstance(candidate, str) and candidate.strip():
                    return Path(candidate)
        return None

    def _lookup_dict_value(data: dict[str, Any], property_name: str) -> object | None:
        key_map = {
            "Album": ["album"],
            "Width": ["width", "Width"],
            "Height": ["height", "Height"],
            "Date Taken": ["date_taken", "date", "taken_at"],
            "Media Type": ["media_type", "type"],
            "Photo Type": ["photo_type"],
            "Is a Screenshot": ["is_screenshot"],
            "Is a Screen Recording": ["is_screen_recording"],
            "Location": ["location", "gps"],
            "Duration": ["duration"],
            "Frame Rate": ["frame_rate", "fps"],
            "Orientation": ["orientation"],
            "Camera Make": ["camera_make", "make"],
            "Camera Model": ["camera_model", "model"],
            "Metadata Dictionary": ["metadata", "metadata_dictionary", "exif"],
            "Is Favorite": ["is_favorite", "favorite"],
            "Is Hidden": ["is_hidden", "hidden"],
            "File Size": ["file_size", "size"],
            "File Extension": ["file_extension", "extension", "File Extension"],
            "Creation Date": ["creation_date", "created_at"],
            "File Path": ["file_path", "path", "File Path"],
            "Last Modified Date": ["last_modified_date", "modified_at"],
            "Name": ["name", "filename", "Name"],
        }
        for key in key_map.get(property_name, []):
            if key in data:
                return data[key]
        return None

    def _format_time(timestamp: float | None) -> str:
        if timestamp is None:
            return "2024-01-01T12:00:00"
        return datetime.fromtimestamp(timestamp).isoformat()

    def _guess_media_type(path: Path | None) -> str:
        if path is None:
            return "Image"
        image_exts = {".jpg", ".jpeg", ".png", ".gif", ".bmp", ".tiff", ".webp", ".heic", ".heif"}
        video_exts = {".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm", ".3gp"}
        suffix = path.suffix.lower()
        if suffix in image_exts:
            return "Image"
        if suffix in video_exts:
            return "Video"
        mime_type, _ = mimetypes.guess_type(str(path))
        if isinstance(mime_type, str):
            if mime_type.startswith("video/"):
                return "Video"
            if mime_type.startswith("image/"):
                return "Image"
        return "Image"

    if isinstance(WFInput, dict):
        direct_value = _lookup_dict_value(WFInput, WFContentItemPropertyName)
        if direct_value is not None:
            return direct_value, "<none>"

    path = _normalize_path(WFInput)
    exists = path.exists() if path else False
    media_type = _guess_media_type(path)
    name = path.name if path else "MockImage.png"
    suffix = path.suffix.lower().lstrip(".") if path and path.suffix else "png"

    defaults = {
        "Album": "Recents",
        "Width": 1179,
        "Height": 2556,
        "Date Taken": "2024-01-01T12:00:00",
        "Media Type": media_type,
        "Photo Type": "Photo",
        "Is a Screenshot": False,
        "Is a Screen Recording": False,
        "Location": {"latitude": 37.3349, "longitude": -122.0090},
        "Duration": 0,
        "Frame Rate": 30,
        "Orientation": "Up",
        "Camera Make": "Apple",
        "Camera Model": "iPhone",
        "Metadata Dictionary": {"Preserved": True},
        "Is Favorite": False,
        "Is Hidden": False,
        "File Size": 204800,
        "File Extension": suffix,
        "Creation Date": _format_time(path.stat().st_ctime if exists else None),
        "File Path": str(path) if path else "/mock/images/MockImage.png",
        "Last Modified Date": _format_time(path.stat().st_mtime if exists else None),
        "Name": name,
    }
    return defaults[WFContentItemPropertyName], "<none>"
