const {spawn}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'stonegate-chrome-'));
 const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--disable-gpu','--disable-extensions','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let ws;
 try{
  const p=path.join(profile,'DevToolsActivePort');
  for(let i=0;i<150&&!fs.existsSync(p);i++)await sleep(100);
  const port=fs.readFileSync(p,'utf8').split('\n')[0],tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(tabs.find(x=>x.type==='page').webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
  let next=0;const pending=new Map(),errors=[];
  ws.addEventListener('message',m=>{const a=JSON.parse(m.data);if(a.id){const pair=pending.get(a.id);pending.delete(a.id);a.error?pair[1](Error(a.error.message)):pair[0](a.result);}if(a.method==='Runtime.exceptionThrown')errors.push(a.params.exceptionDetails.exception?.description||a.params.exceptionDetails.text);});
  const cd=(method,params={})=>new Promise((r,j)=>{const id=++next;pending.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}));});
  const ev=async expression=>{const q=await cd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(q.exceptionDetails)throw Error(q.exceptionDetails.exception.description);return q.result.value;};
  const check=(selector)=>ev('document.querySelector('+JSON.stringify(selector)+').innerText');
  const click=(selector)=>ev('document.querySelector('+JSON.stringify(selector)+').click()');
  const point=async (wx,wy)=>{const [x,y]=await ev('stoneScreen('+wx+','+wy+')');await cd('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',x,y,clickCount:1});await cd('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',x,y,clickCount:1});};
  await cd('Runtime.enable');await cd('Page.enable');
  await cd('Emulation.setDeviceMetricsOverride',{width:1440,height:980,deviceScaleFactor:1,mobile:false});
  const url=name=>pathToFileURL(path.join(__dirname,'Break-the-Line-'+name+'-Stonegate.html')).href;
  await cd('Page.navigate',{url:url('Hold')});await sleep(650);
  await click('#planFirst');await sleep(160);
  assert.match(await check('#battleBeatTitle'),/HOLD STONEGATE/);
  assert.equal(await ev('stoneReplay().record.ticks'),0);
  assert.equal(await ev('getComputedStyle(document.querySelector("#battleBeat")).pointerEvents'),'none');
  assert.equal(await ev('stoneCinema().sound'),false);
  const touch=async selector=>{
   const [x,y]=await ev('(()=>{const r=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()');
   for(const type of ['mousePressed','mouseReleased'])await cd('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
  };
  await touch('#battleSound');
  for(let i=0;i<16&&!(await ev('stoneCinema().sound'));i++)await sleep(100);
  assert.equal(await ev('stoneCinema().sound'),true);
  await touch('#battleSound');assert.equal(await ev('stoneCinema().sound'),false);
  await click('[data-panel=help]');await click('#battleEffects');await sleep(100);
  assert.equal(await ev('document.querySelector("#battleBeat").hidden'),true);
  await click('#battleEffects');await sleep(100);
  assert.equal(await ev('document.querySelector("#battleBeat").hidden'),false);
  await cd('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await cd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(250);
  assert.equal(await ev('document.documentElement.scrollWidth'),390);
  await cd('Emulation.setDeviceMetricsOverride',{width:1440,height:980,deviceScaleFactor:1,mobile:false});
  await click('#scenarioAssault');await sleep(600);
  await click('#start');await point(240,367);
  const initial=await ev('stoneView()');
  await ev('(()=>{const s=document.querySelector("#speedSelect");s.value="2";s.dispatchEvent(new Event("change",{bubbles:true}));})()');
  let sawImpact=false,sawBreach=false;
  for(let i=0;i<160&&!sawBreach;i++){
   const v=await ev('stoneCinema()');
   if(v.effects.some(e=>e.type==='impact'))sawImpact=true;
   if(v.card?.label==='OUTER GATE BREACHED')sawBreach=true;
   await sleep(140);
  }
  assert.ok(sawImpact,'ram hits emitted local impact effects');
  assert.ok(sawBreach,'real gate damage triggered a breach cue');
  assert.equal((await ev('stoneView()')).z,initial.z,'battle beats do not change zoom');
  // Orders can change HUD height, and the pre-existing camera fits around it.
  // Freeze a live breach, then compare visual on/off against the exact same HUD.
  await click('#pause');await sleep(230);
  const steady=await ev('stoneView()');
  await click('#battleEffects');await sleep(150);
  assert.deepEqual(await ev('stoneView()'),steady,'presentation toggle cannot alter the camera at a fixed state');
  await click('#battleEffects');
  // Seed the next tick with a reproducible 1-v-3 without changing production code or controls.
  for(const [mode,hero,rival] of [['Assault','ward','innerward'],['Hold','chief','vane']]){
   await cd('Page.navigate',{url:url(mode)});await sleep(550);
   await ev(`(()=>{
    const orig=StoneBattle.step;StoneBattle.step=(s,dt)=>{
     StoneBattle.step=orig;s.nextAI=Infinity;
     const q=s.squads.find(v=>v.id==='${hero}'),e=s.squads.find(v=>v.id==='${rival}');
     const init=(a,x,face)=>{Object.assign(a,{x,y:320,z:0,node:'field',face,orders:[],travel:null,role:'swords',formation:'line'});a.units.forEach(u=>u.hp=0);};
     init(q,220,0);init(e,228,Math.PI);
     Object.assign(q.units[1],{x:220,y:320,z:0,hp:18,cd:0,angle:0});
     e.units.slice(0,3).forEach((u,i)=>Object.assign(u,{x:228,y:315+i*5,z:0,hp:18,cd:0,angle:Math.PI}));
     s.squads=[q,e];orig(s,dt);
    };
   })()`);
   await click('#start');
   for(let i=0;i<12&&!/LAST STAND/.test(await check('#battleBeatTitle'));i++)await sleep(75);
   assert.equal(await check('#battleBeatTitle'),'LAST STAND',mode);
   assert.match(await check('#battleBeatText'),mode==='Assault'?/Mara Flint.*3/:/Ser Osric.*3/);
   assert.equal(await ev('getComputedStyle(document.querySelector("#battleBeat")).pointerEvents'),'none');
   assert.ok(await ev('stoneReplay().record.ticks')>0);
  }
  assert.deepEqual(errors,[]);
  console.log('Chrome confirmed battle moments in both modes, real ram and breach, audio opt-in, effects toggle, unlocked camera, and mobile reduced-motion layout.');
 }finally{ws?.close();chrome.kill();await sleep(1000);try{fs.rmSync(profile,{recursive:true,force:true})}catch{}}
})().catch(e=>{console.error(e);process.exitCode=1;});
