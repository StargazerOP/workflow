def is_workflow_actions_rss(
    WFRSSFeedURL: object = "https://www.apple.com/newsroom/rss-feed.rss",
    WFRSSItemQuantity: int = 10,
    **kwargs: object,
) -> tuple[object, str]:
    """
    Download the latest items from an RSS feed.
    """
    _ = kwargs

    if isinstance(WFRSSFeedURL, (list, tuple)):
        WFRSSFeedURL = next((item for item in WFRSSFeedURL if item), "")

    if WFRSSFeedURL is None:
        WFRSSFeedURL = "https://www.apple.com/newsroom/rss-feed.rss"

    feed_url = str(WFRSSFeedURL).strip()
    if not feed_url:
        raise ValueError("WFRSSFeedURL cannot be empty.")

    try:
        item_quantity = int(WFRSSItemQuantity)
    except (TypeError, ValueError) as exc:
        raise ValueError("WFRSSItemQuantity must be an integer.") from exc

    if item_quantity < 0:
        raise ValueError("WFRSSItemQuantity must be greater than or equal to 0.")

    mock_items = [
        {
            "title": "Mock RSS Item 1",
            "Title": "Mock RSS Item 1",
            "link": f"{feed_url}#item-1",
            "URL": f"{feed_url}#item-1",
            "id": f"{feed_url}#item-1",
            "author": "Mock Feed",
            "published": "2026-01-01T00:00:00",
            "summary": "Mock summary 1",
            "Body": "Mock RSS body 1",
            "categories": ["Mock"],
            "enclosure_url": None,
        },
        {
            "title": "Mock RSS Item 2",
            "Title": "Mock RSS Item 2",
            "link": f"{feed_url}#item-2",
            "URL": f"{feed_url}#item-2",
            "id": f"{feed_url}#item-2",
            "author": "Mock Feed",
            "published": "2026-01-02T00:00:00",
            "summary": "Mock summary 2",
            "Body": "Mock RSS body 2",
            "categories": ["Mock"],
            "enclosure_url": None,
        },
        {
            "title": "Mock RSS Item 3",
            "Title": "Mock RSS Item 3",
            "link": f"{feed_url}#item-3",
            "URL": f"{feed_url}#item-3",
            "id": f"{feed_url}#item-3",
            "author": "Mock Feed",
            "published": "2026-01-03T00:00:00",
            "summary": "Mock summary 3",
            "Body": "Mock RSS body 3",
            "categories": ["Mock"],
            "enclosure_url": None,
        },
    ]
    return mock_items[:item_quantity], "<none>"
