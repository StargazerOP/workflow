def is_workflow_actions_choosefromlist(
    WFInput: object,
    WFChooseFromListActionPrompt: str = "",
    WFChooseFromListActionSelectMultiple: bool = False,
    WFChooseFromListActionSelectAll: bool = False,
) -> tuple[object, str]:
    """
    Present a list of items for user selection and return the chosen item(s).

    Because real interactive user choice cannot be executed in plain Python here,
    this function deterministically returns the first item (or all items when
    Select All is enabled), while also returning a phone action description of
    the UI behavior.

    Returns:
        output: the first item, or a deterministic list of items for multi-select
        phone_state: a phone action string describing the required user interaction
    """
    if not isinstance(WFChooseFromListActionPrompt, str):
        WFChooseFromListActionPrompt = str(WFChooseFromListActionPrompt)

    if not isinstance(WFChooseFromListActionSelectMultiple, bool):
        raise TypeError("WFChooseFromListActionSelectMultiple must be a bool")

    if not isinstance(WFChooseFromListActionSelectAll, bool):
        raise TypeError("WFChooseFromListActionSelectAll must be a bool")

    if WFInput is None:
        raise ValueError("WFInput is required")

    selected_key = None
    if isinstance(WFInput, dict):
        items = list(WFInput.keys())
    elif isinstance(WFInput, list):
        items = WFInput
    elif isinstance(WFInput, tuple):
        items = list(WFInput)
    else:
        items = [WFInput]

    if len(items) == 0:
        raise ValueError("WFInput must contain at least one item")

    if not WFChooseFromListActionSelectMultiple and WFChooseFromListActionSelectAll:
        WFChooseFromListActionSelectAll = False

    if WFChooseFromListActionSelectMultiple:
        if WFChooseFromListActionSelectAll:
            output = list(items)
        else:
            output = items[:2]
    else:
        output = items[0]

    if isinstance(WFInput, dict):
        if WFChooseFromListActionSelectMultiple:
            resolved_outputs = []
            for item in output:
                selected_key = str(item)
                selected_value = WFInput[selected_key]
                if isinstance(selected_value, dict):
                    selected_value = dict(selected_value)
                    selected_value.setdefault("Name", selected_key)
                    selected_value.setdefault("Value", selected_key)
                resolved_outputs.append(selected_value)
            output = resolved_outputs
        else:
            selected_key = str(output)
            selected_value = WFInput[selected_key]
            if isinstance(selected_value, dict):
                selected_value = dict(selected_value)
                selected_value.setdefault("Name", selected_key)
                selected_value.setdefault("Value", selected_key)
                output = selected_value
            else:
                output = selected_value

    prompt_part = f' Prompt: "{WFChooseFromListActionPrompt}".' if WFChooseFromListActionPrompt else ""
    selection_mode = "multiple selection" if WFChooseFromListActionSelectMultiple else "single selection"
    select_all_part = " Show a Select All option." if WFChooseFromListActionSelectMultiple and WFChooseFromListActionSelectAll else ""

    preview_items = ", ".join(str(item) for item in items[:5])
    if len(items) > 5:
        preview_items += ", ..."

    phone_state = (
        f"[phone action] Present a choose-from-list menu with {len(items)} item(s) for {selection_mode}."
        f"{prompt_part}{select_all_part} Items include: {preview_items}"
    )

    return output, phone_state
