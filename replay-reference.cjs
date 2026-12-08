// Reference battles: fixed orders with state fingerprints every 300 ticks.
// A change that should not alter behaviour must leave them alone. After a deliberate
// gameplay change run: node replay-reference.cjs --update
const fs=require('node:fs'),path=require('node:path');
global.StoneCraft=require('./craft.js');
require('./battle.js');
const O=require('./orders.js');
const FILE=path.join(__dirname,'replay-reference.json'),EVERY=300;
/** Replays a record and returns [tick, hash] pairs, ending on its last tick. */
function checkpoints(record){
 const session=O.playback(record),out=[[0,O.hash(session.state)]];
 while(O.step(session))if(session.tick%EVERY===0||session.tick===record.ticks)out.push([session.tick,O.hash(session.state)]);
 return out;
}
const load=()=>JSON.parse(fs.readFileSync(FILE,'utf8'));
if(require.main===module&&process.argv[2]==='--update'){
 const battles=load().map(b=>({...b,checkpoints:checkpoints(b.record)}));
 fs.writeFileSync(FILE,JSON.stringify(battles)+'\n');
 console.log('Updated '+battles.length+' reference battles.');
}
module.exports={checkpoints,load};
