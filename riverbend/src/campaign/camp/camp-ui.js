(function(){
  'use strict';
  const C=window.RiverCompany;
  const $=id=>document.getElementById(id);
  const el=(tag,content,css)=>{
    const node=document.createElement(tag);
    if(content!=null)node.textContent=String(content);
    if(css)node.className=css;
    return node;
  };
  const chapters=Object.freeze({
    one:['../','Back to Chapter I'],
    crisis:['../succession/?crisis=1','Back to the succession crisis'],
    'claim-crisis':['../claim/?crisis=1','Back to the claim'],
    succession:['../succession/','Back to Chapter II'],
    claim:['../claim/','Back to Chapter III']
  });
  const chapter=new URLSearchParams(location.search).get('chapter');
  [$('chapterBack').href,$('chapterBack').textContent]=chapters[Object.hasOwn(chapters,chapter)?chapter:'one'];
  function tell(message,problem=false){
    const node=$('notice');node.textContent=message;node.classList.toggle('problem',problem);node.hidden=false;
  }
  if(!C){tell('The company ledger could not be loaded. Reopen camp to try again.',true);return;}
  let storage=null;
  try{
    storage=window.localStorage;
    const probe=C.SAVE+'.probe';
    storage.setItem(probe,'1');storage.removeItem(probe);
  }catch{storage=null;}
  if(!storage)tell('Browser storage is unavailable. Look around, but camp decisions cannot be saved.',true);
  let selected=null,lastView=null;
  const initial=C.fresh();
  if(storage)try{
    // Install a new ledger once; otherwise entering camp repeatedly rerolls its encounter.
    if(!storage.getItem(C.SAVE))storage.setItem(C.SAVE,JSON.stringify(initial));
  }catch{storage=null;tell('A new company ledger could not be saved. Look around, but decisions are disabled.',true);}
  const read=()=>{
    const raw=storage?.getItem(C.SAVE);
    return raw?C.read(raw):initial;
  };
  function budget(energy,coin=0){
    return [energy?energy+' energy':'',coin?coin+' coin':''].filter(Boolean).join(' · ')||'No cost';
  }
  function isBlocked(view,cost,coin=0){
    return !storage||C.locked(storage)||view.energy<cost||view.coin<coin;
  }
  function run(type,id,focus){
    if(!storage||C.locked(storage)){tell('Finish or withdraw the active expedition before making camp decisions.',true);render();return;}
    // Read current storage again so another camp tab cannot leave stale costs on screen.
    try{
      const next=C.act(read(),{type,id});
      if(!next.ok){tell(next.message||'That action is no longer available.',true);render(focus);return;}
      storage.setItem(C.SAVE,JSON.stringify(next.state));
      if(type==='recruit'){
        const previous=new Set((lastView?.people||[]).map(p=>p.id));
        const person=C.view(next.state).people?.find(p=>!previous.has(p.id)&&p.slot===id);
        if(person)selected=person.id;
      }
      tell(next.message||'Decision recorded.');render(focus);
    }catch{tell('Camp progress could not be saved. Your choice was not recorded.',true);render(focus);}
  }
  function choice({label,details,cost,disabled,act,key}){
    const b=el('button',undefined,'choice');
    b.type='button';b.disabled=Boolean(disabled);if(key)b.dataset.campAction=key;b.onclick=act;
    b.append(el('b',label));
    if(details)b.append(el('small',details));
    if(cost)b.append(el('small',cost,'cost'));
    return b;
  }
  const statusOf=p=>p.state==='dead'||p.state==='fallen'?'fallen':p.state==='wounded'?'wounded':'ready';
  const states={ready:'Ready',wounded:'Severely injured',fallen:'Fallen'};
  function personPortrait(person){
    // Only reuse a portrait for its own character. Other names get a role seal.
    const owner=String(person.name||'').trim().toLowerCase().split(/\s/)[0];
    const key=String(person.portrait||'').split('/').at(-1).replace(/\.webp$/,'');
    if(['rook','nessa','isel','tarin'].includes(owner)&&owner===key){
      const img=el('img',undefined,'portrait');img.alt='';img.width=64;img.height=64;
      img.src='portraits/'+key+'.webp';return img;
    }
    const seal=el('span',statusOf(person)==='fallen'?'◇':'✦','portrait mark');
    seal.setAttribute('aria-hidden','true');return seal;
  }
  function drawProfile(person,view){
    const box=$('profile');box.replaceChildren();box.hidden=!person;if(!person)return;
    const state=statusOf(person),head=el('div',undefined,'profile-head'),identity=el('div');
    const name=el('h3',person.name);name.id='activeMember';name.tabIndex=-1;
    identity.append(name,el('p',[person.role,states[state],state!=='fallen'&&Number.isFinite(person.trust)?'Trust '+person.trust:''].filter(Boolean).join(' · '),'muted'));
    head.append(personPortrait(person),identity);box.append(head);
    if(state==='fallen'){
      box.append(el('p','Their place stays empty until you take on a recruit. Their name stays on the memorial.','spoken'));
      return;
    }
    if(person.injuryStreak>0)box.append(el('p',person.injuryStreak+'/'+C.INJURY_LIMIT+' consecutive severe injuries. '+(person.injuryStreak===2?'Another severe injury on their next deployment would be fatal.':'Returning without a severe injury resets the count.'),'spoken'));
    if(person.reply||person.line)box.append(el('blockquote',person.reply||person.line));
    if(state==='wounded')box.append(el('p','Not fit to march. Treatment returns them to duty; waiting here does not.','spoken'));
    if(person.history?.length&&state==='wounded')box.append(el('p',person.history.at(-1),'muted'));
    const actions=el('div',undefined,'choices');
    if(person.topics?.length)box.append(el('p','Talk at the fire','scene-reply-label'));
    for(const topic of person.topics||[]){
      const key='talk-'+topic.id;
      actions.append(choice({label:topic.label,details:topic.answered?'Already discussed':null,cost:topic.answered?null:budget(1),
        disabled:topic.answered||isBlocked(view,1),act:()=>run('talk',topic.id,key),key}));
    }
    if(state==='wounded'){
      actions.append(choice({label:'Tend wound',details:'Return them to duty. Treatment does not reset their injury streak.',cost:budget(1,1),
        disabled:isBlocked(view,1,1),act:()=>run('treat',person.id,'profile'),key:'treat-'+person.id}));
    }
    box.append(actions);
  }
  function drawRoster(view){
    const people=view.people||[], holder=$('roster');holder.replaceChildren();
    const living=people.filter(p=>statusOf(p)!=='fallen');
    const fallen=people.filter(p=>statusOf(p)==='fallen');
    const wounded=living.filter(p=>statusOf(p)==='wounded');
    const count=living.length-wounded.length;
    $('rosterCounts').textContent=count+' ready · '+wounded.length+' wounded · '+fallen.length+' fallen';
    const squadRows={line:'Ward Infantry',pikes:'Pike Guard',bows:'Longbows',horse:'Light Horse'};
    $('squadReadiness')?.replaceChildren(...Object.entries(squadRows).map(([key,label])=>{
      const members=people.filter(p=>p.slot?.startsWith(key+':'));
      const n=code=>members.filter(p=>statusOf(p)===code).length;
      return el('li',label+': '+n('ready')+' ready · '+n('wounded')+' wounded · '+n('fallen')+' fallen');
    }));
    const fire=$('quietFireText');
    if(fire){
      const named=name=>people.find(p=>p.name===name);
      if(['Rook','Nessa','Renn','Moss'].some(name=>!named(name)))fire.textContent='Rowan takes the nearest stool. Someone slides a bowl across without looking up. For once, nobody asks him how far they march tomorrow.';
      else if(statusOf(named('Rook'))==='fallen'||statusOf(named('Nessa'))==='fallen')fire.textContent='A new voice tells the old joke about the turnip. Rowan laughs late. It’s the first time he’s heard someone else tell it.';
      else if(statusOf(named('Moss'))==='fallen')fire.textContent='Rook sets a bowl by Moss’s stool. He looks at it for a while. “Habit,” he says. Rowan sits beside him. The stew goes cold.';
      else if(statusOf(named('Renn'))==='wounded')fire.textContent='Nessa lifts a second bowl. “For Renn. Says his arm’s fine. Couldn’t lift a spoon at noon.” Rowan takes it from her. “Give me the one with the boot in it. He’ll know I came myself.”';
      else fire.textContent='“Who put a boot in the stew?” asks Nessa. “That’s a turnip,” says Rook. “Then why’s it my size?” Rowan puts his own bowl down. “I thought mine was a heel.”';
    }

    if(!people.some(p=>p.id===selected))selected=living[0]?.id??fallen[0]?.id??null;
    const person=people.find(p=>p.id===selected);
    drawProfile(person,view);
    const regular=people.length>10?living.filter(p=>statusOf(p)==='ready'&&!p.portrait&&p.id!==selected):[];
    const notable=[...living,...fallen].filter(p=>!regular.includes(p));
    function pick(p){
      const state=statusOf(p),b=el('button',undefined,'person-pick');b.type='button';
      b.setAttribute('aria-pressed',String(p.id===selected));
      b.append(el('b',p.name),el('small',[p.role,states[state]].filter(Boolean).join(' · '),state));
      b.onclick=()=>{
        selected=p.id;drawRoster(lastView);const active=$('activeMember');active?.focus({preventScroll:true});
        if(window.matchMedia('(max-width:720px)').matches)active?.scrollIntoView({block:'nearest'});
      };
      return b;
    }
    holder.append(...notable.map(pick));
    if(regular.length){
      const more=el('details',undefined,'full-roster');const cards=el('div',undefined,'people');cards.append(...regular.map(pick));
      more.append(el('summary','Meet the rest of the company ('+regular.length+')'),cards);holder.append(more);
    }
    const memorial=$('memorial');memorial.hidden=!fallen.length;
    $('names').replaceChildren(...fallen.map(p=>el('li',p.name+(p.role?' · '+p.role:'')+(p.history?.length?' · '+p.history.at(-1):''))));
  }
  function drawActions(view){
    const holder=$('campActions');holder.replaceChildren();
    holder.append(choice({label:'Train the company',details:view.drill>=4?'The company has mastered this drill.':'Run formation drills and improve discipline in the field.',cost:budget(2,1),
      disabled:view.drill>=4||isBlocked(view,2,1),act:()=>run('train',undefined,'train'),key:'train'}));
    for(const v of view.vacancies||[]){
      holder.append(choice({label:'Recruit '+v.label,details:'Fill this place in the line. The original member remains on the memorial.',cost:budget(1,3),
        disabled:isBlocked(view,1,3),act:()=>run('recruit',v.slot,'profile'),key:'recruit-'+v.slot}));
    }
    if(!view.vacancies?.length)holder.append(el('p','No open places in the company.','muted'));
    $('dayHelp').textContent='Energy renews after a battle. Win to earn 3 camp coin, or return from a loss with 1. Camp coin is separate from campaign silver.';
  }
  function drawEncounter(view){
    const e=view.encounter;$('encounter').hidden=!e;if(!e)return;
    $('encounterTitle').textContent=e.title;$('encounterText').textContent=e.text;
    $('encounterActions').replaceChildren(...(e.options||[]).map(o=>choice({
      label:o.label,details:o.details,cost:budget(Number.isFinite(o.cost)?o.cost:0,Number.isFinite(o.coin)?o.coin:0),
      disabled:o.ready===false||isBlocked(view,Number.isFinite(o.cost)?o.cost:0,Number.isFinite(o.coin)?o.coin:0),
      act:()=>run('encounter',o.id,'notice'),key:'encounter-'+o.id
    })));
  }
  function focusNext(target){
    if(!target)return;
    if(target==='notice'){$('notice').focus({preventScroll:true});return;}
    if(target==='profile'){$('activeMember')?.focus({preventScroll:true});return;}
    const candidate=[...document.querySelectorAll('button[data-camp-action]')].find(b=>b.dataset.campAction===target&&!b.disabled);
    (candidate||$('notice')).focus({preventScroll:true});
  }
  function render(focus){
    try{
      const view=C.view(read());lastView=view;
      $('camp').hidden=false;$('lock').hidden=!storage||!C.locked(storage);
      $('day').textContent='Camp · Day '+view.day;
      $('brief').textContent=view.brief||'The company makes camp between expeditions.';
      for(const k of ['energy','coin','drill','trust'])$(k).textContent=view[k]??'–';
      drawEncounter(view);drawActions(view);drawRoster(view);
      const log=Array.isArray(view.log)?view.log:[];
      $('journal').replaceChildren(...(log.length?log.slice(0,12).map(line=>el('li',line)):[el('li','The company has not yet made a camp decision.','muted')]));
      focusNext(focus);
    }catch{tell('The company ledger could not be read. Your saved progress was not changed.',true);}
  }
  window.addEventListener('pageshow',()=>render());
  // Campaign saves and the company save may change in another tab.
  window.addEventListener('storage',()=>render());
  render();
})();
