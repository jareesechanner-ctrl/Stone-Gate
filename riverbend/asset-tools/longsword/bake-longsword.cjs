/* Gate Ward fictional hero longsword. Bake against the original Short Kings FBX
   package; only the authored model, locomotion and two-bone solver are reused. */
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
const bake=`
const frames={};
const clips={
 idle:[0], walk:[0,.1,.2,.3,.4,.5,.6,.7,.8,.9],
 guard:[0], parry:[0,.16,.36,.59,.8,.99],
 thrust:[0,.15,.32,.46,.63,.81,.99], cut:[0,.15,.32,.46,.63,.81,.99],
};
l.setSize(176,152);e.left=-2.15;e.right=2.15;e.top=2.72;e.bottom=-.994;e.near=.1;e.far=100;
// Original game prop: a broad tapered blade, gold crossguard, leather grip and
// faceted pommel. Coordinates are renderer units, not fabrication dimensions.
const weapon=new Se; t.add(weapon);
function facets(name, layers, color) {
 const vertices=[],idx=[],n=layers[0][1].length;
 for(const [y,shape] of layers)for(const [x,z] of shape)vertices.push(x,y,z);
 for(let k=0;k<layers.length-1;k++)for(let j=0;j<n;j++){
  const a=k*n+j,b=k*n+(j+1)%n;idx.push(a,b,b+n,a,b+n,a+n);
 }
 for(let j=1;j<n-1;j++){idx.push(0,j+1,j);const a=(layers.length-1)*n;idx.push(a,a+j,a+j+1);}
 const g=new se();g.setAttribute('position',new Lt(vertices,3));g.setIndex(idx);g.computeVertexNormals();
 const m=new _n(g,new gn({color}));m.name=name;weapon.add(m);
}
const oct=(x,z)=>Array.from({length:8},(_,i)=>[x*Math.sin(Math.PI*i/4),z*Math.cos(Math.PI*i/4)]);
const diamond=(x,z)=>[[0,z],[x,0],[0,-z],[-x,0]];
facets('Longsword blade',[[.125,diamond(.080,.028)],[.24,diamond(.105,.035)],[.87,diamond(.086,.026)],[1.13,diamond(.064,.021)],[1.39,diamond(.002,.002)]],'#cad1de');
facets('Antique guard',[[.087,oct(.218,.053)],[.121,oct(.23,.065)],[.166,oct(.210,.049)]],'#d1a957');
facets('Leather-wrapped handle',[[-.335,oct(.046,.050)],[.087,oct(.042,.046)]],'#503a2d');
facets('Gold pommel',[[-.398,oct(.037,.043)],[-.378,oct(.071,.058)],[-.329,oct(.060,.057)],[-.308,oct(.032,.038)]],'#bf9649');
const beat=(f,a,b,c)=>f<a||f>c?0:f<b?(f-a)/(b-a):(c-f)/(c-b);

let maxMountError=0,maxPalmError=0;
for(let [clip,phases] of Object.entries(clips)){
 frames[clip]=[];
 for(let frac of phases){let poses=[];frames[clip].push(poses);
  for(let dir=0;dir<8;dir++){let colors=[];poses.push(colors);
   for(let blue of [false,true]){
    const S=all.find(S=>S.role==='Swordsman'&&S.blue===blue);
    if(!S)throw Error('Missing Short Kings swordsman');
    S.shield.mount.visible=false;S.sword.mount.visible=false;
    const walk=clip==='walk',cut=clip==='cut',thrust=clip==='thrust',parry=clip==='parry',guard=clip==='guard';
    S.x=S.z=S.yaw=0;S.gait=frac;S.vx=walk?.50:0;S.vz=0;
    // Use authored walk and upper-body weight shift, keep fixed clip root.
    let hit=(cut||thrust)?beat(frac,0,.46,1):0,block=parry?beat(frac,0,.39,1):0;
    S.attackClock=(cut||thrust)?frac*.85:0;
    pose(S,0,0,0,walk,cut?.31*hit:thrust?.18*hit:0);
    const gait=walk?Math.sin(frac*Math.PI*2):0;
    const swing=cut?beat(frac,.02,.24,.39)-beat(frac,.31,.53,.99):0;
    const settle=guard?.88:block;
    const head=V(.48+swing*1.25-settle*1.23, .68+(thrust?-.65*hit:0)+settle*.38+swing*.22,
      .69+(thrust?.70*hit:0)-settle*.41+Math.abs(swing)*.16).normalize();
    const grip=V(.09+swing*.13+gait*.027,1.03+settle*.22+swing*.17+(thrust?.06*hit:0)+gait*.025,
      .33+(thrust?.20*hit:0)+Math.abs(swing)*.08);
    const left=grip.clone().addScaledVector(head,-.205);
    const rightPalm=S.rig.getObjectByName('PalmR');
    armIK(S.rig.getObjectByName('UpperArmR'),S.rig.getObjectByName('LowerArmR'),rightPalm,grip,1,0,-1,c);
    armIK(S.upper,S.lower,S.palm,left,1,0,1,c);
    S.rig.updateMatrixWorld(true);
    // Derive the axis from the solved grips so the prop never detaches when
    // shortened arms reach their joint limit. Roll the palms onto the grip.
    const R=rightPalm.getWorldPosition(V()),L=S.palm.getWorldPosition(V());
    const axis=R.clone().sub(L).normalize(),mid=R.clone().lerp(L,.5);
    const handQ=new Z().setFromUnitVectors(V(0,1,0),axis);
    h(rightPalm,handQ.clone().multiply(new Z().setFromEuler(new lt(0,.2,Math.PI/2))),.74);
    h(S.palm,handQ.clone().multiply(new Z().setFromEuler(new lt(0,-.13,-Math.PI/2))),.74);
    weapon.position.copy(mid).addScaledVector(axis,.1025);
    weapon.quaternion.copy(handQ);weapon.updateMatrixWorld(true);
    const errPt=(point)=>{const v=point.clone().sub(weapon.position);return v.addScaledVector(axis,-v.dot(axis)).length();};
    maxMountError=Math.max(maxMountError,errPt(R),errPt(L));
    maxPalmError=Math.max(maxPalmError,R.distanceTo(grip),L.distanceTo(left));
    if([R,L,axis].some(v=>!Number.isFinite(v.x+v.y+v.z))||Math.abs(axis.length()-1)>.005||L.distanceTo(R)>.30
      ||L.distanceTo(R)<.1||errPt(R)>.002||errPt(L)>.002)throw Error('Disconnected hand '+[clip,frac,dir,blue]);
    t.updateMatrixWorld(true);
    const phi=Math.PI/2-dir*Math.PI/4;
    e.position.set(Math.sin(phi)*10,5.3,Math.cos(phi)*10);e.lookAt(0,0,0);e.updateProjectionMatrix();
    colors.push(emitFrame(()=>l.render(t,e,[S.rig,weapon])));
   }
  }
 }
}
emitMeta({width:176,height:152,foot:111.3,frames,maxMountError,maxPalmError});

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
