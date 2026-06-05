def is_workflow_actions_downloadurl(
    WFURL: object,
    WFHTTPMethod: str = "GET",
    ShowHeaders: bool = False,
    WFHTTPHeaders: dict | None = None,
    WFHTTPBodyType: str = "JSON",
    WFJSONValues: dict | None = None,
    WFFormValues: dict | None = None,
    WFRequestVariable: object = None,
) -> tuple[object, str]:
    """
    Get the contents of one or more URLs.

    This action supports basic HTTP methods, optional headers, and request bodies
    in JSON, form, or file-upload modes.

    Returns:
        output: response content for a single URL, or a list of response contents for multiple URLs
        phone_state: "<none>"
    """
    import json
    import mimetypes
    import os
    import urllib.error
    import urllib.parse
    import urllib.request

    valid_methods = {"GET", "POST", "PUT", "PATCH", "DELETE"}
    valid_body_types = {"JSON", "Form", "File"}

    if WFHTTPMethod not in valid_methods:
        raise ValueError(f"Invalid WFHTTPMethod: {WFHTTPMethod}")

    if WFHTTPBodyType not in valid_body_types:
        raise ValueError(f"Invalid WFHTTPBodyType: {WFHTTPBodyType}")

    if WFURL is None:
        raise ValueError("WFURL is required")

    if isinstance(WFURL, (list, tuple)):
        url_list = list(WFURL)
        if not url_list:
            raise ValueError("WFURL list cannot be empty")
    else:
        url_list = [WFURL]

    normalized_urls: list[str] = []
    for url in url_list:
        if url is None:
            raise ValueError("WFURL contains None")
        url_str = str(url).strip()
        if not url_str:
            raise ValueError("WFURL contains an empty URL")
        normalized_urls.append(url_str)

    if not isinstance(ShowHeaders, bool):
        raise ValueError("ShowHeaders must be a bool")

    headers: dict[str, str] = {}
    if ShowHeaders:
        if WFHTTPHeaders is not None:
            if not isinstance(WFHTTPHeaders, dict):
                raise ValueError("WFHTTPHeaders must be a dict when ShowHeaders is True")
            headers = {str(k): str(v) for k, v in WFHTTPHeaders.items()}
    else:
        headers = {}

    method_uses_body = WFHTTPMethod != "GET"

    if not method_uses_body:
        request_body = None
    else:
        if WFHTTPBodyType == "JSON":
            body_dict = WFJSONValues or {}
            if not isinstance(body_dict, dict):
                raise ValueError("WFJSONValues must be a dict when WFHTTPBodyType='JSON'")
            request_body = json.dumps(body_dict).encode("utf-8")
            if "Content-Type" not in {k.title(): v for k, v in headers.items()}:
                headers.setdefault("Content-Type", "application/json; charset=utf-8")

        elif WFHTTPBodyType == "Form":
            form_dict = WFFormValues or {}
            if not isinstance(form_dict, dict):
                raise ValueError("WFFormValues must be a dict when WFHTTPBodyType='Form'")
            encoded_form = urllib.parse.urlencode(
                {str(k): "" if v is None else str(v) for k, v in form_dict.items()}
            )
            request_body = encoded_form.encode("utf-8")
            if "Content-Type" not in {k.title(): v for k, v in headers.items()}:
                headers.setdefault("Content-Type", "application/x-www-form-urlencoded; charset=utf-8")

        elif WFHTTPBodyType == "File":
            if WFRequestVariable is None:
                raise ValueError("WFRequestVariable is required when WFHTTPBodyType='File'")

            boundary = "----PythonShortcutBoundary7MA4YWxkTrZu0gW"
            body_chunks: list[bytes] = []

            def add_bytes_part(field_name: str, filename: str, data: bytes, content_type: str) -> None:
                body_chunks.append(f"--{boundary}\r\n".encode("utf-8"))
                disposition = (
                    f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"\r\n'
                )
                body_chunks.append(disposition.encode("utf-8"))
                body_chunks.append(f"Content-Type: {content_type}\r\n\r\n".encode("utf-8"))
                body_chunks.append(data)
                body_chunks.append(b"\r\n")

            if isinstance(WFRequestVariable, (bytes, bytearray)):
                file_bytes = bytes(WFRequestVariable)
                add_bytes_part(
                    field_name="file",
                    filename="upload.bin",
                    data=file_bytes,
                    content_type="application/octet-stream",
                )
            elif isinstance(WFRequestVariable, str):
                potential_path = WFRequestVariable
                if os.path.isfile(potential_path):
                    with open(potential_path, "rb") as file_obj:
                        file_bytes = file_obj.read()
                    filename = os.path.basename(potential_path) or "upload.bin"
                    content_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"
                    add_bytes_part(
                        field_name="file",
                        filename=filename,
                        data=file_bytes,
                        content_type=content_type,
                    )
                else:
                    add_bytes_part(
                        field_name="file",
                        filename="upload.txt",
                        data=potential_path.encode("utf-8"),
                        content_type="text/plain; charset=utf-8",
                    )
            else:
                add_bytes_part(
                    field_name="file",
                    filename="upload.txt",
                    data=str(WFRequestVariable).encode("utf-8"),
                    content_type="text/plain; charset=utf-8",
                )

            if WFFormValues is not None:
                if not isinstance(WFFormValues, dict):
                    raise ValueError("WFFormValues must be a dict when included with file upload")
                for key, value in WFFormValues.items():
                    body_chunks.append(f"--{boundary}\r\n".encode("utf-8"))
                    disposition = f'Content-Disposition: form-data; name="{str(key)}"\r\n\r\n'
                    body_chunks.append(disposition.encode("utf-8"))
                    body_chunks.append(("" if value is None else str(value)).encode("utf-8"))
                    body_chunks.append(b"\r\n")

            body_chunks.append(f"--{boundary}--\r\n".encode("utf-8"))
            request_body = b"".join(body_chunks)
            headers.setdefault("Content-Type", f"multipart/form-data; boundary={boundary}")
        else:
            raise ValueError(f"Unsupported WFHTTPBodyType: {WFHTTPBodyType}")

    def decode_response_content(response_bytes: bytes, response_headers: object) -> object:
        content_type = ""
        charset = None

        try:
            content_type = response_headers.get("Content-Type", "") or ""
        except Exception:
            content_type = ""

        if "charset=" in content_type.lower():
            charset = content_type.lower().split("charset=", 1)[1].split(";", 1)[0].strip()

        if not charset:
            charset = "utf-8"

        lower_content_type = content_type.lower()

        if "application/json" in lower_content_type or lower_content_type.endswith("+json"):
            try:
                return json.loads(response_bytes.decode(charset, errors="replace"))
            except Exception:
                return response_bytes.decode(charset, errors="replace")

        if lower_content_type.startswith("text/") or "xml" in lower_content_type or "html" in lower_content_type:
            return response_bytes.decode(charset, errors="replace")

        return response_bytes

    outputs: list[object] = []

    for url in normalized_urls:
        request = urllib.request.Request(
            url=url,
            data=request_body if method_uses_body else None,
            headers=headers,
            method=WFHTTPMethod,
        )

        try:
            with urllib.request.urlopen(request) as response:
                response_bytes = response.read()
                outputs.append(decode_response_content(response_bytes, response.headers))
        except urllib.error.HTTPError as exc:
            error_body = exc.read()
            decoded_error = decode_response_content(error_body, exc.headers)
            raise RuntimeError(
                f"HTTP request failed for {url} with status {exc.code}: {decoded_error}"
            ) from exc
        except urllib.error.URLError as exc:
            raise RuntimeError(f"Failed to reach {url}: {exc.reason}") from exc

    output: object = outputs[0] if len(outputs) == 1 else outputs
    return output, "<none>"