def is_workflow_actions_properties_articles(
    WFContentItemPropertyName: str = "Name",
    WFInput: object = None,
) -> tuple[object, str]:
    """
    Get a specific property from an article object.

    This action extracts one property from an article-like input. It also supports
    a built-in mock article for "The Adventure of the Dancing Men" when WFInput is
    the string "mock", "mock article", or "dancing men mock".
    """
    valid_properties = {
        "Title",
        "Author",
        "Published Date",
        "Body",
        "Excerpt",
        "Number of Words",
        "Main Image URL",
        "URL",
        "Name",
    }

    if WFContentItemPropertyName not in valid_properties:
        raise ValueError(
            f"Invalid WFContentItemPropertyName: {WFContentItemPropertyName!r}. "
            f"Expected one of: {sorted(valid_properties)}"
        )

    mock_article = {
        "Title": "The Adventure of the Dancing Men",
        "Author": "Arthur Conan Doyle",
        "Published Date": "1903-12",
        "Body": "Here are some drawings, Mr. Holmes, which I have made from the originals.",
        "Excerpt": "The figures were little dancing men which appeared to be childish, but Holmes treated them with the utmost seriousness.",
        "Number of Words": 14,
        "Main Image URL": "https://upload.wikimedia.org/wikipedia/commons/4/4c/Dancing_men_cipher.png",
        "URL": "https://en.wikisource.org/wiki/The_Adventure_of_the_Dancing_Men",
        "Name": "Sherlock Holmes",
    }

    def _normalize_key(key: str) -> str:
        return "".join(ch.lower() for ch in key if ch.isalnum())

    def _lookup_in_mapping(data: dict, property_name: str) -> object:
        alias_map = {
            "Title": ["title", "headline"],
            "Author": ["author", "byline", "creator"],
            "Published Date": ["published date", "published_date", "publishedDate", "date", "pubdate", "publicationdate"],
            "Body": ["body", "content", "articlebody", "text"],
            "Excerpt": ["excerpt", "summary", "description", "abstract", "dek"],
            "Number of Words": ["number of words", "number_of_words", "wordcount", "word_count", "words", "wordtotal"],
            "Main Image URL": ["main image url", "main_image_url", "imageurl", "image_url", "mainimage", "image", "thumbnailurl"],
            "URL": ["url", "link", "articleurl", "sourceurl"],
            "Name": ["name", "title"],
        }

        candidates = {_normalize_key(property_name)}
        for alias in alias_map.get(property_name, []):
            candidates.add(_normalize_key(alias))

        for key, value in data.items():
            if _normalize_key(str(key)) in candidates:
                return value
        return "<none>"

    def _lookup_in_object(data: object, property_name: str) -> object:
        alias_map = {
            "Title": ["title", "headline"],
            "Author": ["author", "byline", "creator"],
            "Published Date": ["published_date", "publishedDate", "date", "pub_date", "publication_date"],
            "Body": ["body", "content", "article_body", "text"],
            "Excerpt": ["excerpt", "summary", "description", "abstract", "dek"],
            "Number of Words": ["number_of_words", "word_count", "words", "word_total"],
            "Main Image URL": ["main_image_url", "image_url", "main_image", "image", "thumbnail_url"],
            "URL": ["url", "link", "article_url", "source_url"],
            "Name": ["name", "title"],
        }

        for attr_name in alias_map.get(property_name, []):
            if hasattr(data, attr_name):
                return getattr(data, attr_name)
        return "<none>"

    article = WFInput
    if isinstance(article, str):
        sentinel = article.strip().lower()
        if sentinel in {"mock", "mock article", "dancing men mock", "the adventure of the dancing men"}:
            article = mock_article

    if article is None:
        return "<none>", "<none>"

    if isinstance(article, dict):
        output = _lookup_in_mapping(article, WFContentItemPropertyName)
    else:
        output = _lookup_in_object(article, WFContentItemPropertyName)

    if output == "<none>" and isinstance(article, str):
        if WFContentItemPropertyName == "Body":
            output = article
        elif WFContentItemPropertyName in {"Excerpt", "Title", "Name"}:
            output = article[:120] if article else "<none>"

    return output, "<none>"
