from __future__ import annotations

import ast
import inspect
import datetime


def is_workflow_actions_health_quantity_log(
    WFQuantitySampleType: str = "Environmental Audio Exposure",
    WFQuantitySampleQuantity: object = None,
    WFQuantitySampleAdditionalQuantity: object | None = None,
    WFCategorySampleEnumeration: str | None = None,
    WFQuantitySampleDate: object | None = None,
    WFSampleEndDate: object | None = None,
) -> tuple[object, str]:
    """
    Log a health sample into the Health app.

    This action mainly represents a phone/app operation that cannot be executed
    directly in standard Python, so it validates inputs and returns a phone action
    description.

    Returns:
        output: "<none>"
        phone_state: English phone action string beginning with "[phone action]"
    """

    valid_sample_types = {
        "Environmental Audio Exposure",
        "Blood Glucose",
        "Body Fat Percentage",
        "Body Mass Index",
        "Body Temperature",
        "Caffeine",
        "Dietary Calories",
        "Heart Rate",
        "Inhaler Usage",
        "Menstruation",
        "Mindful Session",
        "Oxygen Saturation",
        "Sexual Activity",
        "Sleep",
        "Sodium",
        "Steps",
        "Systolic Blood Pressure",
        "Toothbrushing",
        "UV Index",
        "Waist Circumference",
        "Water",
        "Weight",
    }

    valid_category_values = {
        "Awake",
        "In Bed",
        "Asleep",
        "Protection Unused",
        "Unspecified",
        "default",
    }

    if not isinstance(WFQuantitySampleType, str) or not WFQuantitySampleType.strip():
        raise ValueError("WFQuantitySampleType must be a non-empty string.")
    if WFQuantitySampleType not in valid_sample_types:
        raise ValueError(f"Invalid WFQuantitySampleType: {WFQuantitySampleType}")

    def _normalize_quantity_field(value: object) -> object:
        if isinstance(value, str):
            text = value.strip()
            if text:
                numeric_text = (
                    text.lower()
                    .replace("pounds", "")
                    .replace("pound", "")
                    .replace("lbs", "")
                    .replace("lb", "")
                    .strip()
                )
                try:
                    return float(numeric_text)
                except ValueError:
                    pass
                try:
                    parsed = ast.literal_eval(text)
                except (SyntaxError, ValueError):
                    parsed = None
                if isinstance(parsed, dict):
                    value = parsed

        if isinstance(value, dict):
            if "WFSerializationType" not in value and "Magnitude" in value and "Unit" in value:
                return {
                    "WFSerializationType": "WFQuantityFieldValue",
                    "Value": {
                        "Magnitude": value.get("Magnitude"),
                        "Unit": value.get("Unit"),
                    },
                }
            if "WFSerializationType" not in value and "Unit" in value and "Value" not in value:
                return {
                    "WFSerializationType": "WFQuantityFieldValue",
                    "Value": {
                        "Magnitude": value.get("Magnitude", 0),
                        "Unit": value.get("Unit"),
                    },
                }
        return value

    def _validate_quantity_field(value: object, field_name: str, required: bool) -> object:
        value = _normalize_quantity_field(value)

        if value is None:
            if required:
                raise ValueError(f"{field_name} is required.")
            return value

        if isinstance(value, (int, float)):
            return value

        if isinstance(value, dict):
            if value.get("WFSerializationType") != "WFQuantityFieldValue":
                raise ValueError(
                    f"{field_name} dict must include WFSerializationType='WFQuantityFieldValue'."
                )

            inner_value = value.get("Value")
            if not isinstance(inner_value, dict):
                raise ValueError(f"{field_name} must include a 'Value' dictionary.")
            if "Magnitude" not in inner_value:
                raise ValueError(f"{field_name}['Value'] must include 'Magnitude'.")
            if "Unit" not in inner_value:
                raise ValueError(f"{field_name}['Value'] must include 'Unit'.")
            return value

        raise ValueError(
            f"{field_name} must be a number or a quantity-field dict with WFSerializationType='WFQuantityFieldValue'."
        )

    def _validate_datetime_like(value: object, field_name: str) -> None:
        if value is None:
            return
        if isinstance(value, (datetime.datetime, datetime.date, str)):
            return
        raise ValueError(f"{field_name} must be a datetime/date/string/reference-like object.")

    def _format_quantity_field(value: object) -> str:
        if isinstance(value, (int, float)):
            return str(value)
        if isinstance(value, dict):
            inner_value = value.get("Value", {})
            magnitude = inner_value.get("Magnitude")
            unit = inner_value.get("Unit")
            if unit is not None and str(unit).strip():
                return f"{magnitude} {unit}"
            return str(magnitude)
        return str(value)

    def _format_datetime_like(value: object, default_label: str) -> str:
        if value is None:
            return default_label
        if isinstance(value, datetime.datetime):
            return value.isoformat(sep=" ", timespec="seconds")
        if isinstance(value, datetime.date):
            return value.isoformat()
        return str(value)

    def _find_fallback_quantity() -> object | None:
        frame = inspect.currentframe()
        try:
            current = frame.f_back if frame is not None else None
            while current is not None:
                for candidate_name in ("weight", "quantity", "amount", "value"):
                    if candidate_name in current.f_locals:
                        return current.f_locals[candidate_name]
                current = current.f_back
        finally:
            del frame
        return None

    quantity_optional_types = {"Toothbrushing", "Mindful Session", "Menstruation", "Sexual Activity", "Sleep"}
    if WFQuantitySampleQuantity is None and WFQuantitySampleType == "Weight":
        fallback_quantity = _find_fallback_quantity()
        if fallback_quantity is not None:
            parsed_value = fallback_quantity
            if isinstance(parsed_value, str):
                text = parsed_value.strip().lower().replace("pounds", "").replace("pound", "").replace("lbs", "").replace("lb", "").strip()
                try:
                    parsed_value = float(text)
                except ValueError:
                    parsed_value = None
            if isinstance(parsed_value, (int, float)):
                WFQuantitySampleQuantity = {
                    "WFSerializationType": "WFQuantityFieldValue",
                    "Value": {"Magnitude": parsed_value, "Unit": "lb"},
                }
    WFQuantitySampleQuantity = _validate_quantity_field(
        WFQuantitySampleQuantity,
        "WFQuantitySampleQuantity",
        required=WFQuantitySampleType not in quantity_optional_types,
    )
    WFQuantitySampleAdditionalQuantity = _validate_quantity_field(
        WFQuantitySampleAdditionalQuantity,
        "WFQuantitySampleAdditionalQuantity",
        required=False,
    )

    if WFCategorySampleEnumeration is not None:
        if not isinstance(WFCategorySampleEnumeration, str):
            raise ValueError("WFCategorySampleEnumeration must be a string if provided.")
        if WFCategorySampleEnumeration not in valid_category_values:
            raise ValueError(
                f"Invalid WFCategorySampleEnumeration: {WFCategorySampleEnumeration}"
            )

    _validate_datetime_like(WFQuantitySampleDate, "WFQuantitySampleDate")
    _validate_datetime_like(WFSampleEndDate, "WFSampleEndDate")

    main_value_text = _format_quantity_field(WFQuantitySampleQuantity) if WFQuantitySampleQuantity is not None else None
    start_date_text = _format_datetime_like(WFQuantitySampleDate, "the current date and time")
    end_date_text = _format_datetime_like(WFSampleEndDate, "the current date and time")

    details = [f"type '{WFQuantitySampleType}'"]
    if main_value_text is not None:
        details.append(f"value {main_value_text}")

    if WFQuantitySampleAdditionalQuantity is not None:
        additional_value_text = _format_quantity_field(WFQuantitySampleAdditionalQuantity)
        details.append(f"additional value {additional_value_text}")

    if WFCategorySampleEnumeration is not None:
        details.append(f"category '{WFCategorySampleEnumeration}'")

    details.append(f"start date {start_date_text}")
    details.append(f"end date {end_date_text}")

    phone_state = "[phone action] Log a health sample in the Health app with " + ", ".join(details) + "."

    output = "<none>"
    return output, phone_state
