const fs=require('node:fs'),assert=require('node:assert/strict'),root={};
// Read the genuine source in build order, without requiring a regenerated site.
const manifest=fs.readFileSync('src/build-riverbend.py','utf8').match(/^sources=(\[.*\])$/m)[1].replaceAll("'",'"');
for(const name of JSON.parse(manifest)){
 new Function('window','module','require',fs.readFileSync('src/'+name,'utf8'))(root,undefined,undefined);
 if(root.StoneOrders)break;
}
const O=root.StoneOrders;
const action=(run,action,more)=>O.issue(run,{type:'foundation',action,...more});
const get=(run)=>run.state.squads.filter(q=>q.campaignCompany);
const people=(rows)=>rows.flatMap(q=>q.units.map(u=>u.companySlot));
const vanguardUnits=[{slot:'horse:0',name:'Tarin'},{slot:'line:1',name:'Gareth',injury:'light'}];
const mainUnits=[{slot:'line:0',name:'Rook'},{slot:'pikes:0',name:'Nessa'},{slot:'bows:0',name:'Isel'}];
function deploy(scenario,travel){
 const run=O.create({scenario});
 assert(action(run,'enable',travel?{campaignTravel:travel}:{}));
 return run;
}
const packet={pace:'light',delaySeconds:11,rook:true,vanguard:2,main:3,vanguardUnits,mainUnits};
const run=deploy('defense',{arrival:'early',siegeColumn:packet});
assert.deepEqual(people(get(run)),['horse:0','line:1']);
assert.equal(run.state.squads.find(x=>x.id==='redgate').n,6);
assert(get(run)[1].units[0].hp<get(run)[1].units[0].companyMaxHp);
assert(run.state.campaignColumn.rook);
assert(O.issue(run,{type:'start'}));
let paused=0;
while(run.state.time<13&&!paused)O.advance(run,.10,2,state=>{
 if(state.campaignColumn?.notice){paused++;return false;}
 return true;
});
assert.equal(paused,1);
assert.equal(run.owed,0);
assert(Math.abs(run.state.time-11)<.02,'arrival is caught on the exact tick');
assert.deepEqual(people(get(run)),['horse:0','line:1','line:0','pikes:0','bows:0']);
assert(get(run).slice(2).every(q=>['dock','bridge','mill','quay','bend'].includes(q.node)));
assert(action(run,'acknowledgeReserve'));
assert(!action(run,'acknowledgeReserve'));
assert(!run.state.campaignColumn.notice);
for(let i=0;i<180;i++)O.step(run);
assert.equal(get(run).length,5);
assert(!run.state.campaignColumn.notice);
const replay=O.replay(O.record(run));
assert.equal(O.hash(replay.state),O.hash(run.state),'native orders replay reinforcement and acknowledgement');
const full=deploy('defense',{arrival:'late',siegeColumn:{...packet,pace:'full'}});
assert.equal(people(get(full)).length,5);
assert(!full.state.campaignColumn);
const noRook=deploy('defense',{siegeColumn:{...packet,mainUnits:[{slot:'line:0',name:'Gareth'}]}});
assert(!noRook.state.campaignColumn.rook);
const standalone=deploy('defense');
assert.equal(get(standalone).length,0);
assert(!standalone.state.campaignColumn);
const assault=deploy('assault',{siegeColumn:packet});
assert.equal(get(assault).length,0);
assert(!assault.state.campaignColumn);
const b=require('./src/riverbend-campaign-return.js');
const legacy={battleId:'riverbend-hold',outcome:'held',elapsedSeconds:70,reason:'relief',objectives:{outerGateBreached:false,marketCaptured:false,keepCaptured:false}};
assert(!('personnel' in b.envelope('fixturecampaignrun001',legacy)));
assert.deepEqual(b.envelope('fixturecampaignrun001',{...legacy,personnel:[{slot:'line:0',name:'Rook',state:'wounded'},{slot:'line:1',name:'X',state:'fictional'}]}).personnel,[{slot:'line:0',name:'Rook',state:'wounded'}]);
console.log('Siege column: campaign-only timing, exact pause tick, native deployment, one acknowledgement, injury handoff & Full Load verified.');
