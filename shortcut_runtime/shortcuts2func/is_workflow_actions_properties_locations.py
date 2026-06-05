def is_workflow_actions_properties_locations(
    WFContentItemPropertyName: str,
    WFInput: object,
) -> tuple[object, str]:
    """
    Get a specific property from a location object.

    Supported properties include latitude, longitude, altitude, street, city,
    state, ZIP code, region, country, phone numbers, label, URL, and name.

    Returns:
        output: the extracted property value as a standard Python value
        phone_state: "<none>"
    """
    valid_properties = {
        "Latitude",
        "Longitude",
        "Altitude",
        "Street",
        "City",
        "State",
        "ZIP Code",
        "Region",
        "Country",
        "Phone Numbers",
        "Label",
        "URL",
        "Name",
    }
    if WFContentItemPropertyName not in valid_properties:
        raise ValueError(
            f"Invalid WFContentItemPropertyName: {WFContentItemPropertyName!r}. "
            f"Expected one of: {sorted(valid_properties)}"
        )

    if WFInput is None:
        raise ValueError("WFInput is required and must be a location-like object.")

    alias_map = {
        "Latitude": ["latitude", "lat"],
        "Longitude": ["longitude", "lon", "lng"],
        "Altitude": ["altitude", "alt"],
        "Street": ["street", "address", "street_address"],
        "City": ["city", "locality"],
        "State": ["state", "province", "administrative_area"],
        "ZIP Code": ["zip_code", "zipcode", "zip", "postal_code", "postcode"],
        "Region": ["region", "sub_administrative_area", "county"],
        "Country": ["country", "country_name"],
        "Phone Numbers": ["phone_numbers", "phones", "phone", "telephone"],
        "Label": ["label"],
        "URL": ["url", "website", "link"],
        "Name": ["name", "title"],
    }

    def _get_from_mapping(data: dict, keys: list[str]) -> object:
        lowered = {}
        for key, value in data.items():
            if isinstance(key, str):
                lowered[key.lower()] = value
        for key in keys:
            if key.lower() in lowered:
                return lowered[key.lower()]
        return None

    def _get_from_object(obj: object, keys: list[str]) -> object:
        for key in keys:
            if hasattr(obj, key):
                return getattr(obj, key)
        return None

    def _normalize_output(property_name: str, value: object) -> object:
        if value is None:
            return "<none>"

        if property_name in {"Latitude", "Longitude", "Altitude"}:
            try:
                return float(value)
            except (TypeError, ValueError):
                return value

        if property_name == "Phone Numbers":
            if isinstance(value, (list, tuple, set)):
                return [str(item) for item in value]
            if isinstance(value, str):
                return [value]
            return [str(value)]

        if property_name == "URL":
            return str(value)

        if isinstance(value, (str, int, float, bool, list, tuple, dict)):
            return value

        return str(value)

    keys_to_check = alias_map[WFContentItemPropertyName]
    raw_value = None

    if isinstance(WFInput, dict):
        raw_value = _get_from_mapping(WFInput, keys_to_check)
        if raw_value is None:
            # Check nested common location containers.
            for nested_key in ("placemark", "location", "address", "metadata"):
                nested_value = _get_from_mapping(WFInput, [nested_key])
                if isinstance(nested_value, dict):
                    raw_value = _get_from_mapping(nested_value, keys_to_check)
                    if raw_value is not None:
                        break
    else:
        raw_value = _get_from_object(WFInput, keys_to_check)
        if raw_value is None:
            for nested_attr in ("placemark", "location", "address", "metadata"):
                if hasattr(WFInput, nested_attr):
                    nested_value = getattr(WFInput, nested_attr)
                    if isinstance(nested_value, dict):
                        raw_value = _get_from_mapping(nested_value, keys_to_check)
                    else:
                        raw_value = _get_from_object(nested_value, keys_to_check)
                    if raw_value is not None:
                        break

    output = _normalize_output(WFContentItemPropertyName, raw_value)
    return output, "<none>"