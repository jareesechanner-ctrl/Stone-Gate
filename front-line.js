/* Read-only projection of defense reports into map sectors. Never invents strength or updates combat state. */
(function(global){
'use strict';
const X=(global.StoneMap||require('./map-data.js')).castleX;
const marks={
 north:{edge:[[425,167],[425,238]],pin:[361,175],short:'North'},
 south:{edge:[[425,462],[425,533]],pin:[358,535],short:'South'},
 gate:{edge:[[X(471),335],[X(471),395]],pin:[X(518),418],short:'Gate'},
 keep:{edge:[[X(861),297],[X(861),375]],pin:[X(924),401],short:'Keep'}
};
const styles={
 held:{name:'Held',color:'#a6dec8',dash:[],rank:0},
 pressured:{name:'Pressured',color:'#f6d28d',dash:[8,5],rank:3},
 breaking:{name:'Strained',color:'#ffac94',dash:[3,4],rank:5},
 open:{name:'Open post',color:'#d5b7ad',dash:[2,7],rank:2},
 retreat:{name:'Withdrawing',color:'#a8d7f3',dash:[10,5],rank:4},
 fire:{name:'Arrow fire',color:'#ffd077',dash:[5,4],rank:7}
};
const pct=x=>Math.round((Number.isFinite(x)?Math.max(0,Math.min(1,x)):0)*100);
function read(report){
 const sectors=(report?.sites||[]).filter(s=>Object.hasOwn(marks,s.id)).map(s=>{
  const underFire=!!s.underFire;
  const p=pct(s.pressure), c=pct(s.cohesion), holding=!!s.holder;
  const status=s.state==='lost'?'open':s.state==='falling-back'?'retreat':!holding?'open':
   s.state==='warning'||c<36?'breaking':s.state==='pressured'||p>=40?'pressured':'held';
  const style=styles[status], marker=marks[s.id];
  return {id:s.id,name:s.name,short:marker.short,p,c,holding,underFire,status,label:style.name,style,
    edge:marker.edge,pin:marker.pin,holderName:s.holderName||'',strength:Number.isFinite(s.holderCount)?s.holderCount:null,
    capacity:Number.isFinite(s.holderSize)?s.holderSize:null,rank:(underFire?styles.fire.rank:style.rank)+p/100};
 });
 const ranked=sectors.filter(s=>s.underFire||['breaking','pressured','retreat'].includes(s.status)).sort((a,b)=>b.rank-a.rank||a.id.localeCompare(b.id));
 const a=ranked[0];
 const alert=a?{id:a.id,tone:a.underFire?'fire':a.status,text:a.name+' · '+(a.underFire?'Arrow fire':a.label),detail:a.holding&&a.strength!==null&&a.capacity!==null?a.strength+'/'+a.capacity+' standing':a.holding?a.c+'% cohesion':'No holder'}:null;
 return {sectors,alert};
}
const api={read,styles};
global.StoneFrontLine=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);