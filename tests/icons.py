"""CI-06 – Prüft tatsächlich referenzierte Icons, Rahmen und App-Identität beider Builds."""
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit
from PIL import Image

NEON = (146, 245, 26)
WHITE = (255, 255, 255)
YELLOW = (255, 218, 0)
root = Path(__file__).resolve().parents[1]
test, live = map(Path, sys.argv[1:]) if len(sys.argv) > 1 else (root, root / "_profiles/live")
for channel, directory in [("test", test), ("live", live)]:
    manifest = json.loads((directory / "manifest.json").read_text())
    assert manifest["short_name"] == ("PF TEST" if channel == "test" else "ProjektFinanzen")
    assert [manifest[key] for key in ["id", "scope", "start_url"]] == ["./"] * 3
    assert {item["sizes"] for item in manifest["icons"]} == {"180x180", "192x192", "512x512"}
    assert sum(item.get("purpose") == "maskable" for item in manifest["icons"]) == 1
    for icon in manifest["icons"]:
        src = icon["src"]
        url = urlsplit(src)
        assert not url.netloc and url.query == "ci=3", src
        with Image.open(directory / url.path) as source:
            raster = source.convert("RGB")
            assert raster.size == tuple(map(int, icon["sizes"].split("x"))), src
            colors = set(raster.get_flattened_data())
            assert NEON in colors and WHITE not in colors, f"CI-Rahmen: {src}"
            assert (YELLOW in colors) == (channel == "test"), f"TEST-Band: {src}"
            # Sample only the straight upper edge, above the tallest bar.
            x = raster.width // 2
            limit = raster.height * (36 if icon.get("purpose") == "maskable" else 19) // 100
            assert NEON in [raster.getpixel((x, y)) for y in range(limit)], f"CI-Rahmen: {src}"
        if (directory / "sw.js").exists():
            assert "'./" + src + "'" in (directory / "sw.js").read_text(), src
    if (directory / "index.html").exists():
        html = (directory / "index.html").read_text()
        for kind, size in [("icon", "192x192"), ("apple-touch-icon", "180x180")]:
            src = next(icon["src"] for icon in manifest["icons"] if icon["sizes"] == size)
            assert re.search(fr'rel="{kind}"[^>]+href="{re.escape(src)}"', html), kind
    svg = (directory / "projektfinanzen-icon.svg").read_text()
    assert svg.count('stroke="#92f51a"') == 2 and 'stroke="#fff"' not in svg
    assert ('#ffda00' in svg and 'TEST' in svg) == (channel == "test")
    print("PASS CI-06", channel, "geprüfte PNG/SVG-Varianten und App-Identität")
