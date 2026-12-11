(()=>{
'use strict';
const head=document.querySelector('.masthead,.mast'), S=window.RiverSave;if(!head||!S)return;
const path=location.pathname, mark=path.indexOf('/campaign/'), base=new URL(mark>=0?path.slice(0,mark)+'/campaign/':'/campaign/',location.href);
const q=new URLSearchParams(location.search), camp=path.includes('/camp/'), token=q.get('chapter')??(path.includes('/claim/')?(q.has('crisis')?'claim-crisis':'claim'):path.includes('/succession/')?(q.has('crisis')?'crisis':'succession'):'one');
const ii=token==='succession'||token==='crisis',iii=token==='claim'||token==='claim-crisis', chapter=iii?'III':ii?'II':'I';
const chapterURL=new URL(iii?'claim/'+(token==='claim-crisis'?'?crisis=1':''):ii?'succession/'+(token==='crisis'?'?crisis=1':''):'',base);
const saveKey='riverbend.campaign.'+(iii?'claim':ii?'succession':'chapter-one')+(['crisis','claim-crisis'].includes(token)?'.crisis':'')+'.v1';
const campURL=(view)=>{const url=new URL('camp/',base);url.searchParams.set('chapter',token);if(view)url.searchParams.set('view',view);return url;};
const el=(tag,v,cl)=>{const t=document.createElement(tag);if(v!=null)t.textContent=v;if(cl)t.className=cl;return t;};
const small=(v,cl)=>el('span',v,cl);
const nav=el('nav',null,'campaign-menu');nav.setAttribute('aria-label','Campaign navigation');
const frame=el('div',null,'campaign-menu-frame'), brand=el('a',null,'campaign-menu-brand');brand.href=base;
const seal=small('♜','campaign-menu-seal');seal.setAttribute('aria-hidden','true');brand.append(seal,small('Houses of Riverbend'),small('Ch. '+chapter,'campaign-menu-chip'));
const bar=el('div',null,'campaign-menu-tabs'), aside=el('div',null,'campaign-menu-utilities'), purse=el('div',null,'campaign-menu-purse');
purse.setAttribute('aria-label','Campaign resources');
const status=el('span',null,'campaign-menu-sr');status.setAttribute('role','status');
function pick(key){for(const b of bar.children){if(b.dataset.tab===key)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current');}}
function show(id){
 const p=document.getElementById(id);if(!p||!p.getClientRects().length)return false;
 const target=p.matches('h1,h2,h3')?p:p.querySelector('h1,h2,h3')??p;
 if(!target.hasAttribute('tabindex'))target.tabIndex=-1;target.focus({preventScroll:true});p.scrollIntoView({block:'start'});return true;
}
function tab(k,icon,label,action){
 const b=el('button');b.type='button';b.dataset.tab=k;const mark=small(icon);mark.setAttribute('aria-hidden','true');b.append(mark,small(label));
 b.onclick=()=>{status.textContent='';if(action()!==false)pick(k);};bar.append(b);
}
const tell=text=>{status.textContent=text;};
function opening(){
 if(camp){location.assign(chapterURL);return;}
 if(chapter==='I'){
  if(show('briarStory')||show('opening'))return;
  const replay=document.getElementById('replayOpening');if(replay?.getClientRects().length){replay.click();return;}
 }
 if(!show('chapter-prelude-heading'))document.querySelector('main h1')?.scrollIntoView({block:'start'});
}
const toChapter=(id)=>{const url=new URL(chapterURL);url.hash=id;location.assign(url);};
tab('opening','◈','Opening',opening);
tab('dialogue','❝','Dialogue',()=>{
 if(camp){toChapter(chapter==='I'?'opening':ii?'audience':'content');return;}
 if(!(ii?show('audience'):iii?show('content'):show('briarStory')||show('opening')||show('millbrookContract')||show('audience')))tell('Dialogue is not available here yet.');
});
tab('briefing','⚑','Briefing',()=>{
 if(camp){toChapter(chapter==='I'?'brief':ii?'audience':'content');return;}
 if(!(show('locationBriefing')||show(ii?'audience':iii?'content':'brief')||show('briarStory')||show('opening')))tell('The next briefing opens after the current scene.');
});
tab('map','⌖','Realm Map',()=>{location.assign(campURL('map'));});
tab('camp','♨','Camp',()=>{location.assign(campURL());});
tab('ledger','▤','Ledger',()=>{
 if(camp){toChapter(chapter==='I'?'campaignJournal':ii?'ledger':'memory');return;}
 if(!show(chapter==='I'?'campaignJournal':ii?'ledger':'memory'))tell('There are no dispatches to review yet.');
});
tab('chronicle','◷','Chronicle',()=>{if(!camp&&show('roadPanel'))return;location.assign(campURL('journal'));});
const siege=el('a','Siege Lab');siege.href=new URL('../Break-the-Line-Hold-Riverbend.html',base);
const save=el('button','Day 1 Save','campaign-day-save');save.type='button';save.setAttribute('aria-expanded','false');
const panel=document.querySelector('.save-portfolio');
if(panel){
 panel.id='campaign-save-popover';
 save.setAttribute('aria-controls',panel.id);
 nav.append(panel);
 panel.addEventListener('toggle',()=>save.setAttribute('aria-expanded',String(panel.open)));
 save.onclick=()=>{panel.open=!panel.open;if(panel.open)panel.querySelector('summary')?.focus({preventScroll:true});};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.open&&!document.querySelector('dialog[open]')){panel.open=false;save.focus();}});
 document.addEventListener('click',e=>{if(panel.open&&!panel.contains(e.target)&&!save.contains(e.target)&&!e.target.closest('dialog'))panel.open=false;});
}else save.disabled=true;
function update(){
 let v,c;try{v=JSON.parse(localStorage.getItem(saveKey)||'null');c=JSON.parse(localStorage.getItem('riverbend.campaign.company.v1')||'null');}catch{}
 const day=Number.isSafeInteger(c?.day)?c.day:1;save.textContent='Day '+day+' Save';
 const chips=[];
 for(const [name,k] of [['Silver','silver'],['Supply','supply'],['Renown','renown']]){
  const fallback=!camp?document.getElementById(k)?.textContent?.trim():null;
  const n=Number.isFinite(v?.[k])?v[k]:fallback&&/^\d+$/.test(fallback)?Number(fallback):null;
  if(n!=null)chips.push(small(n+' '+name,k==='silver'?'is-silver':null));
 }
 const copy=chips.map(n=>n.textContent).join('|');if(purse.dataset.snapshot!==copy){purse.dataset.snapshot=copy;purse.replaceChildren(...chips);}
 purse.hidden=!chips.length;
}
aside.append(purse,siege,save);
const ink=document.getElementById('openInkWax');
if(ink){const wax=el('button','Ink & Wax');wax.type='button';wax.onclick=()=>{ink.click();document.querySelector('dialog.ink-wax[open]')?.addEventListener('close',()=>wax.focus(),{once:true});};aside.append(wax);}frame.append(brand,bar,aside);nav.append(frame,status);
head.before(nav);
head.classList.add('campaign-nav-enhanced');
const anchor=location.hash.slice(1);
pick(camp?q.get('view')==='map'?'map':q.get('view')==='journal'?'chronicle':'camp':anchor==='roadPanel'?'chronicle':['ledger','memory','campaignJournal'].includes(anchor)?'ledger':chapter==='I'&&(document.getElementById('briarStory')?.getClientRects().length||document.getElementById('opening')?.getClientRects().length)?'opening':'briefing');
window.addEventListener('storage',update);window.addEventListener('pageshow',update);document.addEventListener('click',()=>queueMicrotask(update));
update();
})();
