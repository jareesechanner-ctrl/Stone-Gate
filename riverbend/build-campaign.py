"""Package only campaign runtime inputs, never test fixtures or source ZIPs."""
import shutil
import subprocess
import sys
from pathlib import Path

root=Path(__file__).resolve().parent
src=root/'src'
dist=root/'dist'
runtime={'.html','.css','.js','.mjs','.webp','.png','.jpg','.svg','.txt','.json'}
for name in ('campaign','campaign-field'):
 source,destination=src/name,dist/name
 if not (source/'index.html').is_file():
  raise SystemExit(f'Missing campaign entry point: {source.name}/index.html')
 destination.mkdir(parents=True,exist_ok=True)
 for path in sorted(source.rglob('*')):
  rel=path.relative_to(source)
  if path.is_file() and path.suffix.lower() in runtime and not any(x.startswith('.') or x in {'tests','test','__pycache__'} for x in rel.parts) and not path.name.startswith('test-') and path.name!='README.txt':
   out=destination/rel
   out.parent.mkdir(parents=True,exist_ok=True)
   shutil.copyfile(path,out)
subprocess.run([sys.executable,str(src/'campaign-field'/'build-field.py'),str(dist/'campaign-field')],check=True)
