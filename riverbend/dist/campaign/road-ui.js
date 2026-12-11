(function(){
'use strict';
const R=window.RiverRoad;
const e=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
const btn=(label,cb,disabled)=>{const b=e('button',label,'road-choice');b.type='button';b.disabled=!!disabled;b.onclick=cb;return b;};
const seen=new Map();
const speakers={letter1:'Hal, seal-clerk',letter2:'Hal, seal-clerk',sable:'Captain Sable',drill:'Bram',boots:'Rook',bram:'Hal, seal-clerk',dirty:'Toll-clerk',notice:'The veteran'};
const highRisk=k=>['trap-hire','parley','departure'].includes(k);
function panel(root,s,c,company,commit,soloCommit){
 if(!root)return;
 root.hidden=!s||!!s.pending;
 document.querySelectorAll('[data-road-link]').forEach(link=>link.hidden=root.hidden);
 if(root.hidden)return;
 const r=R.read(s), list=R.choices(s,c,company), terminal=!!r.ending, solo=r.party==='subordinate';
 const requested=new URLSearchParams(location.search).get('roadCard');
 const previous=root.querySelector('details[data-card][open]')?.dataset.card;
 if(previous)seen.set(c,previous);else if(requested&&list.some(v=>v.id===requested))seen.set(c,requested);
 const hasRequested=!requested||list.some(v=>v.id===requested);
 root.replaceChildren();
 root.append(e('span','CAMPAIGN RECORD','label'),e('h2',terminal?r.ending==='dead'?'Rowan’s campaign has ended':'After Rowan’s last decision':'Road & Company'));
 if(terminal){
  const plate=window.RiverScenery?.plate(r.ending==='dead'?'shuttered-yard':'ashes');if(plate)root.append(plate);
  for(const line of r.epilogue??[])root.append(e('p',line));
  return;
 }
 const meter=e('div',null,'road-meters');meter.setAttribute('aria-label','Campaign pressures');
 for(const [name,value,max] of [['Company chest',s.silver,Math.max(20,s.silver)],['Company bond',r.bond,10],['Riverbend standing',r.civic,10],['Crown heat',r.heat,10]]){
  const l=e('label',name+' · '+value+(name==='Company chest'?' silver':' / '+max)),g=e('meter');g.min=0;g.max=max;g.value=value;l.append(g);meter.append(l);
 }
 root.append(meter);
 const roster=R.ctx(s,c,company);
 root.append(e('p',(roster.alone?'Rowan alone':r.scale>0?'Growing support network':roster.aliveCount>0&&roster.aliveCount<12?'Depleted company':'Company on the road')+' · '+r.days+' road delay '+(r.days===1?'day':'days')+'.','road-small'));
 if(solo){
  root.append(e('p','There is no army to muster. You can now travel to the Crossing in a subordinate berth and testify without taking a seat.'),btn('Go to the hearing as a witness',()=>soloCommit?.('testify')),btn('Walk away from the hearing',()=>soloCommit?.('walk')));
 }
 const texts=R.summary(s), journal=e('div',null,'chronicle-host');
 const last=root._chronicleHost??journal;root._chronicleHost=last;
 if(window.RiverChronicle&&company){window.RiverChronicle.show(last,{company,road:r,memory:texts,link:c===1?'#campaignJournal':c===3?'#memory':'#ledger'});root.append(last);}
 else if(texts.length){const d=e('details');d.append(e('summary','What the campaign remembers'));for(const line of texts)d.append(e('p',line));root.append(d);}
 if(c===2&&r.payroll&&!r.payrollDue)root.append(e('p','Wages due at the guild summons: '+r.payroll+' silver for your hired watch.','road-small'));
 if(!hasRequested)root.append(e('p','That local decision is not available in your current record. It may already be settled or not yet open.','road-small'));
 const E=window.RiverDailyEcho, knows=flag=>E?.knows(company,flag,s,c,s.crisis?'crisis':'succession');
 if(knows('isel_early_warning')&&!s.loyalty?.decision)root.append(e('p','Nessa’s road word: check Company Loyalty before you count on the Longbows.','road-small'));
 if(!list.length)return;
 root.append(e('h3','Available road decisions','chronicle-action-head'));
 const wrapper=e('div',null,'road-cards');
 for(const k of list){
  const d=e('details');d.dataset.card=k.id;
  d.open=(seen.get(c)===k.id||k.id==='recovery');
  const quote=typeof k.quote==='function'?k.quote(R.ctx(s,c,company)):k.quote;
  d.append(e('summary',k.title));
  const plate=window.RiverScenery?.plate(window.RiverScenery.road[k.id]??'rain-road');
  if(plate)d.append(plate);
  d.append(e('p',quote));
  if(k.id==='parley'&&knows('knows_cael_yard'))d.append(e('p','Nessa’s contact saw crossbows taken into the loft. This is a warning, not proof.','road-small'));
  if(k.id==='letter2'&&knows('knows_elara_audit'))d.append(e('p','Nessa’s road word: the guild is auditing Iona’s winter tallies. She can’t certify an unchecked manifest.','road-small'));
  if(k.id==='parley')d.append(e('p','LETHAL RISK: the unguarded choice can end this run. You can still withdraw.','road-danger'));
  const [name,explain,example]=R.models[k.model], note=e('details',null,'road-strategy');
  note.append(e('summary','Strategy note · '+name),e('p',explain),e('p','Outside the game: '+example));d.append(note);
  const options=e('div',null,'road-options');
  for(const op of k.opts){
    const b=btn(op.label,()=>commit(k.id,op.id),!R.enabled(s,c,company,op));
    const costs=Object.entries(op.d).filter(([key,val])=>key in R.changes&&val).map(([key,val])=>(val>0?'+':'−')+Math.abs(val)+' '+R.changes[key]);
    if(costs.length)b.append(e('small',costs.join(' · ')));
    if(b.disabled)b.append(e('small','Required funds, supplies, equipment, or person unavailable.'));
    options.append(b);
  }
  d.append(options);
  const D=window.RiverSceneDeck;
  if(D&&window.RiverScenery&&quote){
   const scene=e('div',null,'road-contract-deck');
   const choices=D.actions(options);
   const term=['hire','trap-hire'].includes(k.id)?'Recruitment':['letter1','letter2','letter3','sable','wide-escort','orders'].includes(k.id)?'Contract':'Road decision';
   D.mount(scene,{title:k.title,eyebrow:'Road & Company · '+term,chapter:'Chapter '+['','I','II','III'][c],
    art:window.RiverScenery.road[k.id]??'rain-road',lines:[[speakers[k.id]??'On the road',quote]],
    choices:choices.map(o=>({...o,high:o.high||highRisk(k.id)})),tag:term,extras:[note]});
   const supplemental=[...d.children].filter(n=>n.matches('.road-small,.road-danger'));
   d.replaceChildren(d.firstElementChild,...supplemental,scene);
  }
  wrapper.append(d);
 }
 root.append(wrapper);
}
window.RiverRoadUI={panel};
})();
