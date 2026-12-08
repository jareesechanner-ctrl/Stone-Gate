const {test}=require('node:test');
const assert=require('node:assert/strict');
const {newCraft,tick,assign,routeReady,statusLabel}=require('./craft.js');
function setup(){
 const u={id:'u',team:'blue',role:'infantry',morale:100,x:240,y:367,orders:[]},events=[];
 const state={craft:newCraft(),squads:[u],gates:{outer:120,inner:130},time:0};
 let pressure=0;
 const [ram,ladder,tower]=state.craft;
 function run(machine,seconds,follow=true){
  for(let i=0;i<Math.round(seconds*20);i++){
   if(follow){u.x=machine.x;u.y=machine.y;}
   tick(state,.05,{count:()=>18,say:m=>events.push(m),underFire:c=>c===machine?pressure:0});
   if(!state.paused)state.time+=.05;
  }
 }
 return {state,u,ram,ladder,tower,run,events,pressure:n=>{pressure=n;}};
}
test('only enabled craft get a viable infantry crew and no one pushes from a distance',()=>{
 const {state,u,ram,ladder,run}=setup();
 u.role='archers';assert.equal(assign(state,u,'ram'),false);
 u.role='swords';ram.enabled=false;assert.equal(assign(state,u,'ram'),false);
 ram.enabled=true;assert.equal(assign(state,u,'ram'),true);
 u.x=0;run(ram,1,false);assert.equal(ram.x,240);
 run(ram,1);assert.ok(ram.x>240);
 assert.equal(assign(state,u,'ladder'),true);
 assert.equal(ram.crew,null);
 assert.equal(statusLabel(ram),'Crew lost');
 assert.equal(ladder.crew,'u');
});
test('a paused ram does not move; after approach and setup it can breach only the outer gate',()=>{
 const {state,u,ram,run,events}=setup();
 assign(state,u,'ram');
 state.paused=true;run(ram,30);assert.equal(ram.x,240);assert.equal(state.gates.outer,120);
 state.paused=false;run(ram,6.4);assert.equal(state.gates.outer,120);
 run(ram,16);assert.equal(state.gates.outer,0);assert.equal(state.gates.inner,130);
 assert.equal(ram.status,'spent');assert.deepEqual(u.orders,[]);
 assert.ok(events.some(e=>e.includes('breached')));
});
test('a ladder needs setup, releases its crew, and only sustained pressure repels it',()=>{
 const {state,u,ladder,run,pressure}=setup();
 assign(state,u,'ladder');run(ladder,4);
 assert.equal(routeReady(ladder),false);
 run(ladder,4);assert.equal(routeReady(ladder),true);assert.deepEqual(u.orders,[]);
 pressure(1);run(ladder,3.9);assert.equal(routeReady(ladder),true);
 pressure(0);run(ladder,.1);pressure(1);run(ladder,3.9);assert.equal(routeReady(ladder),true);
 run(ladder,.1);assert.equal(ladder.status,'repelled');assert.equal(routeReady(ladder),false);
});
test('a routed crew drops a tower and a destroyed tower cannot be assigned',()=>{
 const {state,u,tower,run,pressure}=setup();
 assign(state,u,'tower');run(tower,2);const x=tower.x;
 u.routed=true;run(tower,4);assert.equal(tower.crew,null);assert.equal(tower.x,x);
 u.routed=false;pressure(8);run(tower,7);
 assert.equal(tower.status,'destroyed');assert.equal(assign(state,u,'tower'),false);
});
