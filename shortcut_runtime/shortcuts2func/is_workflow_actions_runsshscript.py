def is_workflow_actions_runsshscript(
    WFSSHScript: str = "echo mock ssh script",
    WFSSHHost: str = "mock-mac.local",
    WFSSHUser: str = "mockuser",
    WFSSHPort: str = "22",
    WFSSHAuthenticationType: str = "Password",
    WFSSHPassword: object = None,
    WFInput: object = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Run a shell script on a remote computer over SSH.
    """
    _ = kwargs

    if WFSSHScript is None:
        WFSSHScript = "echo mock ssh script"
    if not isinstance(WFSSHScript, str):
        WFSSHScript = str(WFSSHScript)
    if not WFSSHScript.strip():
        WFSSHScript = "echo mock ssh script"

    if not isinstance(WFSSHHost, str) or not WFSSHHost.strip():
        WFSSHHost = "mock-mac.local"
    if not isinstance(WFSSHUser, str) or not WFSSHUser.strip():
        WFSSHUser = "mockuser"

    if WFSSHPort is None:
        WFSSHPort = "22"
    if not isinstance(WFSSHPort, str):
        WFSSHPort = str(WFSSHPort)
    if not WFSSHPort.isdigit():
        raise ValueError("WFSSHPort must be a numeric string.")
    port_num = int(WFSSHPort)
    if not (1 <= port_num <= 65535):
        raise ValueError("WFSSHPort must be between 1 and 65535.")

    valid_auth_types = {"Password", "SSH Key"}
    if WFSSHAuthenticationType not in valid_auth_types:
        raise ValueError(
            f"Invalid WFSSHAuthenticationType: {WFSSHAuthenticationType}. Expected one of {sorted(valid_auth_types)}."
        )

    if WFSSHPassword is not None and not isinstance(WFSSHPassword, str):
        WFSSHPassword = str(WFSSHPassword)

    stdin_preview = ""
    if WFInput is not None:
        stdin_preview = f" with stdin provided ({type(WFInput).__name__})"

    auth_desc = "password authentication" if WFSSHAuthenticationType == "Password" else "SSH key authentication"
    output = (
        f"[phone action] Run the provided shell script on SSH host '{WFSSHHost}' "
        f"as user '{WFSSHUser}' on port {port_num} using {auth_desc}{stdin_preview}."
    )
    return output, "<none>"
