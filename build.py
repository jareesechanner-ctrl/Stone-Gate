from pathlib import Path
p=Path(__file__).resolve().parent
html=(p/'shell.html').read_text()
sources=['config.js','map-data.js','town.js','craft.js','formations.js','layers.js','ai-formations.js','clash.js','at-will.js','defense-rules.js','front-line.js','cover-withdrawal.js','arrow-balance.js','attack-ai.js','attack-modes.js','last-stand.js','terrain.js','concealment.js','battle.js','orders.js','siege-art.js','map.js','soldiers.js','camera.js','blocks.js','cinematics.js','play.js']
bundle='\n'.join('<script>\n'+(p/x).read_text()+'\n</script>' for x in sources)
assert html.count('<!-- BUNDLE -->')==1
for name,scenario in [('Break-the-Line-Hold-Stonegate.html','defense'),('Break-the-Line-Assault-Stonegate.html','assault')]:
 (p/name).write_text(html.replace('<!-- BUNDLE -->',f'<script>window.STONE_SCENARIO={scenario!r}</script>\n'+bundle))
