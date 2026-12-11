/* Local entry point into the current chapter. Never launches or changes an expedition. */
(function(g){
 'use strict';
 const sites={
  millbrook:{title:'Millbrook briefing',goal:'Escort the grain wagon across the ford. The driver moves only while the road is clear and his escort stays with him.',art:'millbrook'},
  oakenshield:{title:'Oakenshield briefing',goal:'Hold the crossroads and one approach together. A clear route is not proof of who ordered the toll.',art:'oakenshield'},
  riverbend:{title:'Riverbend briefing',goal:'Account for the keep, market and gate separately in the siege report. Releasing reserve stores is a separate decision.',art:'riverbend-castle'},
  frostcrag:{title:'Frostcrag briefing',goal:'Secure the high ground. Read the approach before committing the company to the pass.',art:'frostcrag-town'},
  ashenford:{title:'Ashenford briefing',goal:'Recover the dispatch and bring it out through the west-road exit. Finding it isn’t the same as delivering it.',art:'ashenford-town'}
 };
 const query=()=>new URL(location.href).searchParams.get('briefing');
 function render(root,{state,active,records=[],nativeURL=null,controlsLabel='See current orders',instruction=null}){
  if(!root)return;
  const id=query(),site=Object.hasOwn(sites,id)?sites[id]:null;
  root.replaceChildren();root.hidden=!site;if(!site)return;
  const e=(tag,t)=>{const n=document.createElement(tag);n.textContent=t??'';return n;};
  const recap=records.findLast(r=>r?.map===id);
  const dedicated=state?.pending?.map===id||active===id;
  root.append(e('h2',site.title));
  const plate=g.RiverScenery?.plate(site.art);if(plate)root.append(plate);
  root.append(e('p',site.goal));
  if(recap){
   const details=recap.dossier?.copy??recap.description??(recap.outcome==='won'?'Objective completed in the filed report.':'Objective not completed in the filed report.');
   root.append(e('p','Last filed dispatch: '+details));
  }
  if(!dedicated)root.append(e('p',instruction??(state?.pending?'Another expedition is open. This one cannot be selected or launched from here.':
    'This is not the assigned expedition. The briefing is available to read, but no mission was selected.')));
  if(dedicated&&nativeURL){
   const a=e('a',controlsLabel);a.className='quiet';a.href=nativeURL;root.append(a);
  }
 }
 g.RiverLocalBrief={render,sites};
})(globalThis);
