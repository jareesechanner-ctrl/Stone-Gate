(function(){
'use strict';
const L=window.RiverLoyalty;
const e=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
function b(label,reply,note,fn,off){
 const n=e('button',null,'road-choice');n.type='button';n.disabled=!!off;
 n.append(e('strong',label),e('small','“'+reply+'”'),e('small',note));n.onclick=fn;return n;
}
function draw(box,s,c,command){
 box.replaceChildren();box.hidden=!s||s.stage>=3||!!s.road?.ending;
 if(box.hidden)return;
 const l=L.raw(s), roles=L.observe(s,c).roles;
 box.append(e('span','COMPANY LOYALTY','label'),e('h2','Who’s still with Rowan?'));
 const list=e('ul');
 for(const q of Object.values(roles)){
  const row=e('li');
  row.append(e('strong',q.label+' · '+q.status));
  if(q.reasons.length)row.append(e('span',' '+q.reasons.join(' ')));
  list.append(row);
 }
 box.append(list);
 if(l.named&&!l.named.settled&&!s.pending){
  const w=l.named;
  box.append(e('h3','A clean release'),e('p',w.names.join(' and ')+' will not sell you to anyone. They will no longer stay on the strength of another promise.'));
  box.append(b('Settle the account','I owe you pay, not another reason to wait.','5 silver. They stay.',()=>command('named','settle'),s.silver<5),
   b('Open the way out','I won’t hold you to a word I couldn’t keep.','They leave. If Nessa goes, her family’s ferry favor closes.',()=>command('named','release')));
 }
 if(l.warning&&!l.decision&&!s.pending){
  box.append(e('h3','The camp warning'),e('p',l.warning.by+': “The Longbows took a meeting with '+(l.warning.rival==='Sable'?'Sable’s lieutenant':'Cael’s pay clerk')+'. Settle this before you put them behind you at a crossing.”'));
  const note=e('details');note.append(e('summary','Strategy note · Second-order thinking'),e('p','A decision about money becomes a decision about loyalty when the people you owe have somewhere else to go. Ask who gets a better option if you do nothing.'));
  const options=e('div',null,'road-options');
  for(const [id,label,reply,terms] of [
   ['pay','Pay and own it','Their back pay comes out of my own purse tonight.','4 silver. They stay for the crossing.'],
   ['release','Cut them loose cleanly','Pay what we owe and let them leave before dawn.','2 silver. Longbows leave without turning on you. Company bond rises.'],
   ['ignore','Leave it unanswered','Keep watch on the horses and let them sleep it off.','Longbows may leave at the next crossing.'],
   ['threaten','Threaten the Longbows','If they take another banner’s coin, bring me their bows.','Company bond falls. They may turn on you at the next crossing.']
  ])options.append(b(label,reply,terms,()=>command('archer',id),s.silver<L.price[id]));
  box.append(note,options);
 }else if(l.decision){
  const copy={pay:'The Longbows were paid. They’ll hold the line for this crossing.',release:'The Longbows took their pay and left camp cleanly.',desert:'Rowan left the warning unanswered. The Longbows may walk at the crossing.',turn:'Rowan threatened the Longbows. The next crossing will test that answer.'};
  box.append(e('p',l.resolved?'The Longbows are gone. Their names remain in the record as departed, not fallen.':copy[l.decision]));
 }
 if(l.resolved&&s.records?.length)box.append(e('p','Bram: “Blood is what you’re handed. A company is what you pay for every Friday.”'));
}
window.RiverLoyaltyUI={draw};
})();
