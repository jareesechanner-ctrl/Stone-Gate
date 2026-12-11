const fs=require('node:fs'),assert=require('node:assert/strict'),root={};
const data=fs.readFileSync('dist/Break-the-Line-Hold-Riverbend.html','utf8');
for(const [,s] of data.matchAll(/<script>([\s\S]*?)<\/script>/g)){
 new Function('window','module','require',s)(root,undefined,undefined);if(root.StoneOrders)break;
}
for(const scenario of ['defense','assault']){
 const s=root.StoneOrders.create({scenario}).state;
 assert.deepEqual(s.squads.flatMap(q=>q.units.filter(u=>u.longSword).map(u=>u.name)).sort(),['Edwin','Rafe']);
 const ward=s.squads.find(q=>q.id==='ward'),ed=s.squads.flatMap(q=>q.units).find(u=>u.name==='Edwin');
 assert.equal(root.FieldHeroes.read(ed).signature,'Last Stand');
 assert(!ward.units.some(u=>u.longSword));
}
const atlas=new Function('window',fs.readFileSync('dist/longsword-atlas.js','utf8')+';return window.ShortKingsLongswordAtlas')({});
const poses=Object.values(atlas.frames).flat();
assert(poses.length>=27&&atlas.urls.length>=2);
assert(poses.every(p=>p.length===8&&p.every(d=>d.length===2&&d.every(Number.isInteger))));
assert.equal(new Set(poses.flat(2)).size,poses.length*16);
console.log('PASS exactly two longsword heroes, unchanged signature, separate faction art, and eight directions for every pose');
