"""Package a verified stand-alone release and reproduce the HTML from the ZIP."""
import json
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from verify import ROOT, HTML, REPORT, TESTS, digest

report = json.loads(REPORT.read_text(encoding="utf-8"))
if report["sha256"] != digest():
    raise RuntimeError("HTML hash mismatch. Run verify.py on this build.")
missing = [t for t in TESTS if report["tests"].get(t, {}).get("exit") != 0]
if missing:
    raise RuntimeError("Failed or untested: " + ", ".join(missing))

archive = HTML.with_suffix(".zip")
with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as package:
    for folder in ("src", "vendor", "tests", "assets"):
        for path in sorted((ROOT / folder).glob("*")):
            if path.is_file():
                package.write(path, path.relative_to(ROOT))
    for pattern in ("complete*.png", "v23-*.json", "index.html"):
        for path in (ROOT / "review").glob(pattern):
            package.write(path, path.relative_to(ROOT))
    for name in (
        HTML.name, "tracks.json", "report.py", "audit/changes.json", "build.py", "build-web.py", "bundle.py", "README.md", REPORT.name,
        "export-map.py", "export-campus.py", "extract.py", "verify.py", "courses.py", "cars.py",
    ):
        package.write(ROOT / name, name)

with tempfile.TemporaryDirectory() as tmp:
    with zipfile.ZipFile(archive) as package:
        print(len(package.namelist()), "files")
        if package.testzip() or package.read(HTML.name) != HTML.read_bytes():
            raise RuntimeError("Archive verification failed")
        package.extractall(tmp, [n for n in package.namelist() if n != HTML.name])
    subprocess.run([sys.executable, "build.py"], cwd=tmp, check=True)
    if (Path(tmp) / HTML.name).read_bytes() != HTML.read_bytes():
        raise RuntimeError("HTML rebuild mismatch")
print("Verified rebuild", report["sha256"], HTML.stat().st_size, archive.stat().st_size)
