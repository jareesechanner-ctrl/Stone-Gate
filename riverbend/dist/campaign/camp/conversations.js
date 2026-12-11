/* Authored spokes for camp conversations. Costs and outcomes are not spoken. */
(function(g,f){const x=f();if(typeof module==='object'&&module.exports)module.exports=x;else g.RiverCampLines=x;})(globalThis,()=>{
'use strict';
const opt=(id,tone,line,reply,trust=0,company=0,coin=0)=>({id,tone,line,reply,trust,company,coin,energy:1});
const principled=(line,reply,company=0)=>opt('principled','Principled',line,reply,1,company);
const pragmatic=(line,reply,company=0,coin=0)=>opt('pragmatic','Pragmatic',line,reply,1,company,coin);
const guarded=(line,reply)=>opt('guarded','Guarded',line,reply);
const sharp=(line,reply,company=0)=>opt('sharp','Sharp',line,reply,-1,company);
const scene=(id,title,setup,replies,model=null,opening=null)=>({id,title,setup,replies,model,opening});
const models={
 info:['Value of information','Ask the question that could change your next decision. A good answer is useful because it changes where you commit, not because it confirms a hunch.','Before buying new equipment, ask the people using it which part actually slows the work.'],
 first:['First-order thinking','Start with the immediate consequence of the choice. What do you have after you spend the coin, make the promise, or end the conversation?','Paying for a repair now gets the van back on the road. The first question is whether that solves today’s problem.'],
 second:['Second-order thinking','Ask what the other person will do next because of what you said. Putting down bad news in public can make the whole camp stop bringing it to you.','If you punish someone for raising a delay, the next delay may stay hidden until it costs more to fix.'],
 bottleneck:['Find the bottleneck','Decide what is holding everything else up before asking for more effort. A company can know how to retreat and still not hear the signal.','If a report is stuck waiting for one approval, adding another writer won’t get it published.'],
 opportunity:['Opportunity cost','Ask what the same time or coin would otherwise buy. Keeping a reserve is a decision, too.','The hour you spend checking a new offer is an hour you can’t spend improving the plan already underway.'],
 systems:['Systems thinking','Follow the effect back to its starting point. If people tell Rowan about problems sooner, fewer failures land on them, and they have more reason to tell him next time.','Pay people reliably and they stay; a stable crew delivers more work, which makes the next payday easier to cover.']
};
const named={
 Rook:[
  scene('listen','Reedbank','Rook is picking at a split boot seam. Someone at the other fire mentions Reedbank. The thread goes slack in Rook’s hand.',[
   principled('At Reedbank, who was the first man you went back for?','A drummer. Couldn’t march and wouldn’t give up the drum. I thought he’d make me carry both. In the end he let the drum go first.'),
   pragmatic('What did Reedbank teach you that you wish your captain had known?','That I would have told him the men were ready to leave, if he’d asked me while there was still a road to take.',1),
   guarded('You don’t owe me Reedbank. I only wanted to know if the name still bothers you.','The name’s all right. It’s the silence before somebody says it.'),
   sharp('Was anyone at Reedbank willing to give an order, or did you just wait for the river to do it?','The drummer could still hear us. My captain couldn’t, or wouldn’t. Don’t talk like he did, Rowan.')
  ],null,[
   'My old company held the road at Reedbank. We saw the river rising, but nobody wanted to tell the captain it was time to give ground. By the time we pulled back, the crossing was going. I went back for one of ours. I’ve wondered ever since what would’ve happened if I’d spoken up.'
  ]),
  scene('ask','The retreat signal','Rook sets two loose buckles on the table. “Ask the front rank how we fall back. Then ask the rear. You’ll get two answers.”',[
   principled('If the order isn’t clear, tell me before we march. I won’t make the rear rank guess what I meant.','Then I’ll tell you in front of the rear rank. They deserve to hear you change your mind, not just hear that you did.',1),
   pragmatic('Who doesn’t hear the retreat call, Rook? Let’s fix that before we drill another charge.','The last file. Let them give the signal back. If it doesn’t come back, we know which part is broken.',1),
   guarded('Tell me privately when you think the line is going. I’m not settling this in front of the watch.','I can tell you in private. I can’t promise the line will wait until we’re alone.'),
   sharp('If you need a second invitation to retreat, you can explain it to the men behind you.','I’ve buried men who were very good at waiting for invitations. I’ll leave you to hear the next complaint yourself.',-1)
  ],'bottleneck'),
  scene('follow','The quietest file','Rook is trying to get a strip of leather through a buckle. It keeps missing. “The quiet ones haven’t started talking again.”',[
   principled('Who stopped bringing me bad news? I’d rather hear it once at the fire than on a broken road.','The rear watch. Sit where they sit tonight. If you want them to answer, don’t send me to ask on your behalf.',1),
   guarded('Leave them their quiet tonight. I won’t demand they make a speech for me.','Fine. Just don’t put silence in the ledger as consent.'),
   sharp('If they have something to say, they know where the captain sleeps.','They know. What they don’t know is whether it’s worth waking him.',-1)
  ],'second')
 ],
 Nessa:[
  scene('listen','The ferry bell','Nessa is paring a split peg. She puts it by her cup instead of feeding it to the fire. “That’s ferry ash. My father wouldn’t burn it in a house.”',[
   principled('Who did your father trust to ring the ferry bell when he was away?','My aunt. She rang it for people who couldn’t pay. Father pretended he couldn’t tell the difference.'),
   pragmatic('Before I ask anybody to cross, tell me how your family decides the water is too high.','We watch the back eddy, not the bridge gauge. But knowing the river isn’t the same as being owed a boat.',1),
   guarded('You don’t have to give me names. What do you miss about the ferry?','The bell through the fog. You could hear it and still have ten minutes before anyone expected an answer.'),
   sharp('If they have a boat, why do I keep hearing reasons we can’t use it?','Because it belongs to a person, Captain. You might try asking like you remember that.')
  ],'info'),
  scene('ask','A favor with a name','Nessa sets her cup down before she answers. “My cousin knows your banner now. He’d like to know whether that’s supposed to make him feel safer.”',[
   principled('If somebody asks why he helped, my name goes on the answer. What would he need to hear from me first?','That you’ll say it where he can hear you. Not just in here where there’s nobody to contradict you.',1),
   pragmatic('Would you rather I pay the landing fee or leave him off our route? I want both prices.','Pay the fee if it’s really passage we need. For everything else, leave him his boat and his name.',1),
   guarded('Leave his boat out of our plans tonight. I won’t spend a favor you didn’t offer.','Good. I can answer for that without waking him up.'),
   sharp('He can help us now or explain to the wardens later why he didn’t.','You can ask the wardens yourself. I won’t put that choice in my cousin’s mouth.',-1)
  ],'second'),
  scene('follow','Who has to answer','Nessa turns the ferry peg over in her fingers. “Men leave their names on writs. It’s the people who stay who have to answer the door.”',[
   principled('Who’ll still be here when we ride out? That’s who I should be asking before I sign anything.','The ones whose boats can’t go up a dry hill. Start there.',1),
   guarded('I’m not asking for another crossing tonight. Tell me about the people who stayed.','All right. But you listen until I get to the ones who said no.'),
   sharp('We don’t need permission from everyone who lives beside a road.','No. You only need them to still open it when you come back.',-1)
  ],'systems')
 ],
 Isel:[
  scene('listen','The chalk marks','Isel is scraping white chalk out of a sleeve seam. “My sister still marks the way from the market when the fog’s bad.”',[
   principled('Did your sister mark the road for you, or were you the one always bringing her home?','She’d leave the last mark low, where only I could see it. No one at home ever found out how often I got lost.'),
   pragmatic('Which mark did you trust when there were two ways home?','The newest one. If you can’t tell when a sign went up, you don’t know whose road it describes.',1),
   guarded('You can keep her name. I was only wondering why you carry the chalk.','It washes off. Some things should.'),
   sharp('Do you have something more useful than chalk to put in that kit?','A dry string. I’d offer to show you how I keep it that way, but you sound busy.')
  ],'info'),
  scene('ask','The shelter behind the bows','Isel wicks water off a bowstring. “Everyone tells us where to shoot. Nobody ever tells us where we’re meant to go when we can’t.”',[
   principled('Where should the Longbows regroup if the line folds? Show me the place you’d actually send them.','Behind the wall with the broken top. Not the nearest cover. The one we agreed to use.',1),
   pragmatic('Show me what keeps your bows from doing their job. Is it room, cover, or the time to get clear?','Room first. I can make a bad shot from cover. I can’t make a good one with a pike in my elbow.',1),
   guarded('Keep your fallback between the Longbows for now. I won’t ask them to hold cover nobody checked.','All right. I’ll mark it for my own people.'),
   sharp('If the archers need a second map to find shelter, we hired the wrong archers.','Next time the map can tell you the string’s wet. I’ll save my breath.',-1)
  ],'bottleneck'),
  scene('follow','A report you can use','Isel holds up two route marks in the mud. “One of these is old. I can tell you which, or tell you both are safe. Which one are you buying?”',[
   principled('Tell me what you know, and tell me where you had to guess.','Older one’s under the new hoofprints. The far hedge I didn’t see. That’s the whole report.',1),
   guarded('Just show me the reliable mark. I’ll leave the far hedge alone.','Then we can both live with the map we have.'),
   sharp('If you’re not sure, find me someone who is.','You’ll find one. I hope you remember to ask where they were standing.',-1)
  ],'info')
 ],
 Tarin:[
  scene('listen','The slow horse','Tarin’s horse waits with one hoof cocked while he checks a strap. “My father would’ve offered you a faster one. He always did.”',[
   principled('What made you keep this one when your father wanted you to trade him?','He’d slow down when the younger horses stumbled. My father called it wasting time. I called it coming back with the whole string.'),
   pragmatic('What gives out first on a long ride: the horse or the rider’s judgment?','Judgment. A tired horse stops lying before a tired man does.',1),
   guarded('You can tell me about the horse without telling me about your father.','Then I can talk until the fire goes out.'),
   sharp('Is the slow one a choice, or were you just last to the stable?','You’ll still want him when the fast one refuses the bridge.')
  ]),
  scene('ask','The price of a fast ride','Tarin feels under a girth and comes away with hair. “You can ask for one hard ride. Don’t ask the same horse for it twice.”',[
   principled('Show me which horses are spent before I promise anyone we can be there by dark.','Fine. I’ll tell you which ones we have, not which ones would look good under a spare banner.',1),
   pragmatic('Buy the riders dry tack from my camp purse. I need them fit for the next ride, not just fast on this one.','I’ll tell the saddler where to send the bill. We’ll be better off for not spending it at the warden’s gate.',1,1),
   guarded('Keep the spare tack and keep your easiest ride in reserve. I won’t count it twice.','I can work with that. It might not be the ride people write songs about.'),
   sharp('The horse can rest when the job is done. How much more coaxing do you need?','None. It’s the horse who needs something, and he can’t ask you for it.',-1)
  ],'opportunity'),
  scene('follow','The road back','Tarin has marked the same bend twice on the board. “This bit matters more on the way home. Ask the horse.”',[
   principled('If I spend the spare riders going out, who still has the legs to bring everyone home?','That’s the question. Leave one rider out of the first glory and you might get the rest back.',1),
   guarded('Show me the slower way home. I won’t write a time beside it yet.','Then I can show you the road instead of making up a number.'),
   sharp('Draw me the way in. I’m not paying for the same road twice.','You are if you want to ride it twice.',-1)
  ],'opportunity')
 ]
};
const rank={
 line:{home:'The buckle from home',object:'a brass buckle from a kitchen shelf',question:'Who kept the fire going when you left?',answer:'My brother. He says I can have my old stool when I come back. He never said whether I’ll fit in it.',worry:'The last file',setup:'“The men at the far end are hearing the orders from each other, not from you.”',ask:'Which file misses my orders? Show me where the message stops.',reply:'The last one near the ditch. Put the question to them before the next march.',cut:'If they can’t hear the orders, they can learn to shout louder.',retort:'They know how to shout. They were trying to tell you.',model:'bottleneck'},
 pikes:{home:'The river stone',object:'a river stone tucked behind a belt clasp',question:'Who gave you the stone? Did they ask you to bring it back?',answer:'My cousin. Said if I came back empty-handed I’d still have something to drop in the water.',worry:'Who relieves the pikes?',setup:'“The first file knows how to hold. Nobody’s told the second file when to take over.”',ask:'When does the first file actually need relief? I’d rather hear it from you.',reply:'Before the men start setting their own pace. By then we’re asking them to do two different jobs.',cut:'They can hold until I tell them otherwise.',retort:'Then I hope you can see down the line better than I can.',model:'second'},
 bows:{home:'A knot in the spare string',object:'spare string tied with an uneven knot',question:'Who taught you that knot? It doesn’t look like camp work.',answer:'My mother. She used to tie it on flour sacks so we could undo it with cold fingers.',worry:'What keeps a bow quiet?',setup:'“I’ve got arrows. That’s not the part I’m worried about.”',ask:'What are we missing besides arrows? Tell me one thing I can actually change.',reply:'Time to get clear. If the people in front go, our first good order has to be where we meet next.',cut:'If you’re not worried about arrows, I’ve got people with real problems.',retort:'All right. Next time wait for somebody else to tell you what the bow line needs.',model:'bottleneck'},
 horse:{home:'A saddle stitch from home',object:'a square of cloth tucked under a saddle repair',question:'Who patched that for you? It looks like someone meant it to last.',answer:'My neighbor. They charged me nothing and made me hold the lamp the whole time.',worry:'The dry tack',setup:'“A fast ride takes more out of the horses than the order sheet lets on.”',ask:'Which ride can we afford to give up if we need the horses fresh tomorrow?',reply:'The one where we only need to be seen. Send a runner with the message instead.',cut:'The horses had enough rest to get us here.',retort:'Here isn’t tomorrow, Captain.',model:'opportunity'}
};
function lineFor(p){
 if(named[p.name])return named[p.name];
 const a=rank[p.slot?.split(':')[0]]??rank.line;
 return [
  scene('listen',a.home,p.name+' turns over '+a.object+' while the others finish eating.',[
   principled(a.question,a.answer),guarded('Keep it safe. I won’t ask anything you’d rather leave at home.','Thank you. The others have been trying to guess all evening.'),sharp('If it isn’t company kit, put it away until we stop marching.','Of course, Captain. It never was company kit.')
  ]),
  scene('ask',a.worry,a.setup,[
   pragmatic(a.ask,a.reply,1),guarded('Leave it with me for now. I’m not promising I can fix it tonight.','I’d rather hear that than hear it’s fixed when it isn’t.'),sharp(a.cut,a.retort,-1)
  ],a.model)
 ];
}
return {models,lineFor};
});
