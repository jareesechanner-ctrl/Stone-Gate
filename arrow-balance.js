/* Additional physical arrow cover for soldiers already posted at the west parapet.
 * Elevation, formation shields, and ordinary arrow damage are handled separately. */
(function(global){
'use strict';
const M=global.StoneMap||(typeof require==='function'?require('./map-data.js'):null);
const westMasonry=M.walls.filter(w=>!w.gate&&w.x0===405&&w.x1===453);
const posted=new Set(M.wallWalk.nodes);
const exposed=new Set(['CROSS','RETREAT','FLEE']);
const COVER=.50;
function scale(s,attacker,arrowFrom,defender,target){
 if(!s||!attacker||!defender||!arrowFrom||!target||attacker.team===defender.team)return 1;
 if(arrowFrom.z!==0||target.z!==1||defender.z!==1||defender.travel||
  defender.rout||defender.moving||!posted.has(defender.node)||exposed.has(defender.orders?.[0]?.type))return 1;
 const {x,y}=target, dx=x-arrowFrom.x;
 const {x:wallX,y:wallY}=M.wallWalk;
 if(x<wallX[0]||x>wallX[1]||y<wallY[0]||y>wallY[1]||dx<=0)return 1;
 const blocked=westMasonry.some(w=>{
  if(arrowFrom.x>=w.x0)return false;
  const atFace=arrowFrom.y+(y-arrowFrom.y)*(w.x0-arrowFrom.x)/dx;
  return atFace>w.y0&&atFace<w.y1;
 });
 return blocked?COVER:1;
}
const balance={scale};
global.StoneArrowBalance=balance;
if(typeof module!=='undefined')module.exports=balance;
})(typeof window==='undefined'?globalThis:window);
