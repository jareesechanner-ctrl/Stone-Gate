(()=>{
'use strict';
const D=window.RiverChronicleState;if(!D)return;
const states=new WeakMap(),e=(tag,copy,cl)=>{const n=document.createElement(tag);if(copy!=null)n.textContent=copy;if(cl)n.className=cl;return n;};
const button=(copy,act)=>{const n=e('button',copy);n.type='button';n.onclick=act;return n;};
const arts=new Set(['camp','rain-road','riverbend','millbrook','oakenshield','frostcrag-town','ashenford-town','healer-tent','granary-office','hiring-hall','ferry','riverbend-castle','training','crossing','shuttered-yard','ashes']);
function show(host,{company,road,memory,link}){
 if(!host||!company)return;
 const items=D.entries(company,road,memory);
 const previous=states.get(host)??{}, shell=e('section',null,'chronicle-book');
 shell.setAttribute('aria-label','Daily log');
 const head=e('header',null,'chronicle-head'), heading=e('div');
 heading.append(e('span','ROAD & COMPANY','chronicle-label'),e('h3','Daily Log'));
 head.append(heading,e('span','Campaign Day '+company.day,'chronicle-chip'));
 if(link){const a=e('a','Dispatch Ledger','chronicle-link');a.href=link;head.append(a);}
 shell.append(head);
 const grid=e('div',null,'chronicle-grid'), rail=e('div',null,'chronicle-rail'), reader=e('article',null,'chronicle-reader');
 const bar=e('div',null,'chronicle-list-head'), count=e('span'), filter=e('select');
 filter.setAttribute('aria-label','Filter log by day');
 const days=[...new Set(items.filter(x=>D.dayOK(x.day)&&x.day!==company.day).map(x=>x.day))];
 for(const [k,label] of [['all','All entries'],['today','Today · Day '+company.day],...days.map(d=>[String(d),'Day '+d]),...(items.some(x=>!D.dayOK(x.day))?[['undated','No date recorded']]:[])])
  filter.append(new Option(label,k));
 filter.value=[...filter.options].some(v=>v.value===previous.filter)?previous.filter:'all';
 const list=e('div',null,'chronicle-list'), selected=previous.id;
 bar.append(e('strong','Campaign Memory'),count,filter);rail.append(bar,list);grid.append(rail,reader);shell.append(grid);
 let current=selected;
 const label=r=>D.dayOK(r.day)?'Day '+r.day:'Date not recorded';
 function draw(focusId){
  const visible=items.filter(x=>filter.value==='all'||filter.value==='today'&&x.day===company.day||filter.value==='undated'&&!D.dayOK(x.day)||String(x.day)===filter.value);
  count.textContent=visible.length+' '+(visible.length===1?'entry':'entries');
  const row=visible.find(x=>x.id===current)??visible[0];current=row?.id;
  states.set(host,{id:current,filter:filter.value});
  list.replaceChildren();reader.replaceChildren();
  for(const item of visible){
   const b=button('',()=>{current=item.id;draw(item.id);});
   b.dataset.entry=item.id;b.setAttribute('aria-pressed',String(item.id===current));
   b.append(e('span',null,'chronicle-dot'),e('strong',item.title),e('small',label(item)+' · '+(item.tag??'Recorded')));list.append(b);
   if(focusId===item.id)queueMicrotask(()=>b.focus({preventScroll:true}));
  }
  if(!row){reader.append(e('p',filter.value==='today'?'Nothing has been filed today yet. Resolved events appear here as they happen.':'No company record has been filed yet.'));return;}
  const art=e('header',null,'chronicle-hero'), img=window.RiverScenery?.plate(arts.has(row.art)?row.art:'camp');
  if(img)art.append(img);
  const title=e('div',null,'chronicle-hero-title');
  title.append(e('span',row.tag??'Company record','chronicle-label'),e('h4',row.title),e('span',label(row),'chronicle-chip'));art.append(title);
  const body=e('div',null,'chronicle-body');body.append(e('p',row.copy));
  if(row.effects?.length){
   const impact=e('div',null,'chronicle-impact');impact.append(e('strong','Recorded Consequences'));
   const chips=e('div');for(const v of row.effects)chips.append(e('span',v,'chronicle-chip'));impact.append(chips);body.append(impact);
  }
  const index=visible.indexOf(row), nav=e('div',null,'chronicle-pagination');
  const go=(offset,label)=>{const b=button(label,()=>{current=visible[index+offset].id;draw(current);});b.disabled=!visible[index+offset];return b;};
  nav.append(go(-1,'↑ Newer entry'),go(1,'↓ Older entry'));body.append(nav);
  reader.append(art,body);
 }
 filter.onchange=()=>{current=null;draw();};draw();
 host.replaceChildren(shell);
}
window.RiverChronicle={show};
})();
