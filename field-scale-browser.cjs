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
  const url=mode=>pathToFileURL(path.join(__dirname,'Break-the-Line-'+mode+'-Stonegate.html')).href;
  await cd('Page.navigate',{url:url('Assault')});await sleep(900);
  const m=await ev('stoneMapScale()');assert.ok(m.width>=1500);assert.deepEqual(m.origin,[-400,0]);assert.ok(m.person<1);
  await click('[data-panel=siege]');
  await point(-253,173);
  assert.ok(Math.abs((await ev("stoneSquad('ward')")).x+253)<3,'a real click positions troops in the newly added ground');
  assert.ok((await ev('stoneCover()')).faded.includes('highwood'),'the new grove is usable cover');
  await click('#planFirst');await sleep(190);
  await point(-112,324);
  assert.match(await check('#orderState'),/March/);
  assert.equal(await ev('stoneReplay().record.ticks'),0);
  await click('#focusView');await click('#zoomIn');await sleep(100);
  assert.ok((await ev('stoneView()')).z>=3);
  const mini=await ev('stoneMini()');assert.equal(mini.worldX,-400);
  const wx=mini.x+mini.w*.73,wy=mini.y+mini.h*.51;
  for(const type of ['mousePressed','mouseReleased'])await cd('Input.dispatchMouseEvent',{type,x:wx,y:wy,button:'left',clickCount:1});
  assert.ok((await ev('stoneView()')).x>0,'minimap jumps correctly across the expanded western origin');
  await cd('Page.navigate',{url:url('Hold')});await sleep(900);
  await click('[data-panel=defense]');
  if(process.env.STONE_SCALE_PREVIEW){
   const frame=await cd('Page.captureScreenshot',{format:'png'});
   fs.writeFileSync(path.join(os.tmpdir(),'Stonegate-Wide-Field.png'),Buffer.from(frame.data,'base64'));
  }
  await cd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(320);
  assert.equal(await ev('document.documentElement.scrollWidth'),390);
  assert.deepEqual(errors,[]);
  console.log('Chrome verified true western deployment, woodland cover, expanded minimap, close zoom, and mobile fit.');
 }finally{ws?.close();chrome.kill();await sleep(1000);try{fs.rmSync(profile,{recursive:true,force:true})}catch{}}
})().catch(e=>{console.error(e);process.exitCode=1;});
