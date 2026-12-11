"""Pack the actual layered Short Kings render into compact pages. No runtime dependencies."""
import sys,json
from pathlib import Path
from PIL import Image,ImageDraw
meta=json.loads(Path(sys.argv[2]).read_text())
w,h=(meta[k] for k in ('width','height'))
tw,th,cols,rows=106,91,16,12
dest=Path(sys.argv[3]);dest.mkdir(exist_ok=True,parents=True)
urls=[]
page=None
with open(sys.argv[1]) as data:
 for idx,line in enumerate(data):
  off=idx%(cols*rows)
  if off==0:
   if page:page.save(dest/urls[-1],lossless=True,method=3)
   page=Image.new('RGBA',(cols*tw,rows*th))
   urls.append(f'road-patrol-{len(urls)}.webp')
  frame=Image.new('RGBA',(w,h));draw=ImageDraw.Draw(frame)
  for *points,fill in json.loads(line):draw.polygon(points,fill=fill)
  assert frame.getbbox(),idx
  page.paste(frame.resize((tw,th),Image.Resampling.LANCZOS),(off%cols*tw,off//cols*th))
assert idx+1==sum(len(v)*16 for r in meta['frames'].values() for v in r.values())
page.save(dest/urls[-1],lossless=True,method=3)
meta.update(urls=urls,tileW=tw,tileH=th,columns=cols,pageRows=rows)
(dest/'road-patrol-atlas.js').write_text('window.RoadPatrolAtlas='+json.dumps(meta,separators=(',',':'))+';\n'
 '(()=>{const src=document.currentScript?.src;if(src)window.RoadPatrolAtlas.urls=window.RoadPatrolAtlas.urls.map(u=>new URL(u,src).href);})();\n')
