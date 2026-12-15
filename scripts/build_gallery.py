"""Build the GitHub Pages gallery: resized previews plus docs/manifest.json.

Originals stay where they are. The site shows a preview and the download
button fetches the original from raw.githubusercontent.com.

    py -3.15 scripts/build_gallery.py
"""

from __future__ import annotations

import hashlib
import json
import re
import subprocess
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
CACHE_PATH = Path(__file__).resolve().parent / ".gallery-cache.json"
REPO = "emako/windows-wallpapers"
BRANCH = "master"
FEATURED = "Windows-XP/Bliss.jpg"
MAX_EDGE = 1600
JPEG_QUALITY = 74
IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif"}

# Folder name, nav title, one-line description.
COLLECTIONS = [
    ("Windows-XP", "Windows XP", "Bliss, Azul, and the other desktops from the XP era."),
    ("Windows-Vista", "Windows Vista", "Numbered wallpapers from the Vista collection."),
    ("Windows-7", "Windows 7", "RTM and beta wallpapers, plus revived editions with and without the logo, in standard and widescreen sizes."),
    ("Windows-8", "Windows 8", "The Windows 8 wallpaper set."),
    ("Windows-10", "Windows 10", "The Windows 10 hero image."),
    ("Windows-11", "Windows 11", "Bloom, Captured Motion, and other Windows 11 wallpapers in this archive."),
    ("Windows-11-Themes", "Windows 11 Themes", "Dark and light 4K theme wallpapers."),
    ("Windows-11-Store-Themes", "Windows 11 Store Themes", "Wallpapers gathered from Windows 11 store themes."),
    ("Insider-10th", "Insider 10th", "Dark and light anniversary wallpapers, standard and wide."),
    ("Insider-11th", "Insider 11th", "Dark and light wallpapers from the 11th Insider anniversary."),
    ("Insider-12th", "Insider 12th", "Dark and light color variants from the 12th Insider pack."),
    ("Microsoft-50th", "Microsoft 50th", "Mahjong, Solitaire, and other scenes for Microsoft's 50th anniversary."),
    ("Surface-Laptop-3", "Surface Laptop 3", "Wallpapers from the Surface Laptop 3 series."),
    ("Surface-2026", "Surface 2026", "Surface Laptop Ultra wallpapers."),
    ("Horizons", "Horizons", "Windows 365 and Windows Horizon, in light and dark."),
    ("Dreamscape", "Dreamscape", "Core, productivity, creator, gaming, and performance scenes."),
    ("Ethereal-Motion-Light", "Ethereal Motion Light", "Light frames from the Ethereal Motion set."),
    ("Ethereal-Motion-Dark", "Ethereal Motion Dark", "Dark frames from the Ethereal Motion set."),
    ("Abstract-Dreamscapes-Mobile", "Abstract Dreamscapes", "Abstract scenes framed for phone screens."),
    ("Immersive-Hues", "Immersive Hues", "Platform, Trust, and color studies."),
    ("Nostalgic-Scenes", "Nostalgic Scenes", "Clippy, Paint, Solitaire, and a nostalgic Windows scene."),
    ("github-policy-news-and-insights", "GitHub Wallpapers", "Blue GitHub desktop images, in PNG and WebP."),
    ("github-copilot-is-moving-to-usage-based-billing", "GitHub Copilot", "The GitHub invertocat mark."),
]


def natsort_key(value: str):
    return [int(part) if part.isdigit() else part.lower() for part in re.split(r"(\d+)", value)]


def slug(value: str) -> str:
    text = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return text or "item"


def polish(title: str) -> str:
    for src, dst in (
        ("Unitiled", "Untitled"),
        ("unitiled", "Untitled"),
        ("Nostalic", "Nostalgic"),
        ("nostalic", "Nostalgic"),
    ):
        title = title.replace(src, dst)
    title = re.sub(r"\bDM\b", "Dark", title)
    title = re.sub(r"\bLM\b", "Light", title)
    title = re.sub(r"\b4[kK]\b", "4K", title)
    words = []
    for word in title.split(" "):
        words.append(word[:1].upper() + word[1:] if word.isalpha() and word.islower() else word)
    return " ".join(words)


