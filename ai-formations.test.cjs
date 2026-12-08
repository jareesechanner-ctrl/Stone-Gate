const test=require('node:test');
const assert=require('node:assert/strict');
const {select}=require('./ai-formations.js');

const squad=(role,formation='line')=>({team:'red',role,formation,node:'yard',z:0,x:0,y:0,face:0});
const foe=(role,x=60,y=0,z=0)=>({team:'blue',role,x,y,z});
const at=(time,q,seen,distance,extra={})=>select({time},q,{seen,distance,...extra});

test('rival archers spread under pressure and only close after it clears',()=>{
 const q=squad('archers');
 assert.equal(at(0,q,foe('archers'),130),'loose');q.formation='loose';
 assert.equal(at(1,q,undefined,Infinity),null,'does not switch again at the next think');
 assert.equal(at(5,q,foe('archers'),149),null,'holds inside the wider exit band');
 assert.equal(at(10,q,undefined,Infinity),'line');
});
test('sentries use legal defenses against locally visible unit types',()=>{
 assert.equal(at(0,squad('spears'),foe('cavalry'),70),'pike');
 assert.equal(at(0,squad('spears'),foe('cavalry',0,65),65),'square');
 assert.equal(at(0,squad('spears'),foe('swords'),60),'guard');
 assert.equal(at(0,squad('swords'),foe('archers'),106),'testudo');
 assert.equal(at(0,squad('cavalry'),foe('archers'),90),'wedge');
 assert.equal(at(0,squad('swords'),foe('cavalry',0,65),65),'guard','swords cannot use pike or square');
});
test('retreat and relocation switch to column, then re-form near the post',()=>{
 const q=squad('swords');
 assert.equal(at(0,q,null,Infinity,{key:'keep',postDistance:120,ai:'Fall back to keep'}),'column');q.formation='column';
 assert.equal(at(5,q,null,Infinity,{key:'keep',postDistance:61,ai:'Fall back to keep'}),null);
 assert.equal(at(10,q,null,Infinity,{key:'keep',postDistance:28,ai:'Fall back to keep'}),'line');
});
test('formation AI cannot inspect hidden squads or the opponent’s orders',()=>{
 const s={time:0,get squads(){throw new Error('cannot inspect squads');}};
 const seen={...foe('archers'),get orders(){throw new Error('cannot inspect opponent orders');}};
 assert.equal(select(s,squad('swords'),{seen,distance:90}),'testudo');
 assert.equal(select(s,squad('swords'),{distance:20}),null,'unseen does not react');
 assert.equal(select(s,squad('swords'),{seen:foe('archers',65,0,1),distance:65}),null,'different level does not react');
});
