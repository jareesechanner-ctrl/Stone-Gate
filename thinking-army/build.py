from pathlib import Path
import json
p=Path(__file__).resolve().parent
src=[p/'engine'/n for n in json.loads((p/'engine-list.json').read_text())]+[p/'lab.js',p/'view.js']
out=p/'Gate-Ward-Thinking-Army.html'
out.write_text((p/'index.template.html').read_text().replace('<!-- BUNDLE -->','\n'.join('<script>'+k.read_text()+'\n</script>' for k in src)))
print(out.name,out.stat().st_size)
