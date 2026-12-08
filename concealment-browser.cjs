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
  await cd('Page.navigate',{url:url('Assault')});await sleep(750);
  const fog=()=>ev('stoneCover()');
  let f=await fog();
  assert.equal(f.court,true);assert.equal(f.keep,true);assert.ok(f.visible.rednorth);assert.equal(f.visible.redgate,undefined);
  assert.match(await check('#frontLineSectors'),/Gate · Unseen.*Keep · Unseen/s);
  await point(254,149);
  assert.ok((await fog()).faded.includes('ashfall'),'deployment into the copse fades its canopy for the owner');
  // Advance one real game tick at a time with seeded gate conditions. Live ram breach is covered by siege-art-browser.
  await ev(`(()=>{const old=StoneBattle.step;let ticks=0;StoneBattle.step=(s,dt)=>{
   ticks++;if(ticks===1)s.gates.outer=0;
   if(ticks===95)s.gates.inner=0;
   old(s,dt);
  };})()`);
  await click('#start');
  for(let i=0;i<12&&(await fog()).court;i++)await sleep(100);
  f=await fog();assert.equal(f.court,false);assert.equal(f.keep,true);
  assert.ok(f.visible.redgate);assert.equal(f.visible.innerward,undefined);
  for(let i=0;i<24&&(await fog()).keep;i++)await sleep(125);
  f=await fog();assert.equal(f.keep,false);assert.ok(f.visible.innerward);
  await cd('Page.navigate',{url:url('Hold')});await sleep(750);
  f=await fog();assert.equal(f.court,false);assert.equal(f.keep,false);assert.ok(f.visible.innerward);
  const x=await ev('StoneMap.castleX(588)');await point(x,186);await click('#planFirst');
  const h=await ev('StoneMap.cover.lodge');await point(h.x,h.y);
  assert.equal(await ev("stoneReplay().record.orders.at(-1).type"),'garrison');
  await click('#pause');
  for(let i=0;i<30&&!(await fog()).faded.includes('lodge');i++)await sleep(135);
  assert.ok((await fog()).faded.includes('lodge'),'the Workshop roof fades only after a friendly arrival');
  assert.deepEqual(errors,[]);
  console.log('Chrome verified own wood and house cutaways, opposite castle views, and separate courtyard and keep reveals.');
 }finally{ws?.close();chrome.kill();await sleep(1000);try{fs.rmSync(profile,{recursive:true,force:true})}catch{}}
})().catch(e=>{console.error(e);process.exitCode=1;});
