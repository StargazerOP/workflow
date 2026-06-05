def is_workflow_actions_speaktext(
    WFText: object = "",
    WFSpeakTextWait: bool = True,
    WFSpeakTextRate: float = 0.5,
    WFSpeakTextPitch: float = 1.0,
    WFSpeakTextLanguage: str = "Default",
    WFSpeakTextVoice: str = "Default",
) -> tuple[object, str]:
    """
    Speak the provided text aloud as a phone/system action.

    Returns:
        output: "<none>"
        phone_state: a descriptive phone action string
    """
    if WFText is None:
        text = ""
    elif isinstance(WFText, str):
        text = WFText
    else:
        text = str(WFText)

    if not isinstance(WFSpeakTextWait, bool):
        raise TypeError("WFSpeakTextWait must be a bool.")

    if not isinstance(WFSpeakTextRate, (int, float)):
        raise TypeError("WFSpeakTextRate must be a float.")
    WFSpeakTextRate = float(WFSpeakTextRate)
    if not 0.0 <= WFSpeakTextRate <= 1.0:
        raise ValueError("WFSpeakTextRate must be in the range 0.0 to 1.0.")

    if not isinstance(WFSpeakTextPitch, (int, float)):
        raise TypeError("WFSpeakTextPitch must be a float.")
    WFSpeakTextPitch = float(WFSpeakTextPitch)
    if not 0.5 <= WFSpeakTextPitch <= 2.0:
        raise ValueError("WFSpeakTextPitch must be in the range 0.5 to 2.0.")

    if not isinstance(WFSpeakTextLanguage, str):
        raise TypeError("WFSpeakTextLanguage must be a string.")

    if not isinstance(WFSpeakTextVoice, str):
        WFSpeakTextVoice = str(WFSpeakTextVoice)

    valid_voices = {
        "Default",
        "com.apple.speech.synthesis.voice.Bells",
        "com.apple.ttsbundle.Daniel-compact",
        "com.apple.ttsbundle.Maged-compact",
        "com.apple.ttsbundle.Maged-premium",
        "com.apple.ttsbundle.Samantha-compact",
        "com.apple.ttsbundle.Thomas-compact",
        "com.apple.ttsbundle.Ting-Ting-compact",
        "com.apple.ttsbundle.gryphon-neural_arthur_en-GB_premium",
        "com.apple.ttsbundle.gryphon-neural_damon_en-US_premium",
        "com.apple.ttsbundle.gryphon-neural_daniel_fr-FR_premium",
        "com.apple.ttsbundle.gryphon-neural_female_en-US_premium",
        "com.apple.ttsbundle.gryphon-neural_nora_en-US_premium",
        "com.apple.ttsbundle.gryphon-neural_simone_en-US_premium",
        "com.apple.ttsbundle.gryphon_female_en-GB_premium",
        "com.apple.ttsbundle.gryphon_female_en-US_premium",
        "com.apple.ttsbundle.gryphon_female_en-ZA_premium",
        "com.apple.ttsbundle.gryphon_female_zh-CN_premium",
        "com.apple.ttsbundle.gryphon_female_zh-TW_premium",
        "com.apple.ttsbundle.gryphon_francesca_it-IT_premium",
        "com.apple.ttsbundle.gryphon_martha_en-GB_premium",
        "com.apple.ttsbundle.gryphon_nando_pt-BR_premium",
        "com.apple.ttsbundle.siri_Aaron_en-US_compact",
        "com.apple.ttsbundle.siri_female_en-GB_compact",
        "com.apple.ttsbundle.siri_female_ja-JP_compact",
        "com.apple.ttsbundle.siri_male_en-AU_compact",
        "com.apple.ttsbundle.siri_male_en-US_compact",
        "com.apple.ttsbundle.siri_male_zh-CN_compact",
    }
    if WFSpeakTextVoice not in valid_voices and not WFSpeakTextVoice.startswith("com.apple."):
        WFSpeakTextVoice = "Default"

    if not text.strip():
        phone_state = "[phone action] Speak an empty text string aloud using the system text-to-speech settings."
        return "<none>", phone_state

    wait_text = "wait until playback finishes" if WFSpeakTextWait else "continue immediately without waiting"
    language_text = "system default language" if WFSpeakTextLanguage.strip().lower() == "default" else f"language '{WFSpeakTextLanguage}'"
    voice_text = "system default voice" if WFSpeakTextVoice == "Default" else f"voice '{WFSpeakTextVoice}'"
    preview = text if len(text) <= 120 else text[:117] + "..."
    phone_state = (
        f"[phone action] Speak the text aloud: {preview!r}, "
        f"using {language_text}, {voice_text}, rate {WFSpeakTextRate:.2f}, "
        f"pitch {WFSpeakTextPitch:.2f}, and {wait_text}."
    )
    return "<none>", phone_state
