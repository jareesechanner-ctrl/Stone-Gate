/* Portable snapshot of Riverbend campaign records only; never browser credentials or settings. */
(function(root,f){
 const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.RiverSave=api;
})(globalThis,()=>{
'use strict';
const base='riverbend.campaign.', strict=/^riverbend\.campaign\.(chapter-one|company|succession(?:\.crisis)?|claim(?:\.crisis)?)\.v1(?:\.(?:previous|last-ending|last-completed))?$/;
const aux=/^riverbend\.(?:campaign\.(?:result|fallback)|camp\.private)\.[A-Za-z0-9-]{16,64}(?:\.scenes)?$/;
const keys=store=>Array.from({length:store.length},(_,i)=>store.key(i)).filter(k=>strict.test(k)||aux.test(k)).sort();
function sum(str){let b=2166136261;for(let i=0;i<str.length;i++)b=Math.imul(b^str.charCodeAt(i),16777619);return (b>>>0).toString(16).padStart(8,'0');}
function backup(store){const payload=keys(store).map(k=>[k,store.getItem(k)]);if(!payload.length)throw Error('There is no campaign save to export yet.');
 return JSON.stringify({format:'Riverbend campaign',version:1,check:sum(JSON.stringify(payload)),payload},null,2);}
function safeTree(x,depth=0){
 if(depth>55)return false;
 if(x===null||['string','boolean','number'].includes(typeof x))return true;
 return !!x&&typeof x==='object'&&Object.entries(x).every(([k,v])=>!['__proto__','constructor','prototype'].includes(k)&&safeTree(v,depth+1));
}
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const array=Array.isArray;
function verify(k,x){
 if(!safeTree(x)||!x||typeof x!=='object')return false;
 if(k.includes('.fallback.'))return array(x)&&x.every(i=>typeof i==='string');
 if(k.includes('.result.'))return x.runId===k.split('.').at(-1)&&['won','lost'].includes(x.outcome)&&typeof x.map==='string'&&Number.isFinite(x.elapsedSeconds);
 if(k.startsWith('riverbend.camp.private.'))return !array(x);
 if(x.version!==1||!array(x.records))return false;
 if(k===base+'company.v1'){
  if(!nat(x.day)||x.day<1||!nat(x.coin)||!nat(x.energy)||!array(x.roster)||!array(x.log))return false;
  if(!x.roster.every(p=>p&&typeof p.id==='string'&&/^(line|pikes|bows|horse):[0-7]$/.test(p.slot)&&typeof p.name==='string'&&['ready','wounded','regrouping','dead','departed'].includes(p.state)&&array(p.history)))return false;
  if(x.guildWatch&&(!array(x.guildWatch.members)||!['Rook','Tarin','Isel'].includes(x.guildWatch.name)||!['posted','summons','holding','reinforcing','returning','closed'].includes(x.guildWatch.phase)))return false;
  return !x.journeys||Object.values(x.journeys).every(q=>q&&typeof q.key==='string'&&typeof q.target==='string'&&nat(q.due)&&['offer','road','arrival','ready'].includes(q.phase));
 }
 if(!nat(x.stage)||!['silver','supply','renown'].every(n=>nat(x[n])))return false;
 if(x.pending&&(!/^[A-Za-z0-9-]{16,64}$/.test(x.pending.runId??'')||typeof x.pending.map!=='string'))return false;
 if(k.includes('.chapter-one.'))return x.stage<=4&&x.records.length===Math.max(0,x.stage-1);
 if(k.includes('.succession.'))return x.stage<=3&&x.records.length===x.stage&&!!x.trust;
 return x.stage<=4&&!!x.trust&&!!x.decisions&&typeof x.map==='string'&&x.records.length===Number(x.stage===4)&&(!x.final||typeof x.final.title==='string');
}
function parse(text){
 const error='That file is not a valid Riverbend campaign backup. Your current save was not changed.';
 if(typeof text!=='string'||text.length>5_000_000)throw Error(error);
 let f;try{f=JSON.parse(text);}catch{throw Error(error);}
 const p=f?.payload;
 if(f?.format!=='Riverbend campaign'||f.version!==1||!array(p)||!p.length||p.length>750||f.check!==sum(JSON.stringify(p)))throw Error(error);
 const seen=new Set();
 for(const row of p){
  if(!array(row)||row.length!==2||typeof row[0]!=='string'||typeof row[1]!=='string')throw Error(error);
  const [k,v]=row;if(seen.has(k)||!strict.test(k)&&!aux.test(k))throw Error(error);
  let valid=false;try{valid=verify(k,JSON.parse(v));}catch{}if(!valid)throw Error(error);
  seen.add(k);
 }
 if(!p.some(([k])=>strict.test(k)))throw Error(error);
 return p;
}
function restore(store,text){
 const next=parse(text), before=keys(store).map(k=>[k,store.getItem(k)]);
 const current=new Set(before.map(a=>a[0]));
 const target=new Set(next.map(a=>a[0]));
 try{
  for(const [k] of before)if(!target.has(k))store.removeItem(k);
  for(const [k,v] of next)store.setItem(k,v);
 }catch{
  try{for(const [k] of next)if(!current.has(k))store.removeItem(k);
   for(const [k,v] of before)if(store.getItem(k)!==v)store.setItem(k,v);
  }catch{throw Error('The browser blocked storage and rollback. Keep your backup file before trying again.');}
  throw Error('The browser could not finish the import. Your original save was restored.');
 }
 return next.length;
}
const archivePrefix='riverbend.saved-run.v1.';
const preference=/^riverbend\.campaign\.(?:chapter-one|succession|claim)\.v1\.preludeSeen$/;
function archives(store){
 const out=[];
 for(let i=0;i<store.length;i++){
  const key=store.key(i);
  if(!key?.startsWith(archivePrefix))continue;
  try{const a=JSON.parse(store.getItem(key));
   if(a?.format===1&&typeof a.file==='string'&&Number.isFinite(a.stored)&&nat(a.day))out.push({...a,key});
  }catch{}
 }
 return out.sort((a,b)=>b.stored-a.stored);
}
function archive(store, when=Date.now()){
 if(!keys(store).length)return null;
 const file=backup(store);parse(file);
 const previous=archives(store).find(a=>a.file===file);
 if(previous)return previous;
 const view=resume(store),a={format:1,stored:when,day:view.day,chapter:view.chapter??'Company record',file};
 let key=archivePrefix+when;
 while(store.getItem(key)!==null)key+='-copy';
 const body=JSON.stringify(a);
 try{store.setItem(key,body);if(store.getItem(key)!==body)throw Error('unverified');}
 catch{throw Error('This browser could not archive the current run. Nothing was reset. Export the save before trying again.');}
 return {...a,key};
}
function startFresh(store,when){
 const saved=archive(store,when);
 const set=new Set(keys(store));
 for(let i=0;i<store.length;i++){const k=store.key(i);if(preference.test(k))set.add(k);}
 const before=[...set].map(k=>[k,store.getItem(k)]);
 try{
  for(const [k] of before){store.removeItem(k);if(store.getItem(k)!==null)throw Error('not removed');}
 }catch{
  try{for(const [k,v] of before)if(store.getItem(k)!==v)store.setItem(k,v);}
  catch{throw Error('Storage blocked the reset and rollback. Your previous run is still in Saved Runs.');}
  throw Error('This browser blocked the reset. Your current run was restored.');
 }
 return saved;
}
function restoreArchive(store,key,when){
 const item=archives(store).find(a=>a.key===key);
 if(!item)throw Error('That archived run is no longer available.');
 parse(item.file);archive(store,when);return restore(store,item.file);
}
function promise(st){
 const id=st?.road?.promise??st?.promise_type??st?.interview?.answers?.[1];
 return ['safe-passage','people_first'].includes(id)?'People first · bring the company home':['delivery','cargo_first'].includes(id)?'Cargo first · deliver what you signed for':'No promise recorded';
}
const chapters=[['claim.crisis','Chapter III · The Crown’s Claim','claim/?crisis=1'],['claim','Chapter III · The Crown’s Claim','claim/'],['succession.crisis','Chapter II · The Price of a Crown','succession/?crisis=1'],['succession','Chapter II · The Price of a Crown','succession/'],['chapter-one','Chapter I · The Captain for Hire','']];
function resume(store){
 const read=k=>{try{return JSON.parse(store?.getItem(base+k+'.v1')||'null');}catch{return null;}};
 const company=read('company'),one=read('chapter-one');
 const selected=chapters.map(row=>[row,read(row[0])]).filter(([,s])=>s!=null);
 const match=selected.find(([,s])=>s.pending||s.sidePending)??selected[0], chosen=match?.[1],day=company?.day??1;
 const all=Object.values(company?.journeys??{}).filter(q=>q&&['offer','road','arrival'].includes(q.phase));
 const q=all.find(q=>q.phase!=='offer')??all.filter(q=>!match||q.key.startsWith(base+match[0][0]+'.v1:'+(match[0][0].startsWith('claim')?'crossing':match[1].stage)+':')).sort((a,b)=>b.issued-a.issued)[0]??null;
 const watch=company?.guildWatch, hasWatch=['summons','holding','reinforcing'].includes(watch?.phase)&&nat(watch.deadline);
 const due=q&&(!hasWatch||q.due<=watch.deadline)?{label:q.label,day:q.due}:hasWatch?{label:'Granary Watch',day:watch.deadline}:null;
 return {day,promise:promise(chosen?.road?.promise?chosen:one),due,chapter:match?.[0][1],path:match?.[0][2]??''};
}
return {backup,parse,restore,resume,promise,startFresh,archives,restoreArchive};
});
