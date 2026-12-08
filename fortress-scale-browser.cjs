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
  await cd('Page.navigate',{url:url('Hold')});await sleep(950);await click('[data-panel=defense]');
  const geometry=await ev('({outer:StoneMap.gateArt.outer.x,inner:StoneMap.gateArt.inner.x,base:StoneMap.design.gateArt.inner.x,width:stoneMapScale().width})');
  assert.equal(geometry.outer,414);assert.ok(geometry.inner>geometry.base+130);assert.ok(geometry.width>1700);
  if(process.env.STONE_FORTRESS_PREVIEW){
   const frame=await cd('Page.captureScreenshot',{format:'png'});
   fs.writeFileSync(path.join(os.tmpdir(),'Stonegate-Larger-Fortress.png'),Buffer.from(frame.data,'base64'));
  }
  const h=await ev('StoneMap.cover.guild');await click('#planFirst');await sleep(190);await point(h.x,h.y);
  assert.equal(await ev("stoneReplay().record.orders.at(-1).site"),'guild');
  await cd('Page.navigate',{url:url('Assault')});await sleep(850);
  const s=await ev('stoneCover()');assert.equal(s.keep,true);assert.equal(s.court,true);assert.equal(s.visible.innerward,undefined);
  assert.deepEqual(errors,[]);
  console.log('Chrome verified the fully enlarged town, its clickable guild interior, and both defense and assault views.');
 }finally{ws?.close();chrome.kill();await sleep(1000);try{fs.rmSync(profile,{recursive:true,force:true})}catch{}}
})().catch(e=>{console.error(e);process.exitCode=1;});
