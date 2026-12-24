/* SPDX-License-Identifier: MIT */
'use strict';
// Placing and arranging by hand: passages stay joined to rooms, a double-click reaches one piece inside a group,
// copies can be pasted, a stamp shows itself before it lands, and names are typed where they sit.
const roomsOf=m=>m.objects.filter(o=>o.room&&o.points?.length>2);
const handsLocked=(o,m)=>o.locked||groupFor(o,m)?.locked;

// Which rooms a passage joins, and which doors belong to it, worked out once and then remembered.
function readPassages(m){
 const rooms=roomsOf(m);if(rooms.length<2)return [];const edge=(o,p)=>Math.min(...o.points.map((a,i)=>segmentDistance(...p,a,o.points[(i+1)%o.points.length]))),out=[];
 for(const o of m.objects){if(o.kind!=='route'||o.wall||!o.points?.length||!(o.interiorHub||o.interiorPassage))continue;
  if(!o.roomFrom||!o.roomTo){const near=p=>rooms.map(r=>[edge(r,p),r]).sort((a,b)=>a[0]-b[0])[0],a=near(o.points[0]),b=near(o.points.at(-1));if(!a||!b||a[1]===b[1]||a[0]>9||b[0]>9)continue;o.roomFrom=a[1].id;o.roomTo=b[1].id;}
  const a=rooms.find(r=>r.id===o.roomFrom),b=rooms.find(r=>r.id===o.roomTo);if(!a||!b)continue;
  for(const [i,r,p] of [[0,a,o.points[0]],[1,b,o.points.at(-1)]])if(!m.objects.some(d=>d.passageId===o.id&&d.passageEnd===i)){const d=m.objects.find(d=>d.symbol==='door'&&!d.passageId&&d.groupId&&d.groupId===r.groupId&&Math.hypot(d.x-p[0],d.y-p[1])<12);if(d){d.passageId=o.id;d.passageEnd=i;}}
  out.push({o,a,b});}
 return out;
}
function routePassage(m,{o,a,b}){
 const W=m.width,H=m.height,rooms=roomsOf(m),sheet=[[4,4],[W-4,4],[W-4,H-4],[4,H-4]],mid=r=>r.roomCenter||interiorCentroid(r.points),join=orthogonalRoomPassage({...a,roomCenter:mid(a)},{...b,roomCenter:mid(b)},sheet,rooms.map(r=>r===a||r===b?r:{...r}).filter(r=>r!==a&&r!==b),o.stroke||28),p=join?.p||rayWallPoint(mid(a),mid(b),a.points),q=join?.q||rayWallPoint(mid(b),mid(a),b.points);
 if(!p||!q)return;o.points=join?.points||[p,q];const run=m.objects.find(w=>w.waterRun===o.id);if(run)run.points=clone(o.points);for(const [i,r,at] of [[0,a,p],[1,b,q]]){const d=m.objects.find(d=>d.passageId===o.id&&d.passageEnd===i);if(d){[d.x,d.y]=at;d.rotation=interiorDoorAngle(r.points,at);}}
}
function followRooms(m){const moved=new Set(chosenObjects(m).filter(o=>o.room).map(o=>o.id));if(!moved.size)return;for(const p of readPassages(m))if(moved.has(p.a.id)||moved.has(p.b.id))routePassage(m,p);}
// Walls fitted around the rooms are fitted again once a room has settled.
function refitWalls(m){const s=m.generationSettings||{},shell=m.objects.find(o=>o.buildingShell&&!o.spaceShell);if(!shell||s.roomFollowingExterior===false||s.buildingOutline==='custom'||!m.interiorPlan?.blueprint||(m.floorIndex||0)>0||handsLocked(shell,m))return;const outline=roomFollowingEnvelope(m,m.objects);if(outline?.length>=4){const old=shell.points;for(const w of m.objects)if(['window','door'].includes(w.symbol)&&!w.passageId&&!handsLocked(w,m)){const near=(q,poly)=>poly.map((a,i)=>{const c=poly[(i+1)%poly.length],dx=c[0]-a[0],dy=c[1]-a[1],L=dx*dx+dy*dy||1,k=clamp(((q[0]-a[0])*dx+(q[1]-a[1])*dy)/L,.12,.88),at=[a[0]+dx*k,a[1]+dy*k];return{d:Math.hypot(at[0]-q[0],at[1]-q[1])+(L<1600?40:0),at,a:Math.atan2(dy,dx)*180/Math.PI};}).sort((x,y)=>x.d-y.d)[0],q=[w.x,w.y],was=near(q,old),now=near(q,outline);if(was.d<14&&now.d>3){const turn=now.a-was.a;[w.x,w.y]=now.at;w.rotation=(w.rotation||0)+turn;}}shell.points=outline;m.buildingEnvelope=clone(outline);}}
// A street can lead to a district, which has an outline instead of a single spot. It keeps its distance from the middle of it.
let streetHolds=new Map();const areaMiddle=o=>{const b=handsBoundsRaw(o);return[b.x+b.w/2,b.y+b.h/2];},handsBoundsRaw=o=>{const xs=o.points.map(p=>p[0]),ys=o.points.map(p=>p[1]);return{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};};
function holdStreets(m){streetHolds=new Map();if(!m)return;const areas=new Map(m.objects.filter(o=>o.points?.length).map(o=>[o.id,o]));for(const o of m.objects)if(o.points?.length&&(areas.has(o.linkFrom)||areas.has(o.linkTo))){const hold=(id,p)=>{const a=areas.get(id);if(!a)return null;const c=areaMiddle(a);return[p[0]-c[0],p[1]-c[1]];};streetHolds.set(o.id,[hold(o.linkFrom,o.points[0]),hold(o.linkTo,o.points.at(-1))]);}}
const handsLinkedBase=updateLinkedRoutes;updateLinkedRoutes=function(m,reroute=false){
 const byId=new Map(m.objects.map(o=>[o.id,o])),spot=id=>{const o=byId.get(id);return !o||!o.points?.length;},set=[];for(const o of m.objects)if(o.linkFrom&&o.linkTo&&o.points?.length&&(!spot(o.linkFrom)||!spot(o.linkTo))){set.push([o,o.linkFrom,o.linkTo]);o.linkTo='';}
 try{handsLinkedBase(m,reroute);}finally{for(const [o,a,b] of set){o.linkTo=b;const holds=streetHolds.get(o.id)||[],ends=[[a,0,holds[0]],[b,o.points.length-1,holds[1]]];for(const [id,i,hold] of ends){const t=byId.get(id);if(!t)continue;if(!t.points?.length)o.points[i]=[t.x,t.y];else if(hold){const c=areaMiddle(t);o.points[i]=[c[0]+hold[0],c[1]+hold[1]];}}}}
if(m.kind!=='building')return;followRooms(m);if(reroute){if(chosenObjects(m).some(o=>o.room))refitWalls(m);settleIntoRooms(m,chosenObjects(m));}};
// Furniture belongs to the room it stands in, so it comes along when the room moves.
function settleIntoRooms(m,objects){
 if(m.kind!=='building'||!Array.isArray(objects)||objects.some(o=>o.room))return;const rooms=roomsOf(m);
 for(const o of objects){if(!['symbol','image'].includes(o.kind)||o.passageId||o.symbol==='door'||o.symbol==='window'||handsLocked(o,m))continue;const own=groupFor(o,m);if(own&&own.kind!=='room')continue;const room=[...rooms].reverse().find(r=>pointInPolygon(o.x,o.y,r.points));
  if(room&&!room.groupId)makeMapGroup(m,room.label||'Room',[room],'room');const id=room?.groupId||'';if((o.groupId||'')!==id)o.groupId=id;}
}
const handsAddBase=addMapObject;addMapObject=function(kind,p){const o=handsAddBase(kind,p);if(kind==='symbol')settleIntoRooms(currentMap(),[o]);return o;};
const handsCommitBase=cartoCommitPath;cartoCommitPath=function(points,tool=mapTool){const m=currentMap(),rooms=roomsOf(m),o=handsCommitBase(points,tool);if(!o&&['land','region','lake','room'].includes(tool))toast('That was a line. Draw around the edge of the '+({land:'land',lake:'lake',room:'room'}[tool]||'area')+', or choose Shape and drag a box.');if(o&&tool==='room'){const count={};for(const r of rooms)if(r.floorMaterial)count[r.floorMaterial]=(count[r.floorMaterial]||0)+1;const usual=Object.entries(count).sort((a,b)=>b[1]-a[1])[0]?.[0];if(usual)o.floorMaterial=usual;const like=rooms.find(r=>r.stroke>1);if(like)o.stroke=like.stroke;const b=objectBounds(o);o.labelPoint=[b.x+b.w/2,b.y+Math.min(30,b.h*.3)];makeMapGroup(m,o.label||'New room',[o],'room');for(const s of m.objects)if(s!==o&&s.kind==='symbol'&&!s.groupId)settleIntoRooms(m,[s]);}return o;};

