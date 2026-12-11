/* Chapter I side expedition, Elara's separate ledger, and the Chapter II road memory. */
(function(g){'use strict';
const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{16,64}$/.test(id);
const opening=s=>s.stage===0&&!s.interview?.answers?.length&&!s.interview?.signed;
const hook=[
 ['Tarin','My cousin’s cart got jumped below Briar-Ridge an hour ago. Deserters squatting in the old quarry. They took his mules and his salt.'],
 ['Tarin’s cousin','I’ve got three silver left in my boot, Captain. Run them off before dark and you can have the quarry to camp in. Dry stone, out of the wind.'],
 ['Rook','A dry camp beats sleeping in river mud. Just don’t let Tarin’s family turn into another free favor.']
];
const offers=[
 ['claim','Claim the ridge','Three silver and one supply if cleared','Get behind the vanguard, Tarin. We’re taking that quarry before they light their cookfires.','Tarin’s cousin','Thank you, Captain. Keep the quarry. It’s drier than the riverbanks.'],
 ['advance','Ask for an advance','One silver now, two on clear · Tarin loses goodwill','Three silver doesn’t buy spears on credit. Put one in Rook’s hand now and we move.','Tarin','He’s my cousin, Captain, not a horse-trader. We’re moving.'],
 ['decline','Decline','Bandits remain on the road','We’re not chasing deserters for three silver. Your cousin can take it up with the town watch.','Rook','Smart for the rations, Captain. Still leaves squatters sitting above our road.']
];
function take(s,id){
 if(!opening(s)||s.briar||!offers.some(o=>o[0]===id))return s;
 return {...s,silver:s.silver+Number(id==='advance'),briar:{offer:id,status:id==='decline'?'resolved':'accepted',bandits:id==='decline'?'skipped':null}};
}
function sideLaunch(s,id,map){
 if(!valid(id)||s.pending||s.sidePending)return null;
 if(map==='briar'&&(s.stage!==0||s.briar?.status!=='accepted'))return null;
 if(map==='briar-remnant'&&(s.briarCallback!=='fight'||s.stage>=3))return null;
 if(!['briar','briar-remnant'].includes(map))return null;
 return {...s,sidePending:{map,runId:id,stance:'cautious',side:true}};
}
function sideAccept(s,r){
 const p=s.sidePending;
 if(!r||!p||r.map!==p.map||r.runId!==p.runId||!valid(r.runId)||!['won','lost'].includes(r.outcome)||!Number.isFinite(r.elapsedSeconds)||r.elapsedSeconds<0)return null;
 if(p.map==='briar-remnant')return {...s,sidePending:null,briarCallback:r.outcome==='won'?'drove-off':'escaped-remnant',remnantReceipt:r.runId};
 if(p.map!=='briar'||s.briar?.status!=='accepted')return null;
 const win=r.outcome==='won',reply=r.objectives?.roadParley?.opponent==='briar'?r.objectives.roadParley.reply:null;
 const result=win?({spared:'persistent_north',disarmed:'persistent_desperate',guarded:'jailed'}[reply]??(r.casualties?.rival===10?'wiped':'scattered')):'unresolved';
 const fee=win?(s.briar.offer==='advance'?2:3):0,supply=win?1+Number(reply==='disarmed'):0;
 return {...s,sidePending:null,silver:s.silver+fee,supply:s.supply+supply,
  ...(result==='jailed'?{road:{...s.road,civic:Math.min(10,(s.road?.civic??5)+1)}}:{}),
  briar:{...s.briar,status:'resolved',camp:win,bandits:result,receipt:r.runId,fee,supply,parley:reply,loss:!win}};
}
const ledgerTerms=fee=>fee+' silver intact · 2 silver damaged · 0 if it doesn’t cross';
const bidTalk=[
 ['Nessa','Elara’s looking for an escort at Millbrook. My sister runs the ferry below the ford. If you take the job, give me time to warn her.'],
 ['Elara','Iona’s grain is a separate job. I need Hal across with the toll ledger. The towns say they’ve paid. Cael’s office says they haven’t. Break the seal and either side can call the figures a forgery.'],
 ['Sable','Six silver and half the toll, Your Highness. I’ll get your clerk across. If you want a cheaper escort, ask the man who’s still wearing the road.'],
 ['Elara','I’ve heard her price. Rowan, tell me what I’m buying from you.']
];
const bids=[
 ['principled','Principled · Back the rule',ledgerTerms(4),'You’re paying me to get Hal and that ledger across with the wax unbroken. Show me where the ford’s watched.','Elara','You used to break the seal just to see whether I’d notice. Four if Hal and the ledger come through intact. Ask him where the patrols were last seen.'],
 ['pragmatic','Pragmatic · Undercut Sable',ledgerTerms(3)+' · Offends Sable','Three silver for Hal and the sealed chest on the far bank. No share of the toll. I’ve got a company to pay, not a tollhouse to keep.','Sable','You’ve cut yourself a silver thin, Rowan. When the wheel sticks, see if your bargain helps you lift it.'],
 ['guarded','Guarded · Stay strictly hired',ledgerTerms(4),'I’ll get Hal and the sealed ledger across. After that, what you do with it is your business.','Elara','Hal and the ledger, then. I’m hiring your company, not asking you to wear my colors. Four if they come through intact.'],
 ['sharp','Sharp · Call out her court','Raises Crown Heat · Decide next whether to stand by the bid','You had my name before I had a company. If you want it on your side of the ledger, say so. If you just need Hal across, ask me what I charge.','Elara','I asked my brother for nothing. I asked a captain for a price. Stand by your bid, Rowan, or let Sable take the chest.']
];
function bid(s,id){
 if(!opening(s)||!s.briar||s.briar.status!=='resolved')return s;
 if(s.elaraBid?.status==='risk'&&['press','withdraw'].includes(id))return {...s,elaraBid:{...s.elaraBid,status:id==='press'?'won':'sable',fee:id==='press'?4:0}};
 if(s.elaraBid||!bids.some(x=>x[0]===id))return s;
 return {...s,elaraBid:{tone:id,status:id==='sharp'?'risk':'won',fee:id==='pragmatic'?3:4,rivalCold:id==='pragmatic'},
  ...(id==='sharp'?{road:{...s.road,heat:Math.min(10,(s.road?.heat??2)+1)}}:id==='pragmatic'?{road:{...s.road,sable:'offended'}}:{})};
}
function ledgerLaunch(s,id,travel){
 if(s.stage!==1||s.pending||s.sidePending||s.elaraBid?.status!=='won'||!valid(id)||s.records.some(r=>r.runId===id))return null;
 return {...s,pending:{runId:id,map:'millbrook',stance:'cautious',spent:0,delta:{silver:0,supply:0,renown:0},contract:{escort:true,ledger:true,fee:s.elaraBid.fee},travel}};
}
function ledgerResult(s,r){
 if(r.objectives?.mode!=='escort'||r.objectives.ledgerEscort!==true||!Number.isInteger(r.objectives.wagonPercent)||r.objectives.wagonPercent<0||r.objectives.wagonPercent>100||typeof r.objectives.sealBroken!=='boolean'||typeof r.objectives.halDown!=='boolean'||(r.outcome==='won'&&r.objectives.wagonPercent!==100))return null;
 const delivered=r.outcome==='won',broken=r.objectives.sealBroken||r.objectives.halDown;
 const verdict=!delivered?'lost':broken?'damaged':'intact';
 const fee=verdict==='intact'?s.pending.contract.fee:verdict==='damaged'?2:0;
 return {outcome:verdict,pct:r.objectives.wagonPercent,pay:fee,halDown:r.objectives.halDown,
  copy:verdict==='intact'?'Hal and the sealed ledger reached the far bank. Elara can verify the tax record.':verdict==='damaged'?
   (r.objectives.sealBroken?'The chest arrived with a broken seal. Elara cannot certify it.':'The chest arrived after Hal went down. Elara cannot certify it without him.')+' She pays the reduced fee.':
   'The ledger did not reach the far bank. Elara cannot certify it. There is no delivery fee.'};
}
const persistent=s=>['persistent_north','persistent_desperate'].includes(s?.briar?.bandits);
const memory=s=>s?.elaraLedger?.outcome==='intact'?'Elara has an intact tax ledger. It supports the old boundary, not an accusation about who burned the tollhouse.':s?.elaraLedger?.outcome==='damaged'?(s.elaraLedger.halDown?'Hal could not certify the ledger after the crossing. Elara cannot rely on it at council.':'Cael’s clerks challenge the cracked seal. Elara cannot certify the ledger’s account.'):s?.elaraLedger?.outcome==='lost'?'Sable heard the chest never crossed. Without the ledger, Elara cannot prove which villages owed the contested tax.':'';
function remnant(s,id,energy,hireAvailable){
 if(!persistent(s)||s.briarCallback)return s;
 if(id==='honor'&&energy>=1)return {...s,briarCallback:s.briar.bandits==='persistent_north'?'passed':'fight'};
 if(id==='hire'&&s.silver>=2&&hireAvailable)return {...s,silver:s.silver-2,road:{...s.road,civic:Math.max(0,(s.road?.civic??5)-1)},briarCallback:'hired'};
 if(id==='toll'&&s.silver>=3)return {...s,silver:s.silver-3,briarCallback:'paid'};
 if(id==='attack')return {...s,briarCallback:'fight'};
 return s;
}
const api={hook,offers,bidTalk,bids,opening,take,sideLaunch,sideAccept,bid,ledgerTerms,ledgerLaunch,ledgerResult,persistent,memory,remnant};
if(typeof module==='object'&&module.exports)module.exports=api;else g.RiverBriar=api;
})(globalThis);
