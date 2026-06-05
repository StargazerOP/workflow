def is_workflow_actions_openapp(
    WFSelectedApp: object = None,
    App: object = None,
    IntentAppIdentifier: object = None,
    WFAppIdentifier: object = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Open the specified app.
    """
    if WFSelectedApp is None:
        WFSelectedApp = App if App is not None else IntentAppIdentifier
    if WFSelectedApp is None:
        WFSelectedApp = WFAppIdentifier
    if WFSelectedApp is None:
        WFSelectedApp = {
            "BundleIdentifier": "com.example.mock.app",
            "Name": "Mock App",
            "TeamIdentifier": "0000000000",
        }

    output = WFSelectedApp

    if isinstance(WFSelectedApp, dict):
        app_name = (
            WFSelectedApp.get("AppName")
            or WFSelectedApp.get("Name")
            or WFSelectedApp.get("DisplayName")
            or WFSelectedApp.get("BundleIdentifier")
            or WFSelectedApp.get("BundleID")
            or WFSelectedApp.get("TeamIdentifier")
        )
        if not app_name:
            app_name = str(WFSelectedApp)
    elif isinstance(WFSelectedApp, str):
        app_name = WFSelectedApp.strip() or "Mock App"
    else:
        app_name = str(WFSelectedApp).strip() or "Mock App"

    phone_state = f"[phone action] Open the app {app_name}."
    return output, phone_state