// A floor copied from another works out its own passages again.
const handsFloorBase=addBuildingFloor;addBuildingFloor=function(base,name){const floor=handsFloorBase(base,name),ids=new Set(floor.objects.map(o=>o.id));for(const o of floor.objects){if(o.roomFrom&&!ids.has(o.roomFrom)||o.roomTo&&!ids.has(o.roomTo)){delete o.roomFrom;delete o.roomTo;}if(o.passageId&&!ids.has(o.passageId)){delete o.passageId;delete o.passageEnd;}}return floor;};

// Two rooms can be joined by hand.
function joinChosenRooms(m){
 const [a,b]=chosenObjects(m).filter(o=>o.room);if(!a||!b)throw Error('Shift-click two rooms first.');if(readPassages(m).some(p=>p.a===a&&p.b===b||p.a===b&&p.b===a))throw Error('Those two rooms already share a passage.');
 for(const r of [a,b])if(!r.groupId)makeMapGroup(m,r.label||'Room',[r],'room');const t=mapTheme(m),like=m.objects.find(o=>o.roomFrom&&o.stroke),o=generatedObject('route',{points:[[0,0],[1,1]],interiorPassage:true,interiorHub:true,road:true,layer:'terrain',floorMaterial:a.floorMaterial||'stone',smooth:false,stroke:like?.stroke||28,color:t.land,displayName:`${a.label||'Room'} → ${b.label||'Room'}`,roomFrom:a.id,roomTo:b.id,autoGenerated:false}),at=m.objects.findIndex(x=>x.room);
 m.objects.splice(Math.max(0,at),0,o);[a,b].forEach((r,i)=>m.objects.push(generatedObject('symbol',{symbol:'door',x:0,y:0,size:23,color:t.ink,groupId:r.groupId,passageId:o.id,passageEnd:i,displayName:(r.label||'Room')+' · passage door',autoGenerated:false})));routePassage(m,{o,a,b});return o;
}

