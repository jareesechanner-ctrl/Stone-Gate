/* First-to-three challenge staging only. The game owns the score and terms. */
(function(root){
'use strict';
const OPEN=.52,SPAN=2.12,CHECK=.56,TOUCH=1.21,clamp=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,t)=>{t=clamp(t);return a+(b-a)*t*t*(3-2*t)};
const K=root.ShortKingsDuelAtlas;
let image=null;
function requestArt(){if(K&&!image){image=new Image();image.src=K.url;}}
const loaded=()=>!!image?.naturalWidth;
const longId=people=>people.map(v=>+!!v.longSword).join('');
function render({c,w,h},bout,elapsed,quiet=false){
 requestArt();
 const people=[bout.ours,bout.rival],beats=bout.beats;
 const i=Math.min(beats.length-1,Math.max(0,Math.floor((elapsed-OPEN)/SPAN)));
 const beat=beats[i],scorer=+(beat.scorer!==people[0].id);
 const loser=1-scorer, local=Math.max(0,elapsed-OPEN-i*SPAN),last=i===beats.length-1;
 const done=elapsed>=OPEN+beats.length*SPAN;
 const touched=local>=TOUCH;
 const score=touched?beat.score:i?beats[i-1].score:[0,0];
 const winner=people.find(p=>p.id===bout.winner)?.name;
 const who=people[scorer].name,other=people[loser].name;
 const style=beat.style;
 const table=K?.tables[longId(people)+':'+scorer+':'+style];
 const early=table?.[0],final=table?.[1];
 let line;
 if(done)line=winner+' wins · '+score.join('–')+'.';
 else if(touched)line=who+(style==='parry'?' lands the counter.':style==='probe'?' steps back in and lands a clean touch.':' lands a clean touch as the guard opens.')+(last?' '+other+' yields.':'');
 else if(local>=CHECK)line=early?.type==='miss'?other+' swings short. '+who+' sees the opening.':style==='parry'?who+' deflects the first attack and starts the counter.':other+' catches the first strike. '+who+' changes the angle.';
 else line=elapsed<OPEN?'Both champions take their mark.':style==='probe'?who+' shows an opening and gives a step.':style==='parry'?other+' commits first.':who+' draws out the first guard.';
 if(loaded()&&early&&final){
  const setup=Math.max(78,early.gap+10,final.gap+10);
  let clip=local<.91?early:final, gap=setup,rise=0,f1=0,f2=0;
  if(clip===early){
   const pre=local<CHECK,close=pre?clamp((local-.05)/(CHECK-.05)):1;
   const end=clamp((local-CHECK-.12)/(.91-CHECK-.12));
   gap=pre?mix(setup,clip.gap,close):mix(clip.gap,setup,end);
   rise=(clip.rise||0)*(pre?mix(0,1,close):mix(1,0,end));
   f1=pre?Math.floor(mix(0,clip.a[1],close)):Math.round(mix(clip.a[1],8,end));
   f2=pre?Math.floor(mix(0,clip.b[1],close)):Math.round(mix(clip.b[1],8,end));
  } else {
   const close=clamp((local-.91)/(TOUCH-.91)),k=clamp((local-TOUCH-.055)/.54);
   gap=touched?mix(clip.gap,last?setup+27:setup,k):mix(setup,clip.gap,close);
   rise=(clip.rise||0)*(touched?mix(1,0,k):mix(0,1,close));
   f1=touched?Math.round(mix(clip.a[1],8,k)):Math.floor(mix(0,clip.a[1],close));
   f2=touched?(k<.54?Math.round(mix(clip.b[1],Math.max(3,clip.b[1]),k/.54)):Math.round(mix(Math.max(3,clip.b[1]),8,(k-.54)/.46))):Math.floor(mix(0,clip.b[1],close));
  }
  const scale=1.90, mid=w/2,ground=h*.76,foot=K.foot;
  const x=[mid-gap*scale/2,mid+gap*scale/2],y=[ground-rise*scale/2,ground+rise*scale/2];
  for(const side of rise>0?[0,1]:[1,0]){
   const hitting=side===clip.scorer, name=hitting?clip.a[0]:clip.b[0],frame=hitting?f1:f2;
   const n=K.poses[name][frame][side][people[side].team==='blue'?1:0];
   c.save();c.fillStyle='#151a1ac0';c.beginPath();c.ellipse(x[side],y[side]+2,11,3,0,0,2*Math.PI);c.fill();
   // A defeated champion yields rather than dying under terms of truce.
   const stagger=last&&touched&&!hitting?mix(0,1,(local-TOUCH-.13)/.59):0;
   c.translate(x[side],y[side]);if(!quiet){c.rotate((side?1:-1)*.20*stagger);c.scale(1,1-.23*stagger);}
   c.drawImage(image,n%K.columns*K.tileW,Math.floor(n/K.columns)*K.tileH,K.tileW,K.tileH,
    -K.width*scale/2,-foot*scale,K.width*scale,K.height*scale);c.restore();
  }
  const age=local-(clip===early?CHECK:TOUCH);
  if(!quiet&&clip.type!=='miss'&&age>=0&&age<.135){
   const [cx,cy]=clip.at,px=x[0]+(cx-K.width/2)*scale,py=y[0]+(cy-foot)*scale;
   c.save();c.globalAlpha=1-age/.135;c.strokeStyle=clip.type==='torso'?'#ffcc96':'#fff0b9';c.lineWidth=2;c.beginPath();
   for(let j=0;j<4;j++){const a=.35+j*Math.PI/2;c.moveTo(px+3*Math.cos(a),py+3*Math.sin(a));c.lineTo(px+11*Math.cos(a),py+11*Math.sin(a))}
   c.stroke();c.restore();
  }
 }
 return {line,score,done,touched,index:i,shown:loaded()&&!!table,failed:!K||!!image?.complete&&!loaded()};
}
function practice(){
 const ours={id:'practice:left',name:'Edwin',team:'blue',longSword:true},
 rival={id:'practice:right',name:'Mara',team:'red',longSword:false};
 return {ours,rival,winner:ours.id,beats:[
  {style:'press',scorer:rival.id,score:[0,1]},
  {style:'probe',scorer:ours.id,score:[1,1]},
  {style:'parry',scorer:rival.id,score:[1,2]},
  {style:'probe',scorer:ours.id,score:[2,2]},
  {style:'parry',scorer:ours.id,score:[3,2]}
 ]};
}
root.ShortKingsDuel={render,practice,loaded};
})(window);
