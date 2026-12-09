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
