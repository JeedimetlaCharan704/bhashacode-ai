"""
BhashaCode AI — Restricted Python AST Execution Engine (Reference Python Module)
Zero exec(), zero eval(), strict AST node whitelist, bounded loop & memory limits.
"""
import ast
import operator
import time
from typing import Any, Dict, List

MAX_STEPS = 2500
MAX_RANGE = 500
BLOCKED_NAMES = {
    "eval", "exec", "compile", "__import__", "open", "input",
    "globals", "locals", "vars", "dir", "getattr", "setattr",
    "delattr", "exit", "quit", "breakpoint", "os", "sys", "subprocess"
}

BIN_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}

CMP_OPS = {
    ast.Eq: operator.eq,
    ast.NotEq: operator.ne,
    ast.Lt: operator.lt,
    ast.LtE: operator.le,
    ast.Gt: operator.gt,
    ast.GtE: operator.ge,
    ast.In: lambda a, b: a in b,
    ast.NotIn: lambda a, b: a not in b,
}


class SandboxSecurityError(Exception):
    pass


class _BreakSignal(Exception):
    pass


class _ContinueSignal(Exception):
    pass


class _ReturnSignal(Exception):
    def __init__(self, value: Any):
        self.value = value


def _validate_ast(tree: ast.AST) -> List[str]:
    issues: List[str] = []
    allowed_nodes = (
        ast.Module, ast.Assign, ast.AugAssign, ast.Expr, ast.For, ast.While,
        ast.If, ast.Break, ast.Continue, ast.Pass, ast.FunctionDef, ast.arguments, ast.arg, ast.Return,
        ast.Name, ast.Load, ast.Store, ast.Constant, ast.List, ast.Tuple,
        ast.ListComp, ast.comprehension, ast.Subscript, ast.Slice,
        ast.BinOp, ast.UnaryOp, ast.BoolOp, ast.Compare, ast.Call,
        ast.JoinedStr, ast.FormattedValue, ast.Attribute, ast.keyword,
        ast.Add, ast.Sub, ast.Mult, ast.Div, ast.FloorDiv, ast.Mod, ast.Pow,
        ast.USub, ast.UAdd, ast.Not, ast.And, ast.Or,
        ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE, ast.In, ast.NotIn,
    )
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            issues.append("Import statements are disabled in the BhashaCode sandbox.")
        elif not isinstance(node, allowed_nodes):
            issues.append(f"Disallowed Python syntax node: {type(node).__name__}")
        elif isinstance(node, ast.Name) and (node.id in BLOCKED_NAMES or node.id.startswith("__")):
            issues.append(f"Blocked identifier: {node.id}")
        elif isinstance(node, ast.Attribute) and node.attr.startswith("__"):
            issues.append(f"Blocked dunder attribute access: {node.attr}")
    return issues


