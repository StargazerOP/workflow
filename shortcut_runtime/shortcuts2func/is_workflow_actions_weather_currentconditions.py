def is_workflow_actions_weather_currentconditions(
    WFWeatherCustomLocation: object = None,
) -> tuple[object, str]:
    """
    Get the current weather conditions for a specified location.

    Since real device weather access is not available in plain Python here, this
    function returns a mock weather-conditions dictionary that mirrors common
    Apple Shortcuts weather properties, plus a phone action description.

    Returns:
        output: a mock weather conditions dictionary
        phone_state: English phone action description beginning with "[phone action]"
    """
    from datetime import datetime, timedelta

    def _normalize_location(location: object) -> tuple[str, dict]:
        # Normalize incoming location-like input into a human-readable description
        # and a lightweight structured location payload for the mock result.
        if location is None:
            return "the current location", {"isCurrentLocation": True}

        if isinstance(location, dict):
            if location.get("isCurrentLocation") is True:
                return "the current location", {"isCurrentLocation": True}

            latitude = location.get("latitude", location.get("lat"))
            longitude = location.get("longitude", location.get("lon"))
            name = location.get("name") or location.get("title") or location.get("address")

            normalized = {}
            if latitude is not None:
                normalized["latitude"] = latitude
            if longitude is not None:
                normalized["longitude"] = longitude
            if name:
                normalized["name"] = str(name)

            if latitude is not None and longitude is not None and name:
                return f"{name} (latitude {latitude}, longitude {longitude})", normalized
            if latitude is not None and longitude is not None:
                return f"latitude {latitude}, longitude {longitude}", normalized
            if name:
                return str(name), normalized

            return "the specified custom location", location

        return str(location), {"query": str(location)}

    location_description, normalized_location = _normalize_location(WFWeatherCustomLocation)

    # Build deterministic mock timestamps.
    now = datetime.utcnow().replace(microsecond=0)
    sunrise = now.replace(hour=6, minute=24, second=0)
    sunset = now.replace(hour=18, minute=47, second=0)

    if sunrise > now + timedelta(hours=12):
        sunrise = sunrise - timedelta(days=1)
    if sunset < now - timedelta(hours=12):
        sunset = sunset + timedelta(days=0)

    # Return a mock weather object shaped like a practical Python dictionary.
    # The keys intentionally follow common Apple Shortcuts weather property names.
    output = {
        "Condition": "Partly Cloudy",
        "Temperature": 24.5,
        "Feels Like": 26.0,
        "High": 28.0,
        "Low": 19.0,
        "Humidity": 0.68,
        "Dew Point": 18.1,
        "Pressure": 1012.4,
        "Visibility": 10.0,
        "Wind Speed": "14.2 km/h",
        "Wind Gust": 21.8,
        "Wind Direction": 140,
        "UV Index": 5,
        "Cloud Cover": 0.42,
        "Precipitation Chance": 0.35,
        "Precipitation Amount": 1.2,
        "Sunrise": sunrise.isoformat() + "Z",
        "Sunset": sunset.isoformat() + "Z",
        "Sunrise Time": sunrise.isoformat() + "Z",
        "Sunset Time": sunset.isoformat() + "Z",
        "Air Quality Index": 42,
        "Air Quality Category": "Good",
        "Location": normalized_location,
        "Attribution": "Mock weather data generated for shortcut simulation",
        "Observation Time": now.isoformat() + "Z",
    }

    phone_state = f"[phone action] Get the current weather conditions for {location_description}."
    return output, phone_state
