/* Presentation only. This reads but never changes the chapter's save. */
(function(root){
'use strict';
const saves={
 one:'riverbend.campaign.chapter-one.v1',
 two:'riverbend.campaign.succession.v1',
 three:'riverbend.campaign.claim.v1'
};
const books={
 one:{number:'I',title:'The Captain for Hire',place:'Briar-Ridge · Riverbend Realm',
  blurb:'Rowan needs enough work to get his company through winter without going back to his family. Before he can ask the factor at Gate Ward for a contract, Tarin brings him trouble from the quarry.',
  rows:[['Opening','A plea from Tarin at Briar-Ridge'],['Ahead','Gate Ward and the hiring table']],cta:'Begin Chapter I'},
 two:{number:'II',title:'The Price of a Crown',place:'Riverbend · The council road',
  blurb:'Rowan’s siblings dispute the seal. His name still carries more weight at a pay table than in a throne room. Before anyone asks him to choose a crown, he has to choose whose work to take.',
  rows:[['Opening','An audience over the crossing'],['The stakes','Contracts, witnesses and divided loyalties']],cta:'Enter Chapter II'},
 three:{number:'III',title:'The Crown’s Claim',place:'The Riverbend Realm · A claim in dispute',
  blurb:'The realm has heard enough promises. To make a claim stick, Rowan needs people willing to stand behind it when the road closes and the purse runs thin.',
  rows:[['Opening','Bring your claim before the Houses'],['The stakes','Build a coalition and answer the field report']],cta:'Enter Chapter III'}
};
function firstVisit(chapter,search,storage){
 const flags=new URLSearchParams(search);
 if(!Object.hasOwn(books,chapter)||!storage||[...flags].some(([k,v])=>k!=='crisis'||v!=='1'))return false;
 try{
  const index=Object.keys(saves).indexOf(chapter);
  // A later chapter already underway is also a campaign in progress.
  return !storage.getItem(saves[chapter]+'.preludeSeen')&&Object.values(saves).slice(index).every(key=>storage.getItem(key)===null&&storage.getItem(key.replace('.v1','.crisis.v1'))===null);
 }catch{return false;}
}
if(typeof module==='object'&&module.exports){module.exports={firstVisit,books};return;}
const doc=root.document, chapter=doc.currentScript?.dataset.chapter, book=books[chapter];
if(!book)return;
let storage=null;try{storage=root.localStorage;}catch{}
if(!firstVisit(chapter,root.location.search,storage))return;
const create=(tag,copy,css)=>{const n=doc.createElement(tag);if(copy)n.textContent=copy;if(css)n.className=css;return n;};
const dialog=create('dialog',null,'chapter-prelude chapter-prelude--'+chapter);
dialog.setAttribute('aria-labelledby','chapter-prelude-heading');
dialog.setAttribute('aria-describedby','chapter-prelude-description');
const frame=create('div',null,'chapter-prelude-frame'),art=create('div',null,'chapter-prelude-art'),content=create('div',null,'chapter-prelude-content');
art.setAttribute('aria-hidden','true');
const header=create('p','Houses of Riverbend  ·  Chapter '+book.number,'chapter-prelude-kicker');
const h=create('h2',book.title);h.id='chapter-prelude-heading';
const place=create('p',book.place,'chapter-prelude-location');
const p=create('p',book.blurb,'chapter-prelude-blurb');p.id='chapter-prelude-description';
const details=create('dl',null,'chapter-prelude-details');
for(const [key,value] of book.rows){const row=create('div');row.append(create('dt',key),create('dd',value));details.append(row);}
const go=create('button',book.cta,'chapter-prelude-go');go.type='button';go.autofocus=true;
const dismiss=create('button','×','chapter-prelude-close');dismiss.type='button';dismiss.setAttribute('aria-label','Close chapter overview');
const close=()=>dialog.close();go.onclick=close;dismiss.onclick=close;
dialog.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>=rect.right||e.clientY<rect.top||e.clientY>=rect.bottom)close();}});
dialog.addEventListener('close',()=>{
 try{storage.setItem(saves[chapter]+'.preludeSeen','1');}catch{}
 dialog.remove();
 const target=doc.querySelector('main h1, main h2');
 if(target){if(!target.hasAttribute('tabindex'))target.tabIndex=-1;target.focus({preventScroll:true});}
});
content.append(header,h,place,p,details,go);frame.append(art,content,dismiss);dialog.append(frame);doc.body.append(dialog);
try{dialog.showModal();}catch{dialog.remove();}
})(typeof window==='object'?window:globalThis);
