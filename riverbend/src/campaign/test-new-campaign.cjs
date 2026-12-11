const a=require('node:assert/strict'),S=require('./save-safety'),C=require('./campaign-state'),P=require('./camp/company'),Q=require('./claim/claim-state');
function box(initial={}){
 const m=new Map(Object.entries(initial));return {get length(){return m.size},key:i=>[...m.keys()][i],getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
}
const old=JSON.stringify({...P.fresh(3),day:16,coin:1,log:['Old log']});
const store=box({[P.SAVE]:old,[C.SAVE]:JSON.stringify(C.fresh()),[Q.SAVE]:JSON.stringify(Q.start(null)),
 [C.SAVE+'.preludeSeen']:'1','other-game':'leave intact','riverbend.visual.preference':'dots'});
const oldArchive=S.startFresh(store,1);a.ok(oldArchive);a.equal(oldArchive.day,16);
a.equal(S.resume(store).day,1);a.equal(S.resume(store).chapter,undefined);a.equal(C.read(store.getItem(C.SAVE)).stage,0);
a.equal(P.read(store.getItem(P.SAVE)).roster.length,25);a.equal(store.getItem(C.SAVE+'.preludeSeen'),null);
a.equal(store.getItem('other-game'),'leave intact');a.equal(store.getItem('riverbend.visual.preference'),'dots');
a.equal(S.archives(store).length,1);S.startFresh(store,2);a.equal(S.archives(store).length,1);
store.setItem(P.SAVE,JSON.stringify(P.fresh(12)));
S.restoreArchive(store,oldArchive.key,3);a.equal(store.getItem(P.SAVE),old);a.equal(S.archives(store).length,2);
const blocked=box({[P.SAVE]:old});blocked.setItem=()=>{throw Error('quota');};
a.throws(()=>S.startFresh(blocked),/Nothing was reset/);a.equal(blocked.getItem(P.SAVE),old);
const failed=box({[P.SAVE]:old,[C.SAVE]:JSON.stringify(C.fresh())});const remove=failed.removeItem;failed.removeItem=(k)=>{if(k===P.SAVE)throw Error('blocked');remove(k);};
a.throws(()=>S.startFresh(failed),/current run was restored/);a.ok(failed.getItem(C.SAVE));a.equal(failed.getItem(P.SAVE),old);a.equal(S.archives(failed).length,1);
console.log('PASS clean Day 1, backup and restoration, unrelated storage untouched, archive failure and reset rollback');
