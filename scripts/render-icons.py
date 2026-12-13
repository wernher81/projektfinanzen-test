"""Render both channels from the approved, native 512-pixel CI masters."""
import argparse
from base64 import b64decode
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree
from PIL import Image

args = argparse.ArgumentParser()
args.add_argument("--check", action="store_true", help="Compare generated pixel arrays without writing files")
args = args.parse_args()
root = Path(__file__).resolve().parents[1]
master = ElementTree.parse(root / "icons/ProjektFinanzen-CI.svg")
channels = {
    "test": root / "ProjektFinanzen_TEST_icon5_",
    "live": root / "_profiles/live/ProjektFinanzen_LIVE_",
}
for scene in master.findall("{http://www.w3.org/2000/svg}image"):
    prefix = channels[scene.attrib["id"]]
    image = Image.open(BytesIO(b64decode(scene.attrib["href"].split(",", 1)[1]))).convert("RGB")
    assert image.size == (512, 512)
    # The approved maskable variant uses a 320-pixel picture on the existing background.
    maskable = Image.new("RGB", image.size, (32, 32, 57))
    maskable.paste(image.resize((320, 320), Image.Resampling.LANCZOS), (96, 96))
    neon = (146, 245, 26)
    sizes = {}
    for size in (180, 192):
        scaled = image.resize((size, size), Image.Resampling.LANCZOS)
        # Keep the solid stroke at the CI value after low-resolution interpolation.
        scaled.putdata([
            neon if all(abs(value - target) <= 12 for value, target in zip(pixel, neon)) else pixel
            for pixel in scaled.get_flattened_data()
        ])
        sizes[str(size)] = scaled
    sizes["512"] = image
    sizes["maskable"] = maskable
    for size, version in sizes.items():
        path = prefix.with_name(prefix.name + size + ".png")
        if args.check:
            with Image.open(path) as old:
                assert old.convert("RGB").tobytes() == version.tobytes(), path
        elif size in ("180","192") or not path.exists():
            version.save(path,optimize=True)
        else:
            with Image.open(path) as old:
                assert old.convert("RGB").tobytes() == version.tobytes(), path
print("CI-06 – acht reproduzierbare Varianten aus der verbindlichen Designquelle")
