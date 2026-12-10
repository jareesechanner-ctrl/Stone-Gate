'use strict';
const fs=require('node:fs'),nodepath=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync('dist/short-kings-atlas.js','utf8');
for(const docPath of ['/','/campaign-field/index.html','/sub/campaign-field/index.html']){
 const doc=new URL(docPath,'https://riverbend.invalid');
 const src=new URL(docPath==='/'?'./short-kings-atlas.js':'../short-kings-atlas.js?art=2',doc).href;
 const window={};
 vm.runInNewContext(script,{window,document:{currentScript:{src}},URL});
 const urls=Array.from(window.ShortKingsAtlas.urls);
 assert(urls.length>1);
 for(const url of urls){
  assert.equal(new URL(url).pathname,nodepath.posix.dirname(new URL(src).pathname).replace(/\/$/,'')+'/'+new URL(url).pathname.split('/').pop());
  assert(fs.existsSync('dist/'+new URL(url).pathname.split('/').pop()),'all atlas pages are packaged');
 }
}
console.log('PASS authored atlas images resolve from the shared script in standalone and nested campaign paths');
