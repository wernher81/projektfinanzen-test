"""CI-06 – live assets referenced by the TEST manifest and HTML."""
import json,re
from pathlib import Path
from PIL import Image

root=Path(__file__).resolve().parents[1]
manifest=json.loads((root/'manifest.json').read_text())
assert manifest['short_name']=='ProjektFinanzen'
html=(root/'index.html').read_text()
worker=(root/'sw.js').read_text()
for icon in manifest['icons']:
    path=icon['src']
    with Image.open(root/path) as source:
        raster=source.convert('RGB')
        assert raster.size==tuple(map(int,icon['sizes'].split('x'))),path
        colors=set(raster.get_flattened_data() if hasattr(raster,'get_flattened_data') else raster.getdata())
        assert (146,245,26) in colors and (255,218,0) in colors and (255,255,255) not in colors,path
    assert "'./"+path+"'" in worker,path
for kind, size in [('icon','192x192'),('apple-touch-icon','180x180')]:
    src=next(icon['src'] for icon in manifest['icons'] if icon['sizes']==size)
    assert re.search(fr'rel="{kind}"[^>]+href="{src}"',html),kind
print('PASS CI-06 Aktuelle TEST-Icons, Neonrahmen, TEST-Band und Cache-Verweise')
