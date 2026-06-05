def is_workflow_actions_gettext(
    WFTextActionText: object = "",
    **kwargs: object,
) -> tuple[object, str]:
    """Return the literal text configured in a Shortcuts Text action."""
    _ = kwargs
    if WFTextActionText is None:
        return "", "<none>"
    return str(WFTextActionText), "<none>"
