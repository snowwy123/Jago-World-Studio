/* SPDX-License-Identifier: MIT · Both finished worlds open from the New world dialog, check clean, link up and survive saving. */
'use strict';
const { chromium } = require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{const b=await chromium.launch({channel:'msedge'}),p=await b.newPage({viewport:{width:1400,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 await p.goto('file:///'+path.resolve(__dirname,'../../index.html').replaceAll('\\','/'));await p.waitForFunction(()=>window.appReady&&window.worldShellReady);
 for(const [key,people,maps]of[['aster',18,15],['wayfarer',11,9]]){
  await p.evaluate(()=>newWorldDialog());await p.locator(`[data-example-world=${key}]`).click();await p.waitForFunction(n=>world.maps.length===n,maps);
  const r=await p.evaluate(()=>{const reached=new Set([world.maps[0].id]);let grew=true;while(grew){grew=false;for(const m of world.maps)if(!reached.has(m.id)&&reached.has(m.parentId)){reached.add(m.id);grew=true;}}
   const copy=upgradeWorld(JSON.parse(JSON.stringify(world)));validateProject(copy);
   return{people:world.entries.filter(e=>e.type==='Character').length,faces:world.entries.filter(e=>e.type==='Character'&&!e.avatar?.look).length,checks:worldChecks(),loose:world.maps.filter(m=>!reached.has(m.id)).map(m=>m.name),empty:world.entries.filter(e=>(e.body||'').length<80).map(e=>e.name),branches:world.documents.flatMap(d=>d.branches||[]).filter(x=>!world.documents.some(d=>d.id===x.targetId)).length};});
  assert.equal(r.people,people);assert.equal(r.faces,0);assert.deepEqual(r.checks,[]);assert.deepEqual(r.loose,[]);assert.deepEqual(r.empty,[]);assert.equal(r.branches,0);
  await p.locator('[data-action="n-example-guide"]').click();assert.ok((await p.locator('.example-tour').innerText()).length>200);await p.locator('[data-action="close-dialog"]').click();
  for(const v of ['entries','writing','storyroom','timeline','calendar','boards','connections','family','maps','worldkit','sounddesk','home'])await p.evaluate(v=>navigate(v),v);
 }
 assert.deepEqual(errors,[]);await b.close();console.log('Example worlds pass');
})().catch(e=>{console.error(e);process.exit(1);});