class SafePythonEvaluator:
    def __init__(self):
        self.steps = 0
        self.output: List[str] = []
        self.funcs: Dict[str, ast.FunctionDef] = {}
        self.env: Dict[str, Any] = {}

    def _tick(self):
        self.steps += 1
        if self.steps > MAX_STEPS:
            raise SandboxSecurityError(f"Execution exceeded max {MAX_STEPS} steps (loop guard).")

    def _safe_range(self, *args):
        r = range(*args)
        if len(r) > MAX_RANGE:
            raise SandboxSecurityError(f"range() exceeds max {MAX_RANGE} items.")
        return list(r)

    def _safe_print(self, *args, sep=" ", end="\n"):
        self.output.append(str(sep).join(str(a) for a in args) + str(end))

    def eval_expr(self, node: ast.AST, env: Dict[str, Any]) -> Any:
        self._tick()
        if isinstance(node, ast.Constant):
            return node.value
        if isinstance(node, ast.Name):
            if node.id not in env:
                raise NameError(f"name '{node.id}' is not defined")
            return env[node.id]
        if isinstance(node, ast.List):
            return [self.eval_expr(e, env) for e in node.elts]
        if isinstance(node, ast.Tuple):
            return tuple(self.eval_expr(e, env) for e in node.elts)
        if isinstance(node, ast.JoinedStr):
            return "".join(str(self.eval_expr(v, env)) for v in node.values)
        if isinstance(node, ast.FormattedValue):
            return self.eval_expr(node.value, env)
        if isinstance(node, ast.UnaryOp):
            val = self.eval_expr(node.operand, env)
            if isinstance(node.op, ast.USub):
                return -val
            if isinstance(node.op, ast.UAdd):
                return +val
            if isinstance(node.op, ast.Not):
                return not val
        if isinstance(node, ast.BinOp):
            l = self.eval_expr(node.left, env)
            r = self.eval_expr(node.right, env)
            if isinstance(node.op, ast.Mult) and isinstance(l, str) and isinstance(r, int):
                return l * max(0, min(200, r))
            return BIN_OPS[type(node.op)](l, r)
        if isinstance(node, ast.BoolOp):
            if isinstance(node.op, ast.And):
                res = True
                for v in node.values:
                    res = self.eval_expr(v, env)
                    if not res:
                        return res
                return res
            res = False
            for v in node.values:
                res = self.eval_expr(v, env)
                if res:
                    return res
            return res
        if isinstance(node, ast.Compare):
            left = self.eval_expr(node.left, env)
            for op, comp in zip(node.ops, node.comparators):
                right = self.eval_expr(comp, env)
                if not CMP_OPS[type(op)](left, right):
                    return False
                left = right
            return True
        if isinstance(node, ast.Subscript):
            target = self.eval_expr(node.value, env)
            if isinstance(node.slice, ast.Slice):
                lo = self.eval_expr(node.slice.lower, env) if node.slice.lower else None
                hi = self.eval_expr(node.slice.upper, env) if node.slice.upper else None
                st = self.eval_expr(node.slice.step, env) if node.slice.step else None
                return target[slice(lo, hi, st)]
            return target[self.eval_expr(node.slice, env)]
        if isinstance(node, ast.Call):
            args = [self.eval_expr(a, env) for a in node.args]
            kwargs = {kw.arg: self.eval_expr(kw.value, env) for kw in node.keywords if kw.arg}
            if isinstance(node.func, ast.Attribute):
                obj = self.eval_expr(node.func.value, env)
                attr = node.func.attr
                if isinstance(obj, list) and attr in {"append", "pop", "sort", "reverse"}:
                    return getattr(obj, attr)(*args)
                if isinstance(obj, str) and attr in {"upper", "lower", "strip", "split", "join", "replace"}:
                    return getattr(obj, attr)(*args)
                raise SandboxSecurityError(f"Blocked method call: .{attr}()")
            if isinstance(node.func, ast.Name):
                fn = node.func.id
                builtins_map = {
                    "print": self._safe_print,
                    "range": self._safe_range,
                    "len": len, "sum": sum, "min": min, "max": max,
                    "abs": abs, "round": round, "int": int, "float": float,
                    "str": str, "bool": bool, "list": list, "sorted": sorted,
                    "reversed": lambda x: list(reversed(x)),
                    "enumerate": lambda x: list(enumerate(x)),
                }
                if fn in builtins_map:
                    return builtins_map[fn](*args, **kwargs)
                if fn in self.funcs:
                    fdef = self.funcs[fn]
                    local_env = dict(self.env)
                    for p, val in zip(fdef.args.args, args):
                        local_env[p.arg] = val
                    try:
                        for b in fdef.body:
                            self.exec_stmt(b, local_env)
                    except _ReturnSignal as ret:
                        return ret.value
                    return None
                raise SandboxSecurityError(f"Function '{fn}' is not allowed.")
        raise SandboxSecurityError(f"Unsupported expression: {type(node).__name__}")

    def exec_stmt(self, node: ast.AST, env: Dict[str, Any]):
        self._tick()
        if isinstance(node, ast.Expr):
            self.eval_expr(node.value, env)
        elif isinstance(node, ast.Assign):
            val = self.eval_expr(node.value, env)
            for t in node.targets:
                if isinstance(t, ast.Name):
                    env[t.id] = val
        elif isinstance(node, ast.AugAssign):
            if isinstance(node.target, ast.Name):
                cur = env[node.target.id]
                env[node.target.id] = BIN_OPS[type(node.op)](cur, self.eval_expr(node.value, env))
        elif isinstance(node, ast.If):
            branch = node.body if self.eval_expr(node.test, env) else node.orelse
            for s in branch:
                self.exec_stmt(s, env)
        elif isinstance(node, ast.For):
            iterable = self.eval_expr(node.iter, env)
            for item in iterable:
                if isinstance(node.target, ast.Name):
                    env[node.target.id] = item
                try:
                    for s in node.body:
                        self.exec_stmt(s, env)
                except _ContinueSignal:
                    continue
                except _BreakSignal:
                    break
        elif isinstance(node, ast.While):
            while self.eval_expr(node.test, env):
                try:
                    for s in node.body:
                        self.exec_stmt(s, env)
                except _ContinueSignal:
                    continue
                except _BreakSignal:
                    break
        elif isinstance(node, ast.FunctionDef):
            self.funcs[node.name] = node
        elif isinstance(node, ast.Return):
            raise _ReturnSignal(self.eval_expr(node.value, env) if node.value else None)
        elif isinstance(node, ast.Break):
            raise _BreakSignal()
        elif isinstance(node, ast.Continue):
            raise _ContinueSignal()
        elif isinstance(node, ast.Pass):
            pass


def run_safe_python(code: str) -> Dict[str, Any]:
    t0 = time.perf_counter()
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        return {"safe": False, "status": "SYNTAX_ERROR", "output": "", "error": str(e)}

    issues = _validate_ast(tree)
    if issues:
        return {
            "safe": False,
            "status": "BLOCKED_BY_SANDBOX",
            "output": "",
            "error": "; ".join(issues),
            "blocked": issues,
        }

    ev = SafePythonEvaluator()
    try:
        for stmt in tree.body:
            ev.exec_stmt(stmt, ev.env)
        return {
            "safe": True,
            "status": "EXECUTED_SAFELY",
            "output": "".join(ev.output).strip(),
            "steps": ev.steps,
            "ms": round((time.perf_counter() - t0) * 1000, 2),
        }
    except Exception as e:
        return {
            "safe": False,
            "status": "SANDBOX_RUNTIME_ERROR",
            "output": "".join(ev.output).strip(),
            "error": str(e),
            "steps": ev.steps,
        }
