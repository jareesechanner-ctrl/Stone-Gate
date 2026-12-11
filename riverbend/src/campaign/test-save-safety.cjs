const a=require('node:assert/strict'),S=require('./save-safety'),C=require('./campaign-state'),P=require('./camp/company'),Q=require('./claim/claim-state');
function box(initial={}){
 const m=new Map(Object.entries(initial));return {get length(){return m.size},key:i=>[...m.keys()][i],getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
}
const legacy=C.fresh(), company=P.fresh(123);delete legacy.prologueAt;company.day=8;
const from=box({[C.SAVE]:JSON.stringify(legacy),[P.SAVE]:JSON.stringify(company),'unrelated':'no'}),old=box({[C.SAVE]:JSON.stringify({...legacy,silver:27}),'unrelated':'keep'});
const file=S.backup(from);a.ok(!file.includes('unrelated'));a.equal(S.resume(from).day,8);
const untouched=old.getItem(C.SAVE);for(const bad of ['{','{}',file.replace('silver','silvex'),file.replace('Riverbend campaign','other')]){a.throws(()=>S.restore(old,bad),/not changed/);a.equal(old.getItem(C.SAVE),untouched);}
a.equal(S.restore(old,file),2);a.equal(old.getItem('unrelated'),'keep');a.equal(C.read(old.getItem(C.SAVE)).prologueAt,0);
a.deepEqual(P.read(old.getItem(P.SAVE)),company);
const stored=box({[C.SAVE]:untouched});let once=true, write=stored.setItem;stored.setItem=(k,v)=>{if(k===P.SAVE&&once){once=false;throw Error('quota');}write(k,v);};
a.throws(()=>S.restore(stored,file),/original save/);a.equal(stored.getItem(C.SAVE),untouched);a.equal(stored.getItem(P.SAVE),null);
const claim=Q.start(null);old.setItem(Q.SAVE,JSON.stringify(claim));a.equal(S.parse(S.backup(old)).length,3);
console.log('PASS portable save round trip, unrelated storage isolation, legacy load, invalid file and failed-write rollback');
