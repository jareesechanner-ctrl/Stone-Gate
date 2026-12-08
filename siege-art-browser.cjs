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
  await cd('Page.navigate',{url:pathToFileURL(path.join(__dirname,'Break-the-Line-Assault-Stonegate.html')).href});await sleep(950);
  const save=async(name)=>{
   if(!process.env.STONE_ART_PREVIEW)return;
   const result=await cd('Page.captureScreenshot',{format:'png'});
   const prefix=process.env.STONE_ART_CLOSE?'Stonegate-close-':'stone-art-';
   fs.writeFileSync(path.join(os.tmpdir(),prefix+name+'.png'),Buffer.from(result.data,'base64'));
  };
  await save('overview');
  await click('#start');await point(240,367);
  let intact=true,damaged=false,breaking=false,open=false;
  const inspect=async()=>ev(`(()=>{
   const session=StoneOrders.replay(stoneReplay().record),s=session.state,c=s.craft.find(c=>c.id==='ram');
   return {stage:StoneSiegeArt.gateStage(s.gates.outer,StoneMap.gates.outer),status:c.status,cast:StoneSiegeArt.craftView(c,StoneConfig.craft.ramEvery).strike};
  })()`);
  await ev('(()=>{const s=document.querySelector("#speedSelect");s.value="2";s.dispatchEvent(new Event("change",{bubbles:true}));})()');
  if(process.env.STONE_ART_CLOSE){
   const [x,y]=await ev('stoneScreen(426,367)');
   for(let i=0;i<4;i++)await cd('Input.dispatchMouseEvent',{type:'mouseWheel',x,y,deltaX:0,deltaY:-120});
  }
  for(let i=0;i<135&&!open;i++){
   const v=await ev('stoneCinema()');
   if(v.card?.label==='OUTER GATE BREACHED')open=true;
   if(i%7===0&&!breaking){
    const art=await inspect();
    intact&&=Number.isFinite(art.cast);damaged||=art.stage==='scarred';
    if(art.stage==='splintered'){breaking=true;await save('splintered');}
   }
   await sleep(115);
  }
  assert.ok(intact&&damaged&&breaking&&open,'a live ram produces all the visible gate thresholds');
  await save('breached');
  const art=await ev(`(()=>{
   const b=document.createElement('canvas');b.width=360;b.height=150;
   const g=b.getContext('2d'),draw=(status,progress,y)=>{g.clearRect(0,0,b.width,b.height);
    StoneSiegeArt.craft(g,{...StoneCraft.newCraft().find(c=>c.id==='tower'),x:60,y,exitX:111,progress,status},1.2,false);
    return [...g.getImageData(105,y,1,1).data];};
   return [draw('moving',0,70),draw('deploying',.38,70),draw('ready',1,70),draw('destroyed',1,70)];
  })()`);
  assert.equal(art[0][3],0);assert.equal(art[1][3],0);assert.ok(art[2][3]>0);assert.equal(art[3][3],0);
  await cd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(220);
  assert.equal(await ev('document.documentElement.scrollWidth'),390);
  assert.deepEqual(errors,[]);
  console.log('Chrome verified real ram damage and breach, actual siege tower bridge pixels, and mobile layout.');
 }finally{ws?.close();chrome.kill();await sleep(1000);try{fs.rmSync(profile,{recursive:true,force:true})}catch{}}
})().catch(e=>{console.error(e);process.exitCode=1;});
