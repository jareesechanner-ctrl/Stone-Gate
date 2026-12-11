from pathlib import Path
import subprocess,sys,shutil
here=Path(__file__).resolve().parent
src=here/'src'
(here/'dist').mkdir(exist_ok=True)
shutil.copyfile(src/'ASSET-CREDITS.txt',here/'dist'/'ASSET-CREDITS.txt')
for name in ('short-kings-signatures.js','short-kings-signatures.webp','short-kings-duel-atlas.js','short-kings-duel.webp'):
 shutil.copyfile(src/name,here/'dist'/name)
subprocess.run([sys.executable,str(src/'pack-runtime-atlas.py'),str(src/'short-kings-atlas.js'),str(here/'dist')],check=True)
subprocess.run([sys.executable,str(src/'pack-siege-art.py'),str(src),str(here/'dist')],check=True)
subprocess.run([sys.executable,str(src/'build-riverbend.py'),'--external-art'],check=True)
for name in ('Break-the-Line-Hold-Riverbend.html','Break-the-Line-Assault-Riverbend.html'):
 shutil.move(src/name,here/'dist'/name)
shutil.copyfile(src/'siege-entry.html',here/'dist'/'index.html')
subprocess.run([sys.executable,str(here/'build-campaign.py')],check=True)
