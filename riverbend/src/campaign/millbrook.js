/* The Millbrook bid is chapter state, not battlefield logic. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MillbrookContract=api;
})(globalThis,()=>{
  'use strict';
  const fresh=()=>({step:'letter',day:1,asked:false,scouted:false,route:null,helped:false,evidence:false,bid:null,terms:null,motive:null,after:null});
  const steps=['letter','road','ferry','arrival','terms','ready','muster','declined','debrief'];
  const read=raw=>raw&&steps.includes(raw.step)&&Number.isSafeInteger(raw.day)&&raw.day>=1&&raw.day<=5?{...fresh(),...raw}:fresh();
  const advance=(s,m,rewards={})=>({...s,...rewards,millbrook:m});
  const eligible=s=>s.stage===1&&!s.pending;
  const knows=m=>m.scouted||m.evidence;
  const bidDay=(s,m=read(s.millbrook))=>m.day+Math.max(0,Number(s.road?.days)||0);
  function offer(s,m,company){
    const earned=m.evidence||m.asked||marker(company)||(company?.trust>=2&&company?.ready>=16)||s.renown>=2;
    const day=bidDay(s,m);
    if(day<=2&&earned)return 'open';
    if(day>2&&(m.evidence||marker(company)||(company?.trust>=2&&company?.ready>=16)||s.renown>=2))return 'counter';
    return 'recovery';
  }
  const marker=company=>company?.drill>=1&&company?.ready>=18;
  const squadNames={line:'Ward Infantry',pikes:'Pike Guard',bows:'Longbows',horse:'Light Horse'};
  const roleOf=p=>p.slot.split(':')[0];
  const mode=(m,p)=>['reserve','camp'].includes(m.assignments?.[p.id])?m.assignments[p.id]:'field';
  function muster(s,company){
    const m=read(s.millbrook), people=company?.people??[];
    return Object.entries(squadNames).map(([role,name])=>{
      const rank=people.filter(p=>roleOf(p)===role).map(p=>({...p,order:p.state==='ready'?mode(m,p):'unavailable'}));
      const field=rank.filter(p=>p.order==='field'), deputy=field.length&&!field[0].slot.endsWith(':0')?field[0].name:null;
      return {role,name,rank,field:field.length,reserve:rank.filter(p=>p.order==='reserve').length,deputy};
    });
  }
  function assign(s,company,id,value){
    const m=read(s.millbrook),group=muster(s,company).find(g=>g.rank.some(p=>p.id===id)),p=group?.rank.find(p=>p.id===id);
    if(!eligible(s)||m.step!=='muster'||!p||p.state!=='ready'||!['field','reserve','camp'].includes(value))return null;
    const assignments={...m.assignments};
    if(value==='field')delete assignments[id];else assignments[id]=value;
    const next=advance(s,{...m,assignments}), groups=muster(next,company),after=groups.find(g=>g.role===group.role);
    const total=group.rank.filter(p=>p.state==='ready').length;
    if(after.reserve>1||after.field<Math.min(total,2)||groups.filter(g=>['line','pikes'].includes(g.role)).reduce((n,g)=>n+g.field,0)<2)return null;
    return next;
  }
  function act(s,id,company){
    if(!eligible(s))return s;
    const m=read(s.millbrook),set=(patch,d={})=>advance(s,{...m,...patch},d);
    if(m.step==='letter'){
      if(id==='ask'&&!m.asked)return set({asked:true});
      if(id==='scout'&&!m.scouted)return set({scouted:true,day:m.day+1});
      if(id==='read')return set({step:'road'});
    }
    if(m.step==='road'){
      if(id==='main')return set({step:'arrival',route:id,day:m.day+1});
      if(id==='ferry'&&s.supply>=1)return set({step:'ferry',route:id,day:m.day+2},{supply:s.supply-1});
    }
    if(m.step==='ferry'){
      if(id==='help'&&s.supply>=1)return set({step:'arrival',helped:true,evidence:true,day:m.day+1},{supply:s.supply-1});
      if(id==='ask-ferry')return set({step:'arrival',evidence:true});
      if(id==='leave-ferry')return set({step:'arrival'});
    }
    if(m.step==='arrival'&&id==='bid'){
      const bid=offer(s,m,company);
      return set({bid,step:'terms'});
    }
    if(m.step==='terms'){
      if(id==='full'&&m.bid!=='recovery')return set({step:'ready',terms:id});
      if(id==='staged')return set({step:'ready',terms:id});
      if(id==='stores'&&m.bid!=='recovery')return set({step:'ready',terms:id});
    }
    if(m.step==='ready'&&id==='muster')return set({step:'muster'});
    if(m.step==='muster'&&id==='brief-back')return set({step:'ready'});
    if(['letter','road','arrival','terms','ready','muster'].includes(m.step)&&id==='decline')return set({step:'declined'});
    return s;
  }
  const maxPay=m=>m.bid==='recovery'?8:m.terms==='stores'?9:m.terms==='staged'?10:12;
  function plan(s,company){
    const m=read(s.millbrook);
    if(!eligible(s)||!['ready','muster'].includes(m.step))return null;
    const groups=muster(s,company);
    if(company?.people&&groups.filter(g=>['line','pikes'].includes(g.role)).reduce((n,g)=>n+g.field,0)<2)return null;
    const disposition=groups.flatMap(g=>g.rank.filter(p=>['camp','reserve'].includes(p.order)).map(p=>({slot:p.slot,name:p.name,order:p.order})));
    return {bid:m.bid,terms:m.terms,disposition,prep:knows(m)?'guides':marker(company)?'charter':null,time:m.terms==='stores'?9:0,
      escort:true,day:m.day,route:m.route,asked:m.asked,scouted:m.scouted,evidence:m.evidence,helped:m.helped};
  }
  function settle(p,r){
    const pay=maxPay(p), won=r.outcome==='won';
    const pct=Math.floor(Math.max(0,Math.min(100,Number(r.objectives?.wagonPercent)||0)));
    const partial=!won&&p.terms==='staged'&&r.objectives?.mode==='escort'&&pct>=55;
    const silver=won?pay:partial?4:0, supply=won?(p.terms==='stores'?2:1):0, renown=won?(p.bid==='recovery'?1:2):0;
    const result=won?'The grain reached the far bank.':partial?'The wagon passed the agreed checkpoint. You earned the first installment, not the delivery fee.':'The wagon did not reach the far bank. No delivery fee was paid.';
    return {silver,supply,renown,pct,partial,result};
  }
  return {fresh,read,bidDay,act,offer,marker,plan,maxPay,settle,muster,assign};
});
