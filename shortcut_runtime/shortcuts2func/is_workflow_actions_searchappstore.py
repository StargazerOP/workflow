def is_workflow_actions_searchappstore(
    WFSearchTerm: str,
    WFAttribute: str = "All",
    WFEntity: str = "iPhone",
    WFCountry: str | None = None,
    WFItemLimit: int = 25,
) -> tuple[object, str]:
    """
    Search the App Store for apps matching the given criteria.
    """
    if not isinstance(WFSearchTerm, str):
        WFSearchTerm = str(WFSearchTerm)
    WFSearchTerm = WFSearchTerm.strip()
    if not WFSearchTerm:
        raise ValueError("WFSearchTerm must not be empty.")

    valid_attributes = {"All", "Product ID", "Developer"}
    if WFAttribute not in valid_attributes:
        raise ValueError(f"Invalid WFAttribute: {WFAttribute}")

    entity_aliases = {
        "software": "iPhone",
        "app": "iPhone",
        "apps": "iPhone",
        "iphone app": "iPhone",
        "ipad app": "iPad",
        "mac": "Mac App",
        "macapp": "Mac App",
    }
    WFEntity = entity_aliases.get(str(WFEntity).strip().lower(), WFEntity)

    valid_entities = {"iPhone", "iPad", "Mac App"}
    if WFEntity not in valid_entities:
        raise ValueError(f"Invalid WFEntity: {WFEntity}")

    if isinstance(WFItemLimit, float) and WFItemLimit.is_integer():
        WFItemLimit = int(WFItemLimit)
    elif isinstance(WFItemLimit, str):
        stripped_limit = WFItemLimit.strip()
        if stripped_limit:
            try:
                parsed_limit = float(stripped_limit)
                if parsed_limit.is_integer():
                    WFItemLimit = int(parsed_limit)
            except ValueError:
                pass
    if not isinstance(WFItemLimit, int):
        raise ValueError("WFItemLimit must be an integer.")
    if WFItemLimit < 0:
        raise ValueError("WFItemLimit must be >= 0.")

    country = str(WFCountry or "United States").strip()
    search_term_lower = WFSearchTerm.lower()

    sample_apps = [
        {
            "name": "YouTube",
            "developer": "Google LLC",
            "product_id": "544007664",
            "entity": "iPhone",
            "country": "United States",
            "genre": "Photo & Video",
            "url": "https://apps.apple.com/us/app/youtube-watch-listen-stream/id544007664",
        },
        {
            "name": "Gmail",
            "developer": "Google LLC",
            "product_id": "422689480",
            "entity": "iPhone",
            "country": "United States",
            "genre": "Productivity",
            "url": "https://apps.apple.com/us/app/gmail-email-by-google/id422689480",
        },
        {
            "name": "Google Maps",
            "developer": "Google LLC",
            "product_id": "585027354",
            "entity": "iPhone",
            "country": "United States",
            "genre": "Navigation",
            "url": "https://apps.apple.com/us/app/google-maps/id585027354",
        },
        {
            "name": "ChatGPT",
            "developer": "OpenAI",
            "product_id": "6448311069",
            "entity": "iPhone",
            "country": "United States",
            "genre": "Productivity",
            "url": "https://apps.apple.com/us/app/chatgpt/id6448311069",
        },
        {
            "name": "Qwen Chat",
            "developer": "Alibaba Cloud",
            "product_id": "6742124731",
            "entity": "iPhone",
            "country": "United States",
            "genre": "Productivity",
            "url": "https://apps.apple.com/us/app/qwen-chat/id6742124731",
        },
    ]

    if WFAttribute == "All":
        filtered_apps = [
            app for app in sample_apps
            if app["entity"] == WFEntity and (
                search_term_lower in app["name"].lower()
                or search_term_lower in app["developer"].lower()
                or search_term_lower in app["product_id"].lower()
                or search_term_lower in app["genre"].lower()
            )
        ]
    elif WFAttribute == "Product ID":
        filtered_apps = [
            app for app in sample_apps
            if app["entity"] == WFEntity and search_term_lower in app["product_id"].lower()
        ]
    else:
        filtered_apps = [
            app for app in sample_apps
            if app["entity"] == WFEntity and search_term_lower in app["developer"].lower()
        ]

    if not filtered_apps:
        slug = search_term_lower.replace(" ", "-") or "mock-app"
        filtered_apps = [
            {
                "name": WFSearchTerm,
                "developer": "Mock Developer",
                "product_id": "6000000000",
                "entity": WFEntity,
                "country": country,
                "genre": "Productivity",
                "url": f"https://apps.apple.com/us/app/{slug}/id6000000000",
            }
        ]

    output = []
    for app in filtered_apps[:WFItemLimit]:
        app_result = dict(app)
        app_result["Name"] = app_result["name"]
        app_result["Artist"] = app_result["developer"]
        app_result["Price"] = 0
        app_result["Description"] = f"Mock App Store description for {app_result['name']}."
        app_result["Rating"] = 4.8
        app_result["Version"] = "1.0.0"
        app_result["Last Updated"] = "2026-01-01"
        app_result["Release Notes"] = f"Mock release notes for {app_result['name']}."
        app_result["Store URL"] = app_result["url"]
        app_result["Artwork URL"] = "https://images.example.com/mock-app-icon.png"
        app_result["Formatted Price"] = "Free"
        app_result["search_term"] = WFSearchTerm
        app_result["search_by"] = WFAttribute
        app_result["requested_country"] = country
        output.append(app_result)

    if len(output) == 1:
        return output[0], "<none>"
    return output, "<none>"
