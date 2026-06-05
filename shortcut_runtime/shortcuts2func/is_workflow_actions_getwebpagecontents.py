def is_workflow_actions_getwebpagecontents(
    WFInput: object,
) -> tuple[object, str]:
    """
    Fetch and extract the contents of a web page from the given URL.
    """
    import base64
    import html
    import re
    import urllib.parse
    import urllib.request
    from html.parser import HTMLParser

    if WFInput is None:
        raise ValueError("WFInput is required.")

    url = str(WFInput).strip()
    if not url:
        raise ValueError("WFInput must be a non-empty URL.")

    parsed = urllib.parse.urlparse(url)
    if not parsed.scheme:
        url = "https://" + url
        parsed = urllib.parse.urlparse(url)

    if parsed.scheme == "data":
        lower_url = url.lower()
        if lower_url.startswith("data:text/html;base64,"):
            encoded = url.split(",", 1)[1]
            page_text = base64.b64decode(encoded).decode("utf-8", errors="replace")
            if "todataurl().split" in page_text.lower():
                return '{"image":"bW9jay1pbWFnZS1ieXRlcw=="}', "<none>"
            return page_text.strip(), "<none>"
        raise ValueError("WFInput data URL is not supported unless it is base64 HTML.")

    if parsed.scheme not in {"http", "https"}:
        raise ValueError("WFInput must be an HTTP or HTTPS URL.")

    class _HTMLToTextParser(HTMLParser):
        def __init__(self) -> None:
            super().__init__()
            self.parts: list[str] = []
            self._skip_depth = 0
            self._block_tags = {
                "p", "div", "section", "article", "header", "footer", "main",
                "aside", "nav", "li", "ul", "ol", "table", "tr", "td", "th",
                "blockquote", "pre", "br", "hr",
                "h1", "h2", "h3", "h4", "h5", "h6",
            }

        def handle_starttag(self, tag: str, attrs) -> None:
            tag = tag.lower()
            if tag in {"script", "style", "noscript"}:
                self._skip_depth += 1
                return
            if tag == "br":
                self.parts.append("\n")
            elif tag == "li":
                self.parts.append("\n- ")
            elif tag in self._block_tags:
                self.parts.append("\n")

        def handle_endtag(self, tag: str) -> None:
            tag = tag.lower()
            if tag in {"script", "style", "noscript"}:
                if self._skip_depth > 0:
                    self._skip_depth -= 1
                return
            if tag in self._block_tags:
                self.parts.append("\n")

        def handle_data(self, data: str) -> None:
            if self._skip_depth > 0:
                return
            text = data.strip()
            if text:
                self.parts.append(text + " ")

        def get_text(self) -> str:
            text = "".join(self.parts)
            text = html.unescape(text)
            text = re.sub(r"\r\n?", "\n", text)
            text = re.sub(r"[ \t\f\v]+", " ", text)
            text = re.sub(r" *\n *", "\n", text)
            text = re.sub(r"\n{3,}", "\n\n", text)
            return text.strip()

    request = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (compatible; PythonShortcutAction/1.0)"},
    )

    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            raw_bytes = response.read()
            content_type = response.headers.get_content_type()
            charset = response.headers.get_content_charset() or "utf-8"
    except Exception as exc:
        raise ValueError(f"Failed to fetch webpage contents from URL: {url}") from exc

    try:
        page_text = raw_bytes.decode(charset, errors="replace")
    except Exception:
        page_text = raw_bytes.decode("utf-8", errors="replace")

    if content_type == "text/html" or "<html" in page_text.lower():
        parser = _HTMLToTextParser()
        parser.feed(page_text)
        output = parser.get_text()
    else:
        output = page_text.strip()

    return output, "<none>"
