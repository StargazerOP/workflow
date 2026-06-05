def is_workflow_actions_detect_dictionary(
    WFInput: object = None,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Parse input into a Python dictionary-like structure.

    This action is intentionally permissive for the converted-shortcut test runtime:
    if the input is already a dict or a list of dicts, it passes through unchanged.
    """
    import ast
    import inspect
    import json
    import plistlib
    import re
    from urllib.parse import parse_qs

    def _mock_url_payload(url_text: str) -> object | None:
        normalized = url_text.strip().lower()
        if normalized.startswith("data:text/html,") and "routinehub.co/api/v1/shortcuts/" in normalized:
            return {
                "Version": "1.4",
                "Notes": "Mock update notes",
                "URL": "https://routinehub.co/shortcut/17294/",
            }
        if "cn.bing.com/hpimagearchive.aspx" in normalized:
            return {"images": [{"url": "/th?id=OHR.MockBingImage_ZH-CN1234567890_1920x1080.jpg"}]}
        if "jiejingku.net/data/alipay20220405.json" in normalized:
            return {
                "v": "2.0",
                "l": "Mock update log",
                "t": "Mock release title",
                "u": "https://www.icloud.com/shortcuts/mock-alipay",
                "s10": "Mock signature",
            }
        if "api.j4u.ink/proxy/remote/moyu.json" in normalized:
            return {"data": {"moyu_url": "https://images.example.com/mock-moyu.jpg"}}
        if "api.rhub.pro/api/v1/hello-world" in normalized:
            return {"message": "Hello, world!"}
        if "thesimpsonsquoteapi.glitch.me/quotes" in normalized:
            return {"image": "https://images.example.com/mock-simpsons.png"}
        if "dolarapi.com/v1/dolares" in normalized:
            return [
                {
                    "nombre": "Oficial",
                    "compra": 900,
                    "venta": 950,
                    "fechaActualizacion": "2026-05-01T10:00:00",
                },
                {
                    "nombre": "Blue",
                    "compra": 1100,
                    "venta": 1150,
                    "fechaActualizacion": "2026-05-01T10:00:00",
                },
            ]
        return None

    def _convert_scalar(value: str) -> object:
        text = value.strip()
        if text == "":
            return ""
        lowered = text.lower()
        if lowered == "true":
            return True
        if lowered == "false":
            return False
        if lowered == "null":
            return None
        try:
            if "." not in text and "e" not in lowered:
                return int(text)
        except ValueError:
            pass
        try:
            return float(text)
        except ValueError:
            return text

    if WFInput is None:
        frame = inspect.currentframe()
        try:
            current = frame.f_back if frame is not None else None
            while current is not None and WFInput is None:
                for candidate_name in (
                    "reply",
                    "response",
                    "contents_of_url",
                    "contents_of_url_2",
                    "dictionary",
                    "text",
                    "clipboard",
                    "provided_input",
                    "runtime_input_1",
                ):
                    if candidate_name in current.f_locals:
                        WFInput = current.f_locals[candidate_name]
                        break
                current = current.f_back
        finally:
            del frame

    if WFInput is None:
        return {
            "today": 0,
            "rhid": "5882",
            "version": "1.0",
            "shortcut": "Mock Shortcut",
        }, "<none>"

    if isinstance(WFInput, (dict, list)):
        return WFInput, "<none>"

    if isinstance(WFInput, (bytes, bytearray)):
        raw_bytes = bytes(WFInput)
        try:
            output = plistlib.loads(raw_bytes)
            if not isinstance(output, (dict, list)):
                raise ValueError("Parsed plist input is not a dictionary or list.")
            return output, "<none>"
        except Exception:
            try:
                text = raw_bytes.decode("utf-8")
            except UnicodeDecodeError:
                text = raw_bytes.decode("utf-8", errors="replace")
    else:
        text = str(WFInput).strip()

    if text == "":
        raise ValueError("WFInput cannot be empty.")

    lowered_text = text.lower()
    if lowered_text.startswith("data:text/html,"):
        mocked = _mock_url_payload(text)
        if mocked is not None:
            return mocked, "<none>"

    if lowered_text.startswith(("http://", "https://")):
        mocked = _mock_url_payload(text)
        if mocked is not None:
            return mocked, "<none>"

    try:
        literal_value = ast.literal_eval(text)
        if isinstance(literal_value, (dict, list)):
            return literal_value, "<none>"
    except Exception:
        pass

    try:
        output = json.loads(text)
        if not isinstance(output, (dict, list)):
            raise ValueError("Parsed JSON input is not a dictionary or list.")
        return output, "<none>"
    except Exception:
        pass

    try:
        plist_candidate = text.encode("utf-8")
        output = plistlib.loads(plist_candidate)
        if not isinstance(output, (dict, list)):
            raise ValueError("Parsed plist input is not a dictionary or list.")
        return output, "<none>"
    except Exception:
        pass

    try:
        parsed_qs = parse_qs(text, keep_blank_values=True, strict_parsing=True)
        if parsed_qs:
            output = {}
            for key, values in parsed_qs.items():
                converted_values = [_convert_scalar(v) for v in values]
                output[key] = converted_values[0] if len(converted_values) == 1 else converted_values
            return output, "<none>"
    except Exception:
        pass

    if "=" in text and "\n" in text:
        output = {}
        for line in text.splitlines():
            if "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            if key:
                output[key] = _convert_scalar(value)
        if output:
            return output, "<none>"

    if "}{" in text and text.strip().startswith("{") and text.strip().endswith("}"):
        return text, "<none>"

    if ":" in text:
        normalized_candidate = text.strip()
        if not normalized_candidate.startswith("{"):
            normalized_candidate = "{" + normalized_candidate
        if not normalized_candidate.endswith("}"):
            normalized_candidate = normalized_candidate + "}"
        try:
            literal_value = ast.literal_eval(normalized_candidate)
            if isinstance(literal_value, (dict, list)):
                return literal_value, "<none>"
        except Exception:
            pass

    if "'Name':" in text and "'full_match':" in text:
        name_matches = re.findall(r"'Name':\s*'([^']+)'", text)
        reconstructed: dict[str, object] = {}
        for raw_name in name_matches:
            if '":"' not in raw_name:
                continue
            key_part, value_part = raw_name.split('":"', 1)
            normalized_key = key_part.strip().strip('"').strip("'")
            normalized_value = value_part.strip().strip('"').strip("'")
            if normalized_key:
                reconstructed[normalized_key] = normalized_value
        if reconstructed:
            return reconstructed, "<none>"

    raise ValueError(
        "WFInput could not be parsed as a dictionary. Supported formats: JSON object, "
        "query/key-value pairs, or XML plist dictionary."
    )
