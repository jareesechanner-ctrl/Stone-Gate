(function(root){
'use strict';
const anchors=(day,remaining,delay,due)=>{
 const before=day+remaining, after=before+delay;
 return {before,after,delta:due-after,arrival:after===due?'On deadline':after<due?'Before deadline':'After deadline'};
};
if(typeof module==='object'&&module.exports){module.exports={anchors};return;}
const D=root.document;
const base=new URL('.',D.currentScript.src);
const art={'factor':'assets/locations/rain-road.webp','ford':'assets/locations/ferry.webp','road':'assets/locations/rain-road.webp'};
const seen=new Set();
let current=null,selection=null,modal=null,acting=false;
const el=(tag,value,css)=>{const node=D.createElement(tag);if(value!=null)node.textContent=value;if(css)node.className=css;return node;};
const addButton=(text,click,css)=>{const b=el('button',text,css);b.type='button';b.onclick=click;return b;};
const day=n=>'Day '+n;
const days=n=>n+' travel day'+(n===1?'':'s');
function build(){
 const dialog=el('dialog',null,'road-dialog');
 if(typeof dialog.showModal!=='function')return null;
 dialog.id='road-encounter-dialog';dialog.setAttribute('aria-labelledby','road-dialog-title');dialog.setAttribute('aria-describedby','road-dialog-copy');
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  const target=current?.trigger;
  if(target?.isConnected)target.focus({preventScroll:true});
 });
 D.body.append(dialog);return dialog;
}
function coin(n){return (n>0?'+':'−')+Math.abs(n)+' camp coin';}
function impacts(o){return [o.coin?coin(o.coin):null,o.energy?'−'+o.energy+' energy':null,o.delay?'+'+days(o.delay):'No delay'].filter(Boolean).join(' · ');}
function draw(wantFocus=false){
 if(!current||!modal)return;
 const {info}=current, action=info.options.find(o=>o.id===selection&&!o.blocked);
 const e=el('div',null,'road-dialog-frame');
 const head=el('header',null,'road-dialog-top');
 head.append(el('strong','Road Encounter · '+day(info.day)),el('span',days(info.remaining)+' left'),el('span','Deadline '+day(info.due),'road-dialog-deadline'));
 const close=addButton('×',()=>modal.close(),'road-dialog-close');close.setAttribute('aria-label','Close road encounter without choosing');head.append(close);e.append(head);
 const body=el('div',null,'road-dialog-body'), left=el('aside',null,'road-dialog-context');
 const img=el('img');
 img.src=new URL(art[info.kind]??art.road,base).href;img.alt='';img.width=420;img.height=252;
 const figure=el('figure');figure.append(img,el('figcaption','On the road to '+info.route));left.append(figure);
 const numbers=el('dl',null,'road-dialog-stats');
 for(const [key,value] of [['Energy',info.energy+' / 3'],['March upkeep',info.upkeep+' camp coin/day'],['Current ETA',day(info.day+info.remaining)]]){
  const row=el('div');row.append(el('dt',key),el('dd',value));numbers.append(row);
 }
 left.append(numbers);
 const right=el('section',null,'road-dialog-details'), h=el('h2',info.title);h.id='road-dialog-title';h.tabIndex=-1;
 const copy=el('p',info.copy,'road-dialog-quote');copy.id='road-dialog-copy';
 right.append(h,copy);
 for(const line of info.lines)right.append(el('p',line,'road-dialog-aside'));
 const options=el('div',null,'road-dialog-actions');options.setAttribute('aria-label','Choose a response');options.setAttribute('role','group');
 for(const o of info.options){
  const timing=anchors(info.day,info.remaining,o.delay,info.due);
  const button=addButton(null,()=>{selection=o.id;draw();D.getElementById('road-option-'+o.id)?.focus({preventScroll:true});},'road-dialog-option');
  button.id='road-option-'+o.id;button.disabled=!!o.blocked;button.setAttribute('aria-pressed',String(action?.id===o.id));
  const head=el('span',null,'road-dialog-option-head');head.append(el('strong',o.label),el('span',impacts(o)));
  button.append(head,el('small','Estimated arrival: '+day(timing.after)+' · '+timing.arrival));
  if(o.wound)button.append(el('small','Risk of a light wound.'));
  if(o.blocked)button.append(el('small',o.blocked,'road-dialog-error'));
  options.append(button);
 }
 right.append(options);
 const note=el('details',null,'road-dialog-strategy');
 note.append(el('summary','Strategy Note · Tempo vs. Mass'),el('p','A detour shifts your arrival, not the deadline. Weigh any reward against the march time and upkeep. At the current rate, an extra travel day costs about '+info.upkeep+' camp coin.'));
 right.append(note);
 const foot=el('footer',null,'road-dialog-footer');
 const read=el('p',action?'Selected: '+action.label+' · Arrival '+day(info.day+info.remaining)+' → '+day(info.day+info.remaining+action.delay):'Choose a response. Closing this pop-up leaves the decision pending.','road-dialog-selection');
 read.setAttribute('role','status');
 const confirm=addButton('Confirm order',()=>{
  if(!action||acting||!current)return;
  const order=current;acting=true;
  try{
   if(order.resolve(action.id)){
    if(current===order){current=null;selection=null;if(modal.open)modal.close();}
    return;
   }
   read.textContent='The saved state changed. Reopen the encounter to check the available options.';
  }finally{acting=false;}
 },'road-dialog-confirm');
 confirm.disabled=!action;
 foot.append(read,confirm);right.append(foot);body.append(left,right);e.append(body);modal.replaceChildren(e);
 if(wantFocus)h.focus({preventScroll:true});
}
function show(owner){
 if(current!==owner||!owner.trigger.isConnected)return;
 if(!owner.valid()){
  if(modal?.open)modal.close();
  return;
 }
 if(!modal)modal=build();if(!modal)return;
 draw();
 if(!modal.open){
  try{modal.showModal();}catch{return;}
  D.getElementById('road-dialog-title')?.focus({preventScroll:true});
 }
}
function attach(host,info,resolve,valid){
 if(typeof root.HTMLDialogElement?.prototype.showModal!=='function')return false;
 const trigger=addButton('Open road encounter',()=>show(owner),'road-dialog-trigger');
 const owner={trigger,info,resolve,valid};
 const same=current?.info.key===info.key;
 if(!same){selection=null;if(modal?.open)modal.close();}
 current=owner;
 const summary=el('div',null,'travel-event road-dialog-inline');
 summary.append(el('span','ROAD ENCOUNTER · '+day(info.day)),el('h4',info.title),el('p','The march is paused until a response is confirmed.'),trigger);host.append(summary);
 if(!seen.has(info.key)){
  queueMicrotask(()=>{
   if(current===owner&&owner.trigger.isConnected&&owner.valid()){show(owner);if(modal?.open)seen.add(info.key);}
  });
 }else if(same&&modal?.open&&!acting){
  // A render can replace the trigger without replacing the open dialog.
  const focus=D.activeElement?.id;
  draw();
  (focus?D.getElementById(focus):null)?.focus({preventScroll:true});
 }
 return true;
}
root.RiverRoadEncounter={attach};
})(typeof window==='object'?window:globalThis);
