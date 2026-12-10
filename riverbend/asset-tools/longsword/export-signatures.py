"""Subset the approved paired-lab atlas without rebaking or mirroring.
Usage: python asset-tools/longsword/export-signatures.py LAB_ATLAS.js
"""
from pathlib import Path
import io, json, base64, sys
from PIL import Image
src=Path(__file__).resolve().parents[2]/'src'
data=json.JSONDecoder().raw_decode(Path(sys.argv[1]).read_text().split('=',1)[1].lstrip())[0]
keys=['crescent','comet']
w,h=data['tileW'],data['tileH']
cols=16;rows=18
sheet=Image.new('RGBA',(cols*w,rows*h))
pages=[Image.open(io.BytesIO(base64.b64decode(x.split(',',1)[1]))).convert('RGBA') for x in data['urls']]
frames={}
i=0
for key in keys:
 frames[key]=[]
 for frame in data['frames'][key]:
  row=[]
  for direction in frame:
   pair=[]
   for v in direction:
    y,x=divmod(v,data['columns'])
    x*=w; page,y=divmod(y,data['pageRows']);y*=h
    sheet.paste(pages[page].crop((x,y,x+w,y+h)),(i%cols*w,i//cols*h))
    pair.append(i);i+=1
   row.append(pair)
  frames[key].append(row)
assert i==cols*rows
sheet.save(src/'short-kings-signatures.webp',lossless=True,method=6)
meta={k:data[k] for k in ('width','height','foot','tileW','tileH')}
meta.update(columns=cols,pageRows=rows,frames=frames)
(src/'short-kings-signatures.js').write_text('/* Approved Crescent Guard and Comet Arc, original Short Kings rig. */\nwindow.ShortKingsSignatures='+json.dumps(meta,separators=(',',':'))+';\nwindow.ShortKingsSignatures.url=new URL("./short-kings-signatures.webp",document.currentScript.src).href;\n')
