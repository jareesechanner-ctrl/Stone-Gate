/* A read-only projection of filed campaign facts. Never reads off-duty scene choices. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.RiverInkWax=api;
})(globalThis,()=>{
 'use strict';
 const get=(o,k)=>o?.[k];
 function entries(s,chapter){
  const r=s?.road??{}, out={promises:[],evidence:[],debts:[],closed:[]};
  const add=(section,title,status,note)=>out[section].push({title,status,note});
  const original=chapter===1?s?.records:s?.previous;
  const approach=r.approach??original?.find(v=>['millbrook','oakenshield'].includes(v.map));
  const promise=r.promise??(s?.interview?.signed?s.interview.answers?.[1]:null);
  const signed=r.contract==='signed'||s?.interview?.signed;
  if(r.contract==='declined'){
   add('closed','Iona’s commission','Declined','Rowan walked away from the hiring table. This is not the same as taking the Oakenshield route.');
  }else if(signed){
   add('promises','Iona’s commission','Signed',promise==='safe-passage'?'Bring the wounded back first; explain any withdrawal.':promise==='delivery'?'Keep the road open as long as the company can hold it; report a withdrawal.':'The commission is on record.');
  }
  if(approach?.map==='millbrook'){
   const delivery=approach.delivery??(approach.contract?.pct===100&&approach.outcome==='won'?'delivered':approach.contract?.partial?'partial':approach.contract?'not-delivered':null);
   add('promises','Millbrook grain',delivery==='delivered'?'Delivered':delivery==='partial'?'Installment only':delivery==='not-delivered'?'Undelivered':'Battle report only',
    delivery==='delivered'?'The battle receipt confirms the full delivery.':delivery==='partial'?'The company earned a checkpoint payment. The grain did not reach its destination.':delivery==='not-delivered'?'The recorded wagons did not complete delivery.':'No grain delivery is attested by this entry.');
  }
  if(approach?.map==='oakenshield'){
   add('evidence','Oakenshield crossing',approach.won||approach.outcome==='won'?'Route secured':'Route not secured','A field result does not identify who authorized the toll.');
  }
  if(r.laterDelivery==='diverted')add('promises','Later grain consignment','Undelivered','The later cargo was diverted to the east mill. The first receipt is unchanged.');
  if(r.witness==='present'||r.witness==='disclosed'||r.witness==='dismissed'){
   add('evidence','Oakenshield toll-clerk',r.witness==='dismissed'?'Set aside':'Testimony',
    r.witness==='dismissed'?'Rowan chose not to rely on this account.':r.witness==='disclosed'?'The clerk disclosed the guild payment. His account is not a signed order.':'The clerk can describe the riders he saw, not who sent them.');
  }
  if((chapter===1&&approach?.contract?.asked)||(chapter===2&&s?.previous?.[0]?.contract?.asked)||(chapter===3&&s?.earlierToll==='harl')){
   add('evidence','Harl at Millbrook','Account only','Iona’s clerk saw Harl take flour, not who authorized it.');
  }
  const dispatch=(chapter===2?s?.records?.at(-1)?.dossier:s?.priorReport);
  if(chapter>1&&['dispatch','not-extracted','dispatch-missing'].includes(dispatch?.kind)){
   add('evidence','Ashenford dispatch',dispatch.kind==='dispatch'?'Recovered':dispatch.kind==='not-extracted'?'Not extracted':'Missing',
    dispatch.kind==='dispatch'?'There is a document to read. It does not establish who paid the toll.':'No dispatch was brought to the hearing.');
  }
  if(chapter===3&&s?.decisions?.intel==='verify')add('evidence','Toll records','Checked','Rowan paid to check the claim against toll records. This is separate from the battlefield result.');
  if(r.ferry==='burned')add('closed','Nessa’s family crossing','Unavailable','Rowan no longer has access through this family tie.');
  if(r.ferry==='owed'||(r.ferry==='burned'&&r.choices?.ferry==='credit'))add('debts','Nessa’s family crossing','Favor owed','The crossing was taken on credit. Renown does not settle that obligation.');
  else if(r.ferry==='repaid')add('debts','Nessa’s family crossing','Repaid','The favor was settled.');
  else if(['pay','tally'].includes(get(r.choices,'ferry')))add('debts','Nessa’s family crossing','Settled at the landing','The crossing used '+(r.choices.ferry==='pay'?'silver.':'a guild tally.'));
  if(r.repairBill==='town')add('debts','Riverbend boat repair','Left with the town','The boat stays ashore; its owner is still waiting.');
  if(r.broker==='closed')add('closed','The broker’s offer','Refused','That offer will not reopen.');
  if(r.parley==='closed')add('closed','Cael’s private parley','Refused','Rowan pulled back from the yard. This offer is closed.');
  if(r.royalAudience==='closed')add('closed','The siblings’ private audience','Unanswered','The siblings presented their terms without Rowan.');
  if(chapter===1&&s?.millbrook?.step==='declined')add('closed','Millbrook escort bid','Declined','This closes the escort bid, not Iona’s wider commission.');
  return out;
 }
 const labels={promises:'Promises & receipts',evidence:'Evidence & testimony',debts:'Debts & favors',closed:'Closed doors'};
 function install(button,read,chapter){
  if(!button)return;
  const d=document.createElement('dialog');d.className='ink-wax';d.setAttribute('aria-labelledby','ink-wax-heading');
  const make=(tag,copy)=>{const e=document.createElement(tag);e.textContent=copy??'';return e;};
  const top=make('header'),titles=make('div'),kicker=make('small','THE COMPANY RECORD'),h=make('h2','Ink & Wax Ledger'),close=make('button','Close ledger'),body=make('div');
  body.className='ink-wax-body';h.id='ink-wax-heading';close.type='button';close.autofocus=true;
  close.addEventListener('click',()=>d.close());d.addEventListener('close',()=>button.focus());
  d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close();}});
  titles.append(kicker,h);top.append(titles,close);d.append(top,body);document.body.append(d);
  button.setAttribute('aria-haspopup','dialog');
  button.addEventListener('click',()=>{
   const data=entries(read(),chapter);
   body.replaceChildren(make('p','Filed facts from this campaign. A victory can open a road without proving who gave the order.'));
   for(const [key,title] of Object.entries(labels)){
    const section=make('section');section.append(make('h3',title));
    if(!data[key].length)section.append(make('p','Nothing filed here yet.'));
    for(const row of data[key]){
     const article=make('article'),mark=make('small',row.status);
     article.append(make('h4',row.title),mark,make('p',row.note));section.append(article);
    }
    body.append(section);
   }
   if(!d.open)d.showModal();
  });
 }
 return {entries,install};
});
