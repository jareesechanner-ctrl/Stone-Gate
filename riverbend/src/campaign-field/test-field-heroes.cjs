'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),H=require('./field-heroes-ui.js');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'riverbend-field-heroes-'));
execFileSync('python3',[path.join(__dirname,'build-field.py'),temp]);
const engine=fs.readFileSync(path.join(temp,'engine.js'),'utf8').split('/* Authored Short Kings rigs')[0];
fs.rmSync(temp,{recursive:true,force:true});
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const root={location:{search:'?map=millbrook'},URLSearchParams};
for(const body of [read('maps.js'),engine,read('succession.js'),read('game.js')])new Function('window','module','require',body)(root,undefined,undefined);
const B=root.CampaignField;
const packet={company:{roster:[
 {slot:'line:0',name:'Rook',state:'ready'},
 {slot:'pikes:0',name:'Nessa',state:'ready'},
 {slot:'bows:0',name:'Isel',state:'wounded'},
 {slot:'horse:0',name:'Tarin',state:'regrouping'}
]}};
const battle=B.make('cautious','',packet);
const cast=H.roster(battle);
assert(cast.some(a=>a.p.name==='Rook'&&a.u.companySlot==='line:0'));
assert(cast.some(a=>a.p.name==='Nessa'&&a.u.companySlot==='pikes:0'));
assert(!cast.some(a=>a.p.name==='Isel'||a.p.name==='Tarin'),'unavailable people do not enter a highlight roster');
assert(!cast.some(a=>a.p.name==='Rowan'),'player identity is not an invented battlefield unit');
const rook=cast.find(a=>a.p.name==='Rook').u;
rook.hp=0;
assert(!H.marks(battle,cast).some(a=>a.u===rook),'fallen people remain familiar but lose map markers');
assert(H.roster(battle).some(a=>a.u===rook),'fallen deployed people can still be identified in the ledger');
const foes=battle.s.squads.filter(q=>q.team==='red').flatMap(q=>q.units.map(u=>({q,u})));
const named=foes.find(({q,u})=>H.identity(q,u));
assert(named);
assert(!H.marks(battle,[]).length,'no marker can come from outside the actual visibility list');
assert(H.marks(battle,[named]).some(a=>a.u===named.u),'visible real rival can be marked');
const stale={name:'Rook',companySlot:'line:2',hero:{name:'Edwin',emblem:'♥'}};
assert.equal(H.identity({team:'blue'},stale),null,'never promote a copied hero property or a name at the wrong company slot');
assert.equal(H.identity({team:'red'},{name:'Sergeant Venn',i:0}).name,'Sergeant Venn');
console.log('PASS named characters are real deployed units, missing/fallen disambiguation and exact visible sprite scope');
