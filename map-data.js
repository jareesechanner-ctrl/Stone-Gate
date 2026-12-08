/* The Stonegate map: every position and boundary the rules and the controls use.
 * Coordinates are on the playable field, including the western approach. Layer z is 0 on the ground, 1 on the wall.
 * The painted scenery in map.js is illustration and is not read from here. */
(function(global){
'use strict';
const map={
 bounds:{x0:-400,x1:1100,y0:0,y1:660},
 scaleArt:{person:.83,flag:.72,detailZoom:4.4,focusZoom:2.85},
 // Route graph: [x, y, z]
 nodes:{
  field:[297,355,0], ln:[388,202,0], lg:[388,367,0], ls:[388,500,0],
  gw:[447,367,0], yard:[561,371,0], courtN:[652,235,0], courtS:[671,495,0],
  hold:[495,367,0], ig:[811,336,0], inner:[867,336,0], keep:[931,336,0],
  nwall:[440,202,1], mwall:[440,345,1], swall:[440,500,1],
  ns:[478,236,1], ss:[471,483,1], nd:[505,274,0], sd:[505,497,0]
 },
 // [from, to, what it needs]: a gate to be open, an engine to be ready, or stairs
 edges:[
  ['field','ln'],['field','lg'],['field','ls'],['ln','lg'],['lg','ls'],
  ['lg','gw','outer'],['gw','hold'],['hold','yard'],['yard','courtN'],['yard','courtS'],
  ['courtN','courtS'],['courtN','ig'],['courtS','ig'],['yard','ig'],['ig','inner','inner'],['inner','keep'],
  ['ln','nwall','ladder'],['ls','swall','tower'],['nwall','mwall'],['mwall','swall'],['nwall','ns'],['swall','ss'],
  ['ns','nd','stair'],['ss','sd','stair'],['nd','courtN'],['sd','courtS'],['nd','hold'],['sd','yard']
 ],
 town:{
  districts:[
   {name:'GUILD ROW',label:[659,141],bounds:[522,144,275,119],color:'#9a866148'},
   {name:'MARKET SQUARE',label:[675,405],bounds:[595,302,156,119],color:'#caa56b56'},
   {name:'SOUTH WORKS',label:[609,423],bounds:[525,441,271,109],color:'#786e493d'},
   {name:'KEEP PRECINCT',label:[930,301],bounds:[866,241,106,175],color:'#8f897c47'}
  ],
  roads:[
   {w:34,points:[[498,367],[551,363],[607,349],[674,347],[735,345],[811,336]]},
   {w:24,points:[[505,274],[555,278],[611,271],[652,235],[735,222],[803,268],[811,336]]},
   {w:25,points:[[505,497],[548,482],[608,498],[671,495],[712,462],[792,438],[811,336]]}
  ],
  buildings:[
   {kind:'slate',x0:545,y0:205,x1:584,y1:243},
   {kind:'tile',x0:725,y0:156,x1:765,y1:192},
   {kind:'slate',x0:750,y0:239,x1:784,y1:276},
   {kind:'canal',x0:792,y0:135,x1:808,y1:235},
   {kind:'stall',x0:614,y0:309,x1:641,y1:324},
   {kind:'stall',x0:688,y0:377,x1:718,y1:391},
   {kind:'slate',x0:545,y0:516,x1:589,y1:548},
   {kind:'tile',x0:608,y0:439,x1:646,y1:469},
   {kind:'slate',x0:745,y0:486,x1:786,y1:525},
   {kind:'slate',x0:934,y0:252,x1:971,y1:285}
  ],
  props:[
   {kind:'well',x:656,y:389},{kind:'well',x:715,y:248},
   {kind:'garden',x:620,y:208},{kind:'garden',x:584,y:532},{kind:'garden',x:779,y:187},
   {kind:'wood',x:654,y:524},{kind:'wood',x:757,y:540},{kind:'wood',x:575,y:252}
  ]
 },
 // Where a named order sends a squad
 orderNodes:{ladder:'ln',ram:'lg',tower:'ls',north:'nwall',south:'swall',gatehouse:'hold',keep:'keep',inner:'ig',outer:'lg'},
 // [id, name, team, role, x, y, soldiers, node]
 squads:[
  ['ward','Gatebreakers','blue','swords',210,360,18,'field'],['pike','Ash Pikes','blue','spears',201,214,17,'field'],
  ['bow','Yew Bows','blue','archers',124,300,14,'field'],['vane','Storm Guard','blue','swords',190,521,18,'field'],
  ['reserve','Ridge Reserve','blue','cavalry',104,469,14,'field'],
  ['rednorth','North Watch','red','archers',440,188,11,'nwall'],
  ['redsouth','South Watch','red','spears',440,501,11,'swall'],
  ['redgate','Gate Ward','red','spears',547,363,13,'yard'],
  ['redbow','Court Bows','red','archers',654,240,10,'courtN'],
  ['chief','Castellan’s Guard','red','swords',758,390,14,'yard']
 ],
 // Gate strength, and where each gate is drawn and labelled
 gates:{outer:175,inner:150},
 // Clear collision-space widths, not the painted gate dimensions.
 gateWidths:{outer:68,inner:48},
 // Playable canopy and roof volumes. All other foliage is scenery.
 cover:{
  ashfall:{id:'ashfall',kind:'wood',name:'Ashfall Copse',x:254,y:149,rx:48,ry:34},
  highwood:{id:'highwood',kind:'wood',name:'High Wood',x:-255,y:174,rx:66,ry:44},
  orchard:{id:'orchard',kind:'wood',name:'Old Orchard',x:-166,y:505,rx:58,ry:34},
  lodge:{id:'lodge',kind:'house',name:'Workshop',x:553,y:161,rx:25,ry:11,key:'courtN'},
  guild:{id:'guild',kind:'house',name:'Guild Hall',x:681,y:188,rx:27,ry:14,key:'courtN'},
  store:{id:'store',kind:'house',name:'South Storehouse',x:690,y:521,rx:28,ry:13,key:'courtS'}
 },
 gateArt:{outer:{x:414,y:367,w:20,h:66,label:[412,402]},inner:{x:842,y:336,w:18,h:47,label:[836,302]}},
 // The inner gate is attacked from this node
 innerGateNode:'ig',
 // Engine start, wall site and (for crossings) the point on the wall it reaches
 engines:{
  ram:{x:240,y:367,siteX:391,siteY:367},
  ladder:{x:260,y:202,siteX:388,siteY:202,exitX:440,exitY:202},
  tower:{x:232,y:500,siteX:388,siteY:500,exitX:440,exitY:500}
 },
 // Capture circles: progress per second while held, and loss per second when not
 objectives:{
  gatehouse:{x:495,y:367,radius:46,minimum:3,gain:.24},
  keep:{x:931,y:336,radius:50,minimum:3,gain:.19,loss:.10}
 },
 // Extra click targets for orders on the field
 clickTargets:[['gatehouse',495,367],['keep',931,336],['inner',840,336]],
 clickRadius:24,
 // Deployment: clicks east of maxX are refused; placement is kept inside x and y
 deploy:{maxX:328,x:[-365,324],y:[51,608],line:{y:[45,612]},label:[-145,69]},
 // Open-field move orders are kept inside this box
 fieldMove:{x:[-372,367],y:[48,611]},
 // A move click is read by region (west of westX, then the wall, the keep, otherwise the court)
 clickRegions:{westX:405,wallX:460,keep:{x:842,y:[217,453]}},
 clickNodes:{west:['field','ln','lg','ls'],wall:['nwall','mwall','swall'],keep:['inner','keep'],court:['hold','yard','courtN','courtS','ig','nd','sd']},
 // Rooms used to decide whether two soldiers can reach each other
 rooms:{fieldX:412,keep:{x:842,y:[224,448]}},
 // Openings between rooms: centre line and how far either side of it a blow or shot passes
 doors:{outer:{y:367,half:55},inner:{y:336,half:74}},
 courtyard:{x:[445,1013],deepX:682},
 // A crew west of this walks straight to its engine; squads west of openFieldX chase directly
 crewApproachX:402,
 openFieldX:392,
 // Solid ground: the painted curtain wall and keep. A rect with a gate is solid only while it is shut.
 walls:[
  {x0:405,y0:100,x1:453,y1:333},{x0:405,y0:401,x1:453,y1:585},{x0:405,y0:333,x1:453,y1:401,gate:'outer'},
  {x0:451,y0:100,x1:1019,y1:122},{x0:1001,y0:121,x1:1020,y1:566},{x0:452,y0:567,x1:1020,y1:585},
  {x0:844,y0:224,x1:993,y1:239},{x0:979,y0:239,x1:992,y1:431},{x0:844,y0:431,x1:993,y1:448},
  {x0:841,y0:239,x1:854,y1:312},{x0:841,y0:360,x1:854,y1:431},{x0:841,y0:312,x1:854,y1:360,gate:'inner'}
 ],
 // The openings through north-south walls: soldiers on the far side head for the mouth first
 openings:[{x0:405,x1:453,y0:333,y1:401},{x0:841,x1:854,y0:312,y1:360}],
 // Soldiers are held inside these while on the wall or in the gate passage
 wallWalk:{x:[427,452],y:[157,538],nodes:['nwall','mwall','swall'],files:4},
 gatePassage:{nodes:['lg','gw'],queueX:389,files:7,y:[342,393]},
 // Where defenders look for attackers: [x, y, radius, z]
 watch:{
  north:{wall:[440,202,163,1],foot:[390,202,106,0]},
  south:{wall:[440,500,163,1],foot:[390,500,106,0]},
  gate:[515,367,190,0],
  keep:[873,336,102,0]
 },
 // Where a broken squad runs
 flee:{red:{key:'ig',x:807,y:353},blue:{key:'field',x:-349,y:354}}
};
// Scale the town/keep east of the outer rampart, not the western field or troop scale.
const pivot=453,scale=1.34,round=x=>Math.round(x*1000)/1000;
const castleX=x=>x<=pivot?x:round(pivot+(x-pivot)*scale);
const design=JSON.parse(JSON.stringify(map));
const vec=p=>{p[0]=castleX(p[0]);};
const rec=r=>{r.x0=castleX(r.x0);r.x1=castleX(r.x1);};
const nominalX=b=>{b.x=castleX(b.x);};
map.castleX=castleX;
map.design=design;
map.bounds.x1=castleX(map.bounds.x1);
Object.values(map.nodes).forEach(vec);
for(const q of map.squads)q[4]=castleX(q[4]);
for(const g of Object.values(map.gateArt)){nominalX(g);vec(g.label);}
for(const m of Object.values(map.engines)){
 nominalX(m);m.siteX=castleX(m.siteX);if(m.exitX!=null)m.exitX=castleX(m.exitX);
}
for(const h of Object.values(map.cover)){
 const right=castleX(h.x+h.rx),left=castleX(h.x-h.rx);h.x=(left+right)/2;h.rx=(right-left)/2;
}
for(const d of map.town.districts){
 const [x,y,w,h]=d.bounds;d.bounds=[castleX(x),y,castleX(x+w)-castleX(x),h];vec(d.label);
}
for(const r of map.town.roads)r.points.forEach(vec);
map.town.buildings.forEach(rec);
map.town.props.forEach(nominalX);
Object.values(map.objectives).forEach(nominalX);
for(const f of map.clickTargets)f[1]=castleX(f[1]);
map.clickRegions.wallX=castleX(map.clickRegions.wallX);
map.clickRegions.keep.x=castleX(map.clickRegions.keep.x);
map.rooms.keep.x=castleX(map.rooms.keep.x);
map.courtyard.x=map.courtyard.x.map(castleX);
map.courtyard.deepX=castleX(map.courtyard.deepX);
map.walls.forEach(rec);
map.openings.forEach(rec);
for(const z of ['gate','keep'])vec(map.watch[z]);
for(const f of Object.values(map.flee))nominalX(f);
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
global.StoneMap=freeze(map);
if(typeof module!=='undefined')module.exports=map;
})(typeof window==='undefined'?globalThis:window);
