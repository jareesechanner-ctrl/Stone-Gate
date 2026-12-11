/* Read-only world projection. The campaign and company saves remain authoritative. */
(function(g,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.RiverLocations=api;})(globalThis,()=>{
'use strict';
const pin=(id,label,x,y,desc,occupants=[],actions=[])=>({id,label,x,y,desc,occupants,actions});
const loc=(name,region,xy,backdropAsset,hotspots,parent=null)=>({name,region,xy,backdropAsset,hotspots,parent});
const art=name=>()=>name;
const see=(id,label,x,y,desc,to)=>pin(id,label,x,y,desc,[],['visit:'+to]);
const places={
 camp:loc('By Rowan’s Fire','Company camp',[23.4,76],x=>x.empty?'ashes':x.scale==='Depleted'?'camp-depleted':'camp',[
  pin('fire','Main Fire',43,68,'Find the voices around the fire, or pull up a stool without spending energy.',['Rook','Nessa','Bram'],['listen','notice','loyalty']),
  pin('healer','Healer’s Lamp',15,59,'The last lamp stays lit for the people who cannot march yet.',['wounded'],['treatment']),
  see('drill','Drill Yard',79,48,'Go down to the fenced training grounds to drill the ranks or fill an open place.','training')]),
 riverbend:loc('Riverbend','The granary town',[56,48.6],x=>x.road.contract==='declined'?'riverbend-sable':x.delivery==='delivered'?'riverbend-full':'riverbend',[
  pin('factor','Factor’s Office',27,57,'A contract, a tally, and a place to ask what the town is actually paying for.',['Iona','Hal'],['ledger','chapter']),
  pin('granary','Granary Yard',50,70,'Read the wagon receipts before assuming the town has its grain.',['Yardkeeper'],['local:granary','ledger','chapter']),
  pin('well','The Well',75,66,'Off duty, there are things Iona will say here that she will not sign at her desk.',['IonaWell'],['private']),
  pin('inn','Town Gate / Inn',83,42,'Where rival captains hear about the next job before its ink dries.',['Sable'],['chapter']),
  see('keep','Above the walls',65,24,'The inner keep has its own courtyard and stores.','riverbend_castle')]),
 millbrook:loc('Millbrook Ford','The Millbrook road',[54.6,81.8],()=> 'millbrook',[
  pin('wagon','Crossing Tally',23,63,'Read the escort terms and the filed result.',[],['ledger','millbrook']),
  pin('bridge','Stone Bridge',53,57,'The state of the crossing is in the latest dispatch, not in the tracks on the bank.',['Venn'],['millbrook']),
  pin('far-bank','Far Bank',77,51,'A place to read the route and decide who needs to get through.',[],['millbrook']),
  see('village','Millbrook Village',28,27,'The mill and houses are uphill from the ford.','millbrook_town')]),
 oakenshield:loc('Oakenshield Glade','Woodland crossing',[8.5,53.5],x=>x.secured?'oakenshield-secured':'oakenshield',[
  pin('tollhouse','Burned Tollhouse',28,58,'Burned stone shows what happened here. It does not say who gave the order.',['Clerk'],['ledger','road']),
  pin('cellar','Collapsed Cellar',51,67,'The receipts matter more than the story people tell about the ruin.',[],['ledger']),
  pin('tree-line','Tree Line',76,44,'Look back toward the clearing before committing to an approach.',[],['oakenshield']),
  see('hamlet','Oakenshield Hamlet',50,29,'The woodcutters’ homes are beyond the toll clearing.','oakenshield_town')]),
 lower_bend_ferry:loc('Lower Bend Ferry','The licensed landing',[39,57.5],()=> 'ferry',[
  pin('warden','Warden’s Hut',22,55,'The landing has a keeper, and a favor here belongs to someone.',['Warden'],['road']),
  pin('skiff','The Ferry Landing',53,66,'Check the family obligation before counting on a second trip.',['NessaFerry'],['ledger','road']),
  pin('ridge','Ridge Path',80,49,'The long road is a different choice, not free passage by another name.',[],['map']),
  see('cottages','Lower Bend Hamlet',31,31,'The ferrymen’s cottages sit back from the water.','lower_bend_town')]),
 the_crossing:loc('The Crossing','The council road',[68,65],()=> 'crossing',[
  pin('council','Council Pavilion',23,46,'A place in the room is not a vote. Bring what the record can support.',['IonaCouncil','Hal'],['ledger','claim']),
  pin('causeway','Stone Causeway',53,59,'Field objectives and the hearing are separate.',['Cael'],['claim']),
  pin('witness','Witness Tents',76,56,'Only the people and documents on record can speak for the road.',['Clerk'],['ledger','claim']),
  see('market','Crossing Market',47,31,'Look down the road from the hearing to the market.','crossing_town')])
};
Object.assign(places,{
 gate:loc('Gate Ward Town','Muster town · not company quarters',[25.8,70],art('gate-town'),[
  pin('square','Muster Square',45,64,'Read the company rolls before making a promise about who can march.',['Rook'],['local:muster','roster','gate']),
  see('castle','Gate Ward Castle',57,24,'Iona hires captains beyond the gatehouse. The company stays out at Rowan’s Fire.','gate_castle'),
  see('training','Training Grounds',79,58,'The yard is open between expeditions.','training')]),
 frostcrag:loc('Frostcrag Village','The high pass',[49.8,18.4],art('frostcrag-town'),[
  pin('wayhouse','Pass Wayhouse',36,57,'Shelter before the pass. The frontier briefing holds the actual orders.',[],['local:pass','frostcrag']),
  pin('snow','Snow Road',73,57,'Check the record before counting on the ridge as a road home.',[],['ledger','frostcrag'])]),
 ashenford:loc('Ashenford Waytown','The canyon road',[74.3,79.3],art('ashenford-town'),[
  pin('inn','Dispatch Inn',31,54,'Check the assignment posted for the canyon road.',[],['local:dispatch','ledger','ashenford']),
  pin('ford','Stone Ford',70,59,'The canyon assignment and its objectives are on the war table.',[],['ashenford'])]),
 ironpeak:loc('Ironpeak Town','The mountain road',[36.4,16.5],art('ironpeak-town'),[
  pin('market','Slate Market',39,65,'A miners’ market at the foot of the citadel.',[],['map']),
  see('castle','Ironpeak Citadel',66,37,'Look up into the citadel court. Its campaign chapter is not open.','ironpeak_castle')]),
 halcyon:loc('Port Halcyon','The eastern harbor',[84.2,20.6],art('halcyon-town'),[
  pin('quay','Timber Quay',68,68,'The docks and warehouses are on the chart. No port contracts are open yet.',[],['map']),
  pin('stores','Harbor Warehouses',33,46,'Storehouses line the seawall. This is a view, not a trade menu.',[],['map'])]),
 sunscar:loc('Sunscar Town','The eastern canyon',[92.6,60],art('sunscar-town'),[
  pin('bazaar','Evening Bazaar',33,62,'The shops are in the shadow of the bastion. No eastern contracts are open yet.',[],['map']),
  see('castle','Sunscar Bastion',72,29,'The bastion terrace overlooks the canyon road.','sunscar_castle')]),
 millbrook_town:loc('Millbrook Village','Above Millbrook Ford',null,art('millbrook-town'),[
  pin('mill','Water Mill',34,51,'The village keeps its own tally of the flour. A filed wagon receipt answers a different question.',['Miller'],['local:mill','ledger','millbrook']),
  pin('common','Village Common',64,67,'Open the escort briefing to review the contract and its real choices.',[],['millbrook'])],'millbrook'),
 oakenshield_town:loc('Oakenshield Hamlet','Beyond the woodland crossing',null,art('oakenshield-town'),[
  pin('common','Woodcutters’ Common',44,63,'The people in the clearing do not all know who signed the orders at the tollhouse.',['Clerk'],['local:statement','ledger','road']),
  pin('trail','Tollhouse Lane',76,55,'The lane returns to the old toll clearing.',[],['visit:oakenshield'])],'oakenshield'),
 gate_castle:loc('Gate Ward Castle','Castle courtyard',null,art('gate-castle'),[
  pin('hall','Hiring Hall',49,46,'Return to the hiring conversation or Chapter I’s command table.',[],['gate']),
  pin('court','Muster Court',28,71,'See who is fit for the next expedition.',['Rook'],['roster','gate']),
  see('yard','Training Gate',76,59,'Go to the company’s drill yard.','training')],'gate'),
 riverbend_castle:loc('Riverbend Inner Keep','The town’s inner castle',null,art('riverbend-castle'),[
  pin('court','Keep Courtyard',48,64,'The last filed siege dispatch tells you what actually held.',[],['ledger','riverbend']),
  pin('stores','Reserve Stores',74,57,'Only a real delivery or a command decision releases the stores.',[],['riverbend','ledger'])],'riverbend'),
 ironpeak_castle:loc('Ironpeak Citadel','Mountain castle',null,art('ironpeak-castle'),[
  pin('court','Upper Courtyard',49,62,'An illustrated view of the mountain keep; no audience is available.',[],['map']),
  pin('stairs','Rampart Stairs',75,48,'The ledges overlook the slate roofs of Ironpeak Town.',[],['visit:ironpeak'])],'ironpeak'),
 sunscar_castle:loc('Sunscar Bastion','Canyon castle',null,art('sunscar-castle'),[
  pin('arch','Bastion Gate',63,48,'The eastern gate is charted, but there is no available battle here.',[],['map']),
  pin('terrace','Canyon Terrace',28,64,'The road below returns to the sandstone town.',[],['visit:sunscar'])],'sunscar'),
 lower_bend_town:loc('Lower Bend Hamlet','The ferry settlement',null,art('lower-bend-town'),[
  pin('nets','Net Yard',43,61,'Ferry access is a family obligation, not a reward for renown.',['NessaFerry'],['local:fare','ledger','visit:lower_bend_ferry']),
  pin('guest','Ferrymen’s Cottages',70,50,'Read the available crossing decisions before promising passage.',[],['road'])],'lower_bend_ferry'),
 crossing_town:loc('Crossing Market','Below the hearing',null,art('crossing-town'),[
  pin('stalls','Market Stalls',46,63,'What can be bought in town is not what can be proved at the hearing.',[],['local:hearing','ledger']),
  pin('hall','Council Lane',73,51,'Follow the lane back to the pavilion to see the hearing’s current terms.',[],['visit:the_crossing','claim'])],'the_crossing'),
 training:loc('Company Training Grounds','Formation yard & drill lanes',null,art('training'),[
  pin('formation','Formation Yard',47,62,'Drill the company at the existing cost. Training changes the same Drill stat that carries into battles.',['Rook'],['orders']),
  pin('range','Archery & Sparring Lanes',78,49,'Review squad readiness or speak with the troops about what they need. Individual weapon upgrades are not sold here.',['Isel','Tarin'],['roster']),
  pin('recruits','Quartermaster’s Shed',20,57,'Fill real vacancies without removing names from the memorial.',[],['orders','roster'])],'camp')
});
const roads=[['camp','millbrook'],['camp','oakenshield'],['millbrook','riverbend'],['oakenshield','riverbend'],['camp','lower_bend_ferry'],['lower_bend_ferry','riverbend'],['riverbend','the_crossing'],['camp','gate'],['riverbend','frostcrag'],['riverbend','ashenford'],['frostcrag','ironpeak'],['riverbend','halcyon'],['ashenford','sunscar']];
const root='riverbend.campaign.';
const valid=Object.hasOwn;
const get=(storage,key)=>{try{return JSON.parse(storage.getItem(root+key+'.v1')||'null');}catch{return null;}};
const living=p=>['ready','wounded'].includes(p?.state);
function projection(storage,mode,company,requested){
 const one=get(storage,'chapter-one');
 const crisis=mode==='crisis'||mode==='claim-crisis', two=get(storage,'succession'+(crisis?'.crisis':''));
 const three=get(storage,'claim'+(crisis?'.crisis':''));
 const ch=mode==='claim'||mode==='claim-crisis'?3:mode==='succession'||mode==='crisis'?2:1;
 const campaign=ch===1?one:ch===2?two:three??two, ledgerChapter=ch===3&&!three?2:ch;
 const road={...(ch===1?one:ch===2?two:three??two)?.road};
 if(ch===1&&road.contract==null&&one?.interview?.signed)road.contract='signed';
 const roster=company?.people??company?.roster??[];
 const regrouping=roster.filter(p=>p.state==='regrouping');
 const people=roster.filter(living);
 const companyCount=people.length+regrouping.length;
 const named=name=>people.find(p=>p.name===name);
 const first=one?.records?.find(r=>r.map==='millbrook'||r.map==='oakenshield');
 const delivery=road.approach?.delivery??(first?.map==='millbrook'&&first?.contract?.pct===100&&first.outcome==='won'?'delivered':null);
 const secured=first?.map==='oakenshield'&&first.outcome==='won'||road.approach?.map==='oakenshield'&&road.approach.won===true||[...(two?.records??[]),...(three?.records??[])].some(r=>r.map==='oakenshield'&&r.outcome==='won');
 const empty=!companyCount||['alone','subordinate'].includes(road.party);
 const scale=empty?'Rowan Alone':companyCount<12?'Depleted':companyCount>25||road.scale>0?'Established':'Small Company';
 const stage=one?.stage??0, pending=campaign?.pending?.map;
 const chosen=first?.map;
 const terminal=Boolean(road.ending||campaign?.rowan_alive===false||road.rowan_alive===false);
 const closedMill=Boolean((road.millbrookDeclined||one?.road?.millbrookDeclined||one?.millbrook?.step==='declined'||chosen==='oakenshield'||road.contract==='declined')&&chosen!=='millbrook');
 const closedOak=chosen==='millbrook';
 const ferryRoad=road.ferry??one?.road?.ferry;
 const ferryClosed=ferryRoad==='burned';
 const access={camp:'open',riverbend:stage>=2||ch>=2?'open':'ahead',
  millbrook:closedMill?'closed':stage>=1||ch>=2?'open':'ahead',
  oakenshield:closedOak?'closed':stage>=1||ch>=2?'open':'ahead',
  lower_bend_ferry:ferryClosed?'closed':(stage>=1||ch>=2)&&named('Nessa')?'open':'ahead',
  the_crossing:terminal?'closed':ch>=3||two?.stage>=3?'open':'ahead'};
 const activeFrontier=stage>=3||ch>=2;
 Object.assign(access,{gate:'open',frostcrag:activeFrontier?'open':'ahead',ashenford:activeFrontier?'open':'ahead',ironpeak:'ahead',halcyon:'ahead',sunscar:'ahead'});
 for(const [id,entry] of Object.entries(places))if(entry.parent)access[id]=access[entry.parent];
 if(terminal||empty)access.training='closed';
 const firstId=one?.records?.[0]?.runId;
 let privateWell=false;
 try{privateWell=!!firstId&&one?.interview?.signed&&one.records.some(r=>r.map==='riverbend'&&r.outcome==='won');}catch{}
 const T=globalThis.RiverTravel, parties=globalThis.RiverParties;
 const journal=T?.read(storage);
 const oneReady=ch===1&&parties?.latest(journal,'riverbend.campaign.chapter-one.v1',stage);
 const trip=T?.active(journal)??oneReady;
 const current=terminal?'camp':trip?.phase==='road'?'camp':['arrival','ready'].includes(trip?.phase)&&valid(places,trip.target)?trip.target:pending&&valid(places,pending)?pending:ch===3&&access.the_crossing==='open'?'the_crossing':
  ch===2?'riverbend':stage>=3&&['frostcrag','ashenford'].includes(one?.records?.at(-1)?.map)?one.records.at(-1).map:stage>=2?'riverbend':
  stage===1&&one.millbrook?.route==='ferry'&&access.lower_bend_ferry==='open'?'lower_bend_ferry':
  stage===1&&one?.millbrook&&access.millbrook==='open'?'millbrook':'camp';
 const place=valid(places,requested)&&access[requested]!=='closed'?requested:'camp';
 const permitted=name=>!terminal&&![one,ch>1?two:null,ch>2?three:null].some(s=>{
   const id=name.toLowerCase();
   return s?.[id+'_alive']===false||s?.road?.[id+'_alive']===false||['dead','fallen','departed','deserted'].includes(s?.characters?.[id]?.state);
 });
 return {one,two,three,ch,campaign,ledgerChapter,road,privateWell,people,regrouping,companyCount,named,permitted,delivery,secured,empty,scale,access,place,current,terminal,crisis,mode,view:company};
}
const visitor=(id,name,role,portrait)=>({id,name,role,state:'ready',portrait,visitor:true});
const cast={
 Miller:visitor('miller','Millbrook miller','Keeper of the village tally'),Yardkeeper:visitor('yardkeeper','Granary yardkeeper','Weighs the incoming carts'),
 Bram:visitor('bram','Bram','Camp Hand'),Iona:visitor('iona','Iona','Riverbend’s factor','iona'),
 Hal:visitor('hal','Clerk Hal','Seal-clerk'),Clerk:visitor('clerk','Toll-clerk','Witness'),
 Sable:visitor('sable','Sable','Rival Captain','sable'),Cael:visitor('cael','Cael','Royal Claimant','cael'),
 Warden:visitor('warden','Landing Warden','Licensed ferryman'),Venn:visitor('venn','Sergeant Venn','Road patrol')};
function occupants(x,pin){
 if(x.terminal||x.access[x.place]!=='open'||x.place==='camp'&&x.empty)return [];
 const out=[];
 for(const name of pin.occupants){
  if(name==='wounded'){out.push(...x.people.filter(v=>v.state==='wounded'));continue;}
  if((['Rook','Nessa','Isel','Tarin'].includes(name))&&x.named(name)&&x.permitted(name)){out.push(x.named(name));continue;}
  if(name==='NessaFerry'&&x.named('Nessa')&&x.permitted('Nessa')&&x.access.lower_bend_ferry==='open'){out.push(x.named('Nessa'));continue;}
  const id=name.startsWith('Iona')?'Iona':name,c=cast[id];if(!c||!x.permitted(id))continue;
  if(['Miller','Yardkeeper'].includes(id)||id==='Bram'&&!x.empty||id==='Hal'&&x.road.contract!=='declined'||
   id==='Iona'&&x.road.contract!=='declined'&&(name==='Iona'&&x.road.contract==='signed'||name==='IonaCouncil'&&x.ch>=3||name==='IonaWell'&&x.privateWell)||
   id==='Sable'&&(x.road.contract==='declined'||x.ch>=2)||
   id==='Venn'&&!x.one?.records?.some(v=>v.map==='millbrook')&&x.ch===1||
   id==='Clerk'&&['present','disclosed'].includes(x.road.witness)||
   id==='Cael'&&x.ch>=3&&x.road.parley!=='closed'||
   id==='Warden'&&x.access.lower_bend_ferry==='open')out.push(c);
 }
 return out;
}
const towns={gate:'gate',millbrook:'millbrook_town',oakenshield:'oakenshield_town',riverbend:'riverbend',frostcrag:'frostcrag',ashenford:'ashenford',ironpeak:'ironpeak',halcyon:'halcyon',sunscar:'sunscar',lower_bend_ferry:'lower_bend_town',the_crossing:'crossing_town'};
const castles={gate:'gate_castle',riverbend:'riverbend_castle',ironpeak:'ironpeak_castle',sunscar:'sunscar_castle'};
return {places,roads,towns,castles,projection,occupants};
});
