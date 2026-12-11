/* Shared presentation. Actual chapter reducers, navigation and effects stay in the rendered controls. */
(function(g){
'use strict';
const doc=g.document;if(!doc)return;const source=new URL('.',doc.currentScript.src);
const e=(tag,copy,cls)=>{const n=doc.createElement(tag);if(copy!=null)n.textContent=copy;if(cls)n.className=cls;return n;};
const btn=(copy,act,cls)=>{const b=e('button',copy,cls);b.type='button';b.onclick=act;return b;};
const cast={
 rowan:['succession/portraits/rowan.webp','Company captain'],iona:['succession/portraits/iona.webp','Riverbend’s factor'],
 elara:['succession/portraits/elara.webp','House Greenwatch'],cael:['succession/portraits/cael.webp','House Emberheart'],
 sable:['succession/portraits/sable.webp','Grey Company'],nessa:['camp/portraits/nessa.webp','Pike Guard'],
 rook:['camp/portraits/rook.webp','Ward Sergeant'],tarin:['camp/portraits/tarin.webp','Light Horse'],
 ferrymaster:['assets/locations/residents/ferrymaster.webp','Ferrymaster'],driver:['assets/locations/residents/driver.webp','Wagon driver'],
 mara:['succession/portraits/mara.webp','Retainer'],edwin:['succession/portraits/edwin.webp','Retainer']
};
function identity(name){
 const speaker=name?.toLowerCase().split(' · ')[0];
 if(speaker==='tarin’s cousin')return null;
 return cast[speaker]??cast[speaker?.replace(/^(?:captain|lady|prince) /,'').split(' of ')[0]];
}
const risk=/\bsharp\b|crown heat|lethal risk|permanent withdrawal|no quarter/i;
const toneRe=/^(Principled|Pragmatic|Guarded|Sharp)\s*[·:]\s*/i;
const quoteRe=/^[“"‘]/;
let count=0;
const trimmed=node=>node?.textContent?.trim()||'';
function action(b){
 const cells=[...b.children];
 const label=cells[0]?.matches('b,strong,span')?trimmed(cells[0]):[...b.childNodes].filter(n=>n.nodeType===3).map(trimmed).join(' ').trim()||trimmed(b);
 const whole=trimmed(b);
 const body=cells.slice(1).find(n=>n.matches('span')&&!n.matches('.cost,.interview-choice-tag'));
 const content=trimmed(body), foot=cells.slice(1).filter(n=>n.matches('small,.cost')).map(trimmed).join(' · ');
 const tone=label.match(toneRe)?.[1]??'';
 return {label,labelShort:label.replace(toneRe,''),tone,quote:quoteRe.test(content)?content:(!cells.length&&quoteRe.test(whole)?whole:''),
  effect:foot||(content&&!quoteRe.test(content)?content:''), context:foot&&!quoteRe.test(content)?content:'',
  tag:trimmed(b.querySelector('.interview-choice-tag'))||'',
  high:risk.test(label+' '+foot), disabled:b.disabled||b.getAttribute('aria-disabled')==='true',active:b.getAttribute('aria-pressed')==='true',
  run:()=>b.click()};
}
function actions(group){return group?[...group.children].filter(b=>b.matches('button,a[href]')).map(action):[];}
function lines(host,selector='.campaign-ribbon'){
 return [...host.querySelectorAll(selector)].map(n=>{
  const name=trimmed(n.querySelector('.campaign-paper-name')), line=n.querySelector('.dialogue-voice,.scene-quote,.quote');
  return [name||'Campaign dispatch',trimmed(line)];
 }).filter(([,copy])=>copy);
}
function mount(host,d){
 if(!host)return;
 host.querySelector(':scope > .scene-deck')?.remove();
 const id='scene-deck-'+(++count), all=(d.lines??[]).filter(row=>row?.[1]), choices=d.choices??[];
 const view=e('div',null,'scene-deck'+(d.immersive?' sd-immersive':'')+(d.compact?' sd-compact':''));
 if(d.art)view.dataset.art=d.art;
 const top=e('section',null,'sd-stage');
 const art=e('img',null,'sd-art');art.alt='';art.src=g.RiverScenery.url(d.art||'hiring-hall');
 art.onerror=()=>{art.onerror=null;art.src=g.RiverScenery.url(d.fallback||'hiring-hall');};art.decoding='async';
 if(d.immersive)art.fetchPriority='high';else art.loading='lazy';
 const mast=e('header',null,'sd-title');
 const heading=e('h2',d.title);heading.id=id;heading.tabIndex=-1;if(d.compact)top.setAttribute('aria-label',d.title);else top.setAttribute('aria-labelledby',id);
 mast.append(e('p',d.eyebrow||'Riverbend','sd-kicker'),heading);
 if(d.chapter)mast.append(e('small',d.chapter,'sd-chapter'));
 const focusLine=e('p',null,'sd-words');focusLine.tabIndex=-1;focusLine.id=id+'-line';focusLine.setAttribute('aria-live','polite');focusLine.setAttribute('aria-atomic','true');
 const sub=e('div',null,'sd-sub'), meta=e('div',null,'sd-meta'), badge=e('div',null,'sd-badge');
 const beats=e('div',null,'sd-beats');beats.setAttribute('role','group');beats.setAttribute('aria-label','Dialogue lines');
 const tools=e('div',null,'sd-steps'), seq=e('span');
 let at=0;
 const prev=btn('‹',()=>go(at-1)),next=btn('›',()=>go(at+1));
 prev.setAttribute('aria-label','Previous dialogue line');next.setAttribute('aria-label','Next dialogue line');
 tools.append(prev,seq,next);meta.append(badge,beats);
 if(all.length>1)meta.append(tools);
 sub.append(meta,focusLine);
 const tabs=all.length>1?all.map(([speaker],i)=>{
  const label=(i+1)+'. '+speaker;
  const b=btn(String(i+1),()=>go(i));b.setAttribute('aria-controls',focusLine.id);
  b.setAttribute('aria-label',label);b.title=label;beats.append(b);return b;
 }):[];
 function go(n){
  if(!all[n])return;
  at=n;const [speaker,copy,role,portrait]=all[n],p=identity(speaker);
  badge.replaceChildren();
  const seal=()=>{const mark=e('span','◇','sd-seal');mark.setAttribute('aria-hidden','true');return mark;};
  if(portrait||p){
   const url=portrait||new URL(p[0],source).href;
   const img=e('img');img.src=url;img.alt='';img.width=56;img.height=56;
   if(url.includes('/residents/'))img.classList.add('sd-cutout');
   img.onerror=()=>img.replaceWith(seal());
   badge.append(img);
  }else badge.append(seal());
  const info=e('div');info.append(e('strong',speaker),e('small',role||p?.[1]||'Dispatch'));badge.append(info);
  focusLine.textContent=copy;
  seq.textContent=(n+1)+' / '+all.length;prev.disabled=n===0;next.disabled=n===all.length-1;
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(n===i)));
 }
 top.append(art,e('div',null,'sd-scrim'));
 if(all.length){top.append(sub);go(Math.max(0,Math.min(all.length-1,d.start||0)));}
 if(!d.compact)view.append(mast);
 view.append(top);
 const deck=e('section',null,'sd-deck');
 if(d.context)deck.append(e('p',d.context,'sd-decision-context'));
 const bar=e('div',null,'sd-confirm');
 const selection=e('p',d.note||'Select Rowan’s response.');selection.setAttribute('aria-live','polite');
 if(choices.length>1){
  const grid=e('div',null,'sd-grid');grid.style.setProperty('--choice-count',String(Math.min(4,choices.length)));
  grid.setAttribute('aria-label','Choose Rowan’s response');grid.setAttribute('role','group');
  let selected=null;
  const confirm=btn(d.cta||'Confirm choice →',()=>{
   if(!selected||selected.disabled||confirm.disabled)return;
   confirm.disabled=true;selected.run?.();if(confirm.isConnected)confirm.disabled=false;
  },'sd-primary');confirm.disabled=true;
  const cards=choices.map(o=>{
   const b=btn(null,()=>{
    selected=o;selection.textContent='Selected: '+o.label+(o.effect?' · '+o.effect:'');confirm.disabled=false;
    confirm.textContent=d.ctaFor?.(o)||(o.tone?'Confirm '+o.tone.toLowerCase()+' reply →':d.cta||'Confirm choice →');
    cards.forEach(c=>c.setAttribute('aria-pressed',String(c===b)));
   },'sd-card');
   b.disabled=!!o.disabled;b.setAttribute('aria-pressed',String(!!o.active));
   const cap=e('span',null,'sd-card-top');cap.append(e('strong',o.labelShort||o.label));
   const tag=o.tone||(o.tag&&o.tag.includes(':')?o.tag.split(':')[0]:o.tag)||d.tag;
   if(tag)cap.append(e('small',tag,'sd-tag'+(o.high?' sd-risk':'')));
   b.append(cap);if(o.quote)b.append(e('span',o.quote,'sd-quote'));
   if(o.context)b.append(e('span',o.context,'sd-context'));
   if(o.effect)b.append(e('small',o.effect,'sd-effect'));return b;
  });
  if(choices.some(o=>o.active)&&!d.note)selection.textContent='On record: '+choices.find(o=>o.active).label;
  grid.append(...cards);bar.append(selection,confirm);deck.append(grid,bar);
 }else if(choices.length===1){
  const o=choices[0],nextAction=btn(o.label,()=>o.run?.(),'sd-primary');
  nextAction.disabled=!!o.disabled;selection.textContent=d.note||o.effect||'';
  if(selection.textContent)bar.append(selection);else bar.classList.add('sd-continue');
  bar.append(nextAction);deck.append(bar);
 }else if(d.note){bar.append(selection);deck.append(bar);}
 if(d.extras?.length){const extra=e('div',null,'sd-extras');extra.append(...d.extras);deck.append(extra);}
 if(deck.childElementCount)view.append(deck);
 host.prepend(view);
 return {view,heading,focusLine};
}
g.RiverSceneDeck={mount,actions,action,lines};
})(globalThis);
