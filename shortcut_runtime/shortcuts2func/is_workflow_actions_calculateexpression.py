def is_workflow_actions_calculateexpression(
    Input: object,
    CustomOutputName: str | None = None,
) -> tuple[object, str]:
    """
    Parse and evaluate a mathematical expression and return its numeric result.
    """
    import ast
    import datetime
    import operator
    import re

    _ = CustomOutputName
    if Input is None:
        raise ValueError("Input is required and must be a mathematical expression.")

    expression = str(Input).strip()
    if not expression:
        raise ValueError("Input expression cannot be empty.")

    def _parse_time_like(value: str) -> datetime.datetime | None:
        candidate = value.strip()
        for fmt in (
            "%Y-%m-%d, %I:%M %p",
            "%Y-%m-%d %H:%M",
            "%I:%M %p",
            "%H:%M",
        ):
            try:
                parsed = datetime.datetime.strptime(candidate, fmt)
                if fmt in {"%I:%M %p", "%H:%M"}:
                    return datetime.datetime(2026, 4, 24, parsed.hour, parsed.minute)
                return parsed
            except ValueError:
                continue
        return None

    time_expr_match = re.fullmatch(r"\s*(.+?)\s*\*\s*60\s*\+\s*(.+?)\s*", expression)
    if time_expr_match:
        left_dt = _parse_time_like(time_expr_match.group(1))
        right_dt = _parse_time_like(time_expr_match.group(2))
        if left_dt is not None and right_dt is not None:
            return left_dt.hour * 60 + right_dt.minute, "<none>"

    normalized_expression = expression
    normalized_expression = normalized_expression.replace("袔袙", "/")
    normalized_expression = normalized_expression.replace("脳", "*")
    normalized_expression = normalized_expression.replace("梅", "/")
    normalized_expression = normalized_expression.replace("鈭?", "-")
    normalized_expression = normalized_expression.replace("?", "/")
    normalized_expression = normalized_expression.replace(" x ", "*")
    normalized_expression = normalized_expression.replace("x(", "*(")
    normalized_expression = normalized_expression.replace(")x", ")*")
    normalized_expression = normalized_expression.replace(") (", ")*(")
    normalized_expression = re.sub(r"(?<=\d)\s*x\s*(?=[(\d-])", "*", normalized_expression)
    normalized_expression = re.sub(r"(?<=\))\s*x\s*(?=[(\d-])", "*", normalized_expression)
    normalized_expression = re.sub(r"\s+", "", normalized_expression)
    normalized_expression = re.sub(r"(\d+(?:\.\d+)?)%", lambda m: f"({m.group(1)}/100)", normalized_expression)
    normalized_expression = re.sub(r"(?<![\d.])0+(\d+)(?![\d.])", r"\1", normalized_expression)

    allowed_binary_ops = {
        ast.Add: operator.add,
        ast.Sub: operator.sub,
        ast.Mult: operator.mul,
        ast.Div: operator.truediv,
        ast.BitXor: operator.pow,
    }
    allowed_unary_ops = {
        ast.UAdd: operator.pos,
        ast.USub: operator.neg,
    }

    def eval_node(node: ast.AST) -> int | float:
        if isinstance(node, ast.Expression):
            return eval_node(node.body)
        if isinstance(node, ast.Constant):
            if isinstance(node.value, (int, float)) and not isinstance(node.value, bool):
                return node.value
            raise ValueError("Expression contains unsupported constant values.")
        if isinstance(node, ast.Num):
            if isinstance(node.n, (int, float)) and not isinstance(node.n, bool):
                return node.n
            raise ValueError("Expression contains unsupported numeric values.")
        if isinstance(node, ast.BinOp):
            op_type = type(node.op)
            if op_type not in allowed_binary_ops:
                raise ValueError(f"Unsupported operator: {op_type.__name__}")
            return allowed_binary_ops[op_type](eval_node(node.left), eval_node(node.right))
        if isinstance(node, ast.UnaryOp):
            op_type = type(node.op)
            if op_type not in allowed_unary_ops:
                raise ValueError(f"Unsupported unary operator: {op_type.__name__}")
            return allowed_unary_ops[op_type](eval_node(node.operand))
        raise ValueError(f"Unsupported expression element: {type(node).__name__}")

    try:
        parsed = ast.parse(normalized_expression, mode="eval")
        output = eval_node(parsed)
    except ZeroDivisionError:
        raise ValueError("Division by zero is not allowed.")
    except SyntaxError as exc:
        raise ValueError(f"Invalid mathematical expression: {expression}") from exc

    return output, "<none>"
