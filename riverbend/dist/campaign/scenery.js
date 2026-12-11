/* Backdrops for actual campaign interactions, independent of rewards or state writes. */
(function(g){
 'use strict';
 const root=new URL('./assets/locations/',document.currentScript.src);
 const road={
  letter1:'hiring-hall',cart:'rain-road',border:'gate-town',mule:'rain-road',ferry:'ferry',
  healer:'healer-tent',drill:'training',boots:'camp',hire:'training',orders:'rain-road',berth:'ferry',
  clerk:'oakenshield',letter2:'granary-office',sable:'smithy',stray:'rain-road',
  'wide-escort':'riverbend','trap-cart':'rain-road','trap-hire':'camp',bram:'gate-castle',
  dirty:'oakenshield-town',test:'granary-office',letter3:'council-hall',parley:'shuttered-yard',
  notice:'camp-depleted',departure:'ashes',recovery:'ashes'
 };
 const url=id=>new URL(id+'.webp',root).href;
 function backdrop(el,id){
  if(!el)return;
  el.style.setProperty('--river-scene','url("'+url(id)+'")');
  el.style.setProperty('--stage-backdrop','url("'+url(id)+'")');
  el.classList.add('scene-grounded');
  el.dataset.backdrop=id;
 }
 function plate(id){
  if(!id)return null;
  const im=document.createElement('img');im.className='scene-plate';im.loading='lazy';im.decoding='async';im.alt='';im.src=url(id);
  return im;
 }
 const mapArt={riverbend:'riverbend-castle',gate:'gate-castle',millbrook:'millbrook',oakenshield:'oakenshield',ashenford:'ashenford-town',frostcrag:'frostcrag-town'};
 const speakerPlate=(text,name,opts={})=>{
  const make=(tag,copy,cls)=>{const el=document.createElement(tag);if(copy)el.textContent=copy;if(cls)el.className=cls;return el;};
  const ribbon=make('div',null,'campaign-ribbon'), tag=make('div',null,'campaign-nameplate'), paper=make('div',null,'campaign-paper');
  const speaker=make('strong',name,'campaign-paper-name');tag.append(speaker);
  if(opts.role)tag.append(make('small',opts.role));
  paper.append(text);
  if(!opts.noListener){
   const listener=make('div',null,'campaign-listener'), portrait=make('img');portrait.src=new URL('../../succession/portraits/rowan.webp',root).href;portrait.alt='';
   const copy=make('span');copy.append(make('small','Listening'),make('strong','Rowan'));listener.append(portrait,copy);paper.append(listener);
  }
  ribbon.append(tag,paper);return ribbon;
 };
 g.RiverScenery={road,url,backdrop,plate,mapArt,speakerPlate};
})(globalThis);
