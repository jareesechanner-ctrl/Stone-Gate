'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'camp-ui.js'),'utf8');
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attributes={};this.hidden=false;this.textContent='';this.classList={toggle(){}};}
 setAttribute(k,v){this.attributes[k]=v;}
 append(...nodes){this.children.push(...nodes);}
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
const doc={getElementById:id=>nodes[id]||all().find(n=>n.id===id),createElement:tag=>new Node(tag),querySelectorAll:()=>all().filter(n=>n.dataset.campAction)};
const keep=new Map(),storage={getItem:k=>keep.get(k)??null,setItem:(k,v)=>keep.set(k,v),removeItem:k=>keep.delete(k)};
let locked=false;
const issued=[],events={};
const view={day:4,energy:3,coin:4,trust:2,drill:0,brief:'The path has a toll.',log:['Asta fell on the field.'],
 people:[{id:'mara',name:'Rook',role:'Vanguard',slot:'shield',state:'ready',portrait:'portraits/rook.webp',trust:2,line:'I keep the watch.',conversations:[{id:'listen',title:'The quiet bank',setup:'Rook sets down a stone.',answered:false,model:['Value of information','Ask what would change the order.','Check the budget before bidding.'],replies:[{id:'principled',tone:'Principled',line:'Which bank stays shallow?',energy:1,coin:0,applied:{trust:1,company:0}}]}]},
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
const w={localStorage:storage,RiverCompany:C,matchMedia:()=>({matches:false}),addEventListener:(name,f)=>events[name]=f};
vm.runInNewContext(src,{window:w,document:doc,location:{search:'?chapter=claim'},URLSearchParams,Set,Map,Object,Number,String,JSON,Boolean});
assert.equal(nodes.chapterBack.href,'../claim/');
assert.equal(nodes.day.textContent,'Camp · Day 4');
assert.equal(nodes.rosterCounts.textContent,'1 ready · 1 wounded · 1 fallen');
assert.match(text(nodes.names),/Asta/);
assert.deepEqual(tree(nodes.profile).filter(n=>n.tag==='img').map(n=>n.src),['portraits/rook.webp']);
assert.match(text(nodes.journal),/Asta fell/);
assert.equal(byAction('train').disabled,false);
byAction('train').onclick();assert.match(nodes.notice.textContent,/wet/);assert.equal(JSON.parse(keep.get(C.SAVE)).energy,3,'failed actions must not spend');
assert.match(text(nodes.profile),/Which bank stays shallow/);assert.match(text(nodes.profile),/Principled.*1 energy.*personal trust/);assert.match(text(nodes.profile),/Strategy note · Value of information/);
byAction('reply-mara:listen:principled').onclick();
assert.equal(JSON.parse(keep.get(C.SAVE)).energy,2);
assert.equal(byAction('reply-mara:listen:principled'),undefined);
assert.match(text(nodes.profile),/shallow/);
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
