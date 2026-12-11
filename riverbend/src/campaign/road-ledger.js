/* Campaign-only decisions. Battle receipts and company injuries remain authoritative. */
(function(root,factory){const x=factory();if(typeof module==='object'&&module.exports)module.exports=x;else root.RiverRoad=x;})(globalThis,()=>{
'use strict';
const fresh=(p={})=>({choices:{},items:{},trail:[],bond:5,civic:5,heat:2,days:0,scale:0,contract:null,promise:null,approach:null,party:null,ending:null,...p});
const read=s=>fresh(s?.road);
const has=(r,id)=>Object.hasOwn(r.choices,id);
const count=(n,l=10)=>Math.max(0,Math.min(l,n));
const models={
 info:['Value of information','Ask what you could learn that would change your decision. If neither answer changes your plan, save the time.','Before buying a used car, look up the service history if it could change whether you buy or walk away.'],
 first:['First-order thinking','Name what you get and what it costs right now.','A cheaper supplier saves money today. Start there before weighing the effects on delivery later.'],
 bottleneck:['Find the bottleneck','Fix the one thing that stops progress. More resources elsewhere can leave the real problem untouched.','Another person writing a report won’t help if it’s sitting in one reviewer’s inbox.'],
 second:['Second-order thinking','Ask who will react to your decision, and what their next move will cost you.','An unrealistic deadline might get a quick yes today, then cause other work to slip tomorrow.'],
 opportunity:['Opportunity cost','Name the best alternative you give up when you commit.','Spending your savings on one purchase means that money is no longer available for your next best use.'],
 systems:['Systems thinking','Follow the loop: a change in one place affects another, and that reaction comes back to change what you can do next.','Late pay can drive staff away. Fewer staff means fewer jobs finished, which makes it harder to pay the people who remain.']
};
const o=(id,label,after,d={},gate)=>({id,label,after,d,gate});
const m=(id,c,at,title,quote,model,opts,when)=>({id,c,at,title,quote,model,opts,when});
const cards=[
 m('letter1',1,1,'A letter from the hiring room','The seal-clerk rolls a dry pen between his fingers. “Hal, Captain. I keep the town’s copies. Tell me where you’ll look first and I can tell the factor why she should release the advance.”','info',[
 o('reply','Send your intended route','Hal keeps the request open. You’ve given Iona something she can plan around.',{civic:1}),o('silence','Leave her letter unanswered','Hal closes the book and gives the earlier slot to Sable.',{civic:-1,heat:1})],x=>x.r.contract!=='declined'),
 m('cart',1,1,'The stranded factor’s cart','The merchant can’t pay you to mend the axle. She can give you a guild tally the next time a warden asks for toll.','first',[
 o('help','Stay and mend the axle','She lends you a brass tally. The wagon moves; you leave after the light has gone.',{days:1,civic:1,item:'tally'}),o('pass','Ride past while there’s light','You’re on the road before dusk. The guild factor won’t count on you next time.',{civic:-1})]),
 m('border',1,1,'The baron’s colors','A baron will feed a paid file of retainers if Rowan escorts his salt-carts. Their badges stay on in public.','second',[
 o('loan','Accept the baron’s patrol support','The baron’s men cover the salt road. Your own rations last longer, but Hal takes down whose colors you rode under.',{supply:1,heat:2}),o('decline','Keep the company unaligned','You keep your name off the baron’s books. You’ll need to provide your own reserves.',{heat:-1})]),
 m('mule',1,1,'The mud-choked ditch','A courier’s mule is pinned in a washed-out ditch. He’s holding his dispatch case up out of the water.','first',[
 o('help','Help the courier pull the mule free','He gives you the spare pitch-sealed case from his saddle. It will keep a manifest dry, but it isn’t proof of what’s inside.',{days:1,item:'case'}),o('pass','Leave the courier to the road crew','You keep your time. The rain keeps coming.',{})]),
 m('ferry',1,2,'The flooded ford','Nessa’s cousin is out in the rain. The licensed warden wants a toll before he’ll let the skiff use his landing.','opportunity',[
 o('credit','Take the night skiff on credit','You keep your silver, but now Nessa’s cousin has a favor to call in.',{item:'crossing',flag:['ferry','owed']}),o('pay','Pay the toll in silver','The warden lifts the chain. Nessa’s family owes nobody for this crossing.',{silver:-2,item:'crossing'}),o('tally','Show the guild brass tally','The warden honors the token and keeps it. The crossing costs you no silver.',{consume:'tally',item:'crossing'}),o('ridge','March the long ridge','You owe nobody, but the ridge costs a day.',{days:1})],x=>x.nessa),
 m('healer',1,2,'The apothecary’s lamp','She has dry dressings and pitch salve. She’ll trade for silver or supplies. The camp healer can use either.','bottleneck',[
 o('silver','Buy clean dressings','The healer takes the dressings. Injured officers still need treatment at camp; the injury rule hasn’t changed.',{silver:-2,item:'dressings'}),o('pass','Save the silver','The apothecary continues downriver.',{})]),
 m('drill',1,2,'Bram’s bridle','The old drillmaster is mending a bridle between watches. “Bram. I look after your tack, Captain. Who calls the retreat when you can’t? Give the watch a name before you ride.”','first',[
 o('drill','Rehearse the retreat signal','The watches agree on one signal. The rehearsal uses up provisions and leaves the company steadier with Rowan.',{supply:-1,bond:2}),o('sleep','Let the company sleep','You keep the provisions and the company gets its rest.',{})],x=>x.r.party!=='alone'),
 m('boots',1,2,'Rook’s boot audit','Rook has put the two worst pairs on your stool. The next march is mud from here to the alder stand.','bottleneck',[
 o('pay','Buy pitch and dry tack','Rook packs a spare kit. It can absorb one delay when the guild calls you in.',{silver:-2,bond:1,item:'tack'}),o('make-do','Make do with what you have','You have the silver. The watch has the same boots.',{bond:-1})],x=>x.rook),
 m('hire',1,3,'A hearth-side hire','Two veterans ask whether Rowan pays his Friday wages even when a client doesn’t.','systems',[
 o('hire','Put the veterans on the campaign payroll','They take the frontier watch, not a new combat slot. Their wages will come due in Chapter II.',{silver:-3,scale:1,bond:1}),o('pass','Keep the payroll lean','They move on. There’s nobody extra to cover the watch.',{})]),
 m('orders',1,3,'The unsealed reroute','A soaked rider says the factor sent him to order a delivery to the east mill. He has neither wax seal nor tally-rod. This is a new courier job, not the wagon you already escorted.','info',[
 o('go','Take the miller’s silver and divert the flour','The miller pays, but Hal logs this consignment as undelivered. Earlier battle receipts don’t change.',{silver:2,civic:-2,flag:['laterDelivery','diverted']}),o('check','Hold course and ask for a written order','The rider leaves when you ask for a seal. The second contract stays in good order.',{days:1,civic:1}),o('tally','Ask the wardens to check the guild tally','The warden checks the registry. Iona sent no rider. Your tally is still yours.',{civic:1,require:'tally'})],x=>x.r.contract!=='declined'),
 m('berth',1,3,'The wardens’ landing','The keep held and the market was spared. The wardens kept the relief landing open with borrowed boats. One owner now has a repair bill and no freight until it’s paid.','second',[
 o('repay','Use two silver from the contract pay','The owner can put the boat back to work. Your margin on a clean defense is smaller.',{silver:-2,civic:2}),o('defer','File the bill with the town','The boat stays ashore. The merchant guild remembers who is left waiting.',{civic:-1,flag:['repairBill','town']})],x=>x.s.records.some(q=>q.map==='riverbend'&&q.outcome==='won'&&!q.objectives?.marketCaptured)),
 m('clerk',1,2,'The keeper of the toll book','After Oakenshield, Hal hears a toll-clerk is still alive. He can tell you who he saw. He can’t say who signed an order.','info',[
 o('fetch','Spend a day bringing the clerk in','The clerk makes a statement about the riders he saw. It’s testimony, not a signed order.',{days:1,flag:['witness','present']}),o('leave','Leave the question to Hal','You keep your day. The ledger records no witness for Rowan.',{})],x=>x.approach==='oakenshield'),
 m('letter2',2,0,'Hal’s summons','Hal, Elara’s seal-clerk, asks you to attend the guild audit. The merchant factors want someone to account for the missing tolls.','second',[
 o('respond','Attend the audit','Hal enters your account as your account. He doesn’t certify what you didn’t see.',{days:1,civic:1}),o('tack','Use the spare tack and reach the audit in time','The spares keep the march on time. Hal enters your own account without holding the watch back.',{consume:'tack',civic:1}),o('silence','Leave the summons unanswered','The guild auditor fills the empty chair with a factor who disagrees with you.',{civic:-1,heat:1})]),
 m('sable',2,0,'A contract Sable won’t take','The reeve offers a rich deposit. Sable closes the contract before she reaches the last page. “Ask him who pays the other half.”','info',[
 o('sign','Take the advance','The silver is real. Hal finds that the rest is charged to a factor who can’t pay. Sable had read the books first.',{silver:2,flag:['arrears',true]}),o('ask','Check who guarantees final payment','You spend an afternoon on the books and avoid a debtor’s contract. Sable gives Rowan the next honest reference she hears.',{days:1,flag:['sable','respect']})]),
 m('stray',2,0,'Sable’s stray mule','It has Sable’s ochre harness and two good saddlebags. Her outriders are looking in the wrong field.','second',[
 o('return','Return the mule','Sable takes the reins without an oath of friendship. Later, she’ll tell you what she knows of the yard before Cael’s parley.',{days:1,flag:['sable','respect']}),o('strip','Keep the saddlebags','You gain provisions. Sable’s people recognize the tack at the next stop.',{supply:1,flag:['sable','offended']})]),
 m('wide-escort',2,0,'Two consignments at once','The guild will pay for a second consignment if you can spare the hired frontier watch. You can’t feed the watch and keep all those provisions for your own road.','opportunity',[
 o('accept','Take the larger guild commission','Your watch takes the second consignment while the army stays available. The campaign purse benefits; your next march has fewer supplies.',{supply:-2,silver:5,days:1,civic:1}),o('decline','Keep the supplies for your company','You give up the extra contract fee. Your army’s provisions stay intact.',{})],x=>x.r.scale>0),
 m('trap-cart',2,0,'The dry-axle cart','Rain is running off the hedges, but the wagon wheels are dry. Someone has been through the ditch grass recently.','info',[
 o('send','Send someone to salvage the cart','The salvage party has to abandon its pack on the road. No battle was launched and no injury is invented.',{supply:-1,bond:-1}),o('scout','Check the road before committing','The checks catch the trap. You lose time, not the pack.',{days:1,flag:['scouted',true]}),o('nessa','Have Nessa look first','Nessa spots the tell and reports back before the company commits.',{flag:['scouted',true],nessa:true})]),
 m('trap-hire',2,1,'Half-price spears','Four well-equipped riders offer to sign on at half wages. Their boots are clean enough for a parade.','second',[
 o('hire','Bring them into camp','The cheap recruits disappear on the second day. Their report puts more eyes on Rowan. They never count as permanent roster members.',{days:2,heat:2,flag:['exposure','suspected']}),o('vet','Ask Rook to vet their story','Rook has seen the same garrison marks before. They leave before they see your camp ledger.',{rook:true}),o('pass','Decline without opening the camp','You gain no recruits. Nothing about the camp travels with them.',{})]),
 m('bram',2,1,'The name Hal didn’t expect','Hal doesn’t look at Rowan when he opens the writ. “Bram? I thought you’d have the grace to die in the capital.”','second',[
 o('own','Tell Hal who you are','Hal has a name he can quote from Rowan himself. The siblings hear before nightfall.',{heat:2,flag:['exposure','known']}),o('withdraw','Get Bram out before the questions start','Hal knows Bram’s face, not who Rowan is. He writes that he suspects a connection.',{days:1,flag:['exposure','suspected']})]),
 m('dirty',2,1,'A witness with dirty hands','The clerk lays down a guild coin. “I saw the riders. I also took silver to keep the gate quiet. Ask me both things.”','info',[
 o('record','Record the testimony and the payment','Hal can use it as a lead. The bribe is disclosed; the statement still can’t name who issued an order.',{flag:['witness','disclosed'],civic:1}),o('dismiss','Don’t rely on this testimony','You stop leaning on this witness. His account isn’t quietly turned into proof.',{flag:['witness','dismissed']})],x=>x.r.witness==='present'),
 m('test',2,1,'The purse on the barrel',x=>x.r.contract==='declined'?'Sable’s broker will pay you for overflow work if you agree not to testify about the road.':x.r.witness==='present'||x.r.witness==='disclosed'?'The broker offers a winter’s pay if the toll-clerk never gets to give his account.':x.approach==='millbrook'?'The broker offers double pay to delay the next grain convoy. The first wagon’s record stays as it was.':'A guild buyer offers extra silver if you sit out the public reckoning over the road.','second',[
 o('refuse','Refuse the deal; close this offer','The broker takes his purse and withdraws his offer. Your earlier receipts and promises are still on record.',{flag:['broker','closed'],civic:1}),o('take','Take the winter silver','Your purse lasts longer. The civil ledger retains the earlier result, but the current bargain costs you standing.',{silver:4,civic:-2,flag:['broker','taken']})]),
 m('letter3',3,0,'The unanswered invitation','Both siblings have signed the same request for a private audience. For once they agree: they’d rather Rowan enter alone than arrive with local backing.','opportunity',[
 o('answer','Reply and keep the audience public','Nessa’s and Iona’s people hear the terms if they still stand with you. No name is entered as a witness merely for attending.',{civic:1,heat:1}),o('silence','Leave both signatures unanswered','The siblings present their terms without you. You keep your distance and lose some say over the room.',{civic:-1,flag:['royalAudience','closed']})]),
];
function record(s){
 const r=read(s), a=s.records?.find(q=>q.map==='millbrook'||q.map==='oakenshield');
 return a?{map:a.map,delivery:a.map==='millbrook'&&a.contract?.pct===100&&a.outcome==='won'?'delivered':a.contract?.partial?'partial':a.map==='millbrook'?'not-delivered':null,won:a.outcome==='won'}:r.approach;
}
function chapterOne(s,contract){
 const r=read(s), promise=contract==='signed'?s.interview?.answers?.[1]||null:null;
 return {...s,road:{...r,contract,promise}};
}
function carry(s){
 if(!s)return fresh();
 const r=read(s);
 return {...r,contract:r.contract??(s.interview?.signed?'signed':null),promise:r.promise??s.interview?.answers?.[1]??null,approach:record(s)};
}
function ctx(s,c,company={}){
 const r=read(s), roster=company.roster??[], alive=name=>!roster.length||roster.some(p=>p.name===name&&['ready','wounded'].includes(p.state));
 return {s,c,r,alive,nessa:alive('Nessa')&&r.ferry!=='burned',rook:alive('Rook'),alone:r.party==='alone'||r.party==='subordinate'||(roster.length>0&&!roster.some(p=>['ready','wounded','regrouping'].includes(p.state))),approach:record(s)?.map,aliveCount:roster.filter(p=>['ready','wounded'].includes(p.state)).length};
}
const parley=m('parley',2,1,'Cael’s parley',x=>
 (x.rook?'Rook':x.nessa?'Nessa':'A road warden')+' stops at the mill gate. The guards shut the shutters as Rowan approaches. This isn’t a public hearing. Entering alone can end Rowan’s campaign permanently.',
 'opportunity',[
 o('alone','Walk in alone · lethal risk','Cael never meant to let Rowan leave the yard.',{lethal:true}),
 o('escort','Bring an escort · blocks the lethal outcome','Cael sees the escort and keeps the exchange public. The company spends provisions on the watch.',{supply:-1,crew:true,flag:['parley','guarded']}),
 o('refuse','Pull back · close this parley','Rowan leaves the yard. This offer will not reopen.',{heat:1,flag:['parley','closed']})],
 x=>x.r.heat>=6||['suspected','known'].includes(x.r.exposure)||x.r.parleyInvited);
const notice=m('notice',2,1,'The deserter’s notice','A veteran asks for the wages already earned. “If you can’t settle it, tell us now. Don’t make us keep promising our families Friday.”','systems',[
 o('pay','Settle the back wages','Word goes through the camp that Rowan paid a debt before buying another job.',{silver:-2,bond:2}),
 o('delay','Put pay off again','The company marks the missed payday. If the strain keeps up, the next notice can empty the camp.',{bond:-3,flag:['warned',true]}),
 o('release','Release the company from service','The remaining company takes its kit and goes. Rowan has no army contract and no replacement troops.',{flag:['party','alone'],bond:-2})],x=>!x.alone&&(x.s.silver<=4||x.r.bond<=3||x.r.arrears===true||x.r.forceNotice===true));
const departure=m('departure',2,1,'The last tent comes down','The unpaid watch has given notice already. There’s enough time for one last attempt to settle their wages before they walk.','systems',[
 o('pay','Settle the outstanding wages','The company takes the payment and elects to stay.',{silver:-3,bond:3}),o('release','Let the company leave','Rowan remains alive. The camp does not silently muster again.',{flag:['party','alone']})],x=>!x.alone&&x.r.warned&&(x.r.bond<=3||x.s.silver<=2));
const recover=m('recovery',2,0,'The captain without a company','Sable can offer a paid berth, not troops. An old local obligation might also get Rowan to the hearing, if the people who made it are still willing.','opportunity',[
 o('sable','Take a paid berth under Sable','You reach the hearing as Sable’s sworn route witness. She does not hand you an army.',{silver:2,days:1,flag:['party','subordinate']}),
 o('favor','Ask for a costly local introduction','You pay for a place on the journey, not for anyone’s testimony. Rowan enters as a witness, not a claimant.',{silver:-2,days:2,flag:['party','subordinate']}),
 o('retire','Close the chest and walk away','Rowan survives. Riverbend settles the succession without him.',{flag:['ending','retired']})],
 x=>x.alone&&x.r.party!=='subordinate');
const stageAtLeast=(s,n)=>s.stage>=n;
const changes={silver:'silver',supply:'supply',days:'day of delay',bond:'company bond',civic:'Riverbend standing',heat:'Crown heat'};
function hasCartWarning(s,c,company){
 const E=globalThis.RiverDailyEcho||(typeof module==='object'&&typeof require==='function'?require('./camp/daily-echo.js'):null);
 return c===2&&E?.knows(company,'trap_01_spotted',s,c,s.crisis?'crisis':'succession');
}
function choices(s,c,company){
 if(!s||s.pending||s.sidePending||read(s).ending)return [];
 const x=ctx(s,c,company);
 if(c===2&&x.alone)return x.r.party==='subordinate'?[]:[recover,...(stageAtLeast(s,1)&&!has(x.r,parley.id)&&parley.when(x)?[parley]:[])];
 const stage=s.stage;
 if(c===2&&stage===3||c===3&&stage>=3)return [];
 return [...cards,parley,notice,departure].filter(k=>k.c===c&&stage>=k.at&&(!k.when||k.when(x))&&!has(x.r,k.id)).map(k=>
  k.id==='trap-hire'&&s.briar?.camp?{...k,text:'At the dry quarry, the watch spots the bargain riders before they reach the tents. Their boots are clean enough for a parade.',opts:[o('ridge-watch','Have the quarry watch turn them away','The watch checks them from the ridge before they see the company ledger.',{}),...k.opts]}:
  k.id==='trap-cart'&&hasCartWarning(s,c,company)?{...k,opts:[o('echo-detour','Bypass the cart using Nessa’s warning','You name the tell before committing. The bandits slip into the brush. You keep the pack and lose no time.',{flag:['scouted',true]}),...k.opts]}:k);

}
function enabled(s,c,company,op){
 const x=ctx(s,c,company),d=op.d;
 return s.silver+(d.silver??0)>=0&&s.supply+(d.supply??0)>=0&&(!d.consume||x.r.items[d.consume])&&(!d.require||x.r.items[d.require])&&(!d.rook||x.rook)&&(!d.nessa||x.nessa)&&(!d.crew||!x.alone)
 &&(op.id!=='favor'||x.nessa||x.r.contract==='signed'&&x.r.civic>=5);
}
function aftermath(s,company,x){
 const a=x.r.approach, rook=x.rook&&company?.roster?.some(p=>p.name==='Rook'&&p.state!=='dead');
 const companyText=x.alone?'No company remained to scatter.':rook?'Rook kept the survivors from rushing the gate. By dawn he had divided the chest and let the company go.':'A surviving squad leader broke camp. Rowan’s banner did not march to the Crossing.';
 const result=x.r.contract==='declined'?'Rowan had not signed Iona’s commission.':a?.delivery==='delivered'?'Iona’s first manifest was settled.':a?.delivery==='partial'?'Iona recorded the first installment, not a grain delivery.':a?.delivery==='not-delivered'?'The Millbrook grain had not arrived.':x.r.contract==='signed'?'Rowan’s original commission stayed in Iona’s ledger.':'No earlier hiring agreement is recorded here.';
 const witness=x.r.witness==='present'||x.r.witness==='disclosed'?' The clerk can still speak about what he saw; Rowan will not be there to bring him in.':'';
 return ['Rowan fell in the mill yard. The Crossing can still convene, but Rowan cannot appear before it.',companyText,result+witness];
}
function choose(s,c,company,id,key){
 const k=choices(s,c,company).find(v=>v.id===id), op=k?.opts.find(v=>v.id===key);
 if(!op||!enabled(s,c,company,op))return s;
 const r=read(s),d=op.d,x=ctx(s,c,company), items={...r.items};
 if(d.item)items[d.item]=true;
 if(d.consume)delete items[d.consume];
 const next={...r,choices:{...r.choices,[id]:key},items,days:r.days+(d.days??0),heat:count(r.heat+(d.heat??0)),bond:count(r.bond+(d.bond??0)),civic:count(r.civic+(d.civic??0)),scale:r.scale+(d.scale??0),
 trail:[{title:k.title,after:op.after,model:k.model,...(Number.isSafeInteger(company?.day)?{day:company.day}:{}),effects:Object.entries(d).filter(([k,v])=>changes[k]&&Number.isFinite(v)&&v!==0).map(([k,v])=>(v>0?'+':'−')+Math.abs(v)+' '+changes[k])},...r.trail],...(d.flag?{[d.flag[0]]:d.flag[1]}:{})};
 // Full ledgers invite scrutiny, low civic standing invites an ordinary toll.
 // Bars cannot invent proof, resolve the ambush, or award a council outcome.
 if(d.scale&&next.scale>0)next.payroll=2*next.scale;
 if(c===2&&id==='letter2'&&next.payroll&&!next.payrollDue){
   if(s.silver+(d.silver??0)<next.payroll){next.arrears=true;next.bond=count(next.bond-2);}
   next.payrollDue=true;
 }
 const payroll=next.payrollDue&&!r.payrollDue&&!next.arrears?next.payroll||0:0;
 if(d.lethal){next.ending='dead';next.epilogue=aftermath(s,company,x);}
 if(next.ending==='retired')next.epilogue=['Rowan put the empty chest down and left the road to the claimants.','The Crossing was no longer his to answer for.'];
 if(next.arrears&&!r.arrears&&c===2&&id==='letter2')next.trail.unshift({title:'Wages came due',after:'The chest could not cover the hired watch. Their arrears hurt company bond.',model:'systems'});
 if(payroll)next.trail.unshift({title:'Wages paid',after:payroll+' silver covered the frontier watch. The deduction is in the company chest.',model:'systems'});
 return {...s,road:next,silver:s.silver+(d.silver??0)-payroll,supply:s.supply+(d.supply??0)};
}
function summary(s){
 const r=read(s),p=r.approach;
 return [r.promise==='safe-passage'?'Rowan gave his word to bring the wounded back first.':r.promise==='delivery'?'Rowan gave his word to hold the road and report a withdrawal.':null,
 r.contract==='declined'?'Rowan walked away from the hiring table. No Iona commission was signed.':null,
 p?.delivery==='delivered'?'Millbrook’s grain was delivered.':p?.delivery==='partial'?'Millbrook paid a checkpoint installment; no delivery was recorded.':p?.delivery==='not-delivered'?'Millbrook did not record a delivery.':p?.map==='oakenshield'?(p.won?'The company secured the Oakenshield crossing.':'The company did not secure Oakenshield.'):null,
 r.witness==='disclosed'?'The clerk disclosed a payment. His account is testimony, not proof of authorization.':r.witness==='present'?'A clerk described what he saw. No signed order is on record.':null,
 r.broker==='closed'?'The broker’s offer remains closed.':r.broker==='taken'?'The later bargain damaged civic standing; it did not change the first receipt.':null,
 r.ferry==='owed'?'Nessa’s family is still owed a favor.':null].filter(Boolean);
}
function walk(s){
 if(!s||s.pending||s.stage!==2||read(s).ending)return s;
 const r=read(s);
 return {...s,road:{...r,ending:'walked',epilogue:['Rowan withdrew his company before asking the council to swear a compact. He kept his independence, but left the terms and the road to others.',...summary(s)]}};
}
function solo(s,key){
 const r=read(s);if(r.party!=='subordinate'||r.ending||!['testify','walk'].includes(key))return s;
 return {...s,road:{...r,ending:key==='walk'?'walked':'witness',epilogue:key==='walk'?['Rowan walked away from the hearing. He kept his freedom and left the terms to others.']:['Rowan answered the questions put to him as a witness, not a claimant. He took no seat and swore no crown oath.',...summary(s)]}};
}
function afterBattle(s,r){
 const rows=Array.isArray(r.squadBreaks)?r.squadBreaks.filter(e=>['line','pikes','bows','horse'].includes(e?.role)&&['core','hire','loan'].includes(e.origin)&&['cover','yield','tighten','hold'].includes(e.reply)).slice(0,8):[];
 const road=read(s),loaned=road.choices?.border==='loan'&&!road.loanUsed&&r.loanDeployed===true;
 if(!rows.length&&!loaned)return s.road;
 // Pending run IDs are checked before this reducer. Neither casualty counts nor witness flags are rewritten.
 const held=rows.filter(e=>e.reply==='hold').length,covered=rows.filter(e=>e.reply==='cover').length;
 const bill=loaned&&rows.some(e=>e.origin==='loan'&&e.reply==='hold'&&e.loanLost===true);
 const notice=rows.some(e=>e.origin!=='loan'&&e.reply==='hold'&&e.notice===true);
 const trail=bill?[{title:'The baron’s bill',after:'Rowan kept the loaned levy in the line until it was lost. The baron’s stewards recorded the cost.',model:'second'},...road.trail].slice(0,28):road.trail;
 return {...road,bond:count(road.bond+Math.min(2,covered)-Math.min(2,held)),civic:count(road.civic-(bill?1:0)),trail,...(loaned?{loanUsed:true}:{}),...(notice?{forceNotice:true}:{})};
}
return {models,read,record,chapterOne,carry,afterBattle,choices,enabled,choose,summary,solo,walk,changes,ctx};
});
