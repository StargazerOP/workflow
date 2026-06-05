def is_workflow_actions_playsound(
    WFInput: object | None = None,
) -> tuple[object, str]:
    """
    Play an audio file passed as input, or play the default notification sound if no input is provided.

    Returns:
        output: "<none>"
        phone_state: a phone action description indicating the sound playback
    """
    output = "<none>"

    if WFInput is None or WFInput == "":
        phone_state = "[phone action] Play the system default notification sound."
        return output, phone_state

    if isinstance(WFInput, (bytes, bytearray)):
        if len(WFInput) == 0:
            raise ValueError("WFInput audio data cannot be empty.")
        phone_state = "[phone action] Play the provided audio data as a sound."
        return output, phone_state

    if isinstance(WFInput, str):
        if not WFInput.strip():
            phone_state = "[phone action] Play the system default notification sound."
            return output, phone_state
        phone_state = f"[phone action] Play the audio file or audio item referenced by: {WFInput!r}."
        return output, phone_state

    phone_state = f"[phone action] Play the provided audio input as a sound: {WFInput!r}."
    return output, phone_state