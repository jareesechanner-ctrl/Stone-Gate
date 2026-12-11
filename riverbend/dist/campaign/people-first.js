(function(root,f){const x=f();if(typeof module==='object'&&module.exports)module.exports=x;else root.RiverPeopleFirst=x;})(globalThis,()=>{
'use strict';
const fee=4,relief=2;
function available(company,allowWounded=false){
 return !!company?.roster?.some(p=>p.name==='Rook'&&(p.state==='ready'||allowWounded&&p.state==='wounded')&&!(company.guildWatch?.phase!=='closed'&&company.guildWatch?.members?.includes(p.id)));
}
function sworn(s){return ['safe-passage','people_first'].includes(s?.road?.promise??s?.promise_type);}
function broken(s){return s?.peopleFirst?.outcome==='broken'||s?.road?.promiseBroken===true||s?.road?.promise_kept===false||s?.promise_kept===false;}
function canOffer(s,c){return sworn(s)&&!broken(s)&&!s.peopleFirst&&!s.pending&&!s.sidePending&&!s.road?.ending&&s.stage===1&&available(c);}
function choose(s,c,id){
 if(!canOffer(s,c)||!['relief','refuse','break'].includes(id)||id==='relief'&&s.silver<relief)return s;
 const kept=id!=='break',delta=id==='break'?fee:id==='relief'?-relief:0;
 const record={outcome:kept?'kept':'broken',choice:id,silver:delta};
 const road={...s.road,promise_kept:kept,...(!kept?{bond:Math.max(0,(s.road?.bond??5)-1)}:{})};
 return {...s,silver:s.silver+delta,road,peopleFirst:record};
}
const reaction={
 kept:'“You could’ve had Sable’s silver and a quiet night,” Rook says. “The watch knows what you gave up.”',
 broken:'“I took the watch across without relief,” Rook says. “They kept looking behind us. I stopped telling them someone was coming.”'
};
function atCrossing(s,c){
 const r=s?.peopleFirst;if(!r||!available(c,true))return null;
 return r.outcome==='kept'?
 {vouch:true,line:'“Sable offered him a purse to send my watch across tired,” Rook says. “He turned it down. If you’re asking whether he keeps his word when it costs him, I’ll put my name to that.”'}:
 r.outcome==='broken'?{vouch:false,line:'“I carried out his order,” Rook says. “Ask me where we stood and I’ll tell you. Ask me to swear what his word is worth, and I’ll keep my seat.”'}:null;
}
return {fee,relief,available,sworn,broken,canOffer,choose,reaction,atCrossing};
});
