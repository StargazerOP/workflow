def is_workflow_actions_getmyworkflows(
    Folder: object | None = None,
) -> tuple[object, str]:
    """
    Get shortcuts stored on this device.
    """

    def _normalize_query(value: object | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, dict):
            display_string = value.get("DisplayString")
            if display_string not in (None, ""):
                return str(display_string).strip() or None
            identifier = value.get("Identifier")
            if identifier not in (None, ""):
                return str(identifier).strip() or None
            return None
        if isinstance(value, str):
            return value.strip() or None
        return str(value).strip() or None

    def _shortcut(name: str, identifier: str, folder: str, actions: list[dict]) -> dict:
        return {
            "WFWorkflowName": name,
            "Name": name,
            "WFWorkflowIdentifier": identifier,
            "WFWorkflowFolder": folder,
            "Icon": {
                "Width": 512,
                "Height": 512,
                "Value": f"mock-shortcut-icon-{identifier.split('.')[-1]}",
            },
            "WFWorkflowActions": actions,
        }

    query = _normalize_query(Folder)
    shortcut_repository: list[dict] = [
        _shortcut(
            "Text to Audio",
            "com.example.shortcuts.text-to-audio",
            "Media",
            [
                {"WFWorkflowActionIdentifier": "is.workflow.actions.gettext"},
                {"WFWorkflowActionIdentifier": "is.workflow.actions.speaktext"},
            ],
        ),
        _shortcut(
            "Play Music",
            "com.example.shortcuts.play-music",
            "Media",
            [
                {"WFWorkflowActionIdentifier": "is.workflow.actions.searchitunes"},
                {"WFWorkflowActionIdentifier": "is.workflow.actions.playmusic"},
            ],
        ),
        _shortcut(
            "Create Meeting Memo",
            "com.example.shortcuts.create-meeting-memo",
            "Work",
            [
                {"WFWorkflowActionIdentifier": "is.workflow.actions.date"},
                {"WFWorkflowActionIdentifier": "is.workflow.actions.text"},
                {"WFWorkflowActionIdentifier": "is.workflow.actions.appendtonote"},
            ],
        ),
        _shortcut(
            "Download File",
            "com.example.shortcuts.download-file",
            "Utilities",
            [
                {"WFWorkflowActionIdentifier": "is.workflow.actions.url"},
                {"WFWorkflowActionIdentifier": "is.workflow.actions.downloadurl"},
                {"WFWorkflowActionIdentifier": "is.workflow.actions.savefile"},
            ],
        ),
        _shortcut(
            "Start Personal Meeting",
            "com.example.shortcuts.start-personal-meeting",
            "Work",
            [
                {"WFWorkflowActionIdentifier": "is.workflow.actions.url"},
                {"WFWorkflowActionIdentifier": "is.workflow.actions.openurls"},
            ],
        ),
        _shortcut(
            "Quick Voice Note",
            "com.example.shortcuts.quick-voice-note",
            "Productivity",
            [
                {"WFWorkflowActionIdentifier": "is.workflow.actions.recordaudio"},
                {"WFWorkflowActionIdentifier": "is.workflow.actions.savefile"},
            ],
        ),
    ]

    if query is None:
        return shortcut_repository, "<none>"

    query_lower = query.casefold()
    output = [
        shortcut
        for shortcut in shortcut_repository
        if query_lower in str(shortcut.get("WFWorkflowName", "")).casefold()
        or query_lower in str(shortcut.get("WFWorkflowFolder", "")).casefold()
    ]

    if not output:
        synthesized_name = query if query else "My Shortcut"
        output = [
            _shortcut(
                synthesized_name,
                "com.example.shortcuts.synthesized",
                query or "Imported",
                [
                    {"WFWorkflowActionIdentifier": "is.workflow.actions.gettext"},
                    {"WFWorkflowActionIdentifier": "is.workflow.actions.nothing"},
                ],
            )
        ]

    return output, "<none>"
