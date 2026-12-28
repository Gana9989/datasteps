"""Local, two-case numeric exercises for statistics, guided projects and ML."""
import contextlib
import io
import json
import math
import numbers
import traceback

class _FeedbackLog(io.StringIO):
    def write(self, text):
        remaining = max(0, 2000 - self.tell())
        if remaining:
            super().write(text[:remaining])
        return len(text)

def run_statistics(source, spec):
    config = json.loads(spec)
    tests = config["cases"]
    project = config["module"] == "projects"
    first = ""
    try:
        program = compile(source, "<editor>", "exec")
        if not tests:
            raise ValueError("Choose data with variation in both columns.")
        for i, values in enumerate(tests):
            expected = values.pop("target")
            if project:
                import pandas as pd
                import numpy as np
                frame = pd.DataFrame(values["rows"], columns=values["columns"])
                scope = {"__name__": "__main__", "df": frame, "pd": pd, "np": np}
            elif config["module"] == "ml":
                scope = {"__name__": "__main__", **values["inputs"]}
            else:
                scope = {"__name__": "__main__", **values}
            output = _FeedbackLog()
            with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
                exec(program, scope)
            result = scope.get("result")
            if isinstance(result, bool) or not isinstance(result, numbers.Real) or not math.isfinite(result):
                return json.dumps(dict(passed=False, log="Assign one finite number to result. Printing alone does not set the answer."))
            if i == 0:
                first = (output.getvalue().strip() + f"\nresult = {float(result):.9g}").strip()
            if not math.isclose(float(result), expected, rel_tol=1e-7, abs_tol=1e-9):
                if i:
                    if project:
                        message = "This result matches the preview data. Use df to calculate the answer again on a different set of rows."
                    elif config["module"] == "ml":
                        message = "Your result matches these inputs. Use the supplied variables so it works for new inputs too."
                    else:
                        message = "Your result matches this class. Try using the supplied variables so it works for a different class too."
                else:
                    message = first + f"\nExpected {expected:.9g}. Check your calculation before rounding."
                return json.dumps(dict(passed=False, log=message))
        return json.dumps(dict(passed=True, log=first + "\nBoth datasets passed."))
    except BaseException as exc:
        trace = [frame for frame in traceback.extract_tb(exc.__traceback__) if frame.filename == "<editor>"]
        line = getattr(exc, "lineno", None) or (trace[-1].lineno if trace else None)
        prefix = f"Line {line} · " if line else ""
        return json.dumps(dict(log="", error=prefix + type(exc).__name__ + ": " + str(exc)[:400]))
