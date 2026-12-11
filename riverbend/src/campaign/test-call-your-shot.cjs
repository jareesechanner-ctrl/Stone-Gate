const a=require('node:assert/strict'),S=require('./call-your-shot'),T=require('./travel'),C=require('./camp/company');
const c=T.offer(C.fresh(1),'trip','ashenford','Ashenford','/');
a.equal(T.forecast(c,'trip','arbitrary'),c);const marked=T.forecast(c,'trip','time');a.equal(T.get(marked,'trip').shot,'time');
a.equal(T.forecast(marked,'trip','skip').journeys.trip.shot,'skip');
a.deepEqual(S.compare({shot:'money'},{outcome:'won'}),{call:'Money',actual:'Nothing stopped you',events:[]});
a.equal(S.compare({shot:'crossing',arrival:'late'},{outcome:'won'}).events[0],'Time · Road clock: arrival missed the deadline.');
a.match(S.compare({shot:'silence'},{outcome:'lost',reason:'The company broke'}).actual,/No clear cause recorded/);
a.match(S.compare({},{outcome:'lost',reason:'The objective was not secured before relief'}).actual,/^Time/);
a.match(S.compare({roadObstacle:'crossing'},{outcome:'won'}).events[0],/^Crossing/);
a.equal(S.compare(null,{outcome:'won'}),null);
console.log('PASS optional one-tap forecast and evidence-only obstacle comparison');

const many=S.compare({shot:'money',arrival:'late',roadObstacles:['flooded-ford','ferry-unaffordable']},{outcome:'lost',objectives:{wagonStops:2},reason:'The objective was not secured before relief'});a.equal(many.events.length,5);a.equal(S.valid('silence'),false);a.equal(T.forecast(c,'trip','silence'),c);
