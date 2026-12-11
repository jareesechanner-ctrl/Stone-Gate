/* Campaign highlights decorate actual deployed units. They don't assign heroes or change the battle. */
(function(root){
'use strict';
const company=Object.freeze({
 Rook:{mark:'✦',color:'#f2cf84',role:'Ward sergeant',slot:'line:0'},
 Nessa:{mark:'◆',color:'#abeb99',role:'Pike Guard',slot:'pikes:0'},
 Isel:{mark:'◆',color:'#8de4ea',role:'Longbows',slot:'bows:0'},
 Tarin:{mark:'✦',color:'#f1b48c',role:'Light Horse',slot:'horse:0'}
});
const trusted=(u,person)=>person&&u.companySlot===person.slot&&u.fieldOrigin!=='hire'&&u.fieldOrigin!=='loan';
function identity(q,u){
 if(q?.departed||q?.inBuilding||!u?.name||u.fieldOrigin==='loan'||u.fieldOrigin==='hire')return null;
 const p=Object.hasOwn(company,u.name)?company[u.name]:null;
 if(trusted(u,p))return {name:u.name,...p};
 const h=u.hero;
 if(h?.name===u.name)return {name:u.name,mark:h.emblem||'✦',color:h.color||'#f2cf84',role:h.family?'House '+h.family:'Champion',signature:h.signature};
 if(u.isKing)return {name:u.name,mark:'♛',color:'#f2cf84',role:'Commander'};
 // This opponent has a named officer and role on the Millbrook deployment itself.
 if(q.team==='red'&&u.name==='Sergeant Venn'&&u.i===0)return {name:u.name,mark:'✦',color:'#f5a796',role:'Forager officer'};
 if(q.fieldHero&&u.i===0&&u.name===(q.fieldHero==='mara'?'Mara':q.fieldHero==='edwin'?'Edwin':null)&&!p){
  return {name:u.name,mark:'✦',color:'#f2cf84',role:'Ward officer'};
 }
 return null;
}
const player=m=>m?.team??m?.s?.playerTeam??'blue';
const live=u=>u.hp>0&&!u.fall;
const uid=(q,u)=>q.id+':'+u.i;
function roster(m){
 return (m?.s?.squads??[]).filter(q=>q.team===player(m)).flatMap(q=>q.units.flatMap(u=>{
  const p=identity(q,u);return p?[{q,u,p,id:uid(q,u)}]:[];
 }));
}
function marks(m,visibleSprites){
 // Rival checks here do not infer visibility; caller supplies the exact qualified sprites.
 const occupied=new Set();
 return (visibleSprites??[]).flatMap(({q,u})=>{
  const p=live(u)&&identity(q,u),id=uid(q,u);
  if(!p||occupied.has(id))return [];
  occupied.add(id);return [{q,u,p,id,ours:q.team===player(m)}];
 });
}
function mount({host,focus}={}){
 if(!host)return {sync(){},paint(){}};
 const doc=host.ownerDocument, section=doc.createElement('details'), heading=doc.createElement('summary'), cards=doc.createElement('div');
 section.className='field-heroes';section.hidden=true;section.setAttribute('aria-label','Named people on the field');
 cards.className='field-heroes-list';cards.setAttribute('role','group');cards.setAttribute('aria-label','Locate deployed characters');
 section.append(heading,cards);(host.querySelector('.details')??host.firstElementChild)?.after(section);
 if(!section.isConnected)host.append(section);
 let model=null, active=null,lastStatus='',resetKey=null;
 function sync(m){
  if(resetKey!==m){resetKey=m;active=null;lastStatus='';}
  model=m;const cast=roster(m),key=JSON.stringify(cast.map(({id,p,u,q})=>[id,p.name,p.role,p.mark,live(u),q.name,Boolean(u.heroEvent)]));
  section.hidden=!cast.length;
  if(active&&!cast.some(a=>a.id===active&&live(a.u)))active=null;
  if(key!==lastStatus){
   const before=cards.ownerDocument.activeElement?.dataset.fieldHero;
   lastStatus=key;heading.textContent='Named characters · '+cast.filter(({u})=>live(u)).length+' on their feet';
   cards.replaceChildren(...cast.map(({q,u,p,id})=>{
    const card=doc.createElement('button'), mark=doc.createElement('span'), label=doc.createElement('strong'), detail=doc.createElement('small');
    card.type='button';card.dataset.fieldHero=id;card.disabled=!live(u);card.setAttribute('aria-pressed',String(active===id));
    mark.className='field-hero-emblem';mark.textContent=p.mark;mark.style.setProperty('--emblem',p.color);mark.setAttribute('aria-hidden','true');
    label.textContent=p.name;
    detail.textContent=(!live(u)?'Fallen · ':'')+p.role+' · '+q.name+(p.signature?' · '+(u.heroEvent?p.signature+' used':p.signature+' ready'):'');
    card.append(mark,label,detail);
    card.onclick=()=>{
     const found=roster(model).find(a=>a.id===id&&live(a.u));
     if(!found)return;active=id;sync(model);focus?.(found.q,found.u);
    };
    return card;
   }));
   if(before)Array.from(cards.children).find(b=>b.dataset.fieldHero===before&&!b.disabled)?.focus({preventScroll:true});
  }
  for(const item of cards.children)item.setAttribute('aria-pressed',String(item.dataset.fieldHero===active));
 }
 function paint(ctx,m,visibleSprites,{zoom=1,dots=false}={}){
  if(!ctx||m.done)return;
  const all=marks(m,visibleSprites).sort((a,b)=>Number(b.id===active)-Number(a.id===active)||Number(b.ours)-Number(a.ours)||a.u.y-b.u.y);
  if(!all.length)return;
  const rectangles=[],size=Math.max(1,zoom),h=14/size;
  ctx.save();ctx.textBaseline='middle';
  for(const {u,p,id,ours} of all){
   const selected=id===active,fire=u.heroEvent&&m.s.time-u.heroEvent.t<1.5;
   const label=ours||selected||size>=1.25?p.name:'';
   ctx.font='bold '+(10.5/size)+'px system-ui';
   const w=(label?ctx.measureText(label).width+22/size:16/size);
   let pos;
   for(const [dx,dy] of [[12,-22],[-12,-22],[12,20],[-12,20],[0,-37]]){
    const x=u.x+(dx<0?-w:0)+dx/size,y=u.y+(dots?dy*.75:dy)/size;
    if(x<1||y<h||rectangles.some(r=>x<r.x+r.w+2/size&&x+w+2/size>r.x&&y<r.y+h+2/size&&y+h+2/size>r.y))continue;
    pos={x,y,w};break;
   }
   if(!pos)continue;
   const {x,y}=pos;rectangles.push(pos);
   const ink=fire||selected?'#fff1a8':p.color;
   ctx.globalAlpha=selected||fire?1:.93;
   ctx.lineWidth=(selected?1.7:1)/size;ctx.strokeStyle=ink;
   ctx.beginPath();ctx.moveTo(u.x,u.y-2/size);ctx.lineTo(x+(x<u.x?w:0),y+h*.62);ctx.stroke();
   ctx.beginPath();ctx.roundRect(x,y,w,h,h*.35);
   ctx.fillStyle='#17211b';ctx.fill();ctx.stroke();
   ctx.fillStyle=ink;ctx.font='bold '+(11/size)+'px Georgia, serif';ctx.textAlign='center';
   ctx.fillText(p.mark,x+8/size,y+h*.53);
   if(label){ctx.fillStyle='#fbf1d3';ctx.font='bold '+(10.5/size)+'px system-ui';ctx.textAlign='left';ctx.fillText(label,x+15/size,y+h*.54);}
  }
  ctx.restore();
 }
 return {sync,paint};
}
const api={identity,roster,marks,mount};
if(typeof module==='object'&&module.exports)module.exports=api;
else root.RiverFieldHeroes=api;
})(typeof window==='undefined'?globalThis:window);
