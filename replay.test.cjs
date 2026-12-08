const {test}=require('node:test');
const assert=require('node:assert/strict');
global.StoneCraft=require('./craft.js');
require('./battle.js');
const O=require('./orders.js');

const BATTLE_TICKS=60*30;
// Frame lengths in seconds. "uneven" is a fixed pattern, so every run is the same.
const SCHEDULES={
 '60 fps':{frames:[1/60],speed:1},
 '144 fps':{frames:[1/144],speed:1},
 '2x speed':{frames:[1/60],speed:2},
 'uneven':{frames:[.004,.031,.0167,.09,.001,.045],speed:1}
};
// Player orders by tick: enough to cross the wall, change formation and use an ability.
const SCRIPT={
 0:[{type:'move',squad:'bow',x:308,y:494},{type:'start'},{type:'command',squad:'ward',target:'ram'},{type:'command',squad:'vane',target:'tower'}],
 200:[{type:'formation',squad:'vane',name:'guard'}],
 450:[{type:'ability',squad:'bow'}],
 800:[{type:'command',squad:'vane',target:'tower'},{type:'command',squad:'pike',target:'redsouth'}]
};
/** Plays SCRIPT as a person would: orders arrive between frames, whatever their length. */
function playLive({frames,speed}){
 const session=O.create();
 const waiting=Object.entries(SCRIPT).map(([tick,orders])=>({tick:Number(tick),orders}));
 for(let i=0;session.tick<BATTLE_TICKS;i++){
  while(waiting.length&&session.tick>=waiting[0].tick)for(const order of waiting.shift().orders)O.issue(session,order);
  assert.ok(session.state.mode==='battle','battle ended before the script did');
  O.advance(session,frames[i%frames.length],speed);
 }
 return session;
}
function playBack(record,{frames,speed}){
 const session=O.playback(record);
 for(let i=0;session.tick<record.ticks&&i<100000;i++)O.advance(session,frames[i%frames.length],speed);
 return session;
}

test('one replay gives identical state at 1x, 2x and uneven frame times',()=>{
 const live=playLive(SCHEDULES['uneven']);
 const record=JSON.parse(JSON.stringify(O.record(live)));
 const expected=O.hash(live.state);
 assert.equal(O.hash(O.replay(record).state),expected,'straight replay');
 for(const [name,schedule] of Object.entries(SCHEDULES)){
  const again=playBack(record,schedule);
  assert.equal(again.tick,record.ticks,name+' tick count');
  assert.equal(O.hash(again.state),expected,name);
 }
});
test('the seed and the orders both change the battle, so the comparison is not vacuous',()=>{
 const record=O.record(playLive(SCHEDULES['60 fps']));
 const base=O.hash(O.replay(record).state);
 assert.notEqual(O.hash(O.replay({...record,seed:record.seed+1}).state),base);
 assert.notEqual(O.hash(O.replay({...record,orders:record.orders.slice(0,-1)}).state),base);
});
test('orders given while no tick runs are applied at once and replay in the same order',()=>{
 const session=O.create();
 assert.equal(O.issue(session,{type:'engine',id:'ladder'}),false,'over the 8 point budget');
 assert.equal(O.issue(session,{type:'engine',id:'tower'}),true);
 assert.equal(O.issue(session,{type:'engine',id:'ladder'}),true);
 O.issue(session,{type:'start'});
 O.advance(session,.05);
 const tick=session.tick;
 O.issue(session,{type:'formation',squad:'pike',name:'column'});
 assert.equal(session.state.squads.find(q=>q.id==='pike').formation,'column');
 assert.equal(session.tick,tick);
 const again=O.replay(O.record(session));
 assert.equal(O.hash(again.state),O.hash(session.state));
 assert.deepEqual(again.state.craft.filter(c=>c.enabled).map(c=>c.id),['ram','ladder']);
});
test('a long stall does not fast-forward the battle, and enemy squads take no player orders',()=>{
 const session=O.create();
 O.issue(session,{type:'start'});
 O.advance(session,30);
 assert.ok(session.tick<=Math.round(O.MAX_FRAME/O.TICK));
 assert.equal(O.issue(session,{type:'formation',squad:'redgate',name:'column'}),false);
 assert.equal(O.issue(session,{type:'nonsense'}),false);
});
