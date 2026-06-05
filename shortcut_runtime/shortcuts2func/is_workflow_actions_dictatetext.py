def is_workflow_actions_dictatetext(
    WFSpeechLanguage: str = "Default",
    WFDictateTextStopListening: str = "After Pause",
) -> tuple[object, str]:
    """
    Represent the Shortcuts "Dictate Text" action.

    This action records spoken input, transcribes it into text, and passes the
    dictated text to the next action. Since live microphone dictation is a
    device/system capability that cannot be directly executed in standard Python,
    this function validates inputs and returns a phone action description.

    Returns:
        output: "<none>" because the dictated text cannot be produced directly here
        phone_state: an English phone action description starting with "[phone action]"
    """
    if not isinstance(WFSpeechLanguage, str):
        WFSpeechLanguage = str(WFSpeechLanguage)

    valid_stop_modes = {"After Pause", "After Short Pause", "On Tap"}
    if not isinstance(WFDictateTextStopListening, str):
        WFDictateTextStopListening = str(WFDictateTextStopListening)

    if WFDictateTextStopListening not in valid_stop_modes:
        raise ValueError(
            f"Invalid WFDictateTextStopListening: {WFDictateTextStopListening}. "
            f"Expected one of {sorted(valid_stop_modes)}."
        )

    language_text = (
        "the device default language"
        if WFSpeechLanguage.strip() == "" or WFSpeechLanguage == "Default"
        else f"language '{WFSpeechLanguage}'"
    )

    stop_mode_map = {
        "After Pause": "stop listening after a pause",
        "After Short Pause": "stop listening after a short pause",
        "On Tap": "continue listening until the user taps to stop",
    }
    stop_text = stop_mode_map[WFDictateTextStopListening]

    output = "<none>"
    phone_state = (
        f"[phone action] Start dictation using {language_text} and {stop_text}, "
        f"then transcribe the spoken words into text."
    )
    return output, phone_state