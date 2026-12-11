/* Painted image coordinates. Gameplay uses exactly 0.75 of each position. */
(function(g){
'use strict';
const maps={
 millbrook:{name:'Millbrook Ford',tag:'River crossing',note:'Take the far bank. The stone bridge is the only crossing here: use infantry to open the lane and bows to cover the far end.',
 goal:'Far bank',target:[944,345,83],hold:9,limit:125,
 blue:[[373,410],[450,474],[320,487],[390,559]],red:[[814,340],[1001,424],[1069,302],[1126,511]],
 // The visible bridge deck is open. The gorge and the water under the arch aren't.
 blocks:[[[222,0],[415,0],[507,117],[625,174],[695,238],[695,285],[717,321],[816,398],[882,505],[934,587],[1097,768],[858,768],[824,692],[728,651],[696,582],[666,518],[625,438],[603,371],[548,311],[485,287],[463,252],[437,196],[337,112]],
 [[370,204],[410,174],[473,182],[492,245],[453,281],[388,273]]],
 openings:[[[535,363],[619,328],[698,313],[820,309],[859,326],[851,357],[720,350],[657,367],[558,414]]],
 hard:[[370,204,490,281]],lanes:[[[445,412],[585,380],[700,341],[813,333],[944,345]]],look:[699,352]},
 oakenshield:{name:'Oakenshield Glade',tag:'Woodland junction',note:'Hold the crossroads. Woodland pockets conceal a flanking squad until enemies approach; trees, boulders and wagons give broken sightlines.',
 goal:'Crossroads',target:[703,428,116],hold:12,limit:125,
 blue:[[387,426],[394,528],[284,406],[286,581]],red:[[884,421],[958,296],[1090,395],[1063,535]],
 blocks:[[[0,0],[145,0],[149,94],[219,174],[246,233],[174,280],[105,358],[65,520],[0,587]],
 [[192,0],[577,0],[603,49],[512,91],[458,110],[338,136],[237,102]],
 [[777,0],[1376,0],[1376,279],[1248,274],[1178,218],[1101,167],[1015,134],[949,126],[857,111],[789,75]],
 [[1278,287],[1376,270],[1376,768],[1190,768],[1152,657],[1187,574],[1223,489],[1223,392]],
 [[0,730],[159,653],[252,655],[289,624],[348,610],[394,628],[467,635],[528,661],[574,768],[0,768]],
 [[857,768],[946,685],[1007,607],[1107,555],[1168,619],[1183,768]],
 [[303,315],[385,302],[404,346],[350,373],[300,352]],
 [[461,155],[535,130],[569,162],[547,191],[462,206]],
 [[778,550],[833,526],[870,546],[893,573],[864,598],[786,604]]],
 cover:[[[354,128],[434,113],[470,140],[443,188],[376,197],[323,174]],
 [[1018,458],[1133,445],[1169,490],[1116,516],[1057,521],[1008,509]],
 [[440,569],[530,556],[584,590],[589,647],[541,682],[491,649]]],
 hard:[[305,322,387,357],[470,155,544,184],[805,541,868,585],[0,149,98,308],[1250,282,1376,526]],
 lanes:[[[380,527],[517,436],[703,428],[859,432],[1012,529]],[[444,238],[586,261],[766,296],[923,265]]],look:[704,416]},
 frostcrag:{name:'Frostcrag Pass',tag:'Snowbound approach',note:'Snow shelves slow the march. Ice and cliff faces are impassable, and foot soldiers can use the tighter shoulders.',
 goal:'Gate approach',target:[857,312,65],hold:11,limit:132,
 blue:[[409,515],[318,568],[330,505],[220,644]],red:[[828,312],[886,255],[956,353],[814,389]],
 playable:[[[37,713],[121,643],[208,597],[302,487],[441,425],[522,411],[603,341],[692,305],[761,233],[830,236],[869,207],[909,219],[932,299],[988,323],[1054,341],[1044,397],[960,428],[894,445],[821,469],[735,480],[676,472],[600,487],[525,548],[432,591],[367,668],[309,699],[260,760],[40,760]]],
 road:[[168,689],[254,615],[350,552],[437,492],[530,458],[636,410],[734,377],[814,327],[881,275]],
 hard:[[1011,161,1165,301],[718,131,784,216]],
 lanes:[[[220,644],[350,552],[530,458],[734,377],[857,312]]],look:[821,328]},
 ashenford:{name:'Ashenford Canyon',tag:'Bridge and breach',note:'Cavalry can screen the bridge. The rubble throat is foot-only.',
 goals:[{name:'Bridge landing',at:[810,355,66],hold:6},{name:'Ruined courtyard',at:[1043,151,95],hold:9}],
 goal:'Bridge landing',target:[810,355,66],hold:6,limit:155,
 blue:[[423,543],[395,616],[322,583],[278,646]],red:[[841,355],[994,200],[1041,129],[1115,386]],
 playable:[[[40,726],[229,631],[258,562],[218,499],[187,426],[211,307],[208,216],[145,158],[75,113],[49,73],[174,119],[233,180],[266,207],[274,343],[278,454],[332,510],[416,512],[490,476],[568,439],[636,399],[704,361],[773,330],[764,282],[692,263],[658,224],[688,184],[713,155],[740,190],[734,239],[762,259],[800,265],[828,282],[861,283],[881,243],[911,215],[907,156],[892,114],[861,95],[913,62],[977,47],[1060,57],[1120,71],[1250,108],[1286,134],[1185,199],[1113,226],[1047,222],[994,204],[957,246],[932,290],[947,348],[1005,388],[1118,431],[1248,393],[1279,429],[1241,478],[1151,492],[1067,470],[981,445],[911,407],[844,382],[801,406],[740,445],[658,495],[591,533],[529,557],[488,602],[517,688],[538,760],[469,760],[432,679],[397,628],[344,620],[239,671],[127,737],[40,761]]],
 horseBlocks:[[[851,277],[880,245],[920,198],[949,211],[925,263],[923,306],[888,322]]],
 hard:[[816,129,896,238],[946,248,1003,347]],
 lanes:[[[425,543],[535,498],[636,443],[744,382],[815,353],[888,324],[908,274],[931,225],[1043,151]]],look:[825,354]}
};
maps.briar={...maps.oakenshield,art:'oakenshield',name:'Briar-Ridge Camp',tag:'Wooded quarry',
 note:'Clear the quarry before dark. The old stone cut gives the deserters cover, but this is a camp, not a fortress.',
 goal:'Quarry campsite',target:[745,356,104],hold:8,limit:95,
 blue:[[387,426],[394,528],[284,406],[286,581]],red:[[850,396],[889,280],[1010,340],[1063,535]],look:[745,356]};
maps['briar-remnant']={...maps.briar,name:'North-road Remnant',tag:'Oakenshield north road',goal:'Clear the north road',target:[680,300,90],hold:8,limit:95};
// Chapter I and practice use these objectives. The later dispatch mission overrides them.
maps.frostcrag.orders='Hold the '+maps.frostcrag.goal+' circle for '+maps.frostcrag.hold+' seconds. Keep at least two soldiers in the circle and outnumber the rivals there. The road can open while the fortress stays closed.';
const [landing,courtyard]=maps.ashenford.goals;
maps.ashenford.orders='Hold the '+landing.name+' for '+landing.hold+' seconds, then the '+courtyard.name+' for '+courtyard.hold+' seconds. Send foot soldiers through the rubble.';
g.CampaignBattleMaps=maps;if(typeof module!=='undefined')module.exports=maps;
})(typeof window==='undefined'?globalThis:window);
