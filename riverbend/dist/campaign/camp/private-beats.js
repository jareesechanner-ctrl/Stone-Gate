/* Off-duty scenes only. Private choices are never read by the civic ledger. */
(function(g,f){const b=f();if(typeof module==='object'&&module.exports)module.exports=b;else g.RiverPrivateBeats=b;})(globalThis,()=>{
'use strict';
const chapterOne='riverbend.campaign.chapter-one.v1';
const after=chapter=>chapter==='crisis'||chapter==='claim-crisis'?'riverbend.campaign.succession.crisis.v1':'riverbend.campaign.succession.v1';
const get=(storage,key)=>{try{return JSON.parse(storage.getItem(key)||'null');}catch{return null;}};
const here=(c,name)=>c?.roster?.some(p=>p.name===name&&['ready','wounded'].includes(p.state));
function ferry(s){
 const f=s?.road?.choices?.ferry;
 if(f==='credit')return 'credit';
 if(f==='pay')return 'silver';
 if(f==='tally')return 'tally';
 return (s?.records?.[0]?.contract?.route==='ferry')?'route':null;
}
function context(storage,chapter,c,currentTwo=null){
 const one=get(storage,chapterOne),two=chapter==='one'?null:currentTwo??get(storage,after(chapter));
 const claim=chapter?.startsWith('claim')?get(storage,chapter==='claim-crisis'?'riverbend.campaign.claim.crisis.v1':'riverbend.campaign.claim.v1'):null;
 const first=one?.records?.[0]?.runId, key=typeof first==='string'?'riverbend.camp.private.'+first:null;
 const state=key?get(storage,key)??{}:{};
 const story=claim??two??one;
 const active=!!story&&!story.road?.ending&&!story.pending;
 const present=name=>![one,two,claim].some(v=>{
  const mark=v?.characters?.[name]?.state;
  return v?.[name+'_alive']===false||v?.road?.[name+'_alive']===false||['dead','fallen','departed','deserted'].includes(mark);
 });
 const sharedFerry=one?.road?.ferry!=='burned'&&two?.road?.ferry!=='burned';
 const route=chapter==='crisis'||chapter==='claim-crisis'?'crisis':'normal';
 const sceneKey=key?key+'.'+route:null;
 return {one,two,claim,chapter,key,state,sceneKey,late:sceneKey?get(storage,sceneKey)??{}:{},active,
  bram:present('bram'),iona:present('iona'),sable:present('sable'),
  alone:['alone','subordinate'].includes(story?.road?.party),
  rook:here(c,'Rook')&&present('rook'),nessa:here(c,'Nessa')&&present('nessa'),ferry:sharedFerry?ferry(one):null};
}
const line=(who,text)=>({who,text});
const option=(id,text,lines,label)=>({id,text,lines,label});
const newer=new Set(['bram-rook','iona-auditor','iona-eve']);
const roadScene=x=>x.active&&x.sable&&x.two?.stage<3&&x.two?.previous?.some(r=>['millbrook','oakenshield'].includes(r.map))?{
 id:'sable-smithy',title:'The nail at the crossroads',
 setup:'Sable’s mare is already shod. Rowan’s lead mule has planted all four feet outside the smithy.',
 lines:[line('Sable','Still taking jobs for principle instead of silver?'),
  line('Rowan','Still reading other people’s manifests over their shoulder?'),
  line('Sable','Only the ones they leave in the mud.'),
  line('Sable','Tonight the smith is charging you for a nail. Tomorrow, when six wagons want it, he’ll be charging you for the road.'),
  line('Rowan','You could’ve told me that before you took the last one.'),
  line('Sable','I could’ve. Try not to get yourself killed before the Crossing, Rowan. You’re the only captain on this road who makes me wake up early.')],
}:null;
function scenes(x,c){
 const out=[];
 if(!x.active)return out;
 if(x.sceneKey&&x.rook&&x.bram&&!x.alone&&['one','succession','crisis'].includes(x.chapter)){
  out.push({id:'bram-rook',title:'A steward’s knot',setup:'Bram is braiding a spare rein at the picket line. Rook is watching him over a whetstone.',
   lines:[line('Rook','That’s a house steward’s knot. Where’d a camp hand learn to fold linen into a saddlebag?'),
    line('Bram','Stewards eat indoors, Rook. My knees prefer the rain.'),
    line('Rook','And I suppose you learned to read court wax off a turnip cart.')],
   options:[
    option('join','Leave his knots alone, Rook. The bridle holds.',[line('Rook','Didn’t say it didn’t. Said he’s terrible at pretending he’s from the mud.'),line('Bram','And yet you keep eating my stew.')],'Join in'),
    option('pass','Leave them to it.',[line('Rook','Just don’t start charging me steward’s rates for the tack.'),line('Bram','Wouldn’t dream of it. You couldn’t afford me.')],'Leave them to it')]});
 }
 if(x.key&&x.ferry&&x.rook&&x.nessa){
  const tally={silver:'paid in silver',credit:'the fare’s still owed',tally:'the warden took a tally',route:'we took the ferry'}[x.ferry];
  out.push({id:'ferry',title:'The ferry receipt',setup:'Rook squints at a damp scrap of bark. Nessa is tying dry reeds onto a bootlace, half-smiling despite herself.',
   lines:[
    line('Rook','I’m not insulting your cousin, Nessa. I’m asking for three lines of charcoal that say he didn’t charge us double for a leaky skiff.'),
    line('Nessa','He doesn’t own charcoal, Rook. He owns a pole and a dog that bites tax collectors. Write “'+tally+', nobody drowned” and balance your own book.'),
    line('Rook','If I write “nobody drowned” in the expense column, the factor’s clerk’s going to think we’re running a bathhouse.'),
    line('Nessa','Good. Maybe he’ll charge us less for the mud.')],
   options:[
    option('join','Put it down as “ferryage, urgent” and stop bullying her cousin’s dog, Rook. It’s the smartest creature at Lower Bend.',[
     line('Nessa','See? The captain knows good sense when it bites him.'),line('Rook','Fine. “Ferryage, urgent.” Next time I’m letting the dog sign the receipt.')]),
    option('pass','Leave them to it.',[line('Rook','I’m still docking you a pinch of salt for the missing line.'),line('Nessa','Take it out of my share of the rain, quartermaster.')])
   ]});
  if(x.state.ferry&&x.two?.stage>=1){
   const last=x.two.records?.at(-1)?.outcome;
   out.push({id:'ferry-later',title:'The next line in the book',setup:'Rook turns to the next leaf in the damp ledger.',
    lines:last==='won'?[line('Rook','Is the dog still taking silver?'),line('Nessa','Only from people who ask for receipts.')]:[line('Rook','I need the crossing number, Nessa.'),line('Nessa','It’s on the slip where you left it. I’ll get it.')],options:[]});
  }
 }
 const wonAtRiver=x.one?.records?.some(r=>r.map==='riverbend'&&r.outcome==='won');
 if(x.key&&x.iona&&wonAtRiver&&x.one.stage>=3&&x.one.interview?.signed&&x.one.road?.contract!=='declined'){
  out.push({id:'iona',title:'Iona at the well',setup:'The granary gates are locked. Behind the well, Iona breaks a cold meat pie in half. One knuckle still has ink on it.',
   lines:[line('Iona','If you’re here about the manifest, the office opens at six. If you’re here to tell me my council’s full of cowards, take a seat. I’ve been saying it to the well for ten minutes.')],
   options:[
    option('interest','The office can wait till six. You’ve been staring at columns all week. Sit still for five minutes and let somebody else carry the ink.',[
     line('Iona','Careful, Captain. Talk like that in this town and people’ll think you’re angling for a discount. Sit down, Rowan. Just don’t ask me about wheat.')]),
    option('friend','I’ve got enough arguments in my own camp without picking one with your council. Rough week?',[
     line('Iona','Rough month. Still beats explaining to three millers why the river’s late. Tell me your lieutenant’s at least easier to please than my clerks.')]),
    option('space','Didn’t mean to crowd your evening. I’ll catch you at the desk tomorrow.',[
     line('Iona','Fair enough. Get some sleep, Captain. Tomorrow’s going to be loud enough for both of us.')])
   ]});
  if(x.two?.stage>=1&&x.state['iona-later']&&['interest','friend'].includes(x.state.iona)){
   const warm=x.state.iona==='interest';
   out.push({id:'iona-later',title:'Without the ledger',setup:'Iona catches Rowan after the auditors have gone. She leaves the office key on the desk.',
    lines:[line('Iona',warm?'You asked me to put the work down at the well. I can for an hour tonight, if you’d still like the company. The accounts will be here tomorrow.':'You asked me how I was, not what I could sign. I appreciated that. Walk with me a little? No manifests.')],
    options:[option('stay','I’d like that. Leave the key where it is.',[line('Iona','Good. This is the part of the day neither of us has to account for.')]),option('space','Not tonight, Iona. I’d rather not promise time I don’t have.',[line('Iona','All right. I asked because I wanted to, not because you owed me.')])]});
  }
  if(x.two?.stage>=1&&(x.claim?.stage??0)<4&&['interest','friend'].includes(x.state.iona)){
   const warm=x.state.iona==='interest';
   out.push({id:'iona-auditor',title:'What the guild can take',setup:'Two empty mugs sit on the granary desk. Iona has worn a dry track between the shutters and the door.',
    lines:[line('Iona','They won’t release an escort without a royal seal. Come winter they’ll put the shortage down to me, as if it was my seal that kept the flour on the wrong bank.')],
    options:[
     option('listen','I’m not here to tell you how to run your guild. What did they threaten to take?',[
      line('Iona','My post. The bond on my mother’s house if the winter tally comes up short.'),
      line('Iona',warm?'I thought you’d offer to fix it. I’m glad you didn’t.':'Thank you for asking before you opened my ledger.')],'Hear her out'),
     option('push','Then sign the manifest. Let me clear the road before they audit you.',[
      line('Iona','You can ride out of Riverbend if your plan goes bad. I still have to live here.')],'Press for a signature')]});
   if(x.two.stage>=2&&x.late['iona-auditor']==='listen'){
    out.push({id:'iona-eve',title:'A lamp above the factor’s yard',setup:'Rain is ticking on the slate. Iona opens the upstairs door before Rowan has to knock again.',
     lines:[line('Iona',warm?'At the Crossing they’ll ask what my ledger says. Tonight I’d like you to stay a while. If you’d rather not, say so.':'Come in out of the rain. I have enough cider for two cups if we don’t talk about wheat.')],
     options:[
      option('stay',warm?'Shut the door, Iona. The road can wait till dawn.':'Pour the cider. If anyone asks, I was checking your gate locks.',[
       line('Iona',warm?'Till dawn, then. Tomorrow we both answer for what’s on the paper.':'Best excuse I’ve heard all week. Sit down.')],warm?'Stay with Iona':'Share the cider'),
      option('space','Not tonight, Iona. The company’s half asleep in the mud, and I need my head clear.',[
       line('Iona','Fair. Watch your back at the Crossing, Rowan.')],'Decline kindly')]});
   }
  }
 }
 if(c?.fieldTalk?.callback&&x.rook){
  out.push({id:'road-report',title:'What Rook told you on the field',setup:'Rook sets the runner’s note by Rowan’s cup.',
   lines:[line('Rook','You asked me not to leave the rear rank guessing. I’ll tell you what I know next time, too. No more than I know.')],options:[]});
 }
 return out.map(s=>({...s,chosen:(newer.has(s.id)?x.late:x.state)[s.id]??null}));
}
function choose(storage,chapter,c,id,value){
 const x=context(storage,chapter,c), sc=scenes(x,c).find(s=>s.id===id);
 if(!x.key||!sc||sc.chosen||!sc.options.some(x=>x.id===value))return false;
 const late=newer.has(id);
 try{storage.setItem(late?x.sceneKey:x.key,JSON.stringify({...(late?x.late:x.state),[id]:value}));return true;}catch{return false;}
}
return {context,scenes,choose,ferry,roadScene};
});
