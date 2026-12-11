'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'camp-ui.js'),'utf8');
const deck=fs.readFileSync(path.join(__dirname,'../scene-deck.js'),'utf8');
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attributes={};this.hidden=false;this.textContent='';this.classList={toggle(){}};this.style={setProperty(){}};this.listeners={};}
 get childElementCount(){return this.children.length;}
 get isConnected(){return Boolean(this.up);}
 addEventListener(k,f){this.listeners[k]=f;}
 showModal(){this.open=true;}
 close(){this.open=false;this.listeners.close?.();}
 querySelector(q){if(q===':scope > .scene-deck')return this.children.find(n=>n.className?.split(' ').includes('scene-deck'));return undefined;}
 remove(){this.up.children=this.up.children.filter(n=>n!==this);this.up=null;}
 prepend(n){n.up=this;this.children.unshift(n);}
 setAttribute(k,v){this.attributes[k]=v;}
 append(...nodes){nodes.forEach(n=>n.up=this);this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 focus(){}
 scrollIntoView(){}
}
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const nodes=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,new Node('div')]));
const tree=n=>[n,...n.children.flatMap(tree)];
const all=()=>Object.values(nodes).flatMap(tree);
const text=n=>tree(n).map(x=>x.textContent).join(' ');
const byAction=(id)=>all().find(n=>n.dataset.campAction===id);
const doc={currentScript:{src:'https://example.test/campaign/scene-deck.js'},getElementById:id=>nodes[id]||all().find(n=>n.id===id),createElement:tag=>new Node(tag),querySelectorAll:()=>all().filter(n=>n.dataset.campAction)};
const keep=new Map(),storage={getItem:k=>keep.get(k)??null,setItem:(k,v)=>keep.set(k,v),removeItem:k=>keep.delete(k)};
let locked=false;
const issued=[],events={};
const view={day:4,energy:3,coin:4,trust:2,drill:0,brief:'The path has a toll.',log:['Asta fell on the field.'],
 people:[{id:'mara',name:'Rook',role:'Vanguard',slot:'shield',state:'ready',portrait:'portraits/rook.webp',trust:2,line:'I keep the watch.',conversations:[{id:'listen',title:'The quiet bank',setup:'Rook sets down a stone.',answered:false,model:['Value of information','Ask what would change the order.','Check the budget before bidding.'],replies:[{id:'principled',tone:'Principled',line:'Which bank stays shallow?',energy:1,coin:0,applied:{trust:1,company:0}},{id:'guarded',tone:'Guarded',line:'We can listen tomorrow.',energy:1,coin:0,applied:{trust:0,company:0}}]}]},
  {id:'edwin',name:'Isel',role:'Archer',slot:'bow',state:'wounded',portrait:'portraits/isel.webp',topics:[]},
  {id:'asta',name:'Asta',role:'Pikeman',slot:'pike',state:'dead',portrait:'portraits/rook.webp',topics:[]}],
 encounter:{title:'A light at the hedge',text:'You hear a traveler knocking.',options:[{id:'listen',label:'Listen',details:'A warning.',cost:1}]},
 vacancies:[{slot:'pike',label:'a pikeman'}]};
const C={SAVE:'company-test',fresh:()=>structuredClone(view),read:r=>r?JSON.parse(r):structuredClone(view),locked:()=>locked,view:s=>s,
 act:(s,o)=>{
  issued.push(o);
  if(o.type==='train')return {ok:false,message:'The ground is too wet.'};
  s.energy-=1;
  if(o.type==='reply'){assert.equal(o.id,'mara:listen:principled');const t=s.people[0].conversations[0];t.answered=true;t.memory={line:t.replies[0].line,tone:'Principled',copy:'I know where the bank is shallow.',energy:1,coin:0,trust:1,company:0};}
  if(o.type==='treat'){s.people[1].state='ready';s.coin-=1;}
  if(o.type==='encounter')s.encounter=null;
  return {ok:true,state:s,message:'Recorded.'};
 }};
