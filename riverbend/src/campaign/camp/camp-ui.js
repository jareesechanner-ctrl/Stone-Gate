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
  const statusOf=p=>p.state==='dead'||p.state==='fallen'?'fallen':p.state==='wounded'?'wounded':p.state==='departed'?'departed':p.state==='regrouping'?'regrouping':'ready';
  const states={ready:'Ready',wounded:'Severely injured',fallen:'Fallen',departed:'Departed',regrouping:'Regrouping'};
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
  const changed=(n,label)=>n?(n>0?'+':'−')+Math.abs(n)+' '+label:label+' unchanged';
  const effects=r=>[budget(r.energy,r.coin),changed(r.trust,'personal trust'),changed(r.company,'company trust')].join(' · ');
  let recent=null;
  function drawTalk(person,view){
    const holder=el('section',undefined,'camp-talk');
    holder.append(el('p','Talk at the fire','scene-reply-label'),
      el('p','Read Rowan’s exact words and their stakes before speaking. Closing the conversation costs nothing.','muted'));
    const topics=person.conversations||[],first=topics.find(t=>!t.answered);
    for(const t of topics){
      const d=el('details',undefined,'talk-scene');
      const justSpoke=recent?.person===person.id&&recent.topic===t.id;
      d.open=!!justSpoke||(!recent||recent.person!==person.id)&&t===first;
      if(t.memory?.copy)d.dataset.spoken=t.memory.copy;
      const summary=el('summary',t.title+(t.answered?' · Recorded':''));
      d.append(summary);
      if(t.memory){
        const m=t.memory, tone=m.tone?' · '+m.tone:'';
        if(m.line)d.append(el('p','Rowan'+tone+': “'+m.line+'”','talk-transcript'));
        else d.append(el('p','From your earlier campaign save. No cost to reread.','muted'));
        d.append(el('blockquote','“'+m.copy+'”'));
        if(m.line)d.append(el('p',effects(m),'talk-effects'));
      }else{
        d.append(el('p',t.setup,'talk-setup'));
        const choices=el('div',undefined,'talk-replies');
        for(const r of t.replies){
          const id=person.id+':'+t.id+':'+r.id;
          const card=el('button',undefined,'choice talk-reply');
          card.type='button';card.dataset.tone=r.tone.toLowerCase();card.disabled=isBlocked(view,r.energy,r.coin);card.dataset.campAction='reply-'+id;
          card.onclick=()=>{recent={person:person.id,topic:t.id};run('reply',id,'notice');};
          const cap=(r.atLimit?' · Personal trust at its limit':'')+(r.companyAtLimit?' · Company trust at its limit':'');
          card.append(el('small',r.tone,'talk-tone'),el('b','“'+r.line+'”'),el('small',effects({...r,...r.applied})+cap,'talk-effects'));
          choices.append(card);
        }
        d.append(choices);
      }
      if(t.model){
        const info=el('details',undefined,'talk-strategy');
        info.append(el('summary','Strategy note · '+t.model[0]),el('p',t.model[1]),el('p','In real life: '+t.model[2],'muted'));
        d.append(info);
      }
      holder.append(d);
    }
    return holder;
  }
  function reformActions(squad,view,key){
    return [[1,0,'regroup-energy','Spend energy'],[0,1,'regroup-coin','Pay camp coin']].map(([energy,coin,type,label])=>choice({
      label:label+' to reform '+squad.label,details:squad.count+' regrouping. Any wounded still need treatment.',
      cost:budget(energy,coin),disabled:isBlocked(view,energy,coin),act:()=>run(type,squad.id,key==='profile'?'profile':'train'),key:type+'-'+key+'-'+squad.id
    }));
  }
  function drawProfile(person,view,box=$('profile'),includeTalk=true){box.replaceChildren();box.hidden=!person;if(!person)return;
    const state=statusOf(person),head=el('div',undefined,'profile-head'),identity=el('div');
    const name=el('h3',person.name);if(box===$('profile'))name.id='activeMember';name.tabIndex=-1;
    identity.append(name,el('p',[person.role,states[state],state!=='fallen'&&Number.isFinite(person.trust)?'Trust '+person.trust:''].filter(Boolean).join(' · '),'muted'));
    head.append(personPortrait(person),identity);box.append(head);
    if(state==='departed'){box.append(el('p',person.history?.at(-1)||'Left the company.','spoken'));return;}
    if(state==='fallen'){
      box.append(el('p','Their place stays empty until you take on a recruit. Their name stays on the memorial.','spoken'));
      return;
    }
    if(person.injuryStreak>0)box.append(el('p',person.injuryStreak+'/'+C.INJURY_LIMIT+' consecutive severe injuries. '+(person.injuryStreak===2?'Another severe injury on their next deployment would be fatal.':'Returning without a severe injury resets the count.'),'spoken'));
    if(person.line)box.append(el('blockquote',person.line));
    if(state==='wounded')box.append(el('p','Not fit to march. Treatment returns them to duty; waiting here does not.','spoken'));
    if(person.history?.length&&state==='wounded')box.append(el('p',person.history.at(-1),'muted'));
    const actions=el('div',undefined,'choices');
    if(state==='regrouping'){
      box.append(el('p','Off the field until their squad reforms. They are still part of the company.','spoken'));
      const origin=person.id===person.slot+':0'?'core':'hire';
      const squad=view.regrouping?.find(g=>g.id===person.slot.split(':')[0]+':'+origin);
      if(squad)actions.append(...reformActions(squad,view,'profile'));
    }
    if(includeTalk&&person.conversations?.length)box.append(drawTalk(person,view));
    if(state==='wounded'){
      actions.append(choice({label:'Tend wound',details:'Return them to duty. Treatment does not reset their injury streak.',cost:budget(1,1),
        disabled:isBlocked(view,1,1),act:()=>run('treat',person.id,'profile'),key:'treat-'+person.id}));
    }
    box.append(actions);
  }
  function drawRoster(view){
    const people=view.people||[], holder=$('roster');holder.replaceChildren();
    const departed=people.filter(p=>statusOf(p)==='departed');
    const living=people.filter(p=>!['fallen','departed'].includes(statusOf(p)));
    const fallen=people.filter(p=>statusOf(p)==='fallen');
    const wounded=living.filter(p=>statusOf(p)==='wounded');
    const count=living.filter(p=>statusOf(p)==='ready').length,regrouping=living.filter(p=>statusOf(p)==='regrouping').length;
    $('rosterCounts').textContent=count+' ready · '+wounded.length+' wounded · '+fallen.length+' fallen'+(regrouping?' · '+regrouping+' regrouping':'')+(departed.length?' · '+departed.length+' departed':'');
    const squadRows={line:'Ward Infantry',pikes:'Pike Guard',bows:'Longbows',horse:'Light Horse'};
    $('squadReadiness')?.replaceChildren(...Object.entries(squadRows).map(([key,label])=>{
      const members=people.filter(p=>p.slot?.startsWith(key+':'));
      const n=code=>members.filter(p=>statusOf(p)===code).length;
      return el('li',label+': '+n('ready')+' ready · '+n('wounded')+' wounded · '+n('fallen')+' fallen'+(n('regrouping')?' · '+n('regrouping')+' regrouping':'')+(n('departed')?' · '+n('departed')+' departed':''));
    }));
    const fire=$('quietFireText');
    if(fire){
      const named=name=>people.find(p=>p.name===name);
      if(['Rook','Nessa','Renn','Moss'].some(name=>!named(name)||statusOf(named(name))==='departed'))fire.textContent='Rowan takes a stool. Someone slides a bowl across without looking up. Nobody has moved the spare stool since the company last ate together.';
      else if(statusOf(named('Rook'))==='fallen'||statusOf(named('Nessa'))==='fallen')fire.textContent='A new voice tells the old joke about the turnip. Rowan laughs late. It’s the first time he’s heard someone else tell it.';
      else if(statusOf(named('Moss'))==='fallen')fire.textContent='Rook sets a bowl by Moss’s stool. He looks at it for a while. “Habit,” he says. Rowan sits beside him. The stew goes cold.';
      else if(statusOf(named('Renn'))==='wounded')fire.textContent='Nessa lifts a second bowl. “For Renn. Says his arm’s fine. Couldn’t lift a spoon at noon.” Rowan takes it from her. “Give me the one with the boot in it. He’ll know I came myself.”';
      else fire.textContent='“Who put a boot in the stew?” asks Nessa. “That’s a turnip,” says Rook. “Then why’s it my size?” Rowan puts his own bowl down. “I thought mine was a heel.”';
    }

    if(!people.some(p=>p.id===selected))selected=living[0]?.id??fallen[0]?.id??null;
    const person=people.find(p=>p.id===selected);
    drawProfile(person,view);
    const regular=people.length>10?living.filter(p=>statusOf(p)==='ready'&&!p.portrait&&p.id!==selected):[];
    const notable=[...living,...departed,...fallen].filter(p=>!regular.includes(p));
    function pick(p){
      const state=statusOf(p),b=el('button',undefined,'person-pick');b.type='button';
      b.setAttribute('aria-pressed',String(p.id===selected));
      b.append(el('b',p.name),el('small',[p.role,states[state]].filter(Boolean).join(' · '),state));
      b.onclick=()=>{
        selected=p.id;recent=null;drawRoster(lastView);const active=$('activeMember');active?.focus({preventScroll:true});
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
    for(const squad of view.regrouping||[])holder.append(...reformActions(squad,view,'camp'));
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
  function drawLoyalty(){
    const box=$('loyaltyPanel'),L=window.RiverLoyalty;
    if(!box||!L||!storage||!['succession','crisis'].includes(chapter))return;
    const key='riverbend.campaign.succession'+(chapter==='crisis'?'.crisis':'')+'.v1';
    const latest=()=>JSON.parse(storage.getItem(key)||'null');
    let s=latest();if(!s)return;
    if(s.loyalty?.departure)C.applyDeparture(storage,s.loyalty.departure);
    const c=read(), next=L.review(s,c);
    if(next!==s&&!C.locked(storage)){storage.setItem(key,JSON.stringify(next));s=next;}
    window.RiverLoyaltyUI?.draw(box,C.locked(storage)?{...s,pending:s.pending??true}:s,c,(kind,id)=>{
      if(C.locked(storage))return;
      const current=latest();if(!current)return;
      const n=kind==='archer'?L.decide(current,read(),id):L.named(current,read(),id);
      if(n===current)return;
      storage.setItem(key,JSON.stringify(n));
      if(n.loyalty?.departure)C.applyDeparture(storage,n.loyalty.departure);
      render();tell('The company recorded your answer.');
    });
  }
  let openBeat=null;
  function drawPrivate(){
    const box=$('privateBeats'),P=window.RiverPrivateBeats;
    if(!box||!P||!storage)return;
    box.replaceChildren();
    const c=read(), x=P.context(storage,chapter,c);
    for(const sc of P.scenes(x,c)){
      const card=el('details',undefined,'private-beat'), mark=el('summary',sc.title);
      card.dataset.beat=sc.id;card.open=openBeat===sc.id;card.append(mark,el('p',sc.setup,'muted'));
      const transcript=(who,words)=>{
        const e=el('p',undefined,'private-line');e.append(el('b',who+': '),el('span','“'+words+'”'));return e;
      };
      for(const l of sc.lines)card.append(transcript(l.who,l.text));
      const prev=sc.options.find(o=>o.id===sc.chosen);
      if(prev){
        if(prev.id!=='pass')card.append(transcript('Rowan',prev.text));
        for(const l of prev.lines)card.append(transcript(l.who,l.text));
      }else if(sc.options.length){
        const opts=el('div',undefined,'talk-replies');
        for(const o of sc.options){
          const label=o.label??(sc.id==='iona'?{interest:'Show interest',friend:'Keep it friendly',space:'Give her space'}[o.id]:sc.id==='iona-later'?(o.id==='stay'?'Accept the invitation':'Not tonight'):o.id==='join'?'Join in':'Leave them to it');
          opts.append(choice({label,details:o.text,cost:'No cost · no change to campaign standing',disabled:C.locked(storage),act:()=>{
           if(C.locked(storage))return;
           if(P.choose(storage,chapter,read(),sc.id,o.id)){openBeat=sc.id;render();tell('Evening remembered.');}
          }}));
        }
        card.append(opts);
      }
      box.append(card);
    }
  }
  const scene=window.LocationScene&&$('locationScene')?window.LocationScene({
    host:$('locationScene'),storage,mode:chapter??'one',
    bridge:{locked:()=>C.locked(storage),echo:(place,action)=>{
      const E=window.RiverDailyEcho,W=window.RiverLocations;
      if(!storage||!E||!W||C.locked(storage))return null;
      const company=read(),x=W.projection(storage,chapter??'one',company,place);
      const loyalty=x.ch===2&&x.campaign?window.RiverLoyalty?.observe(x.campaign,company):null;
      const result=E.update(company,x,loyalty,place,action);
      if(result.company!==company){
        try{storage.setItem(C.SAVE,JSON.stringify(result.company));}
        catch{return null;}
        if(action!=='show')render();
      }
      const data=E.reports[result.view?.id];
      return result.view?{...result.view,data,coin:result.company.coin,known:data&&E.knows(result.company,data[3],x.campaign,x.ch,x.mode)}:null;
    },profile:(p,v,talk=true)=>{
      const panel=el('div',undefined,'profile');drawProfile(p,v,panel,talk);return panel;
    }}
  }):null;
  function render(focus){
    try{
      drawLoyalty();
      const view=C.view(read());lastView=view;
      $('camp').hidden=false;$('lock').hidden=!storage||!C.locked(storage);
      $('day').textContent='Camp · Day '+view.day;
      $('brief').textContent=view.brief||'The company makes camp between expeditions.';
      for(const k of ['energy','coin','drill','trust'])$(k).textContent=view[k]??'–';
      drawEncounter(view);drawActions(view);drawRoster(view);drawPrivate();
      const log=Array.isArray(view.log)?view.log:[];
      $('journal').replaceChildren(...(log.length?log.slice(0,12).map(line=>el('li',line)):[el('li','The company has not yet made a camp decision.','muted')]));
      scene?.update(view);
      if(!scene||!document.querySelector('dialog.location-modal[open]'))focusNext(focus);
    }catch{tell('The company ledger could not be read. Your saved progress was not changed.',true);}
  }
  window.addEventListener('pageshow',()=>render());
  // Campaign saves and the company save may change in another tab.
  window.addEventListener('storage',()=>render());
  render();
})();
