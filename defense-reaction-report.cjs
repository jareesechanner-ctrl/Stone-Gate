// Measures the default Hold Stonegate timeline in game seconds, independent of playback speed.
global.StoneCraft=require('./craft.js');require('./battle.js');
const B=global.StoneBattle,O=require('./orders.js');
const session=O.create({scenario:'defense'}),s=session.state,q=s.squads.find(v=>v.id==='redsouth'),events={};
const mode=process.argv[2]||'watch';
if(!['watch','withdraw','reinforce','covered'].includes(mode))throw Error('Choose watch, withdraw, reinforce, or covered');
O.issue(session,{type:'start'});
const stamp=(id,extra={})=>{events[id]??={time:+s.time.toFixed(2),...extra};};
for(let i=0;i<4500&&O.step(session);i++){
 const site=B.defenseView(s).sites.find(v=>v.id==='south'),clash=B.clash(s,q);
 if(site.underFire)stamp('arrowWarning',{southWatch:B.count(q)});
 if(site.pressure>.45){
  stamp('pressure45',{southWatch:B.count(q)});
  if(mode==='covered'&&!events.decision){
   const option=B.withdrawalOptions(s,'south');
   if(option.lead&&option.candidates.some(x=>x.id==='redbow')&&O.issue(session,{type:'coverwithdrawal',lead:option.lead,cover:'redbow',rally:option.rally}))stamp('decision',{mode});
  }else if(mode!=='watch'&&mode!=='covered'&&!events.decision&&O.issue(session,{type:'defense',site:'south',action:mode==='withdraw'?'fallback':'reinforce'}))stamp('decision',{mode});
 }
 if(site.state==='warning')stamp('siteWarning',{southWatch:B.count(q)});
 if(clash)stamp('firstMelee',{phase:clash.phase,southWatch:B.count(q)});
 if(clash&&clash.phase!=='probing')stamp('pressureBuilding',{phase:clash.phase,southWatch:B.count(q)});
 const moving=s.squads.find(v=>v.defenseAssignment?.site==='south'&&v.defenseAssignment.reached);
 if(moving)stamp('arrived',{squad:moving.name});
 const plan=B.withdrawalView(s).find(v=>v.site==='south');if(plan)stamp(plan.phase);
 if(s.gates.outer<=0)stamp('gateBreach');
 if(s.mode==='ended')stamp('outcome',{outcome:s.outcome,southWatch:B.count(q)});
}
console.log(JSON.stringify({mode,events},null,2));