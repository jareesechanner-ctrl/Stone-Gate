/* Reusable illustrated location view: state in, campaign actions out. */
(function(g){
'use strict';
const W=g.RiverLocations;
if(!W)return;
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,fn,cls='loc-button')=>{const n=node('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;};
const link=(text,href)=>{const n=node('a',text,'loc-button');n.href=href;return n;};
const pointer=(p)=>p.role+(p.state==='wounded'?' · Severely injured':' · Ready')+(Number.isFinite(p.trust)?' · Trust '+p.trust:'');
const tone=['Principled','Pragmatic','Guarded','Sharp'];
// Optional dialogue reads place conditions, never files contracts, votes or evidence.
const dialogue={
 miller:['The miller sticks a floury finger under the lower tally. “This line’s for sacks someone put on a scale. That other line’s for men who like to make speeches.”',[
  ['Keep both lines. I want people to see the difference.','Then let them see it before they send somebody to collect. An empty bin doesn’t owe a toll.'],
  ['Who can confirm what was weighed in?','Ask whoever was on the scales that day, then compare what they say with Iona’s receipt. You don’t need another rumor from me.'],
  ['I’ll read the tally before I put my name to it.','Take your time. That makes one of you.'],
  ['How many sacks does it take to fill a speech?','Depends who’s making it. The reeve can stretch half a bag to supper.']]],
 yardkeeper:['The yardkeeper slips a stone off the empty weighing pan. “I can make it look like a sack arrived. Watch.” The needle jumps. “Now try to bake with it.”',[
  ['Then leave the bin empty on the tally.','I do. It’s a dangerous habit in a town that pays for full carts.'],
  ['What should I check before I count on those stores?','The yard receipt and the bin seal. If you only have the first one, you’ve got paper.'],
  ['I’ll leave this to Iona for now.','Fine. Tell her the stone gets heavier when somebody’s watching.'],
  ['Does the guild pay by the stone now?','If it did, Captain, the road would be a damn sight better kept.']]],

 bram:['Bram tests the stitching on an old saddle. “A strap usually tells you it’s going to go. It’s the rider who’s in a hurry.”',[
  ['Tell me who taught you to listen for it.','A saddle boy with two good ears and no title. He taught me more than the men who signed my pay.'],
  ['Show me the side that’ll give first.','The dry side. The wet one only looks worse.'],
  ['Keep the man’s name. I asked about the strap.','Fair. Names don’t hold a girth anyway.'],
  ['If you saw it going, why wait for me to ask?','I didn’t. I mended it. You came over to talk.']]],
 iona:['“I know how many sacks are missing, Captain. I’d like to know how many people plan to call a receipt a sack.”',[
  ['Tell me what you can stand behind in public.','What I weighed myself, and what the witnesses can answer for. Anything else stays in pencil.'],
  ['What can we check before we spend another day on this?','The tally at the landing. Ask for the mark on the original wood, not a copy of the receipt.'],
  ['Leave my name off it until you know.','Happy to. I leave a great many names off things people haven’t done.'],
  ['Then strike out the receipts from men who can’t count.','I’ll strike out what I can disprove. If you want the rest removed, bring me something better than wit.']]],
 hal:['Hal presses his thumb against a blot of wax. “You can put a seal on paper you haven’t read. I don’t recommend it.”',[
  ['Keep the original. We may need to show it later.','Then keep a space in the dry chest. The wax means nothing once it peels.'],
  ['Who can tell us when the seal went on?','The clerk at the old desk. Not the man who carried it here.'],
  ['Leave my name off the copy for now.','The copy, yes. I won’t scrape it off the original.'],
  ['Funny how much power a lump of wax has.','Only until somebody has to explain whose thumb put it there.']]],
 sable:['“I paid the smith before the rain,” Sable says. “Now everybody wants a nail.”',[
  ['Did you leave enough for the man behind you?','I paid for one set of shoes. Your mule can stop looking at me like that.'],
  ['What did you see that told you to pay early?','Three wagons taking the same road. Their drivers will remember the smith after they remember the mud.'],
  ['Keep your rates, Sable. I was asking about the weather.','The sky can’t tell you what the smith charges when it rains. Ask him.'],
  ['How much do you charge to look pleased with yourself?','Less than the smith will charge you in an hour.']]],
 clerk:['“I can tell you what I saw at the tollhouse. I can’t tell you what was said in a room I never entered.”',[
  ['Tell it in your own words. I won’t fill in the gaps.','There were riders on the road. My account ends there.'],
  ['Which detail could another person check?','The date on the toll board. Start with that.'],
  ['Leave the name out if you’re not sure.','I was going to. That’s the part people keep asking me to change.'],
  ['Are you waiting for a better offer before you remember?','If I could sell you certainty, I’d have retired by now.']]],
 warden:['“I keep the landing, Captain. The boat still belongs to the family that paid for it.”',[
  ['Then I will ask them before I count it in our plans.','Good. I can tell you when he’s here, not what he’ll say.'],
  ['Is the delay the boat or the landing?','The landing. When the water’s up, there’s only room to tie off once.'],
  ['We can leave the boat out of it. Where does the ridge go?','Up past the ash. It costs time, and the river won’t owe you any.'],
  ['Does everyone have to ask this many people for a crossing?','The ones who want to come back do.']]],
 venn:['“A clasp tells you whose coat I wear. That doesn’t make every order mine to explain.”',[
  ['Then show me whose name is on it.','I’ll speak for what I was told. If you want a name in ink, ask for the writ.'],
  ['Who can check the requisition without sending us in a circle?','The factor. Her roll and mine are not the same book.'],
  ['I’ll hear the order when you can show it.','Then we wait for the clerk, Captain.'],
  ['That’s a lot of coat for such a small answer.','Small answers are the only ones I’m authorized to give.']]],
 cael:['“There’s always someone in that room who thinks the road stays open because he said so.”',[
  ['The people who hold it should get to speak first.','You’ll find we agree on that, right up until their names are read.'],
  ['Tell me what you can actually keep open.','I can answer for the ground I hold. Don’t make me answer for a ledger I haven’t seen.'],
  ['I’ll hear the terms where the others can hear them.','Sunlight suits me fine. Bring the people you mean to answer to.'],
  ['You’re talking about yourself, then.','Sometimes. It’s why I’d rather ask the people on the bridge.']]]
};
const residentFace={miller:'miller',yardkeeper:'seller',hal:'clerk',clerk:'clerk',warden:'ferrymaster',venn:'watch',bram:'driver'};
// Art-only residents, anchored by their feet to actual ground in the local plate.
// Named/story occupants still come exclusively from W.occupants.
const street={
 gate:[['seller',31,77,15],['driver',59,71,12],['watch',73,66,10]],
 riverbend:[['seller',28,78,14],['driver',52,75,15],['miller',64,65,12]],
 millbrook_town:[['miller',47,73,19],['seller',56,70,17]],
 oakenshield_town:[['driver',41,76,16],['seller',64,73,14]],
 lower_bend_town:[['ferrymaster',53,74,16],['seller',33,82,17]],
 crossing_town:[['seller',39,75,20],['clerk',68,69,16]],
 frostcrag:[['watch',44,72,16],['driver',63,74,17]],
 ashenford:[['seller',30,72,17],['driver',58,71,16]],
 ironpeak:[['watch',49,73,14],['seller',60,74,16]],
 halcyon:[['driver',38,78,16],['ferrymaster',63,76,15]],
 sunscar:[['seller',32,76,18],['watch',61,76,14]],
 gate_castle:[['watch',58,72,16],['driver',33,79,17]],
 riverbend_castle:[['watch',63,74,16],['driver',43,86,18]],
 ironpeak_castle:[['watch',59,76,13]],
 sunscar_castle:[['watch',48,72,14]],
 training:[['driver',30,70,17],['watch',59,69,14]],
 lower_bend_ferry:[['ferrymaster',55,70,15]],
 the_crossing:[['watch',34,71,12],['clerk',69,67,12]],
 millbrook:[['driver',33,71,12],['miller',72,73,15]]
};
const residentPath=id=>'../assets/locations/residents/'+id+'.webp';
function portraitFor(person){
 if(!person)return null;
 let url;
 if(person.visitor&&person.portrait)url='../succession/portraits/'+person.portrait+'.webp';
 else if(person.portrait)url=person.portrait;
 else if(residentFace[person.id])url=residentPath(residentFace[person.id]);
 if(!url)return null;
 const face=node('img',null,'portrait');face.src=url;face.alt='';face.decoding='async';
 if(url.includes('/residents/'))face.classList.add('portrait-cutout');
 return face;
}
// Small, place-specific interactions. They compare real records; only the existing
// campaign pages can commit contracts, evidence, readiness, or money.
const local={
 muster:{title:'Check the muster roll',lead:'The clerk has left the roll open to the company’s page.',
  tabs:[['Fit for duty',x=>x.people.filter(p=>p.state==='ready').length+' ready to be considered for the next muster. A place on the roll is not a deployment order.'],
   ['Still on the mend',x=>x.people.filter(p=>p.state==='wounded').length+' wounded on the roll. Treatment returns them to duty without erasing an injury streak.']],next:'roster',nextLabel:'Open the company roster'},
 mill:{title:'Match the miller’s tally',lead:'The miller ruled separate columns for flour promised and flour weighed.',
  tabs:[['The contract',x=>x.road.contract==='declined'?'No Riverbend commission was signed in Rowan’s name.':'The commitment and the weighing were recorded separately. Read the manifest before treating one as the other.'],
   ['The weighing',x=>x.delivery==='delivered'?'A full wagon was delivered.':x.road.approach?.delivery==='partial'||x.one?.records?.find(r=>r.map==='millbrook')?.contract?.partial?'An installment was paid. No full load was weighed in.':'No full delivery is filed.']],next:'ledger',nextLabel:'Compare the filed receipt'},
 statement:{title:'Examine the toll-clerk’s account',lead:'Read the person’s account separately from the claim about who sent the riders.',
  tabs:[['What was seen',x=>({present:'The clerk described riders at Oakenshield.',disclosed:'The clerk described riders and also disclosed taking guild silver.',dismissed:'Rowan set the account aside. It is not in the active testimony.'}[x.road.witness]??'There is no toll-clerk statement on the record yet.')],
   ['What remains unknown',()=> 'Neither a scorched stone nor a rider’s clasp identifies who authorized the levy.']],next:'roadWitness',nextLabel:'Check the available witness decision'},
 granary:{title:'Check the reserve bins',lead:'Two bins have seals. Only one is for stock the yard has actually received.',
  tabs:[['Riverbend’s grain',x=>x.road.contract==='declined'?'Sable’s commission was separate; Rowan’s company cannot claim its grain.':x.delivery==='delivered'?'Iona’s receipt confirms delivery. That is why the reserve stores can be released without your company’s supplies.':'No full delivery is on Rowan’s receipt. Don’t plan on a free release of the stores.'],
   ['The later consignment',x=>x.road.laterDelivery==='diverted'?'The later flour was diverted and filed undelivered; this does not change the first receipt.':'No diversion is filed for the later consignment.']],next:'ledger',nextLabel:'Inspect the ledger'},
 pass:{title:'Read the pass warden’s board',lead:'There are two columns: reports from the ridge and forecasts from the wayhouse.',
  tabs:[['Last filed report',x=>{const p=x.one?.records?.find(r=>r.map==='frostcrag');return p?p.outcome==='won'?'The last company report says the pass was secured.':'The last company report does not say the pass was secured.':'No report from Rowan’s company is filed.';}],
   ['Before committing',()=> 'The forecast is not a filed result. Check the actual campaign briefing before planning around the ridge.']],next:'frostcrag',nextLabel:'Read the Frostcrag briefing'},
 dispatch:{title:'Compare the dispatch docket',lead:'The inn keeps one space for what was found and one for what came back.',
  tabs:[['Last handwriting',x=>{const d=[...(x.two?.records??[]),...(x.three?.records??[])].findLast(r=>r.map==='ashenford');return d?.dispatchExtracted===true?'The final dispatch was extracted.':d?.dispatchExtracted===false?'The final dispatch was not extracted.':d?.dossier?.copy??'No transport outcome is filed at this desk.';}],
   ['The seal',()=> 'Even a recovered dispatch does not establish who authorized the levy unless it says so and someone can substantiate it.']],next:'ashenford',nextLabel:'Read the Ashenford briefing'},
 fare:{title:'Check the ferry fare slate',lead:'The landing book tracks the fare and the family’s welcome on separate lines.',
  tabs:[['The fare',x=>{const f=x.road.ferry??x.one?.road?.ferry,c=x.road.choices?.ferry??x.one?.road?.choices?.ferry;return f==='owed'||c==='credit'?'A family favor was used. Being well known does not pay it back.':c==='pay'?'The fare was paid in silver.':c==='tally'?'The warden accepted the guild tally.':'No fare is on Rowan’s record.';}],
   ['The next crossing',x=>x.access.lower_bend_ferry==='open'?'The landing is open to examine. Any actual crossing still has its own terms.':'This family route is not open to Rowan.']],next:'roadFerry',nextLabel:'Check available ferry terms'},
 hearing:{title:'Check the hearing docket',lead:'The names of witnesses are not written on the same sheet as the list of council votes.',
  tabs:[['Witness column',x=>({present:'The toll-clerk’s statement may be heard.',disclosed:'The statement and its disclosed payment stay together.',dismissed:'The toll-clerk’s account was set aside.'}[x.road.witness]??'No toll-clerk account is filed for this hearing.')],
   ['What the council can rule on',()=> 'The council can agree to terms without proving the accusation. Public proof and political support are separate questions.']],next:'ledger',nextLabel:'Read the public record'}
};
function LocationScene({host,storage,mode,bridge}){
 const $=id=>document.getElementById(id), params=new URLSearchParams(location.search);
 let localTab=0;const topicChoice=new Map();
 let place=params.get('place')??'camp', isMap=params.get('view')==='map', picked=null, x, view, opener=null, dialogView=null, reply=null;
 host.classList.add('location-shell');document.body.classList.add('location-enabled');
 const canvas=node('section',null,'location-canvas'), picture=node('img',null,'location-image'), vignette=node('div',null,'location-vignette'), mapLayer=node('div',null,'location-maplayer');
 const residents=node('div',null,'location-residents');residents.setAttribute('aria-hidden','true');
 function placeCrowd(){
  if(!picture.naturalWidth||!picture.naturalHeight||residents.hidden)return;
  const cw=canvas.clientWidth,ch=canvas.clientHeight;
  const scale=Math.max(cw/picture.naturalWidth,ch/picture.naturalHeight);
  const w=scale*picture.naturalWidth,h=scale*picture.naturalHeight;
  for(const actor of residents.children){
   const [x,y,z]=actor.dataset.anchor.split(',').map(Number);
   actor.style.left=((cw-w)/2+w*x/100)+'px';actor.style.top=((ch-h)/2+h*y/100)+'px';actor.style.height=Math.min(h,ch*1.04)*z/100+'px';
  }
 }
 picture.addEventListener('load',placeCrowd);
 if(window.ResizeObserver)new ResizeObserver(placeCrowd).observe(canvas);
 const embers=node('div',null,'location-embers');embers.setAttribute('aria-hidden','true');
 for(let i=0;i<5;i++){const e=node('i');e.style.setProperty('--i',i);embers.append(e);}
 const pins=node('div',null,'location-pins'), label=node('div',null,'location-caption'), mobile=node('div',null,'location-dock'), side=node('aside',null,'location-drawer');
 const heading=node('h2'), title=node('h1'), subtitle=node('p'), details=node('p'), cmds=node('div',null,'location-toolbar');
 const mapBtn=button('Map',()=>{isMap=!isMap;picked=null;paint();});
 const rosterBtn=button('Roster',()=>show('roster',rosterBtn));
 const journalBtn=button('Journal',()=>show('journal',journalBtn));
 const trainingBtn=button('Training',()=>pickPlace('training'));
 const moreBtn=button('Back to campaign',()=>location.assign(links().chapter));
 cmds.append(mapBtn,rosterBtn,journalBtn,trainingBtn,moreBtn);
 const hud=$('locationHud');hud.append(cmds);
 const echo=node('aside',null,'road-echo');echo.setAttribute('aria-label','News from Nessa’s contacts');echo.hidden=true;
 host.append(echo);
 function drawEcho(){
  const report=!isMap&&bridge.echo?.(place,'show');echo.hidden=!report;echo.replaceChildren();if(!report)return;
  const copy=node('div',null,'road-echo-copy'), actions=node('div',null,'road-echo-actions');copy.setAttribute('aria-live','polite');
  copy.append(node('b',report.id==='quiet'?'The road is quiet':'Nessa · Road word'));
  const data=report.data,read=report.status==='read';
  copy.append(node('p',data?(read?data[1]:data[0]):'No word came up from the road today.'));
  if(read&&data)copy.append(node('small',data[2]));
  if(data&&!read){
   if(report.known)copy.append(node('small','The deeper report is already in your journal.'));
   else {const pay=button('Ask Deeper · 1 Coin',()=>bridge.echo(place,'pay'));pay.disabled=report.coin<1;
    if(pay.disabled)copy.append(node('small','You need 1 camp coin; this uses no energy.'));actions.append(pay);}
  }
  actions.append(button('Dismiss',()=>{bridge.echo(place,'dismiss');drawEcho();(picked&&[...pins.children,...mobile.children].find(b=>b.dataset.spot===picked.id&&b.getClientRects().length)||mapBtn).focus();}));
  echo.append(copy,actions);
 }
 const footer=node('div',null,'location-footer');
 const nearby=node('nav',null,'location-nearby');nearby.setAttribute('aria-label','Nearby scenes');
 const dialog=node('dialog',null,'location-modal');const dialogTop=node('header'),dialogTitle=node('h2'),dialogBody=node('div',null,'location-modal-body'),slot=node('div',null,'location-slot');
 dialogTitle.id='location-modal-title';dialog.setAttribute('aria-labelledby',dialogTitle.id);
 dialogTop.append(dialogTitle,button('Close',()=>dialog.close()));dialog.append(dialogTop,dialogBody);document.body.append(dialog);
 dialog.addEventListener('close',()=>{restore();const pinId=opener?.dataset?.spot;const origin=opener?.isConnected?opener:[...pins.children,...mobile.children].find(n=>n.dataset.spot===(pinId??picked?.id)&&n.getClientRects().length);dialogView=null;reply=null;origin?.focus();});
 const art='../assets/locations/';
 picture.alt='';picture.decoding='async';picture.addEventListener('error',()=>{
  if(!picture.src.endsWith('/assets/realm.webp'))picture.src='../assets/realm.webp';
 });
 side.hidden=true;side.setAttribute('aria-labelledby','location-drawer-title');heading.id='location-drawer-title';heading.tabIndex=-1;
 canvas.setAttribute('aria-label','Interactive location');mobile.setAttribute('aria-label','Location shortcuts');
 mapLayer.hidden=true;
 const report=$('notice');if(report)report.classList.add('location-status');
 label.append(subtitle,title,details);
 canvas.append(picture,residents,vignette,embers,mapLayer,pins,label,side);host.append(canvas,mobile,nearby,footer);
 const sections={
 roster:()=>[$('roster')?.closest('section.panel'),$('memorial')],
 journal:()=>[$('journal')?.closest('section.panel')],
 orders:()=>[$('campActions')?.closest('section.panel')],
 listen:()=>[$('privateBeats')?.closest('section.panel')],
 notice:()=>[$('encounter')],loyalty:()=>[$('loyaltyPanel')]
 };
 const mount=new Map();
 function restore(){for(const [panel,anchor] of mount){anchor.replaceWith(panel);mount.delete(panel);}}
 function move(kind){
  for(const panel of sections[kind]?.()??[]){
   if(!panel||panel.hidden)continue;
   const anchor=document.createComment('location panel home');
   panel.replaceWith(anchor);mount.set(panel,anchor);slot.append(panel);
  }
 }
 function links(){
  const one='../', two='../succession/'+(x.crisis?'?crisis=1':''), three='../claim/'+(x.crisis?'?crisis=1':'');
  const chapter=x.ch===1?one:x.ch===2?two:three;
  const add=(base,key,id,hash)=>base+(base.includes('?')?'&':'?')+key+'='+encodeURIComponent(id)+hash;
  const briefing=id=>x.ch===1?one+'?sceneFocus='+id+'#brief':add(chapter,'briefing',id,'#locationBriefing');
  return {chapter,road:chapter+'#roadPanel',millbrook:briefing('millbrook'),oakenshield:briefing('oakenshield'),
   gate:one,roadFerry:add(chapter,'roadCard','ferry','#roadPanel'),roadWitness:add(chapter,'roadCard',x.ch===1?'clerk':'dirty','#roadPanel'),riverbend:briefing('riverbend'),frostcrag:briefing('frostcrag'),ashenford:briefing('ashenford'),claim:three};
 }
 function open(kind,from,person=null){
  opener=from;dialogView={kind,person};reply=null;localTab=0;drawDialog();if(!dialog.open)dialog.showModal();
 }
 function show(kind,from){open(kind,from);}
 function conversation(person,{face,voice,choices,profile=null}){
  dialog.classList.add('river-conversation');
  dialog.style.setProperty('--conversation-art','url("'+new URL('../assets/locations/'+W.places[place].backdropAsset(x)+'.webp',location.href).href+'")');
  const frame=node('div',null,'conversation-stage'),side=node('div',null,'conversation-portrait'),right=node('div',null,'conversation-right');
  const words=node('blockquote',voice||'They wait for Rowan to speak.');
  side.append(face??node('span',person.name.slice(0,1),'conversation-sigil'));
  const tag=node('div',null,'conversation-name');tag.append(node('strong',person.name),node('small',person.role+(Number.isFinite(person.trust)?' · Trust '+person.trust:'')));
  side.append(tag);
  if(choices){
   const topics=[...choices.querySelectorAll('details.talk-scene')];
   const hasTopics=topics.length>0;
   if(hasTopics){
    const tabs=node('div',null,'conversation-topics');tabs.setAttribute('aria-label','Conversation topics');
    const defaultTopic=topics.findIndex(d=>d.open);
    let index=topicChoice.get(person.id)??Math.max(0,defaultTopic);
    if(index>=topics.length)index=0;
    function showTopic(i){
     index=i;topicChoice.set(person.id,i);
     topics.forEach((d,n)=>{d.hidden=n!==i;d.open=n===i;});
     [...tabs.children].forEach((tab,n)=>tab.setAttribute('aria-pressed',String(n===i)));
     words.textContent=topics[i].dataset.spoken?'“'+topics[i].dataset.spoken+'”':voice||'They wait for Rowan to speak.';
    }
    topics.forEach((d,i)=>{const summary=d.querySelector('summary');const tab=button(summary.textContent,()=>showTopic(i));summary.hidden=true;tabs.append(tab);});
    right.append(node('p','CONVERSATION','conversation-kicker'),tabs);showTopic(index);
   }
   right.append(choices);
  }
  if(profile&&profile.children.length)right.append(profile);
  frame.append(side,right);dialogBody.append(frame);
  const voicePanel=node('div',null,'conversation-voice');voicePanel.setAttribute('aria-live','polite');
  const listen=node('div',null,'conversation-listener'),rowan=node('img');rowan.alt='';rowan.src='../succession/portraits/rowan.webp';
  const who=node('div');who.append(node('small','LISTENING'),node('strong','Rowan'));listen.append(rowan,who);
  voicePanel.append(words,listen);
  const ribbon=node('div',null,'location-dialogue-ribbon'),stamp=node('div',null,'location-dialogue-stamp');
    if(face){const thumb=face.cloneNode();thumb.classList.add('dialogue-speaker-thumb');stamp.append(thumb);}
  stamp.append(node('strong',person.name),node('small',person.role));ribbon.append(stamp,voicePanel);dialogBody.append(ribbon);
 }
 function drawDialog(){
  if(!dialogView)return;
  restore();dialogBody.replaceChildren();slot.replaceChildren();
  dialog.classList.remove('river-conversation','river-private');
  const {kind,person}=dialogView;
  const labels={roster:'Company roster',journal:'Camp journal',listen:'A place at the fire',orders:'Drill yard',notice:'Someone at the fire',loyalty:'Company loyalty',ledger:'Ink & Wax Ledger',treatment:'Healer’s Lamp'};
  dialogTitle.textContent=person?person.name:labels[kind]??'By Rowan’s Fire';
  if(kind==='well'){
   if(!picked||!W.occupants(x,picked).some(p=>p.id==='iona')){dialogBody.append(node('p','Iona isn’t waiting by the well today.'));return;}
   const all=[...($('privateBeats')?.querySelectorAll('[data-beat]')??[])].filter(d=>d.dataset.beat.startsWith('iona'));
   const beat=all.find(d=>d.dataset.beat==='iona');
   if(!beat){dialogBody.append(node('p','Iona isn’t waiting by the well today.'));return;}
   const person={name:'Iona',role:'Off duty',visitor:true,portrait:'iona'};
   dialogTitle.textContent=beat.querySelector('summary')?.textContent||'Iona at the well';
   const opts=node('div',null,'talk-replies');
   const setupText=beat.querySelector(':scope > .muted')?.textContent;
   if(setupText)opts.append(node('p',setupText,'talk-setup'));
   const lines=[...beat.querySelectorAll('.private-line')],last=lines.at(-1);
   for(const l of lines.slice(0,-1))opts.append(node('p',l.textContent,'talk-transcript'));
   for(const [i,original] of [...beat.querySelectorAll('.talk-replies button')].entries()){
    const b=button('',()=>original.click(),'choice talk-reply');b.disabled=original.disabled;
    b.append(...[...original.children].map(c=>c.cloneNode(true)));if(!b.textContent)b.textContent=original.textContent;
    opts.append(b);
   }
   conversation(person,{face:portraitFor(person),choices:opts,voice:last?.querySelector('span')?.textContent});return;
  }
  if((kind==='talk'||kind==='treat-person')&&person){
   if(!person.visitor){
    const latest=x.people.find(p=>p.id===person.id);
    if(!latest){dialogBody.append(node('p','They are no longer in camp.'));return;}
    const profile=bridge.profile(latest,view,kind==='talk');
    if(kind==='treat-person'){dialogBody.append(profile);return;}
    const face=profile.querySelector('img.portrait'),head=profile.querySelector('.profile-head'),choices=profile.querySelector('.camp-talk');
    face?.remove();head?.remove();choices?.remove();profile.querySelector(':scope > blockquote')?.remove();profile.querySelector(':scope > .choices:empty')?.remove();
    conversation(latest,{face,choices,profile,voice:latest.line?'“'+latest.line+'”':''});
    return;
   }
   const present=picked&&W.occupants(x,picked).some(p=>p.id===person.id);
   if(!present){dialogBody.append(node('p','They are no longer here.'));return;}
   const speech=dialogue[person.id];
   if(!speech){dialogBody.append(node('p','Nothing more to say here.'));return;}
   const face=portraitFor(person);
   const choices=node('div',null,'talk-replies');
   choices.append(node('p','CONVERSATION','conversation-kicker'));
   let voice=speech[0];
   if(reply!=null){const [say,answer]=speech[1][reply];choices.append(node('p','Rowan: “'+say+'”','talk-transcript'));voice='“'+answer+'”';}
   else speech[1].forEach(([say],i)=>{const b=button('',()=>{reply=i;drawDialog();dialog.querySelector('header button')?.focus();},'choice talk-reply');b.dataset.tone=tone[i].toLowerCase();b.append(node('small',tone[i],'talk-tone'),node('b','“'+say+'”'),node('small','0 Energy · No standing change','talk-effects'));choices.append(b);});
   conversation(person,{face,choices,voice});return;
  }
  if(kind.startsWith('local:')){
   const d=local[kind.slice(6)];if(!d)return;
   dialogTitle.textContent=d.title;
   const tabs=node('div',null,'loc-field-tabs');
   const result=node('p',d.tabs[localTab][1](x),'loc-field-note');result.setAttribute('role','status');
   d.tabs.forEach(([text,get],i)=>{const b=button(text,()=>{localTab=i;for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab===b));result.textContent=get(x);});b.setAttribute('aria-pressed',String(i===localTab));tabs.append(b);});
   const href=links()[d.next];
   const next=href?link(d.nextLabel,href):button(d.nextLabel,()=>show(d.next,opener));
   dialogBody.append(node('p',d.lead),tabs,result,next);return;
  }
  if(kind==='ledger'){
   const content=g.RiverInkWax?.entries(x.campaign,x.ledgerChapter);
   const labels={promises:'Promises & receipts',evidence:'Evidence & testimony',debts:'Debts & favors',closed:'Closed doors'};
   for(const [id,title] of Object.entries(labels)){dialogBody.append(node('h3',title));const rows=content?.[id]??[];if(!rows.length)dialogBody.append(node('p','Nothing filed here yet.','muted'));
    for(const r of rows){const a=node('article',null,'loc-ledger-row');a.append(node('strong',r.title+' · '+r.status),node('p',r.note));dialogBody.append(a);}
   }
   return;
  }
  if(kind==='treatment'){
   const plate=g.RiverScenery?.plate('healer-tent');if(plate)dialogBody.append(plate);
   const wounded=x.people.filter(p=>p.state==='wounded');
   if(!wounded.length)dialogBody.append(node('p','Nobody in the company needs treatment.'));
   for(const p of wounded)dialogBody.append(bridge.profile(p,view,false));
   return;
  }
  if(kind==='orders'){const plate=g.RiverScenery?.plate('training');if(plate)dialogBody.append(plate);}
  move(kind);dialogBody.append(slot);
  if(kind==='listen'){dialog.classList.add('river-private');if($('quietFire'))$('quietFire').open=true;}
  if(kind==='listen'&&picked?.id==='well'){
   const well=[...slot.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent==='Iona at the well');
   if(well)well.open=true;
  }
  if(!slot.childNodes.length)dialogBody.append(node('p','Nothing is waiting here right now.'));
  if(bridge.locked()&&kind!=='journal'&&kind!=='listen')dialogBody.prepend(node('p','Finish or withdraw the active expedition before changing camp decisions.','loc-lock'));
 }
 function handle(action,from){
  if(action.startsWith('visit:')){pickPlace(action.slice(6));return;}
  if(action==='map'){isMap=true;picked=null;paint();return;}
  if(action==='private'){show('well',from);return;}
  show(action,from);
 }
 const actionLabels={listen:'Sit down & listen (0 Energy)',notice:'Camp encounter',loyalty:'Company loyalty',treatment:'Tend the wounded',orders:'Training & recruitment',ledger:'Inspect Ledger',chapter:'Open campaign orders',road:'Open road decisions',millbrook:'Open Millbrook briefing',oakenshield:'Open Oakenshield briefing',claim:'Open Crossing briefing',gate:'Return to the hiring table',riverbend:'Open Riverbend briefing',frostcrag:'Open Frostcrag briefing',ashenford:'Open Ashenford briefing',roster:'Review company roster',map:'Show regional map',private:'Open off-duty conversations'};
 function drawer(){
  side.replaceChildren();side.hidden=!picked||isMap;if(side.hidden)return;
  const top=node('header');heading.textContent=picked.id==='fire'?'By the Main Fire':picked.label;
  top.append(heading,button('Close',()=>{const again=picked.id;picked=null;drawer();for(const n of pins.children)n.setAttribute('aria-expanded','false');[...pins.children,...mobile.children].find(v=>v.dataset.spot===again&&v.getClientRects().length)?.focus();}));
  const description=picked.id==='fire'&&x.empty?'Only cold ashes and an empty stool remain. The company is not silently refilled.':
   picked.id==='granary'?x.delivery==='delivered'?'The Millbrook receipt records a full delivery.':x.road.contract==='declined'?'Sable took the commission after Rowan walked away.':'No full delivery is on Rowan’s record.':picked.desc;
  side.append(top,node('p',description,'muted'));
  if(x.terminal){side.append(node('p','This campaign has ended. The journal and filed ledger remain available.'));const b=button('Inspect Ledger',()=>open('ledger',b));side.append(b);return;}
  const cast=W.occupants(x,picked);
  for(const p of cast){
   const row=node('article',null,'location-person'),copy=node('div');copy.append(node('strong',p.name),node('small',pointer(p)));
   const act=button(picked.id==='healer'?'Treat':p.visitor&&place!=='camp'?'Speak':'Talk',()=>picked.id==='well'?open('well',act):open(picked.id==='healer'?'treat-person':'talk',act,p));
   act.setAttribute('aria-label',(picked.id==='healer'?'Treat ':p.visitor&&place!=='camp'?'Speak to ':'Talk to ')+p.name);
   const identity=node('div',null,'location-person-id'),face=portraitFor(p);
   if(face)identity.append(face);
   identity.append(copy);row.append(identity,act);side.append(row);
  }
  if(!cast.length&&picked.occupants.length)side.append(node('p','No one is here right now.','muted'));
  const actions=node('div',null,'location-actions');
  for(const a of picked.actions){
   if(a.startsWith('visit:')){
    const next=a.slice(6),jump=button('Open '+W.places[next].name,()=>pickPlace(next));jump.disabled=x.access[next]==='closed';actions.append(jump);continue;
   }
   if(x.access[place]!=='open'&&!['map','ledger'].includes(a))continue;
   if(a.startsWith('local:')){const d=local[a.slice(6)];if(d){const b=button(d.title,()=>show(a,b));actions.append(b);}continue;}
   if(a==='notice'&&$('encounter')?.hidden||a==='loyalty'&&$('loyaltyPanel')?.hidden||a==='listen'&&x.empty)continue;
   const target=links()[a];
   if(target){actions.append(link(actionLabels[a],target));continue;}
   const b=button(actionLabels[a],()=>handle(a,b));actions.append(b);
  }
  side.append(actions);
 }
 function chooseSpot(spot,focus=true){picked=spot;drawer();for(const n of pins.children)n.setAttribute('aria-expanded',String(n.dataset.spot===spot.id));if(focus)heading.focus({preventScroll:true});}
 function pickPlace(next){
  if(!W.places[next]||x.access[next]==='closed')return;
  place=next;picked=null;isMap=false;
  const url=new URL(location.href);
  url.searchParams.delete('view');if(next==='camp')url.searchParams.delete('place');else url.searchParams.set('place',next);
  history.replaceState(null,'',url);paint();title.focus({preventScroll:true});
 }
 function map(){
  mapLayer.replaceChildren();
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
  for(const [a,b] of W.roads){
   const L=document.createElementNS(ns,'line'),[ax,ay]=W.places[a].xy,[bx,by]=W.places[b].xy;
   for(const [k,v] of Object.entries({x1:ax,y1:ay,x2:bx,y2:by}))L.setAttribute(k,v);
   const state=[x.access[a],x.access[b]];L.setAttribute('class',state.includes('closed')?'closed':state.includes('ahead')?'ahead':'open');svg.append(L);
  }
  mapLayer.append(svg);
  for(const [id,d] of Object.entries(W.places)){
   if(!d.xy)continue;
   const access=x.access[id], current=id===x.current;
   const b=button(d.name+(current?' · Current':access==='closed'?' · Closed':access==='ahead'?' · Look only':''),()=>pickPlace(id),'location-pin map-pin '+access+(current?' current':''));
   if(current)b.setAttribute('aria-current','location');if(access==='closed')b.disabled=true;
   b.style.setProperty('--x',d.xy[0]+'%');b.style.setProperty('--y',d.xy[1]+'%');
   mapLayer.append(b);
   const list=button(b.textContent,()=>pickPlace(id),'loc-button '+access);list.disabled=b.disabled;if(current)list.setAttribute('aria-current','location');mobile.append(list);
  }
 }
 function paint(){
  x=W.projection(storage,mode,view,place);place=x.place;
  const d=W.places[place];mapBtn.textContent=isMap?'Local scene':'Map';mapBtn.setAttribute('aria-pressed',String(isMap));
  $('day').textContent=(place==='camp'?'Camp':d.name)+' · Day '+(view?.day??1)+(place==='camp'?' · By Rowan’s Fire':'');
  trainingBtn.disabled=x.access.training==='closed';
  rosterBtn.textContent='Roster ('+x.companyCount+')';
  const src=isMap?'../assets/realm.webp':art+d.backdropAsset(x)+'.webp';
  if(picture.getAttribute('src')!==src)picture.src=src;
  residents.hidden=isMap||!street[place]||x.access[place]==='closed'||place==='training'&&x.empty;
  const crowdKey=residents.hidden?'':place;
  if(residents.dataset.scene!==crowdKey){
   residents.dataset.scene=crowdKey;residents.replaceChildren();
   for(const [role,px,py,z] of (crowdKey?street[place]:[])){
    const actor=node('img',null,'location-resident');actor.src=residentPath(role);actor.alt='';actor.decoding='async';actor.dataset.anchor=[px,py,z].join(',');
    residents.append(actor);
   }
  }
  if(!residents.hidden)placeCrowd();
  embers.hidden=isMap||place!=='camp'||x.empty;
  canvas.classList.toggle('show-map',isMap);mapLayer.hidden=!isMap;pins.hidden=isMap;
  subtitle.textContent=isMap?'THE RIVERBEND REALM':d.region.toUpperCase();
  title.textContent=isMap?'Roads & crossings':d.name;title.tabIndex=-1;
  details.textContent=isMap?'Amber: open · Wax red: closed · Dashed: ahead. View a location without committing to travel.':place==='camp'&&x.empty?'Cold ashes · No company is mustered.':place===x.current?'Current location':x.access[place]==='ahead'?'Look only · No campaign actions available here yet.':place==='camp'?'Company camp':'Location view · Travel and battle orders stay on the war table.';
  footer.replaceChildren(node('span',x.scale+' · '+x.people.length+' present'+(x.regrouping.length?' · '+x.regrouping.length+' regrouping':'')),node('span',typeof x.campaign?.silver==='number'?'Campaign silver: '+x.campaign.silver:'Campaign silver not filed'));
  pins.replaceChildren();mobile.replaceChildren();nearby.replaceChildren();
  if(!isMap){
   const area=d.parent??place;
   const ids=new Set([...(d.parent?[d.parent]:[]),W.towns[area],W.castles[area],...Object.entries(W.places).filter(([,v])=>v.parent===place).map(([id])=>id)].filter(id=>id&&id!==place));
   for(const id of ids){
    const b=button(W.places[id].name,()=>pickPlace(id));b.disabled=x.access[id]==='closed';nearby.append(b);
   }
  }
  mobile.classList.toggle('location-map-index',isMap);
  nearby.hidden=isMap||!nearby.childNodes.length;
  if(isMap)map();
  else for(const spot of d.hotspots){
   const people=W.occupants(x,spot), label=spot.label+(spot.id==='fire'?' ('+people.length+')':'');
   const b=button(label,()=>chooseSpot(spot),'location-pin');
   b.dataset.spot=spot.id;b.style.setProperty('--x',spot.x+'%');b.style.setProperty('--y',spot.y+'%');
   b.setAttribute('aria-expanded',String(picked?.id===spot.id));pins.append(b);
   const small=button(label,()=>chooseSpot(spot));small.dataset.spot=spot.id;mobile.append(small);
  }
  drawer();drawEcho();
 }
 return {update(next){view=next;paint();if(dialog.open){drawDialog();
   if(report&&!report.hidden&&['talk','treat-person','orders','loyalty','notice','listen'].includes(dialogView?.kind)){
    const msg=node('p',report.textContent,'loc-result');msg.setAttribute('role','status');dialogBody.prepend(msg);
   }
  }},open};
}
g.LocationScene=LocationScene;
})(globalThis);