// ---- One piece inside a group ---------------------------------------------------------------------------------
let handsInside='';
const handsMembersBase=groupMembers;groupMembers=function(o,m=currentMap()){return handsInside&&o.groupId===handsInside?[o]:handsMembersBase(o,m);};
const handsPickable=e=>currentMap().objects.find(o=>o.id===e.target.closest?.('[data-object]')?.dataset.object);

// ---- Copy, cut, paste, repeat and select all ------------------------------------------------------------------
let handsClip=null,handsPastes=0;
function copyChosen(m){const objects=chosenObjects(m);if(!objects.length)return 0;const groups=new Set(objects.map(o=>o.groupId).filter(Boolean));handsClip={map:m.id,objects:clone(objects),groups:clone((m.groups||[]).filter(g=>groups.has(g.id)))};handsPastes=0;return objects.length;}
function pasteClip(m,at){
 if(!handsClip)return;const ids=new Map(handsClip.objects.map(o=>[o.id,uid()])),gids=new Map(handsClip.groups.map(g=>[g.id,uid()])),whole=g=>{const n=handsClip.objects.filter(o=>o.groupId===g.id).length;return n>1||g.kind==='room'&&handsClip.objects.some(o=>o.groupId===g.id&&o.room);},b=boundsFor(handsClip.objects),step=22*++handsPastes,d=at?[at[0]-b.x-b.w/2,at[1]-b.y-b.h/2]:[step,step];
 m.groups??=[];const taken=new Set(m.groups.map(g=>g.name)),kept=handsClip.groups.filter(whole);for(const g of kept){let name=g.name,i=2;while(taken.has(name))name=g.name+' '+i++;taken.add(name);m.groups.push({...clone(g),id:gids.get(g.id),name,locked:false});}
 const copies=handsClip.objects.map(o=>{const n=clone(o);n.id=ids.get(o.id);n.autoGenerated=false;n.groupId=kept.some(g=>g.id===o.groupId)?gids.get(o.groupId):'';for(const k of ['linkFrom','linkTo','motionRoute','roomFrom','roomTo','passageId','waterRun'])if(n[k])n[k]=ids.get(n[k])||'';if(o.passageId&&!n.passageId){delete n.passageId;delete n.passageEnd;}relocateObject(n,o,d[0],d[1]);return n;});
 m.objects.push(...copies);mapMulti=new Set(copies.map(o=>o.id));mapSelection=copies[0].id;settleIntoRooms(m,copies.filter(o=>!o.groupId));return copies.length;
}
document.addEventListener('keydown',e=>{
 if(view!=='maps'||mapInteractionMode!=='edit'||$('#dialog').open||e.target.closest?.('input,textarea,select,[contenteditable]')||!(e.ctrlKey||e.metaKey)||e.altKey)return;const k=e.key.toLowerCase(),m=currentMap();if(!['c','x','v','d','a'].includes(k)||k==='c'&&String(getSelection()))return;
 if(k==='a'){mapTool='select';handsInside='';mapMulti=new Set(m.objects.filter(o=>objectVisible(o,m)&&!handsLocked(o,m)).map(o=>o.id));mapSelection=[...mapMulti][0]||null;}
 else if(k==='v'){if(!handsClip)return;e.preventDefault();e.stopImmediatePropagation();mutate(()=>pasteClip(m,handsClip.map!==m.id?cartoHover||[m.width/2,m.height/2]:null));mapTool='select';render();return;}
 else{const n=chosenObjects(m).length;if(!n)return;const held=handsClip;copyChosen(m);if(k==='x')mutate(()=>{const gone=new Set(chosenObjects(m).filter(o=>!handsLocked(o,m)).map(o=>o.id));m.objects=m.objects.filter(o=>!gone.has(o.id));mapMulti.clear();mapSelection=null;});if(k==='d'){mutate(()=>pasteClip(m));handsClip=held;}if(k==='c')toast(n===1?'Copied. Ctrl+V places it, on this map or another.':`${n} pieces copied. Ctrl+V places them, on this map or another.`);}
 e.preventDefault();e.stopImmediatePropagation();refreshMap();
},true);
window.addEventListener('keydown',e=>{if(e.key.startsWith('Arrow')&&view==='maps')holdStreets(currentMap());if(e.key==='Escape')handsInside='';},true);

