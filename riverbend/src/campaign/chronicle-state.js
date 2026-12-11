(function(root,f){const x=f();if(typeof module==='object'&&module.exports)module.exports=x;else root.RiverChronicleState=x;})(globalThis,()=>{
'use strict';
const dayOK=d=>Number.isSafeInteger(d)&&d>0;
function put(s,e){
 if(!dayOK(s?.day)||!e?.title||!e?.copy)return s;
 const row={...e,day:s.day,id:e.id??'entry-'+s.day+'-'+(s.chronicle?.length??0)};
 if(s.chronicle?.some(x=>x.id===row.id))return s;
 return {...s,chronicle:[row,...(s.chronicle??[])]};
}
function entries(c,road={},memory=[]){
 if(!c)return [];
 const rows=[], used=new Set(), text=new Set();
 const add=(v)=>{
  if(!v?.copy||used.has(v.id)||text.has(v.copy)||dayOK(v.day)&&v.day>c.day)return;
  used.add(v.id);text.add(v.copy);rows.push(v);
 };
 for(const v of c.chronicle??[])add(v);
 for(const [i,x] of (road.trail??[]).entries()){
  if(x?.title&&x.after)add({id:'road-'+i+'-'+x.title,day:dayOK(x.day)?x.day:null,title:x.title,copy:x.after,art:x.art,tag:'Road decision',effects:x.effects});
 }
 for(const [i,l] of (c.log??[]).entries()){
  if(typeof l!=='string'||text.has(l))continue;
  const dated=l.match(/^Day (\d+)\s*·\s*(.+)$/u);
  const day=dated?Number(dated[1]):null;
  if(!day&&c.chronicle?.length&&l.includes(' dispatch filed.'))continue;
  add({id:'note-'+i+'-'+l.slice(0,28),day,title:dated?'Company ledger':'Company note',copy:l,art:'camp',tag:dated?'Daily record':'Date not recorded'});
 }
 if(memory.length)add({id:'memory',day:null,title:'What the campaign remembers',copy:memory.join(' '),art:'camp',tag:'Campaign record'});
 return rows.sort((a,b)=>(b.day??0)-(a.day??0));
}
return {put,entries,dayOK};
});
