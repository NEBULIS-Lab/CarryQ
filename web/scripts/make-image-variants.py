"""Create display-sized web assets from the original JPEGs (requires Pillow)."""
import json
from pathlib import Path

from PIL import Image

WEB = Path(__file__).resolve().parents[1]
MEDIA = WEB / "public" / "media"


def make_variant(source, suffix, width, quality):
    with Image.open(source) as image:
        thumb = image.convert("RGB")
        if width < thumb.width:
            height = round(thumb.height * width / thumb.width)
            thumb = thumb.resize((width, height), Image.Resampling.LANCZOS)
        options = {}
        if "icc_profile" in image.info:
            options["icc_profile"] = image.info["icc_profile"]
        thumb.save(MEDIA / f"{source.stem}-{suffix}.webp", quality=quality, method=6, **options)


if __name__ == "__main__":
    for item in json.loads((WEB / "src" / "videos.json").read_text()):
        make_variant(MEDIA / item["poster"], "thumb", 216, 90)
    for source in sorted(MEDIA.glob("real-*.jpg")):
        for width in (400, 800):
            make_variant(source, str(width), width, 94)
    for width in (520, 915):
        make_variant(MEDIA / "workcell-poster.jpg", str(width), width, 89)