// ---- Names: typed where they sit, with a selection box that fits the words ----------------------------------------
const handsBoundsBase=objectBounds;objectBounds=function(o){if(o.kind!=='label'||o.points||!o.label)return handsBoundsBase(o);const w=Math.max(o.size||28,o.label.length*(o.size||28)*(.5+(o.letterSpacing||0)*.4)),h=(o.size||28)*1.2;return{x:o.x-w/2,y:o.y-h*.78,w,h};};
function typeOnMap(o,fresh=false){
 const stage=$('#mapStage'),m=currentMap(),svg=stage?.querySelector('svg');if(!svg||$('.map-type'))return;const q=svg.createSVGPoint();[q.x,q.y]=o.labelPoint&&o.points?o.labelPoint:[o.x,o.y];const s=q.matrixTransform(svg.getScreenCTM()),box=stage.parentElement.getBoundingClientRect(),input=document.createElement('input');input.className='map-type';input.value=fresh?'':o.label||'';input.placeholder='Type a name';input.setAttribute('aria-label','Name on the map');input.style.left=clamp(s.x-box.left,120,box.width-120)+'px';input.style.top=clamp(s.y-box.top,70,box.height-60)+'px';stage.parentElement.append(input);
 let over=false;const end=keep=>{if(over)return;over=true;const text=input.value.trim();input.remove();const live=currentMap()?.id===m.id&&m.objects.find(x=>x.id===o.id);if(!live)return;if(keep&&text&&text!==live.label)mutate(()=>{live.label=text;if(live.kind==='label'||live.room){live.displayName=text;const g=live.room&&groupFor(live,m);if(g)g.name=text;}if(live.room)live.labelPoint=roomNamePoint(live.points,text,live.labelSize||16);});};
 input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')end(true);if(e.key==='Escape')end(false);};input.onblur=()=>end(true);input.onpointerdown=e=>e.stopPropagation();setTimeout(()=>{input.focus();input.select();});
}

