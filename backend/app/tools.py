"""Modular LangChain tools available to the LangGraph workflow."""

import ast
import operator
from datetime import datetime, timezone

from langchain_core.tools import tool

_ALLOWED_OPERATORS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
    ast.USub: operator.neg,
    ast.UAdd: operator.pos,
}


def _safe_eval_node(node: ast.AST) -> float:
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.BinOp) and type(node.op) in _ALLOWED_OPERATORS:
        left = _safe_eval_node(node.left)
        right = _safe_eval_node(node.right)
        return _ALLOWED_OPERATORS[type(node.op)](left, right)
    if isinstance(node, ast.UnaryOp) and type(node.op) in _ALLOWED_OPERATORS:
        operand = _safe_eval_node(node.operand)
        return _ALLOWED_OPERATORS[type(node.op)](operand)
    raise ValueError("Unsupported mathematical expression")


@tool
def get_current_datetime() -> str:
    """Get the current date and time in UTC and local server time."""
    now_utc = datetime.now(timezone.utc)
    now_local = datetime.now()
    return (
        f"Local time: {now_local.strftime('%Y-%m-%d %H:%M:%S')} | "
        f"UTC time: {now_utc.strftime('%Y-%m-%d %H:%M:%S UTC')}"
    )


@tool
def calculate_expression(expression: str) -> str:
    """Safely evaluate a basic arithmetic expression (e.g., '24 * (15 + 3) / 2')."""
    try:
        tree = ast.parse(expression.strip(), mode="eval")
        result = _safe_eval_node(tree.body)
        if result.is_integer():
            return str(int(result))
        return str(round(result, 8))
    except Exception as exc:
        return f"Could not evaluate expression '{expression}': {exc}"


TOOLS = [get_current_datetime, calculate_expression]