const w={localStorage:storage,RiverCompany:C,RiverScenery:{url:id=>id+'.webp'},matchMedia:()=>({matches:false}),addEventListener:(name,f)=>events[name]=f};
w.document=doc;vm.runInNewContext(deck,{globalThis:w,URL}); // Shared scene's real card selection/confirm handlers.
vm.runInNewContext(src,{window:w,document:doc,location:{search:'?chapter=claim'},URLSearchParams,Set,Map,Object,Number,String,JSON,Boolean});
assert.equal(nodes.chapterBack.href,'../claim/');
assert.equal(nodes.day.textContent,'Camp · Day 4');
assert.equal(nodes.rosterCounts.textContent,'1 ready · 1 wounded · 1 fallen');
assert.match(text(nodes.names),/Asta/);
assert.deepEqual(tree(nodes.profile).filter(n=>n.tag==='img').map(n=>n.src),['portraits/rook.webp']);
assert.match(text(nodes.journal),/Asta fell/);
assert.equal(byAction('train').disabled,false);
byAction('train').onclick();assert.match(nodes.notice.textContent,/wet/);assert.equal(JSON.parse(keep.get(C.SAVE)).energy,3,'failed actions must not spend');
assert.doesNotMatch(text(nodes.profile),/Which bank stays shallow/,'spoken lines should not crowd the roster');
let openFire=byAction('talk-mara');assert(openFire);
openFire.onclick();assert.equal(nodes.campFireDialog.open,true);
assert.match(text(nodes.campFireDeck),/Which bank stays shallow/);
assert.match(text(nodes.campFireDeck),/Principled.*1 energy.*personal trust/);
assert.match(text(nodes.campFireDeck),/Strategy note · Value of information/);
const findClass=tag=>tree(nodes.campFireDeck).find(n=>n.className?.split(' ').includes(tag));
assert(findClass('sd-primary').disabled);
findClass('sd-card').onclick();assert.equal(issued.filter(o=>o.type==='reply').length,0,'selection is not confirmation');
assert.equal(JSON.parse(keep.get(C.SAVE)).energy,3,'selection does not spend');
nodes.campFireClose.onclick();assert.equal(nodes.campFireDialog.open,false);
assert.equal(JSON.parse(keep.get(C.SAVE)).energy,3,'closing with a selected card does not spend');
openFire.onclick();assert(findClass('sd-primary').disabled,'a new opening starts with no selected reply');
findClass('sd-card').onclick();findClass('sd-primary').onclick();
assert.equal(JSON.parse(keep.get(C.SAVE)).energy,2);
assert.equal(findClass('sd-card'),undefined);
assert.match(text(nodes.campFireDeck),/I know where the bank is shallow/);
assert.match(text(nodes.campFireDeck),/Recorded reply/);
nodes.campFireClose.onclick();
nodes.roster.children[1].onclick();
assert.match(text(nodes.profile),/Tend wound/);
byAction('treat-edwin').onclick();
assert.equal(JSON.parse(keep.get(C.SAVE)).coin,3);
assert.equal(nodes.rosterCounts.textContent,'2 ready · 0 wounded · 1 fallen');
nodes.roster.children[2].onclick();
assert(!tree(nodes.profile).some(n=>n.tag==='img'),'no false named portrait');
assert.match(text(nodes.profile),/stays on the memorial/);
locked=true;byAction('encounter-listen').onclick();
assert(!issued.some(o=>o.type==='encounter'));assert.equal(nodes.lock.hidden,false);
assert(byAction('encounter-listen').disabled);
locked=false;events.storage();
byAction('encounter-listen').onclick();
assert.equal(nodes.encounter.hidden,true);
assert.equal(JSON.parse(keep.get(C.SAVE)).energy,0);
assert(byAction('train').disabled);
console.log('PASS camp navigation, roster, memorial, talk and treatment, truthful portrait use, independent encounter, pending lock and no failed spend');
