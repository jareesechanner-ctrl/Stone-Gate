(()=>{
 'use strict';
 const W=window.RiverWar,C=window.RiverCompany,$=id=>document.getElementById(id);
 let store;
 try{store=localStorage;}catch{}
 let s=W.read(store)??W.fresh(), selected=Math.min(s.stage,W.STEPS.length-1);
 const box=(tag,copy,css)=>{
  const e=document.createElement(tag);
  if(copy!=null)e.textContent=copy;
  if(css)e.className=css;
  return e;
 };
 const note=text=>{$('notice').textContent=text;};
 function update(fn,success,focus){
  const next=fn(W.read(store)??s);
  if(!next||!W.write(store,next)){note('This order could not be saved. Check your company, supplies or browser storage.');return false;}
  s=next;
  note(success??'');
  draw();
  if(focus)document.querySelector(focus)?.focus({preventScroll:true});
  return true;
 }
 function button(copy,act,disabled=false,css){
  const b=box('button',copy,css);
  b.type='button';b.disabled=disabled;b.onclick=act;
  return b;
 }
 function currentURL(){
  const {map,runId}=s.pending;
  return map==='riverbend'?'../../Break-the-Line-Hold-Riverbend.html?war='+encodeURIComponent(runId):
   '../../campaign-field/index.html?'+new URLSearchParams({map,run:runId,war:'1'});
 }
 function launch(){
  const id=crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
  if(update(v=>W.start(v,id)))location.href=currentURL();
 }
 function select(i,target){
  selected=i;
  draw();
  $(target).querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
 }
 function draw(){
  const c=s.company,ready=c.roster.filter(p=>p.state==='ready').length,complete=s.stage===W.STEPS.length;
  $('resources').replaceChildren(...[['Gold',c.coin],['Camp actions',c.energy],['Ready',ready]].map(([label,value])=>{
   const d=box('div');d.append(box('dt',label),box('dd',value));return d;
  }));
  for(const pin of [true,false]){
   const id=pin?'map-pins':'route-list';
   $(id).replaceChildren(...W.STEPS.map((m,i)=>{
    const b=button(pin?i+1:m.name,()=>select(i,id));
    const status=i<s.stage?'Won':i===s.stage?'Current':'Ahead';
    b.setAttribute('aria-pressed',String(i===selected));
    if(pin){
     b.style.left=m.at[0]+'%';b.style.top=m.at[1]+'%';
     b.setAttribute('aria-label',m.name+' · '+m.type+' · '+status);
     return b;
    }
    b.append(box('small',m.type+' · '+status));
    const row=box('li');row.append(b);return row;
   }));
  }
  const m=W.STEPS[selected],host=$('mission');
  host.replaceChildren(box('small',m.type+' · '+m.pay+' gold for victory'),box('h3',m.name),box('p',m.order));
  const actions=box('div',null,'war-actions');
  host.append(actions);
  if(complete){
   actions.append(box('strong','Route complete. Your company has secured every objective.'));
  }else if(s.pending){
   const a=box('a','Resume '+W.STEPS[s.stage].name,'war-primary');
   a.href=currentURL();
   actions.append(a);
   if(s.pending.map==='riverbend')actions.append(button('Cancel siege muster',()=>update(v=>v.pending?.map==='riverbend'&&W.release(v),'The army returned to camp. The siege can be reopened from new orders.')));
  }else if(selected===s.stage){
   actions.append(button('Muster for '+m.name,launch,!ready,'war-primary'));
  }else actions.append(button('Show current mission',()=>select(s.stage,'route-list')));
  $('muster-caption').textContent=s.pending?'Company orders are locked while a battle is outstanding.':'Training gives every soldier in the squad more maximum health. Recruits and treated soldiers are available at the next muster.';
  const restPrice=W.restPrice(s);
  $('camp-actions').replaceChildren(
   button(restPrice?'Rest a day · '+restPrice+' gold':'Use the field infirmary · free',()=>update(v=>W.change(v,'rest'),
    restPrice?'Camp actions restored. Wounds in camp have one day less to recover.':'Infirmary care advanced recovery by one day.'),!W.canRest(s)),
   box('small',restPrice?'Restore camp actions and give wounds one day to heal.':'Wounds heal over time. Free care preserves your current camp actions.'));
  const open=new Set([...$('company').querySelectorAll('details[open]')].map(d=>d.dataset.role));
  $('company').replaceChildren(...Object.keys(W.roles).map(role=>{
   const g=W.group(s,role),card=box('article',null,'war-squad'),cap=g.people.length,level=g.level;
   card.append(box('h3',g.title),box('small','Level '+level+' · +'+W.hpBonus(level)+'% max HP · '+g.ready+' ready · '+cap+'/'+W.capacity+' enlisted'));
   const controls=box('div',null,'war-actions');card.append(box('p',level===W.maxLevel?'Fully trained.':'Next training takes the squad to +'+W.hpBonus(level+1)+'% max HP.'),controls);
   const recruit=button('Recruit · 3 gold, 1 action',()=>update(v=>W.change(v,'recruit',role),'A new '+g.title+' soldier will muster in the next battle.','[data-action="recruit-'+role+'"]'),s.pending||!g.vacancy||c.coin<3||c.energy<1);
   recruit.dataset.action='recruit-'+role;
   recruit.setAttribute('aria-label','Recruit '+g.title+' · 3 gold, 1 action');
   const train=button('Train · '+W.trainCost(level)+' gold',()=>update(v=>W.change(v,'train',role),g.title+' reached level '+(level+1)+'.','[data-action="train-'+role+'"]'),s.pending||!cap||level===W.maxLevel||c.coin<W.trainCost(level));
   train.dataset.action='train-'+role;
   train.setAttribute('aria-label','Train '+g.title+' · '+W.trainCost(level)+' gold');
   controls.append(recruit,train);
   const people=box('details');people.dataset.role=role;
   people.open=open.has(role)||g.people.some(p=>p.state!=='ready'||p.injury);
   const list=box('ul');
   people.append(box('summary','Soldiers ('+cap+')'),list);
   for(const p of g.people){
    const row=box('li');
    const condition=p.state==='wounded'?'Wounded · '+(p.restLeft??3)+' rest days':p.state==='regrouping'?'Regrouping':p.injury==='light'?'Light wound · starts at reduced HP':'Ready';
    row.append(box('span',p.name+' · '+condition));
    if(p.state==='wounded'||p.injury==='light'&&p.state==='ready')
     row.append(button('Treat · 1 gold, 1 action',()=>update(v=>W.change(v,'treat',p.id),p.name+' will enter the next battle at full health.'),s.pending||c.coin<1||c.energy<1));
    list.append(row);
   }
   const fallen=c.roster.filter(p=>p.state==='dead'&&p.slot.startsWith(role+':'));
   if(fallen.length)list.append(box('li','Memorial · '+fallen.map(p=>p.name).join(', ')));
   card.append(people);
   return card;
  }));
  const breaks=C.view(c).regrouping;
  for(const g of breaks)$('company').append(button('Reform '+g.label+' · 1 action',()=>update(v=>W.change(v,'regroup-energy',g.id),g.label+' reformed.'),s.pending||!c.energy));
  const reports=[...s.reports].reverse().map(r=>{
   const line=box('li');
   const duration=Math.floor(r.elapsedSeconds/60)+':'+String(Math.floor(r.elapsedSeconds%60)).padStart(2,'0');
   line.append(box('strong',W.STEPS[r.stage]?.name+' · '+(r.outcome==='won'?'Victory':'Defeat')+' · '+duration),
    box('p',r.reason+' · '+r.paid+' gold'+(r.aid?' · '+r.aid+' emergency relief':'')+(r.outcome==='lost'?' · Retry at the same location':'')+'.'));
   return line;
  });
  $('reports').replaceChildren(...(reports.length?reports:[box('li','Reports appear when you return from battle.')]));
 }
 window.addEventListener('pageshow',()=>{s=W.read(store)??s;selected=Math.min(s.stage,W.STEPS.length-1);draw();});
 draw();
})();
