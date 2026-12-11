(function(root,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.RiverParties=api;})(globalThis,()=>{
'use strict';
const names={camp:'Company camp',gate:'Gate Ward',riverbend:'Riverbend',millbrook:'Millbrook Ford',oakenshield:'Oakenshield Glade',ashenford:'Ashenford Canyon',frostcrag:'Frostcrag Pass'};
const villages={frostcrag:'Frostcrag Village',ashenford:'Ashenford Waytown'};
const coords={camp:[23.4,76],gate:[25.8,70],riverbend:[56,48.6],millbrook:[54.6,81.8],oakenshield:[8.5,53.5],ashenford:[74.3,79.3],frostcrag:[49.8,18.4]};
function latest(c,chapterKey,stage,campaign){
 const trips=Object.values(c?.journeys??{});
 const active=trips.find(q=>q?.phase==='road'||q?.phase==='arrival');if(active)return active;
 const prefix=chapterKey&&chapterKey+':'+(chapterKey.includes('.claim')?'crossing':stage)+':';
 return prefix?trips.filter(q=>q?.phase==='ready'&&q.key.startsWith(prefix)).at(-1)??null:null;
}
function groups(c,{trip,coords:xy=coords,terminal=false,current}={}){
 if(!c||terminal)return [];
 const q=trip, out=[], day=c.day, watch=c.guildWatch, attached=watch&&watch.phase!=='closed';
 const present=p=>!['dead','departed'].includes(p.state);
 const count=list=>list?.filter(u=>c.roster?.some(p=>p.slot===u.slot&&p.name===u.name&&present(p))).length??0;
 const g=(key,title,location,detail,xy)=>out.push({key,title,location,detail,xy});
 const at=k=>xy[k]??coords[k]??null;
 const estimate=(from,to,progress)=>{
  const a=at(from),b=at(to);
  return a&&b?a.map((v,i)=>v+(b[i]-v)*Math.max(.08,Math.min(.94,progress))):null;
 };
 const qOpen=q&&q.phase!=='offer';
 if(qOpen){
  const from=q.origin, to=q.target, dname=q.label??names[to]??to, road=q.phase==='road';
  const progress=(q.marched??0)/((q.marched??0)+(q.remaining??0)||1);
  const divert=watch?.key===q.key&&day<(watch.resumeDay??0);
  const lead=q.summons&&q.pace!=='full'&&day<q.mainArrivalDay;
  const leadCount=lead?count(q.vanguardUnits):0;
  const leadText=leadCount?leadCount+' named soldiers in the advance party. ':'';
  const readyDate=day+(q.remaining??0)+Math.max(0,divert?watch.resumeDay-day:0);
  const roadLoc=from&&names[from]?'Between '+names[from]+' and '+dname:'On the road to '+dname;
  g('rowan',lead?'Rowan’s advance party':'Rowan’s column',divert?'On the Granary Watch detour':road?roadLoc:'At '+(villages[to]??dname),
    leadText+(road?'Estimated arrival Day '+readyDate+'. Deadline Day '+q.due+'.':'Arrival recorded Day '+(q.arrived??day)+'.'),
    divert?at('riverbend'):road?estimate(from,to,progress):at(to));
  if(lead&&day<q.mainArrivalDay&&count(q.mainUnits)){
   const total=q.mainArrivalDay-(q.departed??day);
   g('baggage','Main column and wagons','Following to '+dname,count(q.mainUnits)+' named soldiers'+(q.mainUnits.some(u=>u.name==='Rook'&&c.roster?.some(p=>p.name==='Rook'&&present(p)))?' with Rook':'')+' · expected Day '+q.mainArrivalDay+'.',
    estimate(from,to,(day-(q.departed??day))/(total||1)));
  }else if(!q.summons&&q.rearNames?.length){
   g('baggage','Baggage detail','Trailing Rowan toward '+dname,q.rearNames.join(' and ')+' are assigned to the baggage for this mission. No separate arrival day is tracked.',
    road?estimate(from,to,Math.max(0,progress-.28)):null);
  }
 }else if(current)g('rowan','Rowan’s company',names[current]??current,attached?'With Rowan; posted troops are listed separately.':'Last recorded campaign location.',at(current));
 if(attached){
  const crew=c.roster?.filter(p=>watch.members?.includes(p.id)&&present(p)).length??0, returning=watch.phase==='returning';
  if(crew)g(returning?'returning':'garrison',returning?'Returning watch':'Granary Watch',returning?'Returning from Riverbend':'Posted at Riverbend’s granary',
   crew+' with '+watch.name+(returning?' · expected rejoin Day '+watch.arrives+'. Position on the road is not tracked.':
    watch.phase==='summons'?' · runner sent. Relief due Day '+watch.deadline+'.':' · still away from Rowan’s muster.'),at('riverbend'));
 }
 return out;
}
const glyphs={rowan:'M4 21V3m1 1h14l-4 4 4 4H5',baggage:'M3 7h16l-2 8H5L3 7Zm17 2h2m-16 9h.01m9 0h.01m-9-2a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm9 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',garrison:'M5 20V6h3v3h3V6h3v3h3V6h2v14Zm4 0v-5h6v5',returning:'M19 7H9a5 5 0 0 0 0 10h7m-1-14 4 4-4 4'};
const svgNS='http://www.w3.org/2000/svg';
function glyph(key){
 const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 const p=document.createElementNS(svgNS,'path');p.setAttribute('d',glyphs[key]);svg.append(p);return svg;
}
const e=(tag,text,cl)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cl)n.className=cl;return n;};
function paint(layer,detail,rows){
 layer?.querySelectorAll('.party-token').forEach(x=>x.remove());
 detail.replaceChildren();detail.hidden=!rows.length;if(!rows.length)return;
 detail.classList.add('party-board');detail.append(e('h3','Company positions'));
 const field=e('div',null,'party-list'), info=e('p',null,'party-info');info.setAttribute('aria-live','polite');
 let selected=rows.find(x=>x.key===detail.dataset.current)??rows[0];
 const activate=(r)=>{selected=r;detail.dataset.current=r.key;info.textContent=r.title+' · '+r.location+'. '+r.detail;
  for(const b of [...field.querySelectorAll('button'),...(layer?.querySelectorAll('.party-token')??[])])b.setAttribute('aria-pressed',String(b.dataset.party===r.key));
 };
 const occupied=[];
 for(const r of rows){
  const make=(isPin)=>{
   const b=e('button',null,isPin?'party-token':'party-card');b.type='button';b.dataset.party=r.key;b.append(glyph(r.key));
   b.setAttribute('aria-label',r.title+' · '+r.location);
   if(!isPin){const labels=e('span');labels.append(e('strong',r.title),e('small',r.location));b.append(labels);}
   b.onclick=()=>activate(r);return b;
  };
  field.append(make(false));
  if(layer&&r.xy){const displaced=occupied.filter(v=>Math.hypot(v[0]-r.xy[0],v[1]-r.xy[1])<7).length;
   occupied.push(r.xy);
   const b=make(true);b.style.left=r.xy[0]+'%';b.style.top=r.xy[1]+'%';b.style.setProperty('--party-offset',(r.key==='garrison'||r.key==='returning'?-22:22+25*displaced)+'px');layer.append(b);}
 }
 detail.append(field,info,e('small','Map positions between stops are approximate. Select a party to read its last recorded status.'));
 activate(selected);
}
return {groups,latest,paint};
});
