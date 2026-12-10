import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from sandbox.safe_python import run_safe_python


class TestRestrictedPythonSandbox(unittest.TestCase):
    def test_valid_telugu_loop(self):
        res = run_safe_python('for i in range(1, 11):\n    print(i, end=" ")')
        self.assertTrue(res["safe"])
        self.assertEqual(res["output"], "1 2 3 4 5 6 7 8 9 10")

    def test_valid_function_and_factorial(self):
        code = (
            "def fact(n):\n"
            "    r = 1\n"
            "    for i in range(1, n + 1):\n"
            "        r *= i\n"
            "    return r\n"
            "print(fact(5))"
        )
        res = run_safe_python(code)
        self.assertTrue(res["safe"])
        self.assertEqual(res["output"], "120")

    def test_blocks_import_os(self):
        res = run_safe_python('import os\nprint(os.getcwd())')
        self.assertFalse(res["safe"])
        self.assertEqual(res["status"], "BLOCKED_BY_SANDBOX")

    def test_blocks_open_and_eval(self):
        for bad in ['open("x.txt")', 'eval("2+2")', 'exec("x=1")']:
            res = run_safe_python(bad)
            self.assertFalse(res["safe"])
            self.assertEqual(res["status"], "BLOCKED_BY_SANDBOX")

    def test_blocks_dunder_escape(self):
        res = run_safe_python('print("".__class__)')
        self.assertFalse(res["safe"])
        self.assertEqual(res["status"], "BLOCKED_BY_SANDBOX")

    def test_infinite_loop_step_limit(self):
        res = run_safe_python('while True:\n    pass')
        self.assertFalse(res["safe"])
        self.assertEqual(res["status"], "SANDBOX_RUNTIME_ERROR")


if __name__ == "__main__":
    unittest.main()
