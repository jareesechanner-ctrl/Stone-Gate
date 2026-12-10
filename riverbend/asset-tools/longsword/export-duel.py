"""Create the camera-only sparring atlas from authored pose sheets and part masks.
Args: paired-lab JS, contact-lab JS, longsword part JSON, shield part JSON.
The mask adapter renders blade, body and shield separately in opposed profile.
"""
from pathlib import Path
import base64,io,json,sys,functools
from PIL import Image,ImageDraw
src=Path(__file__).resolve().parents[2]/'src'
def load(path):
 a=json.JSONDecoder().raw_decode(Path(path).read_text().split('=',1)[1].lstrip())[0]
 a['pages']=[Image.open(io.BytesIO(base64.b64decode(x.split(',',1)[1]))).convert('RGBA') for x in a['urls']]
 return a
L,S=map(load,sys.argv[1:3])
parts={}
for p in sys.argv[3:]:parts.update(json.loads(Path(p).read_text())['parts'])
choices=['comet','crescent','echo','recoil','vGuard','vRecoil','vCounter','vSteel']
w,h=L['tileW'],L['tileH']
cols,rows=16,18
sheet=Image.new('RGBA',(cols*w,rows*h))
poses={}
i=0
for name in choices:
 a=L if name in L['frames'] else S
 poses[name]=[]
 for frame in a['frames'][name]:
  out=[]
  for d in (4,0):
   row=[]
   for v in frame[d]:
    y,x=divmod(v,a['columns']);x*=w;page,y=divmod(y,a['pageRows']);y*=h
    sheet.paste(a['pages'][page].crop((x,y,x+w,y+h)),(i%cols*w,i//cols*h))
    row.append(i);i+=1
   out.append(row)
  poses[name].append(out)
assert i==cols*rows
@functools.cache
def mask(name,f,side,part):
 im=Image.new('L',(352,304));draw=ImageDraw.Draw(im)
 for *points,color in parts[f'{name}:{f}:{4 if side==0 else 0}'][part]:
  draw.polygon([round(v*2) for v in points],fill=255)
 pix=im.load();edges={}
 for y in range(304):
  xs=[x for x in range(352) if pix[x,y]]
  if xs:edges[y]=(xs[0],xs[-1])
 return edges
def edge(l,r):
 return max(((l[y][1]-r[y][0],l[y][1],y) for y in l.keys()&r.keys()),default=(-999,0,0))
def choose(a,b,apos,af,bf,target,prefer):
 af=list(af);bf=list(bf);suggest=[]
 for i in af:
  for j in bf:
   left,right=((a,i),(b,j)) if apos==0 else ((b,j),(a,i))
   partsLR=('sw',target) if apos==0 else (target,'sw')
   for rise in (0,-4,4,-8,8,-12,12,-16,16):
    def test(x,y):
     rr=mask(*right,1,y)
     return edge(mask(*left,0,x),{k+rise*2:v for k,v in rr.items()})
    gap,x,y=test(*partsLR)
    rival=max([test('torso','torso')[0]+7]+[test(p,q)[0] for p,q in [('sw','sw'),('sw','sh'),('sh','sw'),('sw','torso'),('torso','sw')] if (p,q)!=partsLR])
    if not 32<=gap<=225 or gap<rival:continue
    suggest.append((min(gap,151)-6*abs(i-prefer[0])-6*abs(j-prefer[1])-3*abs(rise),{'a':[a,i],'b':[b,j],'gap':gap/2,'at':[x/2,y/2],'rise':rise,'type':target}))
 if not suggest:return None
 return max(suggest,key=lambda a:a[0])[1]
tables={}
for left in [False,True]:
 for right in [False,True]:
  for scorer in [0,1]:
   for style in ['probe','parry','press']:
    long=[left,right]; win=long[scorer];lose=long[1-scorer]
    attack=('comet' if style=='press' else 'echo') if win else 'vCounter'
    react='recoil' if lose else 'vRecoil'
    final=choose(attack,react,scorer,range(2,7),range(0,3),'torso',(4,0))
    if not final:
     attack='comet' if win else 'vCounter'
     final=choose(attack,react,scorer,range(2,8),range(0,9),'torso',(3,0))
    if not final and not win:final=choose('vSteel',react,scorer,range(1,8),range(0,9),'torso',(4,0))
    if not final and lose:
     for opening in ('comet','crescent','echo'):
      final=choose(attack,opening,scorer,range(1,8),range(1,8),'torso',(4,3))
      if final:break
    assert final,(left,right,scorer,style)
    preAt=1-scorer if style!='press' else scorer
    preLong=long[preAt];protectLong=long[1-preAt]
    pre='comet' if preLong else 'vCounter'
    if style=='probe':
     missTarget='recoil' if protectLong else 'vRecoil'
     aa=(pre,3 if preLong else 5);bb=(missTarget,0)
     l,r=(aa,bb) if preAt==0 else (bb,aa)
     maxGap=max(edge(mask(*l,0,p),mask(*r,1,q))[0] for p in ('sw','sh','torso') for q in ('sw','sh','torso'))
     early={'a':aa,'b':bb,'gap':max(90,maxGap/2+20),'type':'miss'}
    else:
     if protectLong:
      early=choose(pre,'crescent',preAt,range(2,8),range(2,8),'sw',(3,6))
      if not early:early=choose('echo' if preLong else 'vSteel','crescent',preAt,range(2,8),range(1,8),'sw',(4,6))
     else:
      early=choose(pre,'vGuard',preAt,range(2,8),range(2,8),'sh',(4,4))
      if not early:early=choose('echo' if preLong else 'vSteel','vSteel',preAt,range(2,8),range(1,8),'sw',(4,4))
     assert early,(left,right,scorer,style)
    early['scorer']=preAt;final['scorer']=scorer
    tables[f'{int(left)}{int(right)}:{scorer}:{style}']=[early,final]
sheet.save(src/'short-kings-duel.webp',lossless=True,method=6)
data={'tileW':w,'tileH':h,'width':L['width'],'height':L['height'],'foot':L['foot'],'columns':cols,'poses':poses,'tables':tables}
(src/'short-kings-duel-atlas.js').write_text('/* Gate Ward paired pose atlas, calibrated at contact by part masks. */\nwindow.ShortKingsDuelAtlas='+json.dumps(data,separators=(',',':'))+';\nwindow.ShortKingsDuelAtlas.url=new URL("./short-kings-duel.webp",document.currentScript.src).href;\n')
for k,(a,b) in tables.items():print(k,a['type'],a['gap'],b['gap'])
