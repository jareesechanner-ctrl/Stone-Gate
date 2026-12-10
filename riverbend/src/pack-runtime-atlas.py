"""Make GPU-friendly pages from the exact same authored Short Kings frames."""
import base64, io, json, re, sys
from pathlib import Path
from PIL import Image

source, out = map(Path, sys.argv[1:])
raw = source.read_text()
atlas = json.loads(raw[raw.index('=')+1:].strip().removesuffix(';'))
original = Image.open(io.BytesIO(base64.b64decode(atlas.pop('url').split(',',1)[1])))
cols, w, h = (atlas[k] for k in ('columns','width','height'))
# Real drawn soldiers are a fraction of each source cell even when zoomed.
# Resize each frame independently so filter taps never bleed into the next pose.
tw, th, rows = round(w*.60), round(h*.60), 16
urls = []
for start in range(0, original.height//h, rows):
    count = min(rows, original.height//h-start)
    page = Image.new('RGBA', (cols*tw, count*th))
    for r in range(count):
        for c in range(cols):
            x, y = c*w, (start+r)*h
            frame = original.crop((x,y,x+w,y+h)).resize((tw,th),Image.Resampling.LANCZOS)
            page.paste(frame,(c*tw,r*th))
    name=f'short-kings-page-{len(urls):02d}.webp'
    page.save(out/name,lossless=True,method=3)
    urls.append(name)
atlas.update(urls=urls,tileW=tw,tileH=th,pageRows=rows)
# Image URLs resolve against the atlas script, not the HTML that imports it.
# Campaign battlefields live in a nested directory; siege pages also use this file.
(out/'short-kings-atlas.js').write_text('window.ShortKingsAtlas='+json.dumps(atlas,separators=(',',':'))+';\n'
    '(()=>{const base=typeof document!=="undefined"&&document.currentScript?.src;'
    'if(base)window.ShortKingsAtlas.urls=window.ShortKingsAtlas.urls.map(url=>new URL(url,base).href);})();\n')
