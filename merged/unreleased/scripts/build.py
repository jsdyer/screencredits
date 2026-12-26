#!/usr/bin/env python3
"""Build the static browser-local workbench. No CMF data is copied or downloaded."""

from pathlib import Path
import shutil
import tempfile

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
DIST = ROOT / "dist"
REQUIRED = ("index.html", "style.css", "app.mjs", "import.mjs", "saved.mjs")


def stage_importer(web, destination):
    """Copy only public application files, leaving any local exports behind."""
    destination.mkdir()
    for filename in REQUIRED:
        source = web / filename
        if web.is_symlink() or source.is_symlink() or not source.is_file():
            raise ValueError(f"Missing or unsafe importer source: {filename}")
        shutil.copyfile(source, destination / filename)


def main():
    # When previewing the importer alone, serve the public list and model
    # at the server root. Production shares these files with Screen Credits.
    with tempfile.TemporaryDirectory(dir=ROOT) as temporary:
        build = Path(temporary) / "site"
        stage_importer(WEB, build)
        for filename in ("model.mjs", "records.json"):
            shutil.copyfile(ROOT.parents[1] / "web" / filename, build / filename)
        if DIST.exists():
            shutil.rmtree(DIST)
        build.replace(DIST)
    print(f"Built standalone importer preview in {DIST}")


if __name__ == "__main__":
    main()