def humanize(stem: str) -> str:
    return re.sub(r"\s+", " ", stem.replace("_", " ").replace("-", " ")).strip()


def special_title(stem: str) -> str | None:
    match = re.fullmatch(r"WW_win95_v004_(dark|light)(?:_(wide))?_post", stem, re.I)
    if match:
        tone = match.group(1).capitalize()
        return f"{tone} Wide" if match.group(2) else tone
    match = re.fullmatch(r"WP12-(DM|LM)(?:-(.+))?", stem, re.I)
    if match:
        tone = "Dark" if match.group(1).upper() == "DM" else "Light"
        extra = match.group(2)
        return f"{tone} {extra.replace('-', ' ').title()}" if extra else tone
    match = re.fullmatch(r"img(\d+)", stem, re.I)
    if match:
        return f"Image {int(match.group(1))}"
    match = re.fullmatch(r"Surface_Laptop_3_(\d+)", stem, re.I)
    if match:
        return f"Wallpaper {int(match.group(1))}"
    if re.fullmatch(r"\d+", stem):
        return f"Wallpaper {int(stem)}"
    return None


def display_title(stem: str, collection_title: str) -> str:
    special = special_title(stem)
    if special:
        return special
    title = polish(humanize(stem))
    prefix = collection_title.lower()
    if title.lower().startswith(prefix):
        rest = title[len(prefix):].lstrip(" -–—")
        if re.search(r"[A-Za-z]", rest) and not re.fullmatch(r"\d+", rest.strip()):
            title = rest
    if re.fullmatch(r"\d+", title.strip()):
        return f"Wallpaper {int(title)}"
    return title


def strip_wrappers(dirs: list[tuple[str, ...]]) -> list[tuple[str, ...]]:
    current = list(dirs)
    while current and all(parts for parts in current):
        first = current[0][0]
        if all(parts[0] == first for parts in current):
            current = [parts[1:] for parts in current]
        else:
            break
    return current


def group_label(parts: tuple[str, ...]) -> str:
    return " · ".join(polish(part.replace("_", " ")) for part in parts)


def list_images() -> list[str]:
    raw = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT)
    paths = []
    for rel in raw.decode("utf-8").split("\0"):
        if not rel or rel.startswith("docs/") or rel.startswith("scripts/"):
            continue
        path = Path(rel)
        if path.suffix.lower() not in IMAGE_EXT:
            continue
        if "__MACOSX" in path.parts or path.name.startswith("._"):
            continue
        paths.append(rel)
    return paths


def load_cache() -> dict:
    if not CACHE_PATH.exists():
        return {}
    return json.loads(CACHE_PATH.read_text(encoding="utf-8"))


def save_cache(cache: dict) -> None:
    CACHE_PATH.write_text(json.dumps(cache, indent=2, sort_keys=True), encoding="utf-8")


def make_preview(rel: str, cache: dict) -> dict:
    src = ROOT / rel
    stat = src.stat()
    cached = cache.get(rel)
    preview = cached["preview"] if cached else None
    if (
        cached
        and cached.get("mtime_ns") == stat.st_mtime_ns
        and cached.get("size") == stat.st_size
        and preview
        and (DOCS / preview).exists()
    ):
        return cached

    digest = hashlib.sha1(rel.encode("utf-8")).hexdigest()[:12]
    preview = f"previews/{digest}-{slug(Path(rel).stem)[:36]}.jpg"
    out = DOCS / preview
    out.parent.mkdir(parents=True, exist_ok=True)

    with Image.open(src) as image:
        image = ImageOps.exif_transpose(image)
        width, height = image.size
        if image.mode not in ("RGB", "L"):
            image = image.convert("RGB")
        elif image.mode == "L":
            image = image.convert("RGB")
        image.thumbnail((MAX_EDGE, MAX_EDGE), Image.Resampling.LANCZOS)
        image.save(out, "JPEG", quality=JPEG_QUALITY, progressive=True)

    record = {
        "mtime_ns": stat.st_mtime_ns,
        "size": stat.st_size,
        "width": width,
        "height": height,
        "preview": preview,
    }
    cache[rel] = record
    return record


