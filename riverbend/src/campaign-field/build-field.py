from pathlib import Path
import sys
here=Path(__file__).resolve().parent
out=Path(sys.argv[1]).resolve()
out.mkdir(parents=True,exist_ok=True)
parts=['config.js','map-data.js','riverbend-data.js','campaign-field/terrain.js',
 'riverbend-march.js','riverbend-flow.js','riverbend-motion.js','riverbend-friction.js','riverbend-morale.js',
 'riverbend-weather.js','riverbend-ground-tactics.js','riverbend-crossings.js','riverbend-plans.js',
 'riverbend-dispatch.js','riverbend-foundation.js','craft.js','formations.js','layers.js','ai-formations.js',
 'clash.js','at-will.js','defense-rules.js','attack-ai.js','hero-families.js','riverbend-combat-dock.js',
 'battle.js','fighting-moves.js','archers-field.js','contact-space.js','riverbend-angle-art.js','riverbend-presentation.js',
 'render-rig-motion.js']
def content(f):
 src=(here.parent/f).read_text()
 if f=='formations.js':
  before='s.time+get(id).settle;'
  assert src.count(before)==1
  src=src.replace(before,'s.time+get(id).settle*(root.CampaignDiscipline?.settle(q)??1);')
 if f=='battle.js':
  before='function pace(q){return CFG.move.speed[q.role]'
  after='function pace(q){return (global.CampaignTerrain?.pace(q)??1)*(q.fieldUrgency??1)*CFG.move.speed[q.role]'
  assert src.count(before)==1
  src=src.replace(before,after).replace('const Town=GEO&&','const Town=global.CampaignTerrain?null:GEO&&')
  hooks={
   ' if(q.morale<CFG.morale.breaks&&!q.rout){':' if((q.swornGuard||global.CampaignDiscipline?.holdRout(s,q))&&count(q))q.morale=Math.max(CFG.morale.breaks,q.morale);\n if(q.morale<CFG.morale.breaks&&!q.rout){',
   'if(local?.target&&e.u!==local.target)continue;':'if(local?.target&&e.u!==local.target)continue;\n if(bow&&global.CampaignFieldBow?.allows(s,q,u,e)===false)continue;',
   'const chosen=initiative?.chooseMove?.(s,q,u,opp,v,{bow,distance:best});':'const chosen=(bow?global.CampaignFieldBow?.prepare(s,q,u,opp,v):null)??initiative?.chooseMove?.(s,q,u,opp,v,{bow,distance:best});',
   'if(initiative&&bow)initiative.fire(s,q,u,target);':'if(bow)global.CampaignFieldBow?.fire(s,q,u,target);\n if(initiative&&bow)initiative.fire(s,q,u,target);',
   'const recovery=chosen?.recovery??1;':'const recovery=(chosen?.recovery??1)*(global.SuccessionField?.benefits.recovery(q,s,bow)??1);',
   'const shield=factor=>v.longSword?':'const shield=factor=>opp.lightPatrol?1:v.longSword?',
   'const dealt=damage*':'const dealt=damage*(global.SuccessionField?.benefits.guard(opp,s,front)??1)*',
   '(u.i===0?CFG.morale.officerLost:CFG.morale.soldierLost)':'(u.i===0?CFG.morale.officerLost:CFG.morale.soldierLost)*(global.SuccessionField?.benefits.casualty(q)??1)*(global.CampaignDiscipline?.casualty(q)??1)'
  }
  for old,new in hooks.items():
   assert src.count(old)==1
   src=src.replace(old,new)
 return src
(out/'engine.js').write_text('\n;\n'.join(content(f) for f in parts))
