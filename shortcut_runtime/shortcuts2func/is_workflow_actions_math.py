def is_workflow_actions_math(
    WFMathOperation: str = "+",
    WFInput: object | None = None,
    WFMathOperand: object | None = None,
    WFScientificMathOperation: object | None = None,
    WFScientificMathOperand: object | None = None,
    CustomOutputName: object | None = None,
    **kwargs: object,
) -> tuple[object, str]:
    import math
    import re

    _ = CustomOutputName, kwargs

    def _to_number(value: object, param_name: str) -> float:
        if value is None:
            raise ValueError(f"{param_name} is required for this operation.")
        if isinstance(value, bool):
            return float(value)
        if isinstance(value, (list, tuple)):
            if len(value) == 0:
                raise ValueError(f"{param_name} must contain at least one numeric item when a list/tuple is provided.")
            return _to_number(value[0], param_name)
        if isinstance(value, (int, float)):
            return float(value)
        if isinstance(value, str):
            s = value.strip().replace("\uFFFC", "").strip()
            if not s:
                return 0.0
            if re.fullmatch(r"-?\d{1,3}(?:,\d{3})+(?:\.\d+)?", s):
                s = s.replace(",", "")
            elif "," in s and "." not in s and s.count(",") == 1:
                left, right = s.split(",", 1)
                if right.isdigit() and len(right) != 3:
                    s = f"{left}.{right}"
                else:
                    s = s.replace(",", "")
            elif "," in s and "." not in s:
                s = s.replace(",", "")
            try:
                return float(s)
            except ValueError as exc:
                raise ValueError(f"{param_name} must be numeric, got {value!r}.") from exc
        raise ValueError(f"{param_name} must be a number or numeric string, got {type(value).__name__}.")

    def _finalize_number(value: float) -> int | float:
        return int(value) if isinstance(value, float) and value.is_integer() else value

    scientific_markers = {"?", "…", "бн", "SCI", "閳?"}
    multiply_markers = {"*", "×", "脳", "鑴?"}
    divide_markers = {"/", "÷", "梅", "姊?"}

    operation = str(WFMathOperation)
    if operation in scientific_markers and WFScientificMathOperation is not None:
        operation = "SCI"
    elif operation in multiply_markers:
        operation = "*"
    elif operation in divide_markers:
        operation = "/"

    valid_basic_operations = {"+", "-", "*", "/", "SCI"}
    if operation not in valid_basic_operations:
        if WFScientificMathOperation is not None:
            operation = "SCI"
        else:
            operation = "*"

    if operation in {"+", "-", "*", "/"}:
        left = _to_number(WFInput, "WFInput")
        right = _to_number(WFMathOperand, "WFMathOperand")
        if operation == "+":
            output = left + right
        elif operation == "-":
            output = left - right
        elif operation == "*":
            output = left * right
        else:
            if right == 0:
                raise ValueError("Division by zero is not allowed.")
            output = left / right
        return _finalize_number(output), "<none>"

    scientific_operation = WFScientificMathOperation
    if callable(scientific_operation):
        scientific_operation = "abs(x)"
    elif scientific_operation is not None:
        scientific_operation = str(scientific_operation)

    scientific_aliases = {
        "√x": "sqrt(x)",
        "sqrt(x)": "sqrt(x)",
        "√": "sqrt(x)",
        "cube root": "cuberoot(x)",
    }
    scientific_operation = scientific_aliases.get(scientific_operation, scientific_operation)

    valid_scientific_operations = {
        "Modulus",
        "x^2",
        "x^3",
        "x^y",
        "e^x",
        "10^x",
        "ln(x)",
        "log(x)",
        "sqrt(x)",
        "cuberoot(x)",
        "閳",
        "閳硧",
        "x!",
        "sin(x)",
        "cos(x)",
        "tan(x)",
        "abs(x)",
    }
    if scientific_operation not in valid_scientific_operations:
        raise ValueError(
            f"WFScientificMathOperation is required and must be one of {sorted(valid_scientific_operations)} when WFMathOperation represents a scientific op."
        )

    x = _to_number(WFInput, "WFInput")
    if scientific_operation == "Modulus":
        operand = _to_number(
            WFScientificMathOperand if WFScientificMathOperand is not None else WFMathOperand,
            "WFScientificMathOperand",
        )
        if operand == 0:
            raise ValueError("Modulus by zero is not allowed.")
        output = x % operand
    elif scientific_operation == "x^2":
        output = x ** 2
    elif scientific_operation == "x^3":
        output = x ** 3
    elif scientific_operation == "x^y":
        exponent = _to_number(
            WFScientificMathOperand if WFScientificMathOperand is not None else WFMathOperand,
            "WFScientificMathOperand",
        )
        output = x ** exponent
    elif scientific_operation == "e^x":
        output = math.exp(x)
    elif scientific_operation == "10^x":
        output = 10 ** x
    elif scientific_operation == "ln(x)":
        if x <= 0:
            raise ValueError("ln(x) is only defined for x > 0.")
        output = math.log(x)
    elif scientific_operation == "log(x)":
        if x <= 0:
            raise ValueError("log(x) is only defined for x > 0.")
        output = math.log10(x)
    elif scientific_operation in {"閳", "sqrt(x)"}:
        if x < 0:
            raise ValueError("閳 is only defined for x >= 0 in real numbers.")
        output = math.sqrt(x)
    elif scientific_operation in {"閳硧", "cuberoot(x)"}:
        output = x ** (1 / 3) if x >= 0 else -((-x) ** (1 / 3))
    elif scientific_operation == "x!":
        if not float(x).is_integer() or x < 0:
            raise ValueError("x! is only defined for non-negative integers.")
        output = math.factorial(int(x))
    elif scientific_operation == "sin(x)":
        output = math.sin(x)
    elif scientific_operation == "cos(x)":
        output = math.cos(x)
    elif scientific_operation == "tan(x)":
        output = math.tan(x)
    else:
        output = abs(x)

    return _finalize_number(output), "<none>"
