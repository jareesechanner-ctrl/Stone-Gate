/* Bake local patrol outfits on the supplied Short Kings FBX rigs and original motions.
   This adapter runs only at build time; its sandbox battle loop is never shipped. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const source=process.argv[2],take=fs.readFileSync(path.join(source,'source/game.bundle.js'),'utf8');
const rows=[];
let points=[];
const ctx={beginPath(){points=[]},moveTo(x,y){points.push(x,y)},lineTo(x,y){points.push(x,y)},closePath(){},stroke(){},fill(){if(points.length===6) rows.push([...points.map(x=>Math.round(x*10)/10),this.fillStyle])}};
const nodes=new Map();
function node(id){if(!nodes.has(id))nodes.set(id,{textContent:id.endsWith('-data')?fs.readFileSync(path.join(source,'assets/fbx',id.replace('-data','.fbx'))).toString('base64'):'',append(){},after(){},add(){},setAttribute(){},dataset:{},style:{},getContext(){return ctx}});return nodes.get(id)}
const document={getElementById:node,createElement:()=>({style:{},append(){},after(){},add(){},setAttribute(){},getContext(){return ctx}})};
let code=take.replace(/a.fillStyle="#334239"[\s\S]*?let f=\[\];function d\(p,m\)/,'let f=[];function d(p,m)');
if(code===take)throw Error('Renderer seam not found');
const swap=(a,b)=>{if(!code.includes(a))throw Error('Wardrobe seam missing: '+a);code=code.replace(a,b);};
swap("for(const S of o)dress(S);","for(const S of o)dress(S,true);");
swap("if(slot!==0)dress(S,ranged);","if(slot!==0)dress(S,true);");
swap("const cloth=S.blue?'#315a91':'#913746', dark=S.blue?'#233c61':'#58242c', linen='#c4ad80', hide='#68462e', boot='#342820';","const cloth=S.blue?'#624533':'#343231', dark=S.blue?'#3f2c23':'#292623', linen=S.blue?'#826a51':'#5b5146', hide=S.blue?'#694b36':'#453b32', boot='#30251f';");
swap("S.tip=rod(t,i===4?(blue?'#315a91':'#9d2938'):'#ccd5dc'","S.tip=rod(t,i===1?'#8a6444':i===4?(blue?'#315a91':'#9d2938'):'#ccd5dc'");
const bake=`
const frames={};
const rolesForBake={infantry:'Swordsman',spears:'Pikeman'};
const clips={idle:[0],walk:[0,.1,.2,.3,.4,.5,.6,.7,.8,.9],guard:[0],attack:[.09,.25,.42,.59,.77,.93]};
l.setSize(176,152);e.left=-2.15;e.right=2.15;e.top=2.72;e.bottom=-.994;e.near=.1;e.far=100;
const nRoot=new Map();
for(let [role,label] of Object.entries(rolesForBake)){
 frames[role]={};
 for(let [clip,phases] of Object.entries(clips)){
  frames[role][clip]=[];
  for(let frac of phases){let poses=[];frames[role][clip].push(poses);
   for(let dir=0;dir<8;dir++) {let colors=[];poses.push(colors);
    for(let blue of [false,true]){
     let S=all.find(S=>S.role===label&&S.blue===blue&&(role!=='infantry'||S.slot===1));
     S.shield.mount.visible=false;S.head.mount.visible=false;
     S.x=S.z=S.yaw=0;S.gait=frac;S.vx=clip==='walk'?.60:0;S.vz=0;S.attackClock=clip==='attack'?frac*.85:0;
     if(role==='archers'){
      S.phase=clip==='attack'?(frac<.56?2:4):0;S.clock=frac*1.18;aimArcher(S,null,0);
     }else{
      pose(S,0,0,0,clip==='walk',clip==='attack'?Math.sin(frac*Math.PI):0);
      if(clip==='guard'&&role!=='spears')armIK(S.upper,S.lower,S.palm,local(S,.12,1.25,.35),.9,S.yaw,1,c);
      if(clip==='attack'&&!S.pole){let ang=Math.cos(frac*Math.PI)*1.35, palm=S.rig.getObjectByName('PalmR');armIK(S.rig.getObjectByName('UpperArmR'),S.rig.getObjectByName('LowerArmR'),palm,local(S,.24+ang*.22,1.22+.23*Math.sin(frac*Math.PI),.25+.34*Math.sin(frac*Math.PI)),1,0,-1,c);h(palm,new Z().setFromUnitVectors(V(0,1,0),V(Math.sin(ang),.3,Math.cos(ang)).normalize()).multiply(S.sword.rest.clone().invert()),1);}
      if(S.pole){let hand=S.rig.getObjectByName('PalmR').getWorldPosition(V()), lowered=clip==='guard'||clip==='attack',pike=role==='spears',dir=V(0,lowered?.10:1.4,lowered?1:.34).normalize(), reach=pike?1.57:1.79;between(S.pole,hand.clone().addScaledVector(dir,-.65),hand.clone().addScaledVector(dir,reach));between(S.tip,hand.clone().addScaledVector(dir,reach-.08),hand.clone().addScaledVector(dir,reach+.29));}
      if(S.horse)horsePose(S);
     }
     const phi=Math.PI/2-dir*Math.PI/4;
     e.position.set(Math.sin(phi)*10,5.3,Math.cos(phi)*10);e.lookAt(0,0,0);e.updateProjectionMatrix();
     let parts=[S.rig,...(S.horse||[]),...(S.pole?[S.pole,S.tip]:[]),...(S.bow?[S.bow,S.quiver]:[])];
     colors.push(emitFrame(()=>l.render(t,e,parts)));
    }
   }
  }
 }
}
emitMeta({width:176,height:152,foot:111.3,frames});
`;
const start="Q('status').dataset.ready='yes';";
if(!code.includes(start))throw Error('Playback seam not found');
code=code.slice(0,code.indexOf(start))+bake+'\n}catch(ex){throw ex}})();';
const dest=fs.createWriteStream(process.argv[3]);let count=0;
const env={document,Option:class{},TextDecoder,TextEncoder,atob,console,setTimeout,clearTimeout,URL,Blob,
 emitFrame(fn){rows.length=0;fn();if(rows.length<100||rows.some(r=>r.slice(0,6).some(x=>!Number.isFinite(x))))throw Error('Invalid polygons '+count);dest.write(JSON.stringify(rows)+'\n');return count++},
 emitMeta(meta){dest.end();fs.writeFileSync(process.argv[4],JSON.stringify(meta));console.log(count+' valid posed views')}
};
env.window=env;vm.runInNewContext(code,env,{filename:'short-kings-bake.js'});
