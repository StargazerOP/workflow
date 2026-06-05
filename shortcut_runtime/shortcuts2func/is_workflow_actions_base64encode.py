def is_workflow_actions_base64encode(
    WFEncodeMode: str = "Encode",
    WFBase64LineBreakMode: str = "Every 76 Characters",
    WFInput: object = None,
    CustomOutputName: str | None = None,
) -> tuple[object, str]:
    """
    Encode or decode text/files using Base64.

    Returns:
        output: encoded/decoded content as str, bytes, or parsed JSON-like value
        phone_state: "<none>"
    """
    import ast
    import base64
    import binascii
    import json

    valid_encode_modes = {"Encode", "Decode"}
    valid_line_break_modes = {"None", "Every 64 Characters", "Every 76 Characters"}

    if WFEncodeMode not in valid_encode_modes:
        raise ValueError(f"Invalid WFEncodeMode: {WFEncodeMode}")

    if WFBase64LineBreakMode is None:
        WFBase64LineBreakMode = "None"
    elif WFBase64LineBreakMode not in valid_line_break_modes:
        WFBase64LineBreakMode = "None"

    if CustomOutputName is not None and not isinstance(CustomOutputName, str):
        raise ValueError("CustomOutputName must be a string or None")

    input_value = "" if WFInput is None else WFInput
    if isinstance(input_value, list) and len(input_value) == 1:
        input_value = input_value[0]

    if isinstance(input_value, bytes):
        input_bytes = input_value
    elif isinstance(input_value, bytearray):
        input_bytes = bytes(input_value)
    elif isinstance(input_value, str):
        input_bytes = input_value.encode("utf-8")
    else:
        input_bytes = str(input_value).encode("utf-8")

    if WFEncodeMode == "Encode":
        encoded = base64.b64encode(input_bytes).decode("ascii")
        if WFBase64LineBreakMode == "None":
            output = encoded
        else:
            line_length = 64 if WFBase64LineBreakMode == "Every 64 Characters" else 76
            output = "\n".join(encoded[i:i + line_length] for i in range(0, len(encoded), line_length))
        return output, "<none>"

    if isinstance(input_value, bytes):
        try:
            base64_text = input_value.decode("utf-8", errors="strict")
        except UnicodeDecodeError:
            return input_value, "<none>"
    elif isinstance(input_value, bytearray):
        try:
            base64_text = bytes(input_value).decode("utf-8", errors="strict")
        except UnicodeDecodeError:
            return bytes(input_value), "<none>"
    else:
        base64_text = str(input_value)

    normalized_base64 = "".join(base64_text.split())
    if any(ord(ch) > 127 for ch in normalized_base64):
        return input_value, "<none>"

    try:
        decoded_bytes = base64.b64decode(normalized_base64, validate=True)
    except (binascii.Error, ValueError) as exc:
        if isinstance(input_value, str):
            return input_value, "<none>"
        raise ValueError("WFInput is not valid Base64 data") from exc

    try:
        output = decoded_bytes.decode("utf-8")
        stripped_output = output.strip()
        if stripped_output:
            try:
                output = json.loads(stripped_output)
            except Exception:
                try:
                    output = ast.literal_eval(stripped_output)
                except Exception:
                    pass
    except UnicodeDecodeError:
        output = decoded_bytes

    return output, "<none>"
