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
