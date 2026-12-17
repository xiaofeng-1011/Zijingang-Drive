"""Run all regressions, or e.g. python verify.py touch.cjs environment.cjs."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HTML = ROOT / "Zijingang-Drive-23.html"
REPORT = ROOT / "verification.json"
TESTS = (
    "vehicle.mjs", "camera.mjs", "timing.mjs", "records.mjs", "contact.mjs",
    "courses.mjs", "corner.mjs", "clock.mjs", "climate.mjs", "quality.mjs", "environment.cjs",
    "touch.cjs", "garage.cjs", "tour.cjs", "mapfix.cjs", "campus.cjs", "session.cjs",
    "hud.cjs", "impact.cjs", "browser.cjs", "views.cjs", "districts.cjs",
    "weather.cjs", "daycycle.cjs", "v21.cjs", "interface.cjs",
)


def digest():
    return hashlib.sha256(HTML.read_bytes()).hexdigest()


def verify(selected):
    sha = digest()
    report = {"sha256": sha, "tests": {}}
    if selected and REPORT.exists():
        previous = json.loads(REPORT.read_text(encoding="utf-8"))
        if previous.get("sha256") == sha:
            report["tests"] = {k: v for k, v in previous["tests"].items() if k in TESTS}
    failures = []
    for case in selected or TESTS:
        print("starting", case, flush=True)
        result = subprocess.run(
            ["node", str(ROOT / "tests" / case)], cwd=ROOT,
            capture_output=True, encoding="utf-8", errors="replace",
        )
        if digest() != sha:
            raise RuntimeError("Offline HTML changed during test. Rebuild and run again.")
        report["tests"][case] = {
            "exit": result.returncode,
            "stdout": result.stdout[-4000:],
            "stderr": result.stderr[-4000:],
        }
        REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(case, result.returncode, result.stdout[-200:], result.stderr[-500:], flush=True)
        if result.returncode:
            failures.append(case)
    if failures:
        print("Failed:", ", ".join(failures))
    return bool(failures)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tests", nargs="*", help="Test filenames. Default runs all tests.")
    names = [Path(s).name for s in parser.parse_args().tests]
    unknown = [name for name in names if name not in TESTS]
    if unknown:
        parser.error("Unknown tests: " + ", ".join(unknown))
    raise SystemExit(verify(names))