// ---- The stage --------------------------------------------------------------------------------------------------
const STAMP_FOR={building:['chest','Interior details'],space:['planet','Space & exploration'],system:['planet','Space & exploration']};
let levelBeforePoints='group';const handsToolBase=setCartoTool;setCartoTool=function(tool){if(tool==='nodes'&&mapTool!=='nodes')levelBeforePoints=mapEditLevel;if(tool==='select'&&mapTool==='nodes'){mapEditLevel=levelBeforePoints;levelBeforePoints='group';}if(tool==='symbol'&&!customBrush){const m=currentMap(),first=STAMP_FOR[m.kind],outdoors=['town','capital','mountain','forest'].includes(mapSymbol);if(first&&outdoors){mapSymbol=first[0];if(MAP_ASSET_CATEGORIES[first[1]])mapAssetCategory=first[1];}}handsToolBase(tool);};
function stampGhost(stage,e){
 stage.querySelector('[data-stamp-ghost]')?.remove();if(mapTool!=='symbol'||mapInteractionMode!=='edit'||customBrush||!e||e.buttons)return;const m=currentMap(),svg=stage.querySelector('svg');if(!svg||!SYMBOLS[mapSymbol])return;const p=snapMapPoint(mapPoint(e),m),t=mapTheme(m),o=generatedObject('symbol',{symbol:mapSymbol,x:p[0],y:p[1],size:ghostSize(),color:t.ink,variant:Number.isFinite(window.nextBrushVariant)?window.nextBrushVariant:0,layer:'symbols'}),g=document.createElementNS('http://www.w3.org/2000/svg','g');g.dataset.stampGhost='true';g.setAttribute('opacity','.55');g.setAttribute('pointer-events','none');let art='';try{renderingMap=m;art=objectSVG(o,m,true);}catch{return;}g.innerHTML=art;svg.append(g);
}
const ghostSize=()=>brushSize;
// Selecting redraws the map under the pointer, so the browser never reports a double-click there; two quick presses are counted here instead.
let handsPress=null;
function countPresses(stage,run){
 stage.ondblclick=null;const down=stage.onpointerdown,up=stage.onpointerup;let start=null;
 stage.onpointerdown=e=>{start=e.button===0?[e.clientX,e.clientY]:null;down?.(e);};
 stage.onpointerup=e=>{up?.(e);if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>4){handsPress=null;start=null;return;}start=null;const now=performance.now(),again=handsPress&&now-handsPress.t<450&&Math.hypot(e.clientX-handsPress.x,e.clientY-handsPress.y)<6;handsPress=again?null:{t:now,x:e.clientX,y:e.clientY};if(again)run?.(underPointer(e));};
}
const underPointer=e=>({target:document.elementsFromPoint(e.clientX,e.clientY).find(x=>x.closest?.('#mapStage')&&!x.closest('[data-transform]')&&x.closest('[data-object]'))||e.target,clientX:e.clientX,clientY:e.clientY,shiftKey:e.shiftKey,altKey:e.altKey,ctrlKey:e.ctrlKey,preventDefault:()=>e.preventDefault(),stopPropagation:()=>e.stopPropagation()});
const handsBindBase=bindMap;bindMap=function(){handsBindBase();const stage=$('#mapStage');if(!stage)return;if(mapInteractionMode!=='edit'){countPresses(stage,stage.ondblclick);return;}const down=stage.onpointerdown,move=stage.onpointermove,dbl=stage.ondblclick,leave=stage.onpointerleave;
 stage.onpointerdown=e=>{stage.querySelector('[data-stamp-ghost]')?.remove();if(e.button===0&&mapTool==='select'&&!e.target.closest('[data-transform]')){const o=handsPickable(e);if(handsInside&&o?.groupId!==handsInside)handsInside='';}if(e.button===0&&mapTool==='sculpt'&&!currentMap().terrain&&!currentMap().objects.some(o=>o.coastEditable||o.kind==='land')){toast('This map has no coastline to push. Draw one with Land first.');return;}const before=mapTool==='label'&&e.button===0?currentMap().objects.length:-1;if(mapTool==='select'||mapTool==='nodes'){readPassages(currentMap());holdStreets(currentMap());}down(e);coastLive=e.button===0&&mapTool==='sculpt'?mapSelection||'':'';if(before>=0&&currentMap().objects.length>before){const o=currentMap().objects.at(-1);if(o.kind==='label'){mapTool='select';render();typeOnMap(o,true);}}};
 stage.onpointermove=e=>{move(e);stampGhost(stage,e);};stage.onpointerleave=e=>{leave?.(e);stage.querySelector('[data-stamp-ghost]')?.remove();};
 countPresses(stage,e=>{const m=currentMap(),o=handsPickable(e);if(mapTool!=='select'||!o){dbl?.(e);return;}if(world.maps.some(c=>c.parentId===m.id&&c.parentObjectId===o.id)||o.entryId){dbl?.(e);return;}
  if(o.kind==='label'||e.target.closest('text')&&o.label){mapMulti=new Set([o.id]);mapSelection=o.id;refreshMap();typeOnMap(o);return;}
  if(o.groupId&&mapEditLevel==='group'&&!handsLocked(o,m)){handsInside=o.groupId;mapMulti=new Set([o.id]);mapSelection=o.id;refreshMap();toast('Now moving pieces inside '+(groupFor(o,m)?.name||'this group')+'. Escape or a click outside returns to whole groups.');return;}dbl?.(e);});
};
// While a stroke is being made only the stroke is drawn; the map itself is redrawn once, when it lands.
let coastLive='';const coastRefreshBase=refreshMap;refreshMap=function(){coastLive='';return coastRefreshBase();};
const handsStageBase=drawCartoStage;drawCartoStage=function(){
 const svg=$('#mapStage svg'),mode=cartoPointer?.mode;
 if(svg&&coastLive&&mapTool==='sculpt'){const o=currentMap().objects.find(o=>o.id===coastLive);svg.querySelector('[data-live]')?.remove();if(o){const scale=(mapViewport?.w||currentMap().width)/Math.max(1,svg.getBoundingClientRect().width),d=`M${o.points.map(p=>p.map(n=>n.toFixed(1)).join(' ')).join('L')}Z`,ring=cartoHover?`<circle cx="${cartoHover[0]}" cy="${cartoHover[1]}" r="${coastSculpt.size/2}" fill="#ffffff18" stroke="#fff" stroke-width="${2*scale}"/>`:'';svg.insertAdjacentHTML('beforeend',`<g data-live="true" pointer-events="none"><path d="${d}" fill="${mapTheme(currentMap()).land}" fill-opacity=".45" stroke="#fff" stroke-width="${5*scale}" stroke-opacity=".6"/><path d="${d}" fill="none" stroke="#bc692e" stroke-width="${2.2*scale}"/>${ring}</g>`);}return;}
 const round=['texture','forest','mountain','erase'].includes(mapTool);if(!svg||mapInteractionMode!=='edit'||!(mode?['draw','stamp','texture'].includes(mode):round)){handsStageBase();return;}
 const m=currentMap(),t=mapTheme(m);svg.querySelector('[data-live]')?.remove();let art='';const line=(pts,color,width,opacity)=>`<path d="M${pts.map(p=>p.join(' ')).join('L')}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round"/>`;
 if(mode==='stamp'){const fresh=[];for(let i=m.objects.length-1;i>=0&&!svg.querySelector(`[data-object="${m.objects[i].id}"]`);i--)fresh.unshift(m.objects[i]);const old=renderingMap;renderingMap=m;try{for(const o of fresh)svg.insertAdjacentHTML('beforeend',objectSVG(o,m,false));}finally{renderingMap=old;}}
 if(mode==='texture'&&cartoPointer.object){const o=cartoPointer.object,colour=o.material==='custom'||o.material==='colour'||o.material==='color'?o.color:({forest:t.forest,grass:t.forest,water:t.sea,mountain:t.mountain,road:t.route}[o.material]||o.color||t.ink);art+=line(o.points,colour,o.stroke,Math.min(.6,o.opacity||.6));}
 if(mode==='draw'&&cartoPointer.points?.length>1){const scale=(mapViewport?.w||m.width)/Math.max(1,svg.getBoundingClientRect().width),closed=['land','region','lake','room'].includes(cartoPointer.tool),p=cartoPointer.points;art+=line(p,'#fff',5*scale,.7)+line(p,'#bc692e',2.4*scale,1)+(closed&&p.length>3?`<path d="M${p.at(-1).join(' ')}L${p[0].join(' ')}" stroke="#bc692e" stroke-width="${1.6*scale}" stroke-dasharray="${5*scale} ${4*scale}"/>`:'');}
 if(round&&cartoHover){const r=(mapTool==='texture'||mapTool==='erase'?cartoBrush.size:brushSize*2)/2;art+=`<circle cx="${cartoHover[0]}" cy="${cartoHover[1]}" r="${r}" fill="none" stroke="#fff" stroke-width="2" opacity=".8"/><circle cx="${cartoHover[0]}" cy="${cartoHover[1]}" r="${r}" fill="none" stroke="#4b3926" stroke-width=".8"/>`;}
 if(art)svg.insertAdjacentHTML('beforeend',`<g data-live="true" pointer-events="none">${art}</g>`);
};
const handsEnhanceBase=enhanceMapView;enhanceMapView=function(){handsEnhanceBase();if(view!=='maps'||mapInteractionMode!=='edit')return;const m=currentMap(),arrange=$('.wr-arrange');if(arrange&&arrangementUnits().length<2)arrange.remove();$('#waLocalDetails')?.remove();
 if(mapInspectorTab==='arrange'&&chosenObjects(m).filter(o=>o.room).length===2)$('#nObject,.carto-selection,#mapInspector section,#mapInspector h3')?.insertAdjacentHTML('afterend','<button data-action="hands-join" class="hands-join">Join these two rooms</button>');};
document.addEventListener('click',e=>{if(!e.target.closest('[data-action="hands-join"]'))return;try{mutate(()=>joinChosenRooms(currentMap()));}catch(error){toast(error.message);}});
Object.assign(window.JagoWorld,{addBuildingFloor,bindMap,addMapObject,cartoCommitPath,updateLinkedRoutes,enhanceMapView,readPassages,joinChosenRooms,pasteClip,copyChosen});
