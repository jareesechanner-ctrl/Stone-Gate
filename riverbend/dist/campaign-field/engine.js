/* Every tuning number the rules use. Distances are in field units (the field is 1100x660),
 * times in seconds, angles in radians. Map positions and gate strength live in map-data.js. */
(function(global){
'use strict';
const config={
 time:{
  defaultSpeed:.75, speeds:[1,.5,.25,2,.75] // Tab cycles these
 },
 orders:{
  queueLimit:50,             // orders waiting behind the current one
  waitSeconds:5,             // the Wait button
  arrive:3,                  // a march is complete this close to its point
  engage:60,                 // attack-move turns on an enemy this close
  guardStay:80,              // a guard stays this close to what it protects
  guardChase:120,            // and fights nothing further from it than this
  holdNotice:60,             // a holding squad turns to a threat this close
  holdSlack:Math.PI/12,      // if it is within 15 degrees of the front arc
  retreatCover:3,            // no side or rear bonus against a squad this long after it retreats
  retreatDepth:30            // how far inside the staging edge a retreat ends
 },
 move:{
  speed:{swords:56,spears:56,archers:51,cavalry:76},
  guard:.72,rout:1.1,        // speed multipliers
  soldier:105,closing:39     // a soldier taking their place; closing on a foe
 },
 climb:{                     // seconds between soldiers starting, and seconds each takes; and the head start
  ladder:{gap:.45,climb:1.65,base:2},
  tower:{gap:.115,climb:1.03,base:1.35},
  stair:{gap:.13,climb:1.03,base:1.3},
  fallDamage:4               // a soldier on the rungs when the ladders go
 },
 facing:{
  wheelRate:Math.PI/1.5,     // a squad turns right round in a second and a half
  soldierTurn:Math.PI/.8,    // one soldier, in 0.8 s
  arc:Math.PI/3,             // half the 120 degree front a soldier can strike and shield
  disorder:2,                // after a blow from the side or rear
  pinned:1,                  // a squad cannot wheel this long after a blow on its front
  flankedShare:.15,flankedMin:2
 },
 spacing:{apart:4.2,passes:3},
 melee:{
  reach:11,notice:44,        // strike distance; how far a soldier will step out to a foe
  stop:7.8,hold:6,           // closing stops here
  cooldown:[.68,.6],         // [least, plus up to]
  damage:[2.5,4],
  sideBonus:1.5,             // damage from outside the victim squad's front
  guard:.71,charge:1.5
 },
 ranged:{
  range:190,wallRange:232,ordered:10,   // extra reach when told whom to shoot
  cooldown:[2.3,1.5],volley:[1.15,.42],volleyDelay:.38,
  damage:[1.65,2.15],guard:.55,uphill:.7,
  standOff:155,wallStandOff:155,
  ammo:96
 },
 health:{soldier:18,officer:25},
 morale:{
  start:100,breaks:12,
  officerLost:22,soldierLost:3.6,castellanFallen:23
 },
 ability:{
  volley:{lasts:4,again:12,minAmmo:8},
  charge:{lasts:5,again:12},
  brace:{lasts:7,again:11}
 },
 objectives:{gateDamage:.87,meleeStandOff:23},
 ai:{thinks:1.7,engage:180,notice:160},
 report:{
  log:30,                    // dispatches kept
  contact:{melee:1.6,shooting:4},    // since the last blow or shot, still "fighting"
  looseDistance:3,looseShare:.25,reformLinger:1
 },
 craft:{
  ram:{cost:3,maxHp:190,speed:24,setup:1.1},
  ladder:{cost:2,maxHp:70,speed:34,setup:2.4},
  tower:{cost:4,maxHp:245,speed:17,setup:3.5},
  near:34,minCrew:3,crewBreaks:24,
  ladderPressure:1,ladderHolds:4,
  fire:{tower:4.5,ram:3.5},
  ramEvery:2.35,ramDamage:17,ramCrewBonus:12,
  budget:8
 }
};
global.StoneConfig=config;
if(typeof module!=='undefined')module.exports=config;
})(typeof window==='undefined'?globalThis:window);

;
/* The Stonegate map: every position and boundary the rules and the controls use.
 * Coordinates are on the fixed 1100x660 field. Layer z is 0 on the ground, 1 on the wall.
 * The painted scenery in map.js is illustration and is not read from here. */
(function(global){
'use strict';
const map={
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
 deploy:{maxX:328,x:[40,324],y:[51,608],line:{y:[45,612]},label:[169,67]},
 // Open-field move orders are kept inside this box
 fieldMove:{x:[35,367],y:[48,611]},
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
 flee:{red:{key:'ig',x:807,y:353},blue:{key:'field',x:54,y:354}}
};
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
global.StoneMap=freeze(map);
if(typeof module!=='undefined')module.exports=map;
})(typeof window==='undefined'?globalThis:window);

;
(function(g){
'use strict';
const m=JSON.parse(JSON.stringify(g.StoneMap||require('./map-data.js')));
m.name='Riverbend';
m.nodes={
 field:[277,416,0],ln:[388,231,0],lg:[388,419,0],ls:[388,521,0],gw:[465,419,0],
 hold:[531,419,0],yard:[573,418,0],courtN:[658,352,0],courtS:[707,454,0],
 quay:[854,415,0],bend:[889,337,0],ramp:[856,247,0],ig:[761,295,0],
 alley:[627,415,0],stairFoot:[620,355,0],stairTop:[620,280,0],sideWard:[620,239,0],
 inner:[761,230,0],keep:[688,167,0],
 nwall:[434,231,1],mwall:[434,360,1],swall:[434,521,1],
 ns:[471,244,1],ss:[471,510,1],nd:[492,277,0],sd:[492,520,0],
 mill:[820,508,0],bridge:[866,503,0],dock:[896,463,0]
};
m.edges=[
 ['field','ln'],['field','lg'],['field','ls'],['ln','lg'],['lg','ls'],
 ['lg','gw','outer'],['gw','hold'],['hold','yard'],['yard','courtS'],['yard','alley'],
 ['alley','stairFoot','foot'],['stairFoot','stairTop','foot'],['stairTop','sideWard','innerFoot'],['sideWard','keep'],
 ['courtS','quay'],['quay','bend'],['bend','ramp'],['ramp','ig'],['ig','inner','inner'],['inner','keep'],
 ['alley','courtN'],['courtN','courtS'],
 ['courtS','mill'],['mill','bridge'],['bridge','dock'],['dock','quay'],
 ['ln','nwall','ladder'],['ls','swall','tower'],['nwall','mwall'],['mwall','swall'],['nwall','ns'],['swall','ss'],
 ['ns','nd','stair'],['ss','sd','stair'],['nd','hold'],['sd','hold']
];
// The cross street is useful for defense but is too tight for mounted formations.
m.squads=m.squads.map(q=>{
 const starts={rednorth:'nwall',redsouth:'swall',redgate:'hold',redbow:'quay',chief:'courtN'};
 if(!starts[q[0]])return q;
 const k=starts[q[0]];return [...q.slice(0,4),...m.nodes[k].slice(0,2),q[6],k];
});
m.gateArt={outer:{x:429,y:419,w:38,h:70,label:[420,467]},inner:{x:761,y:257,w:15,h:67,label:[780,275]},side:{x:620,y:257,w:13,h:26}};
m.engines={
 ram:{x:239,y:420,siteX:391,siteY:419},
 ladder:{x:260,y:231,siteX:388,siteY:231,exitX:434,exitY:231},
 tower:{x:238,y:521,siteX:388,siteY:521,exitX:434,exitY:521}
};
m.objectives.gatehouse={...m.objectives.gatehouse,x:536,y:420,radius:46};
m.objectives.keep={...m.objectives.keep,x:688,y:167,radius:49};
m.clickTargets=[['gatehouse',536,420],['keep',688,167],['inner',761,257]];
m.openings=[{x0:405,x1:453,y0:383,y1:455}];
m.walls=[
 {x0:405,y0:167,x1:453,y1:383},{x0:405,y0:455,x1:453,y1:565},{x0:405,y0:383,x1:453,y1:455,gate:'outer'},
 {x0:575,y0:77,x1:587,y1:265},{x0:794,y0:77,x1:806,y1:265},{x0:575,y0:77,x1:806,y1:90},
 {x0:579,y0:249,x1:606,y1:265},{x0:634,y0:249,x1:727,y1:265},{x0:795,y0:249,x1:806,y1:265},
 {x0:606,y0:249,x1:634,y1:265,gate:'inner',foot:true},{x0:727,y0:249,x1:795,y1:265,gate:'inner'}
];
m.curtain=[[429,151],[492,128],[552,127],[560,66],[637,49],[748,49],[815,72],[901,115],[966,214],[1009,326],[1020,415],[988,503],[905,571],[802,608],[672,616],[564,604],[480,577],[429,563]];
m.groundWalls=m.curtain.slice(1).map((b,i)=>[m.curtain[i],b]);
m.groundWalls.push([[429,151],[429,173]]);
m.keepBounds={x:[587,794],y:[90,249]};
m.marketBounds={x:[459,612],y:[350,492]};
m.marketPaving=[[454,391],[475,374],[512,365],[546,369],[599,380],[609,411],
 [606,458],[577,480],[534,491],[486,487],[460,465],[454,451]];
// Independent arrival spaces behind the arch. These are real navigable ground,
 // not new entrances through the wall or wider stairs.
m.marketStaging={front:{x:531,y:419},slots:[
 {key:'marketNorth',label:'North landing',x:493,y:377},
 {key:'marketSouth',label:'South landing',x:498,y:462},
 {key:'marketReserve',label:'South reserve',x:553,y:477}
]};
for(const {key,x,y} of m.marketStaging.slots){m.nodes[key]=[x,y,0];m.edges.push(['hold',key],['gw',key]);}
m.clickRegions={westX:404,wallX:453,keep:{x:587,y:[90,249]}};
m.clickNodes={west:['field','ln','lg','ls'],wall:['nwall','mwall','swall'],keep:['inner','sideWard','keep'],court:['marketNorth','marketSouth','marketReserve','hold','yard','courtN','courtS','ig','nd','sd','mill','bridge','dock','quay','bend','ramp','alley','stairFoot','stairTop']};
m.fieldMove={x:[35,396],y:[65,614]};
m.wallWalk={x:[424,449],y:[175,551],nodes:['nwall','mwall','swall'],files:4};
m.gatePassage={nodes:['lg','gw'],queueX:389,files:7,y:[390,448]};
m.courtyard={x:[453,1020],deepX:651};
m.watch={north:{wall:[434,231,150,1],foot:[390,231,106,0]},south:{wall:[434,521,150,1],foot:[390,521,106,0]},gate:[532,420,156,0],keep:[690,177,121,0]};
m.flee={red:{key:'ig',x:761,y:295},blue:{key:'field',x:54,y:420}};
m.layerAnchor={x:535,y:418,face:Math.PI};
m.houses=[ // x,y,width,depth plus roof palette
 [489,183,39,24,0],[545,159,22,44,1],[508,223,37,27,1],[539,264,55,28,0],
 [520,300,20,25,0],[538,312,52,33,1],[461,336,24,19,2],[557,355,36,14,2],
 [516,505,33,18,0],[536,491,32,31,2],[509,536,47,25,1],[558,547,57,27,0],
 [614,480,37,31,0],[629,539,48,35,1],[689,533,44,26,2],[725,568,33,24,0],
 [666,272,43,30,1],[638,298,40,25,0],[710,311,51,28,0],[687,373,37,27,2],
 [776,334,35,36,1],[814,365,31,24,0],[785,474,22,15,1],[764,506,36,28,0],
 [903,360,42,26,1],[938,311,33,31,0],[914,231,31,39,2],[870,164,36,42,0],
 [827,120,35,36,1],[828,171,23,43,2],[927,423,36,26,0],[934,462,26,30,2],
 [915,510,41,29,1],[835,546,57,29,0],[589,98,54,30,0],[716,97,65,30,1]
];
// Three deliberately authored, usable garrisons: footprint, doorway, and linked move node.
m.townBuildings=[
 {id:'stair-house',name:'Stair House',x:638,y:298,w:40,h:25,palette:0,node:'stairFoot',door:{x:631,y:321},maxHp:116,sheltered:true},
 {id:'quay-house',name:'Quay Store',x:814,y:365,w:31,h:24,palette:0,node:'quay',door:{x:849,y:391},maxHp:128},
 {id:'market-house',name:'Market Hall',x:557,y:355,w:36,h:14,palette:2,node:'yard',door:{x:582,y:374},maxHp:105}
];
m.townAmbush={
 'stair-house':{block:'stairTop',trigger:{x:620,y:340,r:34},face:1.57},
 'quay-house':{block:'bend',trigger:{x:853,y:413,r:48},face:1.9},
 'market-house':{block:'hold',trigger:{x:522,y:422,r:33},face:3.14}
};
m.millrace=[[794,604],[814,570],[822,548],[851,532],[870,510],[887,496],[920,471],[980,477],[1051,459]];
m.water=[[904,99],[969,205],[1018,326],[1030,413],[996,510],[910,583],[808,618],[780,660],[1100,660],[1100,0],[851,0],[871,47]];
m.riverRoad=['yard','courtS','quay','bend','ramp','ig','inner'];
m.footRoad=['yard','alley','stairFoot','stairTop','sideWard'];
m.roomAt=(x,y,z)=>z?'wall':x<453?'field':x>=587&&x<=794&&y<=249&&y>=81?'keep':'court';
m.roomKey=(x,y)=>x<405?'west':x<453&&y>=167&&y<=565?'wall':m.roomAt(x,y,0)==='keep'?'keep':'court';
// A new playable block extends the lower town without rescaling the soldiers.
m.size={width:1100,height:880};
m.nodes={...m.nodes,southMews:[494,578,0],forgeTurn:[515,647,0],forgeRoad:[532,696,0],
 tradeSquare:[656,704,0],weaversLane:[645,630,0],marketSteps:[598,508,0],weaversBend:[622,533,0],weaversEnd:[622,581,0],
 wharfRise:[772,623,0],wharfYard:[767,679,0],quayTurn:[751,501,0],
 musterWest:[613,774,0],musterGreen:[726,783,0],musterEast:[820,758,0]};
m.district={
 roads:[
  {width:38,keys:['sd','southMews','forgeTurn','forgeRoad','tradeSquare','wharfYard','wharfRise']},
  {width:33,keys:['wharfRise','quayTurn','courtS']},
  {width:15,keys:['yard','marketSteps','weaversBend','weaversEnd','weaversLane','tradeSquare'],foot:true},
  {width:42,keys:['forgeRoad','musterWest','musterGreen','musterEast','wharfYard']}
 ],
 square:[[587,666],[698,665],[739,684],[734,723],[699,741],[610,738],[580,709]],
 green:[[604,751],[794,738],[827,756],[806,809],[754,824],[647,822],[609,799]],
 labels:[['WEAVERS’ LANE',624,610],['TRADE SQUARE',659,697],['MUSTER GREEN',729,806]]
};
for(const r of m.district.roads)for(let i=1;i<r.keys.length;i++)m.edges.push([r.keys[i-1],r.keys[i],...(r.foot?['foot']:[])]);
m.clickNodes.court.push('southMews','forgeTurn','forgeRoad','tradeSquare','weaversLane','marketSteps','weaversBend','weaversEnd','wharfRise','wharfYard','quayTurn','musterWest','musterGreen','musterEast');
m.curtain.splice(13,4,[865,614],[873,710],[859,792],[814,831],[750,850],[626,852],[548,822],[492,754],[472,677],[461,618],[465,589]);
m.groundWalls=m.curtain.slice(1).map((b,i)=>[m.curtain[i],b]);
m.groundWalls.push([[429,151],[429,173]]);
m.water.splice(8,4,[886,642],[897,731],[880,806],[842,880],[1100,880],[1100,0]);
// Preserve the three tactical garrisons and the roofs that define foot-only alleys.
// Pull back decorative houses from the main gates, riverside turns and formation space.
const clearedRoofs=new Set(['545:159','508:223','520:300','461:336','536:491','614:480','689:533',
 '687:373','776:334','785:474','764:506','938:311','828:171','934:462','915:510']);
m.houses=m.houses.filter(([x,y])=>!clearedRoofs.has(x+':'+y));
m.houses.push([527,607,58,24,0],[545,651,39,23,2],[661,604,63,29,1],[776,664,45,23,1]);
m.worldBounds={minX:16,maxX:1084,minY:22,maxY:860};
// Foundation rules consume authored IDs rather than player-facing labels.
m.foundation={
 openings:[
  {id:'outer',label:'Outer gate',hpKey:'outer',x:426,y:419,width:64,foot:'gw',approach:'lg'},
  {id:'breach',label:'North curtain breach',hpKey:'breach',x:429,y:345,width:42,foot:'breachCourt',approach:'breachField'},
  {id:'inner',label:'Inner gate',hpKey:'inner',x:761,y:257,width:62,foot:'inner',approach:'ig'}
 ],
 breach:{id:'breach',label:'North curtain section',x:429,y:345,maxHp:132}
};
m.gates.breach=132;
m.nodes.breachField=[388,345,0];m.nodes.breachCourt=[471,345,0];
m.foundation.edges=[['field','breachField'],['ln','breachField'],['breachField','breachCourt','breach'],['breachCourt','hold']];
m.walls.splice(0,1,{x0:405,y0:167,x1:453,y1:324},{x0:405,y0:324,x1:453,y1:366,gate:'breach'},{x0:405,y0:366,x1:453,y1:383});
m.weatherTerrain={default:'dirt',wind:{x:.72,y:.31},rainStart:.36,
 zones:[{kind:'stone',path:['field','lg','gw','hold','yard','courtS','quay','bend','ramp','ig','inner'],width:26},
        {kind:'stone',path:['ns','nd'],width:17},{kind:'stone',path:['ss','sd'],width:17},
        {kind:'stone',path:['stairFoot','stairTop','sideWard'],width:17},...m.district.roads.map(r=>({kind:'stone',path:r.keys,width:r.width*.6}))]};
m.groundTactics={defender:'red',aiBarricade:'alley-bar',
 smoke:[{id:'market-smoke',label:'Market smoke',x:541,y:429,radius:37,duration:12},{id:'steps-smoke',label:'Stair smoke',x:615,y:397,radius:31,duration:11}],
 barricades:[{id:'market-bar',label:'Market barricade',key:'hold',x:548,y:447,radius:14,clearSeconds:3,mode:'slow'},{id:'alley-bar',label:'Stair Lane barricade',key:'alley',x:621,y:390,radius:13,clearSeconds:3,mode:'block'}],
 fallback:[{id:'ward-fallback',label:'Inner approach',key:'ig',x:760,y:291}],
 routes:[{id:'market',label:'Market Lane',x:536,y:418,radius:40},{id:'quay',label:'Quay Road',x:708,y:450,radius:46}]};
m.crossingSites=[
 {kind:'ladder',from:'ln',to:'nwall',capacity:3,width:24,egress:{x:0,y:31},edge:{axis:'x',value:424,direction:-1,fallTo:{x:392,y:231}}},
 {kind:'tower',from:'ls',to:'swall',capacity:5,width:28,egress:{x:0,y:-34},edge:{axis:'x',value:424,direction:-1,fallTo:{x:392,y:521}}}
];
m.ballistaPosts=[
 {id:'north-engine',label:'North battery',team:'red',x:430,y:222,z:1,face:3.03,arc:1.24,range:280,ammo:5},
 {id:'south-engine',label:'South battery',team:'red',x:430,y:523,z:1,face:3.25,arc:1.24,range:280,ammo:5}
];
m.commandPost={scoutId:'scout',
 opening:{id:'outer',hpKey:'outer',label:'Outer Gate',x:427,y:419,z:0,public:true},
 routes:[{id:'market',label:'Market Lane',key:'hold',x:530,y:420,z:0,radius:43},
         {id:'quay',label:'Quay Road',key:'courtS',x:713,y:450,z:0,radius:44}],
 reportDelay:2.4,orderDelay:2.2,rideDelay:3.5,academy:{routeIds:['market','quay'],reserveId:'chief',window:8},
 replies:[{id:'reserve-through',requireBreach:false,label:'Stage Ridge Reserve; charge after the gate opens',squadId:'reserve',
  legs:[{kind:'move',params:{x:340,y:418}},{kind:'charge',params:{x:533,y:417},conditions:[{type:'opening-usable',id:'outer'},{type:'route-usable',id:'outer'}],fallback:'hold-and-report'}]}]};
m.captainPosts={
 blue:{from:'Captain of the Cobalt Vanguard',front:['ward','vane','pike'],wing:['vane','reserve','pike'],reserve:'chief',
 closed:{recon:{key:'field',x:352,y:361},reconLabel:'the outer approach',primary:{key:'field',x:372,y:419},primaryLabel:'the gate approach',
 flank:{key:'ls'},wingLabel:'the south approach',fallback:{key:'field',x:242,y:419},fallbackLabel:'the west field',forkTitle:'Threaten the gate and south approach'},
 open:{recon:{key:'courtS'},primary:{key:'hold'},primaryLabel:'Market Lane',flank:{key:'courtS'},wingLabel:'Quay Road',
 fallback:{key:'gw',x:465,y:419},fallbackLabel:'the gate landing',forkTitle:'Threaten the market, take the quay'}},
 red:{from:'Captain of the Riverbend Garrison',front:['redgate','chief','redsouth'],wing:['chief','innerward','redgate'],reserve:'reserve',
 closed:{recon:{key:'hold'},reconLabel:'the gatehouse',primary:{key:'hold'},primaryLabel:'Market Lane',flank:{key:'courtS'},wingLabel:'Quay Road',
 fallback:{key:'courtN'},fallbackLabel:'the inner road',forkTitle:'Cover the market and quay'},
 open:{recon:{key:'courtS'},primary:{key:'hold'},primaryLabel:'Market Lane',flank:{key:'courtS'},wingLabel:'Quay Road',
 fallback:{key:'courtN'},fallbackLabel:'the inner road',forkTitle:'Hold the market, contest the quay'}}
};
g.StoneMap=m;
if(typeof module!=='undefined'){module.exports=m;require.cache[require.resolve('./map-data.js')].exports=m;}
})(typeof window==='undefined'?globalThis:window);

;
/* Geometry adapter for fixed-angle campaign boards; uses image coordinates. */
(function(g){
'use strict';
const names=g.CampaignBattleMaps, raw=new URLSearchParams(g.location?.search||'').get('map');
const id=Object.hasOwn(names,raw)?raw:'millbrook', scene=names[id];
const M=g.StoneMap,S=.75,W=1032,H=576;
const p=([x,y])=>({x:x*S,y:y*S,z:0});
const roles=[['line','Ward Infantry','swords'],['pikes','Pike Guard','spears'],['bows','Longbows','archers'],['horse','Light Horse','cavalry']];
const rNames=['Crimson Foot','Crimson Pikes','Crimson Bowmen','Crimson Horse'];
const home=(team)=>p(scene[team][0]);
Object.assign(M,{name:scene.name,size:{width:W,height:H},worldBounds:{minX:16,maxX:W-16,minY:16,maxY:H-16},walls:[],houses:[],
 openFieldX:W+10,marketStaging:null,townBuildings:[],openings:[],edges:[],
 goals:[],gatePassage:{nodes:[],queueX:0,files:1,y:[0,H]},wallWalk:{nodes:[],files:1,x:[0,W],y:[0,H]},
 roomAt:()=> 'field',roomKey:()=> 'west',clickNodes:{west:['field']},fieldMove:{x:[16,W-16],y:[16,H-16]},
 flee:Object.fromEntries(['blue','red'].map(t=>[t,{key:'field',...home(t)}])),
 squads:['blue','red'].flatMap(team=>roles.map(([rid,name,role],i)=>{
   const {x,y}=p(scene[team][i]);return [team+'-'+rid,team==='blue'?name:rNames[i],team,role,x,y,i===0?8:i===3?5:6,'field'];
 })),
 objectives:{keep:{x:-1000,y:-1000,radius:30,minimum:8,gain:0,loss:0},gatehouse:{x:-1000,y:-1000,radius:30,minimum:8,gain:0}},
 courtyard:{x:[W+20,W+25],deepX:W+22}
});
const inPoly=(x,y,poly)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const [ax,ay]=poly[i],[bx,by]=poly[j];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit;
}return hit;};
const inOne=(group,x,y)=>group?.some(a=>inPoly(x,y,a))||false;
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const seg=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1], t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);};
function media(q,x,y){
 if(x<14||x>W-14||y<14||y>H-14)return false;
 const u=x/S,v=y/S;
 if(scene.playable&&!inOne(scene.playable,u,v))return false;
 if(inOne(scene.blocks,u,v)&&!inOne(scene.openings,u,v))return false;
 if(q?.role==='cavalry'&&(inOne(scene.horseBlocks,u,v)||(id==='frostcrag'&&scene.road.slice(1).every((b,i)=>seg(u,v,scene.road[i],b)>67))))return false;
 return true;
}
// Tiny caching tiles are only used for navigation; footprint collision remains exact.
function obstructed(_s,q,x,y){return !media(q,x,y);}
const cover=(x,y)=>inOne(scene.cover,x/S,y/S);
const coveredFraction=(a,b)=>Math.min(1,d(a,b)/120);
function reach(_s,a,b,arrow,ignoreBrush=false){
 const len=d(a,b);if(arrow&&!ignoreBrush&&len>72&&(cover(a.x,a.y)||cover(b.x,b.y)))return false;
 // All units must physically approach across walkable ground before a melee hit.
 const sample=Math.max(1,Math.ceil(len/(arrow?6:3)));
 for(let i=1;i<sample;i++){
  const x=a.x+(b.x-a.x)*i/sample,y=a.y+(b.y-a.y)*i/sample;
  if(!arrow&&!media(null,x,y))return false;
  if(arrow&&scene.hard?.some(([ax,ay,bx,by])=>x>ax*S&&x<bx*S&&y>ay*S&&y<by*S))return false;
 }
 return true;
}
function step(s,q,actor,x,y){
 if(!obstructed(s,q,x,y)){actor.x=x;actor.y=y;return;}
 if(!obstructed(s,q,x,actor.y))actor.x=x;
 if(!obstructed(s,q,actor.x,y))actor.y=y;
}
function visible(s,q,u=q,team=s.playerTeam){
 if(q.team===team)return true;
 const guided=team===s.playerTeam&&s.campaignPrep==='guides';
 const brush=cover(u.x,u.y), range=brush?(guided?92:57):(guided?270:247);
 return s.squads.some(a=>a.team===team&&!a.rout&&a.units.some(b=>b.hp>0&&d(b,u)<range&&reach(s,b,u,true,guided)));
}
const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const GRID=9,NX=Math.floor(W/GRID)+1,NY=Math.floor(H/GRID)+1,N=NX*NY;
const cache=new Map(), pointer=(x,y)=>x+y*NX, coord=k=>({x:(k%NX)*GRID,y:Math.floor(k/NX)*GRID,z:0});
const horse=q=>q?.role==='cavalry';
function pass(q,nx,ny){
 if(nx<1||nx>=NX-1||ny<1||ny>=NY-1)return false;
 const k=pointer(nx,ny)+(horse(q)?N:0);
 if(!cache.has(k))cache.set(k,media(q,nx*GRID,ny*GRID));
 return cache.get(k);
}
function nearest(q,pt,limit=55){
 const xx=Math.round(pt.x/GRID),yy=Math.round(pt.y/GRID);let best=null,bd=limit;
 for(let x=xx-6;x<=xx+6;x++)for(let y=yy-6;y<=yy+6;y++){
  const c=coord(pointer(x,y)), dd=d(c,pt);
  if(dd<bd&&pass(q,x,y)){bd=dd;best=pointer(x,y);}
 }
 return best;
}
function direct(q,a,b,margin=0){
 const len=d(a,b),N=Math.max(1,Math.ceil(len/4)),ux=(b.x-a.x)/(len||1),uy=(b.y-a.y)/(len||1);
 for(let i=0;i<=N;i++){
 const x=a.x+(b.x-a.x)*i/N,y=a.y+(b.y-a.y)*i/N;
 if(!media(q,x,y)||margin&&(!media(q,x+uy*margin,y-ux*margin)||!media(q,x-uy*margin,y+ux*margin)))return false;
 }
 return true;
}
class Heap{
 constructor(){this.a=[];}
 push(x){const a=this.a;let i=a.length;a.push(x);while(i>0){const j=(i-1)>>1;if(a[j][0]<=x[0])break;a[i]=a[j];i=j;}a[i]=x;}
 pop(){const a=this.a,x=a[0],v=a.pop();if(!a.length)return x;let i=0;while(2*i+1<a.length){let j=2*i+1;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;if(v[0]<=a[j][0])break;a[i]=a[j];i=j;}a[i]=v;return x;}
}
function path(q,a,b){
 if(!media(q,b.x,b.y))return null;
 if(direct(q,a,b,3))return [b];
 const start=nearest(q,a),goal=nearest(q,b);
 if(start===null||goal===null)return null;
 const heap=new Heap(), ds=new Float32Array(N), prev=new Int32Array(N), done=new Uint8Array(N);ds.fill(Infinity);prev.fill(-1);ds[start]=0;heap.push([0,start]);
 while(heap.a.length){
  const [,key]=heap.pop();if(done[key])continue;done[key]=1;
  if(key===goal)break;
  const x=key%NX,y=Math.floor(key/NX),from=coord(key);
  for(const [i,j] of dirs){
   const a=x+i,b=y+j,k=pointer(a,b),to=coord(k);
   if(!pass(q,a,b)||done[k]||i&&j&&(!pass(q,a,y)||!pass(q,x,b))||!direct(q,from,to))continue;
   const wall=dirs.reduce((n,[i2,j2])=>n+Number(!pass(q,a+i2,b+j2)),0),v=ds[key]+Math.hypot(i,j)*(1+wall*.07);
   if(v>=ds[k])continue;ds[k]=v;prev[k]=key;heap.push([v+d(to,coord(goal))/GRID,k]);
  }
 }
 if(!done[goal])return null;
 const trace=[b], delta=d(coord(goal),b);
 if(delta>1)trace.push(coord(goal));let k=goal;
 while(k!==start){k=prev[k];if(k<0)return null;trace.push(coord(k));}
 trace.reverse();
 const result=[];let n=0, from=a;
 while(n<trace.length){
  let hit=n;for(let i=trace.length-1;i>n;i--)if(direct(q,from,trace[i],3)){hit=i;break;}
  from=trace[hit];result.push(from);n=hit+1;
 }
 return result.filter(t=>d(a,t)>3);
}
function pace(q){
 const u=q.x/S,v=q.y/S;
 if(id==='frostcrag'&&scene.road.slice(1).every((b,i)=>seg(u,v,scene.road[i],b)>28))return .75;
 if(id==='ashenford'&&inOne(scene.horseBlocks,u,v))return .70;
 if(id==='oakenshield'&&cover(q.x,q.y))return .83;
 return 1;
}
g.CampaignTerrain={id,scene,S,W,H,p,media,cover,direct,path,closest:(q,pt)=>{const k=nearest(q,pt);return k===null?pt:coord(k);},pace};
g.RiverGeometry={inPoly,obstructed,reach,step,visible};
})(typeof window==='undefined'?globalThis:window);

;
/* Movement posture is separate from the ordered formation. Both sides use the same rules. */
(function(root){
'use strict';
const MIN=0,MAX=1,clamp=(v,a=MIN,b=MAX)=>Math.max(a,Math.min(b,v));
const wrap=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const channeled=kind=>kind==='foot'||kind==='innerFoot';
const onSteps=q=>q.node==='stairFoot'||q.node==='stairTop';
const REFORM=3.4;
const reforming=(s,q)=>(q.stairWidth||0)>.025||s.time<(q.stairUntil||0);
function posture(s,q,narrow,h,dt){
 const old=q.stairWidth||0,was=!!q.stairActive;
 q.stairActive=narrow;
 if(narrow){
  q.stairWidth=clamp(old+dt/.68);
  if(Number.isFinite(h))q.stairFacing=h;
  q.stairUntil=0;
 }else if(old>0){
  if(was)q.stairUntil=s.time+REFORM;
  q.stairWidth=clamp(old-dt/REFORM);
 }
 if(narrow||q.stairWidth>0){
  const trace=q.stairTrace??=[];
  const last=trace[0];
  if(!last||Math.hypot(q.x-last[0],q.y-last[1])>=3){
   trace.unshift([q.x,q.y]);if(trace.length>21)trace.pop();
  }
 }else if(q.stairTrace)q.stairTrace=null;
}
function trailAt(q,len){
 let x=q.x,y=q.y,h=q.stairFacing??q.face;
 for(const [ax,ay] of q.stairTrace||[]){
  const d=Math.hypot(x-ax,y-ay);if(d<.001)continue;
  h=Math.atan2(y-ay,x-ax);
  if(len<=d)return [x+(ax-x)*len/d,y+(ay-y)*len/d,h];
  len-=d;x=ax;y=ay;
 }
 return [x-Math.cos(h)*len,y-Math.sin(h)*len,h];
}
function slot(q,i,wide){
 const blend=q.stairWidth||0;if(blend<=0)return wide;
 const t=blend*blend*(3-2*blend); // Ease compression and fanning; no instant hard snap.
 const side=(i%2-.5)*5.8,rank=Math.floor(i/2);
 const d=rank*4.7;
 const [x,y,h]=trailAt(q,d);
 const lead=trailAt(q,Math.max(0,d-3)),rear=trailAt(q,d+3);
 // Use the nearby wake, not the head squad angle, so successive ranks arc around a bend.
 const yaw=Math.hypot(lead[0]-rear[0],lead[1]-rear[1])>.05?Math.atan2(lead[1]-rear[1],lead[0]-rear[0]):h;
 const a=x-Math.sin(yaw)*side,b=y+Math.cos(yaw)*side;
 return {x:wide.x+(a-wide.x)*t,y:wide.y+(b-wide.y)*t};
}
// Signed turn angle is based on the actual ordered travel vector, not the displayed rotation.
function horsePace(q,h,dt){
 if(!Number.isFinite(h))return 1;
 if(!Number.isFinite(q.marchHeading)){q.marchHeading=h;return 1;}
 const diff=wrap(q.marchHeading,h);
 if(Math.abs(diff)>.50)q.chargeRun=Math.min(q.chargeRun||0,8);
 q.marchHeading+=clamp(diff,-dt*3.7,dt*3.7);
 return 1-.36*clamp(Math.abs(diff)/1.2);
}
function horseMomentum(s,q,dx,dy,dt,open){
 const d=Math.hypot(dx,dy);
 const canCharge=q.z===0&&!q.travel&&open&&s.time<(q.chargeUntil||0);
 if(!canCharge){q.chargeRun=0;return;}
 const aim=d>.01?Math.atan2(dy,dx):q.marchHeading;
 const straight=!Number.isFinite(q.marchHeading)||!Number.isFinite(aim)||Math.abs(wrap(q.marchHeading,aim))<.31;
 q.chargeRun=clamp((q.chargeRun||0)+(straight&&d>dt*22?d:-dt*46),0,82);
}
// Stable right-of-way: a posted group gives ground to a moving friendly, except
// when braced/in contact. Opponents never yield. Equal status still shares the gap.
function yieldWeights(a,b,time){
 if(a===b||a.team!==b.team||a.rout||b.rout||a.moving===b.moving)return [.5,.5];
 const still=a.moving?b:a;
 if(still.townBlock||still.pinnedAt>time-.55)return [.5,.5];
 return a.moving?[.22,.78]:[.78,.22];
}
// Store the route the squad actually walked, not the leader's instantaneous
// facing. Rear ranks and different files arrive at a bend at different times.
const fieldStates=new WeakMap();
const seed=(i,salt)=>{const n=Math.imul((i+1)^salt,0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296;};
function fieldTick(s,q,dx,dy,dt,eligible){
 if(!eligible){fieldStates.delete(q);return;}
 const speed=Math.hypot(dx,dy)/Math.max(dt,.001);
 let st=fieldStates.get(q);
 if(!st&&speed<2)return;
 if(!st){st={yaw:q.face,weight:0,trace:[],people:new WeakMap(),phase:s.time};fieldStates.set(q,st);}
 const walking=speed>2;
 if(walking){
  const yaw=Math.atan2(dy,dx);
  st.yaw+=wrap(st.yaw,yaw)*(1-Math.exp(-dt*10));
  st.weight=clamp(st.weight+dt*2.15);
  const last=st.trace[0];
  if(!last||s.time-last.t>.038){
   st.trace.unshift({x:q.x,y:q.y,yaw:st.yaw,t:s.time});
   if(st.trace.length>22)st.trace.pop();
  }
 }else{
  st.weight=clamp(st.weight-dt*.94);
  // Stop sampling a moving history as the last ranks settle into the order.
  if(st.weight<=0)fieldStates.delete(q);
 }
}
function fieldTarget(s,q,u,i,loc){
 const st=fieldStates.get(q);
 if(!st)return null;
 const horse=q.role==='cavalry',key=u.i??i,lane=seed(key,913),timing=seed(key,2371),pace=seed(key,7151);
 // A marching soldier has an approximate place in the crowd, not a
 // reserved formation slot. Remember where they were standing at departure
 // to avoid making two halves cross the whole squad when the order comes in.
 let person=st.people.get(u);
 if(!person){
  const c=Math.cos(st.yaw),n=Math.sin(st.yaw),dx=u.x-q.x,dy=u.y-q.y;
  person={lead:clamp(dx*c+dy*n,-23,23)*.58+(pace-.5)*(horse?22:19),
          across:clamp(-dx*n+dy*c,-31,31)*.68+(lane-.5)*(horse?19:16)};
  st.people.set(u,person);
 }
 const lag=.075+clamp((13-person.lead)/37)*.34+timing*.16;
 const stamp=s.time-lag;
 let old={x:q.x,y:q.y,yaw:st.yaw,t:s.time};
 for(const t of st.trace){
  if(t.t>=old.t)continue;
  if(t.t<=stamp){
   const k=clamp((old.t-stamp)/(old.t-t.t));
   old={x:old.x+(t.x-old.x)*k,y:old.y+(t.y-old.y)*k,yaw:old.yaw+wrap(old.yaw,t.yaw)*k};break;
  }
  old=t;
 }
 const step=(s.time-st.phase)*(horse?3.3:2.7)+timing*6.283;
 const fore=person.lead+Math.sin(step)*2.3;
 const cross=person.across+Math.sin(step*.74+lane*6)*2.1;
 const c=Math.cos(old.yaw),n=Math.sin(old.yaw);
 const wx=clamp((old.x-q.x)*.33,-10,10),wy=clamp((old.y-q.y)*.33,-10,10);
 const w=st.weight;
 return {x:loc.x+(q.x+wx+c*fore-n*cross-loc.x)*w,
   y:loc.y+(q.y+wy+n*fore+c*cross-loc.y)*w,
   pace:1+(pace-.5)*.34*w,arrival:4+timing*4,organic:w};
}
// A formed wheel uses the history of the *ordered* facing. Inside files
// step first; later files walk their arc instead of inheriting the same yaw.
const wheels=new WeakMap();
function wheelTick(s,q,prior,wanted,eligible){
 if(!eligible){wheels.delete(q);return;}
 let w=wheels.get(q);
 const demand=wanted==null?0:wrap(prior,wanted),turn=wrap(prior,q.face);
 if(Math.abs(turn)<.001){if(w&&s.time-w.last>.59)wheels.delete(q);return;}
 const sign=Math.sign(turn);
 if(!w||w.sign!==sign){
  if(Math.abs(demand)<.34){wheels.delete(q);return;}
  w={sign,start:prior,total:Math.max(.35,Math.abs(demand)),swept:0,trace:[{t:s.time-.03,yaw:prior}]};
  wheels.set(q,w);
 }
 w.swept+=Math.abs(turn);w.last=s.time;
 w.total=Math.max(w.total,w.swept+Math.abs(demand-turn));
 w.trace.unshift({t:s.time,yaw:q.face});
 while(w.trace.length>2&&s.time-w.trace.at(-2).t>.69)w.trace.pop();
}
function wheelTarget(s,q,u,loc){
 const w=wheels.get(q);
 if(!w)return null;
 const cx=Math.cos(q.face),cy=Math.sin(q.face),dx=loc.x-q.x,dy=loc.y-q.y;
 const forward=dx*cx+dy*cy,side=-dx*cy+dy*cx;
 const outer=clamp(.5-side*w.sign/30),timing=seed(u.i,7607);
 const delay=.04+.25*outer+clamp(-forward/24)*.13+timing*.065;
 const stamp=s.time-delay;
 let a={t:s.time,yaw:q.face};
 for(const p of w.trace){
  if(p.t>=a.t)continue;
  if(p.t<=stamp){a={yaw:a.yaw+wrap(a.yaw,p.yaw)*clamp((a.t-stamp)/(a.t-p.t))};break;}
  a=p;
 }
 const fade=clamp(1-(s.time-w.last)/.58);
 const hump=Math.sin(Math.PI*clamp(w.swept/w.total))*fade;
 // A brief bias toward the inner shoulder makes its arc visibly tighter.
 // It fades to zero; the final command point and exact formation are unchanged.
 const pivot=w.sign*8*hump;
 const sx=-Math.sin(w.start)*pivot,sy=Math.cos(w.start)*pivot;
 const c=Math.cos(a.yaw),n=Math.sin(a.yaw);
 return {x:q.x+sx+c*forward-n*(side-pivot),y:q.y+sy+n*forward+c*(side-pivot),
   face:a.yaw,pace:.81+.31*outer,arrival:4.8+2.2*outer,organic:fade};
}
const api={wheelTick,wheelTarget,wheeling:q=>wheels.has(q),fieldTick,fieldTarget,fieldMarching:q=>q.moving&&fieldStates.has(q),yieldWeights,channeled,onSteps,reforming,posture,slot,horsePace,horseMomentum,REFORM};
root.RiverMarch=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
/* Demand-built, shared reverse shortest paths. Coordinates are arena units. */
(function(global){
'use strict';
const GRID=8, NX=Math.ceil((global.StoneMap?.size?.width||1100)/GRID)+1, NY=Math.ceil((global.StoneMap?.size?.height||790)/GRID)+1, SIZE=NX*NY, SPAN=35, LIMIT=24, STEP_BUDGET=320;
const diagonal=Math.SQRT2;
const directions=[[0,-1,1],[-1,0,1],[1,0,1],[0,1,1],[-1,-1,diagonal],[1,-1,diagonal],[-1,1,diagonal],[1,1,diagonal]];
const id=(i,j)=>i+j*NX;
const xy=k=>[k%NX,Math.floor(k/NX)];
const scope=(i,j)=>i>=0&&i<NX&&j>=0&&j<NY;
const unit=(x,y)=>{const len=Math.hypot(x,y);return len>.0001?{x:x/len,y:y/len}:null;};
class Heap{
 constructor(){this.a=[];}
 push(k,c){
  const a=this.a,elem=[k,c];let i=a.length;a.push(elem);
  while(i){const h=(i-1)>>1;if(a[h][1]<=c)break;a[i]=a[h];i=h;}
  a[i]=elem;
 }
 pop(){
  const a=this.a,out=a[0],last=a.pop();
  if(!a.length)return out;
  let i=0;
  while(true){
   const l=i*2+1,r=l+1;
   if(l>=a.length)break;
   const c=r<a.length&&a[r][1]<a[l][1]?r:l;
   if(a[c][1]>=last[1])break;
   a[i]=a[c];i=c;
  }
  a[i]=last;return out;
 }
 get size(){return this.a.length;}
}
function create(geometry){
 const states=new WeakMap();
 function signature(s){
  // Scope by topology, not damage: partial HP changes don't rebuild fields.
  let mask=0;
  for(let i=0;i<(s.buildings?.length||0);i++)if(s.buildings[i].hp<=0)mask+=2**i;
  return [s.terrainVersion||0,Number(s.gates?.outer>0),Number(s.gates?.inner>0),mask].join(':');
 }
 function state(s){
  const stamp=signature(s);let b=states.get(s);
  if(!b||b.stamp!==stamp){b={stamp,profiles:new Map(),fields:new Map(),builds:0,settled:0};states.set(s,b);}
  return b;
 }
 const profile=q=>(q.team||'')+':'+(q.role==='cavalry'?'horse':'foot');
 function terrain(s,q,x,y){return geometry.obstructed(s,q,x,y);}
 function direct(s,q,x,y,gx,gy){
  if(![x,y,gx,gy].every(Number.isFinite))return false;
  const distance=Math.hypot(gx-x,gy-y);
  const n=Math.max(1,Math.ceil(distance/(distance<=GRID*3?.45:2)));
  for(let j=1;j<=n;j++){const t=j/n;if(terrain(s,q,x+(gx-x)*t,y+(gy-y)*t))return false;}
  return true;
 }
 function cells(s,q,b){
  const key=profile(q);let value=b.profiles.get(key);
  if(!value){value={open:new Uint8Array(SIZE),cost:new Uint8Array(SIZE),edges:new Uint8Array(SIZE),checked:new Uint8Array(SIZE)};b.profiles.set(key,value);}
  return value;
 }
 function pass(s,q,p,i,j){
  if(!scope(i,j))return false;
  const k=id(i,j);const seen=p.open[k];
  if(seen)return seen===1;
  const good=!terrain(s,q,i*GRID,j*GRID);p.open[k]=good?1:2;
  return good;
 }
 function cost(s,q,p,i,j){
  const k=id(i,j);if(p.cost[k])return p.cost[k]/50;
  let wall=0;
  for(const [di,dj] of directions)if(!pass(s,q,p,i+di,j+dj))wall++;
  const value=50+wall*3;p.cost[k]=value;
  return value/50;
 }
 function link(s,q,p,i,j,dir){
  const [di,dj]=directions[dir],k=id(i,j),bit=1<<dir;
  if(p.checked[k]&bit)return !!(p.edges[k]&bit);
  p.checked[k]|=bit;
  if(!pass(s,q,p,i+di,j+dj)||di&&dj&&(!pass(s,q,p,i+di,j)||!pass(s,q,p,i,j+dj))||
    terrain(s,q,(i+di/3)*GRID,(j+dj/3)*GRID)||
    terrain(s,q,(i+di*2/3)*GRID,(j+dj*2/3)*GRID))return false;
  p.edges[k]|=bit;return true;
 }
 function field(s,q,b,gx,gy){
  const i=Math.round(gx/GRID),j=Math.round(gy/GRID);
  if(!scope(i,j))return null;
  const cache=profile(q)+':'+id(i,j);
  if(b.fields.has(cache)){
   const found=b.fields.get(cache);b.fields.delete(cache);b.fields.set(cache,found);return found;
  }
  const p=cells(s,q,b);
  let aim=null,best=Infinity;
  for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
   const score=dx*dx+dy*dy;
   if(score<best&&pass(s,q,p,i+dx,j+dy)){best=score;aim=[i+dx,j+dy];}
  }
  if(!aim)return null;
  const root=id(...aim);
  const f={p,root,minI:i-SPAN,maxI:i+SPAN,minJ:j-SPAN,maxJ:j+SPAN,cost:new Float32Array(SIZE),parent:new Int32Array(SIZE),done:new Uint8Array(SIZE),heap:new Heap()};
  f.parent.fill(-1);f.cost.fill(Infinity);f.cost[root]=0;f.heap.push(root,0);b.builds++;
  b.fields.set(cache,f);if(b.fields.size>LIMIT)b.fields.delete(b.fields.keys().next().value);
  return f;
 }
 function grow(s,q,f,b,want){
  const frame=s.time??Symbol();
  if(frame!==b.frame){b.frame=frame;b.left=STEP_BUDGET;}
  let left=b.left;
  while(f.heap.size&&left>0&&want.some(k=>!f.done[k])){
   const [k,weighted]=f.heap.pop();
   if(f.done[k])continue;
   left--;b.left--;b.settled++;
   f.done[k]=1;
   const [i,j]=xy(k),here=cost(s,q,f.p,i,j);
   for(let at=0;at<directions.length;at++){
    const [di,dj,dist]=directions[at],ni=i+di,nj=j+dj;
    if(ni<f.minI||ni>f.maxI||nj<f.minJ||nj>f.maxJ||!scope(ni,nj))continue;
    const n=id(ni,nj);
    if(f.done[n]||!link(s,q,f.p,i,j,at))continue;
    const next=weighted+dist*(here+cost(s,q,f.p,ni,nj))*.5;
    if(next>=f.cost[n]-.0001)continue;
    f.cost[n]=next;f.parent[n]=k;f.heap.push(n,next);
   }
  }
 }
 const within=(f,i,j)=>scope(i,j)&&i>=f.minI&&i<=f.maxI&&j>=f.minJ&&j<=f.maxJ;
 const safeHeading=(s,q,x,y,v)=>v&&direct(s,q,x,y,x+v.x*GRID,y+v.y*GRID);
 function sampleFor(s,q,x,y,gx,gy){
  if(![x,y,gx,gy].every(Number.isFinite))return null;
  if(x===gx&&y===gy)return null;
  const delta=unit(gx-x,gy-y);
  if(Math.hypot(gx-x,gy-y)<=GRID*2&&direct(s,q,x,y,gx,gy))return delta;
  const b=state(s), f=field(s,q,b,gx,gy);
  if(!f)return null;
  const gx0=x/GRID,gy0=y/GRID,i=Math.floor(gx0),j=Math.floor(gy0),fx=gx0-i,fy=gy0-j;
  if(!within(f,i,j))return null;
  const around=[[i,j,(1-fx)*(1-fy)],[i+1,j,fx*(1-fy)],[i,j+1,(1-fx)*fy],[i+1,j+1,fx*fy]]
   .filter(([a,b])=>within(f,a,b)&&pass(s,q,f.p,a,b)&&direct(s,q,x,y,a*GRID,b*GRID));
  grow(s,q,f,b,around.map(([a,b])=>id(a,b)));
  let vx=0,vy=0,weight=0,lead=null,leadScore=Infinity;
  for(const [a,b,w] of around){
   if(!w)continue;
   const k=id(a,b),parent=f.parent[k];
   if(!f.done[k]||parent<0)continue;
   const [pi,pj]=xy(parent);
   const u=unit(pi-a,pj-b);
   vx+=u.x*w;vy+=u.y*w;weight+=w;
   // Aim through the next bend only from the best visible downhill neighbor.
   // A wall between us and this look-ahead forbids pulling the blend toward it.
   const next=f.parent[parent];
   if(next>=0){
    const [ni,nj]=xy(next),dx=ni*GRID-x,dy=nj*GRID-y,d=Math.hypot(dx,dy);
    const score=f.cost[k]+Math.hypot(a*GRID-x,b*GRID-y)/GRID;
    if(d>=GRID&&score<leadScore&&direct(s,q,x,y,ni*GRID,nj*GRID)){
     lead=unit(dx,dy);leadScore=score;
    }
   }
  }
  const blended=weight?unit(vx/weight,vy/weight):null;
  if(blended&&lead&&blended.x*lead.x+blended.y*lead.y>.30){
   const arc=unit(blended.x*.72+lead.x*.28,blended.y*.72+lead.y*.28);
   if(safeHeading(s,q,x,y,arc))return arc;
  }
  if(safeHeading(s,q,x,y,blended))return blended;
  // A blend adjacent to solid terrain can be unsafe. Follow a visible neighbor
  // of the current cell in strict cost order instead, never adding wall normals.
  const alternatives=[];
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
   const a=i+di,b=j+dj;
   if(!within(f,a,b))continue;
   const k=id(a,b);
   if(!f.done[k]||!direct(s,q,x,y,a*GRID,b*GRID))continue;
   const dx=a*GRID-x,dy=b*GRID-y,len=Math.hypot(dx,dy);
   if(len<1)continue;
   const v=unit(dx,dy),check=Math.max(2,Math.min(len,GRID));
   if(direct(s,q,x,y,x+v.x*check,y+v.y*check))alternatives.push({v,score:f.cost[k]+len/GRID});
  }
  alternatives.sort((a,b)=>a.score-b.score);
  return alternatives[0]?.v??null;
 }
 function steer(s,q,x,y,gx,gy){
  const dx=gx-x,dy=gy-y,len=Math.hypot(dx,dy);
  if(len>0&&len<=GRID*10&&direct(s,q,x,y,gx,gy))return unit(dx,dy);
  return sampleFor(s,q,x,y,gx,gy);
 }
 function stats(s){
  const b=states.get(s);
  return b?{fields:b.fields.size,builds:b.builds,settled:b.settled,stamp:b.stamp}:{fields:0,builds:0,settled:0,stamp:null};
 }
 return {direct,steer,sampleFor,stats};
}
const geometry=global.RiverGeometry||(typeof require==='function'?require('./riverbend-geometry.js'):null);
const RiverFlow={...create(geometry),create,GRID};
global.RiverFlow=RiverFlow;
if(typeof module!=='undefined')module.exports=RiverFlow;
})(typeof window==='undefined'?globalThis:window);

;
/* Fictional battle movement: capped deterministic steering, never bypasses map collision. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mag=(x,y)=>Math.hypot(x,y);
const unit=(x,y)=>{const d=mag(x,y)||1;return {x:x/d,y:y/d};};
const heading=(a,b)=>Math.cos(a)*b.x+Math.sin(a)*b.y;
function groundHeight(p){if(p.z===1)return 1;if(p.x>=587&&p.x<=794&&p.y>=90&&p.y<249)return .55;if(p.x>603&&p.x<633&&p.y>249&&p.y<354)return .55*(354-p.y)/105;return 0;}
function hill(a,b){return clamp(1+(groundHeight(a)-groundHeight(b))*.22,.78,1.22);}
// One lightweight snapshot per simulation tick, shared by both sides. Read positions
// before individual updates so soldier order does not change what counts as traffic.
const trafficFrames=new WeakMap(), CELL=28;
function trafficFrame(s){
 const found=trafficFrames.get(s);if(found?.time===s.time)return found.buckets;
 const buckets=new Map();
 for(const q of s.squads)if(!q.inBuilding&&!q.travel&&!q.rout)
  for(const u of q.units)if(u.hp>0){
   const key=Math.floor(u.x/CELL)+':'+Math.floor(u.y/CELL);
   if(!buckets.has(key))buckets.set(key,[]);
   buckets.get(key).push({q,x:u.x,y:u.y,z:u.z,vx:u.vx||0,vy:u.vy||0});
  }
 trafficFrames.set(s,{time:s.time,buckets});return buckets;
}
function traffic(s,q,u,dir,blocked){
 const clear={dir,pace:1};
 if(!q.moving||q.stairActive||q.narrowHop||q.rout||q.contactRead?.engaged)return clear;
 const nearby=[], buckets=trafficFrame(s),ix=Math.floor(u.x/CELL),iy=Math.floor(u.y/CELL);
 for(let i=ix-1;i<=ix+1;i++)for(let j=iy-1;j<=iy+1;j++)
  for(const a of buckets.get(i+':'+j)||[]){
   if(a.q===q||a.q.team!==q.team||a.z!==u.z)continue;
   const dx=a.x-u.x,dy=a.y-u.y,along=dir.x*dx+dir.y*dy;
   if(along>-2&&along<27&&Math.abs(dir.x*dy-dir.y*dx)<15)nearby.push(a);
  }
 if(!nearby.length)return clear;
 const lanes=[0,.40,.72,-.40,-.72], clearance=q.role==='cavalry'?7:5.5;
 let best=null;
 for(const turn of lanes){
  const h=unit(dir.x-dir.y*turn,dir.y+dir.x*turn);
  let score=Math.abs(turn)*.23, nearest=Infinity;
  for(const look of [4,8,13]){
   const x=u.x+h.x*look,y=u.y+h.y*look;
   if(blocked(x,y)){score=Infinity;break;}
   for(const a of nearby){
    const lead=a.q.moving?look*.018:0;
    const gap=mag(x-a.x-a.vx*lead,y-a.y-a.vy*lead);
    nearest=Math.min(nearest,gap);
    score+=Math.max(0,clearance+2-gap)*.18;
   }
  }
  if(!best||score<best.score)best={dir:h,score,nearest};
 }
 if(!Number.isFinite(best.score))return {dir,pace:.45};
 // Slow down instead of repeatedly trying to squeeze past a packed friendly line.
 return {dir:best.dir,pace:clamp((best.nearest+1)/(clearance+1),.28,1)};
}
function walk(s,q,u,aim,dt,speed,opts){
 const dx=aim.x-u.x,dy=aim.y-u.y,d=mag(dx,dy),stop=d<.09;
 if(stop&&!(u.skidUntil>s.time)){u.vx=0;u.vy=0;return {x:u.x,y:u.y,step:0};}
 if(u.downUntil>s.time&&!(u.skidUntil>s.time)){u.vx=0;u.vy=0;return {x:u.x,y:u.y,step:0};}
 let dir=unit(dx,dy);
 const blocked=opts.blocked,look=Math.min(17,d);
 const clear=(x,y,len)=>{for(let a=2;a<len;a+=2)if(blocked(u.x+x*a,u.y+y*a))return false;return !blocked(u.x+x*len,u.y+y*len);};
 if(opts.flow&&look>1&&!clear(dir.x,dir.y,look)){
  const alt=opts.flow(u.x,u.y,aim.x,aim.y);if(alt)dir=unit(alt.x,alt.y);
 }
 const lane=opts.free&&!opts.pursuit&&d>8?traffic(s,q,u,dir,blocked):{dir,pace:1};
 dir=lane.dir;
 const close=opts.engaged&&!opts.pursuit;
 let cap=speed*(close?(opts.withdraw?.58:.43):lane.pace);
 const gait=opts.field;
 if(gait){
  cap*=gait.pace;
  // Arrival is gradual and varies by soldier so the whole rank doesn't stop on one tick.
  if(!q.moving||d<gait.arrival)cap=Math.min(cap,d*(3.4+gait.pace));
 }
 const alpha=1-Math.exp(-dt*(close?19:opts.pursuit?10:gait?8+gait.pace*3:13));
 let vx=(u.vx||0)+(dir.x*cap-(u.vx||0))*alpha,vy=(u.vy||0)+(dir.y*cap-(u.vy||0))*alpha;
 if(!gait&&(!opts.free&&!opts.pursuit||d<3)){vx=dir.x*cap;vy=dir.y*cap;}
 // A safe sampled direction can still be spoiled by last tick's velocity.
 // Bleed that carry at a wall instead of spending multiple ticks sliding into it.
 const carry=unit(vx,vy);
 if(opts.free&&d>3&&!clear(carry.x,carry.y,Math.min(5,d))&&clear(dir.x,dir.y,Math.min(5,d))){
  vx=dir.x*Math.min(cap,mag(vx,vy));vy=dir.y*Math.min(cap,mag(vx,vy));
 }
 u.vx=vx;u.vy=vy;
 const skid=u.skidUntil>s.time;
 const linger=skid?clamp((u.skidUntil-s.time)/.48,0,1):0;
 let x=u.x+vx*dt,y=u.y+vy*dt;
 if(d<=mag(vx,vy)*dt&&heading(Math.atan2(dy,dx),unit(vx,vy))>.94){x=aim.x;y=aim.y;}
 if(linger){x+=(u.skidX||0)*linger*dt;y+=(u.skidY||0)*linger*dt;}
 return {x,y,step:mag(x-u.x,y-u.y)};
}
// Game-space clearance for a short animation or direct shot. Area siege and
// long arcing projectiles have their own rules; dead bodies don't block a shot.
function allyInLane(u,angle,reach,friends,width=2.8){
 const x=Math.cos(angle),y=Math.sin(angle);
 for(const {u:v} of friends){
  if(v===u||v.hp<=0||v.z!==u.z)continue;
  const dx=v.x-u.x,dy=v.y-u.y,front=x*dx+y*dy;
  if(front>.55&&front<reach&&Math.abs(x*dy-y*dx)<width)return true;
 }
 return false;
}
function pursuit(q,u,opponents,now,can){
 let prey=null,score=39;
 const f=u.angle??q.face;
 for(const e of opponents){
  if(!e.q.rout||e.u.hp<=0||e.u.z!==u.z)continue;
  const dx=e.u.x-u.x,dy=e.u.y-u.y,d=mag(dx,dy);
  if(d>=score||heading(f,unit(dx,dy))<-.12||!can(u,e.u))continue;
  score=d;prey=e;
 }
 if(!prey)return null;
 const dx=prey.u.x-u.x,dy=prey.u.y-u.y;
 const dir=unit(dx,dy);
 return {prey,aim:{x:prey.u.x+dir.x*9+(prey.u.vx||0)*.12,y:prey.u.y+dir.y*9+(prey.u.vy||0)*.12}};
}
function retreatRisk(q,c,goal){
 if(!c?.engaged||!goal)return 0;
 const direction=unit(goal.x-q.x,goal.y-q.y);
 let risk=0;
 for(const foe of c.threats||[]){
  const t=unit(foe.x-q.x,foe.y-q.y),dot=direction.x*t.x+direction.y*t.y;
  if(dot>.34)risk=Math.max(risk,clamp((dot-.34)/.66,0,1));
 }
 return risk;
}
function edgeResponse(q,u,slot,threat){
 const dx=threat.x-u.x,dy=threat.y-u.y,d=mag(dx,dy);
 if(d>22||d<.1)return null;
 const outward=heading(q.face,unit(u.x-q.x,u.y-q.y));
 const side=heading(q.face,unit(threat.x-q.x,threat.y-q.y));
 if(outward>.28||side>.32||mag(u.x-q.x,u.y-q.y)<6)return null;
 const drift=Math.min(7,Math.max(0,d-8)),x=u.x+dx/d*drift,y=u.y+dy/d*drift;
 return {x:clamp(x,slot.x-7,slot.x+7),y:clamp(y,slot.y-7,slot.y+7),angle:Math.atan2(dy,dx)};
}
// Normalized heights for scripted game crossings, not world measurements.
function fallImpact(height){
 const h=clamp(height,0,1);
 if(h<.07)return null; // still on the ground
 return {damage:Math.round(2+28*h*h),recovery:.25+.80*h,duration:.21+.33*Math.sqrt(h),lift:6+25*h};
}
function stairStride(ratio,rank){
 const p=clamp(ratio,0,1)*6, tread=Math.floor(p),part=p-tread;
 return {travel:(tread+part*part*(3-2*part))/6,
  step:(tread+rank)%4, lift:Math.sin(Math.PI*part)*1.1};
}
const api={fallImpact,stairStride,groundHeight,hill,trafficFrame,traffic,walk,allyInLane,pursuit,retreatRisk,edgeResponse};
root.RiverMotion=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
/* Pure local-contact readings for the fictional Riverbend simulation. */
(function(g){
'use strict';
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const norm=(x,y)=>Math.hypot(x,y);
const living=a=>a.hp>0;
const blank=()=>({front:0,flank:0,rear:0,engaged:false,pin:0,enemy:null,dx:0,dy:0,force:0,retreatThrough:false,responders:[]});
// A contact requires close living ranks in the same physical lane, not simply nearby flags.
function measure(s,q,api={}){
 const out=blank();
 if(!q||q.inBuilding||q.rout||q.routed)return out;
 const own=(q.units||[]).filter(living);
 if(!own.length)return out;
 const face=Number.isFinite(q.face)?q.face:0, fx=Math.cos(face),fy=Math.sin(face);
 const getCount=api.count||(z=>(z.units||[]).reduce((n,u)=>n+Number(living(u)),0));
 const reach=api.canReach||(()=>true), reach2=22*22;
 const byEnemy=new Map(), touched=new Map();
 let closestX=0,closestY=0,weight=0, frontal=0,lateral=0,behind=0;
 const box=own.reduce((b,u)=>[Math.min(b[0],u.x),Math.min(b[1],u.y),Math.max(b[2],u.x),Math.max(b[3],u.y)],
  [Infinity,Infinity,-Infinity,-Infinity]);
 for(const e of s.squads||[]){
  if(e===q||e.team===q.team||e.rout||e.routed||e.inBuilding||!getCount(e))continue;
  const neighbors=(e.units||[]).filter(u=>living(u)&&u.x>box[0]-22&&u.x<box[2]+22&&u.y>box[1]-22&&u.y<box[3]+22);
  if(!neighbors.length)continue;
  let score=0;
  const enemyFace=e.face??0, ex=Math.cos(enemyFace),ey=Math.sin(enemyFace);
  for(const v of neighbors){
   let near=null, best=reach2;
   for(const u of own){
    if((u.z??q.z)!==(v.z??e.z))continue;
    const x=v.x-u.x,y=v.y-u.y,d=x*x+y*y;
    if(d>=best||!reach(s,u,v,false))continue;
    near=u;best=d;
   }
   if(!near)continue;
   const d=Math.sqrt(best), x=v.x-near.x,y=v.y-near.y;
   const zx=v.x-q.x,zy=v.y-q.y, center=norm(zx,zy);
   // For an overlapped opponent, classify its whole contact from the local pair.
   const dot=center>8?(zx*fx+zy*fy)/center:d>1?(x*fx+y*fy)/d:(-ex*fx-ey*fy);
   const approach=center>5?-(zx*ex+zy*ey)/center:0;
   const pressure=(.28+.72*(1-d/22))*(e.moving&&approach>.32?1.25:1)*
    (e.role==='cavalry'&&e.moving&&approach>.4?1.23:1);
   if(dot>=.48)frontal+=pressure;
   else if(dot<=-.53)behind+=pressure;
   else lateral+=pressure;
   score+=pressure;
   closestX+=zx*pressure;closestY+=zy*pressure;weight+=pressure;
   const prev=touched.get(near)||0;touched.set(near,Math.max(prev,pressure));
  }
  if(score>0)byEnemy.set(e,score);
 }
 if(!weight)return out;
 const denom=Math.max(2.5,Math.min(9,own.length*.38));
 out.front=clamp(frontal/denom);out.flank=clamp(lateral/denom);out.rear=clamp(behind/denom);
 let power=0;
 for(const [e,p] of byEnemy)if(p>power){out.enemy=e;power=p;}
 const axis=norm(closestX,closestY),enemyAxis=out.enemy?norm(out.enemy.x-q.x,out.enemy.y-q.y):0;
 if(axis>1){out.dx=closestX/axis;out.dy=closestY/axis;}
 else if(enemyAxis>1){out.dx=(out.enemy.x-q.x)/enemyAxis;out.dy=(out.enemy.y-q.y)/enemyAxis;}
 else {out.dx=fx;out.dy=fy;}
 out.responders=[...touched.keys()].map(u=>u.i).filter(Number.isFinite).sort((a,b)=>a-b);
 out.engaged=touched.size>0;
 // Bracing needs local depth: distant soldiers on the other wing do not back these ranks.
 const leading=[...touched.keys()];
 const backed=leading.filter(u=>own.some(v=>{
  if(v===u||(u.z??q.z)!==(v.z??q.z))return false;
  const x=v.x-u.x,y=v.y-u.y,depth=-(x*out.dx+y*out.dy),span=Math.abs(x*out.dy-y*out.dx);
  return depth>=3&&depth<=17&&span<=6.5;
 })).length;
 const orderly=(api.settled?.(s,q)??!q.moving)&&!q.brokenFormation;
 const brace=orderly&&backed>=2&&(api.brace?.(s,q,out.front>.16)??(q.role==='spears'&&['pike','square'].includes(q.formation)));
 const opposed=Math.max(0,weight-[...touched.values()].reduce((n,v)=>n+v,0));
 out.force=clamp(weight/(denom*1.65));
 out.pin=clamp((frontal*.64+lateral*.94+behind*1.28+opposed*.27)/denom)*(brace?.73:1);
 out.retreatThrough=behind>Math.max(.3,frontal*.45)&&out.rear>.11;
 return out;
}
function retreat(s,q,contact,dest){
 const v=Array.isArray(dest)?{x:dest[0],y:dest[1]}:dest;
 if(!v||!q||!contact?.engaged)return {through:false,away:false,alignment:0,scale:1};
 const x=v.x-q.x,y=v.y-q.y,d=norm(x,y);
 if(!Number.isFinite(d)||d<.5)return {through:false,away:false,alignment:0,scale:1};
 const alignment=(x*contact.dx+y*contact.dy)/d;
 const pin=contact.pin||0, away=alignment<-.27&&!contact.retreatThrough;
 const through=alignment>.22&&pin>.12||alignment<-.1&&contact.retreatThrough&&contact.rear>.2;
 return {through,away,alignment,scale:through?clamp(.72-.40*pin,.34,1):away?clamp(.91-.18*pin,.72,1):clamp(.86-.26*pin,.55,1)};
}
function impact(s,q,u,opp,v,{braced=false}={}){
 if(!q||!opp||!u||!v||q.role!=='cavalry'||!q.moving||q.brokenFormation||q.travel||
    (u.z??q.z)!==(v.z??opp.z)||(q.chargeRun??0)<19)return {push:0,stagger:0};
 const x=v.x-u.x,y=v.y-u.y,d=norm(x,y);
 const angle=Number.isFinite(q.face)?q.face:0,lining=d>.5?(x*Math.cos(angle)+y*Math.sin(angle))/d:1;
 if(lining<.52)return {push:0,stagger:0};
 const buildup=clamp(((q.chargeRun??0)-17)/49), shock=buildup*(q.formation==='wedge'?1.18:1);
 return braced?{push:0,stagger:.13*shock}:{push:clamp(shock*6.4,0,7.5),stagger:clamp(shock*.58,0,.69)};
}
const exported={measure,retreat,impact};
g.RiverFriction=exported;
if(typeof module!=='undefined')module.exports=exported;
})(typeof window==='undefined'?globalThis:window);

;
(function(global){
'use strict';
const RANGE=136, DELAY=.7, COOLDOWN=4.8;
const cfg=global.StoneConfig||(typeof require==='function'?require('./config.js'):null);
const moraleBreak=cfg?.morale?.breaks??12;
const officerHP=cfg?.health?.officer??25;
const init=()=>({pending:[],routed:{},nextShock:{},exposure:{}});
const get=s=>s.riverMorale??=init();
const norm=a=>Math.atan2(Math.sin(a),Math.cos(a));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=x=>Math.min(100,Math.max(0,x));
const leader=q=>{
 const c=q.units?.find(u=>u.i===0||u.leader);
 if(!c||!(c.hp>0))return .5;
 return c.hp>=.4*(c.maxhp??c.maxHp??officerHP)?1:.78;
};
const alive=(q,api)=>q&&!q.rout&&!q.routed&&q.morale>=moraleBreak&&
 (api.count?.(q)??q.units?.filter(u=>u.hp>0).length??q.n??0)>0;
function sector(defender,source){
 if(!defender||!source||!Number.isFinite(defender.face)||distance(defender,source)<.01)return 'front';
 const a=Math.abs(norm(Math.atan2(source.y-defender.y,source.x-defender.x)-defender.face));
 return a>=2*Math.PI/3?'rear':a>Math.PI/3?'flank':'front';
}
function rout(s,q){
 if(!q?.rout||!Number.isFinite(s?.time)||!q.id)return false;
 const m=get(s);
 if(m.routed[q.id])return false;
 m.routed[q.id]=true;
 m.pending.push({at:s.time+DELAY,id:q.id,team:q.team,x:q.x,y:q.y,z:q.z,name:q.name??q.id});
 return true;
}
// Strike reports just keep recent directional awareness. Rates use simulation
// seconds below, so a dozen soldiers landing together never stacks a dozen hits.
function contact(s,q,source){
 if(!q||q.rout||!q.id||!source||q===source||source.team&&q.team===source.team||
  q.z!==source.z||!Number.isFinite(s?.time))return;
 const side=sector(q,source);
 if(side==='front')return;
 const m=get(s), a=m.exposure[q.id]??={rear:-Infinity,flank:-Infinity,last:-Infinity,taken:0};
 if(s.time-a.last>2.75)a.taken=0;
 a[side]=s.time;
 a.last=s.time;
}
function tick(s,dt,api={}){
 if(!s||s.paused||s.mode!=='battle'||!Number.isFinite(dt)||dt<=0||!s.riverMorale)return;
 const m=get(s), now=s.time, due=m.pending.filter(w=>w.at<=now+1e-7);
 m.pending=m.pending.filter(w=>w.at>now+1e-7);
 for(const q of s.squads){
  if(!alive(q,api))continue;
  if(due.length&&(m.nextShock[q.id]??-Infinity)<=now){
   let strongest=0,source=null;
   for(const w of due){
    if(w.team!==q.team||w.id===q.id||w.z!==q.z)continue;
    const d=distance(w,q);
    if(d>RANGE||api.sees?.(s,q,w)!==true)continue;
    const damage=(10.5-7*leader(q))*(1-.46*d/RANGE);
    if(damage>strongest){strongest=damage;source=w;}
   }
   if(source){
    q.morale=clamp(q.morale-strongest);
    m.nextShock[q.id]=now+COOLDOWN;
    q.moraleShockUntil=now+1.5;
    api.say?.(s,(q.name??q.id)+' is shaken by '+source.name+' routing.');
   }
  }
  const a=m.exposure[q.id];
  if(!a||now-a.last>.55||a.taken>=12)continue;
  const rate=now-a.rear<=.55?2.1:1.1;
  const damage=Math.min(12-a.taken,Math.min(.06,dt)*rate*(1.35-.35*leader(q)));
  a.taken+=damage;
  q.morale=clamp(q.morale-damage);
  q.moraleFlankUntil=now+.3;
 }
}
const morale={rout,tick,sector,contact};
global.RiverMorale=morale;
if(typeof module!=='undefined')module.exports=morale;
})(typeof window==='undefined'?globalThis:window);

;
/* Shared deterministic atmosphere, ground conditions and stamina for the fictional battle. */
(function (global) {
'use strict';
const modes=Object.freeze({dry:Object.freeze({title:'Dry',rain:0}),rain:Object.freeze({title:'Steady rain',rain:1})});
const terrainKinds=new Set(['dirt','stone','stairs','grass','rubble','water']);
const clamp=(n,low=0,high=1)=>Math.max(low,Math.min(high,n));
const get=(o,k,f)=>Number.isFinite(o?.[k])?o[k]:f;
const loc=(map,value)=>{
 const p=typeof value==='string'?map.nodes?.[value]:value;
 if(Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))return [p[0],p[1]];
 if(Number.isFinite(p?.x)&&Number.isFinite(p?.y))return [p.x,p.y];
 return null;
};
function zone(map,z){
 if(!terrainKinds.has(z?.kind))return null;
 const shape={kind:z.kind,z:Number.isFinite(z.z)?z.z:null};
 if(Array.isArray(z.path)){
  const pp=z.path.map(p=>loc(map,p));if(pp.length<2||pp.some(p=>!p))return null;
  return {...shape,path:pp,width:clamp(get(z,'width',20),1,120)};
 }
 if(Array.isArray(z.polygon)){
  const pp=z.polygon.map(p=>loc(map,p));return pp.length>=3&&pp.every(Boolean)?{...shape,polygon:pp}:null;
 }
 if([z.x,z.y,z.w,z.h].every(Number.isFinite)&&z.w>0&&z.h>0)return {...shape,x:z.x,y:z.y,w:z.w,h:z.h};
 return null;
}
function init(s,map={},mode='dry'){
 if(s.weather)return s.weather;
 const cfg=map.weatherTerrain;
 if(!cfg)return null;
 const w=cfg.wind, norm=Math.max(1,Math.hypot(get(w,'x',0),get(w,'y',0)));
 s.weather={mode:'dry',wet:0,default:terrainKinds.has(cfg.default)?cfg.default:'dirt',
  wind:{x:get(w,'x',0)/norm,y:get(w,'y',0)/norm},
  rainStart:clamp(get(cfg,'rainStart',.32)),
  rainBuildTime:clamp(get(cfg,'rainBuildTime',26),2,180),
  zones:(cfg.zones||[]).map(z=>zone(map,z)).filter(Boolean)};
 setMode(s,mode);
 return s.weather;
}
function setMode(s,mode){
 if(!s.weather||!Object.hasOwn(modes,mode))return false;
 s.weather.mode=mode;s.weather.wet=mode==='rain'?s.weather.rainStart:0;
 return true;
}
function tick(s,dt){
 const w=s.weather;
 if(!w||s.paused||s.mode==='deploy'||s.mode==='ended'||!Number.isFinite(dt)||dt<=0)return;
 w.wet=clamp(w.wet+dt*(w.mode==='rain'?1:-.45)/w.rainBuildTime);
}
function segmentDistance2(x,y,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],len2=dx*dx+dy*dy;
 const t=len2?clamp(((x-a[0])*dx+(y-a[1])*dy)/len2):0;
 return (x-a[0]-dx*t)**2+(y-a[1]-dy*t)**2;
}
function inZone(x,y,z,o){
 if(o.z!==null&&o.z!==z)return false;
 if(o.path){for(let i=1;i<o.path.length;i++)if(segmentDistance2(x,y,o.path[i-1],o.path[i])<=(o.width*.5)**2)return true;return false;}
 if(o.polygon){
  let inside=false;
  for(let i=0,j=o.polygon.length-1;i<o.polygon.length;j=i++){
   const a=o.polygon[i],b=o.polygon[j];
   if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
 }
 return x>=o.x&&x<=o.x+o.w&&y>=o.y&&y<=o.y+o.h;
}
function rubble(s,x,y){
 return !!s.buildings?.some(b=>b.hp<=0&&Number.isFinite(b.x)&&Number.isFinite(b.y)&&Number.isFinite(b.w)&&Number.isFinite(b.h)&&
  x>=b.x&&y>=b.y&&x<=b.x+b.w&&y<=b.y+b.h);
}
function terrain(s,x,y,z=0){
 const w=s.weather;
 let kind='ground';
 if(w){
  kind=w.default;
  if(z>0)kind='stone';
  else if(rubble(s,x,y))kind='rubble';
  else for(let i=w.zones.length-1;i>=0;i--)if(inZone(x,y,z,w.zones[i])){kind=w.zones[i].kind;break;}
 }
 const wet=kind==='dirt'||kind==='grass'?(w?.wet??0)*(kind==='grass'?.75:1):0;
 const muddy=wet>=.26;
 const speed=kind==='rubble'?[.84,.69,.76,.5]:kind==='water'?[.67,.53,.5,0]:[1-.15*wet,1-.25*wet,1-.25*wet,1-.43*wet];
 return {kind:kind==='dirt'&&muddy?'mud':kind,base:kind,wet,muddy,rubble:kind==='rubble',paceFoot:speed[0],paceHorse:speed[1],paceEngine:speed[2],charge:speed[3]};
}
const horse=q=>q.role==='cavalry';
const tired=q=>clamp(((q.fatigue||0)-35)/65);
function pace(s,q){const a=terrain(s,q.x,q.y,q.z);return (horse(q)?a.paceHorse:a.paceFoot)*(1-(s.weather?.mode? .19*tired(q):0));}
function enginePace(s,e){return terrain(s,e.x,e.y,e.z).paceEngine;}
function charge(s,q){return terrain(s,q.x,q.y,q.z).charge*(1-(s.weather?.mode? .22*tired(q):0));}
function fatigue(s,q,dt,flags={}){
 if(!s.weather||s.paused||s.mode==='deploy'||s.mode==='ended'||!Number.isFinite(dt)||dt<=0)return q.fatigue||0;
 const ground=terrain(s,q.x,q.y,q.z),travel=q.travel;
 const climbing=flags.climbing??!!travel,engaged=flags.engaged??!!q.contactRead?.engaged;
 const moving=flags.moving??!!q.moving,running=flags.running??((q.chargeUntil||0)>(s.time||0)||q.rout);
 let change=0;
 if(engaged)change+=3.25;
 if(climbing)change+=2.4;
 if(running)change+=4.55;
 if((running||climbing||engaged)&&moving&&ground.muddy)change+=1.2*ground.wet;
 if(change===0)change=moving?-1.25:-5.9;
 q.fatigue=clamp((q.fatigue||0)+change*dt,0,100);
 return q.fatigue;
}
function fatigueRead(s,q){
 const f=s.weather?(q.fatigue||0):0;
 return {value:f,level:f>=78?'Exhausted':f>=45?'Tired':'Fresh',cohesion:f>=45?1-.18*tired(q):1};
}
function fire(s,x,y,{sheltered=false}={}){
 const w=s.weather,wet=w?.wet??0;
 const exposure=sheltered?.18:1;
 return {ignite:1-.58*wet*exposure,burn:1-.70*wet*exposure,spread:1-.76*wet*exposure};
}
function drift(s,dt=1){
 const w=s.weather?.wind;
 if(!w||!Number.isFinite(dt)||dt<0)return {x:0,y:0};
 return {x:w.x*dt*10,y:w.y*dt*10};
}
function sight(s){const w=s.weather;return w?.mode==='rain'?1-.12*w.wet:1;}
function volleySpread(s,range,serial=0){
 const w=s.weather?.wind;
 if(!w||range<=85)return {x:0,y:0};
 // No new random stream: the order/projectile sequence owns the deterministic cue.
 const sign=serial%2===0?-1:1, strength=Math.hypot(w.x,w.y);
 const wide=clamp((range-85)/100)*Math.max(0,strength-.45)*8*sign;
 return {x:-w.y*wide,y:w.x*wide};
}
function status(s){
 const w=s.weather;
 if(!w)return {mode:'dry',label:'Dry',forecast:'Dry',wet:0,wind:{x:0,y:0},windDirection:'Calm',windStrength:0};
 const strength=Math.hypot(w.wind.x,w.wind.y), dirs=['E','SE','S','SW','W','NW','N','NE'];
 const d=strength<.08?'Calm':dirs[(Math.round(Math.atan2(w.wind.y,w.wind.x)/(Math.PI/4))+8)%8];
 return {mode:w.mode,label:modes[w.mode].title,forecast:modes[w.mode].title,wet:w.wet,wind:{...w.wind},windDirection:d,windStrength:strength};
}
const api={modes,init,setMode,tick,terrain,pace,enginePace,charge,fatigue,fatigueRead,fire,drift,sight,volleySpread,status};
global.RiverWeather=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
/* Authored positions with common town-fight rules. No hardcoded routes or factions. */
(function(root){
'use strict';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const validPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const A='blue', D='red';
const get=s=>s.groundTactics;
const list=(arr,defaults)=>Array.isArray(arr)?arr.filter(p=>p&&typeof p.id==='string'&&validPoint(p)).map(p=>({...defaults,...p})): [];
const alive=u=>u.hp>0;
const available=q=>q&&(q.units||[]).some(alive)&&!q.rout&&!q.travel&&!q.inBuilding;
const grounding=q=>q.z==null||q.z===0;
const inside=(value,center,r)=>d(value,center)<r;
const now=s=>Number.isFinite(s.time)?s.time:0;
const isPlaying=s=>!s.mode||s.mode==='battle';
const roleClear=q=>['swords','spears','infantry','scout','scouts'].includes(q.role);

function init(s,spec){
 if(!spec){s.groundTactics=null;return null;}
 const defender=spec.defender||D,attacker=spec.attacker||(defender===D?A:D);
 const routes=list(spec.routes,{radius:36,label:'Lane'});
 const know=()=>({routes:Object.create(null),barricades:Object.create(null),clouds:Object.create(null)});
 const g=s.groundTactics={defender,attacker,
  smokeSites:list(spec.smoke,{label:'Smoke position',radius:28,duration:10,warning:1.1,z:0}),
  barricadeSites:list(spec.barricades,{label:'Barricade position',radius:13,clearSeconds:3,mode:'slow',z:0}),
  fallbackSites:list(spec.fallback,{label:'Fallback position',radius:14,z:0}),
  routes,smokeCharges:clamp(spec.smokeCharges??2,0,6),barricadeCharges:clamp(spec.barricadeCharges??1,0,4),
  clouds:[],barricades:[],usedSmoke:Object.create(null),clearing:Object.create(null),fallbackOrders:Object.create(null),
  knowledge:{[defender]:know(),[attacker]:know()},notice:Object.create(null),clock:-Infinity,
  bot:spec.bot!==false,botLast:-Infinity,botFallback:Object.create(null)};
 // AI prepares a single authored site only if the map explicitly opts in.
 if(g.bot&&s.mode==='deploy'&&s.playerTeam&&s.playerTeam!==defender&&spec.aiBarricade){
  issue(s,defender,{type:'barricade',siteId:spec.aiBarricade});
 }
 return g;
}
function squad(s,id,team){return (s.squads||[]).find(q=>q.id===id&&q.team===team);}
const fail=reason=>({ok:false,reason});
const pass=(phase,info={})=>({ok:true,phase,...info});
function tell(s,g,team,msg,hooks){g.notice[team]=msg;if(team===s.playerTeam)hooks.say?.(msg);}
function siteOf(g,type,id){return g[type].find(p=>p.id===id);}
function sourceOf(g,id){return g.barricades.find(b=>b.id===id);}
function contactsSee(s,team,p,hooks,{cloud=false}={}){
 if(!hooks.visible)return false; // fail closed; the engine supplies terrain LOS
 // Visibility for the cloud's *surface* must not ask whether a target in its
 // opaque center is visible. The renderer can use the option to show its edge.
 return !!hooks.visible(team,p.x,p.y,{...p,cloudSurface:cloud});
}
function issue(s,team,order,hooks={}){
 const g=get(s),q=order?.squadId?squad(s,order.squadId,team):null;
 if(!g||!order||(team!==g.defender&&team!==g.attacker))return fail('Tactics are unavailable on this map.');
 if(s.mode==='ended')return fail('The battle is over.');
 if(order.type==='smoke'){
  const spec=siteOf(g,'smokeSites',order.siteId);
  if(team!==g.defender||!spec||!isPlaying(s))return fail('Choose a defender smoke position during battle.');
  if(!g.smokeCharges)return fail('No smoke screens remaining.');
  if(g.usedSmoke[spec.id])return fail('This smoke marker has already been used.');
  if(order.squadId!=null&&(!available(q)||!grounding(q)||d(q,spec)>75))return fail('That squad is too far from the smoke position.');
  g.smokeCharges--;g.usedSmoke[spec.id]=true;
  const start=now(s)+Math.max(.3,spec.warning),end=start+Math.max(2,spec.duration);
  g.clouds.push({...spec,x:spec.x,y:spec.y,start,end,baseRadius:spec.radius});
  tell(s,g,team,`Smoke marked at ${spec.label}.`,hooks);
  return pass('warning',{start,end});
 }
 if(order.type==='barricade'){
  const spec=siteOf(g,'barricadeSites',order.siteId);
  if(team!==g.defender||!spec||s.mode!=='deploy')return fail('Barricades can only be prepared during defender deployment.');
  if(!g.barricadeCharges)return fail('No barricades remaining.');
  if(sourceOf(g,spec.id))return fail('That position is already prepared.');
  g.barricadeCharges--;
  g.barricades.push({...spec,active:true,progress:0});
  if(spec.mode==='block')s.terrainVersion=(s.terrainVersion||0)+1;
  tell(s,g,team,`Barricade prepared at ${spec.label}.`,hooks);
  return pass('prepared');
 }
 if(order.type==='clear'){
  const b=sourceOf(g,order.siteId), knowledge=g.knowledge[team];
  // Don't distinguish a missing site from an unseen site for the opposing side.
  if(!b?.active||(team!==g.defender&&!knowledge.barricades[b.id]))return fail('No known active barricade here.');
  if(!isPlaying(s)||!available(q)||!grounding(q)||!roleClear(q))return fail('Select an available infantry or scout squad to clear this barricade.');
  if(b.team&&b.team===team)return fail('That barricade belongs to your side.');
  if(g.clearing[b.id]&&g.clearing[b.id].squadId!==q.id)return fail('Another squad is already clearing it.');
  if(g.clearing[b.id])return pass(g.clearing[b.id].phase);
  const reach=(b.radius||13)+10,at=d(q,b)<=reach;
  // Give the map provider an authored stand-off point and an optional nav key.
  if(!at){
   const source=b.approach||{x:b.x,y:b.y};let target=source;
   if(!b.approach){
    const len=Math.max(1,d(q,b));target={x:b.x+(q.x-b.x)*(reach-3)/len,y:b.y+(q.y-b.y)*(reach-3)/len};
   }
   if(hooks.move?.(q,target.x,target.y,{...b,...target})!==true)return fail('No clear approach for the selected squad.');
  }else if(hooks.hold&&hooks.hold(q)!==true)return fail('The selected squad cannot hold here.');
  const token=Array.isArray(q.orders)?q.orders[0]||null:null;
  g.clearing[b.id]={squadId:q.id,team,phase:at?'clearing':'approaching',since:now(s),token};
  tell(s,g,team,at?`Clearing ${b.label}.`:`Moving to clear ${b.label}.`,hooks);
  return pass(at?'clearing':'approaching');
 }
 if(order.type==='fallback'){
  const p=siteOf(g,'fallbackSites',order.siteId);
  if(team!==g.defender||!p||!isPlaying(s)||!available(q)||!grounding(q))return fail('Choose an available defender and a fallback post.');
  if(hooks.move?.(q,p.x,p.y,p)!==true)return fail('The squad cannot reach that fallback post.');
  g.fallbackOrders[q.id]={id:p.id,team,token:Array.isArray(q.orders)?q.orders[0]||null:null,since:now(s)};
  tell(s,g,team,`${q.name||'Squad'} falling back to ${p.label}.`,hooks);
  return pass('withdrawing');
 }
 return fail('Unknown ground tactic.');
}

function segmentDistance(a,b,c){
 const x=b.x-a.x,y=b.y-a.y,mag=x*x+y*y;
 const k=mag?clamp(((c.x-a.x)*x+(c.y-a.y)*y)/mag,0,1):0;
 return Math.hypot(a.x+x*k-c.x,a.y+y*k-c.y);
}
function radius(c,t){
 const age=t-c.start;
 return age<0||t>=c.end?0:c.baseRadius*clamp(Math.min(age/.85,(c.end-t)/1.6),.12,1);
}
function blocksSight(s,a,b){
 const g=get(s),t=now(s);
 if(!g||!validPoint(a)||!validPoint(b)||d(a,b)<8)return false;
 if((a.z??0)>0&&(b.z??0)>0)return false;
 return g.clouds.some(c=>{
  const r=radius(c,t);
  return r>5&&segmentDistance(a,b,c)<r;
 });
}
function effects(s,q){
 const g=get(s),t=now(s);
 if(!g||!validPoint(q)||!grounding(q))return {smoke:false,known:true,barricade:null,pace:1,reason:null};
 const smoke=g.clouds.some(c=>radius(c,t)>5&&inside(q,c,radius(c,t)));
 const known=q.team===g.defender||g.routes.some(p=>g.knowledge[q.team]?.routes[p.id]&&inside(q,p,p.radius));
 const b=q.team===g.defender?null:g.barricades.find(b=>b.active&&inside(q,b,b.radius+5));
 const pace=Math.min(smoke&&!known&&!q.forceThroughSmoke ? .68 : 1,b?.mode==='slow' ? .62 : 1);
 return {smoke,known,barricade:b?.id??null,pace,reason:b?'Barricade ahead':smoke&&!known?'Unscouted smoke':null};
}
const pace=(s,q)=>effects(s,q).pace;
function blocksMove(s,q,from,to){
 const g=get(s);
 if(!g||!q||!grounding(q)||q.team===g.defender||!validPoint(from)||!validPoint(to))return false;
 return g.barricades.some(b=>b.active&&b.mode==='block'&&d(to,b)<d(from,b)-.005&&segmentDistance(from,to,b)<b.radius);
}

function clock(s,g,dt,hooks){
 const t=now(s);if(t===g.clock)return;
 const dir=typeof hooks.wind==='function'?hooks.wind(s):hooks.wind;
 const x=clamp(Number(dir?.x)||0,-18,18),y=clamp(Number(dir?.y)||0,-18,18);
 for(const c of g.clouds)if(t>=c.start&&t<c.end){c.x+=x*dt;c.y+=y*dt;}
 g.clouds=g.clouds.filter(c=>t<c.end);
 g.clock=t;
}
function observe(s,g,hooks){
 const t=now(s);
 const team=g.attacker,k=g.knowledge[team];
 for(const route of g.routes){
  // Visually clear routes stay learned; entry into a cloud is not a scouting success.
  const seen=contactsSee(s,team,route,hooks);
  const live=(s.squads||[]).some(q=>q.team===team&&available(q)&&grounding(q)&&inside(q,route,route.radius)&&!blocksSight(s,q,route)&&(inside(q,route,9)||seen));
  if(live||(route.revealFromSight&&seen))k.routes[route.id]={seenAt:t};
 }
 for(const b of g.barricades){
  if(contactsSee(s,team,b,hooks))k.barricades[b.id]={seenAt:t,active:!!b.active};
 }
 for(const c of g.clouds){
  if(contactsSee(s,team,c,hooks,{cloud:true}))k.clouds[c.id]=t;
 }
}
function tickTasks(s,g,dt,hooks){
 for(const [id,job] of Object.entries(g.clearing)){
  const b=sourceOf(g,id),q=squad(s,job.squadId,job.team);
  const command=Array.isArray(q?.orders)?q.orders[0]||null:null;
  if(!available(q)||!b?.active||!grounding(q)||(job.token&&command!==job.token)||now(s)-job.since>26){
   delete g.clearing[id];continue;
  }
  if(d(q,b)>b.radius+10){if(job.phase==='clearing')delete g.clearing[id];continue;}
  if(job.phase==='approaching'){
   if(hooks.hold&&hooks.hold(q)!==true)continue;
   job.phase='clearing';job.token=Array.isArray(q.orders)?q.orders[0]||null:null;
   tell(s,g,job.team,`Clearing ${b.label}.`,hooks);
  }
  if(q.contactRead?.engaged||q.engaged)continue;
  b.progress=clamp(b.progress+dt/Math.max(.5,b.clearSeconds),0,1);
  if(b.progress>=1){
   b.active=false;
   if(g.knowledge[job.team]?.barricades[id])g.knowledge[job.team].barricades[id]={seenAt:now(s),active:false};
   if(b.mode==='block')s.terrainVersion=(s.terrainVersion||0)+1;
   delete g.clearing[id];
   tell(s,g,job.team,`${b.label} cleared. The lane is open.`,hooks);
  }
 }
 for(const [id,job] of Object.entries(g.fallbackOrders)){
  const q=squad(s,id,job.team),p=siteOf(g,'fallbackSites',job.id);
  const command=Array.isArray(q?.orders)?q.orders[0]||null:null;
  if(!available(q)||!p||(job.token&&command!==job.token)||now(s)-job.since>36){
   delete g.fallbackOrders[id];continue;
  }
  if(inside(q,p,p.radius)){
   hooks.hold?.(q);delete g.fallbackOrders[id];
   tell(s,g,job.team,`${q.name||'Squad'} holds the fallback post at ${p.label}.`,hooks);
  }
 }
}
function rival(s,g,hooks){
 const t=now(s);
 if(!g.bot||!s.playerTeam||t-g.botLast<1.25)return;
 g.botLast=t;
 const team=s.playerTeam===g.defender?g.attacker:g.defender;
 const live=(s.squads||[]).filter(available);
 if(team===g.defender){
  for(const p of g.smokeSites){
   if(!g.smokeCharges)break;
   const threat=live.find(q=>q.team===g.attacker&&grounding(q)&&inside(q,p,p.radius+14)&&contactsSee(s,team,q,hooks));
   const friend=live.find(q=>q.team===team&&grounding(q)&&inside(q,p,p.radius+25));
   if(threat&&friend&&issue(s,team,{type:'smoke',siteId:p.id,squadId:friend.id},hooks).ok)break;
  }
  for(const p of g.fallbackSites){
   const q=live.find(q=>q.team===team&&grounding(q)&&!g.botFallback[q.id]&&!q.townBlock&&q.contactRead?.engaged&&q.morale<38&&q.morale>15&&d(q,p)>p.radius+10&&d(q,p)<100
    &&live.some(e=>e.team!==team&&d(e,q)<35&&contactsSee(s,team,e,hooks)));
   if(q&&issue(s,team,{type:'fallback',siteId:p.id,squadId:q.id},hooks).ok){g.botFallback[q.id]=true;break;}
  }
 }else{
  for(const b of g.barricades){
   if(!b.active||!g.knowledge[team].barricades[b.id]||g.clearing[b.id])continue;
   const q=live.find(q=>q.team===team&&grounding(q)&&roleClear(q)&&!q.contactRead?.engaged&&inside(q,b,b.radius+22));
   if(q&&issue(s,team,{type:'clear',siteId:b.id,squadId:q.id},hooks).ok)break;
  }
 }
}
function tick(s,dt,hooks={}){
 const g=get(s);if(!g||!isPlaying(s)||g.clock===now(s))return;
 const step=clamp(Number(dt)||0,0,.1);
 clock(s,g,step,hooks);observe(s,g,hooks);tickTasks(s,g,step,hooks);rival(s,g,hooks);
}
function view(s,team,hooks={}){
 const g=get(s);if(!g||(team!==g.defender&&team!==g.attacker))return {enabled:false,clouds:[],barricades:[],routes:[],clearing:[]};
 const def=team===g.defender,k=g.knowledge[team],t=now(s);
 const clouds=g.clouds.filter(c=>def||t-c.start>=0&&((t-(k.clouds[c.id]??-Infinity))<2||contactsSee(s,team,c,hooks,{cloud:true})))
  .map(c=>({id:c.id,label:c.label,x:c.x,y:c.y,radius:radius(c,t)||c.baseRadius,phase:t<c.start?'warning':'smoke',remaining:Math.max(0,(t<c.start?c.start:c.end)-t)}));
 const barricades=g.barricades.filter(b=>def||k.barricades[b.id]).map(b=>{
  const seen=k.barricades[b.id];const ownJob=g.clearing[b.id]?.team===team;
  return {id:b.id,label:b.label,x:b.x,y:b.y,radius:b.radius,mode:b.mode,active:def||ownJob?b.active:seen.active,
   progress:def||ownJob?b.progress:null,lastSeen:def?t:seen.seenAt};
 });
 return {enabled:true,smokeCharges:def?g.smokeCharges:null,barricadeCharges:def?g.barricadeCharges:null,
  smokeSites:def?g.smokeSites:[],barricadeSites:def?g.barricadeSites:[],fallbackSites:def?g.fallbackSites:[],
  clouds,barricades,routes:g.routes.filter(p=>def||k.routes[p.id]).map(p=>({...p,lastSeen:def?t:k.routes[p.id].seenAt})),
  clearing:Object.entries(g.clearing).filter(([,j])=>j.team===team).map(([siteId,j])=>({siteId,squadId:j.squadId,phase:j.phase})),
  notice:g.notice[team]||null};
}
const api={init,issue,tick,view,blocksSight,blocksMove,pace,effects};
root.RiverGround=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
/* Contested wall access and fixed-position ballistae for the fictional battle.
 * The map defines crossing geometry and posts. Both armies use the same rules. */
(function(root){
'use strict';
const TOP=.64, QUEUE_TOP=.62;
const WALL_CAP=10, CONTEST_SLOTS=2;
const clip=(n,min,max)=>Math.min(max,Math.max(min,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const points=o=>!!o&&Number.isFinite(o.x)&&Number.isFinite(o.y);
const units=q=>(q.units||[]).filter(u=>u.hp>0&&!u.fall);
const flags={retired:new Set(['destroyed','repelled','spent'])};
const typeOf=c=>c.kind||(/catapult$/.test(c.id)?'catapult':c.id);
const legalTarget=c=>points(c)&&c.enabled!==false&&c.hp>0&&['ram','ladder','tower','catapult'].includes(typeOf(c))&&!flags.retired.has(c.status);
function init(s,map){
 if(s.crossings)return s.crossings;
 const wall=map?.wallWalk&&map?.name==='Riverbend'?{level:1,capacity:WALL_CAP}:null;
 // Riverbend's west wall walk and the two top stairs are one connected level.
 const stairs=wall?(map.edges||[]).filter(([a,b,k])=>k==='stair'&&
   (map.nodes[a]?.[2]===wall.level)!==(map.nodes[b]?.[2]===wall.level)).map(([a,b,k])=>{
   const up=map.nodes[a][2]===wall.level;
   return {from:up?b:a,to:up?a:b,kind:k,capacity:WALL_CAP,climbers:4,depth:18,width:18};
 }):[];
 const sites=[...(map?.crossingSites||[]),...stairs].filter(x=>x&&typeof x.kind==='string'&&typeof x.from==='string'&&typeof x.to==='string').map(x=>{
  const center=points(x.landing)?x.landing:{x:map.nodes[x.to]?.[0],y:map.nodes[x.to]?.[1]};
  return {...x,landing:center,z:map.nodes[x.to]?.[2]??1,
   id:x.id??x.kind+':'+x.from+':'+x.to,capacity:clip(Math.floor(x.capacity??5),2,20),
   width:clip(x.width??19,6,48),depth:clip(x.depth??13,5,38),
   climbers:clip(Math.floor(x.climbers??(x.kind==='ladder'?4:7)),1,16),
   egress:points(x.egress)?{...x.egress}:{x:0,y:32}};
 }).filter(x=>points(x.landing));
 const posts=(map?.ballistaPosts||[]).filter(p=>p?.id&&p.team&&points(p)).map(p=>({...p,z:p.z??1,
  face:p.face??Math.PI,arc:p.arc??Math.PI*.64,range:p.range??242,minRange:p.minRange??22,
  ammo:p.ammo??5,damage:p.damage??31,reload:p.reload??5.5,flight:p.flight??.38}));
 const ballistae=[];
 for(const p of posts)if(!ballistae.some(b=>b.team===p.team))ballistae.push({team:p.team,post:p.id,ammo:p.ammo,readyAt:0});
 s.crossings={sites,posts,ballistae,bolts:[],wall};
 return s.crossings;
}
function siteFor(s,t){return t&&s.crossings?.sites.find(a=>a.kind===t.kind&&a.from===t.from&&a.to===t.to);}
function ratio(q,u){return q.travel?.crossing?.steps[u.i]?.ratio??null;}
function contains(site,u){
 const p=site.landing,dx=u.x-p.x,dy=u.y-p.y;
 const axis=site.edge?.axis||'x';
 return axis==='x'?Math.abs(dx)<site.depth&&Math.abs(dy)<site.width:Math.abs(dy)<site.depth&&Math.abs(dx)<site.width;
}
function wallStatus(s,team){
 const wall=s.crossings?.wall;if(!wall)return null;
 let friendly=0,rivals=0;
 for(const q of s.squads||[]){
  if(q.inBuilding)continue;
  const entering=siteFor(s,q.travel)?.z===wall.level;
  for(const u of units(q)){
   if(u.z!==wall.level&&!(entering&&(ratio(q,u)??0)>=TOP))continue;
   if(q.team===team)friendly++;else rivals++;
  }
 }
 const used=friendly+rivals;
 // Keep up to two challenge slots for the other side, even if a camp queues
 // more friendly reinforcements first. Never exceed the shared hard ceiling.
 return {used,friendly,rivals,capacity:wall.capacity,
  available:Math.max(0,Math.min(wall.capacity-used,wall.capacity-CONTEST_SLOTS-friendly))};
}
function deployWall(s,map,{place}={}){
 const wall=s.crossings?.wall;if(!wall||wall.deployed)return false;
 const upstairs=(s.squads||[]).filter(q=>q.z===wall.level&&units(q).length);
 const down={rednorth:'nd',redsouth:'sd'};
 if(upstairs.some(q=>!map.nodes[down[q.id]]))return false;
 const allotment=wall.capacity-CONTEST_SLOTS;
 if(!upstairs.length||upstairs.reduce((n,q)=>n+units(q).length,0)<=allotment)return false;
 wall.deployed=true;
 let room=allotment;
 for(const [i,q] of upstairs.entries()){
  const keep=Math.min(q.units.length,Math.ceil(room/(upstairs.length-i)));
  room-=keep;
  if(q.units.length<=keep)continue;
  const node=down[q.id],[x,y,z]=map.nodes[node],back=q.units.splice(keep);
  const part={...q,id:q.id+'-relief',name:q.name+' Relief',parent:q.id,wallReserveFor:q.id,
   x,y,z,node,n:back.length,units:back,orders:[],path:[],travel:null,moving:false,sig:null,
   defenseReserve:q.role!=='archers',ammo:Math.floor(q.ammo*back.length/q.n)};
  q.n=q.units.length;q.ammo-=part.ammo;
  for(const [i,u] of back.entries()){u.i=i;u.z=z;u.x=x;u.y=y;}
  s.squads.push(part);place?.(s,q);place?.(s,part);
 }
 return true;
}
function stepTravel(s,q,dt,rule,from,to){
 const t=q.travel,site=siteFor(s,t);
 if(!site||!rule||!points(from)||!points(to))return null;
 t.elapsed+=dt;
 const c=t.crossing??={id:site.id,steps:{},queued:0,crossed:0,fighting:false,landing:site.landing,egress:site.egress};
 let friendly=0,hostile=0,active=0,crossed=0,queued=0;
 const own=units(q);
 const retreating=['RETREAT','FLEE','HALT','HOLD'].includes(q.orders?.[0]?.type)||!q.orders?.length||q.rout;
 // A just-admitted soldier counts as a reservation even before their sprite
 // reaches the top, including when a different squad is on this crossing.
 for(const other of s.squads||[]){
  if(other.inBuilding)continue;
  for(const u of units(other)){
   const p=ratio(other,u),here=siteFor(s,other.travel)?.id===site.id;
   if(other===q&&p!=null&&p>0&&p<TOP)active++;
   const reserved=here&&p!=null&&p>=TOP&&p<1;
   const occupy=u.z===site.z&&contains(site,u);
   if(!reserved&&!occupy)continue;
   if(other.team===q.team)friendly++;
   else hostile++;
  }
 }
 c.fighting=hostile>0;
 const firstContact=clip(site.challengeSlots??CONTEST_SLOTS,1,site.capacity);
 const wall=s.crossings.wall?.level===site.z?wallStatus(s,q.team):null;
 let seats=wall?.available??Infinity;
 const freeLimit=Math.max(firstContact,site.capacity-hostile);
 let done=true;
 for(let i=0;i<own.length;i++){
  const u=own[i],e=c.steps[u.i]??={ratio:0,rank:i};
  if(e.ratio>=1){crossed++;continue;}
  if(wall&&retreating&&e.ratio<TOP){
   e.ratio=Math.max(0,e.ratio-dt/rule.climb);if(e.ratio>0)done=false;
   continue;
  }
  if(e.ratio<=0){
   if(t.elapsed+1e-6<i*rule.gap||active>=site.climbers){queued++;done=false;continue;}
   active++;
  }
  const next=Math.min(1,e.ratio+dt/rule.climb);
  if(e.ratio<TOP&&next>=QUEUE_TOP){
   if(friendly>=freeLimit||seats<=0){
    e.ratio=QUEUE_TOP;queued++;done=false;continue;
   }
   friendly++;seats--;active--;e.ratio=Math.max(TOP,next);
  }else e.ratio=next;
  if(e.ratio>=1)crossed++;
  else{if(e.ratio===QUEUE_TOP)queued++;done=false;}
 }
 c.queued=queued;c.crossed=crossed;c.capacity=site.capacity;
 const waiting=wall&&crossed>0&&queued>0&&seats<=0;
 c.fullFor=waiting&&!hostile?(c.fullFor??0)+dt:0;
 // Let the front clear an uncontested full platform instead of leaving it
 // tethered to the people queued below. A contested front keeps fighting.
 const withdrawing=wall&&retreating&&crossed<own.length;
 const split=Boolean(wall&&crossed>0&&((c.fullFor>=2.2&&crossed+queued===own.length)||withdrawing&&done));
 const cancelled=Boolean(withdrawing&&!crossed&&done);
 return {done:done&&!withdrawing,crossed,queued,contested:hostile>0,capacity:site.capacity,fighting:c.fighting,split,cancelled};
}
function releaseFront(s,q,from,to){
 const c=q.travel?.crossing;
 if(!c)return false;
 const front=q.units.filter(u=>u.hp>0&&!u.fall&&u.z===to.z&&(c.steps[u.i]?.ratio??0)>=1);
 if(!front.length||front.length>=q.units.length)return false;
 const set=new Set(front),back=q.units.filter(u=>!set.has(u));
 if(!back.some(u=>u.hp>0&&!u.fall))return false;
 const moveHead=q.orders?.[0],exitOrder=!moveHead||['RETREAT','FLEE','HOLD','HALT'].includes(moveHead.type)||q.rout;
 const reserve={...q,id:q.id+'-wallqueue-'+s.squads.length,parent:q.id,name:q.name+' · Rear file',
  n:back.length,units:back,orders:exitOrder?[]:q.orders.map(o=>({...o,params:{...o.params}})),
  ammo:Math.floor(q.ammo*back.length/q.n),path:[],will:null,king:back.includes(q.king)?q.king:undefined,
  x:from.x,y:from.y,z:from.z,node:q.travel.from,moving:false,crossed:0,sig:null,engaging:null,contactRead:null,
  travel:exitOrder?null:{...q.travel,crossing:{...c,steps:{...c.steps},crossed:0,fullFor:0}}};
 // A retreat means abandon the upper climb and walk back from the unit's
 // current rendered position. Don't snap soldiers or revive anyone.
 q.units=front;q.n=front.length;q.ammo-=reserve.ammo;
 if(!front.includes(q.king))q.king=undefined;
 const cx=front.reduce((a,u)=>a+u.x,0)/front.length,cy=front.reduce((a,u)=>a+u.y,0)/front.length;
 Object.assign(q,{node:q.travel.to,z:to.z,x:cx,y:cy,travel:null,path:[],crossed:0,sig:null});
 if(!exitOrder&&moveHead?.type==='CROSS'){
  if(!reserve.orders[0])reserve.orders=[{...moveHead,params:{...moveHead.params}}];
 }
 if(exitOrder)for(const u of back)u.z=from.z;
 if(!exitOrder)for(const u of back)if(u.z===to.z){
  // Already admitted but not completed: the copied crossing owns their slots.
  reserve.travel.crossing.steps[u.i]={...c.steps[u.i]};
 }
 s.squads.push(reserve);return true;
}
function landing(q,u,to){
 const c=q.travel?.crossing,e=c?.steps[u.i];
 if(!e||e.ratio<1)return null;
 const lane=e.rank%2===0?-1:1,band=Math.floor(e.rank/2)%4;
 // Occupied landing: keep the first entrants inside melee reach, then
 // flow along the battlement when pressure lifts.
 const step=c.fighting?5+band*1.4:29+band*3;
 const v=c.egress,n=Math.hypot(v.x,v.y)||1,dx=v.x/n,dy=v.y/n;
 return {x:to.x+dx*step-dy*(lane*3),y:to.y+dy*step+dx*(lane*3)};
}
function view(s,team){
 return (s.squads||[]).filter(q=>q.team===team&&q.travel?.crossing).map(q=>{
  const c=q.travel.crossing;
  const wall=wallStatus(s,team);
  return {squad:q.id,site:c.id,crossed:c.crossed,queued:c.queued,capacity:c.capacity,contested:c.fighting,wallUsed:wall?.used,wallCapacity:wall?.capacity};
 });
}
function battleEdges(s,dt,api){
 const sites=s.crossings.sites.filter(a=>a.edge&&points(a.edge.fallTo));
 const guards=[];
 const levels=new Set(sites.map(a=>a.z));
 for(const q of s.squads||[])if(!q.inBuilding)for(const u of units(q))if(levels.has(u.z))guards.push({u,q});
 for(const {u,q} of guards){
  const site=sites.find(a=>a.z===u.z&&contains(a,u)&&Number.isFinite(a.edge.value));
  if(!site){if(u.edgeRead)u.edgeRead=null;continue;}
  const edge=site.edge,axis=edge.axis==='y'?'y':'x',dir=edge.direction<0?-1:1;
  const lip=(edge.value-u[axis])*dir;
  if(lip>=(edge.margin??6)||lip< -3||edge.parapet===true){u.edgeRead=null;continue;}
  let hostile=0,allied=0;
  for(const other of guards){
   if(other.u===u||other.u.z!==u.z||distance(other.u,u)>13)continue;
   const inward=(u[axis]-other.u[axis])*dir;
   if(other.q.team!==q.team&&inward>2)hostile++;
   else if(other.q.team===q.team&&inward>0)allied++;
  }
  const pressed=hostile>0&&(q.rout||q.brokenFormation||hostile>=Math.min(3,allied+2));
  if(!pressed){u.edgeRead=null;continue;}
  const e=u.edgeRead?.id===site.id?u.edgeRead:{id:site.id,seconds:0,warned:false};
  u.edgeRead=e;e.seconds+=dt;
  if(!e.warned&&e.seconds>=.35){
   e.warned=true;u.edgeStumbleUntil=s.time+.35;
   if(!q.edgeNoticeUntil||q.edgeNoticeUntil<s.time){api.say?.(s,q.name+' is losing footing at the wall edge.');q.edgeNoticeUntil=s.time+2;}
  }
  if(e.seconds<1.02||typeof api.fall!=='function')continue;
  u.edgeRead=null;
  api.fall(s,q,u,clip(edge.height??1,.89,1),{...edge.fallTo});
 }
}
function ballistaStatus(s,team){
 const g=s.crossings,unit=g?.ballistae.find(v=>v.team===team),post=g?.posts.find(p=>p.id===unit?.post);
 if(!post)return null;
 return {...post,ammo:unit.ammo,readyAt:unit.readyAt,reloading:unit.readyAt>(s.time??0)};
}
function setPost(s,team,id){
 if(s.mode!=='deploy')return false;
 const g=s.crossings,unit=g?.ballistae.find(v=>v.team===team),post=g?.posts.find(p=>p.id===id&&p.team===team);
 if(!unit||!post)return false;
 unit.post=post.id;unit.ammo=post.ammo+(team==='red'&&s.campaignPreparation==='stores'?2:0);unit.readyAt=0;
 return true;
}
function assess(s,team,target,api){
 const ballista=ballistaStatus(s,team);
 if(!ballista)return {ok:false,reason:'No ballista is assigned to this side.'};
 if(s.mode!=='battle')return {ok:false,reason:'Start the battle before firing.'};
 if(!legalTarget(target)||(target.team??'blue')===team)return {ok:false,reason:'Choose an enemy siege engine.'};
 const gap=distance(ballista,target),heading=Math.atan2(target.y-ballista.y,target.x-ballista.x);
 if(gap>ballista.range||gap<ballista.minRange)return {ok:false,reason:'Engine is outside ballista range.'};
 if(Math.abs(angle(heading,ballista.face))>ballista.arc*.5)return {ok:false,reason:'Engine is outside this post’s arc.'};
 if(!api.visible?.(s,team,target))return {ok:false,reason:'Engine has not been spotted.'};
 if(!api.line?.(s,ballista,target))return {ok:false,reason:'Solid cover blocks the shot.'};
 if(ballista.ammo<=0)return {ok:false,reason:'Ballista is out of bolts.'};
 if(ballista.reloading)return {ok:false,reason:'Ballista is reloading.'};
 return {ok:true,post:ballista};
}
function shoot(s,team,target,api){
 const decision=assess(s,team,target,api);
 if(!decision.ok)return decision;
 const g=s.crossings,p=decision.post,engine=g.ballistae.find(v=>v.team===team);
 engine.ammo--;engine.readyAt=s.time+p.reload;
 g.bolts.push({team,target:target.id,x:p.x,y:p.y,tx:target.x,ty:target.y,time:0,
   life:p.flight+distance(p,target)/580,damage:p.damage});
 api.say?.(s,'Ballista fires at '+(target.name||target.id)+'.');
 return {ok:true};
}
function tick(s,dt,api={}){
 if(!s.crossings||s.mode!=='battle'||s.paused||!Number.isFinite(dt)||dt<=0)return;
 if(s.crossings.sites.length)battleEdges(s,dt,api);
 const active=[];
 for(const bolt of s.crossings.bolts){
  bolt.time+=dt;
  if(bolt.time<bolt.life){active.push(bolt);continue;}
  const target=api.target?.(s,bolt.target)||(s.craft||[]).find(v=>v.id===bolt.target);
  if(legalTarget(target)&&distance(target,{x:bolt.tx,y:bolt.ty})<=23)api.damageCraft?.(s,target,bolt.damage,bolt.team);
 }
 s.crossings.bolts=active;
}
const api={init,deployWall,wallStatus,stepTravel,releaseFront,ratio,landing,view,ballistaStatus,setPost,assess,shoot,tick};
root.RiverCrossings=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
/* Shared delayed/conditional plans. No coordinates, names or gates are assumed by
 * this module; the current map/simulation adapter owns condition evaluation. */
(function(root){
'use strict';
const SOURCE=new Set(['direct','draw','dispatch','ai']);
const ACTION=new Set(['move','charge','attack','hold','retreat','attack-move','wait']);
const CONDITION=new Set(['opening-usable','route-usable','objective-secured','friendly-reaches']);
const FINAL=new Set(['done','blocked','cancelled']);
const MAX_LEGS=48,MAX_HISTORY=128;
const plain=o=>o!=null&&typeof o==='object'&&!Array.isArray(o)&&
 (Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const key=x=>typeof x==='string'&&x.length>0&&x.length<=96;
const number=x=>Number.isFinite(x);
const state=s=>s.plans??={next:1,items:[]};
function jsonCopy(value,depth=0){
 if(value===null||typeof value==='boolean'||typeof value==='string'||number(value))return value;
 if(depth>=5)throw new TypeError('plan data exceeds maximum nesting');
 if(Array.isArray(value)){
  if(value.length>MAX_LEGS)throw new TypeError('too many plan values');
  return value.map(x=>jsonCopy(x,depth+1));
 }
 if(!plain(value))throw new TypeError('plan data must be plain');
 const entries=Object.entries(value);
 if(entries.length>MAX_LEGS||entries.some(([k])=>!key(k)||k==='__proto__'||k==='prototype'||k==='constructor'))throw new TypeError('invalid plan fields');
 return Object.fromEntries(entries.filter(([,v])=>v!==undefined).map(([k,v])=>[k,jsonCopy(v,depth+1)]));
}
function normalize(spec){
 if(!plain(spec)||!key(spec.squadId)||!key(spec.team))throw new TypeError('a squad and team are required');
 const source=spec.source??'direct',delay=spec.delay??0;
 if(!SOURCE.has(source)||!number(delay)||delay<0||delay>120||(source!=='dispatch'&&delay!==0))throw new TypeError('invalid order source or delivery delay');
 if(!Array.isArray(spec.legs)||!spec.legs.length||spec.legs.length>MAX_LEGS)throw new TypeError('a plan needs one to 48 orders');
 const legs=spec.legs.map(l=>{
  if(!plain(l)||!ACTION.has(l.kind)||!(l.params==null||plain(l.params)))throw new TypeError('invalid order');
  const conditions=l.conditions??[];
  if(!Array.isArray(conditions)||conditions.length>12)throw new TypeError('invalid order conditions');
  for(const c of conditions){
   if(!plain(c)||!CONDITION.has(c.type)||(c.type!=='route-usable'&&!key(c.id))||
      (c.id!=null&&!key(c.id)))throw new TypeError('unknown condition or missing map object');
   if(c.type==='friendly-reaches'&&(!number(c.x)||!number(c.y)||
      (c.radius!=null&&(!number(c.radius)||c.radius<=0||c.radius>250))))throw new TypeError('arrival condition needs a valid point');
  }
  const fallback=l.fallback??'hold-and-report';
  if(fallback!=='hold-and-report'&&(!plain(fallback)||!['move','hold'].includes(fallback.kind)||
    !(fallback.params==null||plain(fallback.params))))throw new TypeError('invalid fallback');
  return {kind:l.kind,params:jsonCopy(l.params??{}),conditions:jsonCopy(conditions),
   fallback:fallback==='hold-and-report'?fallback:{kind:fallback.kind,params:jsonCopy(fallback.params??{})}};
 });
 return {squadId:spec.squadId,team:spec.team,source,delay,legs,replace:spec.replace===true};
}
function notify(s,p,api){
 if(api.report)api.report(s,p);
}
function status(s,p,api,next,reason=null){
 if(p.status===next&&p.reason===reason)return;
 p.status=next;p.reason=reason;p.updatedAt=s.time;
 notify(s,p,api);
}
function submit(s,spec,api){
 let normalized;
 try{normalized=normalize(spec);}catch(e){return {ok:false,reason:e.message};}
 const q=api.squad(s,normalized.squadId);
 if(!q||q.team!==normalized.team||q.rout)return {ok:false,reason:'squad unavailable'};
 const st=state(s),previous=st.items.find(p=>p.squadId===normalized.squadId&&!FINAL.has(p.status));
 if(previous&&!normalized.replace)return {ok:false,reason:'squad already has a plan',id:previous.id};
 if(previous)cancel(s,previous.id,api,'replaced by a new plan');
 const {delay,replace, ...data}=normalized;
 const id='plan-'+st.next++;
 const plan={...data,id,index:0,token:null,issuedLeg:null,submittedAt:s.time,deliveryAt:s.time+delay,
  status:delay>0?'in-transit':'planned',updatedAt:s.time,reason:null,outcome:null};
 st.items.push(plan);
 if(st.items.length>MAX_HISTORY){
  const oldest=st.items.findIndex(v=>FINAL.has(v.status));
  if(oldest>=0)st.items.splice(oldest,1);
 }
 notify(s,plan,api);
 return {ok:true,id};
}
function cancel(s,id,api,reason='cancelled'){
 const p=s.plans?.items.find(v=>v.id===id);
 if(!p||FINAL.has(p.status))return false;
 const q=api.squad(s,p.squadId);
 if(q&&p.issuedLeg)api.stop?.(s,q,p,reason);
 p.token=null;p.issuedLeg=null;
 p.outcome='cancelled';
 status(s,p,api,'cancelled',reason);
 return true;
}
function cancelSquad(s,squadId,api,reason='replaced by a direct order'){
 const p=s.plans?.items.find(v=>v.squadId===squadId&&!FINAL.has(v.status));
 return !!p&&cancel(s,p.id,api,reason);
}
const list=(s,team)=>((s.plans?.items??[]).filter(p=>team==null||p.team===team)).map(p=>jsonCopy(p));
const actionResult=r=>r===false||r==null?{ok:false,reason:'order rejected'}:
 plain(r)&&Object.hasOwn(r,'ok')?r:{ok:true,token:r===true?null:r};
function fail(s,q,p,api,reason,allowFallback){
 const leg=p.legs[p.index];
 if(p.issuedLeg){api.stop?.(s,q,p,reason);p.token=null;p.issuedLeg=null;}
 if(allowFallback&&leg.fallback!=='hold-and-report'){
  const result=actionResult(api.issue(s,q,leg.fallback,p));
  if(result.ok){
   p.issuedLeg='fallback';p.token=result.token??null;
   status(s,p,api,'executing-fallback',reason);return;
  }
  reason+='; fallback unavailable: '+(result.reason??'order rejected');
 }
 p.outcome='held';
 status(s,p,api,'blocked',reason);
}
function tick(s,api){
 if(!s.plans)return;
 // Snapshot order makes advancing this tick independent of callbacks adding plans.
 for(const p of s.plans.items.slice()){
  if(FINAL.has(p.status))continue;
  const q=api.squad(s,p.squadId);
  if(!q||q.team!==p.team||q.rout){cancel(s,p.id,api,'squad unavailable');continue;}
  if(s.time+1e-9<p.deliveryAt)continue;
  if(p.deliveredAt==null){
   p.deliveredAt=s.time;
   if(p.status==='in-transit')status(s,p,api,'delivered');
  }
  const leg=p.legs[p.index];
  if(p.issuedLeg){
   const fallback=p.issuedLeg==='fallback';
   const raw=api.progress(s,q,fallback?leg.fallback:leg,p.token,p);
   const r=typeof raw==='string'?{status:raw}:raw;
   if(r?.status==='done'){
    p.token=null;p.issuedLeg=null;
    if(fallback){p.outcome='fallback';status(s,p,api,'done',p.reason);continue;}
    p.index++;
    if(p.index>=p.legs.length){p.outcome='completed';status(s,p,api,'done');}
    else status(s,p,api,'planned');
   }else if(r?.status==='blocked'){
    fail(s,q,p,api,r.reason??'route unavailable',!fallback);
   }else if(r?.status==='cancelled'){
    // The actor already replaced the old native order. Never cancel the new one.
    p.token=null;p.issuedLeg=null;cancel(s,p.id,api,r.reason??'order replaced');
   }
   continue;
  }
  let wait=null,blocked=null;
  for(const c of leg.conditions){
   const raw=api.check(s,q,c,leg,p);
   const r=typeof raw==='boolean'?{ok:raw}:raw;
   if(r?.ok)continue;
   if(!r?.blocked){wait??=r?.reason??c.type;break;}
   blocked??=r.reason??c.type;
  }
  if(wait){status(s,p,api,'waiting',wait);continue;}
  if(blocked){fail(s,q,p,api,blocked,true);continue;}
  const r=actionResult(api.issue(s,q,leg,p));
  if(r.ok){
   p.issuedLeg='main';p.token=r.token??null;
   status(s,p,api,'ready');
   if(!FINAL.has(p.status))status(s,p,api,'executing');
  }else if(r.waiting===true){status(s,p,api,'waiting',r.reason??'order not ready');}
  else fail(s,q,p,api,r.reason??'order rejected',true);
 }
}
const api={submit,tick,cancel,cancelSquad,list};
root.RiverPlans=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
/* Deterministic Command Post observations and optional Academy debrief. */
(function(root){
'use strict';
const modes=new Set(['direct','command','academy']);
const number=(v,f,min=0,max=90)=>Number.isFinite(v)?Math.min(max,Math.max(min,v)):f;
const clone=v=>JSON.parse(JSON.stringify(v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const living=q=>q?Array.isArray(q.units)?q.units.filter(u=>u.hp>0).length:(q.alive??q.count??0):0;
const readable=(v,f)=>typeof v==='string'&&v.trim()?v.trim().slice(0,160):f;
const here=(p)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const idOk=id=>typeof id==='string'&&/^[\w-]{1,80}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
const row=(p)=>({id:p.id,label:readable(p.label,p.id),x:p.x,y:p.y,z:p.z??0,radius:number(p.radius,32,8,96),...(idOk(p.key)?{key:p.key}:{})});
const current=s=>s.commandPost||null;
function init(s,config={},opts={}){
 const mode=modes.has(opts.mode)?opts.mode:'direct';
 const team=opts.team==='red'||opts.team==='blue'?opts.team:s.playerTeam||'blue';
 const routes=(config.routes||[]).filter(v=>here(v)&&idOk(v.id)).map(row);
 const openings=(Array.isArray(config.openings)?config.openings:[config.opening]).filter(v=>here(v)&&idOk(v.id))
  .map(v=>({...row(v),hpKey:v.hpKey||v.id,public:v.public===true}));
 const academyRoutes=(config.academy?.routeIds||[]).filter(id=>routes.some(r=>r.id===id)).slice(0,2);
 const academy=mode==='academy'&&academyRoutes.length===2?{
  routeIds:academyRoutes, reserveId:config.academy.reserveId||null, window:number(config.academy.window,7,1,20),
  first:{},occupied:{},seenAt:{},events:[],prediction:null,analysis:null,anchor:null,seenReserve:null}:null;
 s.commandPost={mode,team,routes,opening:openings[0]||null,openings,academy,scoutId:config.scoutId||null,
  reportDelay:number(config.reportDelay,3,0,20),orderDelay:number(config.orderDelay,3,0,20),rideDelay:number(config.rideDelay,4,.1,30),
  replies:(config.replies||[]).filter(v=>typeof v.id==='string'&&typeof v.squadId==='string'&&Array.isArray(v.legs)&&v.legs.length).map(v=>({
   id:v.id,label:readable(v.label,v.id),squadId:v.squadId,legs:clone(v.legs),requireBreach:v.requireBreach!==false})),
  captain:mode==='command'?root.RiverCaptain?.init():null,reports:[],known:[],seen:{},allyCounts:{},serial:0,breachSeen:false,ride:null,nextScan:0,lastDeliveries:[]};
 return s.commandPost;
}
function say(h,s,event){if(typeof h?.report==='function')h.report(s,event);}
function queue(s,c,{key,text,facts=[],observedAt=s.time,delay=c.reportDelay}){
 if(c.seen[key]!==undefined)return null;
 c.seen[key]=observedAt;
 const item={id:'dispatch-'+(++c.serial),key,text,observedAt,deliverAt:s.time+delay,deliveredAt:null,facts:clone(facts)};
 c.reports.push(item);
 // Keep a bounded inbox. Reports in transit are never dropped.
 while(c.reports.length>32&&c.reports[0].deliveredAt!==null)c.reports.shift();
 return item.id;
}
function seen(s,c,h,observer,target,range=Infinity){
 return !!(here(observer)&&here(target)&&(observer.z??0)===(target.z??0)&&distance(observer,target)<=range&&typeof h.visible==='function'&&
  h.visible(s,c.team,observer,target)===true);
}
function inspect(s,c,h){
 const own=(s.squads||[]).filter(q=>q.team===c.team&&living(q)>0&&!q.inBuilding&&!q.travel);
 if(c.captain&&s.mode==='battle'&&s.time>=.75){
  queue(s,c,{key:'captain-ready',text:'Captain reporting. Your companies are in position to receive orders. We have no confirmed report of the rival reserve yet.',
   facts:[{type:'briefing',id:'ready',label:'First dispatch'}]});
 }
 const scout=own.find(q=>q.id===c.scoutId&&!q.rout);
 for(const opening of c.openings||[c.opening].filter(Boolean)){
  if(c.seen['breach:'+opening.id]!==undefined)continue;
  const gateValue=s.gates?.[opening.hpKey];
  const breached=typeof h.opening==='function'?h.opening(s,opening)===true:Number.isFinite(gateValue)&&gateValue<=0;
  const observed=opening.public||own.some(q=>seen(s,c,h,q,opening,130));
  if(breached&&observed){
   c.breachSeen=true;
   const fact={type:'opening',id:opening.id,label:opening.label};
   queue(s,c,{key:'breach:'+opening.id,text:opening.label+' is open. The streets beyond have not been checked.',facts:[fact]});
   if(c.academy&&!c.academy.anchor)c.academy.anchor={at:s.time,openingId:opening.id};
  }
 }
 if(scout&&c.breachSeen){
  for(const route of c.routes){
   if(!seen(s,c,h,scout,route,route.radius))continue;
   const known=(s.squads||[]).filter(q=>q.team!==c.team&&living(q)>0&&!q.inBuilding&&
    distance(route,q)<=70&&seen(s,c,h,scout,q,116));
   const found=typeof h.obstacles==='function'?h.obstacles(s,route)||[]:[];
   const obstacles=found.filter(p=>seen(s,c,h,scout,p,90));
   const facts=[{type:'route',id:route.id,label:route.label}];
   for(const q of known.slice(0,3))facts.push({type:'contact',id:q.id,label:readable(q.name,'Opposing squad')});
   for(const p of obstacles.slice(0,3))facts.push({type:'obstacle',id:p.id,label:readable(p.label,'Obstacle')});
   const detail=facts.slice(1).map(f=>f.label).join(', ');
   const key='route:'+route.id+':'+facts.slice(1).map(f=>f.type+':'+f.id).sort().join(',');
   queue(s,c,{key,facts,text:route.label+': '+(detail?'I observed '+detail+'.':'I reached the junction. I have no confirmed contacts to report. Beyond it is still unknown.')});
  }
 }
 if(scout&&c.breachSeen){
  // An allied casualty report is still an observation, not a remote live tally.
  // Never infer the cause of losses from a count or disclose unseen locations.
  for(const q of s.squads||[]){
   if(q===scout||q.team!==c.team||q.inBuilding||q.travel||!seen(s,c,h,scout,q,84))continue;
   const n=living(q),previous=(c.allyCounts??={})[q.id];
   if(!previous){c.allyCounts[q.id]={count:n,time:s.time};continue;}
   if(n<previous.count){
    const label=readable(q.name,'Friendly squad'),loss=previous.count-n;
    queue(s,c,{key:'allied-loss:'+q.id+':'+s.time.toFixed(3),text:label+': '+loss+
      (loss===1?' fewer soldier visible.':' fewer soldiers visible.')+' Cause not confirmed.',
      facts:[{type:'ally-count',id:q.id,label,count:n,previousCount:previous.count}]});
    c.allyCounts[q.id]={count:n,time:s.time};
   }else if(n>previous.count)c.allyCounts[q.id]={count:n,time:s.time};
  }
 }
 if(c.academy&&c.breachSeen)academyTick(s,c,h,own,scout);
}
function tick(s,dt=0,h={}){
 const c=current(s);if(!c)return;
 if(s.time+.0001>=c.nextScan&&(c.mode!=='direct'||c.academy)) {
  c.nextScan=s.time+.30;
  if(c.mode!=='direct')inspect(s,c,h);
  else if(c.breachSeen)academyTick(s,c,h,(s.squads||[]).filter(q=>q.team===c.team&&living(q)&&!q.travel&&!q.inBuilding),(s.squads||[]).find(q=>q.id===c.scoutId&&q.team===c.team));
 }
 if(c.ride?.status==='riding'&&s.time+.0001>=c.ride.arriveAt){
  c.ride.status='arrived';
  c.mode='direct';
  say(h,s,{type:'took-command',at:s.time});
 }
 for(const r of c.reports)if(r.deliveredAt===null&&s.time+.0001>=r.deliverAt){
  r.deliveredAt=s.time;
  for(const f of r.facts)if(f.type==='route'&&!c.known.includes(f.id))c.known.push(f.id);
  c.lastDeliveries.push(r.id);
  if(c.lastDeliveries.length>12)c.lastDeliveries.shift();
  say(h,s,{type:'dispatch-delivered',id:r.id,text:r.text,at:s.time});
 }
}
function ride(s){
 const c=current(s);
 if(!c||c.mode==='direct'||c.ride)return {ok:false,reason:'Already on the field or riding.'};
 c.ride={status:'riding',sentAt:s.time,arriveAt:s.time+c.rideDelay};
 return {ok:true,arriveAt:c.ride.arriveAt};
}
function routeChoices(s,c){
 if(!c.reports.some(r=>r.facts.some(f=>f.type==='opening')&&r.deliveredAt!==null))return [];
 const scout=(s.squads||[]).find(q=>q.id===c.scoutId&&q.team===c.team&&living(q)&&!q.rout);
 return scout?c.routes.map(o=>({id:'route:'+o.id,label:'Scout '+o.label,squadId:c.scoutId,
  legs:[{kind:'move',params:{x:o.x,y:o.y,...(o.key?{key:o.key}:{})},fallback:'hold-and-report'}]})):[];
}
function choices(s,c){
 if(!c||c.mode==='direct'||c.ride?.status==='riding')return [];
 const confirmed=c.reports.some(r=>r.deliveredAt!==null&&r.facts.some(f=>f.type==='opening'));
 return [...routeChoices(s,c),...c.replies.filter(r=>confirmed||!r.requireBreach),{id:'ride',label:'Ride forward and take command'}];
}
function reply(s,id,h={}){
 const c=current(s),choice=choices(s,c).find(x=>x.id===id);
 if(!choice)return {ok:false,reason:'That reply is no longer available.'};
 if(id==='ride')return ride(s);
 const {squadId,legs}=choice;
 if(typeof h.submit!=='function')return {ok:false,reason:'No order channel is available.'};
 const result=h.submit(s,{squadId,team:c.team,source:'dispatch',delay:c.orderDelay,replace:true,legs:clone(legs)});
 if(!result?.ok)return result||{ok:false,reason:'Order was not sent.'};
 say(h,s,{type:'dispatch-sent',id:result.id,label:choice.label,at:s.time});
 return result;
}
function academyTick(s,c,h,own,scout){
 const a=c.academy,ns=a.routeIds.map(id=>c.routes.find(r=>r.id===id)),{first,occupied}=a;
 const candidates=own.filter(q=>q!==scout&&!q.rout);
 for(const route of ns){
  const group=candidates.find(q=>q.z===route.z&&distance(q,route)<=route.radius);
  if(group){
   occupied[route.id]={at:s.time,squadId:group.id};
   if(!first[route.id])note(s,{type:'credible-threat',routeId:route.id,squadId:group.id,observed:true});
  }else delete occupied[route.id];
  if(c.known.includes(route.id)&&!(route.id in a.seenAt))a.seenAt[route.id]=s.time;
 }
 const [l,r]=ns;
 if(!a.analysis&&occupied[l.id]&&occupied[r.id]&&occupied[l.id].squadId!==occupied[r.id].squadId){
  a.analysis={at:s.time,result:'two-threats',routes:[l.id,r.id]};
  note(s,{type:'two-threats',observed:true});
 }
 if(a.reserveId){
  const reserve=(s.squads||[]).find(q=>q.id===a.reserveId&&q.team!==c.team&&living(q)>0&&!q.rout&&!q.inBuilding);
  if(reserve&&own.some(q=>seen(s,c,h,q,reserve,110))){
   const site=ns.find(route=>Math.hypot(reserve.x-route.x,reserve.y-route.y)<=route.radius+14);
   if(site&&a.seenReserve!==site.id){
    a.seenReserve=site.id;
    note(s,{type:'reserve-sighted',routeId:site.id,observed:true});
   }
  }
 }
}
const academyEvents=new Set(['credible-threat','two-threats','reserve-sighted','opening-used','objective-secured']);
function note(s,event){
 const c=current(s),a=c?.academy;
 if(!a||event?.observed!==true||!academyEvents.has(event.type))return false;
 if(event.routeId!==undefined&&!a.routeIds.includes(event.routeId))return false;
 const e={type:event.type,at:s.time};
 if(event.routeId)e.routeId=event.routeId;
 if(event.squadId)e.squadId=event.squadId;
 if(e.type==='credible-threat'&&e.routeId&&!a.first[e.routeId])a.first[e.routeId]={at:s.time,squadId:e.squadId};
 if(a.events.length>=32)a.events.shift();
 a.events.push(e);return true;
}
function predict(s,routeId){
 const a=current(s)?.academy;
 if(!a||!a.anchor||a.prediction||!a.routeIds.includes(routeId)||a.analysis)return false;
 a.prediction={routeId,at:s.time};return true;
}
function debrief(s){
 const c=current(s),a=c?.academy;if(!a)return null;
 const reserve=[...a.events].reverse().find(e=>e.type==='reserve-sighted');
 const used=[...a.events].reverse().find(e=>e.type==='opening-used'||e.type==='objective-secured');
 const label=id=>c.routes.find(r=>r.id===id)?.label||id;
 const [l,r]=a.routeIds.map(id=>a.first[id]);
 let takeaway='Neither route has become a credible threat yet.';
 if(a.analysis)takeaway='Two different squads reached threatening positions at the same time. That made both approaches credible.';
 else if(l&&r)takeaway=Math.abs(l.at-r.at)>a.window?'Both routes were threatened, but more than '+a.window+' seconds apart. The rival could answer them one at a time.':'Both routes were threatened, but not at the same time.';
 else if(l||r)takeaway='Only one route was threatened. The other squad was not yet in a position to act.';
 if(reserve)takeaway+=' The reserve was seen at '+label(reserve.routeId)+' at '+format(reserve.at)+'.';
 if(used)takeaway+=' Your troops used '+label(used.routeId)+' at '+format(used.at)+'.';
 return {takeaway,anchor:a.anchor&&{...a.anchor},prediction:a.prediction&&{...a.prediction},
  events:clone(a.events),routes:a.routeIds.map(id=>({id,label:label(id)})),simultaneous:a.analysis?.result==='two-threats'};
}
function format(t){const n=Math.floor(t);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
function view(s){
 const c=current(s);
 if(!c)return {mode:'direct',ride:null,reports:[],choices:[],known:[],academy:null};
 return {mode:c.mode,ride:c.ride&&{...c.ride},reports:c.reports.filter(r=>r.deliveredAt!==null).map(r=>({
   id:r.id,text:r.text,observedAt:r.observedAt,deliveredAt:r.deliveredAt,age:Math.max(0,s.time-r.observedAt),facts:clone(r.facts)})),
  choices:choices(s,c).map(({id,label})=>({id,label})),known:c.known.slice(),academy:debrief(s)};
}
const api={init,tick,view,ride,reply,note,predict,debrief,format};
root.RiverDispatch=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
/* Shared integration: authored map facts → ordinary orders. */
(function(root){
'use strict';
const opening=(map,id)=>map.foundation?.openings?.find(o=>o.id===id);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function check(s,map,q,condition,leg,env){
 const {type,id}=condition;
 if(type==='opening-usable'){
  const gate=opening(map,id);
  if(!gate)return {ok:false,blocked:true,reason:'That opening is not on this map.'};
  if(s.gates[gate.hpKey]>0)return {ok:false,reason:'Waiting for '+gate.label};
  return {ok:true};
 }
 if(type==='objective-secured')return (s[id]??0)>=1;
 if(type==='friendly-reaches')return s.squads.some(a=>a.id===id&&a.team===q.team&&env.count(a)>0&&distance(a,condition)<=(condition.radius||15));
 if(type==='route-usable'){
  const gate=id&&opening(map,id);
  if(gate&&q.role==='cavalry'&&gate.width<46)
   return {ok:false,blocked:true,reason:'This breach is too narrow for a mounted charge.'};
  const dest=env.resolve(leg,q,s);
  if(!dest)return {ok:false,blocked:true,reason:'No valid destination.'};
  if(dest.key!==q.node&&!env.route(s,q.node,dest.key,q).length)
   return {ok:false,blocked:true,reason:'No usable route for this squad.'};
  if(q.role==='cavalry'&&leg.kind==='charge'&&(distance(q,gate||dest)<17||env.momentum(s,q)<.72))
   return {ok:false,blocked:true,reason:'Not enough room or footing to build charge momentum.'};
  return {ok:true};
 }
 return {ok:false,blocked:true,reason:'Unknown condition.'};
}
function target(map,s,gate){
 const b=map.foundation?.breach;
 return s.foundation&&b&&gate===b.id?{...b,name:b.label,hp:s.gates[b.id],marked:false}:null;
}
const api={opening,check,target};
root.RiverFoundation=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
(function(){
 'use strict';
 const CFG=(typeof module!=='undefined'?require('./config.js'):window.StoneConfig).craft;
 const SITES=(typeof module!=='undefined'?require('./map-data.js'):window.StoneMap).engines;
 const TYPES=[
  {id:'ram',name:'Battering Ram',cost:CFG.ram.cost,maxHp:CFG.ram.maxHp,...SITES.ram,speed:CFG.ram.speed,setup:CFG.ram.setup},
  {id:'ladder',name:'Ladders',cost:CFG.ladder.cost,maxHp:CFG.ladder.maxHp,...SITES.ladder,speed:CFG.ladder.speed,setup:CFG.ladder.setup},
  {id:'tower',name:'Siege Tower',cost:CFG.tower.cost,maxHp:CFG.tower.maxHp,...SITES.tower,speed:CFG.tower.speed,setup:CFG.tower.setup}
 ];
 const {near,crewBreaks:rout,ladderPressure:ladderThreshold,ladderHolds:ladderTime}=CFG;
 const terminal=new Set(['destroyed','repelled','spent']);
 const newCraft=()=>TYPES.map(t=>({...t,kind:t.id,hp:t.maxHp,crew:null,status:'idle',enabled:true,progress:0,worked:0,pressureTime:0}));
 const crewOrder=(u,c)=>u?.orders?.[0]?.type==='CREW'&&u.orders[0].params.target===c.id;
 const active=c=>c&&c.enabled&&c.hp>0&&!terminal.has(c.status);
 const routeReady=c=>active(c)&&c.kind!=='ram'&&c.status==='ready';
 const statusLabel=c=>!c.enabled?'Not deployed':({idle:'Awaiting crew',manning:'Crew approaching',moving:'Moving to wall',deploying:'Setting up',ramming:'Striking the gate',ready:'Crossing open',uncrewed:'Crew lost',destroyed:'Destroyed',repelled:'Repelled',spent:'Gate breached'})[c.status]||c.status;
 const release=(state,c)=>{
  const squad=state.squads.find(u=>u.id===c.crew);
  if(crewOrder(squad,c)){squad.orders.shift();if(squad.orders[0])squad.orders[0].status='active';}
  c.crew=null;
 };
 const assign=(state,u,id)=>{
  const c=state.craft.find(m=>m.id===id);
  if(!active(c)||c.status==='ready'||!u||u.team!=='blue'||u.routed||u.alive===false||u.morale<=rout||!state.squads.includes(u)||/archer|cavalry|horse|bow|ranged/i.test(u.role||u.type||''))return false;
  if(c.crew===u.id&&crewOrder(u,c))return true;
  for(const prev of state.craft)if(prev!==c&&prev.crew===u.id){release(state,prev);prev.status='uncrewed';}
  release(state,c);
  c.crew=u.id;c.status='manning';u.orders=[{type:'CREW',params:{target:id},trigger:null,status:'active'}];
  return true;
 };
 const announce=(api,msg)=>api.say?.(msg);
 const finish=(state,c,status,api,msg)=>{release(state,c);c.status=status;announce(api,msg);};
 const tick=(state,dt,api)=>{
  if(state.paused||state.result||!Number.isFinite(dt)||dt<=0)return;
  for(const c of state.craft){
   if(!active(c))continue;
   if(c.kind==='ram'&&state.gates.outer<=0){c.progress=1;finish(state,c,'spent',api,'Outer gate is open.');continue;}
   const u=state.squads.find(s=>s.id===c.crew), count=u?api.count(u):0;
   const pressure=Math.max(0,Number(api.underFire?.(c))||0);
   const distance=u?(api.crewDistance?.(u,c)??Math.hypot(u.x-c.x,u.y-c.y)):Infinity;
   const staffed=u&&!u.routed&&u.alive!==false&&u.morale>rout&&count>=CFG.minCrew&&crewOrder(u,c);
   if(!staffed&&c.crew!=null){release(state,c);c.status='uncrewed';c.worked=0;}
   if(c.kind==='ladder'&&(c.status==='ready'||Math.hypot(c.x-c.siteX,c.y-c.siteY)<15)){
    if(pressure>=ladderThreshold)c.pressureTime+=dt;
    else c.pressureTime=0;
    if(c.pressureTime+1e-8>=ladderTime){
     c.hp=0;finish(state,c,'repelled',api,'Defenders pushed the ladders off the wall.');continue;
    }
   }else if(c.kind!=='ladder'&&pressure){
    c.hp=Math.max(0,c.hp-dt*pressure*(c.kind==='tower'?CFG.fire.tower:CFG.fire.ram));
    if(c.hp<=0){finish(state,c,'destroyed',api,c.name+' destroyed.');continue;}
   }
   if(!staffed||c.status==='ready')continue;
   if(distance>near){c.status='manning';continue;}
   const dx=c.siteX-c.x,dy=c.siteY-c.y,d=Math.hypot(dx,dy);
   if(d>.001){
    const move=Math.min(d,c.speed*dt*Math.min(1,.64+count/50)*(api.pace?.(c)??1));
    c.x+=move*dx/d;c.y+=move*dy/d;c.status='moving';
    continue;
   }
   if(c.progress<1){
    c.status='deploying';c.progress=Math.min(1,c.progress+dt/c.setup);
    if(c.progress+1e-8<1)continue;
    c.progress=1;
    if(c.kind!=='ram'){
     release(state,c);c.status='ready';announce(api,c.name+' ready. Select infantry to cross.');continue;
    }
    c.status='ramming';announce(api,'Ram in position at the outer gate.');
    continue;
   }
   if(c.kind==='ram'){
    c.status='ramming';c.worked+=dt;
    if(c.worked+1e-8<CFG.ramEvery)continue;
    c.worked=Math.max(0,c.worked-CFG.ramEvery);
    const damage=CFG.ramDamage+Math.min(CFG.ramCrewBonus,Math.floor(count/2));
    state.gates.outer=Math.max(0,state.gates.outer-damage);
    if(state.gates.outer===0)finish(state,c,'spent',api,'Outer gate breached by the ram.');
    else announce(api,'Ram strike. Outer gate HP: '+Math.ceil(state.gates.outer)+'.');
   }
  }
 };
 const craft={newCraft,tick,assign,routeReady,statusLabel};
 if(typeof window!=='undefined')window.StoneCraft=craft;
 if(typeof module!=='undefined')module.exports=craft;
})();

;
/* Formation geometry and modifiers shared by both teams. */
(function(root){
'use strict';
const library=Object.freeze({
 line:{name:'Line',summary:'Broad, shallow ranks. Strong frontage in open ground; wide ranks compress near gates.',files:7,wide:7,deep:7.3,pace:1,narrow:.81,turn:1,settle:.36},
 guard:{name:'Shield Wall',summary:'Linked shields protect the front once settled. Slower to advance or wheel; gaps and side hits expose soldiers.',roles:['swords','spears'],files:6,wide:5,deep:5.5,pace:.72,narrow:.87,turn:.63,settle:.74},
 column:{name:'Column',summary:'Three files move efficiently through gates and approach stairs in order. Only a few soldiers can fight abreast.',files:3,wide:7,deep:7.3,pace:1,narrow:1.13,turn:1.12,settle:.30,constrained:1},
 pike:{name:'Pike Block',summary:'Deep spear ranks. Extra frontal reach and strong resistance to cavalry impact when braced. Slow to turn.',roles:['spears'],files:5,wide:5.4,deep:6.2,pace:.77,narrow:.74,turn:.53,settle:.86},
 wedge:{name:'Wedge',summary:'Cavalry triangle. Order Charge after building speed on open ground. Loses the impact bonus in a gate or against braced spears.',roles:['cavalry'],pace:1.07,narrow:.68,turn:.73,settle:.60},
 square:{name:'Square',summary:'Spears face outward on four sides. A settled, stationary square resists cavalry from any direction. Slow to relocate.',roles:['spears'],pace:.58,narrow:.64,turn:.65,settle:1.03},
 loose:{name:'Loose Order',summary:'Wide spacing and quicker repositioning. Poor mutual support in melee. Compresses sharply at a gate.',files:8,wide:11,deep:11,pace:1.12,narrow:.71,turn:1.36,settle:.40},
 stagger:{name:'Staggered Ranks',summary:'Alternating bow ranks leave gaps to shoot through. More depth than Line, and slower to advance. Archers still hold fire if an ally blocks the shot.',roles:['archers'],files:4,wide:13,deep:15,pace:.94,narrow:.75,turn:.99,settle:.51},
 'echelon-left':{name:'Echelon Left',summary:'Left wing leads along a diagonal. Makes first contact on one wing, but gives up a straight defensive frontage.',roles:['swords','spears'],files:6,wide:10.5,deep:13,pace:.91,narrow:.76,turn:1.10,settle:.6},
 'echelon-right':{name:'Echelon Right',summary:'Right wing leads along a diagonal. Makes first contact on one wing, but gives up a straight defensive frontage.',roles:['swords','spears'],files:6,wide:10.5,deep:13,pace:.91,narrow:.76,turn:1.10,settle:.6},
 testudo:{name:'Testudo',summary:'Shields cover the group from arrows once formed. Very slow, with weaker melee and no shield cover while climbing.',roles:['swords','spears'],files:4,wide:5,deep:5.6,pace:.56,narrow:.84,turn:.62,settle:.88}
});
const get=id=>library[id]||library.line;
const eligible=(q,id)=>Object.hasOwn(library,id)&&(!library[id].roles||library[id].roles.includes(q?.role));
const set=(s,q,id)=>{
 if(!eligible(q,id))return false;
 if(q.formation!==id){q.formation=id;q.reformUntil=s.mode==='deploy'?0:s.time+get(id).settle*(root.CampaignDiscipline?.settle(q)??1);q.chargeRun=0;}
 return true;
};
const settled=(s,q)=>!q.travel&&!q.rout&&!q.stairActive&&!(q.stairWidth>.025)&&s.time>=(q.stairUntil||0)&&s.time>=(q.reformUntil||0)&&q.lastCohesion!==false;
const tightReady=(s,q)=>settled(s,q)&&!q.moving;
const brace=(s,q,front)=>q.role==='spears'&&tightReady(s,q)&&(q.formation==='square'||front&&(q.formation==='pike'||q.braceUntil>s.time));
function local(q,i,n){
 const f=get(q.formation),span=(Math.max(0,n-1));
 if(q.formation==='wedge'){
  // Rows 1, 2, 3, 4… from the tip, symmetrical about the squad axis.
  let row=0,j=i;while(j>row){j-=row+1;row++;}
  return {forward:14-row*8,side:(j-row/2)*8};
 }
 if(q.formation==='square'){
  const side=Math.max(9,Math.ceil(n/4)*3.25);
  const k=4*i/(span+1),edge=Math.floor(k)%4, pos=(k%1)*2-1;
  return [{forward:side,side:side*pos,face:0},{forward:-side*pos,side,face:Math.PI/2},
          {forward:-side,side:-side*pos,face:Math.PI},{forward:side*pos,side:-side,face:-Math.PI/2}][edge];
 }
 if(['stagger','echelon-left','echelon-right'].includes(q.formation)){
  const row=Math.floor(i/f.files),ranks=Math.ceil(n/f.files),members=Math.min(f.files,n-row*f.files);
  const side=(i%f.files-(members-1)/2)*f.wide;
  const ahead=((ranks-1)/2-row)*f.deep;
  if(q.formation==='stagger')return {forward:ahead,side:side+(ranks>1?f.wide*(row%2?.25:-.25):0),front:row===0};
  return {forward:ahead+side*.46*(q.formation==='echelon-left'?-1:1),side,front:row===0};
 }
 return {forward:(Math.floor(i/f.files)-1)*f.deep,side:(i%f.files-(f.files-1)/2)*f.wide};
}
function files(q){return get(q.formation).files??(q.formation==='wedge'?5:4);}
function footprint(q,n){const a=Array.from({length:Math.max(1,n)},(_,i)=>local(q,i,n));
 const span=k=>Math.max(...a.map(p=>p[k]))-Math.min(...a.map(p=>p[k]))+7;
 return {width:span('side'),depth:span('forward')};
}
function shield(s,q,covered,bow,factor){
 if(!settled(s,q))return 1;
 if(q.formation==='testudo'&&bow)return .48;
 if(covered&&q.formation==='guard')return factor;
 return 1;
}
const api={library,get,eligible,set,settled,brace,local,files,footprint,shield};
root.StoneForm=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
/* Pure slot geometry for the local battlefield. Calling preview never writes battle state. */
(function(global){
'use strict';
const M=global.StoneMap||(typeof require==='function'?require('./map-data.js'):null);
const F=global.StoneForm||(typeof require==='function'?require('./formations.js'):null);
const SLOT_NAMES=Object.freeze(['front-left','front-right','support','reserve']);

const fail=(reason,positions=[])=>({ok:false,reason,positions});
const roleOrder=q=>q.orders?.[0]?.type||q.order?.type;
const count=q=>Array.isArray(q.units)?q.units.filter(u=>u.hp>0).length:q.n??0;
const buffer=8, gap=16;

function extents(q){
 const n=count(q);
 // Origin can be offset: column's last rank, for example, is much farther aft.
 if(F?.local){
  const local=Array.from({length:n},(_,i)=>F.local(q,i,n));
  return {
   forward:Math.max(0,...local.map(p=>p.forward))+buffer,
   back:Math.max(0,...local.map(p=>-p.forward))+buffer,
   side:Math.max(0,...local.map(p=>Math.abs(p.side)))+buffer
  };
 }
 const f=Math.min(7,n);
 return {forward:Math.max(0,Math.ceil(n/f)-2)*7.3+buffer,back:7.3+buffer,side:(f-1)*3.5+buffer};
}
const orient=(p,d,l)=>({x:p.x+Math.cos(p.face)*d-Math.sin(p.face)*l,y:p.y+Math.sin(p.face)*d+Math.cos(p.face)*l});
const inside=(p,b)=>p.x>=b.x[0]&&p.x<=b.x[1]&&p.y>=b.y[0]&&p.y<=b.y[1];
const courtBounds=M.marketBounds||{x:[510,795],y:[161,539]};
const fieldBounds={x:M.fieldMove.x,y:M.fieldMove.y};
const deployBounds={x:M.deploy.x,y:M.deploy.y};
function courtKey(p){
 return ['courtN','courtS','yard'].reduce((best,k)=>
  Math.hypot(p.x-M.nodes[k][0],p.y-M.nodes[k][1])<Math.hypot(p.x-M.nodes[best][0],p.y-M.nodes[best][1])?k:best,'yard');
}
function preview(s,slots,anchor,{team='blue'}={}){
 if(!s||!Array.isArray(s.squads)||s.mode==='ended')return fail('There is no active battlefield.');
 if(!anchor||![anchor.x,anchor.y,anchor.face].every(Number.isFinite))return fail('Choose a position and facing for the formation.');
 if(!slots||typeof slots!=='object'||Array.isArray(slots))return fail('Choose the squads for this formation.');
 if(Object.keys(slots).some(k=>!SLOT_NAMES.includes(k)&&slots[k]))return fail('Unrecognized formation slot.');
 if(!slots['front-left']&&!slots['front-right'])return fail('Assign at least one squad to the front line.');
 const names=SLOT_NAMES.filter(k=>slots[k]);
 const ids=names.map(k=>slots[k]);
 if(new Set(ids).size!==ids.length)return fail('Use each squad in only one slot.');
 const chosen={};
 for(const slot of names){
  const q=s.squads.find(q=>q.id===slots[slot]);
  if(!q||q.team!==team)return fail('Use squads from the same army.');
  if(!count(q)||q.rout||q.routed||q.morale<=12)return fail((q.name||q.id)+' cannot hold formation.');
  const order=roleOrder(q);
  if(q.z!==0||q.travel||q.crossing||['CREW','crew','CLIMB','CROSS','climb','cross'].includes(order)||s.craft?.some(c=>c.crew===q.id))return fail((q.name||q.id)+' is on a wall, crossing, or crewing.');
  chosen[slot]={q,...extents(q)};
 }
 const stage=s.mode==='deploy';
 const bounds=stage?(inside(anchor,deployBounds)?deployBounds:null):inside(anchor,fieldBounds)?fieldBounds:inside(anchor,courtBounds)?courtBounds:null;
 if(!bounds)return fail('Place the formation on wide ground, away from a gate, bridge, or wall.');
 const fronts=[chosen['front-left'],chosen['front-right']].filter(Boolean);
 const two=fronts.length===2;
 const spread=two?Math.max(...fronts.map(f=>f.side))+gap/2:0;
 let rowBack=Math.max(...fronts.map(f=>f.back));
 const positions=[];
 for(const slot of names){
  const {q,side,forward,back}=chosen[slot];
  const isFront=slot.startsWith('front');
  const l=isFront&&two?(slot==='front-left'?-spread:spread):0;
  const d=isFront?0:-(rowBack+gap+forward);
  if(!isFront)rowBack=-d+back;
  const p=orient(anchor,d,l);
  positions.push({id:q.id,slot,...p,face:anchor.face,key:bounds===courtBounds?courtKey(p):'field'});
 }
 for(const p of positions){
  const {side,forward,back}=chosen[p.slot];
  const hull=[orient(p,forward,side),orient(p,-back,side),orient(p,-back,-side),orient(p,forward,-side)];
  if(hull.some(c=>!inside(c,bounds)))return fail('Not enough room for every squad and rank. Move the anchor farther into open ground.',positions);
 }
 return {ok:true,reason:'',positions,area:bounds===courtBounds?'courtyard':stage?'staging':'field'};
}
const api={preview,SLOT_NAMES};
global.StoneLayers=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
(function(global){
'use strict';

// A squad reasons from its own post and one locally observed opponent. The
// battle adapter owns visibility, routing, and issuing the actual order.
const issuedAt=new WeakMap();
const switchDelay=4;
const is=(form,...names)=>names.includes(form);

function select(s,q,{key,ai='',seen,distance=Infinity,postDistance=0}={}){
 const time=s.time;
 if(q.team!=='red'||!Number.isFinite(time)||q.travel) return null;
 const last=issuedAt.get(q);
 if(last!=null&&time>=last&&time-last<switchDelay) return null;

 const current=q.formation||'line';
 const foe=seen&&seen.z===q.z?seen:null;
 const d=foe&&Number.isFinite(distance)?distance:Infinity;
 const bows=foe?.role==='archers';
 const horses=foe?.role==='cavalry';
 const angle=foe&&Number.isFinite(q.face)?Math.atan2(foe.y-q.y,foe.x-q.x)-q.face:0;
 const onFlank=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))>1.05;
 const atOtherPost=key&&key!==q.node;
 const relocating=(atOtherPost||/fall back|reinforce/i.test(ai))&&postDistance>(current==='column'?43:78);
 let choice='line';

 if(q.role==='archers'){
  // Take space against arrows or approaching melee, but tighten up to shoot
  // again once pressure leaves a wider band than it took to enter.
  const pressed=d<(bows?(current==='loose'?164:143):(current==='loose'?95:76));
  choice=pressed?'loose':relocating?'column':'line';
 }else if(q.role==='spears'||q.role==='swords'){
  const close=d<(is(current,'guard','pike','square')?98:76);
  const arrows=bows&&d<(current==='testudo'?160:132);
  if(close&&!bows){
   if(q.role==='spears'&&horses) choice=q.z===0&&onFlank?'square':'pike';
   else choice='guard';
  }else if(arrows) choice='testudo';
  else if(relocating) choice='column';
  else if(q.role==='spears'&&horses&&d<125) choice='pike';
 }else if(q.role==='cavalry'){
  if(relocating&&d>74) choice='column';
  else if(foe&&!onFlank&&foe.role!=='spears'&&d<(current==='wedge'?144:115)) choice='wedge';
 }

 if(choice===current) return null;
 issuedAt.set(q,time);
 return choice;
}
const rival={select};
global.StoneRival=rival;
if(typeof module!=='undefined') module.exports=rival;
})(typeof window==='undefined'?globalThis:window);

;
(function(global){
'use strict';
const CONTACT=2.3, BREAK=.34, REFORM=.55, RALLY=18;
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
const live=q=>q&&!q.rout&&!q.routed&&q.morale>=12&&(!q.units||q.units.some(u=>u.hp>0));
const staying=(q,o)=>q.z===o.z&&Math.hypot(q.x-o.x,q.y-o.y)<100;
const now=s=>s.time||0;
const table=s=>s.clashEvents??=[];
const initialize=q=>{if(!Number.isFinite(q.integrity))q.integrity=1;q.brokenFormation??=false;};
function record(s,attacker,defender,damage,front){
 if(!attacker||!defender||attacker.team===defender.team||!Number.isFinite(damage)||damage<=0)return;
 const edges=table(s), found=edges.find(e=>e.a===attacker.id&&e.b===defender.id);
 const amount=Math.min(12,damage);
 if(found){found.force+=amount;found.flank+=front===false?amount:0;found.age=0;}
 else edges.push({a:attacker.id,b:defender.id,force:amount,flank:front===false?amount:0,age:0});
}
function scores(s,q){
 if(!live(q))return null;
 const byId=new Map(s.squads.map(o=>[o.id,o]));
 const candidates=new Map(),entries=s.clashEvents||[];
 for(const e of entries){
  if(e.age>CONTACT)continue;
  const outgoing=e.a===q.id;
  if(!outgoing&&e.b!==q.id)continue;
  const o=byId.get(outgoing?e.b:e.a);
  if(!live(o)||!staying(q,o))continue;
  const r=candidates.get(o.id)||{o,outgoing:0,incoming:0,flank:0};
  if(outgoing)r.outgoing+=e.force;
  else{r.incoming+=e.force;r.flank+=e.flank;}
  candidates.set(o.id,r);
 }
 if(!candidates.size)return null;
 const rows=[...candidates.values()].sort((a,b)=>(b.incoming+b.outgoing)-(a.incoming+a.outgoing)||a.o.id.localeCompare(b.o.id));
 const total=rows.reduce((a,r)=>({incoming:a.incoming+r.incoming,outgoing:a.outgoing+r.outgoing,flank:a.flank+r.flank}),{incoming:0,outgoing:0,flank:0});
 const opponent=rows[0].o;
 function support(ally,foe){
  return Math.min(24,entries.filter(e=>e.b===foe.id&&e.a!==ally.id&&e.age<CONTACT&&staying(ally,byId.get(e.a)||{})&&live(byId.get(e.a))).reduce((n,e)=>n+e.force*.6,0));
 }
 return {opponent:opponent.id,...total, support:support(q,opponent),foeSupport:support(opponent,q)};
}
function meter(s,q){
 const r=scores(s,q);
 if(!r)return null;
 const a=r.outgoing+r.support,b=r.incoming+r.foeSupport*.25+r.flank*.32;
 return {opponent:r.opponent,advantage:(a+10)/(a+b+20),pressure:clamp((a+b)/95),integrity:clamp(q.integrity??1)};
}
function update(s,dt,say=()=>{}){
 if(!Number.isFinite(dt)||dt<=0||s.paused||s.result)return;
 for(const edge of table(s)){
  edge.age+=dt;
  const decay=Math.exp(-dt*.76);edge.force*=decay;edge.flank*=decay;
 }
 s.clashEvents=s.clashEvents.filter(e=>e.age<CONTACT&&e.force>.18);
 const metrics=s.squads.map(q=>meter(s,q));
 s.squads.forEach((q,i)=>{
  initialize(q);
  if(!live(q))return;
  const read=metrics[i];
  if(read){
   const strain=read.pressure*(.040+Math.max(0,.63-read.advantage)*.29)*(q.formation==='guard'?.82:1);
   q.integrity=clamp(q.integrity-strain*dt);
   if(q.integrity<=BREAK&&!q.brokenFormation){
    q.brokenFormation=true;
    q.morale=Math.max(0,q.morale-7);
    say((q.name||q.id)+' formation breaks.');
   }
   if(q.brokenFormation&&read.advantage<.49){
    q.morale=Math.max(0,q.morale-read.pressure*1.6*dt);
   }
  }else{
   q.integrity=clamp(q.integrity+dt*(q.brokenFormation?.037:.064));
   if(q.brokenFormation&&q.integrity>=REFORM){q.brokenFormation=false;say((q.name||q.id)+' reforms.');}
  }
 });
}
function rally(s,q){
 if(!q||!s.squads.includes(q)||s.result||!live(q)||now(s)<(q.rallyUntil||0))return false;
 initialize(q);
 const officer=q.units?.find(u=>u.i===0);
 if(!officer||officer.hp<=0||q.integrity>.76)return false;
 q.integrity=clamp(q.integrity+.34);
 q.morale=clamp(q.morale+10,0,100);
 if(q.integrity>=REFORM)q.brokenFormation=false;
 q.rallyUntil=now(s)+RALLY;
 return true;
}
const clash={record,update,meter,rally};
if(typeof module!=='undefined')module.exports=clash;
global.StoneClash=clash;
})(typeof window!=='undefined'?window:globalThis);

;
/* Squad initiative anchored to an assigned post. Player orders always get first refusal. */
(function(global){
'use strict';
const settings={
 swords:{notice:73,leash:40,stand:22,pace:.74},
 spears:{notice:63,leash:28,stand:22,pace:.69},
 cavalry:{notice:104,leash:63,stand:27,pace:.8},
 archers:{notice:170,leash:0,stand:0,pace:0}
};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const live=q=>q&&q.units.some(u=>u.hp>0)&&!q.rout&&q.morale>=12;
const get=q=>q.orders[0];
const available=(q,o)=>!o||o.type==='HOLD'||o.status==='done'&&['MOVE','SECURE','CHANGE_FORMATION','CROSS','ATTACK_MOVE'].includes(o.type);
function set(s,q,on){
 if(!q||q.team!==(s.playerTeam||'blue')||s.mode==='ended'||!live(q))return false;
 if(!on){delete q.will;return true;}
 if(q.will&&!q.will.quiet)return true;
 q.will={post:null,target:null,suspect:null,after:0,activity:'Watching',quiet:false,acting:false,face:null};
 return true;
}
function interrupt(q,order,append=false){
 if(!q.will||q.will.issuing)return;
 if(!append&&['HOLD','HALT'].includes(order.type)){
  q.will.quiet=true;q.will.acting=false;q.will.target=null;q.will.activity='Held by your order';
 }
}
function run(s,q,dt,api){
 const w=q.will;if(!w)return false;w.acting=false;w.face=null;
 if(w.quiet){w.activity='Held by your order';return false;}
 const d=settings[q.role];
 if(!live(q)||!d||q.travel||q.brokenFormation||!available(q,get(q))){
  w.post=null;w.target=null;w.suspect=null;
  w.activity=q.brokenFormation?'Regrouping':q.rout?'Routing':'Following your order';return false;
 }
 if(q.layerTag==='reserve'){
  w.post=null;w.target=null;w.activity='Reserve held';return false;
 }
 if(!w.post||w.post.node!==q.node||w.post.z!==q.z){
  w.post={x:q.x,y:q.y,z:q.z,node:q.node,face:q.face};
  w.target=null;w.suspect=null;w.after=s.time+.7;
 }
 const post=w.post, bow=q.role==='archers'&&q.ammo>0;
 const steady=q.formation==='pike'||q.formation==='square'||q.formation==='testudo'||q.formation==='guard';
 const leash=q.z!==0||q.role==='archers'?0:d.leash*(steady?.46:1);
 const range=q.role==='archers'?(bow?d.notice+(q.z===1?36:0):0):d.notice;
 const visible=(e,retaining=false)=>live(e)&&e.team!==q.team&&(!bow?e.z===q.z:true)&&
  distance(post,e)<=range+(retaining?10:0)&&api.visible(q,e,bow);
 let foe=w.target&&s.squads.find(e=>e.id===w.target);
 if(foe&&!visible(foe,true)){w.target=null;w.suspect=null;foe=null;}
 if(s.time>=w.after&&!foe){
  w.after=s.time+.65;
  const seen=s.squads.filter(e=>visible(e)).sort((a,b)=>distance(post,a)-distance(post,b)||a.id.localeCompare(b.id))[0];
  // Require the lead soldier to see the same threat twice; passing units don't pull a line off its post.
  if(seen&&seen.id===w.suspect){w.target=seen.id;foe=seen;}
  w.suspect=seen?.id||null;
 }
 if(foe){
  const angle=Math.atan2(foe.y-q.y,foe.x-q.x);
  const pathAngle=Math.atan2(foe.y-post.y,foe.x-post.x);
  const amount=Math.max(0,Math.min(leash,distance(post,foe)-d.stand));
  const goal={x:post.x+Math.cos(pathAngle)*amount,y:post.y+Math.sin(pathAngle)*amount,z:post.z};
  w.face=angle;w.acting=true;
  if(leash>0&&distance(q,goal)>2&&api.safe(post,goal))api.move(q,goal,dt,d.pace);
  w.activity=bow?'Covering nearby enemies':leash?'Meeting nearby threat':'Holding against nearby threat';
  return true;
 }
 if(distance(q,post)>2){
  w.activity='Returning to post';w.acting=true;w.face=Math.atan2(post.y-q.y,post.x-q.x);
  api.move(q,post,dt,.64);return true;
 }
 w.activity='Watching assigned post';return false;
}
function footprint(q){return q.will?.post?{...q.will.post,radius:q.z||q.role==='archers'?0:settings[q.role].leash*(['pike','square','testudo','guard'].includes(q.formation)?.46:1)}:null;}
// A standing order delegates a mission, but uses exactly the same native
// move/attack/hold orders as player clicks. No hidden targets or custom path.
const postures={cautious:{scan:74,chase:48,pace:.78,morale:30},
 balanced:{scan:108,chase:83,pace:1,morale:19},
 aggressive:{scan:154,chase:128,pace:1.08,morale:13}};
const missions=new Set(['hunt','objectives','guard']);
const close=(a,b,n)=>a&&b&&distance(a,b)<=n;
function configure(s,q,spec,api){
 if(!q||q.team!==s.playerTeam||s.mode==='ended'||!live(q)||!missions.has(spec?.mission)||
    !Object.hasOwn(postures,spec.posture))return false;
 const point=spec.point;
 if(point&&(!Number.isFinite(point.x)||!Number.isFinite(point.y)||!api.point(point,q)))return false;
 if(spec.objective&&spec.objective!=='next'&&!api.known(spec.objective))return false;
 if(get(q)?.willOrder)api.clear(q);
 const friends=[...new Set(Array.isArray(spec.group)?spec.group:[])].filter(id=>id!==q.id&&s.squads.some(a=>a.id===id&&a.team===q.team)).slice(0,16);
 q.will={mission:spec.mission,posture:spec.posture,objective:spec.objective||'next',point:point?{x:point.x,y:point.y}:null,
  group:friends,origin:{x:q.x,y:q.y,z:q.z},activity:'Ready to act',quiet:false,acting:false,target:null,after:0,signature:null};
 return true;
}
function runMission(s,q,api){
 const w=q.will;
 if(!w?.mission)return;
 w.target=null;w.acting=false;
 if(w.quiet){w.activity='Held by your order';return;}
 if(!live(q)||q.rout){w.activity='Routing';return;}
 if(q.travel){w.activity='Crossing with your squad';return;}
 if(q.inBuilding){w.activity='Garrisoned · order Leave cover to go';return;}
 const o=get(q);
 if(api.hasPlan(s,q)||o&&!o.willOrder&&o.type!=='HOLD'&&o.status!=='done'){
  w.activity='Following your order';w.signature=null;return;
 }
 const posture=postures[w.posture];
 const goal=w.mission==='objectives'?api.objective(s,q,w.objective):w.point?api.point(w.point,q):
  w.mission==='hunt'?api.sweep(s,q):{...w.origin,key:q.node,label:'assigned post'};
 const signature=(kind,t)=>kind+':'+(t?.id??[t?.key,t?.x,t?.y].join(':'));
 function issue(kind,target,activity){
  w.activity=activity;const sig=signature(kind,target);
  if(w.signature===sig&&get(q)?.willOrder&&!q.blocked)return;
  if(s.time<w.after&&kind!=='hold')return;
  w.after=s.time+.30;
  if(api.issue(s,q,kind,target,posture.pace))w.signature=sig;
 }
 if(q.layerTag==='reserve'){w.activity='Reserve held · release it first';return;}
 if(q.morale<posture.morale||q.brokenFormation){issue('hold',null,'Regrouping · cohesion or morale low');return;}
 const bow=q.role==='archers'&&q.ammo>0;
 const anchor=w.mission==='guard'?(goal||w.origin):q;
 const standing=w.mission==='guard'&&goal&&close(q,goal,15);
 const range=bow?Math.max(posture.scan,132):posture.scan;
 const defendRadius=w.posture==='aggressive'?65:w.posture==='cautious'?29:45;
 const candidates=s.squads.filter(e=>e.team!==q.team&&api.targetable(s,q,e,bow)&&close(q,e,range)&&
  (w.mission!=='guard'||close(anchor,e,bow?100:defendRadius))&&
  (w.mission==='hunt'||!goal||close(goal,e,posture.chase)||close(q,e,24)))
  .sort((a,b)=>distance(q,a)-distance(q,b)||a.id.localeCompare(b.id));
 const foe=candidates[0];
 const together=w.posture==='cautious'&&goal&&w.group.length>0;
 const lag=together&&s.squads.find(a=>w.group.includes(a.id)&&live(a)&&distance(a,q)>43&&
   distance(a,goal)>distance(q,goal)+29);
 // A cautious squad stops for its assigned rearward support, but still
 // meets enemies already on it. It does not wait on unrelated units.
 if(lag&&(!foe||!close(q,foe,bow?52:23))){
  issue('hold',null,'Waiting for '+lag.name);return;
 }
 if(foe){
  w.target=foe.id;w.acting=true;
  if(bow&&close(q,foe,125)||standing&&w.posture==='cautious'){
   // Native Hold still lets each soldier defend/shoot; don't chase out of cover.
   issue('hold',null,bow?'Firing from position':'Defending assigned post');return;
  }
  issue('attack',foe,'Engaging '+foe.name);return;
 }
 if(!goal){issue('hold',null,'No reachable assignment');return;}
 if(goal.blocked){issue('hold',null,goal.blocked);return;}
 if(!close(q,goal,w.mission==='guard'?12:10)||q.z!==goal.z){
  if(!api.reachable(s,q,goal)){issue('hold',null,'Waiting for a route to '+goal.label);return;}
  issue('move',goal,(w.mission==='hunt'?'Sweeping toward ':w.mission==='guard'?'Moving to guard ':'Advancing to ')+goal.label);
 }else{
  issue('hold',null,goal.wait||((w.mission==='hunt'?'Watching ':'Holding ')+goal.label));
 }
}
const api={set,configure,interrupt,run,runMission,footprint};
global.StoneWill=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
/* The same deterministic site state and orders drive the player and AI defense. */
(function(global){
'use strict';
const M=global.StoneMap||(typeof require==='function'?require('./map-data.js'):null);
const SITES={
 north:{name:'North Wall',node:'nwall',fallback:'nd',radius:116,holder:'rednorth'},
 south:{name:'South Wall',node:'swall',fallback:'sd',radius:116,holder:'redsouth'},
 gate:{name:'Gatehouse',node:'hold',fallback:'yard',radius:106,holder:'redgate'},
 keep:{name:'Inner Keep',node:'ig',fallback:'ig',radius:114,holder:'chief'}
};
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const range=(q,[x,y])=>Math.hypot(q.x-x,q.y-y);
const live=(q,api)=>q&&!q.rout&&!q.routed&&q.morale>12&&api.count(q)>0;
const usable=(s,q,site,api)=>live(q,api)&&q.team==='red'&&!q.travel&&api.ready?.(s,q,site)!==false;
const inform=(s,api,str)=>api.say?.(s,str);
const current=q=>q.orders?.[0];
const phaseLabels={outer:'Hold the walls',courtyard:'Defend the courtyard',keep:'Hold the keep'};
const battlePhase=s=>s.gates?.inner<=0||s.keep>0?'keep':s.gates?.outer<=0||s.gatehouse>=1||s.squads.some(q=>q.team==='blue'&&(q.z===1||q.x>455)&&q.units?.some(u=>u.hp>0))?'courtyard':'outer';
const init=()=>({phase:'outer',clock:0,nextThink:0,sites:Object.fromEntries(Object.keys(SITES).map(id=>[id,{pressure:0,stress:0,warnedAt:null,lost:false,cooldown:0}]))});
const lookup=s=>s.defense??(s.defense=init());
const targetNode=(s,id,action)=>id==='keep'&&s.gates.inner<=0?'keep':action==='fallback'?SITES[id].fallback:SITES[id].node;
function at(q,key,margin){
 const n=M.nodes[key];
 return q.z===n[2]&&range(q,n)<=margin;
}
function holder(s,id,api){
 const site=SITES[id],n=targetNode(s,id,'hold');
 let local=s.squads.filter(q=>q.team==='red'&&live(q,api)&&at(q,n,site.radius*.62));
 local.sort((a,b)=>(a.id===site.holder?-1:b.id===site.holder?1:range(a,M.nodes[n])-range(b,M.nodes[n])||a.id.localeCompare(b.id)));
 return local[0];
}
function reservists(s,id,api){
 const home=holder(s,id,api);
 return s.squads.filter(q=>usable(s,q,id,api)&&q!==home&&q.z===0&&q.role!=='archers'&&
  (q.id==='chief'||q.defenseReserve===true)&&!(q.defenseAssignment?.until>s.time&&q.defenseAssignment.site!==id))
 .map(q=>q.id);
}
function siteData(s,id,api,b){
 const site=SITES[id],key=targetNode(s,id,'hold'),n=M.nodes[key],h=holder(s,id,api);
 const allies=s.squads.filter(q=>q.team==='red'&&live(q,api)&&at(q,key,site.radius*.76));
 const mass=q=>api.count(q)*(.4+.6*clamp((q.integrity??1)*q.morale/100));
 const power=allies.reduce((sum,q)=>sum+mass(q),0);
 const seen=s.squads.filter(e=>e.team==='blue'&&live(e,api)&&range(e,n)<=site.radius&&
  (allies.some(q=>api.visible?.(s,q,e)!==false)||!allies.length&&s.squads.some(q=>q.team==='red'&&live(q,api)&&range(q,n)<=site.radius*1.4&&api.visible?.(s,q,e)!==false)));
 const proximity=e=>Math.max(.15,1-range(e,n)/site.radius);
 const threat=seen.reduce((sum,e)=>sum+mass(e)*(.48+proximity(e)*.52)*(e.z===n[2]?1:id==='north'||id==='south'?.55:.36),0);
 const clash=h&&api.clash?.(s,h);
 const distress=clash?Math.max(0,.5-clash.advantage)*.5*clash.pressure:0;
 const gateDanger=id==='gate'&&s.gates.outer<=0?.16:id==='keep'&&s.gates.inner<=0?.17:0;
 const craftId=id==='north'?'ladder':id==='south'?'tower':id==='gate'?'ram':null;
 const engine=craftId&&s.craft?.find(c=>c.id===craftId&&c.enabled&&c.hp>0&&['moving','deploying','ready','ramming'].includes(c.status));
 const seenEngine=engine&&range(engine,n)<145&&(allies.length?allies:s.squads.filter(q=>q.team==='red'&&live(q,api)&&range(q,n)<200)).some(q=>api.visible?.(s,q,{x:engine.x,y:engine.y,z:0})!==false);
 // An approaching engine puts a warning on the board before the first group reaches the landing.
 const enginePressure=seenEngine?Math.max(.02,(1-range(engine,n)/145)*.62)+(engine.status==='ready'?.17:0):0;
 const livePressure=clamp(threat/(power+threat+7)*1.2+distress+gateDanger+enginePressure);
 const cohesion=allies.length?allies.reduce((sum,q)=>sum+clamp(q.integrity??1)*q.morale/100,0)/allies.length:0;
 const retreat=s.squads.some(q=>q.defenseAssignment?.site===id&&q.defenseAssignment.action==='fallback'&&q.defenseAssignment.until>s.time&&!q.defenseAssignment.reached);
 const state=b.lost?'lost':retreat?'falling-back':b.warnedAt!==null?'warning':b.pressure>=.42?'pressured':'steady';
 return {id,name:site.name,pressure:b.pressure,livePressure,cohesion,state,holder:h?.id??null,holderName:h?.name??null,reserveEligible:reservists(s,id,api),squads:allies.map(q=>q.id),threat:seen.length+(seenEngine?1:0),cooldown:Math.max(0,b.cooldown-s.time)};
}
function view(s,api){
 const model=s.defense||init();
 const phase=s.mode==='battle'||s.mode==='ended'?model.phase:battlePhase(s);
 return {phase,phaseLabel:phaseLabels[phase],clock:model.clock,sites:Object.keys(SITES).map(id=>siteData(s,id,api,model.sites[id]))};
}
function order(s,{action,site:id,squad}={},api,{automated=false}={}){
 if(!Object.hasOwn(SITES,id)||!['hold','fallback','reinforce','reinforcement','fall-back'].includes(action)||s.mode!=='battle')return false;
 if(action==='reinforcement')action='reinforce';if(action==='fall-back')action='fallback';
 const model=lookup(s), b=model.sites[id], read=siteData(s,id,api,b);
 if(b.cooldown>s.time||action==='reinforce'&&b.lost)return false;
 const q=typeof squad==='object'&&s.squads.includes(squad)?squad:s.squads.find(q=>q.id===(squad||(action==='reinforce'?read.reserveEligible[0]:read.holder)));
 if(!usable(s,q,id,api)||action==='reinforce'&&!read.reserveEligible.includes(q.id))return false;
 if(action!=='reinforce'&&!read.squads.includes(q.id))return false;
 if(automated&&['CREW','CROSS'].includes(current(q)?.type))return false;
 if(q.defenseAssignment?.until>s.time&&q.defenseAssignment.action===action&&q.defenseAssignment.site===id)return false;
 const key=targetNode(s,id,action),[x,y]=M.nodes[key],facing=Math.PI;
 const command=action==='hold'?{type:'HOLD',params:{facing}}:{type:action==='fallback'?'RETREAT':'MOVE',params:{key,x,y,facing}};
 if(api.send(s,q,command)===false)return false;
 q.defenseAssignment={action,site:id,until:s.time+(action==='fallback'?16:action==='reinforce'?17:11),key,
  timely:action==='fallback'&&!b.lost&&(read.pressure<.88||b.warnedAt!==null&&s.time-b.warnedAt<=6),reached:false};
 b.cooldown=s.time+(action==='hold'?4:action==='fallback'?7:8);
 const text=action==='fallback'?'falls back from ':action==='reinforce'?'moves to reinforce ':'holds at ';
 inform(s,api,(q.name||q.id)+' '+text+SITES[id].name+'.');
 return true;
}
function update(s,dt,api){
 if(s.mode!=='battle'||s.paused||!Number.isFinite(dt)||dt<=0)return;
 const model=lookup(s);model.clock+=dt;
 const next=battlePhase(s);
 if(next!==model.phase){model.phase=next;inform(s,api,phaseLabels[next]+'.');}
 const reads={};
 for(const [id,b] of Object.entries(model.sites)){
  const d=siteData(s,id,api,b);
  b.pressure+=(d.livePressure-b.pressure)*Math.min(1,dt*1.65);
  if(b.pressure>=.51&&d.threat)b.stress+=dt;
  else b.stress=Math.max(0,b.stress-dt*1.7);
  if(b.stress>=2.5&&b.warnedAt===null&&!b.lost){b.warnedAt=s.time;inform(s,api,SITES[id].name+' is strained. Reinforce or fall back before it breaks.');}
  if(b.warnedAt!==null&&b.stress===0)b.warnedAt=null;
  if(!b.lost&&b.warnedAt!==null&&s.time-b.warnedAt>=5&&d.threat&&(!d.holder||d.cohesion<.28)&&b.pressure>.64){
   b.lost=true;inform(s,api,SITES[id].name+' defense has broken.');
  }else if(b.lost&&d.holder&&d.cohesion>.45&&b.pressure<.36){b.lost=false;b.stress=0;b.warnedAt=null;inform(s,api,SITES[id].name+' is held again.');}
  reads[id]=d;
 }
 for(const q of s.squads){
  const a=q.defenseAssignment;
  if(!a||a.reached||a.action==='hold'||!live(q,api))continue;
  if(a.until<=s.time){delete q.defenseAssignment;continue;}
  if(current(q)&&!['MOVE','RETREAT'].includes(current(q).type)){delete q.defenseAssignment;continue;}
  if(!at(q,a.key,20))continue;
  a.reached=true;
  if(a.action==='fallback'&&a.timely){
   q.integrity=clamp((q.integrity??1)+.10);
   q.morale=clamp(q.morale+4,0,100);
   inform(s,api,(q.name||q.id)+' withdraws in good order.');
  }
 }
 if(s.playerTeam==='red'||s.time<model.nextThink)return;
 model.nextThink=s.time+1.6;
 const threatened=Object.keys(SITES).sort((a,b)=>model.sites[b].pressure-model.sites[a].pressure);
 for(const id of threatened){
  const b=model.sites[id], r=reads[id];
  if(b.warnedAt===null||b.cooldown>s.time)continue;
  if(r.holder&&r.cohesion<.45&&id!=='keep'&&order(s,{action:'fallback',site:id},api,{automated:true}))break;
  if(r.reserveEligible.length&&order(s,{action:'reinforce',site:id},api,{automated:true}))break;
 }
}
const rules={view,update,order,SITES};
global.StoneDefense=rules;
if(typeof module!=='undefined')module.exports=rules;
})(typeof window==='undefined'?globalThis:window);

;
(function(global){
'use strict';
const MAP=global.StoneMap||(typeof require==='function'?require('./map-data.js'):null);
const CFG=global.StoneConfig||(typeof require==='function'?require('./config.js'):null);
const deadEngine=new Set(['destroyed','repelled','spent']);
const idOf=c=>c.id??c.kind;
const ready=c=>c?.enabled&&c.hp>0&&c.status==='ready';
const usable=c=>c?.enabled&&c.hp>0&&!deadEngine.has(c.status);
const infantry=q=>q.role==='swords'||q.role==='spears';

function update(s,api){
 if(s.scenario!=='defense'||s.mode!=='battle'||s.paused)return;
 const now=s.time;
 const state=s.attackAI??={label:'Approaching',phase:'approach',thinkAt:0,firstAt:null,
  approachUntil:15,waveDelay:12,lastIssue:Object.create(null),labels:Object.create(null)};
 if(now+.0001<state.thinkAt)return;
 state.thinkAt=now+.6;
 // Deliberately never read red units, orders, or private intentions.
 const blue=s.squads.filter(q=>q.team==='blue'&&!q.rout&&q.morale>=(CFG?.morale.breaks??12)&&api.count(q)>0);
 const get=id=>blue.find(q=>q.id===id);
 const ward=get('ward'),vane=get('vane'),pike=get('pike'),bow=get('bow'),reserve=get('reserve');
 const ram=s.craft.find(c=>idOf(c)==='ram');
 const wallCraft=['tower','ladder'].map(id=>s.craft.find(c=>idOf(c)===id)).filter(Boolean);
 // Select only from the actual loadout; never conjure or swap siege equipment.
 const flank=wallCraft.find(ready)||wallCraft.find(usable);
 const flankId=flank&&idOf(flank);
 const outer=s.gates.outer<=0,gatehouse=s.gatehouse>=1;
 const routeOpen=outer||ready(flank);
 const by=(q,tag,fn)=>{
  if(!q||q.travel||global.RiverManeuvers?.busy(s,q)||q.regroup||q.pursuit||state.labels[q.id]===tag||now<(state.lastIssue[q.id]??-1))return false;
  state.lastIssue[q.id]=now+2;
  const result=fn(q);
  if(result!==false)state.labels[q.id]=tag;
  return result!==false;
 };
 const move=(q,tag,x,y,key='field')=>by(q,tag,a=>api.send(s,a,{type:'MOVE',params:{key,x,y}}));
 const objective=(q,id)=>by(q,id,a=>api.command(s,a,id));
 const advance=(q,key)=>by(q,'take-'+key,a=>api.send(s,a,{type:'ATTACK_MOVE',params:{key,x:MAP.nodes[key][0],y:MAP.nodes[key][1]}}));
 const announce=(phase,label,msg)=>{
  if(state.phase===phase)return;
  state.phase=phase;state.label=label;api.say(s,msg);
 };
 const keepCrew=new Set();
 const crewFit=q=>q&&infantry(q)&&!q.travel&&q.morale>(CFG?.craft.crewBreaks??24)&&api.count(q)>=(CFG?.craft.minCrew??3);
 for(const c of [outer?null:ram,gatehouse?null:flank]){
  const posted=get(c?.crew);
  if(usable(c)&&!ready(c)&&crewFit(posted))keepCrew.add(posted.id);
 }
 const crew=(c,...preferences)=>{
  if(!usable(c)||ready(c))return;
  const established=get(c.crew);
  if(crewFit(established))return;
  const pick=preferences.find(q=>crewFit(q)&&!keepCrew.has(q.id));
  if(!pick)return;
  keepCrew.add(pick.id);
  const tag='crew-'+idOf(c);
  if(state.labels[pick.id]===tag&&c.crew!==pick.id)delete state.labels[pick.id];
  by(pick,tag,a=>api.command(s,a,idOf(c)));
 };
 const firstWall=flankId==='ladder'?pike??vane??ward:vane??pike??ward;
 const stageY=flankId==='ladder'?250:468;
 if(now<state.approachUntil&&!routeOpen){
  move(ward,'stage-ram',304,MAP.nodes.lg[1]);
  move(vane,'stage-south',310,511);
  move(pike,'stage-second',272,flankId==='ladder'?200:410);
  move(bow,'stage-support',300,stageY);
  move(reserve,'stage-reserve',226,396);
  return;
 }
 if(!outer)crew(ram,ward,pike,vane);
 if(!gatehouse)crew(flank,firstWall,pike,vane,ward);
 if(bow&&flank?.crew&&['moving','deploying'].includes(flank.status)&&bow.ammo>=(CFG?.ability.volley.minAmmo??8)&&now>=(bow.actionUntil??0)&&Math.hypot(bow.x-flank.x,bow.y-flank.y)<235)api.active?.(s,bow);
 if(!routeOpen){
  announce('setup','Siege engines approaching','Blue crews advance. Watch the outer gate and the wall approaches.');
  return;
 }
 if(state.firstAt==null){
  state.firstAt=now;
  announce('first','First wave committed',outer?'Blue’s first wave pushes through the outer gate.':'Blue’s first wave is crossing onto the wall.');
 }
 // The follow-up assembly delay is a floor, not permission to pile in.
 const deployed=now>=state.firstAt+(s.foundation?5:state.waveDelay);
 const reporters=blue.filter(q=>q.z===0&&!q.travel&&q.x<MAP.courtyard.x[0]+118);
 const observedEnemies=s.foundation?(s.squads||[]).filter(q=>q.team==='red'&&api.count(q)>0&&
   reporters.some(b=>api.visible?.(s,b,q))):[];
 const gate=MAP.nodes.gw??MAP.nodes.hold;
 const gateThreat=observedEnemies.some(q=>!q.z&&Math.hypot(q.x-gate[0],q.y-gate[1])<48&&q.morale>=12);
 const gateLead=blue.find(q=>q.z===0&&infantry(q)&&q.x>=gate[0]+24&&q.x<MAP.courtyard.x[0]+120);
 const gateRoom=outer&&(!gateThreat||gateLead&&!gateLead.contactRead?.engaged);
 const wallCapacity=s.foundation&&global.RiverCrossings?.wallStatus(s,'blue');
 const frontAtWall=blue.filter(q=>q.travel&&['tower','ladder'].includes(q.travel.kind));
 const waitingWall=frontAtWall.some(q=>q.travel.crossing?.queued>0&&q.travel.crossing.fighting);
 const crossedWall=blue.some(q=>q.z===1&&!q.travel&&!q.contactRead?.engaged);
 const wallRoom=Boolean(ready(flank)&&!waitingWall&&(wallCapacity?.available??10)>=2&&
   (crossedWall||!frontAtWall.length));
 const followRoute=gatehouse?'keep':!deployed?null:!s.foundation?'legacy':gateRoom?'gate':wallRoom?'wall':null;
 const waveTwo=!!followRoute;
 if(waveTwo&&(!state.announcedSecond||state.waitingFor)){
  state.announcedSecond=true;
  announce('second','Follow-up committed',
   followRoute==='legacy'?'A second Blue infantry wave leaves reserve.':
   followRoute==='wall'?'Blue feeds its second wave into an open wall approach.':'Blue brings up its second wave through the clear opening.');
 }
 if(s.foundation&&deployed&&!waveTwo){
  const fallback=outer?'gate':waitingWall||wallCapacity?.available===0?'wall':'approach';
  if(state.waitingFor!==fallback){
   state.waitingFor=fallback;
   announce('waiting-'+fallback,'Reserve holding',fallback==='wall'?
     'Blue holds its reserve below the wall while the front makes room.':
     fallback==='gate'?'Blue holds its reserve short of the contested gate.':'Blue keeps its second wave back until a route opens.');
  }
  if(bow&&bow.ammo>=(CFG?.ability.volley.minAmmo??8)&&now>=(bow.actionUntil??0)&&
    (waitingWall||gateThreat)&&observedEnemies.some(q=>api.visible?.(s,bow,q)))api.active?.(s,bow);
 }else if(waveTwo)state.waitingFor=null;
 const attack=(q,preferFlank=false)=>{
  if(!q||keepCrew.has(q.id)||q.travel)return;
  if(gatehouse){advance(q,'keep');return;}
  const onWall=q.z===1;
  if(onWall&&q.orders?.[0]?.type==='CROSS'){
   const land=state.landedAt??={};
   land[q.id]??=now;
   if(now<land[q.id]+5.5)return;
  }
  if(preferFlank&&!onWall&&q.x<MAP.courtyard.x[0]&&ready(flank)){
   by(q,'cross-'+flankId,a=>api.command(s,a,flankId));
   return;
  }
  if(outer||onWall||q.x>=MAP.courtyard.x[0])advance(q,'hold');
 };
 const fronters=new Set([ward,firstWall].filter(Boolean));
 for(const q of fronters) attack(q,q===firstWall&&q!==ward);
 if(waveTwo||gatehouse){
  for(const q of [ward,vane,pike].filter(Boolean))if(!fronters.has(q))attack(q,followRoute==='wall'||!outer);
  if(outer&&reserve&&(followRoute==='gate'||followRoute==='legacy'||gatehouse))advance(reserve,gatehouse?'keep':'hold');
  if(bow&&outer&&(followRoute==='gate'||followRoute==='legacy'||gatehouse))move(bow,gatehouse?'support-inner':'support-yard',...(MAP.name?[...MAP.nodes[gatehouse?'ramp':'yard'].slice(0,2),gatehouse?'ramp':'yard']:gatehouse?[772,352,'ig']:[526,327,'yard']));
 }
 if(gatehouse)announce('keep','Keep under assault','The gatehouse is lost. Blue pushes for the keep.');
}
const api={update};
global.StoneAttackAI=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
/* Shared field/assault hero identities and native impact modifiers.
   This module only resolves a signature once the host confirms a valid strike,
   cover or projectile launch. It never chooses targets, moves troops, or spawns
   weapons and does not change base health, orders, formations or the RNG. */
(function(root){
'use strict';
const houses=Object.freeze({
 greenwatch:Object.freeze({
  family:'Greenwatch',emblem:'✚',color:'#abeb99',trait:'Guardian',
  signature:'Hold the Gap',
  description:'Once per battle, softens a frontal hit by 35% while holding an order or a nearby comrade needs cover. Does not stop the hit.'
 }),
 emberheart:Object.freeze({
  family:'Emberheart',emblem:'♥',color:'#ff8f8d',trait:'Ambitious',
  signature:'Last Stand',
  description:'Once per battle, an actual melee strike lands 25% harder while outnumbered nearby. Does not restore health or prevent a rout.'
 }),
 reedmark:Object.freeze({
  family:'Reedmark',emblem:'◆',color:'#8de4ea',trait:'Pragmatist',
  signature:'Thread the Gap',
  description:'Once per battle, a clear long shot hits 20% harder. The arrow still needs a legitimate target and can be blocked or miss.'
 })
});
const roster=Object.freeze([
 ['blue','greenwatch','Garrick','blue-line','ward',8,'swords'],
 ['blue','emberheart','Edwin','blue-reserve','vane',5,'swords'],
 ['blue','reedmark','Oswin','blue-bows','bow',7,'archers'],
 ['red','greenwatch','Mara','red-line','chief',4,'swords'],
 ['red','emberheart','Rafe','red-reserve','chief',6,'swords'],
 ['red','reedmark','Lysa','red-bows','redbow',3,'archers']
]);
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const active=u=>!!u&&u.hp>0&&!u.fall;
const level=(q,u)=>u.z??q.z??0;
const read=u=>u?.hero??null;
const signatureId={greenwatch:'hold-gap',emberheart:'last-stand',reedmark:'thread-gap'};
const nativeOrder=q=>q.orders?.[0];

function assign(s,mode){
 if(!s?.squads||!['field','siege'].includes(mode))return 0;
 let count=0;
 for(const [team,house,name,field,siege,preferred,role] of roster){
  const targetId=mode==='field'?field:siege;
  const candidates=s.squads.filter(q=>q.team===team&&q.role===role);
  const listed=candidates.find(q=>q.id===targetId);
  const ordered=listed?[listed,...candidates.filter(q=>q!==listed)]:candidates;
  const already=ordered.flatMap(q=>q.units).find(u=>u.hero?.name===name&&u.hero.house===house);
  if(already){count++;continue;}
  for(const q of ordered){
   const usable=u=>active(u)&&u.i!==0&&u!==q.king&&!u.isKing&&!u.isOfficer&&u.rank!=='King'&&!u.hero;
   const i=mode==='field'&&house==='greenwatch'&&team==='blue'?Math.min(q.units.length-1,preferred):preferred;
   const u=(mode==='field'?q.units.find(u=>u.name===name&&usable(u)):null)||
     q.units.find(u=>u.i===i&&usable(u))||q.units.find(usable);
   if(!u)continue;
   u.hero=Object.freeze({name,house,...houses[house]});
   u.name=name;u.trait=houses[house].trait;
   if(mode==='siege'&&house==='emberheart')u.longSword=true;
   count++;break;
  }
 }
 return count;
}

function allowed(s,q,u,house){
 return Number.isFinite(s?.time)&&q&&!q.rout&&!q.travel&&active(u)&&
   !(u.downUntil>s.time)&&u.hero?.house===house&&!u.heroEvent;
}
function sameFight(q,u,targetQ,v){
 return targetQ&&targetQ.team!==q.team&&active(v)&&level(q,u)===level(targetQ,v);
}
function inReach(s,a,b,bow){
 const G=root.RiverGeometry;
 return !G?.reach||G.reach(s,a,b,bow);
}
function record(s,q,u,detail){
 // Keep plain JSON records to permit a read-only battle recap or replay export.
 const h=u.hero;
 const event={t:+s.time.toFixed(2),team:q.team,squad:q.id,soldier:u.id??q.id+':'+u.i,
  text:h.name+' · '+h.signature+' ('+detail+').',key:'hero:'+signatureId[h.house],
  signature:h.signature,house:h.house,name:h.name,x:u.x,y:u.y};
 u.heroEvent=event;
 (s.heroEvents??=[]).push(event);
}

function defend(s,q,u,attackerQ,attacker,covered){
 const house='greenwatch';
 if(!covered||!allowed(s,q,u,house)||!sameFight(q,u,attackerQ,attacker)||d(u,attacker)>18)return null;
 const holding=['HOLD','GUARD'].includes(nativeOrder(q)?.type)||
  (q.formation==='guard'&&!q.brokenFormation&&!q.moving);
 const wounded=q.units.some(v=>v!==u&&active(v)&&level(q,u)===level(q,v)&&
   v.hp<(root.StoneConfig?.health?.soldier??18)*.5&&d(u,v)<=13);
 if(!holding&&!wounded)return null;
 record(s,q,u,holding?'holds against a frontal hit':'covers a wounded comrade');
 return .65;
}

function strike(s,q,u,targetQ,v,distance){
 const house='emberheart';
 if(!allowed(s,q,u,house)||q.role==='archers'||!sameFight(q,u,targetQ,v)||
   !Number.isFinite(distance)||distance>18)return null;
 let allies=0,rivals=0;
 for(const other of s.squads??[]){
  if(other.rout||other.travel||other.inBuilding)continue;
  for(const w of other.units){
   if(!active(w)||w.downUntil>s.time||level(q,u)!==level(other,w)||d(u,w)>22)continue;
   if(other.team===q.team){if(w!==u)allies++;}
   else if(w===v||inReach(s,u,w,false))rivals++;
  }
 }
 if(rivals<2||rivals<=allies+1)return null;
 record(s,q,u,'counters with '+rivals+' foes in reach');
 return 1.25;
}

function shot(s,q,u,targetQ,v,distance){
 const house='reedmark';
 if(!allowed(s,q,u,house)||q.role!=='archers'||!targetQ||targetQ.team===q.team||
   !active(v)||!Number.isFinite(distance)||distance<65||
   !inReach(s,u,v,true))return null;
 // An eligible native shot must already exist. Do not spend the signature
 // on a very closely covered target even if the normal engine allows fire.
 const angle=v.angle??targetQ.face;
 const frontal=Number.isFinite(angle)&&
   (u.x-v.x)*Math.cos(angle)+(u.y-v.y)*Math.sin(angle)>distance*.58;
 if(frontal&&['guard','testudo'].includes(targetQ.formation)&&!targetQ.brokenFormation&&
   (root.StoneForm?.settled?.(s,targetQ)??!targetQ.moving))return null;
 record(s,q,u,'takes a clear long shot');
 return 1.20;
}
root.FieldHeroes={houses,assign,read,defend,strike,shot};
if(typeof module!=='undefined')module.exports=root.FieldHeroes;
})(typeof window==='undefined'?globalThis:window);

;
(function(root){
'use strict';
const choices={
 swords:[['thrust','Quick Thrust','Shorter recovery, lighter hits.'],['sweep','Heavy Cut','Slower swings, stronger hits against an exposed or broken line.'],['shield-push','Shield Push','Front rank opens space; braced pikes can hold.']],
 spears:[['pike-reach','Long Jab','Extra reach; keep the enemy at the tip.'],['pike-brace','Brace','Plant the pikes against a frontal charge.'],['pike-reset','Parry & Reset','Give a short step after striking; steady against frontal melee.']],
 archers:[['archer-aim','Aimed Fire','Pick clear targets from range.'],['archer-volley','Volley','Draw together and release when lanes are clear.'],['archer-skirmish','Skirmish Fire','Shoot and give ground when rushed.']],
 cavalry:[['lance-charge','Lance Charge','Form wedge and build momentum on a clear approach.'],['ride-through','Ride Through','After contact, wheel out only if there is a clear lane.'],['mounted-guard','Mounted Guard','Trade some striking power for protection to the front.']]
};
const lists=q=>choices[q?.role]||[];
const style=(q,key)=>lists(q).find(x=>x[0]===key);
const offered=(s,q,id)=>{
 if(!q||q.team!==s.playerTeam||!(style(q,id)||q.role==='archers'&&id==='archer-hold')||s.mode!=='battle'||!q.units.some(u=>u.hp>0)||q.rout||q.travel||q.inBuilding||['CREW','CROSS'].includes(q.orders?.[0]?.type))return false;
 if(id==='shield-push')return !q.z&&!q.brokenFormation&&q.morale>=30&&!(q.nextShieldPush>s.time);
 if(id==='lance-charge'||id==='pike-brace')return !(q.actionUntil>s.time)&&(!q.z||id==='pike-brace');
 if(id==='archer-volley')return q.ammo>=2&&!q.bowVolley&&!(q.bowVolleyAgain>s.time);
 return q.role!=='archers'||id==='archer-hold'||q.ammo>0;
};
function command(s,q,id,api){
 if(!offered(s,q,id))return false;
 if(id==='shield-push')return api.shove(s,q);
 if(q.role==='archers')return api.archer(s,q,id);
 if(id==='lance-charge'&&!api.charge(s,q))return false;
 if(id==='pike-brace'&&!api.brace(s,q))return false;
 q.combatStyle=id;q.combatSetAt=s.time;
 api.say?.(s,q.name+' · '+style(q,id)[1]+'.');return true;
}
function forced(s,q){
 const k=q.combatStyle;
 return ({thrust:'thrust',sweep:'cut','pike-reach':'pike-jab','pike-reset':'pike-reset','mounted-guard':'lance',
  'lance-charge':s.time<q.chargeUntil?'lance':null,'pike-brace':q.formation==='pike'?'pike-brace':null})[k]||null;
}
function power(q,opponent,covered){
 if(q.combatStyle==='thrust')return .90;
 if(q.combatStyle==='sweep')return !covered||opponent.brokenFormation?1.2:.93;
 if(q.combatStyle==='mounted-guard')return .83;
 if(q.combatStyle==='pike-reach')return .94;
 return 1;
}
const guard=(q,covered)=>covered&&(q.role==='cavalry'&&q.combatStyle==='mounted-guard'||q.role==='spears'&&q.combatStyle==='pike-reset')?.83:1;
const duels=new WeakMap();
const named=u=>Boolean(root.FieldHeroes?.read(u)||u?.isKing&&u?.name);
const headline=u=>named(u)||u?.i===0;
function isolated(s,a,b){
 return !s.squads.some(q=>!q.inBuilding&&q.units.some(u=>u.hp>0&&!u.fall&&u.z===a.z&&u!==a&&u!==b&&
  (Math.hypot(u.x-a.x,u.y-a.y)<13||Math.hypot(u.x-b.x,u.y-b.y)<13)));
}
function note(s,q,u,opp,v,event){
 if(q.role==='cavalry'||opp.role==='cavalry'||u.z!==v.z||u.z!==0||!headline(u)&&!headline(v)||q.rout||opp.rout||!isolated(s,u,v))return;
 const player=q.team===s.playerTeam,ours=player?u:v,theirs=player?v:u;
 const id=(player?q.id:opp.id)+':'+ours.i+'|'+(player?opp.id:q.id)+':'+theirs.i;
 const onward=named(u)&&named(v),before=duels.get(s);
 if(!onward&&before?.named&&s.time-before.last<2.2)return;
 const record=before?.id===id?before:{id,named:onward,q:player?q:opp,u:ours,opp:player?opp:q,v:theirs,hits:0,started:s.time,ownMax:ours.hp,rivalMax:theirs.hp};
 const counter=record.lastGuard&&record.lastDefender===u&&record.lastAttacker===v&&s.time-record.last<1.4&&!event.guard;
 record.hits++;record.last=s.time;record.lastGuard=event.guard;record.lastAttacker=u;record.lastDefender=v;
 const reading=event.guard?'Strike caught on guard':counter?'Counter lands':'Clean hit';
 record.exchange=(u.name||q.name)+' · '+reading;
 if(ours.hp<=0||theirs.hp<=0){
  const winner=ours.hp<=0?theirs:ours;
  record.outcome=(winner.name||(ours.hp<=0?opp.name:q.name))+' wins · '+(counter?'Finishing counter':event.guard?'Strike breaks through guard':'Finishing hit');
 }
 duels.set(s,record);
}
function duel(s,visible){
 const d=duels.get(s);
 if(!d||s.time-d.last>(d.outcome?3:2.2)||d.q.rout||d.opp.rout||!visible(d.opp,d.v))return null;
 if(!d.outcome&&(!isolated(s,d.u,d.v)||Math.hypot(d.u.x-d.v.x,d.u.y-d.v.y)>22))return null;
 return d;
}
const api={lists,style,offered,command,forced,power,guard,note,duel};
root.RiverCombatDock=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
(function(global){
'use strict';
const M=global.StoneMap||require('./map-data.js');
const GEO=global.RiverGeometry,March=GEO&&(global.RiverMarch||(typeof require==='function'&&require('./riverbend-march.js')));
const Town=global.CampaignTerrain?null:GEO&&(global.RiverTown||(typeof require==='function'&&require('./riverbend-town.js')));
const Siege=Town&&(global.RiverSiege||(typeof require==='function'&&require('./riverbend-siege.js')));
const Ambush=Town&&(global.RiverAmbush||(typeof require==='function'&&require('./riverbend-ambush.js')));
const Motion=GEO&&(global.RiverMotion||(typeof require==='function'&&require('./riverbend-motion.js')));
const Flow=GEO&&(global.RiverFlow||(typeof require==='function'&&require('./riverbend-flow.js')));
const Friction=GEO&&(global.RiverFriction||(typeof require==='function'&&require('./riverbend-friction.js')));
const Morale=GEO&&(global.RiverMorale||(typeof require==='function'&&require('./riverbend-morale.js')));
const mod=(name,path)=>GEO&&(global[name]||(typeof require==='function'&&require(path)));
const Foundation=mod('RiverFoundation','./riverbend-foundation.js'),Plans=mod('RiverPlans','./riverbend-plans.js'),Weather=mod('RiverWeather','./riverbend-weather.js');
const Ground=mod('RiverGround','./riverbend-ground-tactics.js'),Cross=mod('RiverCrossings','./riverbend-crossings.js'),Dispatch=mod('RiverDispatch','./riverbend-dispatch.js');
const N=M.nodes,edges=M.edges,nodes=M.orderNodes;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), p=(key)=>({x:N[key][0],y:N[key][1],z:N[key][2]});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const outerMouth=M.openings[0];
const atGateMouth=q=>M.gatePassage.nodes.includes(q.node)&&q.x>M.gatePassage.queueX&&(!outerMouth||q.x<=outerMouth.x1+13);
const count=q=>q.units.filter(u=>u.hp>0).length;
function arrowSeconds(distance){
 // Close shots retain the old rhythm; the longer ones get visible hang time.
 const extra=clamp((distance-48)/155,0,1);
 return Math.min(.56,.18+distance*.0015)+.36*extra;
}
// Optional playtest presentation feed. No fields are added to the simulation or its replay.
function visual(unit,kind,time,data){
 if(global.RiverAngleArt)try{global.RiverAngleArt.note?.(unit,kind,time,data);}catch{/* artwork cannot stop the simulation */}
}
const CFG=global.StoneConfig||require('./config.js');
const F=global.StoneForm||require('./formations.js');
const R=global.StoneRival||require('./ai-formations.js');
const Clash=global.StoneClash||require('./clash.js');
const L=global.StoneLayers||require('./layers.js');
const Will=global.StoneWill||require('./at-will.js');
const Defense=global.StoneDefense||require('./defense-rules.js');
const AttackAI=global.StoneAttackAI||require('./attack-ai.js');
const HOLD_TIME=70;
const player=s=>s.playerTeam||'blue';
const mine=(s,q)=>q&&q.team===player(s);
const turnBy=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const turnTo=(a,b,most)=>a+clamp(turnBy(a,b),-most,most);
const inArc=(facing,from,to)=>Math.abs(turnBy(facing,Math.atan2(to.y-from.y,to.x-from.x)))<=CFG.facing.arc+1e-9;
const shut=(s,q,gate)=>s.gates[gate]>0&&!(gate==='inner'&&q.team==='red');
/** Moves a point on the ground out of any wall, by the shortest way. */
function outOfWalls(s,q,pt){
 for(const w of M.walls){
  if(pt.x<=w.x0||pt.x>=w.x1||pt.y<=w.y0||pt.y>=w.y1||w.gate&&!shut(s,q,w.gate))continue;
  const left=pt.x-w.x0,right=w.x1-pt.x,up=pt.y-w.y0,down=w.y1-pt.y,least=Math.min(left,right,up,down);
  if(least===left)pt.x=w.x0;else if(least===right)pt.x=w.x1;else if(least===up)pt.y=w.y0;else pt.y=w.y1;
 }
 return pt;
}
function random(s){s.seed=(s.seed*1664525+1013904223)>>>0;return s.seed/4294967296;}
function say(s,msg){if(s.log[0]?.msg===msg)return;s.log.unshift({msg,time:s.time});s.log.length=Math.min(CFG.report.log,s.log.length);}
function status(s,id){return s.craft.find(c=>c.id===id);}
/** A battle at deployment. The same seed and the same orders on the same ticks give the same battle. */
function fresh(seed=345011,scenario='assault'){
 const s={mode:'deploy',shortKingsSiege:!!global.SiegeShortKings,scenario:scenario==='defense'?'defense':'assault',playerTeam:scenario==='defense'?'red':'blue',time:0,defenseDeadline:scenario==='defense'?HOLD_TIME:null,seed:seed>>>0,gates:{...M.gates},gatehouse:0,keep:0,won:false,craft:global.StoneCraft.newCraft(),
 squads:M.squads.map(([id,name,team,role,x,y,legacyN,node])=>{const n=global.SiegeShortKings?Math.min(8,legacyN):legacyN;return ({id,name,team,role,x,y,n,node,z:N[node][2],formation:'line',morale:CFG.morale.start,ammo:role==='archers'?CFG.ranged.ammo:0,orders:[],engaging:null,coveredUntil:0,path:[],travel:null,contactAt:-9,looseAt:-9,pinnedAt:-9,touched:null,moving:false,face:team==='blue'?0:Math.PI,wanted:null,units:Array.from({length:n},(_,i)=>({i,x:x+((i%5)-2)*8,y:y+(Math.floor(i/5)-1)*8,z:N[node][2],hp:i===0?CFG.health.officer:CFG.health.soldier,cd:i*.04,angle:team==='blue'?0:Math.PI,disorder:0})),ai:'',actionUntil:0,acted:false});}),nextAI:0,log:[],projectiles:[],fx:[],failed:false,shock:false,fallBack:false,terrainVersion:0};
 if(Town){Town.init(s);Siege.init(s,M);}
 for(const c of s.craft)c.enabled=c.id==='ram'||c.id==='ladder'||c.id==='tower';
 // A standing inner line gives retreating defenders somewhere real to regroup.
 if(s.scenario==='defense'){
  const source=s.squads.find(v=>v.id==='redgate'),[x,y,z]=N.inner;
  const n=global.SiegeShortKings?8:18;
  const ward={...source,id:'innerward',name:'Inner Ward',x,y,z,node:'inner',n,orders:[],path:[],units:Array.from({length:n},(_,i)=>({i,x,y,z,hp:i===0?CFG.health.officer:CFG.health.soldier,cd:i*.04,angle:Math.PI,disorder:0}))};
  s.squads.push(ward);F.set(s,ward,'guard');place(s,ward);
  const q=id=>s.squads.find(v=>v.id===id);
  const south=q('redsouth');south.y=GEO?N.swall[1]:474;south.face=Math.PI/2;south.wanted=Math.PI/2;
  for(const [id,drill] of [['redsouth','guard'],['redgate','pike'],['chief','guard']]){F.set(s,q(id),drill);place(s,q(id));}
 }
 global.FieldHeroes?.assign(s,'siege');
 global.SiegeShortKings?.bind(s);
 if(GEO)for(const q of s.squads)place(s,q);
 return s;
}
function route(s,from,to,q,ignoreClosed=false){
 if(!N[from]||!N[to]||from===to)return [];
 const open=new Set(Object.keys(N)),cost={[from]:0},via={};
 while(open.size){let best=null;for(const x of open)if(cost[x]!=null&&(!best||cost[x]<cost[best]))best=x;
 if(best===null)break;open.delete(best);if(best===to){const out=[];while(via[best]){out.unshift({key:best,kind:via[best][1]});best=via[best][0];}return out;}
 for(const [a,b,k] of (s.foundation?[...edges,...M.foundation.edges]:edges)){const t=a===best?b:b===best?a:null;if(!open.has(t))continue;
 if(!s.foundation&&[best,t].some(key=>key==='breachField'||key==='breachCourt'))continue;
 if(k==='breach'&&(!s.foundation||!ignoreClosed&&s.gates.breach>0||q.role==='cavalry'))continue;
 if(s.foundation&&Ground?.blocksMove(s,q,p(best),p(t))&&!q.clearingPath)continue;
 if(!ignoreClosed&&(k==='outer'||k==='inner'||k==='innerFoot')&&shut(s,q,k==='innerFoot'?'inner':k))continue;
 if(k==='ladder'||k==='tower'){if(q.team==='red'||q.role==='cavalry'||!(ignoreClosed?status(s,k).enabled:global.StoneCraft.routeReady(status(s,k))))continue;}
 if(q.role==='cavalry'&&(N[t][2]||k==='foot'||k==='innerFoot'))continue;
 const d=cost[best]+dist(p(best),p(t))+(k==='ladder'?145:k==='tower'?52:0);
 if(cost[t]==null||d<cost[t]){cost[t]=d;via[t]=[best,k];}
 }}
 return [];
}
function engineWhy(c){
 const name=c.id==='tower'?'siege tower':'ladders';
 if(!c.enabled)return name+' not deployed';
 if(c.status==='repelled')return name+' pushed off the wall';
 if(c.hp<=0||c.status==='destroyed')return name+' destroyed';
 return name+' not in place yet';
}
/** In a few words, what stands between a squad and a node. */
function why(s,q,key){
 if(q.role==='cavalry'&&N[key][2])return 'horses cannot climb';
 for(const {kind} of route(s,q.node,key,q,true)){
  if((kind==='outer'||kind==='inner'||kind==='innerFoot')&&shut(s,q,kind==='innerFoot'?'inner':kind))return (kind==='outer'?'outer':'inner')+' gate closed';
  if((kind==='ladder'||kind==='tower')&&!global.StoneCraft.routeReady(status(s,kind)))return engineWhy(status(s,kind));
 }
 return GEO&&q.role==='cavalry'?'horses need the river road':'no way through';
}
function goto(s,q,key){if(q.travel)return;const sig=q.node+'-'+key+'-'+(s.terrainVersion||0)+'-'+s.gates.outer+'-'+s.gates.inner+'-'+s.craft.map(c=>global.StoneCraft.routeReady(c)).join('');if(sig!==q.sig){q.sig=sig;q.path=route(s,q.node,key,q);q.why=q.path.length?null:why(s,q,key);}}
function move(q,x,y,dt,speed,s){const d=Math.hypot(q.x-x,q.y-y);if(d>.01){const step=Math.min(d,dt*speed);let ux=(x-q.x)/d,uy=(y-q.y)/d;
 if(Flow&&s&&q.z===0&&!q.travel&&!q.narrowHop&&current(q)?.type!=='CREW'&&room(q.x,q.y,0)===room(x,y,0)&&d>7&&GEO.obstructed(s,q,q.x+ux*7,q.y+uy*7)){
  const a=Flow.steer(s,q,q.x,q.y,x,y);if(a){ux=a.x;uy=a.y;}
 }
 const nx=q.x+ux*step,ny=q.y+uy*step;
 if(s?.foundation&&!q.clearingPath&&Ground?.blocksMove(s,q,q,{x:nx,y:ny})){q.blocked=true;q.why='Barricade blocks this lane';return false;}
 if(GEO&&q.z===0&&s)GEO.step(s,q,q,nx,ny);else{q.x=nx;q.y=ny;}}return d<3;}
function nearest(keys,x,y){return keys.reduce((a,b)=>Math.hypot(N[a][0]-x,N[a][1]-y)<Math.hypot(N[b][0]-x,N[b][1]-y)?a:b);}
function moveOrder(x,y){
 const R=M.clickRegions;
 const keys=M.clickNodes[GEO?M.roomKey(x,y):x<R.westX?'west':x<R.wallX?'wall':x>R.keep.x&&y>R.keep.y[0]&&y<R.keep.y[1]?'keep':'court'];
 const key=nearest(keys,x,y);
 return {type:'move',key,x:key==='field'?clamp(x,...M.fieldMove.x):undefined,y:key==='field'?clamp(y,...M.fieldMove.y):undefined};
}
/* Orders are plain data: {type, params, trigger, status}. A squad's orders run first in, first out;
 * orders[0] is the current one. The player and the enemy commander both go through issueOrder.
 * Types: MOVE {key,x,y,facing}, ATTACK {target}, HOLD {facing}, HALT, WAIT {seconds},
 * CHANGE_FORMATION {name}, ATTACK_MOVE {key,x,y}, GUARD {friend} or {key,x,y}, RETREAT {key,x,y}, SECURE {target,key}, ASSAULT_GATE {target,key}, CROSS {engine,key},
 * CREW {target}, and FLEE {key} for a broken squad. */
const current=q=>q.orders[0]||null;
const make=(type,params={})=>({type,params:Object.fromEntries(Object.entries(params).filter(([,v])=>v!==undefined)),trigger:null,status:'pending'});
const ready=(s,q)=>q&&!q.rout&&q.morale>=CFG.morale.breaks&&count(q)>0;
/** Forgets what the squad was doing, so the order at the head starts clean. */
function reset(q){q.sig=null;q.path=[];q.blocked=false;q.touched=null;q.engaging=null;if(q.will)q.will.post=null;}
/** Starts the order at the head. A formation change takes no time, so the one behind it follows at once. */
function activate(s,q){
 let o;
 while((o=current(q))){
  reset(q);o.status='active';
  if(o.type==='RETREAT')q.coveredUntil=s.time+CFG.orders.retreatCover;
  if(o.type==='HOLD')o.base=o.params.facing??q.face;
  if(o.type!=='CHANGE_FORMATION')return;
  F.set(s,q,o.params.name);o.status='done';
  if(q.orders.length===1)return;
  q.orders.shift();
 }
}
/** Gives a squad an order, in place of its queue or behind it. Returns false when refused.
 * During deployment orders can only be planned: they are carried out when the battle begins. */
function issueOrder(s,q,order,append=false){
 if(!q||!order||s.mode==='ended')return false;
 if(order.type==='CHANGE_FORMATION'){
  if(!ready(s,q)||!F.eligible(q,order.params.name))return false;
  // An immediate change of formation leaves the other orders running.
  if(!append){const changed=q.formation!==order.params.name;const ok=F.set(s,q,order.params.name);if(ok&&changed&&s.mode==='deploy')place(s,q);return ok;}
 }
 if(!ready(s,q))return false;
 if(Town&&q.inBuilding&&['MOVE','ATTACK_MOVE','FLEE','RETREAT','ATTACK','GUARD','SECURE','CROSS','CREW'].includes(order.type))Town.leave(s,q,m=>say(s,m));
 if(order.type==='HALT'){Will.interrupt(q,order,append);q.orders=[];reset(q);return true;}
 if(s.mode==='deploy'&&!append)return false;
 const entry=make(order.type,{...order.params});
 if(!append){Will.interrupt(q,order,append);q.orders=[entry];activate(s,q);return true;}
 // A finished order makes way for the new one.
 const head=current(q),finished=head&&head.status==='done';
 if(q.orders.length-(finished?1:0)>CFG.orders.queueLimit)return false;
 if(finished)q.orders.shift();
 q.orders.push(entry);
 if(s.mode==='battle'&&q.orders.length===1)activate(s,q);
 return true;
}
function moveParams(x,y,facing,pace){
 const R=M.clickRegions;
 const keys=M.clickNodes[GEO?M.roomKey(x,y):x<R.westX?'west':x<R.wallX?'wall':x>R.keep.x&&y>R.keep.y[0]&&y<R.keep.y[1]?'keep':'court'];
 const key=nearest(keys,x,y);
 return {key,x:key==='field'?clamp(x,...M.fieldMove.x):undefined,y:key==='field'?clamp(y,...M.fieldMove.y):undefined,facing,pace};
}
/** Stops a squad where it is. A crossing already under way is finished first. */
function hold(s,q,facing){
 if(s.mode!=='battle')return false;
 return issueOrder(s,q,make('HOLD',facing==null?{}:{facing}));
}
/** Stops a squad and turns it to an angle. */
function turn(s,q,angle){return Number.isFinite(angle)&&hold(s,q,angle);}
/** Stops a squad and forgets everything it was told. */
function halt(s,q){return issueOrder(s,q,make('HALT'));}
/** Stands for a time before the next order. Always joins the back of the queue. */
function wait(s,q,seconds=CFG.orders.waitSeconds){
 return seconds>0&&issueOrder(s,q,make('WAIT',{seconds}),true);
}
/** Adds a move or an attack to carry out after what the squad is already doing. */
function queue(s,q,{x,y,target,face,pace}){
 if(!mine(s,q))return false;
 if(target){
  const e=s.squads.find(v=>v.id===target&&v.team!==q.team);
  if(!e||!count(e))return false;
  return issueOrder(s,q,make('ATTACK',{target}),true);
 }
 return issueOrder(s,q,make('MOVE',moveParams(x,y,face,pace)),true);
}
/** A click on the ground: placement during deployment, a march in battle. */
function place(s,q){let i=0;const living=count(q);
 for(const u of q.units){if(u.hp<=0)continue;
 const raw=i++,rank=q.king?.hp>0&&global.SiegeShortKings?.open(s,q,q)?global.GateWardInitiative.protectedRank(q,raw,living):raw;
 const loc=slot(s,q,rank);
 if(GEO&&q.z===0&&GEO.obstructed(s,q,loc.x,loc.y)){
  for(let k=.92;k>=0;k-=.08){const x=q.x+(loc.x-q.x)*k,y=q.y+(loc.y-q.y)*k;
   if(!GEO.obstructed(s,q,x,y)){loc.x=x;loc.y=y;break;}}
 }u.x=loc.x;u.y=loc.y;u.z=q.z;u.angle=slotFace(s,q,rank);}}
function groundOrder(s,q,x,y,face,pace){
 if(!mine(s,q))return false;
 if(s.mode==='deploy'){
  if(q.team==='blue'){
   if(x>M.deploy.maxX)return false;q.x=clamp(x,...M.deploy.x);q.y=clamp(y,...M.deploy.y);q.node='field';q.z=0;
  }else if(GEO){
   const region=M.roomKey(x,y);if(region==='west'||region==='court'&&GEO.obstructed(s,q,x,y))return false;
   if(region==='wall'&&q.role==='cavalry')return false;
   const key=nearest(M.clickNodes[region],x,y);
   if(s.foundation&&N[key][2]===1&&q.z!==1&&count(q)>(Cross?.wallStatus?.(s,q.team)?.available??Infinity)){
    say(s,'Not enough room on the wall walk for that squad. Keep it below the stairs as relief.');return false;
   }
   q.node=key;q.z=N[key][2];q.x=N[key][0];q.y=N[key][1];
  }else{
   if(x<426||x>807||y<158||y>539)return false;
   if(x<454){
    if(q.role==='cavalry')return false;
    q.node=nearest(['nwall','mwall','swall'],x,y);q.x=440;q.y=clamp(y,166,529);q.z=1;
   }else{
    const key=nearest(['hold','yard','courtN','courtS','ig','nd','sd'],x,y);
    q.node=key;q.x=Math.max(466,x);q.y=y;q.z=0;
   }
  }
  if(face!=null)q.face=face;place(s,q);return true;
 }
 return issueOrder(s,q,make('MOVE',moveParams(x,y,face,pace)));
}
/** Advances to a point, fighting any enemy met on the way. */
function attackMove(s,q,{x,y,append,pace}){
 if(!mine(s,q))return false;
 return issueOrder(s,q,make('ATTACK_MOVE',moveParams(x,y,undefined,pace)),append||s.mode==='deploy');
}
/** Protects a friendly squad, or a point. */
function guard(s,q,{friend,x,y,append,reinforce}){
 if(!mine(s,q))return false;
 if(friend&&!s.squads.some(v=>v.id===friend&&v.team===q.team&&v!==q&&count(v)))return false;
 return issueOrder(s,q,make('GUARD',friend?{friend,...(reinforce?{reinforce:true}:{})}:moveParams(x,y)),append||s.mode==='deploy');
}
/** Breaks off and makes for the edge of the staging field. */
function retreat(s,q,{append,x,y}={}){
 if(!mine(s,q))return false;
 const goal=Motion&&Number.isFinite(x)&&Number.isFinite(y)?moveParams(x,y):q.team==='red'?{key:q.z===1?(q.y<350?'nd':'sd'):'ig'}:
  {key:'field',x:Motion?clamp(Math.min(q.x-42,M.deploy.maxX-CFG.orders.retreatDepth),...M.fieldMove.x):M.deploy.maxX-CFG.orders.retreatDepth,y:clamp(q.y,...M.fieldMove.y)};
 return issueOrder(s,q,make('RETREAT',goal),append||s.mode==='deploy');
}
/** Takes one order out of a squad's queue. */
function removeOrder(s,q,index){
 if(!mine(s,q)||s.mode==='ended'||q.rout||!q.orders[index])return false;
 q.orders.splice(index,1);
 if(index===0){reset(q);if(s.mode==='battle')activate(s,q);}
 return true;
}
/** Moves the point an order leads to. Orders aimed at a squad or an engine cannot be moved. */
function editOrder(s,q,index,x,y){
 const o=mine(s,q)&&!q.rout&&s.mode!=='ended'?q.orders[index]:null;
 if(!o||!['MOVE','ATTACK_MOVE','GUARD','RETREAT'].includes(o.type)||o.params.friend)return false;
 o.params=make(o.type,moveParams(x,y,o.params.facing,o.params.pace)).params;
 if(index===0){reset(q);o.status=s.mode==='battle'?'active':'pending';}
 return true;
}
/** Where a march to a clicked point would end. */
const landing=(x,y)=>spot(moveParams(x,y));
/** How fast a squad marches. */
function pace(q){return (global.CampaignTerrain?.pace(q)??1)*(q.fieldUrgency??1)*CFG.move.speed[q.role]*F.get(q.formation).pace*(q.brokenFormation?.83:1)*(q.scout?1.15:1);}
/** The ground a squad's ranks cover, for showing where it will stand. */
function footprint(q){
 return F.footprint(q,count(q));
}
function ramCrewCheck(s,q){
 const ram=status(s,'ram');
 if(player(s)!=='blue')return 'The ram belongs to the attackers.';
 if(!ram?.enabled)return 'The ram is not in this loadout.';
 if(s.gates.outer<=0||ram.status==='spent')return 'The outer gate is already open.';
 if(ram.hp<=0||ram.status==='destroyed')return 'The ram has been destroyed.';
 if(!q||q.team!==player(s)||!['swords','spears'].includes(q.role))return 'Choose swords or spears for the ram crew.';
 if(!ready(s,q)||q.morale<=CFG.craft.crewBreaks||count(q)<CFG.craft.minCrew)return 'The crew needs at least three steady soldiers.';
 if(q.z!==0||q.travel||q.inBuilding||q.x>M.openings[0].x0)return 'The crew must be on the ground outside the castle.';
 return null;
}
function ramCrew(s,q){
 if(s.mode!=='battle')return false;
 const reason=ramCrewCheck(s,q);
 if(reason){say(s,reason);return false;}
 const ram=status(s,'ram');
 if(ram.crew===q.id&&current(q)?.params.target==='ram')return true;
 if(!command(s,q,'ram'))return false;
 Plans?.cancelSquad(s,q.id,planAdapter,'assigned to the ram');
 Will.interrupt(q,{type:'CREW'},false);
 say(s,q.name+' assigned to the ram. It will advance as soon as the crew reaches it.');
 return true;
}
/** An order to a named thing: a siege engine, an enemy squad or an objective. */
function command(s,q,id,asAI=false){
 if(!(asAI?q&&q.team==='blue':mine(s,q))||s.mode!=='battle'||!ready(s,q))return false;
 const c=status(s,id);
 if(c){
  if(q.team!=='blue'||!c.enabled)return false;
  if(global.StoneCraft.routeReady(c)&&id!=='ram'){
   if(q.role==='cavalry'){say(s,'Mounted troops can only enter through the gates.');return false;}
   return issueOrder(s,q,make('CROSS',{engine:id,key:id==='ladder'?'nwall':'swall'}));
  }
  if(id==='ram'&&s.gates.outer===0)return issueOrder(s,q,make('SECURE',{target:'gatehouse',key:'hold'}));
  const ok=global.StoneCraft.assign(s,q,id);
  if(!ok)say(s,'Choose swords or spears to crew available siege craft.');else reset(q);
  return ok;
 }
 const target=s.squads.find(v=>v.id===id&&v.team!==q.team);
 if(target&&count(target)&&!target.inBuilding&&(!GEO||asAI||GEO.visible(s,target)))return issueOrder(s,q,make('ATTACK',{target:id}));
 const key=nodes[id]||id;if(!N[key])return false;
 return issueOrder(s,q,make(id==='inner'?'ASSAULT_GATE':'SECURE',{target:id,key}));
}
/** Geometry plus an ordinary path check; both are read-only so the mouse preview can use them. */
function layerPreview(s,slots,anchor,team='blue'){
 const plan=L.preview(s,slots,anchor,{team});
 if(!plan.ok)return plan;
 for(const pos of plan.positions){
  const q=s.squads.find(v=>v.id===pos.id);
  if(!ready(s,q)||!N[pos.key]||s.mode==='battle'&&q.node!==pos.key&&!route(s,q.node,pos.key,q).length)
   return {...plan,ok:false,reason:q.name+' has no open route to that position.'};
 }
 return plan;
}
/** Commits all slots or none. Slot geometry is the same for the player and rivals. */
function applyLayer(s,slots,anchor,team='blue'){
 if(s.mode!=='deploy'&&s.mode!=='battle')return false;
 const plan=layerPreview(s,slots,anchor,team);
 if(!plan.ok){if(team==='blue')say(s,plan.reason||'That line will not fit here.');return false;}
 const members=plan.positions.map(pos=>({pos,q:s.squads.find(v=>v.id===pos.id)}));
 const shared=Math.min(...members.map(({q})=>pace(q)));
 const placements=members.map(({pos,q})=>{
  if(s.mode==='deploy'){
   q.x=pos.x;q.y=pos.y;q.node=pos.key;q.z=0;q.face=pos.face;q.wanted=pos.face;q.orders=[];reset(q);place(s,q);
  }else{
   issueOrder(s,q,make('MOVE',{key:pos.key,x:pos.x,y:pos.y,facing:pos.face,pace:shared}));
   issueOrder(s,q,make('HOLD',{facing:pos.face}),true);
  }
  return {...pos};
 });
 const prev=s.layerPlans?.[team];
 if(prev)for(const q of s.squads)if(q.team===team&&q.layerTag)delete q.layerTag;
 (s.layerPlans??={})[team]={placements,reserve:placements.find(p=>p.slot==='reserve')?.id||null,released:false};
 for(const pos of placements){const q=s.squads.find(v=>v.id===pos.id);q.layerTag=pos.slot;}
 say(s,team==='blue'?'Battle line placed. The reserve holds its slot until released.':'The castellan forms a second line in the courtyard.');
 return true;
}
function commitReserve(s,id,target,team='blue'){
 const plan=s.layerPlans?.[team];
 if(s.mode!=='battle'||!plan||plan.released||plan.reserve!==id)return false;
 const reserve=s.squads.find(q=>q.id===id&&q.team===team);
 const front=plan.placements.filter(p=>p.slot.startsWith('front')).map(p=>s.squads.find(q=>q.id===p.id&&q.team===team)).filter(q=>ready(s,q));
 const to=target?front.find(q=>q.id===target):front[0];
 if(!ready(s,reserve)||!to||reserve===to||reserve.travel||current(reserve)?.type==='CREW')return false;
 if(!issueOrder(s,reserve,make('GUARD',{friend:to.id,reinforce:true})))return false;
 plan.released=true;reserve.layerTag='committed';
 say(s,reserve.name+' released to support '+to.name+'.');
 return true;
}
function formation(s,q,name,append){return issueOrder(s,q,make('CHANGE_FORMATION',{name}),append);}
function active(s,q){if(!q||s.mode!=='battle'||s.time<q.actionUntil||!count(q))return false;
 if(q.role==='archers'&&s.shortKingsSiege&&global.SiegeShortKings)return global.SiegeShortKings.command(s,q,'archer-volley');
 if(q.role==='archers'){if(q.ammo<CFG.ability.volley.minAmmo){say(s,'Not enough arrows for a volley.');return false;}q.volleyUntil=s.time+CFG.ability.volley.lasts;q.actionUntil=s.time+CFG.ability.volley.again;}
 else if(q.role==='cavalry'){q.chargeUntil=s.time+CFG.ability.charge.lasts;q.actionUntil=s.time+CFG.ability.charge.again;}
 else{if(q.formation!=='pike'&&q.formation!=='square'&&q.formation!=='testudo')F.set(s,q,'guard');q.braceUntil=s.time+CFG.ability.brace.lasts;q.actionUntil=s.time+CFG.ability.brace.again;}
 return true;
}
function combatStyle(s,q,id){
 return global.RiverCombatDock?.command(s,q,id,{say,shove:shieldPush,
  archer:(s,q,id)=>global.SiegeShortKings?.command(s,q,id)??false,
  brace:(s,q)=>{if(!F.set(s,q,'pike'))return false;q.braceUntil=s.time+CFG.ability.brace.lasts;q.actionUntil=s.time+CFG.ability.brace.again;return true;},
  charge:(s,q)=>{if(!canHorseCharge(q)){say(s,'The cavalry needs a clear road to build speed.');return false;}F.set(s,q,'wedge');return active(s,q);}
 })??false;
}
function shieldPush(s,q){
 if(!q||q.team!==player(s)||q.role!=='swords'||s.mode!=='battle'||q.rout||q.travel||q.z!==0||q.inBuilding||
    q.brokenFormation||q.morale<30||s.time<(q.nextShieldPush??0))return false;
 const enemy=s.squads.filter(v=>v.team!==q.team&&!v.z&&!v.travel&&!v.inBuilding&&!v.rout&&count(v)&&dist(v,q)<66);
 const pairs=[];
 for(const a of q.units){
  if(a.hp<=0||a.fall||a.longSword||a.frontRank===false||a.disorder>s.time)continue;
  for(const v of enemy)for(const b of v.units){
   if(b.hp<=0||b.fall||b.z!==a.z||b.shovedUntil>s.time)continue;
   const d=dist(a,b);if(d<.5||d>12.5||!inArc(q.face,a,b)||!inArc(a.angle,a,b)||!canReach(s,a,b,false))continue;
   pairs.push({a,b,v,d});
  }
 }
 if(!pairs.length){say(s,q.name+': Shield Push needs a rival just in front of the shield line.');return false;}
 const used=new Set(),victims=new Set();let shoved=0,checked=0;
 pairs.sort((x,y)=>x.d-y.d||x.a.i-y.a.i||x.b.i-y.b.i);
 for(const {a,b,v,d} of pairs){
  if(used.size>=4||used.has(a)||victims.has(b))continue;
  used.add(a);victims.add(b);
  const fi=Math.atan2(b.y-a.y,b.x-a.x);
  a.bashAt=s.time;a.bashFacing=fi;a.cd=Math.max(a.cd,.43);
  const facing=inArc(b.angle,b,a)&&!v.brokenFormation;
  if(v.role==='cavalry'||facing&&F.brace(s,v,true)){checked++;continue;}
  const force=facing&&v.formation==='guard'&&F.settled(s,v)?2.1:6.2;
  b.shovedUntil=s.time+.30;b.shove={x:Math.cos(fi)*force,y:Math.sin(fi)*force,end:b.shovedUntil};
  b.disorder=Math.max(b.disorder??0,s.time+.43);b.cd=Math.max(b.cd,.46);shoved++;
 }
 q.nextShieldPush=s.time+7;
 say(s,q.name+(shoved?' pushes back '+shoved+' rival'+(shoved===1?'':'s')+'.':' pushes, but the opposing line stands firm.')+(shoved&&checked?' Some defenders stand firm.':''));
 return true;
}
function resolveShieldPush(s,dt,q,u){
 const a=u.shove;if(!a)return;
 if(s.time<=a.end+1e-8&&u.hp>0&&!u.z&&!u.fall){
  const k=Math.min(1,dt/.30),x=u.x+a.x*k,y=u.y+a.y*k;
  if(!s.foundation||!Ground?.blocksMove(s,q,u,{x,y}))GEO.step(s,q,u,x,y);
 }else delete u.shove;
}
function prepareDrill(s){
 if(s.commandPost?.mode!=='academy')return;
 s.gates.outer=0;s.terrainVersion++;
 const q=s.squads.find(v=>v.id==='chief'&&v.team!==player(s));
 if(q&&player(s)==='blue'){
  const node=s.drillVariant?'courtS':'hold',at=p(node);
  Object.assign(q,{x:at.x,y:at.y,z:at.z,node});place(s,q);
 }
}
function execute(s){if(s.mode!=='deploy')return false;if(s.scenario!=='defense'&&!s.craft.some(c=>c.enabled))return false;s.mode='battle';prepareDrill(s);for(const q of s.squads){
 if(s.scenario==='defense'&&q.team==='red'&&!q.orders.length&&['rednorth','redsouth','redgate','innerward'].includes(q.id))q.orders=[make('HOLD',{facing:q.face})];
 activate(s,q);
 }say(s,s.scenario==='defense'?'Scouts report an approaching army. Read the approaches and place your reserves.':'Assault begun. Select infantry, then click a siege engine.');return true;}
function inside(q){return q.z===0&&q.x>M.courtyard.x[0]&&q.x<M.courtyard.x[1];}
const BPressure=(s,q)=>Clash.meter(s,q)?.pressure||0;
const defensiveAPI={
 count,clash:Clash.meter,say,formation,
 visible:(s,q,e)=>dist(q,e)<196&&canReach(s,q,e,q.role==='archers'||q.z===1),
 ready:(s,q)=>ready(s,q)&&!q.travel,
 send:(s,q,o)=>issueOrder(s,q,o)
};
const attackAPI={count,say,active,visible:(s,q,e)=>dist(q,e)<190&&canReach(s,q,e,q.role==='archers')&&(!s.foundation||canObserve(s,'blue',e.x,e.y,e)),
 command:(s,q,id)=>command(s,q,id,true),send:(s,q,o)=>issueOrder(s,q,o),formation};
function defenseView(s){
 const d=Defense.view(s,defensiveAPI);
 return {...d,attackPhase:s.scenario==='defense'?(s.attackAI?.label||'Approaching'):null,clock:s.scenario==='defense'?Math.max(0,(s.defenseDeadline??HOLD_TIME)-s.time):null};
}
function rallyCue(s,q){
 const ok=Clash.rally(s,q);
 if(ok)for(const u of q.units)if(u.hp>0)visual(u,'rally',s.time);
 return ok;
}
function defenseOrder(s,o){
 if(s.playerTeam!=='red')return false;
 return Defense.order(s,o,defensiveAPI,{automated:false});
}
function loseCastellan(s){
 const boss=s.squads.find(q=>q.id==='chief');
 if(boss&&!boss.units[0].hp&&!s.shock){s.shock=true;for(const d of s.squads.filter(q=>q.team==='red'))d.morale=Math.max(0,d.morale-CFG.morale.castellanFallen);say(s,'The castellan has fallen. The defense loses coordination.');}
}
function decide(s){
 if(s.time<s.nextAI)return;s.nextAI=s.time+CFG.ai.thinks;
 const blues=s.squads.filter(q=>q.team==='blue'&&count(q)&&q.morale>=CFG.morale.breaks);
 const boss=s.squads.find(q=>q.id==='chief');
 loseCastellan(s);
 const near=(x,y,r,z)=>blues.filter(q=>(z==null||q.z===z)&&Math.hypot(q.x-x,q.y-y)<r).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
 const north=status(s,'ladder'),south=status(s,'tower'),ram=status(s,'ram');
 const W=M.watch,northThreat=near(...W.north.wall)||near(...W.north.foot),southThreat=near(...W.south.wall)||near(...W.south.foot);
 const hold=near(...W.gate),deep=blues.find(q=>inside(q)&&q.x>M.courtyard.deepX);
 if(!s.fallBack&&(s.gatehouse>=1&&(deep||blues.filter(inside).length>=2)||s.gates.inner<=0)){s.fallBack=true;say(s,'The defenders fall back toward the keep.');}
 // The rival uses the same layer orders, only after observing an attacker already in the courtyard.
 const redGate=s.squads.find(q=>q.id==='redgate'),redBows=s.squads.find(q=>q.id==='redbow');
 const visibleCourt=blues.filter(q=>inside(q)&&q.x>465&&[redGate,redBows,boss].some(d=>ready(s,d)&&d.z===q.z&&dist(d,q)<128&&canReach(s,d,q,true)));
 const wallThreat=northThreat?.z===1||southThreat?.z===1;
 let line=s.layerPlans?.red;
 if(!line&&!s.fallBack&&!s.shock&&!wallThreat&&s.gates.outer<=0&&visibleCourt.length&&[redGate,redBows,boss].every(q=>ready(s,q)&&q.z===0)){
  applyLayer(s,{'front-left':redGate.id,support:redBows.id,reserve:boss.id},M.layerAnchor||{x:606,y:365,face:Math.PI},'red');
  line=s.layerPlans?.red;
 }
 if(line&&!line.ended){
  if(s.fallBack||s.shock||wallThreat||!ready(s,redGate)){line.ended=true;}
  else if(visibleCourt.length>=2||BPressure(s,redGate)>.5)commitReserve(s,line.reserve,redGate.id,'red');
 }
 for(const q of s.squads.filter(q=>q.team==='red'&&q.morale>=CFG.morale.breaks&&count(q))){
 if(global.RiverManeuvers?.busy(s,q)||q.regroup||q.pursuit||q.defenseAssignment?.until>s.time||q.townUntil>s.time||q.inBuilding)continue;
 if(line&&!line.ended&&line.placements.some(p=>p.id===q.id)){
  const threatened=visibleCourt.filter(v=>dist(q,v)<128).sort((a,b)=>dist(q,a)-dist(q,b))[0];
  const front=q.layerTag?.startsWith('front');
  const drill=R.select(s,q,{key:q.node,ai:'Hold courtyard line',seen:threatened,distance:threatened?dist(q,threatened):Infinity,postDistance:0});
  if(drill&&drill!==q.formation&&F.eligible(q,drill))formation(s,q,drill,false);
  if(q.brokenFormation&&q.morale>=CFG.morale.breaks)rallyCue(s,q);
  q.ai=q.layerTag==='reserve'?'Hold courtyard reserve':q.layerTag==='committed'?'Reinforce courtyard front':front?'Hold courtyard front':'Support courtyard front';
  continue;
 }
 let key=q.node,t=null,ai='';
 if(s.fallBack&&!s.shock){
  key='keep';t=near(...W.keep);ai='Fall back to keep';
 }else if(q.wallReserveFor){
  const north=q.wallReserveFor==='rednorth', wall=north?'nwall':'swall', stairs=north?'nd':'sd';
  const holder=s.squads.find(a=>a.id===q.wallReserveFor), threat=north?northThreat:southThreat;
  const room=Cross?.wallStatus?.(s,'red');
  const local=threat?.z===1&&canObserve(s,'red',threat.x,threat.y,threat);
  const steps=q.travel?.kind==='stair'&&q.travel.to===(north?'ns':'ss');
  const weak=!holder||holder.z!==1||count(holder)<=2||holder.brokenFormation;
  const relieve=q.z===1||steps||local&&weak&&room?.available>=Math.min(2,count(q));
  key=relieve?wall:stairs;t=relieve&&local?threat:null;ai=relieve?'Relieve the wall line':'Hold below the wall';
 }else if(q.id==='rednorth'){key='nwall';t=northThreat?.z===1?northThreat:null;ai='Hold north battlement';}
 else if(q.id==='redsouth'){key='swall';t=southThreat?.z===1?southThreat:null;ai='Hold south battlement';}
 else if(q.id==='redgate'){key=s.gates.outer<=0?'hold':'yard';t=s.gates.outer<=0?hold:null;ai='Defend the gatehouse';}
 else if(q.id==='redbow'){key=deep?'courtS':'courtN';ai='Overwatch';}
 else {
  const gateScore=(ram?.crew?2:0)+(s.gates.outer<=0?4:0)+(hold&&inside(hold)?3:0);
  const nScore=(northThreat?2:0)+(north?.crew?1:0)+(northThreat?.z===1?4:0);
  const sScore=(southThreat?2:0)+(south?.crew?1:0)+(southThreat?.z===1?4:0);
  if(!s.shock){key=gateScore>=Math.max(nScore,sScore)&&gateScore?'hold':sScore>nScore?'swall':nScore?'nwall':'yard';t=key==='hold'&&s.gates.outer<=0?hold:key==='swall'&&southThreat?.z===1?southThreat:key==='nwall'&&northThreat?.z===1?northThreat:null;ai=key==='hold'?'Reinforce gatehouse':key==='nwall'?'Reinforce north wall':key==='swall'?'Reinforce south wall':'Hold reserve';}
 }
 const seen=blues.filter(b=>b.z===q.z&&dist(q,b)<CFG.ai.notice).sort((a,b)=>dist(q,a)-dist(q,b))[0];
 const clear=seen&&canReach(s,q,seen,true)?seen:null;
 const pos=N[key], postDistance=pos?Math.hypot(q.x-pos[0],q.y-pos[1]):0;
 const drill=R.select(s,q,{key,ai,seen:clear,distance:clear?dist(q,clear):Infinity,postDistance});
 if(drill&&drill!==q.formation&&F.eligible(q,drill)){
  formation(s,q,drill,false);
  if(q.id==='chief')say(s,q.name+' forms '+F.get(drill).name+'.');
 }
 if(q.brokenFormation&&q.morale>=CFG.morale.breaks)rallyCue(s,q);
 const next=t&&t.z===q.z&&dist(q,t)<CFG.ai.engage?make('ATTACK',{target:t.id}):make('MOVE',{key,facing:seen?Math.atan2(seen.y-q.y,seen.x-q.x):undefined});
 const now=current(q);
 // The same intention is refreshed, not given again.
 if(now&&now.type===next.type&&now.params.target===next.params.target&&now.params.key===next.params.key)now.params=next.params;
 else issueOrder(s,q,next);
 if(ai&&q.id==='chief'&&q.ai!==ai&&ai!=='Hold reserve'&&ai!=='Fall back to keep')say(s,'Castellan: '+ai+'.');q.ai=ai;
 }
}
/** The nearest enemy squad within reach of a point, on the same level and not behind a wall. */
function nearbyFoe(s,q,at,radius){
 let best=null,near=radius;
 for(const e of s.squads){
  if(e.team===q.team||e.z!==q.z||e.morale<CFG.morale.breaks||!count(e))continue;
  const d=dist(at,e);if(d<near&&canReach(s,{x:at.x,y:at.y,z:q.z},e,false)){near=d;best=e;}
 }
 return best;
}
/** Where an order's point is: its own spot, or the node it names. */
const spot=g=>({x:g.x??N[g.key][0],y:g.y??N[g.key][1]});
function chase(q,e){
 q.engaging=e.id;
 if(q.node===e.node&&q.z===e.z||q.z===e.z&&q.z===0&&q.x<M.openFieldX&&e.x<M.openFieldX)return {key:q.node,x:e.x,y:e.y,foe:e};
 return {key:e.node,foe:e};
}
function reinforcePost(s,q,front){
 if(!front||!GEO||front.z!==0||q.z!==0||front.travel||front.inBuilding||q.travel||count(front)<1)return null;
 if(front.node!==q.node&&room(front.x,front.y,0)!==room(q.x,q.y,0))return {key:front.node};
 const peers=s.squads.filter(v=>v!==q&&v.team===q.team&&!v.rout&&count(v)&&current(v)?.params.reinforce&&current(v).params.friend===front.id);
 const rank=[q,...peers].sort((a,b)=>Number(a.role==='archers')-Number(b.role==='archers')||a.id.localeCompare(b.id)).indexOf(q);
 const angle=Number.isFinite(front.face)?front.face:0,fx=Math.cos(angle),fy=Math.sin(angle);
 // One relief line, then staggered supports. No teleporting men into the front.
 const relief=rank===0&&q.role!=='archers'&&(front.brokenFormation||front.rout||current(front)?.type==='RETREAT');
 const depth=relief?-14:(q.role==='archers'?51:37)+Math.floor(rank/3)*20;
 const side=rank===0?0:(rank%2?1:-1)*(q.role==='cavalry'?39:30);
 for(const off of [side,side+(side<0?-15:15),side+(side<0?15:-15)]){
  const t={x:front.x-fx*depth-fy*off,y:front.y-fy*depth+fx*off,z:0};
  if(room(t.x,t.y,0)!==room(front.x,front.y,0)||GEO.obstructed(s,q,t.x,t.y))continue;
  if(s.foundation&&Ground?.blocksMove(s,q,q,t))continue;
  if(s.squads.some(v=>v!==front&&v!==q&&v.team===q.team&&!v.z&&!v.rout&&count(v)&&dist(t,v)<19))continue;
  const key=GEO.reach(s,q,t,false)?q.node:moveParams(t.x,t.y).key;
  return {key,x:t.x,y:t.y,relief,facing:angle};
 }
 return {key:q.node,x:q.x,y:q.y,waiting:true,facing:angle};
}
function desired(s,q){
 if(Town&&q.inBuilding){if(q.morale<CFG.morale.breaks)Town.leave(s,q,m=>say(s,m),false);else return null;}
 if((q.swornGuard||global.CampaignDiscipline?.holdRout(s,q))&&count(q))q.morale=Math.max(CFG.morale.breaks,q.morale);
 if(q.morale<CFG.morale.breaks&&!q.rout){
  q.rout=true;Morale?.rout(s,q);say(s,q.name+' breaks!'+(q.orders.length?' Its orders are dropped.':''));
  q.orders=[make('FLEE',{key:M.flee[q.team].key})];activate(s,q);
 }
 const o=current(q);if(!o)return null;
 const g=o.params;
 if(Town&&o.type==='GARRISON'){
  const b=Town.at(s,g.id);
  if(!b?.hp||b.garrison){q.orders.shift();reset(q);return null;}
  if(q.node===b.node&&Town.enter(s,q,b.id,m=>say(s,m)))return null;
  return {key:b.node,x:b.door.x,y:b.door.y};
 }
 if(o.type==='MOVE'||o.type==='SECURE'||o.type==='ASSAULT_GATE'||o.type==='RETREAT')return {key:g.key,x:g.x,y:g.y};
 if(o.type==='ATTACK_MOVE'){
  const e=nearbyFoe(s,q,q,CFG.orders.engage);if(e)return chase(q,e);
  q.engaging=null;return {key:g.key,...spot(g)};
 }
 if(o.type==='GUARD'){
  const friend=g.friend&&s.squads.find(v=>v.id===g.friend);
  if(g.friend&&(!friend||!count(friend))){
   say(s,q.name+': nothing left to guard.');q.orders.shift();reset(q);activate(s,q);return null;
  }
  if(g.reinforce&&friend){
   const post=reinforcePost(s,q,friend);
   if(post){q.engaging=null;return post;}
  }
  const anchor=friend||spot(g),away=dist(q,anchor);
  const e=nearbyFoe(s,q,anchor,CFG.orders.guardChase);
  if(e&&away<=CFG.orders.guardChase)return chase(q,e);
  q.engaging=null;
  if(away<=CFG.orders.guardStay)return null;
  return {key:friend?friend.node:g.key,x:anchor.x,y:anchor.y};
 }
 if(o.type==='CREW'){const c=status(s,g.target);if(!c||c.crew!==q.id)return null;return {key:q.x<M.crewApproachX&&q.z===0?q.node:nodes[c.id],x:c.x-12,y:c.y};}
 if(o.type==='CROSS'){
  const c=status(s,g.engine),origin=nodes[g.engine];
  if(q.z===1)return {key:g.key};
  if(!global.StoneCraft.routeReady(c)){q.blocked=true;q.why=engineWhy(c);return null;}
  if(q.node!==origin)return {key:origin};
  return {key:g.key,forced:g.engine};
 }
 if(o.type==='ATTACK'){const e=s.squads.find(v=>v.id===g.target);
  if(!e||!count(e)){
   if(mine(s,q))say(s,q.name+': '+(e?e.name:'the target')+' is destroyed.');
   q.orders.shift();reset(q);activate(s,q);return null;
  }
  if(Motion&&q.role==='cavalry'&&e.rout&&q.z===0&&e.z===0&&room(q.x,q.y,0)===room(e.x,e.y,0)&&canReach(s,q,e,false)&&dist(q,e)<150)return {key:q.node,x:e.x,y:e.y,foe:e,pursuit:true};
  if(q.node===e.node&&q.z===e.z)return {key:e.node,x:e.x,y:e.y,foe:e};
  if(q.z===e.z&&q.z===0&&q.x<M.openFieldX&&e.x<M.openFieldX)return {key:q.node,x:e.x,y:e.y,foe:e};
  return {key:e.node,foe:e};
 }
 if(o.type==='FLEE')return global.FieldPursuit?.escape?.(s,q)??{key:g.key,x:M.flee[q.team].x,y:M.flee[q.team].y};
 return null;   // HOLD and WAIT stand still
}
// Whether the current order has nothing left to do, so a queued one may start.
function done(q){
 const o=current(q);if(!o)return false;
 const g=o.params;
 if(o.type==='HOLD'||o.status==='done')return true;
 if(o.type==='WAIT')return o.elapsed+1e-9>=g.seconds;
 if(o.type==='MOVE'||o.type==='SECURE'||o.type==='RETREAT')return q.node===g.key&&(g.x==null||Math.hypot(q.x-g.x,q.y-g.y)<CFG.orders.arrive);
 if(o.type==='ATTACK_MOVE')return !q.engaging&&q.node===g.key&&dist(q,spot(g))<CFG.orders.arrive;
 return o.type==='CROSS'&&q.z===1&&q.node===g.key;
}
/** Moves on to the next order when the current one is finished. A hold lasts until something follows it. */
function advance(s,q,dt){
 const o=current(q);if(!o||q.travel||q.rout)return;
 if(o.type==='WAIT'&&o.status==='active')o.elapsed=(o.elapsed||0)+dt;
 if(!done(q))return;
 if(q.orders.length>1){q.orders.shift();activate(s,q);}
 else if(o.type==='WAIT'){q.orders=[];reset(q);}
 else if(o.type!=='HOLD')o.status='done';
}
/** The engine behind a crossing is gone: those over stay over, the rest fall back to the foot. */
function cutCrossing(s,q){
 const t=q.travel,from=p(t.from),to=p(t.to),across=[],behind=[],ladder=t.kind==='ladder';
 let fell=0;
 q.units.filter(u=>u.hp>0).forEach((u,i)=>{
  if(u.z===to.z){across.push(u);return;}
  behind.push(u);
  if(Motion){
   const rule=CFG.climb[t.kind],ratio=clamp((t.elapsed-i*rule.gap)/rule.climb,0,1);
   const height=u.crossHeight??clamp(ratio/.63,0,1);
   const impact=Motion.fallImpact(height);
   if(impact){
    // Land on approach side, not inside or beyond the wall. The fall only
    // touches those on the lost crossing; the waiting line is unaffected.
    const target={x:from.x-4-(u.i%3)*4,y:from.y+(Math.floor(i/3)%5-2)*4};
    if(GEO.obstructed(s,q,target.x,target.y)){target.x=from.x;target.y=from.y;}
    u.fall={...impact,start:s.time,x0:u.x,y0:u.y,...target};fell++;
    u.weaponPose=null;u.vx=0;u.vy=0;
   }
  }else if(ladder&&t.elapsed>i*CFG.climb.ladder.gap)hit(s,q,u,CFG.climb.fallDamage);
  u.crossHeight=undefined;
 });
 const settle=(squad,end,node)=>Object.assign(squad,{travel:null,node,x:end.x,y:end.y,z:end.z,crossed:0,sig:null,path:[]});
 const lost=ladder?'The ladders are lost. ':'The siege tower is lost. ';
 if(fell)say(s,q.name+': '+fell+(fell===1?' soldier fell':' soldiers fell')+' from the crossing.');
 if(!behind.length){settle(q,to,t.to);return;}
 if(!across.length){settle(q,from,t.from);say(s,lost+q.name+' falls back.');return;}
 // The larger part keeps the squad's name and card; the other becomes its own squad.
 const forward=across.length<behind.length,small=forward?across:behind;
 const part={...q,id:q.id+'-'+s.squads.length,parent:q.id,name:q.name+(forward?' (forward)':' (rear)'),
  units:small,n:small.length,orders:q.orders.map(o=>({...o,params:{...o.params}})),
  ammo:Math.floor(q.ammo*small.length/(across.length+behind.length))};
 q.ammo-=part.ammo;q.n-=part.n;q.units=q.units.filter(u=>!small.includes(u));
 settle(forward?part:q,to,t.to);settle(forward?q:part,from,t.from);
 s.squads.push(part);
 say(s,lost+q.name+' is split: '+across.length+' across, '+behind.length+' fall back.');
}
const marketKeys=new Set(['gw','hold','yard','marketNorth','marketSouth','marketReserve']);
function marketCandidate(s,q){
 if(!M.marketStaging||s.gates.outer>0||s.gatehouse>=1||q.z||q.inBuilding||q.travel||q.rout||q.explicitHold||q.regroup||q.pursuit||q.scout||q.x>618)return false;
 const o=current(q);
 if(!o||o.maneuverToken||o.status==='done'||!['MOVE','SECURE','ATTACK_MOVE','ATTACK'].includes(o.type))return false;
 // Player clicks, scheduled routes, and player-directed reinforcements stay exact.
 if(q.team===player(s)&&!o.willOrder)return false;
 const target=o.type==='ATTACK'?s.squads.find(e=>e.id===o.params.target):null;
 return target?marketKeys.has(target.node)&&target.x>452&&target.x<617:marketKeys.has(o.params.key)&&!o.params.target?.startsWith('inner');
}
function assignMarket(s){
 if(!M.marketStaging||s.time<(s.marketTrafficNext??-1))return;
 s.marketTrafficNext=s.time+.18;
 const setting=M.marketStaging,{front,slots}=setting,prior=new Map();
 for(const q of s.squads){prior.set(q,q.marketPost);delete q.marketPost;}
 if(s.gates.outer>0||s.gatehouse>=1)return;
 const rank=(q)=>q.x>453?0:35;
 for(const team of ['blue','red']){
  const fellows=s.squads.filter(q=>q.team===team&&!q.z&&!q.travel&&!q.rout&&!q.inBuilding&&count(q));
  const candidates=fellows.filter(q=>marketCandidate(s,q)).sort((a,b)=>
   Number(!a.contactRead?.engaged)-Number(!b.contactRead?.engaged)||
   Number(a.role==='archers')-Number(b.role==='archers')||rank(a)-rank(b)||dist(a,front)-dist(b,front)||a.id.localeCompare(b.id));
  const fixed=fellows.filter(q=>!candidates.includes(q));
  const occupied=q=>q.x>466&&dist(q,front)<30;
  let centre=fixed.some(occupied)||candidates.some(q=>q.contactRead?.engaged);
  const used=new Set();
  for(const q of candidates){
   if(q.contactRead?.engaged)continue;
   if(!centre&&q.role!=='archers'&&(!prior.get(q)||!candidates.some(v=>v!==q&&!prior.get(v)&&v.role!=='archers'))){centre=true;continue;}
   const options=slots.filter(p=>!used.has(p.key)&&!GEO.obstructed(s,q,p.x,p.y)&&
    !fixed.some(v=>dist(v,p)<25)&&!candidates.some(v=>v!==q&&v.contactRead?.engaged&&dist(v,p)<24));
   options.sort((a,b)=>(q.role==='archers'?(a.key==='marketReserve'?-33:0)-(b.key==='marketReserve'?-33:0):0)+
    dist(a,q)-dist(b,q)+(prior.get(q)===a.key?-22:0)+(prior.get(q)===b.key?22:0));
   const post=options[0];q.marketPost=post?.key??'wait';if(post)used.add(post.key);
  }
 }
}
function marketPost(s,q){
 if(!q.marketPost||q.contactRead?.engaged||!marketCandidate(s,q))return null;
 return q.marketPost==='wait'?{key:q.node,x:q.x,y:q.y,waiting:true}:{key:q.marketPost,...p(q.marketPost)};
}
function locomote(s,q,dt){
 advance(s,q,dt);
 const asked=desired(s,q),d=asked&&(marketPost(s,q)??asked), most=current(q)?.params.pace??Infinity, read=q.contactRead;
 const withdrawing=current(q)?.type==='RETREAT';
 const slow=read?.engaged&&!q.rout&&!d?.pursuit&&current(q)?.type!=='CREW'?(withdrawing?.78:1-.52*read.pin):1;
 const speed=Math.min(pace(q),most)*slow*(q.rout?CFG.move.rout:d?.pursuit?1.14:1)*(s.foundation?(Weather.pace(s,q)||1)*(Ground?.pace(s,q)||1):1);
 const drill=F.get(q.formation);
 if(q.travel){
  const t=q.travel,ticks=t.seconds,up=p(t.to);
  if((t.kind==='ladder'||t.kind==='tower')&&!global.StoneCraft.routeReady(status(s,t.kind))){cutCrossing(s,q);return;}
  const crossing=s.foundation&&Cross?.stepTravel(s,q,dt,CFG.climb[t.kind],p(t.from),up);
  if(crossing?.cancelled){q.travel=null;q.crossed=0;q.sig=null;return;}
  if(crossing?.split&&Cross?.releaseFront(s,q,p(t.from),up))return;
  if(!crossing)t.elapsed+=dt;
  q.crossed=crossing?.crossed??q.units.filter(u=>u.hp>0&&u.z===up.z).length;
  if(crossing?.done||!crossing&&t.elapsed>=ticks){q.node=t.to;q.x=up.x;q.y=up.y;q.z=up.z;q.travel=null;q.sig=null;q.crossed=0;q.units.forEach(u=>{u.z=q.z;});}
  return;
 }
 if(!d||!N[d.key])return;
 q.chokeHeld=false;
 if(q.node!==d.key){
  goto(s,q,d.key);
  const hop=d.forced?{key:d.key,kind:d.forced}:q.path[0];if(!hop){q.blocked=true;return;}q.blocked=false;
  const dest=p(hop.key),from=p(q.node);
  if(withdrawing&&read?.engaged){q.pullRisk=pullRisk(s,q,dest);}
  if(Town?.blocking(s,q,dest)){q.chokeHeld=true;return;}
  if(dest.z!==q.z){
   if(!move(q,from.x,from.y,dt,speed,s))return;
   const n=count(q);
   q.travel={from:q.node,to:hop.key,kind:hop.kind,elapsed:0,seconds:(CFG.climb[hop.kind]||CFG.climb.stair).base+n*(CFG.climb[hop.kind]||CFG.climb.stair).gap};
   return;
  }
  q.narrowHop=hop.kind==='foot'||hop.kind==='innerFoot';
  const heading=Math.atan2(dest.y-q.y,dest.x-q.x);
  if(March&&q.narrowHop){q.stairTick=true;q.stairHeading=heading;}
  const ride=March&&q.role==='cavalry'?March.horsePace(q,heading,dt):1;
  const narrow=q.narrowHop||hop.kind==='outer'||hop.kind==='inner'||atGateMouth(q);
  if(move(q,dest.x,dest.y,dt,speed*ride*(1-.44*(q.pullRisk||0))*(narrow?(q.narrowHop?(q.formation==='column'?.88:Math.min(.75,drill.narrow)):Math.min(1,drill.narrow)):1),s)){q.node=hop.key;q.path.shift();q.sig=null;}return;
 }
 q.blocked=false;q.narrowHop=false;
 if(d.x!=null){
 if(withdrawing&&read?.engaged)q.pullRisk=pullRisk(s,q,d);
 const keepBack=d.foe&&(q.role==='archers'?(q.z===1?CFG.ranged.wallStandOff:CFG.ranged.standOff):CFG.objectives.meleeStandOff);
 if(!d.foe||d.pursuit||dist(q,d.foe)>keepBack){const ride=March&&q.role==='cavalry'?March.horsePace(q,Math.atan2(d.y-q.y,d.x-q.x),dt):1;move(q,d.x,d.y,dt,speed*ride*(1-.44*(q.pullRisk||0)),s);}
 else{
  const correction=global.GateWardInitiative?.closeFront?.(s,q,d.foe,current(q));
  if(correction)move(q,correction.x,correction.y,dt,speed*.68,s);
 }
 }
 if(current(q)?.type==='ASSAULT_GATE'&&q.node===M.innerGateNode&&s.gates.inner>0&&s.gatehouse<1){
 if(q.role!=='archers'&&q.role!=='cavalry')s.gates.inner=Math.max(0,s.gates.inner-count(q)*CFG.objectives.gateDamage*dt);
 }
}
function room(x,y,z){if(GEO)return M.roomAt(x,y,z);const R=M.rooms;if(z===1)return 'wall';if(x<R.fieldX)return 'field';if(x>R.keep.x&&y>R.keep.y[0]&&y<R.keep.y[1])return 'keep';return 'court';}
const through=(door,a,b)=>Math.abs(a.y-door.y)<door.half&&Math.abs(b.y-door.y)<door.half;
function canReach(s,a,b,arrow){if(s.foundation&&arrow&&Ground?.blocksSight(s,a,b))return false;if(Town&&(a.inBuilding||b.inBuilding))return false;if(GEO)return GEO.reach(s,a,b,arrow);const ar=room(a.x,a.y,a.z),br=room(b.x,b.y,b.z);
 if(ar===br)return true;
 if(ar==='wall'||br==='wall')return arrow&&(ar==='field'||br==='field'||ar==='court'||br==='court');
 if(ar==='keep'||br==='keep')return s.gates.inner<=0&&through(M.doors.inner,a,b);
 return s.gates.outer<=0&&through(M.doors.outer,a,b);
}
/** Where soldier i of a squad stands when it is not climbing. */
function slot(s,q,i){
 const d=F.get(q.formation),rows=F.files(q);
 const deep=d.deep||7,wide=d.wide||7,W=M.wallWalk,G=M.gatePassage;
 if(q.z===1){
  // The wall walk runs north and south and takes a few abreast.
  const files=Math.min(rows,W.files),ranks=Math.ceil(count(q)/files);
  return {x:clamp(q.x+(i%files-(files-1)/2)*6,...W.x),y:clamp(q.y+(Math.floor(i/files)-(ranks-1)/2)*6,...W.y)};
 }
 if(atGateMouth(q)){
  // In the gate passage: files across the opening, the rest queue behind.
  const files=Math.min(rows,G.files),ahead=Math.cos(q.face)<0?-1:1;
  return outOfWalls(s,q,{x:q.x+ahead*(1-Math.floor(i/files))*deep,y:clamp(q.y+(i%files-(files-1)/2)*wide,...G.y)});
 }
 const openSlot=global.GateWardInitiative?.fieldSlot?.(s,q,i,count(q));
 const {forward,side}=openSlot??F.local(q,i,count(q)),cos=Math.cos(q.face),sin=Math.sin(q.face);
 const expanded=q.role==='cavalry'&&global.SiegeShortKings?.open(s,q,q)&&global.GateWardInitiative?.openContact?.(s);
 const openFeet=!openSlot&&q.role!=='cavalry'&&global.SiegeShortKings?.open(s,q,q)&&global.GateWardInitiative?.footRoom?.(s);
 const sideFactor=expanded?1.58:openFeet?(q.formation==='loose'?1:(q.formation==='guard'||q.formation==='pike')?1.44:1.23):1;
 const depth=expanded?forward*1.38:openFeet?forward*1.13:forward,wideSide=side*sideFactor;
 const full={x:q.x+depth*cos-wideSide*sin,y:q.y+depth*sin+wideSide*cos};
 return outOfWalls(s,q,March?March.slot(q,i,full):full);
}
function slotFace(s,q,i){
 if(q.formation!=='square'||q.z!==0||atGateMouth(q))return q.face;
 return q.face+(F.local(q,i,count(q)).face||0);
}
/** A soldier on the far side of a wall from where they are going makes for the opening first. */
function through_(u,to,s){
 if(s?.foundation&&s.gates.breach<=0&&to.y>325&&to.y<365)return to;
 for(const d of M.openings){
  const west=u.x<d.x0+1&&to.x>d.x1-1,east=u.x>d.x1-1&&to.x<d.x0+1;
  if((west||east)&&(u.y<d.y0+3||u.y>d.y1-3))return {x:west?d.x0-2:d.x1+2,y:clamp(u.y,d.y0+6,d.y1-6)};
 }
 return to;
}
function contestedPost(s,a,b){
 if(a.z!==b.z)return false;
 if(a.z===1)return [N.nwall,N.swall].some(p=>Math.hypot(a.x-p[0],a.y-p[1])<66&&Math.hypot(b.x-p[0],b.y-p[1])<66);
 return [N.hold,N.ig,N.keep].some(p=>Math.hypot(a.x-p[0],a.y-p[1])<79&&Math.hypot(b.x-p[0],b.y-p[1])<79);
}
function pullRisk(s,q,dest){
 if(!Friction||!q.contactRead?.engaged)return 0;
 const enemy=s.squads.find(a=>a.id===q.contactRead.enemyId);
 if(!enemy)return 0;
 const r=Friction.retreat(s,q,{...q.contactRead,enemy},dest);
 return r?.through?Math.max(.55,Math.min(1,r.alignment||0)):0;
}
function march(s,q,u,i,enemies,dt,friends){
 if(q.king?.hp>0&&global.SiegeShortKings?.open(s,q,u))i=global.GateWardInitiative?.protectedRank?.(q,i,count(q))??i;
 u.onStair=null;
 if(u.fall){
  const f=u.fall,t=clamp((s.time-f.start)/f.duration,0,1),drift=t*(2-t);
  u.x=f.x0+(f.x-f.x0)*drift;u.y=f.y0+(f.y-f.y0)*drift;u.z=0;
  u.fallLift=f.lift*(1-t*t);
  if(t>=1){
   u.fall=null;u.fallLift=0;u.downUntil=s.time+f.recovery;u.landUntil=s.time+.28;
   hit(s,q,u,f.damage);
  }
  return;
 }
 let x=q.x,y=q.y,z=q.z;
 let advance=false,respond=null,pursuing=null,field=null,steppingTurn=null;
 const disordered=s.time<u.disorder;
 const settled=F.settled(s,q)&&!q.brokenFormation;
 const locked=settled&&!q.moving&&['guard','pike','square','testudo'].includes(q.formation);
 u.frontRank=global.GateWardInitiative?.fieldSlot?.(s,q,i,count(q))?.front??(i<F.files(q));
 const oldX=u.x,oldY=u.y;
 const ownFace=q.stairActive?(q.stairFacing??q.face):slotFace(s,q,i);
 if(q.travel){const t=q.travel,a=p(t.from),b=p(t.to),{gap,climb}=CFG.climb[t.kind]||CFG.climb.stair;
   const ratio=(s.foundation?Cross?.ratio(q,u):null)??clamp((t.elapsed-i*gap)/climb,0,1);
   const stairs=Motion&&t.kind==='stair',stair=stairs&&ratio>0&&ratio<1?Motion.stairStride(ratio,i):null;
   const part=stair?.travel??ratio;
   u.onStair=stair;
   if(t.kind==='ladder'||t.kind==='tower')u.crossHeight=clamp(ratio/.63,0,1);
   if(stairs){
    u.stairSource??={x:u.x,y:u.y};
    const entry=.30,lane=(i%2-.5)*3.8;
    if(part<entry){
     const k=part/entry;x=u.stairSource.x+(a.x-u.stairSource.x)*k;y=u.stairSource.y+(a.y+lane-u.stairSource.y)*k;
    }else{
     const k=(part-entry)/(1-entry);x=a.x+(b.x-a.x)*k;y=a.y+(b.y-a.y)*k+lane;
    }
    z=part>.74?b.z:a.z;
   }else{
    x=a.x+(b.x-a.x)*part;y=a.y+(b.y-a.y)*part;z=ratio>.63?b.z:a.z;
    if(ratio===0){x-=u.i%3*5;y+=(Math.floor(i/3)%5-2)*5;}else if(ratio===1){
     const exit=s.foundation&&Cross?.landing(q,u,b);
     if(exit){x=exit.x;y=exit.y;}else{x+=(i%3-1)*6;y+=(Math.floor(i/3)%7-3)*6;}
    }
   }
 }else{
   u.crossHeight=undefined;u.stairSource=undefined;
   // A disordered soldier has lost their place and stays where they are.
   ({x,y}=disordered?u:slot(s,q,i));
   if(!disordered){
    const v=March?.fieldTarget(s,q,u,i,{x,y});
    const turn=March?.wheelTarget(s,q,u,{x,y});
    if(v&&!GEO.obstructed(s,q,v.x,v.y)){({x,y}=v);field=v;}
    if(turn&&(!field||['guard','pike','testudo','square','column','wedge'].includes(q.formation))){
     const mix=field ? .55*turn.organic : 1;
     const tx=x+(turn.x-x)*mix,ty=y+(turn.y-y)*mix;
     if(!GEO.obstructed(s,q,tx,ty)){x=tx;y=ty;steppingTurn=turn;}
    }
   }
   let close=null,m=CFG.melee.notice;
   const o=current(q), target=o?.type==='ATTACK'&&o.params.target;
   if(Motion&&q.role==='cavalry'&&target&&q.z===0&&!q.rout&&!q.stairActive&&enemies.some(e=>e.q.id===target&&e.q.rout)){
    pursuing=Motion.pursuit(q,u,enemies.filter(e=>e.q.id===target),s.time,(a,b)=>canReach(s,a,b,false));
    if(pursuing){({x,y}=pursuing.aim);advance=true;}
   }
   if(Motion&&q.contactRead?.flank&&!pursuing&&i>=F.files(q)&&!q.rout&&!q.stairActive){
    let zone=23;
    for(const e of enemies){
     const d=dist(u,e.u);if(d>=zone||e.u.z!==u.z||!canReach(s,u,e.u,false))continue;
     const result=Motion.edgeResponse(q,u,{x,y},e.u);
     if(result){zone=d;respond=result;}
    }
    if(respond){({x,y}=respond);advance=true;}
   }
   if(!pursuing&&!respond&&!marketPost(s,q)&&!current(q)?.params.reinforce&&q.role!=='archers'&&!q.rout&&current(q)?.type!=='CREW'&&current(q)?.type!=='HOLD'&&!locked&&!(q.stairActive||q.stairWidth>.48)){
    for(const e of enemies){const d=dist(u,e.u);if(d<m&&e.u.z===z&&canReach(s,u,e.u,false)){m=d;close=e.u;}}
    const gap=close&&global.GateWardInitiative?.targetGap?.(s,q,u,close,enemies);
    if(close&&m>(gap??CFG.melee.stop)){
     const d=Math.hypot(u.x-close.x,u.y-close.y),tx=close.x+(u.x-close.x)/d*(gap??CFG.melee.hold),ty=close.y+(u.y-close.y)/d*(gap??CFG.melee.hold);
     const drift=Math.hypot(tx-x,ty-y);
     // Individual soldiers approach a foe, but an intact front doesn't dissolve into pursuit.
     const limit=q.brokenFormation?43:q.formation==='loose'?31:q.formation==='wedge'?27:22;
     const part=drift>limit?limit/drift:1;
     x+=(tx-x)*part;y+=(ty-y)*part;advance=true;
    }
   }
 }
 const initiative=global.GateWardInitiative;
 const local=initiative?.contact?.(s,q,u,enemies);
 if(initiative)u.localFacing=local?.target??null;
 if(local){if(local.guard)u.localGuardUntil=s.time+.12;const to=local.at;if(to&&(!GEO||!GEO.obstructed(s,q,to.x,to.y))){x=to.x;y=to.y;advance=true;}}
 if(!local&&initiative&&!pursuing&&!respond&&!q.travel&&!q.rout&&!locked&&z===0){
  const move=initiative.support(s,q,u,{x,y},friends,enemies);
  if(move){x=move.x;y=move.y;advance=true;}
 }
 const aim=q.travel||z!==0?{x,y}:through_(u,{x,y},s);
 const dx=aim.x-u.x,dy=aim.y-u.y,d=Math.hypot(dx,dy);
 let step=Math.min(d,dt*(advance&&!q.travel?CFG.move.closing:CFG.move.soldier));
 if(Motion&&z===0&&!q.travel){
  const onMarch=q.moving&&!q.stairActive&&!(q.stairWidth>.3)&&current(q)?.type!=='CREW'&&!atGateMouth(q);
  const free=onMarch&&!q.contactRead?.engaged;
  const v=Motion.walk(s,q,u,aim,dt,pursuing?CFG.move.speed.cavalry*1.21:advance?CFG.move.closing:CFG.move.soldier,{
   free,field:!advance&&(steppingTurn||field),pursuit:!!pursuing,engaged:q.contactRead?.engaged,withdraw:current(q)?.type==='RETREAT',
   blocked:(x,y)=>GEO.obstructed(s,q,x,y),
   flow:Flow&&free?(x,y,ax,ay)=>Flow.steer(s,q,x,y,ax,ay):null
  });
  const old=u.x,oy=u.y;GEO.step(s,q,u,v.x,v.y);step=Math.hypot(u.x-old,u.y-oy);
 }else if(d>.08){const nx=u.x+dx/d*step,ny=u.y+dy/d*step;if(GEO&&z===0&&!q.travel)GEO.step(s,q,u,nx,ny);else{u.x=nx;u.y=ny;}}
 u.z=z;
 if(z===0&&!q.travel)outOfWalls(s,q,u);
 // Face the nearest foe within reach, else the way being walked, else the squad's front.
 let threat=null,reach=CFG.melee.reach+3;
 for(const e of enemies){if(e.u.hp<=0||e.u.z!==u.z)continue;const r=dist(u,e.u);if(r<reach&&canReach(s,u,e.u,false)){reach=r;threat=e.u;}}
 if(!q.travel&&!advance&&d-step>CFG.report.looseDistance)q.loose++;
 const face=angle=>{u.angle=turnTo(u.angle,angle,CFG.facing.soldierTurn*dt);};
 const toward=v=>Math.atan2(v.y-u.y,v.x-u.x);
const stride=(field||steppingTurn)&&step>.06?Math.atan2(u.y-oldY,u.x-oldX):null;
 // Track the same local opponent in recovery as on a strike; the squad heading is not a look target.
 const localThreat=initiative?.face?.(s,q,u,threat,locked);
 const rest=()=>face(local?local.face:respond?respond.angle:pursuing?toward(pursuing.prey.u):localThreat?toward(localThreat):locked&&!steppingTurn?ownFace:threat?toward(threat):steppingTurn?(stride??steppingTurn.face):stride??(d>3?Math.atan2(dy,dx):ownFace));
 u.cd-=dt;
 if(pursuing){
  const {u:v,q:opp}=pursuing.prey;
  rest();
  if(u.cd<=0&&dist(u,v)<10&&canReach(s,u,v,false)){
   u.cd=.88;u.runningStrike=s.time+.19;u.weaponPose={until:s.time+.19,aim:toward(v),tucked:Motion.allyInLane(u,toward(v),10,friends)};visual(u,'strike',s.time,{facing:u.weaponPose.aim});hit(s,opp,v,10+Math.min(4,Math.hypot(u.vx||0,u.vy||0)*.052));
  }
  return;
 }
 if(u.downUntil>s.time)return;if(local?.noAttack||u.cd>0||q.rout||q.travel&&u.z!==p(q.travel.to).z||current(q)?.type==='CREW'){rest();return;}
 const bow=q.role==='archers'&&q.ammo>0;
 if(bow&&s.time<(q.volleyUntil||0))u.cd=CFG.ranged.volleyDelay;
 let range=bow?(u.z===1?CFG.ranged.wallRange:CFG.ranged.range):CFG.melee.reach+(locked&&q.formation==='pike'?4.5:0);
 if(!bow){range=initiative?.meleeRange?.(s,q,u,range)??range;if(q.role==='spears'&&q.combatStyle==='pike-reach')range+=2.0;if(u.longSword)range+=1.6;}
 if(bow&&current(q)?.type==='ATTACK')range+=CFG.ranged.ordered;
 if(bow&&s.foundation)range*=Weather.sight(s);
 // The nearest foe in front, or failing that the nearest at all, to turn toward.
 const paddedRange=!bow&&initiative?.openContact?.(s)?Math.max(range,19):range;
 let target=null,best=paddedRange,behind=null,nearer=paddedRange,priority=false;
 let bestShot=-Infinity, withhold=false;
 const picked=bow&&q.will?.acting?q.will.target:null;
 for(const e of enemies){if(e.u.hp<=0)continue;const r=dist(u,e.u);
 const reachHere=bow?range:initiative?.pairReach?.(s,q,e.q,range)??range;
 if(r>reachHere||!canReach(s,u,e.u,bow))continue;
 if(!bow&&e.u.z!==u.z)continue;
 if(Motion&&bow&&e.u.z===u.z&&r<=38&&Motion.allyInLane(u,toward(e.u),Math.min(21,r-.65),friends,2.5))continue;
 if(local?.target&&e.u!==local.target)continue;
 if(bow&&global.CampaignFieldBow?.allows(s,q,u,e)===false)continue;
 if(inArc(u.angle,u,e.u)||respond&&Math.abs(turnBy(respond.angle,toward(e.u)))<.75){
  if(initiative&&bow){
   const shot=initiative.shot(s,q,u,e,friends,r,range);
   if(shot==null){withhold=true;continue;}
   if(shot>bestShot){target=e;best=r;bestShot=shot;}
   continue;
  }
  const wanted=picked===e.q.id;
  if(wanted&&!priority||wanted===priority&&r<=best){target=e;best=r;priority=wanted;}
 }else if(r<=nearer){behind=e;nearer=r;}}
 if(!target){if(withhold&&initiative)initiative.holdShot(s,q,u);if(behind&&!locked)face(toward(behind.u));else rest();return;}
 const v=target.u,opp=target.q;
 const chosen=(bow?global.CampaignFieldBow?.prepare(s,q,u,opp,v):null)??initiative?.chooseMove?.(s,q,u,opp,v,{bow,distance:best});
 if(chosen?.wait>0){u.cd=chosen.wait;face(toward(v));return;}
 if(bow)global.CampaignFieldBow?.fire(s,q,u,target);
 if(initiative&&bow)initiative.fire(s,q,u,target);
 const recovery=(chosen?.recovery??1)*(global.SuccessionField?.benefits.recovery(q,s,bow)??1);
 if(Motion)u.weaponPose={until:s.time+.19,aim:toward(v),
  tucked:!bow&&Motion.allyInLane(u,toward(v),q.role==='spears'?13:9,friends,3.2)};
 face(local?toward(v):respond?respond.angle:localThreat?toward(v):locked?ownFace:toward(v));
 // A blow from outside the victim's front finds no shield and breaks their place in the ranks.
 const covered=inArc(v.angle,v,u)&&!(s.time<v.disorder);
 if(!bow&&covered&&!opp.brokenFormation&&!opp.rout&&initiative?.guardMove?.(s,opp,v,q))v.localGuardUntil=s.time+.12;
 if(!bow){if(inArc(q.face,u,v))q.pinnedAt=s.time;if(inArc(opp.face,v,u))opp.pinnedAt=s.time;}
 const shield=factor=>opp.lightPatrol?1:v.longSword?(!bow&&covered&&v.localGuardUntil>s.time?.88:1):covered&&v.localGuardUntil>s.time?(bow?factor:.82):opp.brokenFormation||opp.rout||v.respondUntil>s.time||opp.pullRisk>.6?1:F.shield(s,opp,covered,bow,factor);
 if(respond)u.respondUntil=s.time+.28;
 q.contactAt=s.time;if(!bow){opp.contactAt=s.time;if(current(opp)?.type==='ATTACK'&&current(opp).params.target===q.id)opp.touched=q.id;}
 if(current(q)?.type==='ATTACK'&&current(q).params.target===opp.id)q.touched=opp.id;
 if(bow){
  q.ammo--;const [least,more]=s.time<(q.volleyUntil||0)?CFG.ranged.volley:CFG.ranged.cooldown;u.cd=(least+random(s)*more)*recovery;
  const drift=s.foundation?Weather.volleySpread(s,best,u.i+Math.round(s.time*60)):{x:0,y:0};
  let protection;
  const heroShot=global.FieldHeroes?.shot(s,q,u,opp,v,best)??1;
  const life=arrowSeconds(best),long=best>=90,lead=long?Math.min(.29,life*.42):0;
  const offs=(speed)=>clamp((speed||0)*lead,-10,10);
  const guess={x:v.x+offs(v.vx),y:v.y+offs(v.vy),z:v.z};
  const point=lead&&canReach(s,u,guess,true)?guess:v;
  const arrow={x:u.x,y:u.y,z:u.z,tx:point.x+drift.x,ty:point.y+drift.y,
   wind:long||best>110&&(Math.abs(drift.x)+Math.abs(drift.y)>.2),tz:v.z,time:0,life,v,opp,flank:!inArc(v.angle,v,u),amount:heroShot*(CFG.ranged.damage[0]+random(s)*CFG.ranged.damage[1])*(protection=shield(CFG.ranged.guard))*(Motion?Motion.hill(u,v):v.z===1&&u.z===0?CFG.ranged.uphill:1)};
  s.projectiles.push(arrow);
  visual(u,'shot',s.time,{facing:toward(v),volley:s.time<(q.volleyUntil||0)});
  if(protection<1)visual(arrow,'shieldedFlight',s.time);

 } else {
  u.cd=(CFG.melee.cooldown[0]+random(s)*CFG.melee.cooldown[1])*recovery;
  visual(u,'strike',s.time,{facing:toward(v)});
  const sector=Morale?.sector(opp,u),front=sector?sector==='front':inArc(opp.face,v,u);
  Morale?.contact(s,opp,u);
  const braced=q.role==='cavalry'&&!opp.brokenFormation&&F.brace(s,opp,front);
  const rushing=q.role==='cavalry'&&s.time<(q.chargeUntil||0)&&(!March||(q.chargeRun||0)>18);
  const impact=rushing&&(q.chargeRun||0)>24&&q.formation==='wedge'&&q.z===0&&(!March?q.x<M.openFieldX:canHorseCharge(q));
  const chargeStopped=Boolean(Friction&&impact&&braced&&u.impactUntil!==q.chargeUntil);
  if(Friction&&impact&&u.impactUntil!==q.chargeUntil){
   u.impactUntil=q.chargeUntil;
   const bump=Friction.impact(s,{...q,moving:q.moving||s.time-(q.lastStrideAt??-9)<.24},u,opp,v,{braced});
   const dx=v.x-u.x,dy=v.y-u.y,d=Math.hypot(dx,dy)||1,push=bump?.push||0;
   if(push>0){v.skidX=dx/d*push*4;v.skidY=dy/d*push*4;v.skidUntil=s.time+.48;if(bump.stagger>.25)v.downUntil=s.time+bump.stagger;}
   if(braced){q.chargeRun=Math.min(4,q.chargeRun||0);q.chargeUntil=s.time;visual(u,'checked',s.time,{facing:toward(v)});}
  }
  if(!inArc(v.angle,v,u)||impact&&!braced)v.disorder=s.time+CFG.facing.disorder;
  const formationAttack=(q.formation==='loose'?.81:q.formation==='testudo'?.69:1)*(March?.reforming(s,q) ? .73 : 1);
  const flank=front||s.time<opp.coveredUntil&&!opp.pullRisk||opp.formation==='square'&&!opp.brokenFormation&&F.brace(s,opp,front)?1:sector==='rear'?CFG.melee.sideBonus*1.10:CFG.melee.sideBonus;
  // Fronts last long enough to reinforce. A well-timed wedge retains a sharper impact.
  let protection;
  const heroDef=global.FieldHeroes?.defend(s,opp,v,q,u,covered)??1;
  const heroHit=global.FieldHeroes?.strike(s,q,u,opp,v,best)??1;
  const damage=heroDef*heroHit*flank*(CFG.melee.damage[0]+random(s)*CFG.melee.damage[1])*(impact?1:.78)*(protection=shield(CFG.melee.guard))*formationAttack*
    (braced?.73:impact?1.72:rushing&&q.formation!=='wedge'?1.18:1)*(q.brokenFormation?.79:1);
  // Intact fronts at fortified positions exert pressure before inflicting a flood of casualties.
  const contested=contestedPost(s,q,opp)&&!opp.brokenFormation;
  const protectedWithdrawal=opp.defenseAssignment?.timely&&current(opp)?.type==='RETREAT'&&s.time<opp.coveredUntil+1.7;
  const incoming=Math.atan2(u.y-v.y,u.x-v.x);
  if(v.hp>0&&(protection<1||heroDef<1))visual(v,'covered',s.time,{facing:incoming});
  // Observer only: receives confirmed contact, never participates in battle calculations.
  try{global.RiverGatehouseArt?.observe(s,M,q,u,opp,v,protection<1);}catch{}
  const dock=global.RiverCombatDock;
  const dealt=damage*(global.SuccessionField?.benefits.guard(opp,s,front)??1)*(dock?.power(q,opp,covered)??1)*(dock?.guard(opp,covered)??1)*(contested?(front?.47:.64):1)*(protectedWithdrawal&&!opp.pullRisk?.60:1)*(1+.36*(opp.pullRisk||0))*(Motion?Motion.hill(u,v):1);
  hit(s,opp,v,dealt,incoming);
  const shieldWall=protection<1&&opp.formation==='guard'&&!(covered&&v.localGuardUntil>s.time);
  const pikeReach=locked&&q.formation==='pike'&&best>(initiative?.pairReach?.(s,q,opp,CFG.melee.reach)??CFG.melee.reach);
  initiative?.observeMelee?.(s,q,u,opp,v,{front,braced,rushing,chargeStopped,shieldWall,pikeReach,guarded:protection<1,damage:dealt});
  if(dealt>0)global.RiverCombatDock?.note(s,q,u,opp,v,{guard:protection<1});
  if(local?.target===v)initiative?.contactHit?.(s,q,u,opp,v,damage);
  Clash.record(s,q,opp,damage,front);
 }
}
function hit(s,q,u,a,facing){
 if(u.hp<=0)return;u.hp=Math.max(0,u.hp-a);if(a>0)visual(u,'hit',s.time,{facing});if(u.hp<=0){q.morale=Math.max(0,q.morale-(u.i===0?CFG.morale.officerLost:CFG.morale.soldierLost)*(global.SuccessionField?.benefits.casualty(q)??1)*(global.CampaignDiscipline?.casualty(q)??1));if(u.i===0)say(s,q.name+' loses its officer.');}
}
function effects(s,dt){
 for(const a of s.projectiles){
  a.time+=dt;if(a.time+1e-9<a.life)continue;
  const landed=a.v?.hp>0&&(!a.wind||a.tz===a.v.z&&Math.hypot(a.tx-a.v.x,a.ty-a.v.y)<8);
  if(landed){if(a.flank)a.v.disorder=s.time+CFG.facing.disorder;const facing=Math.atan2(a.y-a.v.y,a.x-a.v.x);visual(a,'arrowImpact',s.time,{unit:a.v,facing});hit(s,a.opp,a.v,a.amount,facing);}
  visual(a,'arrowArrival',s.time,{state:s,team:a.opp.team==='red'?'blue':'red',landed,x:landed?a.v.x:a.tx,y:landed?a.v.y:a.ty,z:landed?a.v.z:a.tz});
 }
 s.projectiles=s.projectiles.filter(a=>a.time+1e-9<a.life);
}
/** Wheels a squad toward where it is marching, whom it is attacking, or the facing it was given.
 * A squad engaged to its front cannot wheel. */
function wheel(s,q,dx,dy,dt){
 const o=current(q);let wanted=null;
 if(q.will?.acting&&q.will.face!=null)wanted=q.will.face;
 else if(Math.hypot(dx,dy)>.05)wanted=Math.atan2(dy,dx);
 else if(o?.type==='GUARD'&&o.params.reinforce){wanted=s.squads.find(v=>v.id===o.params.friend)?.face??q.wanted;}
 else if(o?.type==='ATTACK'){const e=s.squads.find(v=>v.id===o.params.target);if(e&&count(e)&&dist(q,e)>1)wanted=Math.atan2(e.y-q.y,e.x-q.x);}
 else if(o?.type==='HOLD'){
  // Toward a threat at or just past the front, else back to the facing it was told to keep.
  const e=nearbyFoe(s,q,q,CFG.orders.holdNotice),to=e&&dist(q,e)>1?Math.atan2(e.y-q.y,e.x-q.x):null;
  wanted=to!=null&&Math.abs(turnBy(o.base,to))<=CFG.facing.arc+CFG.orders.holdSlack?to:o.base??q.wanted;
 }
 else if(o?.params.facing!=null)wanted=o.params.facing;
 else if(!o||o.type==='WAIT')wanted=q.wanted;
 q.wanted=wanted;
 if(wanted!=null&&s.time-q.pinnedAt>CFG.facing.pinned)q.face=turnTo(q.face,wanted,CFG.facing.wheelRate*F.get(q.formation).turn*dt);
}
/** Soldiers on the same level push each other apart, so crowds queue instead of stacking. */
function spread(s){
 const all=[];
 for(const q of s.squads)if(!q.travel&&!q.inBuilding)for(const u of q.units)if(u.hp>0&&!u.fall)all.push({q,u,open:global.SiegeShortKings?.open(s,q,u)??(u.z===0&&u.x<405)});
 // A few passes, because parting one pair can close another.
 const mixedSpace=global.GateWardInitiative?.openContact?.(s), feetSpace=global.GateWardInitiative?.footRoom?.(s), localWindow=mixedSpace?19:feetSpace?13:CFG.spacing.apart+(March?3:0);
 for(let pass=0;pass<CFG.spacing.passes;pass++){
 all.sort((a,b)=>a.u.x-b.u.x);
 for(let i=0;i<all.length;i++){
  const a=all[i].u;
  for(let j=i+1;j<all.length&&all[j].u.x-a.x<localWindow;j++){
   const b=all[j].u;if(a.z!==b.z)continue;
   const qa=all[i].q,qb=all[j].q;
   const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
   if(d>=localWindow)continue;
   const ground=all[i].open&&all[j].open;
   const market=a.z===0&&global.SiegeShortKings?.marketRoom(a)&&global.SiegeShortKings?.marketRoom(b);
   const friendly=qa.team===qb.team;
   const crowd=market&&friendly&&qa!==qb?(qa.role==='cavalry'||qb.role==='cavalry'?13.2:11.5):0;
   const floor=Math.max(crowd,(ground&&mixedSpace&&global.ContactSpace?.space(qa,qb))||(ground&&feetSpace&&global.GateWardInitiative?.gapFromGuard(qa,qb))||CFG.spacing.apart);
   if(d>=floor+2.8)continue;
   const [shareA,shareB]=March&&a.z===0?March.yieldWeights(qa,qb,s.time):[.5,.5];
   const early=shareA!==.5?2.8:0,preferred=floor+early;
   if(d>=preferred)continue;
   // Ease friendly yielding before contact; normal pair separation still resolves real overlap.
   const nx=d>.001?dx/d:Math.cos(i+j),ny=d>.001?dy/d:Math.sin(i+j);
   const gap=Math.max(0,floor-d)+Math.min(.52,Math.max(0,preferred-Math.max(d,floor))*.22);
   const pa=gap*shareA,pb=gap*shareB;
   if(GEO&&a.z===0){
    GEO.step(s,qa,a,a.x-nx*pa,a.y-ny*pa);
    GEO.step(s,qb,b,b.x+nx*pb,b.y+ny*pb);
   }else{a.x-=nx*pa;a.y-=ny*pa;b.x+=nx*pb;b.y+=ny*pb;}
  }
 }
 for(const {q,u} of all)if(u.z===0)outOfWalls(s,q,u);
 }
}
function distanceToFront(q,e){
 let best=Infinity;
 for(const u of e.units)if(u.hp>0&&u.z===q.z)best=Math.min(best,dist(q,u));
 return best;
}
const sayFor=s=>m=>say(s,m);
function garrison(s,q,id){
 const b=Town?.at(s,id);
 if(s.mode!=='battle'||!b?.hp||b.burnUntil>s.time||b.garrison||q.role!=='archers'||q.inBuilding||q.travel||!ready(s,q))return false;
 return issueOrder(s,q,make('GARRISON',{id,key:b.node}));
}
function townLeave(s,q){return s.mode==='battle'&&Town?.leave(s,q,sayFor(s));}
const townFx=s=>({say:sayFor(s),hit,weather:s.foundation?Weather:null,smoke:s.foundation?Ground:null});
const craftTarget=(s,id)=>s.foundation&&s.craft.find(c=>c.id===id&&c.enabled&&c.hp>0);
const siegeTarget=(s,id)=>Foundation?.target(M,s,id)||craftTarget(s,id)||Town.target(s,id);
const siegeAPI=s=>({
 say:sayFor(s),count,building:id=>siegeTarget(s,id),targets:()=>s.buildings.map(b=>Town.target(s,b.id)),
 line:(st,q,target)=>!(s.foundation&&Ground?.blocksSight(st,q,target))&&Town.line(st,q,target),
 canFire:(st,team,target)=>!st.foundation||(!craftTarget(st,target.id)||team==='red'&&canObserve(st,team,target.x,target.y)), 
 damage:(id,n,kind,team)=>{
  if(s.foundation&&id===M.foundation?.breach?.id){
   if(team!==player(s)||team!=='blue'||kind!=='catapult'||s.gates[id]<=0)return false;
   s.gates[id]=Math.max(0,s.gates[id]-n);
   if(!s.gates[id]){s.terrainVersion++;say(s,'North curtain breached. Infantry can enter here.');}
   return true;
  }
  const craft=craftTarget(s,id);
  if(craft&&team==='red'&&kind==='catapult'){crossingHooks(s).damageCraft(s,craft,Math.round(n*.58));return true;}
  return Town.hurt(s,Town.at(s,id),n,kind,team,townFx(s));
 },
 splash:({x,y,radius,amount})=>{for(const q of s.squads)if(!q.inBuilding&&q.z===0&&Math.hypot(x-q.x,y-q.y)<radius+35)
   for(const u of q.units)if(u.hp>0&&Math.hypot(x-u.x,y-u.y)<radius)hit(s,q,u,amount);}
});
function siegeShot(s,o){
 if(!Siege)return false;
 return Siege.issue(s,{type:o.kind==='catapult'?'catapult':o.kind==='fire'?'fire-arrow':null,team:player(s),target:o.building,squad:o.squad},siegeAPI(s));
}
const ambushAPI={map:M,count,ready,garrison,leave:townLeave,send:issueOrder,formation,say,
 visible:(s,q,e)=>dist(q,e)<168&&!e.inBuilding&&(!s.foundation||!Ground?.blocksSight(s,q,e))&&Town.canSee(s,q,e),
 canShoot:(s,q,e)=>(!s.foundation||!Ground?.blocksSight(s,q,e))&&Town.canSee(s,q,e)};
function counterSiege(s){
 if(!s.siege||s.time<(s.nextCounterSiege??0))return;
 s.nextCounterSiege=s.time+1;
 const team=s.playerTeam==='blue'?'red':'blue',engine=s.siege.engines.find(c=>c.team===team&&c.ammo>0&&c.readyAt<=s.time);
 if(!engine)return;
 const known=s.buildings.find(b=>b.hp>0&&b.garrison&&b.revealedUntil>s.time&&
   s.squads.some(q=>q.id===b.garrison&&q.team!==team&&count(q))&&dist(engine,b.pos)<460&&dist(engine,b.pos)>57&&
   !s.squads.some(q=>q.team===team&&q.z===0&&dist(q,b.pos)<35&&count(q)));
 if(known)Siege.issue(s,{type:'catapult',team,target:known.id},siegeAPI(s));
}
const canHorseCharge=q=>q.x<M.openFieldX||M.riverRoad?.includes(q.node)&&!M.gatePassage.nodes.includes(q.node)&&!['ig','inner'].includes(q.node);
function contactMap(s){
 if(!Friction||s.time<(s.nextContactRead||0))return;
 s.nextContactRead=s.time+.14;
 for(const q of s.squads){
  q.contactRead=null;
  if(!count(q)||q.rout||q.travel||q.inBuilding)continue;
  const m=Friction.measure(s,q,{count,canReach,settled:F.settled,brace:F.brace});
  if(m?.engaged)q.contactRead={front:m.front,flank:m.flank,rear:m.rear,engaged:true,pin:m.pin,enemyId:m.enemy?.id,dx:m.dx,dy:m.dy,force:m.force,retreatThrough:m.retreatThrough};
 }
}
// Campaign reinforcements are real native squads. Keep the rear column out of
// the battle proper (and out of casualty/selection queries) until it can enter.
const campaignUnitRole={line:'swords',pikes:'spears',bows:'archers',horse:'cavalry'};
function companySquads(units,total,pace,column){
 const roster=Array.isArray(units)?units.filter(u=>u&&typeof u.name==='string'&&/^(line|pikes|bows|horse):\d{1,2}$/.test(u.slot)).slice(0,96):
  Array.from({length:Number.isFinite(total)?clamp(Math.trunc(total),0,96):0},(_,i)=>({name:'',role:column==='vanguard'&&pace==='light'&&i<3?'cavalry':'swords'}));
 const groups={};
 for(const u of roster)(groups[campaignUnitRole[u.slot?.split(':')[0]]||u.role||'swords']??=[]).push(u);
 const out=[];
 const names={swords:'Foot',spears:'Pikes',archers:'Bows',cavalry:'Horse'};
 for(const [role,people] of Object.entries(groups)){
  for(let start=0;start<people.length;start+=8){
   const chunk=people.slice(start,start+8),n=chunk.length,face=Math.PI;
   const name=(column==='vanguard'?'Vanguard':'Company')+' '+names[role]+(start?' '+(start/8+1):'');
   out.push({id:'company-'+column+'-'+role+'-'+start,name,team:'red',role,campaignCompany:true,
    x:0,y:0,z:0,node:'quay',n,formation:'line',morale:CFG.morale.start,ammo:role==='archers'?CFG.ranged.ammo:0,
    orders:[],engaging:null,coveredUntil:0,path:[],travel:null,contactAt:-9,looseAt:-9,pinnedAt:-9,touched:null,moving:false,
    face,wanted:null,ai:'',actionUntil:0,acted:false,
    units:chunk.map((u,i)=>{
     const base=i===0?CFG.health.officer:CFG.health.soldier;
     const max=base*(1+(u.warHealth??0)/100);
     return {i,x:0,y:0,z:0,hp:u.injury==='light'?max*.7:max,companyMaxHp:max,companySlot:u.slot,name:u.name||name+' '+(i+1),cd:i*.04,angle:face,disorder:0};
    })});
  }
 }
 return out;
}
function stageCompany(s,squads,nodes,spread,entry=false){
 const planned=[];
 for(const q of squads){
  let spot=null;
  for(const key of nodes){
   const base=p(key);
   for(const [dx,dy] of spread){
    const test={x:base.x+dx,y:base.y+dy,z:0};
    if(GEO?.obstructed(s,q,test.x,test.y))continue;
    if(planned.some(a=>dist(a.pos,test)<28))continue;
    if(s.squads.some(a=>count(a)&&a.z===0&&(dist(a,test)<(a.team==='blue'&&entry?65:24)||
     a.team==='blue'&&entry&&a.units.some(u=>u.hp>0&&dist(u,test)<38))))continue;
    spot={pos:test,key,q};break;
   }
   if(spot)break;
  }
  if(!spot)return false; // no partial deployment or safe-point teleport through a contested room
  planned.push(spot);
 }
 for(const {pos,key,q} of planned){
  Object.assign(q,pos,{node:key});
  s.squads.push(q);F.set(s,q,q.role==='archers'?'loose':'line');
  global.SiegeShortKings?.registerScout(s,q);
  place(s,q);
 }
 return true;
}
const companySpread=[[0,0],[20,22],[-20,22],[20,-22],[-20,-22],[40,0],[-40,0],[0,38],[0,-38]];
const reliefNodes=['dock','bridge','mill','quay','bend'];
function initCampaignColumn(s,c){
 if(!c||!['light','split','full'].includes(c.pace))return;
 const vanguard=companySquads(c.vanguardUnits,c.vanguard,c.pace,'vanguard'),main=companySquads(c.mainUnits,c.main,c.pace,'main');
 const delay=Number.isFinite(c.delaySeconds)&&c.pace!=='full'?clamp(c.delaySeconds,0,54):0;
 if(!vanguard.length&&!main.length)return;
 const gate=s.squads.find(q=>q.id==='redgate');
 if(gate){gate.units=gate.units.slice(0,6);gate.n=gate.units.length;place(s,gate);}
 const staged=stageCompany(s,delay>0?vanguard:[...vanguard,...main],['courtS','yard','courtN','quay','bend','ig','sideWard','ramp','mill','dock'],companySpread);
 if(!staged){say(s,'The company had no safe room to deploy. The Riverbend garrison holds its posts.');return;}
 if(delay>0&&main.length)s.campaignColumn={due:delay,main,rook:c.rook===true&&(Array.isArray(c.mainUnits)?c.mainUnits.some(u=>/\brook\b/i.test(u?.name||'')):true),arrived:false,notice:false};
}
function tickCampaignColumn(s){
 const col=s.campaignColumn;
 if(!col||col.arrived||s.time+1e-8<col.due)return;
 // The eastern river approach remains an actual entry lane. If contested,
 // reinforcements wait outside instead of spawning inside occupied ground.
 if(!stageCompany(s,col.main,reliefNodes,companySpread,true))return;
 col.arrived=true;col.at=s.time;col.notice=true;
 say(s,col.rook?'Rook and the main column have reached the river approach.':'The company’s rear column has reached the river approach.');
}
function step(s,dt){
 if(s.mode!=='battle')return;
 dt=Math.min(.06,Math.max(0,dt));s.time+=dt;
 tickCampaignColumn(s);
 contactMap(s);
 Morale?.tick(s,dt,{count,say,sees:(st,q,w)=>q.inBuilding?false:canReach(st,q,w,true)});
 if(s.scenario==='defense'){loseCastellan(s);AttackAI.update(s,attackAPI);}
 else{Ambush?.update(s,ambushAPI);decide(s);}
 if(Town){
  const plan=s.townAmbush?.plan;
  for(const q of s.squads)q.townBlock=!!(plan?.spring&&plan.body===q.id&&plan.holdOrder)||
   !!(q.team===s.playerTeam&&current(q)?.type==='HOLD');
  counterSiege(s);
 }
 const before=s.gates.outer;
 if(s.foundation){
  for(const d of s.nativeDispatches||[])if(!d.delivered&&d.at<=s.time){
   d.delivered=true;
   const ok=global.StoneOrders?.carryDelivered(s,d.order);
   if(d.order.type==='ramCrew')d.accepted=Boolean(ok);
   say(s,ok?'Dispatch delivered. The captain acknowledged the order.':'Dispatch delivered, but the captain could not carry it out.');
  }
  Weather.tick(s,dt);Plans.tick(s,planAdapter);
  Ground?.tick(s,dt,groundHooks(s));Dispatch?.tick(s,dt,dispatchHooks(s));
  global.RiverCaptain?.watch(s,{visible:(st,team,target)=>canObserve(st,team,target.x,target.y,target)});
  Cross?.tick(s,dt,crossingHooks(s));
  if(player(s)==='blue'&&s.time>(s.nextFoundationCounter??0)){
   s.nextFoundationCounter=s.time+1.2;
   const api=crossingHooks(s);
   const target=s.craft.find(c=>Cross?.assess(s,'red',c,api)?.ok&&c.status!=='idle'&&((s.foundationShots||{})[c.id]||0)<(c.id==='ladder'?1:2));
   // The rival keeps enough bolts for a second approach, rather than emptying the rack.
   if(target&&(Cross.ballistaStatus(s,'red')?.ammo??0)>2&&Cross.shoot(s,'red',target,api).ok){const seen=s.foundationShots??={};seen[target.id]=(seen[target.id]||0)+1;}
  }
 }
 global.StoneCraft.tick(s,dt,{count,say:m=>say(s,m),pace:c=>s.foundation?Weather.enginePace(s,c):1,underFire:c=>{
  const close=s.squads.filter(q=>q.team==='red'&&q.morale>=12&&count(q)>0&&q.z===1&&Math.hypot(q.x-c.x,q.y-c.y)<100);
  const support=s.squads.some(q=>q.team==='blue'&&q.role==='archers'&&q.volleyUntil>s.time&&Math.hypot(q.x-c.x,q.y-c.y)<245);
  const concentrated=c.kind==='ladder'&&close.length>1?1.48:1;
  return close.reduce((pressure,q)=>pressure+(q.role==='archers'?.50:.32)*count(q)/12,0)*concentrated*(support?.25:1);
 }});
 if(before>0&&s.gates.outer<=0)say(s,s.scenario==='defense'?'Outer gate breached. The gatehouse can still be defended.':'Outer gate breached. Send infantry to the gatehouse.');
 global.SiegeShortKings?.before(s);
 global.RiverManeuvers?.tick(s,maneuverAPI);
 assignMarket(s);
 for(const q of s.squads.filter(q=>count(q)&&!q.inBuilding)){
  if(q.will?.mission)Will.runMission(s,q,missionAdapter);
  const {x,y}=q, o=current(q), enemy=o?.type==='ATTACK'&&s.squads.find(e=>e.id===o.params.target&&count(e));
  const held=!q.rout&&!q.brokenFormation&&!q.travel&&q.role!=='archers'&&enemy&&enemy.z===q.z&&distanceToFront(q,enemy)<43&&s.time-q.pinnedAt<.67;
  q.givingGround=false;q.pullRisk=0;if(March)q.stairTick=false;
  const push=q.brokenFormation&&!q.rout&&!q.travel&&q.z===0&&Clash.meter(s,q);
  const opposed=push&&s.squads.find(e=>e.id===push.opponent);
  if(opposed&&push.advantage<.45&&push.pressure>.36&&opposed.z===q.z&&dist(q,opposed)<42&&
     ['ATTACK','ATTACK_MOVE','HOLD','GUARD','SECURE'].includes(o?.type)){
   const d=dist(q,opposed);
   const slide=dt*(5+8*push.pressure);
   const tryAt={x:x+(x-opposed.x)/Math.max(1,d)*slide,y:y+(y-opposed.y)/Math.max(1,d)*slide};
   if(room(x,y,q.z)===room(tryAt.x,tryAt.y,q.z)&&tryAt.x>38&&tryAt.x<1008&&tryAt.y>45&&tryAt.y<603){
    if(GEO)GEO.step(s,q,q,tryAt.x,tryAt.y);else{outOfWalls(s,q,tryAt);q.x=tryAt.x;q.y=tryAt.y;}
   }
   q.givingGround=true;
  }else if(!held)locomote(s,q,dt);
  if(q.contactRead?.engaged&&!q.rout&&!q.travel&&q.z===0&&['ATTACK','ATTACK_MOVE','HOLD','GUARD','SECURE'].includes(o?.type)){
   const c=q.contactRead;
   const enemyLine=s.squads.find(a=>a.id===c.enemyId)?.contactRead;
   const support=F.settled(s,q)&&!q.brokenFormation&&['guard','pike','square'].includes(q.formation)?.14:0;
   const advantage=c.force-(enemyLine?.force??.37)-support+(c.rear||0)*.16;
   const gain=clamp((advantage-.045)*5,0,2.2)*dt;
   if(gain&&GEO){GEO.step(s,q,q,q.x-c.dx*gain,q.y-c.dy*gain);if(advantage>.24)q.givingGround=true;}
  }
  if(q.pullRisk){q.morale=Math.max(0,q.morale-q.pullRisk*1.25*dt);}

  if(q.will&&!q.will.mission&&!q.givingGround){
   Will.run(s,q,dt,{
    visible:(a,b,bow)=>canReach(s,a,b,bow),
    safe:(a,b)=>room(a.x,a.y,a.z)===room(b.x,b.y,b.z)&&b.x>39&&b.y>46&&b.x<1007&&b.y<609&&
     [.25,.5,.75,1].every(k=>{
      const pt={x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k},clear=outOfWalls(s,q,{...pt});
      return pt.x===clear.x&&pt.y===clear.y&&(!GEO||!GEO.obstructed(s,q,pt.x,pt.y));
     }),
    move:(a,b,seconds,factor)=>move(a,b.x,b.y,seconds,pace(a)*factor,s)
   });
  }
  q.moving=q.x!==x||q.y!==y;
  if(q.moving)q.lastStrideAt=s.time;
  const d=Math.hypot(q.x-x,q.y-y);
  const charge=q.role==='cavalry'&&q.z===0&&!q.travel&&q.x<M.openFieldX&&s.time<(q.chargeUntil||0);
  if(March){
   if(q.role==='cavalry')March.horseMomentum(s,q,(q.x-x)*(s.foundation?Weather.charge(s,q):1),(q.y-y)*(s.foundation?Weather.charge(s,q):1),dt,canHorseCharge(q));
   else if(q.stairTick||q.stairActive||q.stairWidth>0||March.onSteps(q))March.posture(s,q,q.stairTick||March.onSteps(q),q.stairTick?q.stairHeading:null,dt);
  }else q.chargeRun=charge?Math.max(0,Math.min(82,(q.chargeRun||0)+(d>dt*22?d:-dt*32))):0;
  const prior=q.face;
  if(!q.givingGround)wheel(s,q,q.x-x,q.y-y,dt);
  if(s.foundation)Weather.fatigue(s,q,dt,{moving:q.moving,climbing:!!q.travel,engaged:!!q.contactRead?.engaged,running:q.chargeUntil>s.time});
  March?.wheelTick(s,q,prior,q.wanted,q.z===0&&!q.rout&&!q.travel&&!q.brokenFormation&&!q.givingGround&&
    !q.contactRead?.engaged&&!q.stairActive&&!(q.stairWidth>.025)&&!q.narrowHop&&
    !atGateMouth(q)&&!q.inBuilding&&q.formation!=='loose'&&current(q)?.type!=='CREW');
  const type=current(q)?.type;
  March?.fieldTick(s,q,q.x-x,q.y-y,dt,q.z===0&&(q.x<385||global.SiegeShortKings?.marketRoom(q))&&!q.rout&&!q.travel&&!q.narrowHop&&
   !q.stairActive&&!q.contactRead?.engaged&&!q.givingGround&&!(q.chargeUntil>s.time)&&
   (!type||['MOVE','ATTACK_MOVE','GUARD','ATTACK','HOLD','HALT','WAIT'].includes(type)));
 }
 Motion?.trafficFrame(s);
 const by={blue:[],red:[]};for(const q of s.squads)if(!q.inBuilding)for(const u of q.units)if(u.hp>0)by[q.team].push({q,u});
 for(const q of s.squads){if(q.inBuilding)continue;let i=0;q.loose=0;for(const u of q.units)if(u.hp>0){march(s,q,u,i++,by[q.team==='blue'?'red':'blue'],dt,by[q.team]);resolveShieldPush(s,dt,q,u);}
  if(q.loose>i*CFG.report.looseShare)q.looseAt=s.time;
  q.lastCohesion=!i||q.loose<i*.55;
 }
 spread(s);
 if(Town){Siege.tick(s,dt,siegeAPI(s));Town.tick(s,dt,townFx(s));}
 effects(s,dt);
 Clash.update(s,dt,msg=>say(s,msg));
 if(s.heroEvents?.length){
  for(let i=s.heroRead??0;i<s.heroEvents.length;i++)if(s.heroEvents[i].team===s.playerTeam)say(s,s.heroEvents[i].text);
  s.heroRead=s.heroEvents.length;
 }
 Defense.update(s,dt,defensiveAPI);
 const inCircle=(team,x,y,r)=>s.squads.filter(q=>q.team===team&&!q.scout&&q.morale>=12&&!q.inBuilding).reduce((n,q)=>n+q.units.filter(u=>u.hp>0&&u.z===0&&Math.hypot(u.x-x,u.y-y)<r).length,0);
 const holds=o=>{const b=inCircle('blue',o.x,o.y,o.radius);return b>=o.minimum&&b>inCircle('red',o.x,o.y,o.radius);};
 const {gatehouse,keep}=M.objectives;
 if(s.gatehouse<1){
  if(holds(gatehouse))s.gatehouse=Math.min(1,s.gatehouse+dt*gatehouse.gain*.73);
  else if(inCircle('red',gatehouse.x,gatehouse.y,gatehouse.radius)>=3)
   s.gatehouse=Math.max(0,s.gatehouse-dt*.07);
  if(s.gatehouse>=1){s.gates.inner=0;say(s,GEO?'Market secured. Both citadel entrances are open. Choose the stairs or river road.':'Gatehouse seized. The inner gate is open. Take the keep!');}
 }
 if(holds(keep))s.keep=Math.min(1,s.keep+dt*keep.gain*.78);else s.keep=Math.max(0,s.keep-dt*keep.loss);
 const blue=s.squads.some(q=>q.team==='blue'&&count(q)&&q.morale>=12);
 const red=s.squads.some(q=>q.team==='red'&&count(q)&&q.morale>=12);
 if(s.scenario==='defense'){
  if(s.keep>=1||!red){s.failed=true;s.mode='ended';s.outcome=s.keep>=1?'keep lost':'garrison broken';say(s,s.keep>=1?'The keep is lost.':'The garrison can no longer hold.');}
  else if(!blue||s.time>=(s.defenseDeadline??HOLD_TIME)){s.won=true;s.mode='ended';s.outcome=blue?'relief arrives':'assault repelled';say(s,blue?'Relief arrives. Stonegate holds.':'The assault breaks. Stonegate holds.');}
 }else{
  if(s.keep>=1){s.won=true;s.mode='ended';say(s,'Stonegate is yours.');}
  if(!blue&&!s.won&&!global.FieldPursuit?.pending?.(s)){s.failed=true;s.mode='ended';say(s,'Your army has broken.');}
 }
 if(s.foundation&&s.mode==='battle')global.RiverChampions?.tick(s,{visible:(st,team,t)=>canObserve(st,team,t.x,t.y,t),say:sayFor(s)});
}
const foe=(s,o)=>s.squads.find(v=>v.id===o.params.target);
/** An order in words. */
function intent(s,o){
 const g=o.params;
 if(o.type==='ATTACK')return 'Attack '+(foe(s,o)?.name||'target');
 if(o.type==='SECURE')return g.target==='gatehouse'?'Secure gatehouse':g.target==='keep'?'Take the keep':'Advance · '+g.target;
 if(o.type==='ASSAULT_GATE')return 'Attack inner gate';
 if(o.type==='CROSS')return 'Cross to the wall';
 if(o.type==='ATTACK_MOVE')return 'Attack-move';
 if(o.type==='GUARD')return g.friend?(g.reinforce?'Supporting ':'Guarding ')+(s.squads.find(v=>v.id===g.friend)?.name||'a squad'):'Guarding this ground';
 if(o.type==='RETREAT')return 'Retreating';
 if(o.type==='WAIT')return 'Waiting '+Math.ceil(g.seconds-(o.elapsed||0)-1e-9)+'s';
 return o.type==='MOVE'?'Redeploy':'';
}
/** What the squad is doing now: routing, climbing, crewing, unreachable, fighting, losing (contact),
 * reforming, moving or holding. */
function condition(s,q){
 if(q.rout)return 'routing';
 if(q.inBuilding)return 'garrisoned';
 if(q.pullRisk>.3)return 'pulling through';
 if(q.contactRead?.flank&&q.contactRead?.front)return 'refusing flank';
 if(q.chokeHeld)return 'lane blocked';
 if(q.travel)return 'climbing';
 if(current(q)?.type==='CREW')return 'crewing';
 if(q.blocked&&current(q))return 'unreachable';
 if(q.brokenFormation)return q.givingGround?'giving ground':'formation broken';
 if(q.stairActive)return 'filing';
 if(March?.reforming(s,q))return 'reforming';
 const broken=q.units.filter(u=>u.hp>0&&s.time<u.disorder).length;
 if(broken>=Math.max(CFG.facing.flankedMin,count(q)*CFG.facing.flankedShare))return 'flanked';
 const bow=q.role==='archers'&&q.ammo>0;
 if(s.time-q.contactAt<(bow?CFG.report.contact.shooting:CFG.report.contact.melee))return 'fighting';
 if(current(q)?.type==='ATTACK'&&q.touched===current(q).params.target)return 'losing';
 if((!March?.fieldMarching(q)&&March?.wheeling(q))||(q.wanted!=null&&Math.abs(turnBy(q.face,q.wanted))>.35))return 'turning';
 if(s.time<(q.reformUntil||0)||s.time-q.looseAt<CFG.report.reformLinger)return 'reforming';
 return q.moving?'moving':'holding';
}
/** The condition and the order in words, for cards and the command bar. */
function label(s,q){
 const state=condition(s,q),o=current(q),behind=q.orders.length-1,waiting=behind>0?' (+'+behind+' queued)':'';
 if(state==='routing')return 'Routing';
 if(state==='garrisoned')return 'Garrisoned · '+(Town.at(s,q.inBuilding)?.name||'Building');
 if(state==='pulling through')return 'Pulling through · exposed';
 if(state==='refusing flank')return 'Front held · refusing flank';
 if(current(q)?.type==='ATTACK'&&q.role==='cavalry'&&foe(s,current(q))?.rout)return 'Pursuing routed troops';
 if(state==='lane blocked')return 'Lane blocked · clear the defender';
 const stage=marketPost(s,q);if(stage)return stage.waiting?'Waiting for a clear market lane':'Forming up · '+M.marketStaging.slots.find(p=>p.key===stage.key).label;
 if(state==='climbing')return (q.travel.kind==='ladder'?'Climbing ':q.travel.kind==='tower'?'Crossing ':q.z>p(q.travel.to).z?'Descending stairs ':'Climbing stairs ')+q.crossed+'/'+count(q)+waiting;
 if(state==='crewing'){const c=status(s,o.params.target);return c?.crew===q.id?(global.StoneCraft.statusLabel(c)||'Crewing')+' · '+c.name:'Crew released';}
 if(state==='unreachable'){
  const goal=o.type==='ATTACK'?foe(s,o)?.name||'the target':o.type==='CROSS'?'the wall':o.type==='ASSAULT_GATE'?'the inner gate':'the destination';
  return 'Cannot reach '+goal+' · '+(q.why||'no way through')+waiting;
 }
 const bow=q.role==='archers'&&q.ammo>0;
 const words={'giving ground':'Giving ground','formation broken':'Formation broken',fighting:bow?'Shooting':'Fighting',losing:'Losing contact',flanked:'Flanked',filing:'Stairs · Two files',turning:'Turning',reforming:'Reforming',moving:'Moving',holding:'Holding'}[state];
 const headline=March?.fieldMarching(q)&&['moving','turning','reforming'].includes(state)?'Marching':words;
 const aim=o?intent(s,o):q.ai||'';
 return (aim?headline+' · '+aim:headline)+waiting;
}
/** An order in words, for the queue list. */
function describe(s,o){
 const g=o.params;
 if(o.type==='MOVE')return 'March';
 if(o.type==='HOLD')return 'Hold';
 if(o.type==='CHANGE_FORMATION')return 'Form '+F.get(g.name).name;
 if(o.type==='CREW')return 'Crew the '+(status(s,g.target)?.name||g.target);
 if(o.type==='FLEE')return 'Flee';
 return intent(s,o);
}
function goalOf(s,o){
 const g=o.params;
 if(o.type==='GUARD'&&g.friend){const f=s.squads.find(v=>v.id===g.friend);return f&&count(f)?[f.x,f.y]:null;}
 if(o.type==='ATTACK'){const e=foe(s,o);return e&&count(e)?[e.x,e.y]:null;}
 if(o.type==='CREW'){const c=status(s,g.target);return c?[c.x,c.y]:null;}
 return g.x!=null?[g.x,g.y]:N[g.key]?N[g.key].slice(0,2):null;
}
/** Where a squad's orders lead, for drawing them: the points still to walk, the attacked squad,
 * whether the way is closed, and the queued points. Null when no order leads anywhere.
 * An order that has not run yet (given while paused or deploying) is routed here. */
function course(s,q){
 if(!count(q))return null;
 const o=current(q),goal=o&&goalOf(s,o);
 const marks=q.orders.map((next,index)=>({index,type:next.type,point:goalOf(s,next),movable:['MOVE','ATTACK_MOVE','GUARD','RETREAT'].includes(next.type)&&!next.params.friend})).filter(m=>m.point);
 const queued=marks.filter(m=>m.index>0).map(m=>m.point);
 if(!goal)return queued.length?{type:o?.type,points:[[q.x,q.y]],target:null,blocked:false,queued,marks}:null;
 const target=o.type==='ATTACK'?foe(s,o):null,key=target?target.node:o.params.key;
 let path=q.path,blocked=!!q.blocked;
 if(!q.sig&&!q.travel&&key&&key!==q.node){
  path=route(s,q.node,key,q);
  blocked=!path.length&&!(target&&q.z===0&&target.z===0&&q.x<M.openFieldX&&target.x<M.openFieldX);
 }
 const points=[[q.x,q.y]];
 if(!blocked){
  for(const hop of path)points.push(N[hop.key].slice(0,2));
  // The last node of a route gives way to the exact goal.
  if(path.length&&path.at(-1).key===key)points.pop();
 }
 points.push(goal);
 return {type:o.type,points,target,blocked,queued,marks};
}
// Standing missions select destinations, then go through normal battle orders.
const willLocations={market:{label:'Market Square',key:'hold'},keep:{label:'Inner Keep',key:'keep'},
 north:{label:'North Wall',key:'nwall'},south:{label:'South Wall',key:'swall'},
 inner:{label:'Inner Gate',key:'ig'}};
const willNode=(key,label,wait)=>N[key]?{key,...p(key),label,wait}:null;
const willOpen=(s,q)=>q.team==='red'||s.gates.outer<=0||(s.foundation&&s.gates.breach<=0&&q.role!=='cavalry')||q.z===1||
 (q.role!=='cavalry'&&s.craft.some(c=>global.StoneCraft.routeReady(c)));
function willPoint(point,q){
 if(point.x<28||point.x>1065||point.y<42||point.y>(M.size?M.size.height-23:620))return null;
 const result=moveParams(point.x,point.y);
 if(q.role==='cavalry'&&N[result.key]?.[2])return null;
 return {key:result.key,z:N[result.key]?.[2]||0,x:point.x,y:point.y,label:'map marker'};
}
function willObjective(s,q,id){
 const selected=id==='next'?(q.team==='red'?(s.gatehouse>=1||s.gates.inner<=0?'keep':'market'):(s.gatehouse>=1?'keep':'market')):id;
 const goal=willLocations[selected];if(!goal)return null;
 if(!willOpen(s,q)&&!['north','south'].includes(selected))return willNode('lg','outer gate approach','Waiting for an opening');
 if(selected==='keep'&&q.team==='blue'&&s.gatehouse<1)return willNode('hold','Market Square');
 return willNode(goal.key,goal.label);
}
const missionAdapter={
 known:id=>Object.hasOwn(willLocations,id),
 point:willPoint,
 clear:q=>{if(current(q)?.willOrder){q.orders=[];reset(q);}},
 hasPlan:(s,q)=>Boolean(s.plans?.items.some(x=>x.squadId===q.id&&!['done','completed','complete','cancelled','failed','blocked'].includes(x.status))),
 objective:willObjective,
 sweep:(s,q)=>q.team==='red'?willNode(s.gatehouse>=1?'ig':'hold',s.gatehouse>=1?'inner approach':'market approach'):
  !willOpen(s,q)?willNode('lg','outer gate approach','Watching the gate · no visible foe'):willObjective(s,q,'next'),
 targetable:(s,q,e,bow)=>count(e)>0&&!e.inBuilding&&(!e.rout||q.role==='cavalry')&&
  (bow||q.z===e.z)&&canReach(s,q,e,bow)&&(!GEO||GEO.visible(s,e))&&
  (!s.foundation||canObserve(s,q.team,e.x,e.y,e,q)),
 reachable:(s,q,d)=>d.key===q.node||route(s,q.node,d.key,q).length>0,
 issue:(s,q,kind,target,scale)=>{
  const motion=kind==='move',attack=kind==='attack';
  const goal=motion?{key:target.key,x:target.x,y:target.y,pace:pace(q)*scale}:attack?{target:target.id}:{};
  if(motion&&GEO&&GEO.obstructed(s,q,goal.x,goal.y)){delete goal.x;delete goal.y;}
  q.will.issuing=true;
  let ok;try{ok=issueOrder(s,q,make(motion?'MOVE':attack?'ATTACK':'HOLD',goal));}finally{delete q.will.issuing;}
  if(ok&&current(q)){
   current(q).willOrder=true;
   if(attack&&q.will.posture==='aggressive'&&q.role==='cavalry'&&scale>1&&dist(q,target)>49&&
      canHorseCharge(q)&&target.z===0&&(!s.foundation||Weather.charge(s,q)>.78)&&
      (!Flow||Flow.direct(s,q,q.x,q.y,target.x,target.y)))active(s,q);
  }
  return ok;
 }
};
function standingOrder(s,q,on,spec){
 if(!on){missionAdapter.clear(q);return Will.set(s,q,false);}
 return spec?Will.configure(s,q,spec,missionAdapter):Will.set(s,q,true);
}
function resolvePlan(leg,q,s){
 const a=leg.params||{},target=a.target&&s.squads.find(e=>e.id===a.target&&e.team!==q.team&&count(e)&&canObserve(s,q.team,e.x,e.y,e));
 if(target)return {key:target.node,x:target.x,y:target.y};
 if(a.target)return null;
 if(leg.kind==='hold')return {key:q.node,x:q.x,y:q.y};
 if(a.key&&N[a.key])return {key:a.key,x:a.x,y:a.y};
 if(!Number.isFinite(a.x)||!Number.isFinite(a.y))return null;
 const dest=moveParams(a.x,a.y);
 if(GEO&&N[dest.key][2]===0&&!GEO.obstructed(s,q,a.x,a.y)){dest.x=a.x;dest.y=a.y;}
 return dest;
}
// Preview the routes the engine actually evaluates; an unopened gate isn't a usable road.
function previewPlan(s,q,legs){
 let at={key:q.node,x:q.x,y:q.y},stalled=false;
 return legs.map(leg=>{
  const dest=resolvePlan(leg,q,s);
  if(!dest||stalled)return {status:'blocked',points:[[at.x,at.y]],reason:'Previous waypoint is unreachable.'};
  const same=at.key===dest.key;
  const open=same?[]:route(s,at.key,dest.key,q);
  const possible=open.length||same?open:route(s,at.key,dest.key,q,true);
  const condition=Boolean(leg.conditions?.length);
  const status=!same&&!possible.length?'blocked':condition||!same&&!open.length?'conditional':'open';
  const end=[dest.x??N[dest.key][0],dest.y??N[dest.key][1]];
  const points=[[at.x,at.y],...possible.map(h=>N[h.key].slice(0,2))];
  if(status==='blocked'||Math.hypot(points.at(-1)[0]-end[0],points.at(-1)[1]-end[1])>1)points.push(end);
  stalled=status==='blocked';at={key:dest.key,x:end[0],y:end[1]};
  return {status,points,reason:status==='blocked'?'No route for this squad.':status==='conditional'?'Waiting on route or trigger.':null};
 });
}
const planEnv={resolve:resolvePlan,count,route,momentum:(s,q)=>Weather.charge(s,q)};
const planAdapter={
 squad:(s,id)=>s.squads.find(x=>x.id===id),
 check:(s,q,c,leg)=>Foundation.check(s,M,q,c,leg,planEnv),
 issue:(s,q,leg,plan)=>{
  const params=resolvePlan(leg,q,s);
  if(!params||!count(q)||q.rout||q.travel)return {ok:false,reason:'Squad not ready.'};
  const charging=leg.kind==='charge';
  if(charging&&(q.role!=='cavalry'||q.actionUntil>s.time))return {ok:false,reason:'Cavalry charge is not ready.'};
  const target=leg.params?.target&&s.squads.find(v=>v.id===leg.params.target&&v.team!==q.team&&count(v));
  const order=target&&['attack','charge'].includes(leg.kind)?make('ATTACK',{target:target.id}):
   leg.kind==='hold'?make('HOLD'):leg.kind==='attack'?make('ATTACK_MOVE',params):make('MOVE',params);
  if(!issueOrder(s,q,order))return {ok:false,reason:'Order refused by the battle.'};
  const token=String(plan.id??'plan')+':'+s.time.toFixed(5);
  q.orders[0].planToken=token;
  if(charging){
   F.set(s,q,'wedge');
   q.chargeUntil=s.time+Math.max(4.8,CFG.ability.charge.lasts);
   q.actionUntil=s.time+CFG.ability.charge.again;
  }
  return {ok:true,token};
 },
 progress:(s,q,leg,token)=>{
  const live=q.orders.find(x=>x.planToken===token);
  if(!live)return leg.params?.target&&!s.squads.some(v=>v.id===leg.params.target&&count(v))?'done':'cancelled';
  if(leg.kind==='hold'||live.status==='done')return 'done';
  if(q.blocked&&!q.travel)return {status:'blocked',reason:q.why||'This route is blocked.'};
  return 'active';
 },
 stop:(s,q,plan)=>{if(q?.orders[0]?.planToken?.startsWith(String(plan.id)+':'))hold(s,q);},
 report:()=>{}
};
const maneuverAPI={
 issue:issueOrder,say,
 sees:(s,team,target)=>canObserve(s,team,target.x,target.y,target),
 reaches:(s,q,target)=>target.node===q.node||route(s,q.node,target.node,q).length>0,
 point:(s,q,x,y)=>{
  if(GEO.obstructed(s,q,x,y))return null;
  const d=moveParams(x,y);const point={key:d.key,x,y,z:0};
  if(N[d.key]?.[2]||M.roomAt(x,y,0)!==M.roomAt(N[d.key][0],N[d.key][1],0))return null;
  if(d.key!==q.node&&!route(s,q.node,d.key,q).length)return null;
  if(!canReach(s,{...p(d.key),team:q.team},point,false))return null;
  if(s.foundation&&Ground?.blocksMove(s,q,p(d.key),point))return null;
  return point;
 }
};
function maneuver(s,o){
 const api=global.RiverManeuvers;if(!api)return false;
 if(o.kind==='cancel')return api.cancel(s,maneuverAPI);
 const ok=api.issue(s,o,maneuverAPI);
 if(!ok)say(s,'Maneuver unavailable. Check the squads, the visible target, and the route.');
 return ok;
}
function canObserve(s,team,x,y,target={x,y,z:0},observer=null){
 target={...target,z:target.z??0};
 const scouts=observer?[observer]:s.squads.filter(q=>q.team===team);
 if(target.inBuilding&&!observer?.inBuilding)return false;
 return scouts.some(q=>q&&count(q)&&!q.rout&&dist(q,target)<(q.scout?166:q.z===1?200:120)*(Weather?.sight(s)||1)&&
   (q.z===target.z||q.z===1||target.z===1)&&(target.cloudSurface||!Ground?.blocksSight(s,q,target))&&
   GEO.reach(s,q,target,true,q.inBuilding,target.inBuilding));
}
const groundHooks=s=>({move:(q,x,y,site)=>issueOrder(s,q,make('MOVE',site?.key?{key:site.key,x,y}:moveParams(x,y))),
 hold:q=>hold(s,q),visible:(team,x,y,target)=>canObserve(s,team,x,y,target),say:m=>say(s,m),wind:Weather.drift(s,1)});
const dispatchHooks=s=>({visible:(st,team,observer,target)=>canObserve(st,team,target.x,target.y,target,observer),
 submit:(st,spec)=>Plans.submit(st,spec,planAdapter),report:(st,event)=>event?.text&&say(st,'Dispatch received: '+event.text),obstacles:(st,r)=>(Ground?.view(st,player(st),groundHooks(st))?.barricades||[]).filter(v=>dist(v,r)<r.radius)});
const crossingHooks=s=>({fall:(st,q,u,height,landing)=>{
 if(u.fall||u.hp<=0)return false;
 const effect=Motion.fallImpact(height);if(!effect)return false;
 if(GEO.obstructed(st,q,landing.x,landing.y))return false;
 u.fall={...effect,start:st.time,x0:u.x,y0:u.y,x:landing.x,y:landing.y};u.weaponPose=null;return true;
 },say:(st,msg)=>say(st,msg),visible:(st,team,t)=>canObserve(st,team,t.x,t.y,{...t,z:0}),
 line:(st,p,t)=>!Ground?.blocksSight(st,p,t)&&GEO.reach(st,p,{...t,z:0},true),
 damageCraft:(st,t,amount)=>{t.hp=Math.max(0,t.hp-amount);if(t.hp<=0){const crew=st.squads.find(q=>q.id===t.crew);if(crew?.orders[0]?.params.target===t.id)halt(st,crew);t.crew=null;t.status='destroyed';}}
});
function foundationAction(s,o){
 if(!Foundation||!Plans||s.mode==='ended')return false;
 let r=false;
 const who=player(s),q=s.squads.find(v=>v.id===o.squadId&&v.team===who);
 const action=({cancel:'cancelPlan','ballista-post':'ballistaPost','ballista-shot':'ballistaShoot','breach-shot':'bombard'})[o.action]||o.action;
 if(action==='enable'){
  if(s.mode!=='deploy'||s.foundation)return false;
  s.foundation=true;Weather.init(s,M,'dry');Ground?.init(s,M.groundTactics);Cross?.init(s,M);Cross?.deployWall(s,M,{place});
  if(s.scenario==='defense'&&['stores','rally'].includes(o.campaignPrep)){
   s.campaignPreparation=o.campaignPrep;
   if(o.campaignPrep==='rally'){s.defenseDeadline=62;say(s,'Campaign relief pact: allied relief arrives eight seconds earlier.');}
   else{
    const bows=s.squads.find(q=>q.id==='redbow'&&q.team==='red');
    if(bows)bows.ammo+=24;
    const ballista=s.crossings?.ballistae.find(v=>v.team==='red');
    if(ballista)ballista.ammo+=2;
    say(s,'Campaign stores: 24 extra arrows for Court Bows and two ballista bolts.');
   }
  }
  if(s.scenario==='defense'&&o.campaignTravel){
   s.campaignTravel=o.campaignTravel;
   if(s.campaignTravel.arrival==='late')s.defenseDeadline+=8;
   const bows=s.squads.find(v=>v.id==='redbow'&&v.team==='red');
   const rear=Array.isArray(s.campaignTravel.rear)?new Set(s.campaignTravel.rear.filter(k=>/^bows:[1-7]$/.test(k)).slice(0,2)).size:0;
   if(!s.campaignTravel.siegeColumn&&bows&&rear&&bows.units.length>rear+1){bows.units=bows.units.slice(0,-rear);bows.n=bows.units.length;place(s,bows);}
  }
  const base=s.squads.find(v=>v.team===who&&v.role==='swords'),node=who==='blue'?'field':'yard',spot=p(node);
  const scout={...base,king:undefined,pursuit:undefined,regroup:undefined,type:'scout',id:'scout',name:'Scout Detachment',scout:true,x:spot.x-29,y:spot.y-21,z:0,node,n:5,orders:[],path:[],formation:'loose',units:Array.from({length:5},(_,i)=>({i,x:spot.x,y:spot.y,z:0,angle:base.face,hp:13,cd:i*.09,disorder:0}))};
  s.squads.push(scout);global.SiegeShortKings?.registerScout(s,scout);place(s,scout);
  if(s.campaignTravel?.scouted===true){const gate=p(M.orderNodes.outer);const dir=Number.isFinite(gate?.x)?Math.sign(gate.x-scout.x):1;scout.x+=dir*15;place(s,scout);}
  if(s.scenario==='defense')initCampaignColumn(s,s.campaignTravel?.siegeColumn);
  Dispatch?.init(s,M.commandPost,{mode:o.mode||'direct',team:who});s.drillVariant=o.variant===1?1:0;return true;
 }
 if(!s.foundation)return false;
 if(action==='acknowledgeReserve'){if(!s.campaignColumn?.notice)return false;s.campaignColumn.notice=false;return true;}
 if(action==='weather')return s.mode==='deploy'&&['dry','rain'].includes(o.mode)&&Boolean(Weather.setMode(s,o.mode));
 if(action==='mode'){if(s.mode!=='deploy'||!['direct','command','academy'].includes(o.mode))return false;Dispatch?.init(s,M.commandPost,{mode:o.mode,team:who});s.drillVariant=o.variant===1?1:0;return true;}
 if(action==='plan'){
  const raw=o.spec||o,owned=s.squads.find(v=>v.id===raw.squadId&&v.team===who);
  if(!owned)return false;
  r=Plans.submit(s,{squadId:owned.id,team:who,source:raw.source,legs:raw.legs,delay:raw.source==='dispatch'?2.2:0},planAdapter);
 }
 if(action==='cancelPlan')return Boolean(Plans.cancel(s,o.planId||o.id,planAdapter));
 if(action==='ground')r=Ground?.issue(s,who,o.order||{type:o.kind,siteId:o.siteId,squadId:q?.id},groundHooks(s));
 if(action==='ballistaPost')r=Cross?.setPost(s,who,o.id);
 if(action==='ballistaShoot')r=Cross?.shoot(s,who,s.craft.find(c=>c.id===(o.id||o.targetId)),crossingHooks(s));
 if(action==='bombard')return (who==='blue'&&o.id===M.foundation.breach.id||who==='red'&&craftTarget(s,o.id))&&siegeShot(s,{kind:'catapult',building:o.id});
 if(action==='ride'){if(s.mode!=='battle')return false;r=Dispatch?.ride(s);}
 if(action==='championsReply')return global.RiverChampions?.reply(s,o,sayFor(s))??false;
 if(action==='captainReply')return global.RiverCaptain?.reply(s,M,o,{ride:Dispatch.ride})===true;
 if(action==='captainDeliver')return global.RiverCaptain?.deliver(s,o.nonce,{issue:(st,a)=>{
  const squad=st.squads.find(q=>q.id===a.squad&&q.team===who);
  if(!squad||!count(squad)||squad.travel||squad.rout||['CREW','CROSS'].includes(squad.orders[0]?.type))return false;
  const k=a.params.key;if(k&&k!==squad.node&&!route(st,squad.node,k,squad).length)return false;
  const ok=issueOrder(st,squad,make(a.type,a.params));
  if(ok)Plans.cancelSquad(st,squad.id,planAdapter,'replaced by captain’s orders');
  return ok;
 }})===true;
 if(action==='reply')r=Dispatch?.reply(s,o.choiceId||o.id,dispatchHooks(s));
 if(action==='academyNote')return Boolean(Dispatch?.predict(s,o.routeId));
 if(r?.reason&&!r.ok)say(s,r.reason);
 return r===true||Boolean(r?.ok);
}
function foundationView(s){
 if(!s.foundation)return {enabled:false};
 const who=player(s),status=Cross?.wallStatus?.(s,who);
 const visibleRivals=status?s.squads.filter(q=>q.team!==who&&!q.inBuilding).reduce((n,q)=>n+q.units.filter(u=>u.hp>0&&u.z===1&&!u.fall&&canObserve(s,who,u.x,u.y,{...u,z:1})).length,0):0;
 const wall=status?{capacity:status.capacity,occupied:Math.min(status.capacity,status.friendly+visibleRivals),partial:true}:null;
 return {enabled:true,wall,weather:Weather.status(s),plans:Plans.list(s,who),dispatch:Dispatch?.view(s),ground:Ground?.view(s,who,groundHooks(s)),
  nativeDispatches:(s.nativeDispatches||[]).filter(d=>!d.delivered),drillVariant:s.drillVariant,
  openings:M.foundation.openings.map(o=>({...o,open:s.gates[o.hpKey]<=0})),
  crossings:Cross?.view(s,who),ballista:Cross?.ballistaStatus(s,who),ballistaPosts:M.ballistaPosts.filter(o=>o.team===who),
  craft:s.craft.filter(c=>c.enabled&&who==='red'&&canObserve(s,who,c.x,c.y)).map(c=>({id:c.id,label:c.name,x:c.x,y:c.y,status:c.status})),
  breach:Foundation.target(M,s,M.foundation.breach.id),scoutId:'scout'};
}
global.StoneBattle={fresh,step,maneuver,combatStyle,ramCrew,ramCrewCheck,shieldPush,arrowSeconds,marketPost,reinforcePost,foundationAction,foundationView,canObserve,
 foundationVisible:(s,q,u=q)=>!s.foundation||q.team===player(s)||canObserve(s,player(s),u.x,u.y,{x:u.x,y:u.y,z:u.z,inBuilding:q.inBuilding}),execute,garrison,townLeave,siegeShot,issueOrder,attackMove,guard,retreat,removeOrder,editOrder,landing,pace,footprint,describe,moveParams,previewPlan,groundOrder,command,hold,halt,wait,turn,queue,formation,active,count,label,condition,course,route,N,say,layerPreview,applyLayer,commitReserve,atWill:standingOrder,willGoals:willLocations,defenseView,defenseOrder,initiativePost:Will.footprint,clash:Clash.meter,rally:(s,q)=>{if(s.mode!=='battle')return false;const ok=rallyCue(s,q);if(ok)say(s,q.name+' rallies.');return ok;}};
})(typeof window==='undefined'?globalThis:window);

;
/* Experimental autonomous battle moves. Personality chooses intent; the battle
   engine owns clearance, hit tests, casualties and morale. */
(function(root){
'use strict';
const kit={
 swords:[['thrust','Straight thrust'],['cut','Broad cut'],['shield','Shield catch']],
 spears:[['pike-jab','Pike jab'],['pike-brace','Pike brace'],['pike-reset','Give ground and reset'],['pike-parry','Cross-pike parry']],
 archers:[['quick','Quick shot'],['aimed','Aimed shot'],['bow-step','Shoot and step back']],
 cavalry:[['lance','Lowered lance'],['mounted-shield','Mounted shield catch'],['wheel','Pass and wheel']],
 commander:[['command-thrust','Leading thrust'],['command-cut','Sweeping cut'],['command-counter','Shield and counter'],['command-rally','Rally the line'],['command-withdraw','Order a withdrawal']]
};
const labels=Object.assign(Object.fromEntries(Object.values(kit).flat()),{'long-thrust':'Longsword thrust','long-cut':'Longsword cut','long-parry':'Longsword parry'});
function role(q,u){return q.type==='line'&&q.role==='swords'&&u.i===0?'commander':q.role;}
const state=new WeakMap();
function get(u){let r=state.get(u);if(!r){r={count:0,lastGuard:-30};state.set(u,r);}return r;}
const bold=t=>t==='Ambitious'||t==='Keen';
const cautious=t=>t==='Guardian'||t==='Measured'||t==='Pragmatist';
function roll(u,r,seed=0){let h=(seed|0)^((u.i+1)*2654435761)^((r.count+1)*2246822519);for(const c of u.id??'')h=Math.imul(h^c.charCodeAt(0),16777619);h=(h^h>>>16)>>>0;return h/4294967296;}
function attack(q,u,o={}){
 const r=get(u),person=u.trait,d=o.distance??0,t=o.time??0,p=roll(u,r,o.seed);
 if(role(q,u)==='commander'){
  if(t-r.lastGuard<1.35)return 'command-counter';
  return p<(bold(person)?.31:cautious(person)?.68:.52)?'command-thrust':'command-cut';
 }
 if(q.role==='swords')return p<(bold(person)?.26:cautious(person)?.72:.51)?'thrust':'cut';
 if(q.role==='spears'){
  if(o.enemyRole==='cavalry'&&(q.formation==='pike'||cautious(person)))return 'pike-brace';
  if(d<9.5&&(u.hp<10||cautious(person)&&p<.50))return 'pike-reset';
  return 'pike-jab';
 }
 if(q.role==='archers'){
  if(d<78&&o.enemyRole!=='archers'&&(cautious(person)||p<.42))return 'bow-step';
  if(d>=115||d>=70&&(cautious(person)?p<.75:p<.34))return 'aimed';
  return 'quick';
 }
 if(q.role==='cavalry'){
  if(o.clear&&(bold(person)?p<.80:cautious(person)?p<.27:p<.52))return 'wheel';
  return 'lance';
 }
 return null;
}
function guard(q,u,t,seed){
 const r=get(u),type=role(q,u);
 const id=u.longSword?'long-parry':type==='commander'?'command-counter':type==='swords'?'shield':type==='cavalry'?'mounted-shield':type==='spears'?'pike-parry':null;
 if(!id||t-r.lastGuard<1.0)return null;
 const p=roll(u,r,seed^Math.floor(t*7));
 return (cautious(u.trait)?p<.69:bold(u.trait)?p<.32:p<.51)?id:null;
}
function set(u,id,t,via){
 if(!id||!labels[id])return;
 const r=get(u);r.count++;r.last={id,title:labels[id],at:t,via};
 if(via==='guard')r.lastGuard=t;return r.last;
}
const last=u=>state.get(u)?.last??null;
function drawPlan(u,v,t){
 const r=get(u);
 if(r.aim&&r.aim.target===v&&t<=r.aim.until+.75){
  if(t<r.aim.until)return r.aim;
  r.aim=null;return null;
 }
 r.aim={target:v,start:t,until:t+.20,angle:Math.atan2(v.y-u.y,v.x-u.x)};
 return r.aim;
}
const aimPose=(u,t)=>{const v=state.get(u)?.aim;return v&&v.target.hp>0&&v.start<=t&&t<v.until?v:null;};

const recovery={'long-thrust':1.02,'long-cut':1.18,thrust:.92,cut:1.09,'command-thrust':.92,'command-cut':1.08,'command-counter':.85,'pike-jab':.95,'pike-brace':1.10,'pike-reset':1.08,quick:.81,aimed:1.21,'bow-step':1.05,lance:1,wheel:1.19};
function gap(s,q,u,v,spaced=false){
 const G=root.RiverGeometry;
 const d=Math.hypot(v.x-u.x,v.y-u.y)||1,fx=(v.x-u.x)/d,fy=(v.y-u.y)/d;
 const sign=(u.i%2?1:-1)*(q.team==='blue'?1:-1);
 for(const turn of spaced?[1]:[sign,-sign]){
  const near=spaced?7.5:12, far=spaced?8.5:14;
  const p=[{x:u.x-fy*turn*near+fx*5,y:u.y+fx*turn*near+fy*5},
           {x:v.x-fy*turn*far+fx*11,y:v.y+fx*turn*far+fy*11}];
  if(p.every(a=>!G?.obstructed(s,q,a.x,a.y)&&s.squads.every(g=>g.units.every(w=>w===u||w===v||w.hp<=0||Math.hypot(w.x-a.x,w.y-a.y)>10))))
   return p;
 }
 return null;
}
function aftermath(s,q,u,v,id,path,requested=false){
 const r=get(u), d=Math.hypot(v.x-u.x,v.y-u.y)||1, fx=(v.x-u.x)/d,fy=(v.y-u.y)/d;
 if(id==='wheel'&&path?.length)r.recover={kind:id,until:s.time+1.55,requested,steps:path.slice(),angle:Math.atan2(fy,fx)};
 if(id==='bow-step'||id==='pike-reset'){
  const reach=id==='bow-step'?9:4;
  r.recover={kind:id,until:s.time+.43,requested,steps:[{x:u.x-fx*reach,y:u.y-fy*reach}],angle:Math.atan2(fy,fx)};
 }
}
function footwork(s,q,u){
 const r=state.get(u),f=r?.recover;
 if(!f||f.until<=s.time||q.rout||q.playerUntil>s.time&&!f.requested||q.travel||u.hp<=0)return null;
 while(f.steps[0]&&Math.hypot(f.steps[0].x-u.x,f.steps[0].y-u.y)<1.8)f.steps.shift();
 const p=f.steps[0];if(!p||root.RiverGeometry?.obstructed(s,q,p.x,p.y)){r.recover=null;return null;}
 if(f.kind==='wheel'&&s.squads.some(g=>g.units.some(v=>v!==u&&v.hp>0&&Math.hypot(v.x-p.x,v.y-p.y)<6.0))){r.recover=null;return null;}
 return {at:p,face:f.kind==='wheel'?Math.atan2(p.y-u.y,p.x-u.x):f.angle,noAttack:true,local:true};
}
root.FightingMoves={kit,role,labels,attack,guard,set,last,recovery,gap,aftermath,footwork,drawPlan,aimPose};
})(typeof window==='undefined'?globalThis:window);

;
/* Gate Ward field orders for bows. Native Riverbend still owns line-of-sight,
   friendly lanes, facing, damage, projectile flight, ammunition and cooldowns. */
(function(root){
'use strict';
const B=root.StoneBattle,C=root.StoneConfig,G=root.RiverGeometry;
const names={'archer-aim':'aim','archer-volley':'volley','archer-skirmish':'skirmish','archer-hold':'hold'};
const labels={free:'Loose fire',aim:'Aimed fire',skirmish:'Skirmish',hold:'Hold fire'};
const aimByUnit=new WeakMap();
const usable=(m,q)=>['field','siege'].includes(m?.scenario)&&m.policy==='reactive'&&q?.role==='archers';
const live=(s,u)=>u.hp>0&&!(u.downUntil>s.time)&&!u.fall;
const active=q=>q.orders?.[0];
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const facing=(from,to,angle=from.angle)=>Math.abs(delta(Math.atan2(to.y-from.y,to.x-from.x),angle))<=C.facing.arc;
const groundTarget=(s,q,e)=>e.team!==q.team&&!e.rout&&!e.inBuilding&&e.z===q.z&&B.count(e)>0;
function friendBlocks(u,v,friends){
 const dx=v.x-u.x,dy=v.y-u.y, dd=dx*dx+dy*dy;
 if(dd<.01)return true;
 return friends.some(w=>{
  if(w===u||w.hp<=0||w.z!==u.z)return false;
  const ax=w.x-u.x,ay=w.y-u.y,t=(ax*dx+ay*dy)/dd;
  return t>.06&&t<.42&&Math.hypot(ax,ay)<35&&(ax-t*dx)**2+(ay-t*dy)**2<3.2**2;
 });
}
function candidates(m,q,v,api){
 const s=m.s,allies=s.squads.filter(a=>a.team===q.team&&!a.inBuilding).flatMap(a=>a.units);
 return q.units.flatMap(u=>{
  if(!live(s,u)||u.cd>.45||u.z!==q.z)return [];
  const range=(u.z===1?C.ranged.wallRange:C.ranged.range)+(active(q)?.type==='ATTACK'?C.ranged.ordered:0);
  const target=v.units.filter(k=>live(s,k)&&api.dist(u,k)<=range&&facing(u,k,u.angle??q.face)&&G.reach(s,u,k,true)&&!friendBlocks(u,k,allies))
    .sort((a,b)=>api.dist(u,a)-api.dist(u,b))[0];
  return target?[[u,target]]:[];
 });
}
function startVolley(m,q,api,requested){
 const s=m.s, min=Math.min(C.ability.volley.minAmmo,Math.max(2,B.count(q)));
 if(q.bowVolley||B.count(q)<2||s.time<(q.bowVolleyAgain??0)||q.ammo<min)return false;
 q.bowVolley={stage:'waiting',at:s.time,deadline:s.time+3.5,requested};
 if(requested)api.story(m,q,null,q.name+' queues a volley and waits for clear shots.','archer-volley-queued',0);
 return true;
}
function clearAim(q){for(const u of q.units)aimByUnit.delete(u);}
function command(m,q,action,api){
 if(!usable(m,q)||m.scenario!=='siege'&&q.team!=='blue'||!api.available(q)||m.done||!Object.hasOwn(names,action))return false;
 const type=names[action];
 if(type==='volley')return startVolley(m,q,api,true);
 q.archerStyle=type;q.archerManual=true;
 delete q.bowVolley;q.volleyUntil=0;clearAim(q);
 api.story(m,q,null,q.name+' takes up '+labels[type].toLowerCase()+'.','archer-style',0);
 return true;
}
function ownsOrder(m,q){
 return usable(m,q)&&q.archerFallbackUntil>m.s.time&&active(q)?.type==='RETREAT'&&active(q).status!=='done';
}
function fallback(m,q,enemy,api){
 const s=m.s;
 if((m.scenario==='field'&&!api.mayFallback?.(m,q))||q.archerStyle!=='skirmish'||q.bowVolley||q.playerUntil>s.time||q.regroup||q.pursuit||q.brokenFormation||q.travel||q.inBuilding||ownsOrder(m,q)||
    s.time<(q.archerFallAgain??0)||!enemy||api.dist(q,enemy)>52||enemy.role==='archers')return false;
 const D=(p)=>api.dist(p,enemy);
 const [dx,dy]=api.norm(q.x-enemy.x,q.y-enemy.y);
 const screen=s.squads.filter(a=>a!==q&&a.team===q.team&&a.z===q.z&&!a.inBuilding&&!a.travel&&!a.brokenFormation&&
    ['swords','spears'].includes(a.role)&&api.available(a)&&api.dist(q,a)<105);
 const protectedSpots=screen.map(a=>{
  const [sx,sy]=api.norm(a.x-enemy.x,a.y-enemy.y);
  return {p:api.point(a.x+sx*22,a.y+sy*22,api.look(q,enemy)),screen:true};
 });
 const spots=[...protectedSpots,...[0,.6,-.6].map(a=>{
  const fx=dx*Math.cos(a)-dy*Math.sin(a),fy=dx*Math.sin(a)+dy*Math.cos(a);
  return {p:api.point(q.x+fx*34,q.y+fy*34,api.look(q,enemy)),screen:false};
 })].filter(({p})=>D(p)>D(q)+9&&api.dist(q,p)>12&&
    [.25,.5,.75,1].every(k=>!G.obstructed(s,q,q.x+(p.x-q.x)*k,q.y+(p.y-q.y)*k))&&
    s.squads.every(e=>!groundTarget(s,q,e)||api.dist(p,e)>18));
 spots.sort((a,b)=>Number(b.screen)-Number(a.screen)||D(b.p)-D(a.p));
 const best=spots[0];if(!best)return false;
 if(!api.issue(m,q,'RETREAT',best.p,q.name+(best.screen?' slips behind friendly infantry.':' opens space from a close threat.'),'archer-skirmish'))return false;
 q.archerFallbackUntil=s.time+2.6;q.archerFallAgain=s.time+4.5;
 return true;
}
function tick(m,api){
 const s=m.s;
 for(const q of s.squads){
  if(!usable(m,q)||!api.available(q))continue;
  if(q.rout||q.regroup||q.brokenFormation||q.travel||q.inBuilding){
   if(q.bowVolley){delete q.bowVolley;q.volleyUntil=0;clearAim(q);}
   continue;
  }
  const close=s.squads.filter(e=>groundTarget(s,q,e)&&api.dist(q,e)<C.ranged.range+14&&G.reach(s,q,e,true)&&
    (m.scenario!=='field'||e.units.some(u=>live(s,u)&&G.visible(s,e,u,q.team))))
    .sort((a,b)=>api.dist(q,a)-api.dist(q,b));
  const threat=close.find(e=>e.role!=='archers');
  if(fallback(m,q,threat,api))continue;
  if(!q.bowVolley&&!q.archerManual&&!(q.playerUntil>s.time)&&!q.moving&&q.ammo>=14&&close[0]&&api.dist(q,close[0])>57&&api.dist(q,close[0])<130&&
     s.time>=(q.bowVolleyAgain??2)&&s.time>=(q.nextVolleyCheck??0)){
   q.nextVolleyCheck=s.time+.45;
   if(candidates(m,q,close[0],api).length>=Math.min(4,Math.ceil(B.count(q)/2)))startVolley(m,q,api,false);
  }
  const v=q.bowVolley;if(!v)continue;
  if(v.stage==='waiting'){
   const target=close.find(e=>api.dist(q,e)>23);
   const ready=target&&!q.moving?candidates(m,q,target,api):[];
   if(q.ammo>=2&&ready.length>=Math.min(3,Math.max(2,Math.ceil(B.count(q)/2)))){
    v.stage='draw';v.target=target;v.opens=s.time+.50;v.closes=v.opens+.23;
    v.ready=new Set(ready.map(([u])=>u));v.shots=new Set();
    for(const [u,k] of ready)aimByUnit.set(u,{start:s.time,until:v.opens,angle:api.look(u,k),q});
    api.story(m,q,null,q.name+' draws together on '+target.name+'.','archer-volley-draw',0);
   }else if(s.time>=v.deadline){
    delete q.bowVolley;clearAim(q);
    if(v.requested)api.story(m,q,null,q.name+' cancels the volley: no clear firing line.','archer-volley-cancel',0);
   }
  }else if(!groundTarget(s,q,v.target)||q.moving||s.time>=v.closes){
   if(v.shots.size){
    q.bowVolleyAgain=s.time+C.ability.volley.again;
    if(v.shots.size>1)api.story(m,q,null,q.name+' completes the volley: '+v.shots.size+' arrows released.','archer-volley-release',0);
    else api.story(m,q,null,q.name+' releases one arrow before the volley breaks up.','archer-volley-partial',0);
   }else if(v.requested)api.story(m,q,null,q.name+' lowers bows without spending arrows.','archer-volley-cancel',0);
   delete q.bowVolley;q.volleyUntil=0;clearAim(q);
  }else if(s.time>=v.opens){
   v.stage='release';q.volleyUntil=v.closes;
  }
 }
}
function allowShot(m,q,u,e){
 if(!usable(m,q))return true;
 const v=q.bowVolley;
 if(!v)return q.archerStyle!=='hold';
 return v.stage==='release'&&m.s.time<=v.closes&&v.ready.has(u)&&!v.shots.has(u)&&e.q===v.target;
}
function release(m,q,u){return usable(m,q)&&q.bowVolley?.stage==='release'&&q.bowVolley.ready.has(u);}
function prepare(m,q,u,opponent,target){
 if(!usable(m,q))return null;
 if(release(m,q,u))return {id:'volley',recovery:1};
 if(q.archerStyle!=='aim')return null;
 const s=m.s, previous=aimByUnit.get(u);
 if(previous?.target===target&&target.hp>0&&s.time<=previous.until+.36){
  if(s.time<previous.until)return {id:'aimed',wait:previous.until-s.time};
  return {id:'aimed',recovery:1.08};
 }
 const until=s.time+.23;
 aimByUnit.set(u,{target,start:s.time,until,angle:Math.atan2(target.y-u.y,target.x-u.x),q});
 return {id:'aimed',wait:until-s.time};
}
function fire(m,q,u,e){
 if(!usable(m,q))return;
 const v=q.bowVolley;
 if(v?.stage==='release'&&e.q===v.target&&v.ready.has(u))v.shots.add(u);
 aimByUnit.delete(u);
}
function aimPose(u,t){
 const a=aimByUnit.get(u);
 return a&&a.start<=t&&t<a.until&&u.hp>0?a:null;
}
function read(m,q){
 if(!usable(m,q))return null;
 const v=q.bowVolley,s=m.s;
 return {title:v?{waiting:'Volley queued · waiting for lanes',draw:'Volley · drawing together',release:'Volley · releasing'}[v.stage]:
   (labels[q.archerStyle]??labels.free),ammo:q.ammo,cooldown:Math.max(0,(q.bowVolleyAgain??0)-s.time),busy:!!v,skirmishing:ownsOrder(m,q)};
}
root.FieldArchers={command,tick,allowShot,release,prepare,fire,aimPose,ownsOrder,read};
})(typeof window==='undefined'?globalThis:window);

;
/* Open-field contact spacing for the mixed-roster experiment only.
   No fixed lanes or scripted winners. Geometry and the battle own the result. */
(function(root){
'use strict';
const horse=q=>q?.role==='cavalry';
const space=(qa,qb)=>horse(qa)&&horse(qb)?15.4:horse(qa)||horse(qb)?11.6:0;
const reach=(qa,qb,base)=>space(qa,qb)?Math.max(base,space(qa,qb)+3.35):base;
const d=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y);
const open=(s,q,u)=>u?.hp>0&&u.z===0&&(s.shortKingsSiege?root.SiegeShortKings?.open(s,q,u):u.x<405)&&!u.fall&&!q.travel&&!q.inBuilding&&!q.rout&&!q.stairActive&&s.time>= (q.playerUntil??0)&&!(s.time<u.downUntil);
function allowed(s,m){return !!(m?.dynamic&&m.openSpacing&&['field','siege'].includes(m.scenario)&&m.policy==='reactive');}
function begin(s,m){
 if(!allowed(s,m))return;
 if(m.pairing&&s.time<m.pairing.next)return;
 const units=s.squads.flatMap(q=>q.units.filter(u=>open(s,q,u)).map(u=>({q,u})));
 const previous=m.pairing?.pairs??new Map(),pairs=new Map(),stage=new Map(),edges=[];
 const G=root.RiverGeometry;
 for(const a of units){
  for(const b of units){
   if(a.q.team!=='blue'||b.q.team!=='red'||!(horse(a.q)||horse(b.q)))continue;
   const length=d(a.u,b.u);
   if(length>34||!G.reach(s,a.u,b.u,false))continue;
   edges.push({a,b,length,score:length-(previous.get(a.u)?.u===b.u?10:0)});
  }
 }
 edges.sort((x,y)=>x.score-y.score||x.a.u.id.localeCompare(y.a.u.id)||x.b.u.id.localeCompare(y.b.u.id));
 for(const e of edges)if(!pairs.has(e.a.u)&&!pairs.has(e.b.u)){
  pairs.set(e.a.u,e.b);pairs.set(e.b.u,e.a);
 }
 for(const e of edges){
  if(e.length>26)continue;
  if(!pairs.has(e.a.u)&&!stage.has(e.a.u)&&horse(e.a.q))stage.set(e.a.u,e.b);
  if(!pairs.has(e.b.u)&&!stage.has(e.b.u)&&horse(e.b.q))stage.set(e.b.u,e.a);
 }
 m.pairing={pairs,stage,next:s.time+.14};
}
function contact(s,m,q,u,enemies){
 if(!allowed(s,m)||!open(s,q,u)||q.role==='archers')return null;
 const info=m.pairing;if(!info)return null;
 const aim=info.pairs.get(u);
 const safe=(x,y)=>!root.RiverGeometry?.obstructed(s,q,x,y);
 if(aim&&open(s,aim.q,aim.u)){
  const v=aim.u,t=d(u,v);
  if(t<.02||t>38||!root.RiverGeometry?.reach(s,u,v,false))return null;
  // Don't pull a foot soldier out of a current infantry fight just because a horse rides by.
  if(!horse(q)&&enemies.some(e=>!horse(e.q)&&e.u.hp>0&&d(u,e.u)<8.7))return null;
  const fx=(v.x-u.x)/t,fy=(v.y-u.y)/t,wanted=space(q,aim.q)+1.0;
  const at=Math.abs(t-wanted)<.68?{x:u.x,y:u.y}:{x:v.x-fx*wanted,y:v.y-fy*wanted};
  if(!safe(at.x,at.y))return null;
  return {at,face:Math.atan2(fy,fx),target:v,local:true};
 }
 const blocked=info.stage.get(u);if(!blocked||!open(s,blocked.q,blocked.u))return null;
 const v=blocked.u,t=d(u,v);if(t<.02||t>31)return null;
 const fx=(v.x-u.x)/t,fy=(v.y-u.y)/t,sign=u.i%2===0?1:-1,lateral=9+((u.i>>1)%3)*3;
 const x=v.x-21*fx-sign*lateral*fy,y=v.y-21*fy+sign*lateral*fx;
 if(!safe(x,y))return {at:{x:u.x,y:u.y},face:Math.atan2(fy,fx),noAttack:true,local:true};
 return {at:{x,y},face:Math.atan2(fy,fx),noAttack:true,local:true};
}
root.ContactSpace={allowed,begin,contact,space,reach};
})(typeof window==='undefined'?globalThis:window);

;
/* Riverbend miniatures. Reads simulation state; transforms are visual only. */
(function(root){
'use strict';
const dyes={
 blue:{ink:'#152531',cloth:'#385a77',light:'#7cabc6',trim:'#dfd3a8',lining:'#284254'},
 red:{ink:'#34232a',cloth:'#853e36',light:'#cd7f63',trim:'#efcb94',lining:'#602d32'}
};
const skin=['#ba8e66','#885d45','#634638','#d2a37f'];
const metal={base:'#aeb6ac',spec:'#e4dec9',dark:'#585f59',edge:'#303834'};
const cues=new WeakMap(),flights=new WeakMap();
function note(unit,kind,at,data){
 if(!unit||!Number.isFinite(at))return;
 if(kind==='arrowArrival'){
  const {state,...atPoint}=data;let list=flights.get(state);
  if(!list){list=[];flights.set(state,list);}
  list.push({at,...atPoint});if(list.length>80)list.splice(0,list.length-80);
  return;
 }
 if(kind==='arrowImpact'){
  if(cues.get(unit)?.shieldedFlight&&data?.unit)note(data.unit,'covered',at,{facing:data.facing});
  return;
 }
 let e=cues.get(unit);if(!e){e={};cues.set(unit,e);}e[kind]={at,...data};
}
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function recent(e,at,span){return e&&at>=e.at&&at-e.at<span?(at-e.at)/span:null;}
function readPose(q,u,time,m={},s={time}){
 const e=cues.get(u)||{},rule=root.StoneForm,attack=u.weaponPose?.until>time?u.weaponPose:null;
 const forward=Number.isFinite(u.angle)?u.angle:q.face||0;
 const walk=(m.moving||u.onStair)&&!u.fall&&!q.rout;
 const settled=!q.brokenFormation&&(rule?.settled(s,q)??false);
 const cover=settled&&!(u.respondUntil>time)&&!(q.pullRisk>.6);
 const isFront=u.frontRank!==false;
 const bracing=Boolean(cover&&(isFront||q.formation==='square')&&rule?.brace(s,q,true));
 const shield=q.role!=='cavalry'&&q.role!=='archers'&&cover&&(u.disorder??0)<=time;
 const guard=shield?(q.formation==='testudo'?'over':q.formation==='guard'&&isFront?'up':'carry'):'carry';
 const shot=recent(e.shot,time,.135), recoil=recent(e.shot,time,.34);
 const covered=recent(e.covered,time,.20);
 const checked=recent(e.checked,time,.23);
 const hit=recent(e.hit,time,.19);
 const rally=recent(e.rally,time,.28);
 const charge=q.role==='cavalry'&&q.chargeUntil>time&&(q.chargeRun||0)>18;
 const strike=recent(e.strike,time,.19);
 const knocked=u.downUntil>time;
 const prepare=q.role==='archers'&&q.ammo>0&&q.volleyUntil>time&&!attack&&!q.rout&&!walk&&u.cd<.10&&q.contactAt>=time-.75;
 let state='ready',aim=forward,progress=0;
 if(q.rout)state='rout';
 else if(knocked)state='down';
 else if(checked!==null){state='checked';progress=checked;aim=e.checked.facing??forward;}
 else if(covered!==null&&(!e.hit||e.covered.at>=e.hit.at)&&(shot===null||e.covered.at>=e.shot.at)&&(strike===null||e.covered.at>=e.strike.at)){state='block';progress=covered;aim=e.covered.facing??forward;}
 else if(hit!==null&&(shot===null||e.hit.at>=e.shot.at)&&(strike===null||e.hit.at>=e.strike.at)||(m.hit>time&&covered===null&&shot===null&&strike===null)){state='hit';progress=hit??0;aim=e.hit?.facing??forward;}
 else if(shot!==null){state='release';progress=shot;aim=e.shot.facing??forward;}
 else if(strike!==null||attack&&q.role!=='archers'){
  state='strike';progress=strike??clamp(1-(attack.until-time)/.19);aim=e.strike?.facing??attack?.aim??forward;
 }
 else if(recoil!==null){state='recover';progress=clamp((recoil*.34-.135)/.205);aim=e.shot.facing??forward;}
 else if(prepare){state='draw';progress=clamp(1-u.cd/.10);}
 else if(rally!==null){state='rally';progress=rally;}
 else if(q.givingGround&&u.frontRank&&!q.travel){state='yield';}
 else if(bracing)state='pike';
 else if(guard!=='carry'&&!walk)state='guard';
 else if(walk)state=charge?'charge':'march';
 return {shotAt:e.shot?.at,strikeAt:e.strike?.at,coverAt:e.covered?.at,state,aim,forward,walk,progress,guard,bracing,charge,tucked:!!attack?.tucked};
}
function oval(c,x,y,rx,ry,fill){
 c.beginPath();c.ellipse(x,y,Math.max(.04,rx),Math.max(.04,ry),0,0,2*Math.PI);c.fillStyle=fill;c.fill();
}
function line(c,x,y,xx,yy,color,w){
 c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.stroke();
}
function poly(c,pts,color,edge='#282c29',w=.43){
 c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();
 if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke();}
}
function silhouette(c,start,segments,color,edge,w=.42){
 c.beginPath();c.moveTo(...start);
 for(const [kind,...data] of segments)if(kind==='curve')c.bezierCurveTo(...data);else c.lineTo(...data);
 c.closePath();c.fillStyle=color;c.fill();
 if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke();}
}
function layeredStroke(c,a,b,outer,inside,w){
 line(c,...a,...b,outer,w);line(c,a[0]-.15,a[1]-.15,b[0]-.15,b[1]-.15,inside,w*.43);
}
function legs(c,fx,fy,stride,dy,cloth){
 const width=1.02+Math.abs(fy)*.45;
 for(const p of [-1,1]){
  const x=p*width+fx*.25,step=p*stride;
  const knee=[x+step*(.4+Math.abs(fx)*.36),-1.82+step*fy*.35-dy];
  const foot=[x+step*(.75+Math.abs(fx)*.65),.12+step*fy*.85-Math.max(0,step)*.47];
  layeredStroke(c,[x+fx*.2,-4.1],knee,'#312a27',cloth.lining,1.55);
  layeredStroke(c,knee,foot,'#262724','#735f50',1.07);
  line(c,...foot,foot[0]+fx*.84,foot[1]+fy*.43,'#211f1d',.85);
 }
}
function mount(c,q,fx,fy,stride,p,dye,leader,i){
 const x=fx*5.5,y=fy*2.55,k=Math.sin(p.progress*Math.PI)*(p.state==='checked'?1.4:0),stall=p.state==='checked';
 const coat=['#674839','#816145','#9b7654','#49443a'][(i+Number(q.team==='red'))%4];
 const light=['#a57b62','#ad8964','#c1a180','#80766b'][(i+Number(q.team==='red'))%4];
 const dark='#392c28',rear=[-x,-4.8-y],front=[x,-5+y-k];
 for(const a of [-1,1])for(const b of [-1,1]){
  const dx=-fy*.85*b,dy=fx*.50*b;
  const cx=x*a+dx,cy=-3.6+y*a+dy-k*(a>0),step=stride*(a*b)*(p.charge?2.45:1.38);
  const knee=[cx+step*.65,cy+2.1];
  const hoof=[cx+step,.6+y*a*.36-(stall&&a>0?k*.72:0)];
  layeredStroke(c,[cx,cy],knee,dark,coat,1.40);
  layeredStroke(c,knee,hoof,dark,'#84705d',1.06);
  line(c,...hoof,hoof[0]+fx*.66,hoof[1]+fy*.35,'#201e1c',1.12);
 }
 c.beginPath();c.moveTo(...rear);c.quadraticCurveTo(rear[0]-fx*3.1,rear[1]+1.1,rear[0]-fx*(3.1+stride*.8),rear[1]+3.1);
 c.lineWidth=1.09;c.strokeStyle=dark;c.stroke();
 const a=Math.atan2(y,x||.001);
 c.save();c.translate(x*.1,-4.6+y*.1-k*.24);c.rotate(a);
 silhouette(c,[-7.35,-.60],[['curve',-6.96,-3.52,-4.27,-3.12,-2.98,-2.24],
  ['curve',-1.86,-2.04,-.40,-1.96,1.07,-2.22],['curve',3.63,-3.85,6.39,-2.89,7.33,-1.42],
  ['curve',8.22,.75,6.09,2.40,4.82,2.37],['curve',2.65,3.28,-2.90,3.34,-4.60,2.09],
  ['curve',-6.40,2.08,-7.85,1.42,-7.35,-.60]],coat,dark,.63);
 silhouette(c,[-6.81,-1.05],[['curve',-4.81,-3.33,-3.65,-2.45,-2.98,-1.94],
  ['curve',-.62,-1.58,1.53,-1.64,3.30,-2.14],['curve',4.59,-2.79,6.62,-1.95,6.88,-1.19],
  ['curve',2.48,-.36,-2.56,.12,-6.81,-1.05]],light,null);
 line(c,-4.52,1.50,4.05,2.37,dark,.55);
 c.restore();
 const hx=front[0]+fx*3.2,hy=front[1]-4.4+fy*1.68;
 poly(c,[[front[0]-1.45,front[1]+1.2],[hx-.93,hy-1.3],[hx+fx*1.7+.8,hy-.8],[hx+fx*2.8+.68,hy+1.36],[hx+fx*1.2,hy+2.28],[front[0]+1.36,front[1]+1.2]],coat,dark,.53);
 line(c,hx-fx*.7,hy-.82,hx-fx*1.2,hy-2.07,dark,.91);
 line(c,hx+fx*.41,hy-.9,hx+fx*.7,hy-1.97,dark,.80);
 line(c,hx-fx*.8,hy+.28,hx+fx*1.58,hy+1.07,'#b1a389',.54);
 oval(c,hx+fx*.54,hy+.25,.33,.33,'#211b1b');
 const clothY=-6.6-k*.22;
 poly(c,[[-4.6,clothY-1],[3.6,clothY-.94],[4.18,clothY+2.72],[1.7,clothY+4.0],[-3.6,clothY+2.7]],dye.cloth,dye.ink,.54);
 silhouette(c,[-3.98,clothY+.07],[['curve',-1.78,clothY+1.05,1.04,clothY+.55,3.60,clothY+.12],
  ['line',4.02,clothY+2.56],['curve',2.30,clothY+4.36,-1.26,clothY+3.38,-3.60,clothY+2.72]],dye.lining,null);
 line(c,-3.85,clothY+2.35,2.98,clothY+2.62,dye.trim,.59);
 for(const seam of [-2.68,-1.35,1.5,2.72])line(c,seam,clothY+.37,seam*.97,clothY+2.65,dye.cloth,.31);
 if(leader)oval(c,0,clothY+1,.75,.73,dye.trim);
 return 4.10+k*.35;
}
function shield(c,x,y,fx,fy,dye,shape,enlarged){
 const w=(1.56+Math.abs(fy)*.36)*(enlarged?1.13:1),h=shape==='oval'?2.11:2.41;
 const edge=dye.trim;
 if(shape==='oval'){oval(c,x,y,w,h,'#39342f');oval(c,x-.12,y-.05,w-.16,h-.21,dye.cloth);}
 else{
  poly(c,[[x-w,y-h*.81],[x+w,y-h*.81],[x+w,y+.78],[x,y+h],[x-w,y+.91]],dye.ink,edge,.46);
  poly(c,[[x-w+.28,y-h*.71],[x+w-.27,y-h*.71],[x+w-.32,y+.64],[x,y+h-.37],[x-w+.3,y+.65]],dye.cloth,null);
 }
 if(fy<.32)line(c,x-.85,y-h*.34,x+.82,y-h*.50,dye.light,.35);
 if(dye===dyes.blue){
  line(c,x-.62,y+.44,x,y-.4,edge,.50);line(c,x,y-.4,x+.67,y+.46,edge,.5);
 }else line(c,x-.78,y-.40,x+.77,y+.42,edge,.62);
 oval(c,x,y-.1,.43,.48,metal.dark);oval(c,x-.16,y-.24,.15,.18,metal.spec);
}
function helmet(c,x,y,fx,fy,role,complex,dye,leader,skinColor,commander){
 const height=role==='archers'?1.52:1.72;
 if(role==='archers'){
  poly(c,[[x-1.67,y+.43],[x-1.25,y-1.04],[x-.32,y-1.65],[x+.93,y-1.22],[x+1.53,y-.42],[x+1.33,y+1.23],[x,y+1.05],[x-1.47,y+1.0]],dye.lining);
  if(fy>-.22)oval(c,x+fx*.56,y+.41,.70,.70,skinColor);
  line(c,x-.9,y-.94,x-.13,y-1.26,dye.light,.43);
 }else{
  const spear=role==='spears',rider=role==='cavalry',front=fy>-.34;
  const focus=fx*.39;
  // Pigmented edge and mail curtains give the two infantry helmet families different profiles.
  silhouette(c,[x-1.19,y+.12],[['curve',x-1.43,y+.54,x-1.40,y+1.18,x-.81,y+1.62],
   ['line',x+.86,y+1.61],['curve',x+1.47,y+1.19,x+1.28,y+.62,x+1.24,y+.14]],'#4e524c',metal.edge,.34);
  if(front&&!rider){oval(c,x+focus,y+.58,.92,.76,skinColor);line(c,x+focus-.45,y+.66,x+focus+.42,y+.60,'#5e4239',.24);}
  if(rider){
   poly(c,[[x-1.24,y-1.56],[x+1.04,y-1.60],[x+1.48,y-.95],[x+1.35,y+1.19],[x+.34,y+1.54],[x-1.33,y+1.21]],metal.base,metal.edge,.44);
   poly(c,[[x+.63,y-1.40],[x+1.22,y-1.13],[x+1.32,y+1.12],[x+.47,y+1.35]],metal.dark,null);
   if(front){
    line(c,x-.92+focus*.36,y-.12,x+.83+focus*.36,y-.20,'#222624',.62);
    line(c,x-.09+focus*.45,y-1.29,x-.04+focus*.45,y+1.32,metal.spec,.27);
    for(let i=0;i<3;i++)oval(c,x-.76+i*.33+focus*.53,y+.75,.09,.11,metal.edge);
   }
  }else{
   const brim=spear?2.12:1.93,crown=spear?1.88:1.51;
   silhouette(c,[x-brim,y+.31],[['curve',x-1.61,y-.04,x-1.37,y-.46,x-1.30,y-.91],
    ['curve',x-1.21,y-crown,x+.47,y-crown-.20,x+1.13,y-1.15],
    ['curve',x+1.30,y-.87,x+1.31,y-.34,x+brim,y+.26],
    ['curve',x+1.15,y+.71,x-.98,y+.63,x-brim,y+.31]],metal.base,metal.edge,.44);
   line(c,x-1.50,y+.27,x+1.47,y+.29,metal.spec,.37);
   line(c,x-.84,y-.90,x-.20,y-crown+.34,metal.spec,.48);
   if(spear)line(c,x+focus*.6,y-crown+.2,x+focus,y+.31,metal.dark,.28);
   if(front&&complex)line(c,x+focus,y+.30,x+focus+.08,y+.96,metal.base,.33);
  }
 }
 if(leader){
  const plume=fx<-.2?-1:1;
  silhouette(c,[x-.20,y-1.32],[['curve',x-.53,y-2.30,x+plume*.69,y-3.53,x+plume*1.65,y-(commander?3.75:2.87)],
   ['curve',x+plume*1.66,y-2.90,x+plume*.90,y-2.19,x+.30,y-1.46]],commander?dye.light:dye.trim,dye.ink,.36);
  line(c,x,y-1.68,x+plume*.78,y-2.77,dye.trim,.30);
  if(commander)line(c,x-1.31,y+.16,x+1.31,y+.15,dye.trim,.48);
 }
}
function bowAction(c,fx,fy,shoulderY,p,dye,skinColor){
 const live=['draw','release','recover'].includes(p.state);
 const recover=p.state==='release'?p.progress*.35:p.state==='recover'?.35+p.progress*.65:0,draw=p.state==='draw'?.46+p.progress*.54:0;
 const bx=(fx||.4)*(live?4.40-recover*2.35:2.0),by=shoulderY+(live?fy*(3.2-recover*2.8)+recover*.77:.65);
 const dx=fx*.97,dy=fy*.57;
 const top=[bx-dx*.78,by-3.53],bottom=[bx+dx*.38,by+3.02];
 const pull=[bx-dx*(.84+draw*3.85),by-dy*(.84+draw*3.85)];
 const grip=[bx+dx*.20,by];
 const wrist=[fx*(live?2.2:1.11),shoulderY+(live?fy*1.65:.22)];
 layeredStroke(c,[fx*.8,shoulderY-1.2],wrist,dye.ink,dye.light,1.16);
 layeredStroke(c,wrist,grip,'#352a28',skinColor,.92);
 if(live){
  layeredStroke(c,[-fx*.7,shoulderY-1.14],[pull[0]+fx*.14,pull[1]-recover*.9],dye.ink,dye.cloth,1.19);
  oval(c,pull[0]+fx*.14,pull[1]-recover*.9,.47,.46,skinColor);
 }
 c.beginPath();c.moveTo(...top);c.quadraticCurveTo(bx+dx*2.34,by,bottom[0],bottom[1]);
 c.strokeStyle='#412d27';c.lineWidth=.95;c.stroke();c.strokeStyle='#c49b63';c.lineWidth=.62;c.stroke();
 line(c,...top,...pull,'#dfd4ba',.28);line(c,...pull,...bottom,'#dfd4ba',.28);
 if(p.state==='draw')line(c,...pull,bx+dx*2.4,by+dy*1.6,'#b8ae91',.44);
}
function weapon(c,fx,fy,side,shoulder,p,dye,role,skinColor){
 const spear=role==='spears',horse=role==='cavalry',strike=p.state==='strike',brace=p.state==='pike',drive=p.state==='charge';
 const f=(spear||horse)?(brace||drive?9.4:strike?7.2+p.progress*3:4.1):strike?2.8+Math.sin(p.progress*Math.PI)*4.45:2.8;
 const power=p.tucked?.53:1;
 const hand=[1.45*side+fx*((strike||drive)?1.28:0),shoulder+fy*(strike?2.55:.7)+(brace?1.44:0)];
 const weaponY=(spear||horse)?(brace||drive?0:strike?.7:-6.6):(strike?Math.sin((p.progress-.3)*Math.PI)*2.55:-1.1);
 const end=[hand[0]+fx*f*power,hand[1]+fy*f*power+weaponY];
 const elbow=[side*(strike?2.24:1.62),shoulder+.61];
 layeredStroke(c,[side*1.38,shoulder-1.25],elbow,dye.ink,dye.light,1.27);
 layeredStroke(c,elbow,hand,dye.ink,skinColor,1.04);
 if(spear||horse){
  const a=[hand[0]-fx*(brace?3.5:2.0),hand[1]-fy*(brace?3.5:2.0)-(brace?0:weaponY*.38)];
  layeredStroke(c,a,end,'#4b3428','#c29762',.92);
  if(horse){
   const t=.72,flag=[a[0]+(end[0]-a[0])*t,a[1]+(end[1]-a[1])*t],drag=drive?2.9:1.7;
   poly(c,[[flag[0],flag[1]],[flag[0]-fx*drag-.72,flag[1]+1.66],[flag[0]-fx*drag*.71,flag[1]+1.03],[flag[0]-fx*drag-.93,flag[1]+.55],[flag[0]-.16,flag[1]-.17]],dye.light,dye.ink,.31);
  }
  const dx=end[0]-a[0],dy=end[1]-a[1],l=Math.hypot(dx,dy)||1,ax=dx/l,ay=dy/l;
  poly(c,[[end[0]-ay*.46,end[1]+ax*.46],[end[0]+ax*1.93,end[1]+ay*1.93],[end[0]+ay*.46,end[1]-ax*.46]],metal.spec,metal.edge,.23);
 }else{
  const dx=end[0]-hand[0],dy=end[1]-hand[1],l=Math.hypot(dx,dy)||1,ax=dx/l,ay=dy/l;
  line(c,hand[0]-ay*.65,hand[1]+ax*.65,hand[0]+ay*.65,hand[1]-ax*.65,'#c8ae75',.74);
  poly(c,[[hand[0]-ay*.43,hand[1]+ax*.43],[end[0],end[1]],[hand[0]+ay*.43,hand[1]-ax*.43]],metal.base,metal.edge,.30);
  line(c,...hand,...end,metal.spec,.34);
 }
 if(p.state==='block'&&p.progress<.40){const k=1-p.progress/.4;oval(c,-side*2.2,-6.04,1.0*k,.40*k,'#e4cda7b0');}
}
function draw(c,q,u,time,size,view,m={},s,source=u){
 const dye=q.rout?{cloth:'#77786d',light:'#a2a18f',lining:'#54594e',ink:'#282b28',trim:'#bcad8f'}:(dyes[q.team]||dyes.blue);
 const horse=q.role==='cavalry',archer=q.role==='archers',leader=u.i===0,commander=leader&&q.id==='chief',skinColor=skin[(u.i||0)%skin.length];
 const p=readPose(q,source,time,m,s||{time});
 const gate=s&&root.RiverGatehouseArt?.readCue(s,source);
 if(gate?.impact?.kind==='block'&&['block','guard','ready','pike'].includes(p.state)){p.state='block';p.progress=gate.impact.progress;}
 const step=gate?.step;
 const f=view.projectVector(Math.cos(p.aim),Math.sin(p.aim)),d=Math.hypot(f.x,f.y)||1,fx=f.x/d,fy=f.y/d;
 const march=p.walk||p.state==='rout'||p.state==='yield',phase=(m.gait||0)*Math.PI*.5;
 const pace=(step&&p.state!=='down'&&p.state!=='rout'&&p.state!=='block')?step:undefined;
 const stride=pace?Math.sin(pace.progress*Math.PI)*(pace.kind==='yield'?-.85:.95)*pace.weight
  :march?Math.sin(phase+(p.state==='rout'?(u.i||0)*.25:0)):0;
 const falling=!!u.fall;
 c.save();c.translate(u.x,u.y);c.transform(...view.billboard);c.scale(size,size);
 const dir=fx<-.16?-1:1;
 if(u.hp<=0){oval(c,.34,.18,3.75,1.36,dye.ink+'98');line(c,-1.4,.31,2,.63,dye.cloth,.94);c.restore();return;}
 const [sx,sy]=root.RiverDepth?.shadowOffset(horse?8:5)||[2.8,3.4];
 const shade=view.projectVector(sx,sy);
 if(!falling){c.save();c.translate(shade.x,shade.y);c.rotate(Math.atan2(shade.y,shade.x));
  oval(c,0,0,horse?7.5:3.95,horse?2.31:1.52,'#20282155');oval(c,-.9,-.24,horse?5.9:2.21,horse?1.64:.85,'#22282241');c.restore();}
 if(time<u.landUntil)oval(c,0,1,5.7,1.5,'#cfb78b73');
 if(leader&&p.state==='rally'){
  const k=1-p.progress;
  c.save();c.globalAlpha=.45*k;oval(c,0,.79,4.9+(1-k)*3,1.31+(1-k)*.98,dye.trim);c.restore();
 }
 const stepLift=(march?Math.abs(stride)*(horse?.72:.30):0)+(u.fallLift||u.onStair?.lift||0);
 const give=p.state==='hit'||p.state==='block'?Math.sin(Math.PI*p.progress)*(p.state==='block'?(gate?.impact?.kind==='block'?1.44:.91):1.60):0;
 c.translate(-fx*give,-stepLift-fy*give*.39);
 if(p.state==='down')c.scale(1,.56);
 if(root.RiverStitchUnits?.draw(c,q,u,p,{x:fx,y:fy},stride)){c.restore();return;}
 let ride=0;
 if(horse)ride=mount(c,q,fx,fy,stride,p,dye,leader,u.i||0);else legs(c,fx,fy,stride,give,dye);
 c.translate(0,-ride);
 const weight=p.state==='rally'?-Math.sin(p.progress*Math.PI)*.56:p.state==='yield'?.42:0;
 const lean=fx*(p.state==='charge'?1.31:p.state==='yield'?-1.17:.58),head=-10.45,top=-7.48,crouch=p.state==='block'?.27:p.state==='pike'?.45:0;
 c.translate(lean,crouch+weight);
 if(leader||archer)poly(c,[[-2.28,-7.19],[-.40,-7.04],[1.22,-4.15],[.93,-2.33],[-1.74+stride*.20,-1.77],[-3.47+stride*.24,-3.27]],dye.lining,dye.ink,.42);
 if(commander){
  silhouette(c,[-2.44,-7.06],[['curve',-1.50,-7.38,-.33,-6.34,.22,-5.13],
   ['curve',1.06,-3.51,1.03,-2.76,1.44,-1.75],['curve',-.76,-1.15,-2.91,-1.87,-3.78,-3.38],
   ['curve',-2.96,-3.79,-2.62,-5.25,-2.44,-7.06]],dye.cloth,dye.trim,.49);
 }
 if(archer){
  poly(c,[[-2.37,-6.48],[-1.11,-6.82],[-.63,-8.1],[-1.66,-8.38],[-3.20,-4.89],[-2.35,-4.40]],'#765a3d','#493e32',.44);
  for(let i=0;i<3;i++)line(c,-1.73+i*.29,-7.56,-1.35+i*.29,-8.97,'#e1c088',.35);
 }
 silhouette(c,[-2.73,top+.71],[['curve',-2.64,top-.07,-1.55,top-.33,-.82,top+.10],
  ['curve',-.28,top+.38,.38,top+.35,.97,top+.13],['curve',1.60,top-.33,2.58,top+.07,2.77,top+.71],
  ['curve',2.75,-5.99,2.13,-4.97,1.88,-4.28],['curve',2.02,-3.57,2.37,-3.24,2.09,-2.83],
  ['curve',.92,-2.45,-.97,-2.05,-2.39,-2.87],['curve',-2.39,-3.62,-1.92,-3.92,-2.06,-4.57]],dye.cloth,dye.ink,.55);
 for(const pleat of [-1.2,-.37,.72,1.53])line(c,pleat*.83,-3.98,pleat*1.09,-2.88,dye.lining,.31);
 poly(c,[[-2.4,top+.61],[-1.74,top+.22],[-1.07,-4.62],[-1.61,-3.55],[-2.03,-4.38]],dye.light,null);
 if(!archer){
  poly(c,[[-1.19,-6.78],[1.27,-6.69],[1.16,-5.01],[-.10,-4.78],[-1.12,-5.29]],metal.dark,dye.ink,.34);
  if(size>.63)for(let i=0;i<4;i++){
   const mailY=-6.55+i*.37;
   for(let j=0;j<4;j++){
    const mailX=-.88+j*.53+(i%2)*.16;
    if(fy<-.28&&j===3)continue;
    c.beginPath();c.arc(mailX,mailY,.21,.16,Math.PI*.89);c.lineWidth=.28;c.strokeStyle=i%2?metal.base:metal.spec;c.stroke();
   }
  }
  poly(c,[[-2.73,-6.62],[-2.35,-7.36],[-1.68,-7.42],[-1.32,-6.66],[-2.22,-6.32]],metal.base,metal.edge,.39);
  poly(c,[[1.48,-6.6],[1.78,-7.41],[2.39,-7.29],[2.82,-6.78],[2.36,-6.31]],metal.dark,metal.edge,.38);
 }
 line(c,-1.95,-4.23,1.87,-4.24,dye.ink,.72);
 if(leader||size>.80)oval(c,.04,-4.24,.40,.36,dye.trim);
 if(archer)bowAction(c,fx,fy,top+1.08,p,dye,skinColor);else weapon(c,fx,fy,dir,top+1.03,p,dye,q.role,skinColor);
 if(!horse&&!archer){
  const block=p.state==='block',guard=block||p.guard!=='carry',over=p.guard==='over'&&!block;
  const sx=-dir*(guard?1.40:2.05)+fx*(guard?.41:-.23),sy=over?-8.5:guard?-5.94+fy*.69:-4.61+.21*stride;
  shield(c,sx,sy,fx,fy,dye,q.role==='spears'?'oval':'kite',guard);
 }
 helmet(c,fx*.39,head,fx,fy,q.role,size>.72,dye,leader,skinColor,commander);
 c.restore();
}
const api={draw,note,readPose,arrivals:s=>(flights.get(s)||[]).filter(e=>s.time-e.at<.26)};
root.RiverAngleArt=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;
/* Paint only. Nothing in this module changes orders, hits, or combat state. */
(function(root){
'use strict';
const mix=(a,b,t)=>a+(b-a)*t,clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const tau=2*Math.PI;
function sample(u,r,t){
 if(!r||r.z!==u.z||r.fall||u.fall||u.hp<=0||Math.hypot(u.x-r.x,u.y-r.y)>1e-6)return {x:u.x,y:u.y,angle:u.angle,speed:r?.speed??0,gait:r?.gait??u.i*.48};
 return {x:mix(r.px,r.x,t),y:mix(r.py,r.y,t),angle:r.pa+delta(r.pa,u.angle)*t,speed:r.speed,gait:mix(r.pg,r.gait,t)};
}
function direction(angle,view,previous){
 // The atlas is left profile, near-left, front, near-right, right profile,
 // far-right, rear, far-left. The camera changes which side we see, not the facing.
 const p=view.projectVector(Math.cos(angle),Math.sin(angle)),y=p.y/view.slope,x=p.x-view.skew*y;
 const a=Math.atan2(y,x),turn=Math.PI/4;
 if(previous!==undefined&&Math.abs(delta((4-previous)*turn,a))<turn*.63)return previous;
 return (12-Math.round(a/turn))%8;
}
function flight(ar,t,launch=11,landing=7,apex,launchLead=0){
 t=clamp(t);
 const d=Math.hypot(ar.tx-ar.x,ar.ty-ar.y),lift=apex??clamp(d*.245,9,52);
 // Only the painted arrow starts at the bow rather than the soldier's centre.
  const lead=d?Math.min(d*.22,launchLead)*(1-t)**3/d:0;
  return {x:mix(ar.x,ar.tx,t+lead),y:mix(ar.y,ar.ty,t+lead),z:mix(ar.z||0,ar.tz||0,t),h:mix(launch,landing,t)+4*lift*t*(1-t)};
}
function drawArrow(c,head,tangent,k,fire=false){
 const a=Math.atan2(head.y-tangent.y,head.x-tangent.x);
 const l=clamp(9.3*k,7,14),shaft=clamp(.83*k,.7,1.6);
 c.save();c.translate(head.x,head.y);c.rotate(a);
 const line=(x,y,xx,yy,color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();};
 line(-l,0,0,0,'#302b22',shaft+1);
 line(-l,0,-1,0,'#c8a278',shaft);
 c.fillStyle='#deddd1';c.beginPath();c.moveTo(0,0);c.lineTo(-2.8,1.16);c.lineTo(-2.8,-1.16);c.closePath();c.fill();
 c.fillStyle='#ddd3b5';c.beginPath();c.moveTo(-l+2.5,0);c.lineTo(-l-.5,-1.5);c.lineTo(-l-.5,1.5);c.closePath();c.fill();
 if(fire){c.fillStyle='#ef904c';c.beginPath();c.ellipse(-2,0,2.6,1.55,0,0,tau);c.fill();}
 c.restore();
}
root.RiverPresentation={sample,direction,flight,drawArrow};
if(typeof module!=='undefined')module.exports=root.RiverPresentation;
})(typeof window==='undefined'?globalThis:window);

;
/* Authored Short Kings rigs, rendered from eight angles. Visual state only. */
(()=>{
 const Patrol=window.RoadPatrolAtlas,A=window.ShortKingsAtlas,L=window.ShortKingsLongswordAtlas,S=window.ShortKingsSignatures,P=window.RiverPresentation;
 const createPages=(a,optional=false)=>(a.urls||[a.url]).map(src=>{const image=new Image();image.decoding='async';if(optional)image.fetchPriority='low';image.src=src;return image;});
 const pages=createPages(A), longPages=L?createPages(L,true):[], signaturePages=S?createPages(S,true):[];
 let patrolPages=null;
 const allPages=pages.concat(longPages); // Optional signature art never stalls the base roster.
 const img={get complete(){return allPages.every(p=>p.complete);},addEventListener(...args){for(const p of allPages)p.addEventListener(...args);}};
 const roles={archers:'archers',spears:'spears',cavalry:'cavalry'};
 const clip=new WeakMap(), K=.232, TAU=2*Math.PI;
 const pagesReady=p=>p.every(i=>i.complete&&i.naturalWidth);
 const loaded=()=>pagesReady(pages);
 const wrap=t=>(t%1+1)%1;
 function frameFor(q,u,t,stride,gait,view,s,motion,allowLong=true){
  const patrol=!!(q.lightPatrol&&Patrol),long=!patrol&&allowLong&&u.longSword===true&&!!L, set=patrol?Patrol.frames[q.role==='spears'?'spears':'infantry']:long?L.frames:A.frames[roles[q.role]||(u.i===0?'officer':'infantry')];
  const p=window.RiverAngleArt.readPose(q,u,t,{moving:stride>4.2},s);
  const wallReady=shieldWallReady(s,q,u);
  const wallFront=wallReady&&shieldFront(q).includes(u);
  const paletteMove=window.FightingMoves?.last(u),age=paletteMove?t-paletteMove.at:Infinity;
  const drawing=q.role==='archers'&&(window.FieldArchers?.aimPose(u,t)||window.FightingMoves?.aimPose(u,t));
  if(drawing&&!['release','recover','block','hit','checked','down'].includes(p.state)){p.state='draw';p.progress=(t-drawing.start)/(drawing.until-drawing.start);p.aim=drawing.angle;}
  const authored=p.state!=='ready'&&!['march','charge','rout','yield','guard','pike'].includes(p.state);
  const pAng=authored?p.aim:motion?.angle??p.aim;
  let k=clip.get(u);
  if(!k||k.seen>t){k={};clip.set(u,k);}
  if(wallFront)k.wallSince??=t===0?-.14:t;
  else delete k.wallSince;
  k.seen=t;
  // The battle publishes an actual strike, release or cover event. Continue
  // the matching visible recovery after the short engine cue has expired.
  if(p.state==='strike'){
   const at=(p.strikeAt<=t&&t-p.strikeAt<.19)?p.strikeAt:t-.19*p.progress;
   if(k.attackAt===undefined||at>k.attackAt+.08){k.attackAt=at;k.attackAim=pAng;}
  }
  if(p.state==='block'){
   const at=p.coverAt??t-.20*p.progress;
   if(k.blockAt===undefined||at>k.blockAt+.08){k.blockAt=at;k.blockAim=pAng;}
  }
  const attackAge=t-(k.attackAt??-Infinity), blockAge=t-(k.blockAt??-Infinity);
  let key='idle',phase=0,angle=pAng,contact=p.state,locked=false,special=false;
  const hurt=p.state==='hit',resumeFacing=(motion?.angle??p.forward??u.angle??q.face??0);
  const canSpecial=!!S&&pagesReady(signaturePages);
  const down=u.hp<=0||u.fall||p.state==='down';
  const bashAge=t-(u.bashAt??-Infinity);
  if(down)k.downSince??=t;else delete k.downSince;
  if(long&&!down){
   const parry=blockAge>=0&&blockAge<.27&&blockAge<=attackAge;
   const attack=attackAge>=0&&attackAge<.37&&attackAge<blockAge;
   const thrust=paletteMove?.id==='long-thrust'||paletteMove?.id==='command-thrust'||paletteMove?.id==='thrust';
   const nearing=q.clashSpacing&&u.localFacing?.hp>0&&u.cd<=.19&&Math.hypot(u.x-u.localFacing.x,u.y-u.localFacing.y)<13;
   const lastStand=canSpecial&&u.heroEvent?.key==='hero:last-stand'&&Math.abs((u.heroEvent.t??-9)-(k.attackAt??-99))<=.006;
   if(hurt){key='guard';angle=resumeFacing;}
   else if(parry){
    special=canSpecial;key=special?'crescent':'parry';
    phase=special?Math.min(8,6+Math.floor(blockAge/.092)):Math.min(set.parry.length-1,1+Math.floor(blockAge/.053));
    angle=k.blockAim;contact='block';
   }else if(attack){
    special=lastStand;key=special?'comet':thrust?'thrust':'cut';
    phase=special?Math.min(8,3+Math.floor(attackAge/.071)):Math.min(set[key].length-1,3+Math.floor(attackAge/.091));
    angle=k.attackAim;contact='strike';
   }else if(nearing){
    key=thrust?'thrust':'cut';phase=Math.min(2,Math.max(0,Math.floor((.19-u.cd)/.062)));
    angle=Math.atan2(u.localFacing.y-u.y,u.localFacing.x-u.x);contact='prepare';
   }else if(stride>4.2){
    key='walk';phase=Math.floor(wrap(gait/TAU)*set.walk.length);
   }else if(paletteMove?.id==='long-parry'&&age<.25){
    key='parry';phase=Math.min(set.parry.length-1,Math.max(0,1+Math.floor(age/.05)));
   }else if(p.guard==='up'||wallReady||p.state==='guard'){
    key='guard';
   }
  }else if(!down){
   if(q.role==='swords'&&set.wall&&bashAge>=0&&bashAge<.38){key='wall';phase=2;angle=u.bashFacing;contact='bash';locked=true;}
   else if(hurt){key=q.role==='archers'?'idle':'guard';angle=resumeFacing;}
   else if(q.role==='archers'&&['draw','release','recover'].includes(p.state)){
    key='attack';
    // Frames 0-2 still have the arrow nocked. A native shot removes it in frame 3.
    const shotAge=t-(p.shotAt??-Infinity);
    phase=p.state==='draw'?Math.min(2,Math.floor(Math.max(0,p.progress)*3)):
     shotAge>=0&&Number.isFinite(shotAge)?shotAge<.075?3:shotAge<.185?4:5:p.state==='release'?3:5;
   }else if(q.role!=='archers'&&attackAge>=0&&attackAge<.36&&attackAge<blockAge){
    key='attack';angle=k.attackAim;contact='strike';
    phase=q.clashSpacing?Math.min(set.attack.length-1,3+Math.floor(attackAge/.11)):Math.min(set.attack.length-1,Math.floor((attackAge/.36)*set.attack.length));
   }else if(q.role!=='archers'&&blockAge>=0&&blockAge<.25){
    key=wallFront?'wall':q.role==='cavalry'&&set.brace?'brace':'guard';angle=wallFront?q.face:k.blockAim;contact='block';
    locked=wallFront;
    phase=wallFront?2:key==='brace'?Math.min(set.brace.length-1,Math.floor(blockAge/.25*set.brace.length)):0;
   }else if(paletteMove?.id==='command-rally'&&age<.38){
    key='attack';phase=age<.17?1:0;contact='rally';
   }else if(paletteMove?.id==='wheel'&&age<1.55&&stride>4.2&&set.wheel){
    key='wheel';phase=Math.min(set.wheel.length-1,Math.max(0,Math.floor(age/1.55*set.wheel.length)));
   }else if(q.role==='cavalry'&&set.lean&&stride>4.2&&(p.charge||q.clashSpacing&&u.localFacing?.hp>0)){
    key='lean';phase=Math.floor(wrap(gait/TAU)*set.lean.length);
   }else if(wallReady&&stride<4.2&&['ready','guard'].includes(p.state)){
    // Lock to the shared frontage, not the last local target. Back rank keeps the
    // sword down but doesn't add a fake second wall. Confirmed strikes still render.
    key='wall';angle=q.face;
    phase=wallFront?Math.min(2,Math.floor((t-k.wallSince+1e-6)/.066)):0;
    locked=phase===2;
   }else if(q.clashSpacing&&u.localFacing?.hp>0&&u.cd<=.19&&Math.hypot(u.x-u.localFacing.x,u.y-u.localFacing.y)<13.0){
    key='attack';phase=Math.min(2,Math.max(0,Math.floor((.19-u.cd)/.062)));
    contact='prepare';angle=Math.atan2(u.localFacing.y-u.y,u.localFacing.x-u.x);
   }else if(['guard','block','pike'].includes(p.state)||p.guard==='up'&&stride<4.2){
    key='guard';
   }else if(stride>4.2){
    key='walk';phase=Math.floor(wrap(gait/TAU)*set.walk.length);
   }
  }
  if(!long&&set.pikeReady){
   if(down){key='pikeReady';phase=0;}
   else if(hurt){key='pikeReady';phase=0;}
   else if(blockAge>=0&&blockAge<.25&&blockAge<=attackAge){
    key='pikeParry';angle=k.blockAim;contact='block';
    phase=Math.min(3,Math.floor(blockAge/.063));
   }else if(attackAge>=0&&attackAge<.39&&attackAge<blockAge){
    key='pikeJab';angle=k.attackAim;contact='strike';
    phase=attackAge<.10?3:attackAge<.23?4:5;
   }else if(p.bracing&&stride<4.2||paletteMove?.id==='pike-brace'&&age<.6&&stride<4.2){
    key='pikeBrace';phase=0;
   }else if(contact==='prepare'){
    key='pikeJab';phase=Math.min(2,Math.max(0,Math.floor((.19-u.cd)/.062)));
   }else if(stride>4.2){
    key='pikeWalk';phase=Math.floor(wrap(gait/TAU)*set.pikeWalk.length);
   }else if(p.state==='guard'||p.guard==='up'||paletteMove?.id==='pike-reset'&&age<.5){
    key='pikeParry';phase=2;
   }else{
    key='pikeReady';phase=0;
   }
  }
  if(['walk','pikeWalk','wheel','lean'].includes(key)&&Number.isFinite(motion?.heading)&&!q.contactRead?.engaged&&!u.localFacing?.hp&&!q.givingGround&&q.moving&&!q.travel&&!q.rout&&!(q.coveredUntil>s.time)){
   angle=motion.heading;
  }
  const stable=k.heading===view.heading&&k.key===key&&!['prepare','strike','release','block'].includes(contact);
  const dir=P.direction(angle,view,stable?k.dir:undefined);
  k.dir=dir;k.heading=view.heading;k.key=key;
  return {index:(special?S.frames:set)[key][phase][dir][patrol?(u.i+(q.role==='spears'?1:0))%2:q.team==='blue'?1:0], key, phase, angle, dir, contact, down, downSince:k.downSince, locked, bashAge, blockAge, attackAt:k.attackAt, move:paletteMove?.id,moveAge:age,long,special,hitProgress:hurt?p.progress:null,hitFacing:hurt?p.aim:null,patrol};
 }
 function draw(ctx,q,u,x,y,t,stride,gait,view,s,motion){
  if(!pagesReady(pages))return false;
  if(q.lightPatrol){
   if(!Patrol)return false;
   patrolPages??=createPages(Patrol);
   if(!pagesReady(patrolPages))return false;
  }
  const f=frameFor(q,u,t,stride,gait,view,s,motion,pagesReady(longPages)),horse=q.role==='cavalry',v=view.projectVector(Math.cos(f.angle),Math.sin(f.angle));
  ctx.save();ctx.translate(x,y);ctx.transform(...view.billboard);
  if(!f.down){
   ctx.fillStyle='#151f1a71';ctx.beginPath();
   ctx.ellipse(.9,1.4,horse?6.5:4.6,1.65,0,0,TAU);ctx.fill();
   ctx.strokeStyle=q.team==='blue'?'#79ace1':'#db786b';ctx.lineWidth=u.i===0?1.06:.56;
   ctx.beginPath();ctx.ellipse(0,1.0,horse?6:4.6,1.65,0,0,TAU);ctx.stroke();
  }else{
   const fall=u.history?.findLast(e=>e.key==='fall'), start=fall?.t??f.downSince??t,progress=Math.min(1,Math.max(0,(t-start)/.39));
   const lean=progress*progress*(3-2*progress);
   // Keep the fall readable; let older bodies recede instead of masking the living ranks.
   const age=t-start; if(age>5.5)return ctx.restore(),true;
   ctx.rotate((u.i%2?1:-1)*1.26*lean);ctx.scale(1-.33*lean,1-.38*lean);ctx.globalAlpha=(1-.25*lean)*Math.min(1,Math.max(0,(5.5-age)/3.4));
  }
  if(!f.down&&f.hitProgress!==null){
   const p=Math.sin(Math.PI*Math.min(1,(f.hitProgress+.12)/1.12));
   const a=Number.isFinite(f.hitFacing)?f.hitFacing:f.angle;
   const d=view.projectVector(Math.cos(a),Math.sin(a));
   // Recoil the painted body, never the soldier's simulation position.
   ctx.translate(-d.x*1.8*p,-d.y*1.15*p);
   ctx.rotate(-d.x*.10*p);
  }
  if(f.contact==='bash'){const beat=Math.sin(Math.PI*f.bashAge/.38);ctx.translate(v.x*2.1*beat,v.y*1.3*beat);ctx.rotate(v.x*.09*beat);}
  if(f.contact==='block'&&Number.isFinite(f.blockAge)&&f.blockAge<.17){
   ctx.rotate(-Math.max(-1,Math.min(1,v.x))*.11*Math.sin(Math.PI*f.blockAge/.17));
  }
  if(f.contact==='strike'&&f.moveAge<.40){
   const beat=Math.sin(Math.min(1,f.moveAge/.36)*Math.PI);
   if(['thrust','command-thrust','pike-jab','lance'].includes(f.move))ctx.translate(v.x*beat*1.5,v.y*beat*1.25);
   else if(['cut','command-cut'].includes(f.move))ctx.rotate((u.i%2?1:-1)*beat*.10);
  }
  const a=f.patrol?Patrol:f.special?S:f.long?L:A,sprites=f.patrol?patrolPages:f.special?signaturePages:f.long?longPages:pages;
  const scale=horse?K*1.28:K,dw=a.width*scale,dh=a.height*scale;
  const row=Math.floor(f.index/a.columns),pageRows=a.pageRows??Math.max(1,row+1),tw=a.tileW??a.width,th=a.tileH??a.height;
  ctx.drawImage(sprites[Math.floor(row/pageRows)],f.index%a.columns*tw,(row%pageRows)*th,tw,th,-dw*.5,-a.foot*scale,dw,dh);
  ctx.restore();return true;
 }
 function shieldWallReady(s,q,u){
  return q.role==='swords'&&q.formation==='guard'&&!q.brokenFormation&&!q.moving&&
   window.StoneForm.settled(s,q)&&u.hp>0&&!u.fall&&!u.onStair&&
   !(s.time<u.disorder)&&!(s.time<u.downUntil)&&!(s.time<u.respondUntil)&&!(q.pullRisk>.6);
 }
 const frontCache=new WeakMap();
 function shieldFront(q){
  const t=frontCache.get(q);if(t)return t;
  const fx=Math.cos(q.face),fy=Math.sin(q.face),living=q.units.filter(u=>u.hp>0&&!u.fall);
  if(!living.length)return living;
  const edge=Math.max(...living.map(u=>u.x*fx+u.y*fy));
  const front=living.filter(u=>!u.longSword&&edge-(u.x*fx+u.y*fy)<5.2);
  frontCache.set(q,front);return front;
 }
 function clearRoster(s){for(const q of s.squads)frontCache.delete(q);}
 window.RigMotion={draw,ready:img,loaded,frameFor,shieldFront,clearRoster};
})();
