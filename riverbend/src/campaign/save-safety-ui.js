(()=>{'use strict';
const S=window.RiverSave, head=document.querySelector('.masthead,.mast');if(!S||!head)return;
let store;try{store=localStorage;void store.length;}catch{return;}
const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
const here=new URL(location.href), start=new URL(here.pathname.includes('/campaign/')?here.pathname.split('/campaign/')[0]+'/campaign/':'/campaign/',here);
const wrap=el('details');wrap.className='save-portfolio';const summary=el('summary','Resume & Save');wrap.append(summary);
const info=el('p'), link=el('a','Continue campaign'),note=el('p');note.setAttribute('role','status');
const controls=el('div'), exp=el('button','Export save'),imp=el('button','Import save'),file=el('input'),newRun=el('button','Start Chapter I · Day 1');
newRun.type='button';newRun.className='campaign-start-fresh';
file.type='file';file.accept='.json,application/json';file.hidden=true;exp.type=imp.type='button';
function refresh(){const r=S.resume(store);summary.textContent='Resume & Save · Day '+r.day;
 info.textContent=r.promise+' · '+(r.due?r.due.label+' due Day '+r.due.day+(r.day>r.due.day?' (overdue)':''):'No current deadline');
 link.href=new URL(r.path,start);link.textContent=r.chapter?'Continue · '+r.chapter:'Open Chapter I';
}
exp.onclick=()=>{try{
 const url=URL.createObjectURL(new Blob([S.backup(store)],{type:'application/json'})), a=el('a');
 a.href=url;a.download='Riverbend-save.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);note.textContent='Save exported.';
 }catch(e){note.textContent=e.message;}};
imp.onclick=()=>file.click();
file.onchange=async()=>{const f=file.files?.[0];file.value='';if(!f)return;try{
 if(f.size>5_000_000)throw Error('This file is too large to be a Riverbend backup. Your save was not changed.');
 const value=await f.text();S.parse(value);
 if(!confirm('Replace this browser’s Riverbend campaign with the backup? Export your current save first if you want to keep it.'))return;
 S.restore(store,value);const r=S.resume(store);const url=new URL(r.path,start);url.searchParams.set('saveRestored','1');location.assign(url);
 }catch(e){note.textContent=e.message;}};
function confirmRun(copy,actionLabel,fn){
 const dialog=el('dialog');dialog.className='campaign-save-dialog';const title=el('h2',actionLabel);title.id='campaignSaveTitle';dialog.setAttribute('aria-labelledby',title.id);
 const para=el('p',copy), cancel=el('button','Keep playing'), go=el('button',actionLabel);
 cancel.type=go.type='button';cancel.onclick=()=>dialog.close();
 const buttons=el('div');buttons.append(cancel,go);dialog.append(title,para,buttons);
 const focus=document.activeElement;dialog.addEventListener('close',()=>{dialog.remove();focus?.focus();},{once:true});
 go.onclick=()=>{try{fn();dialog.close();}catch(e){dialog.close();note.textContent=e.message;}};
 document.body.append(dialog);dialog.showModal();
}
newRun.onclick=()=>confirmRun('Start at Briar-Ridge with a fresh company and clock. Any current campaign is archived in this browser under Saved Runs. This does not affect other devices.',
 'Start Chapter I on Day 1',()=>{S.startFresh(store);location.assign(start);});
const shelf=el('details');shelf.className='saved-runs';const shelfName=el('summary','Saved Runs'), rows=el('div');shelf.append(shelfName,rows);
function drawShelf(){
 const runs=S.archives(store);shelfName.textContent='Saved Runs'+(runs.length?' ('+runs.length+')':'');
 rows.replaceChildren();
 if(!runs.length){rows.append(el('p','No archived runs in this browser.'));return;}
 for(const item of runs){
  const line=el('p'), b=el('button','Restore'), out=el('button','Download backup');
  b.type=out.type='button';
  line.append(el('span',item.chapter+' · Day '+item.day+' · '+new Date(item.stored).toLocaleString()),b,out);rows.append(line);
  b.onclick=()=>confirmRun('Your current run will be archived before this one is restored.','Restore this run',()=>{
   S.restoreArchive(store,item.key);const r=S.resume(store);const dest=new URL(r.path,start);dest.searchParams.set('saveRestored','1');location.assign(dest);
  });
  out.onclick=()=>{const u=URL.createObjectURL(new Blob([item.file],{type:'application/json'})),a=el('a');
   a.href=u;a.download='Riverbend-Day-'+item.day+'-archive.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);};
 }
}
shelf.ontoggle=()=>{if(shelf.open)drawShelf();};
controls.append(newRun,exp,imp,file);wrap.append(info,link,controls,shelf,note);head.after(wrap);drawShelf();
wrap.ontoggle=refresh;window.addEventListener('storage',refresh);
document.addEventListener('click',()=>queueMicrotask(refresh));
if(here.searchParams.has('saveRestored')){wrap.open=true;note.textContent='Save imported. Your campaign is ready to resume.';here.searchParams.delete('saveRestored');history.replaceState(null,'',here);}
refresh();
})();
