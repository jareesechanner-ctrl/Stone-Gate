(()=>{
'use strict';
const E=window.ThinkingArmy, id=n=>document.getElementById(n), canvas=id('field'),c=canvas.getContext('2d');
const minX=30,minY=138,maxX=391,maxY=483,pad=30,k=(canvas.width-pad*2)/(maxX-minX);
const px=x=>pad+(x-minX)*k,py=y=>pad+(y-minY)*k;
let m, running=false,selected=null,aim=false,last=0,acc=0,stamp=-1,status='';
const colors={blue:'#72b9ff',red:'#ff827e'};
function reset(){
 m=E.make(Number(id('seed').value),id('policy').value);running=false;selected=null;aim=false;last=acc=0;stamp=-1;id('featured').value='';status='';sync();draw();
}
function marker(q,u,x,y){
 c.translate(x,y);c.rotate(u.angle||0);c.beginPath();
 if(q.role==='archers'){c.moveTo(5,0);c.lineTo(0,4);c.lineTo(-5,0);c.lineTo(0,-4);c.closePath();}
 else if(q.role==='spears'){c.moveTo(5,0);c.lineTo(-4,-4);c.lineTo(-4,4);c.closePath();}
 else if(q.role==='cavalry'){c.roundRect(-5.5,-3.3,11,6.6,1);}
 else c.arc(0,0,4.3,0,Math.PI*2);
 c.fillStyle=colors[q.team];c.fill();
 if(u.hp<7){c.strokeStyle='#13191a';c.lineWidth=1.5;c.stroke();}
 if(u.i===0){c.beginPath();c.arc(0,0,6.7,0,Math.PI*2);c.strokeStyle='#f8ebbb';c.lineWidth=1.3;c.stroke();}
}
function draw(){
 c.fillStyle='#1a302c';c.fillRect(0,0,740,740);
 for(let j=1;j<18;j++){const h=j*41;c.strokeStyle=j%4===0?'#57706455':'#52695a26';c.beginPath();c.moveTo(h,0);c.lineTo(h,740);c.moveTo(0,h);c.lineTo(740,h);c.stroke();}
 c.strokeStyle='#a3c39e55';c.setLineDash([5,8]);c.beginPath();c.moveTo(px(208),8);c.lineTo(px(208),731);c.stroke();c.setLineDash([]);
 for(const a of m.s.projectiles){
  const f=Math.min(1,a.time/a.life), x=px(a.x+(a.tx-a.x)*f),y=py(a.y+(a.ty-a.y)*f);
  if(!Number.isFinite(x+y))continue;
  c.fillStyle='#f3dda7';c.beginPath();c.arc(x,y,1.5,0,Math.PI*2);c.fill();
 }
 for(const q of m.s.squads)for(const u of q.units){
  const x=px(u.x),y=py(u.y);
  if(u.hp<=0){c.fillStyle=q.team==='blue'?'#6aa1c63b':'#c87f7638';c.fillRect(x-2,y-2,4,4);continue;}
  c.save();if(q.rout)c.globalAlpha=.48;
  if(selected?.u===u){c.beginPath();c.arc(x,y,10,0,Math.PI*2);c.strokeStyle='#fff2a8';c.lineWidth=2;c.stroke();}
  marker(q,u,x,y);c.restore();
 }
 if(id('overlay').checked){
  c.font='bold 14px system-ui';c.textAlign='center';
  for(const q of m.s.squads){
   if(!q.units.some(u=>u.hp>0))continue;
   const label=q.type==='line'?'INFANTRY':q.type.toUpperCase(),x=Math.max(44,Math.min(696,px(q.x))),y=Math.max(18,Math.min(713,py(q.y)+28));
   const w=c.measureText(label).width+12;c.fillStyle='#101c1be8';c.fillRect(x-w/2,y-13,w,17);c.fillStyle=colors[q.team];c.fillText(label,x,y);
  }
 }
}
function li(row){
 const li=document.createElement('li'), span=document.createElement('span');
 span.textContent=row.t.toFixed(1)+'s';li.append(span,document.createTextNode(row.text));return li;
}
function sync(){
 const state=m.s, button=id('play');button.textContent=running?'Pause':m.done?'Replay':m.ticks?'Resume':'Start battle';
 for(const t of ['blue','red']){let q=E.tally(m,t);id(t).textContent=(t==='blue'?'Cobalt':'Crimson')+' '+q.alive+' alive · '+q.steady+' steady';}
 id('clock').textContent=state.time.toFixed(1)+' s';
 id('outcome').textContent=m.done?m.outcome:running?'Running · '+(id('policy').value==='reactive'?'Thinking army':'Uncoordinated baseline'):'Paused · '+(m.ticks?'resume when ready':'both sides can act on their own');
 const p=id('inspector'), feed=id('feed'), q=selected?.q, u=selected?.u;
 if(q&&u){
  const txt=document.createElement('p');txt.textContent=u.name+' · '+u.trait+' · '+u.rank;
  const stat=document.createElement('p');stat.textContent=(u.hp>0?Math.ceil(u.hp)+' HP': 'Fallen')+' · '+Math.round(q.morale)+' squad morale · '+(q.rout?'Routed':q.formation);
  const recent=document.createElement('ul');recent.replaceChildren(...u.history.slice(-4).reverse().map(li));
  if(!u.history.length){const z=document.createElement('li');z.textContent='No individual event recorded yet.';recent.append(z);}
  p.replaceChildren(txt,stat,recent);
 }else {const hint=document.createElement('p');hint.textContent='Click a dot or pick a soldier above.';p.replaceChildren(hint);}
 const notes=m.events.filter(a=>!['hold-shot','shot','fall'].includes(a.key));
 if(notes.length&&notes.length!==stamp){feed.replaceChildren(...notes.slice(-16).reverse().map(li));stamp=notes.length;}else if(!notes.length){const z=document.createElement('li');z.textContent='No events yet.';feed.replaceChildren(z);}
 for(const n of ['hold','fall','move'])id(n).disabled=!q||q.team!=='blue'||q.rout||m.done||q.units.every(x=>x.hp<=0);
 id('orderHint').textContent=aim?'Tap a point on the field.':status||'Optional: select a Cobalt soldier to give their squad a direct order.';
}
function frame(now){
 if(!last)last=now;const dt=Math.min(.1,(now-last)/1000);last=now;
 if(running){acc+=dt*Number(id('speed').value);
  let j=0;while(acc>=E.DT&&j++<6){acc-=E.DT;if(!E.tick(m)){running=false;break;}}
  if(j>0){if(m.ticks%4===0||m.done)sync();draw();}
 }
 requestAnimationFrame(frame);
}
function choose(key){
 selected=null;for(const q of m.s.squads){const u=q.units.find(u=>u.id===key);if(u){selected={q,u};break;}}sync();draw();
}
canvas.addEventListener('click',ev=>{
 const r=canvas.getBoundingClientRect(),x=((ev.clientX-r.left)*740/r.width-pad)/k+minX,y=((ev.clientY-r.top)*740/r.height-pad)/k+minY;
 if(aim){aim=false;if(E.command(m,selected?.q,'move',x,y))status='Advance accepted. Officer control returns after 8 simulation seconds.';sync();draw();return;}
 let d=16;for(const q of m.s.squads)for(const u of q.units){let a=Math.hypot(u.x-x,u.y-y);if(a<d){d=a;selected={q,u};}}sync();draw();
});
id('play').onclick=()=>{if(m.done)reset();running=!running;acc=0;sync();};
id('reset').onclick=reset;id('seed').onchange=reset;id('policy').onchange=reset;id('overlay').onchange=draw;id('featured').onchange=()=>choose(id('featured').value);
for(const n of ['hold','fall'])id(n).onclick=()=>{if(E.command(m,selected?.q,n))status='Order accepted. Officer control returns after 8 simulation seconds.';sync();};
id('move').onclick=()=>{aim=!aim;sync();};
reset();requestAnimationFrame(frame);
})();