def disambiguate(items: list[dict]) -> None:
    counts: dict[str, int] = {}
    for item in items:
        counts[item["title"]] = counts.get(item["title"], 0) + 1
    if all(count == 1 for count in counts.values()):
        return
    for item in items:
        if counts[item["title"]] > 1:
            item["title"] = f"{item['title']} {Path(item['file']).suffix[1:].upper()}"


def build() -> None:
    Image.MAX_IMAGE_PIXELS = None
    known = {name: (title, blurb) for name, title, blurb in COLLECTIONS}
    order = {name: index for index, (name, _, _) in enumerate(COLLECTIONS)}
    paths = list_images()
    grouped: dict[str, list[str]] = {}
    for rel in paths:
        folder = rel.split("/", 1)[0]
        grouped.setdefault(folder, []).append(rel)

    def folder_key(name: str):
        return (order.get(name, len(order)), name.lower())

    cache = load_cache()
    collections = []
    total_bytes = 0
    encoded = 0
    done = 0
    total = len(paths)

    for folder in sorted(grouped, key=folder_key):
        title, blurb = known.get(folder, (polish(humanize(folder)), ""))
        rels = sorted(grouped[folder], key=natsort_key)
        dir_parts = [tuple(Path(rel).parent.parts[1:]) for rel in rels]
        stripped = strip_wrappers(dir_parts)
        buckets: dict[tuple[str, ...], list[dict]] = {}
        print(f"\n{title} ({len(rels)})", flush=True)
        for rel, parts in zip(rels, stripped):
            done += 1
            before = cache.get(rel, {}).get("preview")
            try:
                meta = make_preview(rel, cache)
            except Exception as exc:
                print(f"  FAILED {rel}: {exc}", flush=True)
                continue
            if meta["preview"] != before or not (DOCS / meta["preview"]).exists():
                encoded += 1
            total_bytes += meta["size"]
            item = {
                "title": display_title(Path(rel).stem, title),
                "file": Path(rel).name,
                "path": rel,
                "preview": meta["preview"],
                "width": meta["width"],
                "height": meta["height"],
                "bytes": meta["size"],
            }
            buckets.setdefault(parts, []).append(item)
            if done % 25 == 0 or done == total:
                print(f"  {done}/{total}", flush=True)
            if encoded and encoded % 20 == 0:
                save_cache(cache)

        groups = []
        seen_ids: set[str] = set()
        ordered_buckets = sorted(
            buckets.items(),
            key=lambda pair: (
                1 if "revived" in "/".join(pair[0]).lower() else 0,
                1 if "without logo" in "/".join(pair[0]).lower() else 0,
                natsort_key("/".join(pair[0])),
            ),
        )
        for parts, items in ordered_buckets:
            items.sort(key=lambda item: natsort_key(item["file"]))
            disambiguate(items)
            base = slug(group_label(parts) or "all")
            group_id = base
            suffix = 2
            while group_id in seen_ids:
                group_id = f"{base}-{suffix}"
                suffix += 1
            seen_ids.add(group_id)
            groups.append({"id": group_id, "title": group_label(parts), "items": items})

        if not groups:
            continue
        collections.append({
            "id": slug(folder),
            "title": title,
            "blurb": blurb,
            "groups": groups,
        })
        save_cache(cache)
        print(f"  sample: {groups[0]['items'][0]['title']}", flush=True)

    save_cache(cache)
    count = sum(len(group["items"]) for collection in collections for group in collection["groups"])
    manifest = {
        "repo": REPO,
        "branch": BRANCH,
        "featured": FEATURED,
        "count": count,
        "bytes": total_bytes,
        "collections": collections,
    }
    DOCS.mkdir(parents=True, exist_ok=True)
    (DOCS / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (DOCS / ".nojekyll").touch()
    preview_bytes = sum(path.stat().st_size for path in (DOCS / "previews").glob("*.jpg"))
    print(f"\n{count} wallpapers, {encoded} previews encoded", flush=True)
    print(f"originals {total_bytes / 1024 / 1024:.1f} MB, previews {preview_bytes / 1024 / 1024:.1f} MB", flush=True)


if __name__ == "__main__":
    build()
