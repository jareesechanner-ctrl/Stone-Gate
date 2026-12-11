/* Campaign progress is separate from live battlefield state. Only the matching
   in-flight battle can submit a result; a completed expedition is never replayed. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./millbrook.js'));
  else root.RiverbendCampaign = factory(root.MillbrookContract);
})(typeof globalThis === 'object' ? globalThis : this, M => {
  'use strict';
  const SAVE = 'riverbend.campaign.chapter-one.v1';
  const resultKey = id => 'riverbend.campaign.result.' + id;
  const levels = [
    ['gate'],
    ['millbrook', 'oakenshield'],
    ['riverbend'],
    ['frostcrag', 'ashenford']
  ];
  const sites = Object.freeze({
    gate:{name:'Gate Ward', x:25.8, y:70.0, index:0, terrain:'Muster keep', blurb:'You are Captain Rowan, a blade for hire. The Houses have paid for a captain, not a conqueror. Muster the company and decide what you need to learn before you march.'},
    millbrook:{name:'Millbrook Ford', x:54.6, y:81.8, index:1, terrain:'River crossing', blurb:'Control the crossing before the road to Riverbend is cut. Open banks let you see the enemy coming, but give the company little cover.'},
    oakenshield:{name:'Oakenshield Glade', x:8.5, y:53.5, index:1, terrain:'Woodland clearing', blurb:'Use the fringes of the glade to approach without showing your whole company. Secure the clearing so travelers can reach Riverbend.'},
    riverbend:{name:'Hold Riverbend', x:56.0, y:48.6, index:2, terrain:'Fortified town', blurb:'The garrison looks to you. Hold the wall if you can; the inner keep is what matters. A lost town does not end your captain’s story.'},
    frostcrag:{name:'Frostcrag Pass', x:49.8, y:18.4, index:3, terrain:'Snowy ridge', blurb:'A narrow snow road leads to the outer gate of Frostcrag.'},
    ashenford:{name:'Ashenford Canyon', x:74.3, y:79.3, index:3, terrain:'Sandstone canyon', blurb:'The stone span is the road into the canyon. Its far landing leads to a ruined courtyard.'},
    ironpeak:{name:'Ironpeak Citadel', x:36.4, y:16.5, index:4, terrain:'Future chapter', blurb:'Ironpeak watches the northern passes. The citadel is charted here but not playable in Chapter I.'},
    halcyon:{name:'Port Halcyon', x:84.2, y:20.6, index:4, terrain:'Future chapter', blurb:'The port is a future staging ground for the Houses. It is not playable in Chapter I.'},
    sunscar:{name:'Sunscar Bastion', x:92.6, y:60.0, index:4, terrain:'Future chapter', blurb:'The canyon road leads here. The bastion will open in a later chapter.'}
  });
  const routes = [
    ['gate','millbrook'],['gate','oakenshield'],['millbrook','riverbend'],
    ['oakenshield','riverbend'],['riverbend','frostcrag'],['riverbend','ashenford']
  ];
  const plans = Object.freeze({
    scout:{label:'Scout ahead', stance:'cautious', cost:0, text:'Launch frontier battles with cautious standing orders. Keep your supplies for the next road.'},
    supply:{label:'Issue extra rations', stance:'aggressive', cost:1, text:'Spend 1 supply to launch frontier battles in aggressive posture. The company won’t wait as long to press.'}
  });
  function frontierOrders(map){
    const fields=globalThis.CampaignBattleMaps??(typeof module==='object'&&module.exports?require('../campaign-field/maps.js'):null);
    return fields?.[map]?.orders??'';
  }
  const audiences = {
    1:{id:'the-approach',speaker:'Mara of Greenwatch',mark:'✚',seat:'Gate Ward · First audience',
      quote:'My name is Mara. The ferrymen would guide us if we ask today. Or Lord Vane can lend a pike file under his charter. Tell me which one to bring; there’s room to pay for one.',
      model:'Value of information',lesson:'Spend for information when the missing fact could change your move. If the problem is already known, an extra person and more time may be worth more than another report.',
      forecasts:[['information','Knowing where to commit'],['time','Having enough time to hold']],
      options:[
        {id:'guides',label:'Hire the local guides',effect:'Open with the approach chart and extend your scouts’ sight into cover. Solid obstacles still block sight.',line:'Mara sends ferrymen and woodcutters ahead.',delta:{silver:-2,supply:0,renown:0}},
        {id:'charter',label:'Sign Vane’s muster charter',effect:'Start with one extra pikeman and 18 more seconds before rival relief.',line:'Vane’s pike musters under your banner. His retainer buys time, not victory.',delta:{silver:3,supply:-1,renown:0}}]},
    2:{id:'the-siege',speaker:'Castellan Roderic',mark:'♜',seat:'Riverbend · Emergency council',
      quote:'The roads are closing. Give the gunners our stores, or let me call neighboring banners. The gunners can make the wall stronger; the banners can shorten the siege.',
      model:'Value of information',lesson:'Before choosing what to buy, ask which report would change your order. A report about the gate matters if it changes whether you need more ammunition or earlier relief.',
      forecasts:[['resources','Ammunition will matter more'],['time','The relief clock will matter more']],
      options:[
        {id:'stores',label:'Release the reserve stores',effect:'Court Bows get 24 more arrows and the red ballista gets 2 more bolts. Normal relief at 70 seconds.',line:'The castellan breaks the storehouse seals for the garrison.',delta:{silver:0,supply:-1,renown:0}},
        {id:'rally',label:'Call the nearby banners',effect:'Relief arrives at 62 seconds instead of 70. The garrison keeps its normal ammunition.',line:'Roderic sends word to the neighboring banners; the company’s promise earns one renown.',delta:{silver:0,supply:0,renown:1}}]},
    3:{id:'the-frontier',speaker:'Captain Oswin of Reedmark',mark:'◆',seat:'Riverbend · Last light',
      quote:'I can pay guides to show us the ground or hire a pike file to help hold it. Tell me what the company needs before we move.',
      model:'Value of information',lesson:'On an unfamiliar road, information can change what you send and where. On a road you already understand, spend on troops or time instead of buying the same answer twice.',
      forecasts:[['information','The route and visibility will do more'],['time','A larger line and more time will do more']],
      options:[
        {id:'guides',label:'Pay the frontier guides',effect:'Open with the approach chart and extend scouts’ sight into cover. Preserve campaign supplies.',line:'Oswin hires local pathfinders; the houses recognize the captain’s trust in locals.',delta:{silver:-3,supply:0,renown:1}},
        {id:'charter',label:'Provision the hired pike',effect:'Start with one extra pikeman and 18 more seconds before rival relief. Take an advance on the fee.',line:'The charter advances your silver, but the hired file takes provisions for the march.',delta:{silver:4,supply:-1,renown:0}}]}
  };
  function siegeAftermath(record){
    if(record.outcome==='won')return record.objectives?.marketCaptured
      ?'The keep held. The market fell during the siege, and its stalls need rebuilding.'
      :record.objectives?.marketCaptured===false?'The keep and market held.':'The keep held.';
    if(record.objectives?.keepCaptured)return 'The keep fell. The survivors withdrew with what provisions they could carry.';
    if(record.objectives?.marketCaptured)return 'The market fell and the defense ended before relief. The keep was still standing when the defense ended.';
    return 'The defense ended before relief. The keep was still standing.';
  }
  function frontierAftermath(map,won,objectives={}){
    if(map==='frostcrag')return won
      ?'The company secured the Gate approach. The snow road is open for passage.'
      :'The Gate approach was never secured. The snow road remains contested.';
    if(map==='ashenford')return won
      ?'The company held the Bridge landing and the Ruined courtyard. The canyon road is open for passage.'
      :objectives.stages>=1?'The company secured the Bridge landing, but the Ruined courtyard never held. The canyon road remains contested.'
      :'The company never secured the Bridge landing. The canyon road remains contested.';
    return '';
  }
  function ledgerBrief(s){
    if(!s)return null;
    const receipt=s.records?.find(r=>r.map==='millbrook');
    const ledger=s.pending?.map==='millbrook'?s.pending.contract?.ledger:receipt?!!receipt.elaraLedger:s.elaraBid?.status==='won';
    return ledger?{name:'Elara’s ledger escort',goal:'Keep two infantry with Hal. Get him and the sealed tax ledger across to the far bank.'}:null;
  }
  function audience(s){
    const a=audiences[s.stage];if(!a)return null;
    let context='', quote=a.quote, options=a.options;
    const prev=s.records.at(-1);
    if(s.stage===2&&prev){
      if(prev.elaraLedger){
        context=siegeLetter(prev)[0];
      }else if(prev.map==='millbrook'&&prev.contract){
        const delivered=prev.outcome==='won'&&prev.contract.pct===100;
        quote=delivered?'Iona sent the grain on. I don’t have to use your company’s supplies to open the reserve stores. Or I can call for relief now.':
          prev.contract.partial?'Iona says you earned the installment. I won’t argue with her. But the grain didn’t reach us. If we open the reserve stores, we’ll need a share of your supplies.':
          'The grain didn’t reach us. We can still hold, but opening the reserve stores means using your company’s supplies.';
        if(delivered)options=options.map(o=>o.id==='stores'?{...o,line:'The Millbrook grain covered the cost of releasing the reserve stores.',delta:{...o.delta,supply:0}}:o);
      }else context=prev.outcome==='won'?'The approach is secure. No grain delivery was recorded on this road.':'The approach failed. You can still hold Riverbend, but no supplies came from the road.';
    }
    if(s.stage===2&&prev){
      const letter=siegeLetter(prev);
      context=context||letter[0];
      if(prev.contract){quote='The ram is on the road. Hold the inner keep until relief. '+quote;}
      else quote='The ram is on the road, and there are families in the market. Hold the inner keep until relief. We can open the reserve stores for the gunners or ask the neighboring banners to come sooner.';
    }
    if(s.stage===3&&prev){
      context=siegeAftermath(prev)+' '+(prev.outcome==='won'
        ?'I need one road open to bring the next supply carts to Riverbend.'
        :'I need one road open to get the company and the families on the road clear of the siege.');
    }
    return {...a,context,quote,options};
  }
  function choiceFor(s,id=s.decision){return audience(s)?.options.find(o=>o.id===id)??null;}
  function canChoose(s,id){
    const choice=choiceFor(s,id);if(!choice||s.pending)return false;
    const ration=s.stage!==2?plans[s.plan].cost:0;
    return s.silver+choice.delta.silver>=0&&s.supply+choice.delta.supply>=ration;
  }
  function decide(s,id){
    return canChoose(s,id)?{...s,decision:id}:s;
  }
  function predict(s,id){
    return !s.pending&&(id===''||audiences[s.stage]?.forecasts.some(([key])=>key===id))?{...s,forecast:id||null}:s;
  }
  const prologue = Object.freeze([
    {speaker:'Rook', portrait:'camp/portraits/rook.webp', line:'The factor’s waiting up at the castle. Want me to bring the company into town?', action:'Hear Rowan’s plan'},
    {speaker:'Captain Rowan', portrait:'succession/portraits/rowan.webp', line:'Leave them by the fire. I’m going up to ask for work, not move us in. If she signs, we open the grain road and earn enough to see our own company through winter. No asking my family for a purse.', action:'Hear what’s at stake'},
    {speaker:'Rook', portrait:'camp/portraits/rook.webp', line:'Good. I’ve just got the cook to stop calling this a ditch. Come back here when you’ve heard her terms. We’ll see who’s fit to march.', action:'Meet Lady Iona'}
  ]);
  function prologueView(s){
    if(s.stage!==0||s.interview?.signed||s.interview?.answers?.length)return null;
    const at=s.prologueAt??0;
    return prologue[at]?{...prologue[at],at}:null;
  }
  function advancePrologue(s,at){
    return prologueView(s)?.at===at&&Number.isInteger(at)?{...s,prologueAt:at+1}:s;
  }
  const promiseTypes = {'safe-passage':'people_first',delivery:'cargo_first'};
  const walkAway = {id:'walk-away',label:'Refuse Iona’s commission',tag:'Decline the commission',effect:'No signing resources or promise. Opens Sable’s overflow route into Chapter II.',
    reply:'I won’t put our names on your manifest. Find another company for the grain road.'};
  const interview = Object.freeze({
    patron:'Lady Iona of Reedmark', captain:'Captain Rowan',
    setting:'Gate Ward · The hiring room',
    greeting:'Put the sword by the door, Captain. I keep Riverbend’s grain accounts. The millers have shut Millbrook since the toll collector took their flour. He says the Crown sent him. I’ve seen no warrant.',
    questions:[
      {id:'company',label:'Your company',setup:'Elara can pay you to move her ledger. I’m hiring you to get a road open for the grain. I have stores and a chest of silver. I’m not opening both.',prompt:'Do you need provisions for your local hands, or a silver advance to pay your veterans?',
        options:[
          {id:'neighbors',label:'Back the local hands',reply:'The ferrymen and woodcutters know this road. I’ll pay their households out of my purse. Can you put provisions on the wagon?',
            answer:'Set aside a silver from your purse for those households. I’ll open the river granary for a supply wagon. Put their names in the book yourself.',delta:{silver:-1,supply:1,renown:0}},
          {id:'veterans',label:'Take an advance for the veterans',reply:'My veterans know their work. I can feed them from our stores. What I need from you is enough silver to keep their wages current.',
            answer:'Three silver in advance, then. Feed them from your own train. I’ve seen paid blades leave when the pay stopped.',delta:{silver:3,supply:-1,renown:0}}
        ]},
      {id:'principles',label:'Your word',prompt:'Now suppose the wagon stops and your people start coming back hurt. The reeve will ask why the grain isn’t here. Your company will ask a different question. Which promise do you want me to put on the manifest?',
        options:[
          {id:'safe-passage',label:'Bring my people home',tag:'People First',effect:'Records your promise to put your people first. No silver or renown for making it.',reply:'I won’t spend my people to save a cargo that’s already lost. We bring the wounded back first, then tell you why the line moved.',
            answer:'Your wounded come first. I can write that down. What I can’t write is that the grain arrived when it didn’t.',delta:{silver:0,supply:0,renown:0}},
          {id:'delivery',label:'Deliver what you paid for',tag:'Cargo First',effect:'Records your promise to put delivery first. No silver or renown for making it.',reply:'If I put my name on your manifest, the grain reaches your yard, even if my company takes the hit to get it there.',
            answer:'The grain goes on my tally when it reaches my yard. Your word goes on the manifest now.',delta:{silver:0,supply:0,renown:0}}
        ]}
    ]
  });
  function openingView(s){
    if(s.stage!==0||s.interview?.signed)return null;
    const answers=s.interview?.answers??[];
    const replies=answers.map((id,i)=>interview.questions[i]?.options.find(o=>o.id===id)).filter(Boolean);
    const complete=replies.length===interview.questions.length;
    const delta=replies.reduce((a,r)=>({silver:a.silver+r.delta.silver,supply:a.supply+r.delta.supply,renown:a.renown+r.delta.renown}),{silver:0,supply:0,renown:0});
    const close=(replies[0]?.id==='neighbors'?'I’ll release the stores when you sign.':'Your advance waits under seal at the gate.')+
      (replies[1]?.id==='safe-passage'?' I’ll see that the wards hear the terms.':' The reeve will expect your first report from the road.');
    const question=interview.questions[replies.length]??null;
    return {...interview,replies,delta,complete,question:question?.id==='principles'?{...question,options:[...question.options,walkAway]}:question,close,walkAway};
  }
  function answerOpening(s,step,id){
    const view=openingView(s);
    if(!view?.question||view.question.id!==step||!view.question.options.some(o=>o.id===id))return s;
    if(id===walkAway.id)return declineOpening(s);
    return {...s,interview:{answers:[...(s.interview?.answers??[]),id],signed:false}};
  }
  function signOpening(s){
    const view=openingView(s);if(!view?.complete)return s;
    const d=view.delta;
    return {...s,stage:1,silver:s.silver+d.silver,supply:s.supply+d.supply,renown:s.renown+d.renown,
      promise_type:promiseTypes[view.replies[1].id],contract_taken:true,interview:{answers:view.replies.map(r=>r.id),signed:true}};
  }
  function declineOpening(s){
    const view=openingView(s);
    if(!view||(view.question?.id!=='principles'&&!view.complete))return s;
    return {...s,stage:1,contract_taken:false,promise_type:null,interview:{answers:view.replies.map(r=>r.id),signed:false}};
  }
  function readingInterview(s){
    const raw=s.interview;
    if(!raw||!Array.isArray(raw.answers))return null;
    const answers=[];
    for(const [i,id] of raw.answers.entries()){
      if(!interview.questions[i]?.options.some(o=>o.id===id))break;
      answers.push(id);
    }
    return {answers,signed:s.stage>0&&answers.length===interview.questions.length&&raw.signed===true};
  }
  const num = n=>Number.isSafeInteger(n)&&n>=0;
  const validId = id=>typeof id==='string'&&/^[a-zA-Z0-9-]{16,64}$/.test(id);
  const fresh = ()=>({version:1,stage:0,plan:'scout',decision:null,forecast:null,millbrook:null,silver:12,supply:3,renown:0,pending:null,records:[],interview:null,prologueAt:0});
  const valid = s=>s&&s.version===1&&num(s.stage)&&s.stage<=4&&Object.hasOwn(plans,s.plan)&&
    num(s.silver)&&num(s.supply)&&num(s.renown)&&Array.isArray(s.records)&&s.records.length===Math.max(0,s.stage-1)&&
    s.records.every((r,i)=>validId(r?.runId)&&levels[i+1]?.includes(r.map)&&['won','lost'].includes(r.outcome))&&
    new Set(s.records.map(r=>r.runId)).size===s.records.length&&(!s.pending||validId(s.pending.runId)&&levels[s.stage]?.includes(s.pending.map)&&
      ['cautious','aggressive'].includes(s.pending.stance)&&!s.records.some(r=>r.runId===s.pending.runId));
  const read = val=>{try{
    const s=JSON.parse(val);if(!valid(s))return fresh();
    return {...s,prologueAt:num(s.prologueAt)&&s.prologueAt<=prologue.length?s.prologueAt:0,decision:choiceFor(s)?.id??null,forecast:audiences[s.stage]?.forecasts.some(([k])=>k===s.forecast)?s.forecast:null,interview:readingInterview(s),millbrook:s.millbrook?M.read(s.millbrook):null};
  }catch{return fresh();}};
  const status = (s,id)=>{
    const site=sites[id];if(!site)return 'unknown';
    if(site.index===4)return 'future';
    if(id==='gate'&&s.stage>0)return 'complete';
    const r=s.records.find(v=>v.map===id);
    if(r)return r.outcome;
    if(s.pending?.map===id)return 'in-progress';
    if(s.stage===site.index)return s.pending?'waiting':'open';
    return site.index<s.stage?'bypassed':'locked';
  };
  function muster(s){return s.stage===0?{...s,stage:1}:s;}
  function prepare(s,plan){
    if(!Object.hasOwn(plans,plan)||s.pending||s.stage<1||s.stage>3||plans[plan].cost>s.supply)return s;
    const next={...s,plan};
    return next.decision&&!canChoose(next,next.decision)?s:next;
  }
  function launch(s,map,runId){
    if(s.road?.contract==='declined'||(map==='millbrook'&&s.road?.millbrookDeclined)||!levels[s.stage]?.includes(map)||map==='gate'||s.pending||!validId(runId)||s.records.some(x=>x.runId===runId))return null;
    const p=plans[s.plan], frontier=map!=='riverbend', cost=frontier?p.cost:0;
    // Legacy callers with no decision get the first affordable choice. The live
    // hub requires the captain to select a reply before continuing.
    const choice=choiceFor(s)??audience(s)?.options.find(o=>canChoose(s,o.id));
    if(!choice||!canChoose(s,choice.id))return null;
    const delta={...choice.delta,supply:choice.delta.supply-cost};
    const prep=choice.id;
    return {...s,decision:prep,silver:s.silver+delta.silver,supply:s.supply+delta.supply,renown:s.renown+delta.renown,
      pending:{map,runId,stance:frontier?p.stance:'cautious',spent:cost,prep,forecast:s.forecast,delta}};
  }
  function launchMillbrook(s,runId,company){
    if(s.road?.contract==='declined'||s.road?.millbrookDeclined||!validId(runId)||s.records.some(x=>x.runId===runId))return null;
    const deal=M.plan(s,company);if(!deal)return null;
    return {...s,pending:{map:'millbrook',runId,stance:'cautious',spent:0,delta:{silver:0,supply:0,renown:0},prep:deal.prep,contract:deal}};
  }
  function gameUrl(p) {
    if(!p||!validId(p.runId)||!Object.hasOwn(sites,p.map)||!['cautious','aggressive'].includes(p.stance))return '';
    if(p.map==='riverbend')return '../Break-the-Line-Hold-Riverbend.html?campaignRun='+encodeURIComponent(p.runId);
    if(!['millbrook','oakenshield','frostcrag','ashenford'].includes(p.map))return '';
    const query=new URLSearchParams({map:p.map,run:p.runId,stance:p.stance});
    if(['guides','charter'].includes(p.prep))query.set('prep',p.prep);
    return '../campaign-field/index.html?'+query;
  }
  function withdraw(s){
    if(!s.pending)return s;
    const d=s.pending.delta??{silver:0,supply:-(s.pending.spent||0),renown:0};
    return {...s,silver:s.silver-d.silver,supply:s.supply-d.supply,renown:s.renown-d.renown,pending:null};
  }
  const hasTrue = (o,k)=>o?.[k]===true;
  function lessonResult(s,r,objectives){
    const audience=audiences[s.stage], reply=choiceFor(s,s.pending.prep);
    if(!audience||!reply)return null;
    const forecast=audience.forecasts.find(([k])=>k===s.pending.forecast)?.[1]??'';
    const elapsed=Math.round(r.elapsedSeconds);
    let evidence, reflection;
    if(r.map==='riverbend'){
      const gates=(objectives.outerGateBreached?'The outer gate was breached.':'The outer gate stayed intact.');
      const actual=(objectives.keepCaptured?'The keep fell.':objectives.marketCaptured?'The market fell, but the keep was not captured.':'Neither the market nor the keep was captured.');
      const reason=typeof r.reason==='string'&&r.reason.trim()?' Ended by '+r.reason.trim().replace(/[.!?]+$/,'')+'.':'';
      evidence='Battle report: '+elapsed+' seconds. '+gates+' '+actual+reason;
      reflection=reply.id==='stores'?'Did additional ammunition address the pressure you actually faced, or would a shorter defense have helped more?':
        elapsed>=61&&elapsed<70&&r.outcome==='won'&&r.reason==='relief arrives'?'You finished inside the early-relief window. Where would you have held out for eight more seconds without the banners?':'What would you have wanted more at the moment the siege turned: extra shots or less time to hold?';
    }else{
      const final=typeof r.reason==='string'&&r.reason.trim()?r.reason.trim().replace(/[.!?]+$/,'')+'.':'No specific objective event was logged.';
      const field=r.objectives;
      const measured=field&&Number.isFinite(field.bestHoldSeconds)&&field.bestHoldSeconds>=0&&typeof field.lastObjective==='string'?
        ' Best hold at '+field.lastObjective.slice(0,65)+': '+Math.round(field.bestHoldSeconds)+' seconds.':'';
      const losses=r.companyAftermath?' Severe injuries: '+r.companyAftermath.wounded+'. Company fallen: '+r.companyAftermath.fallen+'.':Number.isSafeInteger(r.casualties?.company)&&r.casualties.company>=0?' Company fallen: '+r.casualties.company+'.':'';
      evidence='Battle report: '+elapsed+' seconds. '+final+measured+losses;
      reflection=reply.id==='guides'?'What did the guides let you learn that changed your order? If you kept the original order, was more information really the bottleneck?':
        'Did the battle turn before the extra time mattered? Name the order you could have changed if you had chosen information instead.';
    }
    return {id:audience.id,model:audience.model,choice:reply.id,label:reply.label,line:reply.line,
      delta:s.pending.delta??reply.delta,forecast,evidence,reflection};
  }
const shotEngine=()=>globalThis.RiverShot||(typeof module==='object'&&module.exports?require('./call-your-shot'):null);
  function accept(s,r) {
    if(!r||!s.pending||!validId(r.runId)||r.runId!==s.pending.runId||r.map!==s.pending.map||
      !['won','lost'].includes(r.outcome)||!Number.isFinite(r.elapsedSeconds)||r.elapsedSeconds<0||
      s.records.some(v=>v.runId===r.runId))return null;
    const shot=shotEngine()?.compare(s.pending.travel,r);
    if(s.pending.contract?.ledger){
      const ledger=globalThis.RiverBriar?.ledgerResult(s,r);if(!ledger)return null;
      const road=(globalThis.RiverRoad?.afterBattle(s,r)??s.road);
      const parley=r.objectives.roadParley;
      const lawful={...road,...(parley?.opponent==='venn'&&parley.reply==='spared'&&parley.leaderAlive?{vennSpared:true}:{})};
      const record={runId:r.runId,map:r.map,outcome:r.outcome,elapsedSeconds:r.elapsedSeconds,reason:r.reason,objectives:{roadParley:parley},elaraLedger:ledger,lesson:null,shot,silver:ledger.pay,renown:0,supply:0,description:ledger.copy};
      return {...s,stage:2,pending:null,decision:null,forecast:null,plan:'scout',elaraLedger:ledger,silver:s.silver+ledger.pay,road:lawful,records:[...s.records,record]};
    }
    const won=r.outcome==='won',isSiege=r.map==='riverbend';
    const outer=hasTrue(r.objectives,'outerGateBreached'),market=hasTrue(r.objectives,'marketCaptured'),keep=hasTrue(r.objectives,'keepCaptured');
    const deal=r.map==='millbrook'&&s.pending.contract?M.settle(s.pending.contract,r):null;
    if(s.pending.contract&&(r.objectives?.mode!=='escort'||!Number.isSafeInteger(r.objectives.wagonPercent)||r.objectives.wagonPercent<0||r.objectives.wagonPercent>100||(won&&r.objectives.wagonPercent!==100)))return null;
    const renown=deal?deal.renown:won?(isSiege?3:2):0;
    const silver=deal?deal.silver:won?(isSiege?20:15):6;
    const supply=deal?deal.supply:won&&!market?1:0;
    const pull=r.objectives?.roadParley, early=['millbrook','oakenshield'].includes(r.map);
    const roadParley=early&&pull?.opponent===(r.map==='millbrook'?'venn':'road-levy')&&['spared','disarmed','guarded','pressed'].includes(pull.reply)&&
      Number.isSafeInteger(pull.survivors)&&pull.survivors>=1&&pull.survivors<=8&&typeof pull.leaderAlive==='boolean'?{reply:pull.reply,survivors:pull.survivors,opponent:pull.opponent,leaderAlive:pull.leaderAlive}:null;
    const departure=roadParley?({spared:' Rowan granted safe passage.',disarmed:' The patrol left without its supplies.',guarded:' Rowan held the road while the patrol withdrew.',pressed:' Rowan refused terms and the fight continued.'})[roadParley.reply]:'';
    const battleRoad=(globalThis.RiverRoad||(typeof module==='object'&&typeof require==='function'?require('./road-ledger.js'):null))?.afterBattle(s,r)??s.road;
    const road=roadParley?{...battleRoad,
      ...(roadParley.reply==='guarded'?{}:{['ch1_parley_'+roadParley.reply]:true}),
      ...(roadParley.reply==='spared'&&roadParley.opponent==='venn'&&roadParley.leaderAlive?{vennSpared:true}:{}),
      ...(roadParley.reply==='pressed'&&roadParley.opponent==='venn'?{vennPressed:true}:{}),
      ...(roadParley.reply==='pressed'?{heat:Math.min(10,(s.road?.heat??2)+2)}:{})
    }:battleRoad;
    const isFrontier=s.stage===3;
    const objectives=isSiege?{outerGateBreached:outer,marketCaptured:market,keepCaptured:keep}:roadParley?{roadParley}:{};
    if(isFrontier){
      for(const [key,value] of Object.entries(r.objectives??{})){
        if(['stages','total','bestHoldSeconds'].includes(key)&&Number.isFinite(value)&&value>=0)objectives[key]=value;
        if(key==='lastObjective'&&typeof value==='string')objectives[key]=value.slice(0,65);
      }
    }
    const description=deal?deal.result+departure:isSiege?siegeAftermath({outcome:r.outcome,objectives}):isFrontier?
      frontierAftermath(r.map,won,objectives):
      (won?'The road is yours. The company collects its full fee and replenishes a supply.':'The company retreats in order. The Houses pay a smaller fee, and the march continues.');
    const record={runId:r.runId,map:r.map,outcome:r.outcome,elapsedSeconds:r.elapsedSeconds,reason:typeof r.reason==='string'?r.reason.slice(0,140):'',
      objectives,shot, ...(deal?{contract:{...deal,...s.pending.contract,aftermath:r.companyAftermath??null}}:{}), lesson:deal?null:lessonResult(s,r,objectives),silver,renown,supply:supply+(roadParley?.reply==='disarmed'?1:0),description:deal?description:description+departure};
    return {...s,...(road?{road}:{}),stage:s.stage+1,plan:'scout',decision:null,forecast:null,silver:s.silver+silver,supply:s.supply+record.supply,renown:s.renown+renown,
      pending:null,millbrook:deal?{...M.read(s.millbrook),step:'debrief',after:deal}:s.millbrook,records:[...s.records,record]};
  }
  // Keep handoff keyed to the filed road receipt, not to map focus or a visit.
  function handoff(s){
    const road=s.records[0];
    if(s.stage!==2||!road||!['millbrook','oakenshield'].includes(road.map))return null;
    const h=s.siegeHandoff, saved=h?.runId===road.runId&&[1,2,3,4].includes(h.step)&&num(h.day)&&h.day>=1;
    return {road,step:saved?h.step:0,day:saved?h.day:null};
  }
  function advanceHandoff(s,step,day){
    const h=handoff(s);
    if(!h||s.pending||step!==h.step||h.step===4||!num(day)||day<1)return s;
    return {...s,siegeHandoff:{runId:h.road.runId,step:step+1,day:step===1||step===2?Math.max(day,h.day)+1:day},
      ...(step===0&&h.road.map==='millbrook'&&s.millbrook?{millbrook:{...s.millbrook,afterRead:true}}:{})};
  }
  function siegeLetter(record){
    const cargo=record.map==='oakenshield'
      ? (record.outcome==='won'?'Your dispatch says the Oakenshield road is open. That gives us a way to bring food in, not a wagon already in the yard.':'Your dispatch says the Oakenshield road is still contested. We cannot count on supplies from it.')
      : record.elaraLedger?({intact:'Elara has Hal’s sealed ledger.',damaged:'Elara has the chest, but she cannot certify the ledger.',lost:'Elara’s ledger never reached the far bank.'}[record.elaraLedger.outcome]??'The dispatch concerns Elara’s ledger.')+' The granary has no grain receipt from that escort.'
      : record.contract?.pct===100&&record.outcome==='won'
        ? 'Iona has counted the Millbrook grain into the yard. We can feed the people coming in.'
        : record.contract?.partial
          ? 'Iona paid for reaching the crossing checkpoint. She has no delivery to enter at this end.'
          : 'There is no confirmed grain delivery from Millbrook. What is in the yard has to last.';
    return [cargo,'My watch saw a ram on the road this morning. Families from the farms have taken shelter in the market. We need your company inside the gates before the ram gets here.','Come to the castle before we bar the gate. Hold the inner keep until relief arrives. I have two requests for the council: open the reserve stores, or ask the neighboring banners to come sooner. I need your answer here, not on a scrap carried back downriver.'];
  }
  function ending(s){
    if(s.stage!==4)return '';
    const last=s.records.at(-1);
    if(last.outcome==='lost')return 'The road through '+sites[last.map].name+' remains unfinished when the Houses call their council.';
    const hold=s.records.find(r=>r.map==='riverbend');
    return hold?.outcome==='won'?'The garrison held. The supply carts have a route to Riverbend. Carry the filed report to the Houses’ council.':
      'The survivors have a road out. Carry the filed report to the Houses’ council.';
  }
  return {SAVE,resultKey,levels,sites,routes,plans,fresh,read,status,muster,prologue,prologueView,advancePrologue,openingView,answerOpening,signOpening,declineOpening,interview,prepare,audience,choiceFor,canChoose,decide,predict,launch,launchMillbrook,gameUrl,withdraw,accept,handoff,advanceHandoff,siegeLetter,siegeAftermath,frontierAftermath,frontierOrders,ledgerBrief,ending};
});
