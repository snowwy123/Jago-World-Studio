// SPDX-License-Identifier: MIT
// With a real mouse: a shelf shown, placed and moved near a wall turns its back to it; Ctrl and the switch leave it free.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path');
(async()=>{const b=await chromium.launch({channel:'msedge'}),errors=[];try{const p=await b.newPage({viewport:{width:1500,height:950}});p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));await p.goto('file:///'+path.resolve(__dirname,'../../index.html').replaceAll('\\','/'));await p.waitForFunction(()=>window.appReady&&window.worldShellReady);
 await p.evaluate(()=>{navigate('maps');mutate(()=>{const m=makeMap('Snap test',Object.keys(THEMES)[0]);m.kind='building';m.width=1000;m.height=700;m.objects=[generatedObject('region',{room:true,label:'Study',points:[[200,150],[800,150],[800,550],[200,550]],color:'#eeeeee'})];world.maps.push(m);selectedMap=m.id;});mapViewport=null;render();});
 const at=(x,y)=>p.evaluate(([x,y])=>{const s=document.querySelector('#mapStage svg'),q=s.createSVGPoint();q.x=x;q.y=y;const r=q.matrixTransform(s.getScreenCTM());return[r.x,r.y];},[x,y]),last=()=>p.evaluate(()=>{const o=currentMap().objects.at(-1);return{s:o.symbol,x:Math.round(o.x),y:Math.round(o.y),r:Math.round(((o.rotation||0)+360)%360)};}),pick=(s,size)=>p.evaluate(([s,size])=>{setCartoTool('symbol');mapSymbol=s;brushSize=size;render();},[s,size]);
 const place=async(s,size,x,y,key)=>{await pick(s,size);const q=await at(x,y);if(key)await p.keyboard.down(key);await p.mouse.move(q[0]-3,q[1]);await p.mouse.move(...q);await p.waitForTimeout(60);const ghost=await p.locator('[data-stamp-ghost]').evaluateAll(x=>x.map(g=>!!g.dataset.wall)[0]);await p.mouse.click(...q);if(key)await p.keyboard.up(key);await p.waitForTimeout(120);return{ghost,...await last()};};
 const top=await place('shelf',65,480,185);assert.deepEqual(top,{ghost:true,s:'shelf',x:480,y:175,r:0});
 const right=await place('shelf',65,770,350);assert.deepEqual([right.x,right.y,right.r],[775,350,90]);
 const bottom=await place('bed',65,500,505);assert.deepEqual([bottom.y,bottom.r],[500,180]);
 const corner=await place('chest',65,240,175);assert.deepEqual([corner.x,corner.y],[244,184]);
 const free=await place('shelf',65,480,350);assert.equal(free.ghost,false);assert.deepEqual([free.x,free.y,free.r],[480,350,0]);
 const held=await place('shelf',65,620,190,'Control');assert.ok(Math.abs(held.y-190)<2,'Ctrl leaves it: '+held.y);
 const door=await place('door',30,205,420);assert.equal(door.x,200);assert.ok([90,270].includes(door.r));
 // Move the free shelf to the left wall and away again.
 const id=await p.evaluate(()=>{const o=currentMap().objects.find(o=>o.symbol==='shelf'&&Math.round(o.y)===350&&Math.round(o.x)===480);setCartoTool('select');mapEditLevel='detail';mapMulti=new Set([o.id]);mapSelection=o.id;render();return o.id;}),spot=()=>p.evaluate(id=>{const o=currentMap().objects.find(o=>o.id===id);return[Math.round(o.x),Math.round(o.y),Math.round(((o.rotation||0)+360)%360)];},id),drag=async(a,c)=>{const q=await at(...a),r=await at(...c);await p.mouse.move(...q);await p.mouse.down();for(let i=1;i<=6;i++)await p.mouse.move(q[0]+(r[0]-q[0])*i/6,q[1]+(r[1]-q[1])*i/6);await p.mouse.up();await p.waitForTimeout(150);};
 await drag([480,350],[232,300]);const wall=await spot();assert.deepEqual(wall,[225,300,270]);await drag([225,300],[420,320]);const away=await spot();assert.ok(Math.abs(away[0]-420)<9&&Math.abs(away[1]-320)<9,'away '+away);
 await p.evaluate(()=>{currentMap().gridSettings.walls=false;});const off=await place('shelf',65,480,480);assert.ok(Math.abs(off.y-480)<2);
 await p.evaluate(()=>{const w=JSON.parse(JSON.stringify(world));validateProject(w);});
 if(process.env.SHOT){await p.evaluate(()=>{setCartoTool('select');mapMulti.clear();mapSelection=null;render();});await p.screenshot({path:process.env.SHOT});}
 assert.deepEqual(errors,[]);console.log('PASS wall snap');}finally{await b.close();}})().catch(e=>{console.error(e.message.slice(0,900));process.exit(1);});
