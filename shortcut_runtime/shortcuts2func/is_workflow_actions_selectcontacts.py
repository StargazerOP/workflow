def is_workflow_actions_selectcontacts(
        WFSelectMultiple: bool = False,
) -> tuple[object, str]:
    """
    Simulate selecting one or more contacts from the address book.

    Returns:
        output: a simulated contact dict for single selection, or a list of contact
                dicts for multiple selection
        phone_state: a phone action description
    """
    if not isinstance(WFSelectMultiple, bool):
        raise TypeError("WFSelectMultiple must be a bool.")

    if WFSelectMultiple:
        output = [
            {
                "first_name": "My",
                "last_name": "Friend_42",
                "full_name": "My_friend_42",
                "phone_number": "+1 (415) 555-0142",
                "email_address": "my_friend_42@example.com",
                "birthday": "1991-01-01",
                "company": "AAA Labs",
                "address": {
                    "street": "142 BBB Street",
                    "city": "San Francisco",
                    "state": "CA",
                    "zip_code": "111111",
                    "country": "USA",
                }
            },
            {
                "first_name": "Taylor",
                "last_name": "Brooks",
                "full_name": "Taylor Brooks",
                "phone_number": "+1 (212) 555-0188",
                "email_address": "taylor.brooks@example.com",
                "birthday": "1989-03-27",
                "company": "Bright Harbor",
                "address": {
                    "street": "18 W 34th St",
                    "city": "New York",
                    "state": "NY",
                    "zip_code": "10001",
                    "country": "USA",
                }
            },

        ]
        phone_state = "[phone action] Open Contacts picker and selecting multiple contacts."
    else:
        output = {
            "first_name": "My",
            "last_name": "Friend_42",
            "full_name": "My_friend_42",
            "phone_number": "+1 (415) 555-0142",
            "email_address": "my_friend_42@example.com",
            "birthday": "1991-01-01",
            "company": "AAA Labs",
            "address": {
                "street": "142 BBB Street",
                "city": "San Francisco",
                "state": "CA",
                "zip_code": "111111",
                "country": "USA",
            },
        }
        phone_state = "[phone action] Open Contacts picker and selecting a single contact."

    return output, phone_state
