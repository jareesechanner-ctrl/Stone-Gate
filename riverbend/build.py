from pathlib import Path
import subprocess,sys,shutil
here=Path(__file__).resolve().parent
src=here/'src'
(here/'dist').mkdir(exist_ok=True)
shutil.copyfile(src/'ASSET-CREDITS.txt',here/'dist'/'ASSET-CREDITS.txt')
subprocess.run([sys.executable,str(src/'pack-runtime-atlas.py'),str(src/'short-kings-atlas.js'),str(here/'dist')],check=True)
subprocess.run([sys.executable,str(src/'build-riverbend.py')],check=True)
for name in ('Break-the-Line-Hold-Riverbend.html','Break-the-Line-Assault-Riverbend.html'):
 shutil.move(src/name,here/'dist'/name)
shutil.copyfile(here/'dist'/'Break-the-Line-Hold-Riverbend.html',here/'dist'/'index.html')
