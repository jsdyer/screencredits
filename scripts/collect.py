"""Re-create a pinned release. Network access is optional with --cache."""
from pathlib import Path
import argparse
import hashlib
import json
import csv
import io
import re
from collections import defaultdict
import urllib.request

ROOT = Path(__file__).resolve().parents[1]


def read_source(item, cache):
    if cache:
        content = (cache / item['file']).read_bytes()
    else:
        with urllib.request.urlopen(item['url'], timeout=90) as response:
            content = response.read(50_000_000)
    if hashlib.sha256(content).hexdigest() != item['sha256']:
        raise ValueError(f"Changed source. Review the edition and checksum for {item['url']}")
    return content



def dump(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n")
    temp.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    manifest = json.loads((ROOT / "sources.json").read_text())
    sources = manifest["sources"]
    if not sources or len({s["file"] for s in sources}) != len(sources):
        raise ValueError("Supply distinct releases")
    data, parts = prepare(sources, args.cache)
    data["edition"] = manifest["edition"]
    for name, part in parts.items():
        dump(args.output.parent / name, part)
    dump(args.output, data)


def titles(raw, item):
    source = csv.reader(io.StringIO(raw.decode("cp1252"), newline=""), strict=True)
    for _ in range(item["header"] - 1):
        next(source)
    header = next(source)
    if (len(header) != 5 or "PRODUCTION TITLE" not in header[0].upper()
            or any("PRODUCTION COMPANY" not in s.upper() for s in header[1:])):
        raise ValueError("Review changed production fields")
    rows = []
    for number, row in enumerate(source, item["header"] + 1):
        if len(row) != 5 or not row[0].strip() or not row[1].strip():
            raise ValueError(f"Review incomplete record {number}")
        rows.append([number, row[0].strip(), [s.strip() for s in row[1:] if s.strip()]])
    if len(rows) != item["count"]:
        raise ValueError("Reconcile certification row count")
    return rows


def prepare(items, cache):
    rows = []
    for idx, item in enumerate(items):
        rows.extend([idx, *r] for r in titles(read_source(item, cache), item))
    return dict(rows=rows, sources=items, count=len(rows)), {}


if __name__ == "__main__":
    main()
