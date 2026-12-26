#!/usr/bin/env python3
"""Create a new room-diorama project from the bundled template and vendor Three.js and js-yaml into it.

    python3 scaffold.py ~/Desktop/my-room --title "Anna's bedroom" --lang en \
        --city Lisbon --lat 38.72 --lon -9.14 --tz Europe/Lisbon --north 0

    python3 scaffold.py ~/Desktop/my-room --vendor-only          # (re)download the vendored libraries only
    python3 scaffold.py ~/Desktop/my-room --vendor-only --addons geometries/TextGeometry.js

The project has no build step: three.js and js-yaml are loaded from ./vendor through an import map.
The room's measurements, routine and location live in room.yaml (filled in here from the arguments).
"""
import argparse
import re
import shutil
import sys
import unicodedata
import urllib.request
from pathlib import Path

TEMPLATE = Path(__file__).resolve().parent.parent / "assets" / "template"
THREE_VERSION = "0.188.0"  # last version this template was tested with; "latest" also works
CDN = "https://cdn.jsdelivr.net/npm/three@{v}/{path}"
BUILD_FILES = ["build/three.module.js", "build/three.core.js", "LICENSE"]
JS_YAML = "https://cdn.jsdelivr.net/npm/js-yaml@4.1.0/dist/js-yaml.mjs"  # reads room.yaml
ADDONS = [  # what the template imports (plus their own relative imports)
    "controls/OrbitControls.js",
    "environments/RoomEnvironment.js",
    "geometries/RoundedBoxGeometry.js",
    "lights/RectAreaLightUniformsLib.js",
    "lights/RectAreaLightTexturesLib.js",
]


def slugify(text):
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "room"


def fetch(url, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=60) as r:
        dest.write_bytes(r.read())


def vendor_three(project, version, extra):
    vendor = project / "vendor"
    files = [(p, vendor / Path(p).name) for p in BUILD_FILES]
    files += [(f"examples/jsm/{a}", vendor / "addons" / a) for a in ADDONS + extra]
    for src, dest in files:
        url = CDN.format(v=version, path=src)
        try:
            fetch(url, dest)
        except Exception as e:  # noqa: BLE001
            sys.exit(f"Could not download {url}: {e}")
        print(f"  vendor/{dest.relative_to(vendor)}")
    # addons can import sibling addons; report any that are missing so they can be added with --addons
    missing = set()
    for f in (vendor / "addons").rglob("*.js"):
        for rel in re.findall(r"from\s+['\"](\.{1,2}/[^'\"]+)['\"]", f.read_text()):
            if not (f.parent / rel).resolve().exists():
                missing.add(str((f.parent / rel).resolve().relative_to((vendor / "addons").resolve())))
    if missing:
        print("Missing addon dependencies, re-run with --vendor-only --addons " + " ".join(sorted(missing)))


def vendor_js_yaml(project):
    dest = project / "vendor" / "js-yaml.mjs"
    try:
        fetch(JS_YAML, dest)
    except Exception as e:  # noqa: BLE001
        sys.exit(f"Could not download {JS_YAML}: {e}")
    print(f"  vendor/{dest.name}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("dest", type=Path)
    ap.add_argument("--title", default="My room")
    ap.add_argument("--lang", default="en", help="UI language defined in src/i18n.js (en, es)")
    ap.add_argument("--city", help="shown in the UI, e.g. Lisbon")
    ap.add_argument("--lat", type=float)
    ap.add_argument("--lon", type=float)
    ap.add_argument("--tz", help="IANA time zone, e.g. Europe/Lisbon")
    ap.add_argument("--north", type=float, default=0, help="compass bearing of the plan's -Z direction")
    ap.add_argument("--slug", help="localStorage key prefix (default: from the title)")
    ap.add_argument("--three", default=THREE_VERSION, help="three.js npm version")
    ap.add_argument("--addons", nargs="*", default=[], help="extra addons under examples/jsm/")
    ap.add_argument("--vendor-only", action="store_true")
    ap.add_argument("--force", action="store_true", help="overwrite template files in an existing folder")
    a = ap.parse_args()
    dest = a.dest.expanduser().resolve()

    if not a.vendor_only:
        missing = [n for n in ("city", "lat", "lon", "tz") if getattr(a, n) is None]
        if missing:
            ap.error("the room's location is needed for sun and weather: --" + " --".join(missing))
        if (dest / "src" / "room.js").exists() and not a.force:
            sys.exit(f"{dest} already has a project (use --force to overwrite its files).")
        shutil.copytree(TEMPLATE, dest, dirs_exist_ok=True)
        yml = dest / "room.yaml"
        values = {
            "__TITLE__": a.title.replace('"', '\\"'),
            "__LANG__": a.lang,
            "__CITY__": a.city.replace('"', '\\"'),
            "__LAT__": repr(a.lat),
            "__LON__": repr(a.lon),
            "__TZ__": a.tz,
            "__NORTH__": repr(a.north).removesuffix(".0"),
            "__SLUG__": a.slug or slugify(a.title),
        }
        text = yml.read_text()
        for k, v in values.items():
            text = text.replace(k, v)
        yml.write_text(text)
        print(f"Project created in {dest}")

    print(f"Downloading three@{a.three} …")
    vendor_three(dest, a.three, a.addons)
    vendor_js_yaml(dest)
    print(f"\nRun:  cd '{dest}' && python3 serve.py   →  http://localhost:8765")


if __name__ == "__main__":
    main()
