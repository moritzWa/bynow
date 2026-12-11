"""Package tracked runtime assets from a commit, never from the user's checkout."""
import argparse
import io
import json
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILES = ("manifest.json", "background.js", "newtab.html", "newtab.css", "newtab.js",
         "onboarding.html", "onboarding.css", "onboarding.js", "theme.css",
         "sample/sample-profile.json")
DIRS = ("icons", "data", "lib")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--ref", default="HEAD")
    args = parser.parse_args()
    archive = subprocess.check_output(["git", "archive", "--format=zip", args.ref, "--", *FILES, *DIRS], cwd=ROOT)
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        files = {p for p in z.namelist() if not p.endswith("/")}
        assert set(FILES) <= files
        assert all(p in FILES or p.startswith(("data/", "lib/")) and p.endswith(".js") or p.startswith("icons/") and p.endswith(".png") for p in files)
        manifest = json.loads(z.read("manifest.json"))
        assert set(manifest["icons"].values()) <= files
        assert manifest["permissions"] == ["storage"]
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(archive)
    print(f"Packaged {manifest['name']} {manifest['version']}: {len(files)} runtime files")
