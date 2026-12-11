/* First scripted field report. Reads known friendly orders/positions, never opponent intel. */
(function(g,f){const x=f();if(typeof module==='object'&&module.exports)module.exports=x;else g.RiverFallback=x;})(globalThis,()=>{
'use strict';
const dx=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const live=u=>u.hp>0&&!u.down&&!u.fall;
const available=q=>q?.team==='blue'&&!q.rout&&q.units.some(live);
const arrived=(q,p)=>q.units.filter(u=>live(u)&&dx(u,p)<=30).length>=Math.max(1,Math.ceil(q.units.filter(live).length/2));
const make=(storage,run,callback)=>{
 let consumed=new Set();
 const key=run?'riverbend.campaign.fallback.'+run:null;
 if(key&&storage)try{const v=JSON.parse(storage.getItem(key)||'[]');if(Array.isArray(v))consumed=new Set(v.filter(x=>typeof x==='string').slice(-30));}catch{}
 return {active:Boolean(key),key,storage,consumed,callback,marks:new Map(),known:new Set(),delivered:null,results:[],reserve:null};
};
function take(f,id){
 f.consumed.add(id);
 if(f.key&&f.storage)try{f.storage.setItem(f.key,JSON.stringify([...f.consumed].slice(-30)));}catch{}
}
function track(f,s,q,action,goal,path,pace){
 if(!f?.active||!q)return;
 if(!['Move','Retreat'].includes(action)||!goal||dx(q,goal)<33){f.marks.delete(q.id);return;}
 const key=q.id+':'+Math.round(goal.x/32)+':'+Math.round(goal.y/32);
 if(f.consumed.has(key)||f.known.has(key)){f.marks.delete(q.id);return;}
 let length=0,last=q;for(const p of path??[]){length+=dx(last,p);last=p;}
 length+=dx(last,goal);
 f.marks.set(q.id,{key,id:q.id,name:q.name,goal:{x:goal.x,y:goal.y},due:s.time+Math.max(8,length/Math.max(18,Number(pace)||35)+6),observed:null});
 if(f.reserve===q.id)f.reserve=null;
}
function speaker(s,f){
 const rook=s.squads.some(q=>q.team==='blue'&&q.units.some(u=>u.name==='Rook'&&live(u)));
 return rook?{name:'Rook',memory:!!f.callback&&!f.results.some(r=>r.callback)}:{name:'Runner',memory:false};
}
function observe(f,m,say){
 if(!f?.active||m.done||f.delivered)return null;
 if(m.s.time>=m.limit-1)return null;
 for(const k of f.marks.values()){
  const q=m.s.squads.find(x=>x.id===k.id);
  if(!available(q)||arrived(q,k.goal)){
   f.marks.delete(k.id);
   if(k.observed!==null&&available(q)){take(f,k.key);say?.('Old report: '+k.name+' was delayed. They are now in position.');}
   continue;
  }
  if(m.s.time>=k.due&&k.observed===null)k.observed=m.s.time;
  if(k.observed===null||m.s.time<k.observed+2.2)continue;
  if(f.consumed.has(k.key)){f.marks.delete(k.id);continue;}
  const who=speaker(m.s,f), when=Math.max(1,Math.round(m.s.time-k.observed));
  const opening=who.memory?'You told me not to leave the rear rank guessing. I won’t guess for them, either. ':who.name==='Rook'?'Captain, word from the rear. ':'Captain, a report from the rear. ';
  const count=f.results.length, where='the marked fallback point';
  const line=opening+k.name+(count?' still hadn’t reached ':' hadn’t reached ')+where+' when this was sent '+when+' seconds ago. No word on why.';
  f.delivered={...k,who,line};
  take(f,k.key);f.known.add(k.key);f.marks.delete(k.id);
  return f.delivered;
 }
 return null;
}
function reserve(f,m,issueEligible){
 const q=m.s.squads.find(x=>x.id===f.reserve);
 return available(q)&&q.id!==f.delivered?.id&&!q.moving&&!q.contactRead?.engaged&&!q.fieldEscort&&(!issueEligible||issueEligible(q))?q:null;
}
function answer(f,m,id,dispatch){
 const k=f.delivered;
 if(!k||!['reserve','hold','direct','keep'].includes(id))return false;
 const q=m.s.squads.find(x=>x.id===k.id);
 if(!available(q))return false;
 if(id==='hold'&&!dispatch(q,'Hold'))return false;
 if(id==='reserve'){
  const r=reserve(f,m);
  if(!r||!dispatch(r,'Move',k.goal))return false;
  f.reserve=null;
 }
 f.results.push({unit:k.name,speaker:k.who.name,callback:k.who.memory,choice:id});
 f.delivered=null;return true;
}
return {make,track,observe,reserve,answer,arrived,available};
});
