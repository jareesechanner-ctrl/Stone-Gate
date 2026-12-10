"""Pack the hero-only poses, with the same visual pivot as the base atlas."""
import base64
from io import BytesIO
import json
from pathlib import Path
import sys
from PIL import Image, ImageDraw

meta, polys, out = map(Path, sys.argv[1:4])
data = json.loads(meta.read_text())
cols, rows = 16, 16
w, h = data['width'], data['height']
tw, th = round(w*.60), round(h*.60)
sample = Image.new('RGB', (8*w, len(data['frames'])*h), '#687459')
count = 16 * sum(len(clip) for clip in data['frames'].values())
pages = [Image.new('RGBA', (cols*tw, min(rows,(count+cols-1)//cols-start)*th))
         for start in range(0,(count+cols-1)//cols,rows)]
with polys.open() as f:
    for clipnum, (clip, frames) in enumerate(data['frames'].items()):
        for frame, directions in enumerate(frames):
            for direction, colors in enumerate(directions):
                for team, index in enumerate(colors):
                    im = Image.new('RGBA', (w*3, h*3))
                    draw = ImageDraw.Draw(im)
                    for *coords, color in json.loads(f.readline()):
                        draw.polygon([c*3 for c in coords], fill=color)
                    im = im.resize((w,h), Image.Resampling.LANCZOS)
                    bbox = im.getbbox()
                    assert bbox and bbox[0] > 1 and bbox[1] > 1 and bbox[2] < w-1 and bbox[3] < h-1, (clip,frame,direction,team,bbox)
                    if frame==len(frames)//2 and team==0:
                        sample.paste(im,(direction*w,clipnum*h),im)
                        ImageDraw.Draw(sample).text((direction*w+3,clipnum*h+3),clip,fill='white')
                    pic = im.resize((tw,th), Image.Resampling.LANCZOS)
                    row, column = divmod(index, cols)
                    pages[row//rows].paste(pic, (column*tw,(row%rows)*th))
    assert not f.read().strip()
urls = []
for page in pages:
    encoded = BytesIO()
    page.save(encoded,'WEBP',lossless=True,method=3)
    urls.append('data:image/webp;base64,'+base64.b64encode(encoded.getvalue()).decode())
data.update(columns=cols,pageRows=rows,tileW=tw,tileH=th,urls=urls)
out.write_text('window.ShortKingsLongswordAtlas='+json.dumps(data,separators=(',',':'))+';\n')
if len(sys.argv)>4:
    sample.save(sys.argv[4])
print(f'{count} crop-safe poses, two faction colours, eight facings; {out.stat().st_size:,} bytes')
