const {test}=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('./camera.js');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' is not '+b);

test('the overview maps screen points to the same field points',()=>{
 const view=create(1100,660);
 assert.deepEqual(view.toWorld(240,367),{x:240,y:367});
});
test('zooming keeps the point under the pointer still',()=>{
 const view=create(1100,660);
 view.zoomAt(2,400,300);
 const p=view.toWorld(400,300);close(p.x,400);close(p.y,300);
 view.zoomAt(3,400,300);
 const q=view.toWorld(400,300);close(q.x,400);close(q.y,300);
});
test('the view never leaves the field and zoom stays between 1x and the limit',()=>{
 const view=create(1100,660);
 view.zoomAt(99,1100,660);
 assert.equal(view.z,view.MAX);
 view.pan(9999,9999);
 close(view.x+1100/view.z,1100);close(view.y+660/view.z,660);
 view.pan(-9999,-9999);assert.equal(view.x,0);assert.equal(view.y,0);
 view.zoomAt(.1);assert.equal(view.z,1);assert.equal(view.x,0);
});
test('focus centres a squad, and overview restores the whole field',()=>{
 const view=create(1100,660);
 view.focus(550,330);
 assert.ok(view.z>=2);
 const p=view.toWorld(550,330);close(p.x,550);close(p.y,330);
 view.overview();
 assert.deepEqual([view.z,view.x,view.y],[1,0,0]);
});
test('on a full screen the whole field sits clear of the controls',()=>{
 const view=create(1100,660);
 view.fit(1450,1100,{top:50,bottom:150});
 const a=view.toScreen(0,0),b=view.toScreen(1100,660);
 assert.ok(a.x>=-1e-9&&b.x<=1450+1e-9&&a.y>=50-1e-9&&b.y<=950+1e-9);
 close(b.x-a.x,1450);                                  // as wide as the screen allows
 close((a.y+b.y)/2,500);                               // centred in the clear part
 const p=view.toWorld(...Object.values(view.toScreen(240,367)));close(p.x,240);close(p.y,367);
});
test('zoomed in, each edge of the field can be panned out from under the controls',()=>{
 const view=create(1100,660);
 view.fit(1450,1050,{top:50,bottom:150});
 view.zoomAt(2);
 view.pan(9999,9999);
 close(view.toScreen(1100,660).x,1450);close(view.toScreen(1100,660).y,900);
 view.pan(-9999,-9999);
 close(view.toScreen(0,0).x,0);close(view.toScreen(0,0).y,50);
});
