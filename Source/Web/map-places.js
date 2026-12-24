/* SPDX-License-Identifier: MIT */
'use strict';
// More places to generate, rooms that keep their furniture sensible when they change shape, and a battle map from any place.

// ---- Mines, sewers and crypts: the dungeon planner with rooms of their own ------------------------------------------
Object.assign(INTERIOR_DETAIL_ART,{
 crystal:'<path d="M-30 40L-40 6L-26-14L-12 8L-14 40Z M-12 40L-16-20L2-46L18-18L14 40Z M14 40L18 4L32-12L42 10L32 40Z"/><path d="M-26-14L-24 40M2-46L0 40M32-12L26 40M-16-20L2-10L18-18" fill="none"/>',
 statue:'<rect x="-34" y="-34" width="68" height="68"/><rect x="-26" y="-26" width="52" height="52" fill="none"/><path d="M-20 10Q-22-10-8-12H8Q22-10 20 10Q10 18 0 18T-20 10Z"/><circle cy="-6" r="10"/>',
 'sluice-wheel':'<circle r="36"/><circle r="26" fill="none"/><circle r="7"/><path d="M0-26V-7M0 7V26M-26 0H-7M7 0H26M-18-18L-5-5M5 5L18 18M18-18L5-5M-5 5L-18 18" fill="none"/>',
 furnace:'<path d="M-42 40V-22L-22-42H22L42-22V40Z"/><path d="M-22 40V8Q0-18 22 8V40Z"/><path d="M-10 38Q-16 20 0 8Q-2 20 8 18Q14 28 8 38M-42-6H-26M26-6H42M-42 16H-24M24 16H42" fill="none"/>'
});
for(const role of ['crystal','statue','sluice-wheel','furnace']){ALL_MAP_ASSETS.push(role);MAP_ASSET_CATEGORIES['Interior details'].push(role);SYMBOLS[role]={name:role.split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join(' '),glyph:'✦'};}
const SITE_ROOMS={
 mine:[
  {name:'Mine head',where:'start',props:[['stairs',.5,.6,.3],['lantern',.18,.32,.13],['lantern',.82,.32,.13],['crate',.2,.76,.18]]},
  {name:'Ore store',props:[['crate',.24,.46,.2],['crate',.46,.46,.2],['barrel',.72,.72,.17],['barrel',.84,.6,.15]]},
  {name:'Tool room',props:[['workbench',.5,.44,.3],['shelf',.8,.4,.22],['anvil',.26,.72,.2]]},
  {name:'Rich seam',big:true,props:[['coastal-rocks',.24,.5,.26],['coastal-rocks',.56,.66,.3],['lantern',.8,.4,.13]]},
  {name:'Miners’ rest',props:[['bedroll',.26,.5,.22],['bedroll',.5,.5,.22],['firepit',.74,.7,.19]]},
  {name:'Smelting floor',props:[['furnace',.5,.46,.3],['anvil',.26,.72,.2],['barrel',.78,.72,.17]]},
  {name:'Flooded gallery',pool:true,props:[['coastal-rocks',.16,.8,.16]]},
  {name:'Cave-in',props:[['coastal-rocks',.3,.5,.3],['coastal-rocks',.6,.68,.28],['coastal-rocks',.78,.42,.2]]},
  {name:'Cart turning',props:[['crate',.34,.6,.22],['crate',.62,.48,.22],['lantern',.82,.76,.12]]},
  {name:'Foreman’s office',where:'end',props:[['desk',.5,.5,.26],['shelf',.8,.4,.2],['chest',.24,.74,.17]]},
  {name:'Blasting store',where:'end',props:[['barrel',.3,.5,.18],['barrel',.5,.5,.18],['barrel',.4,.7,.18]]},
  {name:'Smugglers’ hole',where:'secret',props:[['chest',.36,.6,.2],['bedroll',.68,.56,.2]]},
  {name:'The deep find',where:'last',big:true,props:[['crystal',.5,.55,.34],['coastal-rocks',.2,.74,.22],['coastal-rocks',.8,.7,.22]]}
 ],
 sewer:[
  {name:'Street hatch',where:'start',props:[['stairs',.5,.6,.3],['lantern',.2,.34,.13]]},
  {name:'Main channel',big:true,pool:true,props:[['lantern',.14,.34,.12]]},
  {name:'Overflow basin',pool:true,props:[['barrel',.16,.8,.15]]},
  {name:'Sluice room',pool:true,props:[['sluice-wheel',.84,.36,.15],['crate',.16,.38,.15]]},
  {name:'Keeper’s store',props:[['shelf',.26,.44,.23],['barrel',.7,.5,.18],['crate',.5,.76,.18]]},
  {name:'Rat nest',props:[['bedroll',.32,.54,.2],['coastal-rocks',.66,.66,.2]]},
  {name:'Old cistern',pool:true,pillars:true,big:true,props:[]},
  {name:'Beggars’ hall',props:[['firepit',.5,.6,.2],['bedroll',.24,.5,.2],['bedroll',.76,.5,.2]]},
  {name:'Blocked grate',props:[['prison-bars',.5,.46,.28],['coastal-rocks',.28,.74,.2]]},
  {name:'Smugglers’ store',where:'end',props:[['crate',.26,.5,.2],['crate',.5,.5,.2],['chest',.74,.6,.19]]},
  {name:'Forgotten shrine',where:'end',props:[['altar',.5,.5,.26],['candle-cluster',.26,.6,.13],['candle-cluster',.74,.6,.13]]},
  {name:'Thieves’ door',where:'secret',props:[['table',.5,.6,.24],['chest',.78,.44,.17]]},
  {name:'Outfall',where:'last',big:true,pool:true,props:[['prison-bars',.5,.34,.24]]}
 ],
 crypt:[
  {name:'Burial steps',where:'start',props:[['stairs',.5,.6,.32],['candle-cluster',.2,.36,.13],['candle-cluster',.8,.36,.13]]},
  {name:'Family vault',props:[['sarcophagus',.26,.58,.26],['sarcophagus',.5,.58,.26],['sarcophagus',.74,.58,.26]]},
  {name:'Mourning hall',big:true,pillars:true,props:[['altar',.5,.46,.24],['bench',.5,.8,.26]]},
  {name:'Embalming room',props:[['table',.5,.55,.28],['shelf',.8,.4,.2],['cauldron',.22,.72,.18]]},
  {name:'Bone store',props:[['shelf',.22,.46,.23],['shelf',.5,.46,.23],['shelf',.78,.46,.23]]},
  {name:'Chapel of rest',pillars:true,props:[['altar',.5,.46,.26],['candle-cluster',.28,.48,.13],['candle-cluster',.72,.48,.13]]},
  {name:'Opened tomb',props:[['sarcophagus',.5,.55,.3],['coastal-rocks',.24,.74,.18]]},
  {name:'Record of names',props:[['books',.26,.7,.16],['desk',.52,.52,.26],['shelf',.8,.42,.22]]},
  {name:'Sunken graves',pool:true,props:[['sarcophagus',.18,.76,.2]]},
  {name:'Knight’s tomb',where:'end',props:[['sarcophagus',.5,.62,.3],['armour-stand',.22,.46,.2],['armour-stand',.78,.46,.2]]},
  {name:'Grave goods',where:'end',props:[['chest',.3,.6,.2],['chest',.6,.6,.2]]},
  {name:'Sealed niche',where:'secret',props:[['statue',.5,.55,.26]]},
  {name:'Tomb of the founder',where:'last',big:true,pillars:true,props:[['sarcophagus',.5,.6,.38],['statue',.5,.3,.18]]}
 ]
};
// Water runs down the middle of every sewer passage and stays inside round rooms.
function floodPassages(m,objects){const t=mapTheme(m),rooms=new Map(objects.filter(o=>o.room).map(o=>[o.id,o])),runs=[];for(const o of objects)if(o.interiorPassage&&!/^Hidden/.test(o.displayName))runs.push(generatedObject('route',{points:clone(o.points),road:true,layer:'terrain',smooth:false,stroke:o.stroke*.42,color:t.sea,opacity:.85,waterRun:o.id,displayName:o.displayName+' · water'}));const last=objects.findLastIndex(o=>o.interiorPassage);objects.splice(last+1,0,...runs);
 for(const w of objects.filter(o=>o.waterRegion)){const room=[...rooms.values()].find(r=>r.groupId===w.groupId);if(!room)continue;const c=interiorCentroid(w.points);for(let i=0;i<9&&!w.points.every(p=>pointInPolygon(...p,room.points));i++)w.points=w.points.map(p=>[c[0]+(p[0]-c[0])*.85,c[1]+(p[1]-c[1])*.85]);}}
let siteRoomsNow=null;const siteRoomList=()=>siteRoomsNow||DUNGEON_ROOMS;
const placesDungeonBase=dungeonPlan;dungeonPlan=function(m,s){siteRoomsNow=SITE_ROOMS[s.siteTheme]||null;try{const plan=placesDungeonBase(m,s);if(s.siteTheme&&m.adventurePlan)m.adventurePlan.theme=s.siteTheme;if(s.siteTheme==='sewer')floodPassages(m,plan.objects);return plan;}finally{siteRoomsNow=null;}};
{const site=JAGO_GENERATION_PRESETS.dungeon,house=JAGO_GENERATION_PRESETS.guild;Object.assign(JAGO_GENERATION_PRESETS,{
 mine:{...site,name:'Mine · galleries & workings',adventureCharacter:'cavern'},
 sewer:{...site,name:'Sewers · channels & basins',adventureCharacter:'masonry'},
 crypt:{...site,name:'Crypt · vaults & tombs',adventureCharacter:'masonry'},
 inn:{...house,name:'Inn · common room & guest rooms','xgen-interiorPreset':'tavern',shapeBlueprint:'tavern'}
});}
const insertAfter=(group,after,extra)=>{const all=Object.entries(GENERATE_GROUPS[group]),i=all.findIndex(([k])=>k===after);all.splice(i+1,0,...Object.entries(extra));GENERATE_GROUPS[group]=Object.fromEntries(all);};
insertAfter('Buildings','guild',{inn:'Inn'});insertAfter('Adventure sites','dungeon',{mine:'Mine',sewer:'Sewers',crypt:'Crypt'});
const placesInstallBase=installGeneratedMap;installGeneratedMap=function(m,s){
 if($('#dialog')?.open&&$('#jagoGenerationPreset')){const key=$('#jagoGenerationPreset').value;s={...s,siteTheme:SITE_ROOMS[key]?key:JAGO_GENERATION_PRESETS[key]?'':m.generationSettings?.siteTheme||''};}
 const parent=battleFrom&&$('#mhGenerateTarget')?.value==='new'?battleFrom:null,result=placesInstallBase(m,s),made=currentMap();
 if(parent&&made&&made.id!==parent.map){made.parentObjectId=parent.object;made.gridSettings={...(made.gridSettings||{}),show:made.kind==='building',snap:made.kind==='building',size:50,unitsPerCell:made.gridSettings?.unitsPerCell||5,unit:made.gridSettings?.unit||'feet'};}
 return result;
};

// ---- A battle map from any place -----------------------------------------------------------------------------------
let battleFrom=null;
const BATTLE_KINDS=[[/mine|quarr/,'mine'],[/sewer|drain/,'sewer'],[/crypt|tomb|grave|cemet|barrow/,'crypt'],[/dungeon|cave|lair|vault/,'dungeon'],[/ruin|tower|keep/,'ruins'],[/castle|fort|citadel/,'fortifiedsite'],[/camp|tent|bandit/,'encampment'],[/temple|shrine|church|chapel|monaster/,'temple'],[/inn|tavern|hostel/,'inn'],[/forge|smith/,'forge'],[/guild|hall|manor|house|building|market|shop/,'guild'],[/port|harbour|harbor|dock/,'harbour'],[/village|hamlet|farm/,'village'],[/capital|city/,'fortified'],[/town|settlement/,'valley'],[/forest|wood|tree|grove/,'forest'],[/station/,'ringstation'],[/ship|freighter/,'freighter']];
function battleKind(o){const says=[o.label,o.displayName,SYMBOLS[o.symbol]?.name,o.symbol].map(x=>String(x||'').toLowerCase());for(const text of says)for(const [test,key] of BATTLE_KINDS)if(test.test(text))return key;return 'countryside';}
function battleMapFrom(o){
 const m=currentMap(),key=battleKind(o),name=o.label||o.displayName||SYMBOLS[o.symbol]?.name||'Place',tail=JAGO_GENERATION_PRESETS[key].kind==='building'?' · battle map':' · up close';battleFrom={map:m.id,object:o.id};generationDialogSmart();$('#dialog').addEventListener('close',()=>{battleFrom=null;},{once:true});
 generateChose=true;const preset=$('#jagoGenerationPreset');preset.value=key;preset.dispatchEvent(new Event('change',{bubbles:true}));const target=$('#mhGenerateTarget');target.value='new';target.dispatchEvent(new Event('change',{bubbles:true}));
 const taken=new Set(world.maps.map(x=>x.name));let title=name+tail,i=2;while(taken.has(title))title=name+tail+' '+i++;$('#mhNewName').value=title;delete $('#mhNewName').dataset.suggested;$('#mhNewParent').value=m.id;if($('#xgenSeed')){$('#xgenSeed').value=(name+' '+o.id.slice(-4)).trim();}
 generateGroup=Object.keys(GENERATE_GROUPS).find(g=>key in GENERATE_GROUPS[g])||generateGroup;generateCards();generateButtonText();generatePicture(60);
}

// ---- Rooms and their furniture --------------------------------------------------------------------------------------
// A chair does not grow because the room did. Pieces near a wall stay that far from it; the rest keep their place in between.
const isFurnishing=o=>o.kind==='symbol'&&!['door','window'].includes(o.symbol)&&!o.passageId;
const placesStretchBase=stretchMapObjects;stretchMapObjects=function(objects,bases,box,sx,sy,anchor){
 placesStretchBase(objects,bases,box,sx,sy,anchor);const m=currentMap();if(m?.kind!=='building')return;
 objects.forEach((room,ri)=>{if(!room.room||!room.points)return;const was=handsBoundsRaw(bases[ri]),now=handsBoundsRaw(room);
  const along=(v,a,w,b,n)=>{const k=(v-a)/(w||1);return k<.34?b+Math.min(v-a,n/2):k>.66?b+n-Math.min(a+w-v,n/2):b+k*n;};
  objects.forEach((o,i)=>{const q=bases[i];if(!isFurnishing(o)||o.groupId!==room.groupId||!room.groupId)return;o.size=Math.min(q.size,Math.min(now.w,now.h)*.6);o.stretchX=q.stretchX;o.stretchY=q.stretchY;if(q.stretchX===undefined)delete o.stretchX;if(q.stretchY===undefined)delete o.stretchY;
   let p=[along(q.x,was.x,was.w,now.x,now.w),along(q.y,was.y,was.h,now.y,now.h)];const c=room.roomCenter||interiorCentroid(room.points);for(let k=0;k<8&&!pointInPolygon(...p,room.points);k++)p=[p[0]+(c[0]-p[0])*.25,p[1]+(c[1]-p[1])*.25];[o.x,o.y]=p;});});
};
const FURNISHINGS=[
 [/bed|guest|sleep|barrack|crew|den|rest/i,[['bed',.24,.42,.26],['chest',.24,.76,.16],['table',.7,.68,.22],['chair',.7,.84,.13],['bed',.72,.36,.24]]],
 [/kitchen|pantry|cook/i,[['firepit',.24,.42,.22],['table',.56,.62,.26],['barrel',.84,.38,.16],['barrel',.84,.56,.16],['shelf',.56,.34,.22]]],
 [/common|tavern|dining|feast|great hall|hall/i,[['banquet-table',.5,.62,.34],['firepit',.84,.38,.18],['table',.2,.5,.2],['chair',.2,.68,.12],['barrel',.14,.82,.14]]],
 [/library|archive|record|map room|study/i,[['shelf',.2,.42,.24],['shelf',.5,.38,.24],['shelf',.8,.42,.24],['desk',.5,.7,.26],['books',.2,.78,.14]]],
 [/office|reception/i,[['desk',.5,.52,.28],['chair',.5,.72,.13],['shelf',.82,.4,.22],['books',.2,.74,.15]]],
 [/armou?ry|training|guard/i,[['armour-stand',.22,.42,.2],['sword-rack',.5,.4,.24],['armour-stand',.78,.42,.2],['table',.5,.74,.24]]],
 [/store|vault|treasure|cellar/i,[['crate',.22,.42,.2],['crate',.44,.42,.2],['barrel',.8,.44,.17],['chest',.7,.74,.2],['barrel',.24,.76,.17]]],
 [/shrine|chapel|temple|sanctu|ritual|nave|altar/i,[['altar',.5,.42,.26],['candle-cluster',.28,.44,.13],['candle-cluster',.72,.44,.13],['bench',.32,.76,.22],['bench',.68,.76,.22]]],
 [/crypt|tomb|grave/i,[['sarcophagus',.26,.58,.26],['sarcophagus',.5,.58,.26],['sarcophagus',.74,.58,.26]]],
 [/forge|smith|workshop/i,[['furnace',.26,.44,.28],['anvil',.5,.62,.2],['workbench',.76,.44,.26],['crate',.8,.78,.16]]],
 [/./,[['table',.5,.6,.26],['chair',.34,.62,.13],['chair',.66,.62,.13],['chest',.82,.4,.17],['barrel',.18,.4,.15]]]
];
function furnishRoomAgain(m,room){
 if(!room?.room)throw Error('Choose a room first.');if(!room.groupId)makeMapGroup(m,room.label||'Room',[room],'room');const name=room.label||room.displayName||'Room',all=[...SITE_ROOMS.mine,...SITE_ROOMS.sewer,...SITE_ROOMS.crypt,...DUNGEON_ROOMS],named=all.find(r=>r.name===name)?.props,list=named?.length?named:FURNISHINGS.find(([t])=>t.test(name))[1],r=rng(uid()),b=handsBoundsRaw(room),small=Math.min(b.w,b.h),t=mapTheme(m),busy=[],mirror=r()<.5,upturn=r()<.35;
 m.objects=m.objects.filter(o=>!(o.groupId===room.groupId&&isFurnishing(o)&&!o.locked));for(const d of m.objects)if(d.symbol==='door')busy.push([d.x,d.y,30]);for(const o of m.objects)if(o.groupId===room.groupId&&isFurnishing(o))busy.push([o.x,o.y,o.size]);for(const c of m.objects)if(c.groupId===room.groupId&&/ · column$/.test(c.displayName||'')){const q=handsBoundsRaw(c);busy.push([q.x+q.w/2,q.y+q.h/2,q.w]);}const label=room.labelPoint||room.roomCenter||[b.x+b.w/2,b.y+18],ls=room.labelSize||16,made=[];
 const repeat=clamp(Math.round(b.w*b.h/52000),1,4),want=[];for(let k=0;k<repeat;k++)want.push(...list.map(p=>[...p,k]));
 for(const [symbol,u,v,k,round] of want){if(!SYMBOLS[symbol]||round&&/altar|throne|circle|stairs|statue|crystal|furnace|wheel|banquet|firepit/.test(symbol))continue;const size=clamp(Math.min(small,230)*k,14,64);let spot=null;for(let tries=0;tries<14&&!spot;tries++){const uu=round||tries?.12+r()*.76:mirror?1-u:u,vv=round||tries?.2+r()*.68:upturn?1.08-v:v,p=[b.x+b.w*uu,b.y+b.h*vv];if([[-1,-1],[1,1],[1,-1],[-1,1]].every(([a,c])=>pointInPolygon(p[0]+a*size*.55,p[1]+c*size*.55,room.points))&&!busy.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<(q[2]+size)*.52)&&!(Math.abs(p[1]-label[1])<size*.5+ls*.7&&Math.abs(p[0]-label[0])<name.length*ls*.26+size*.5))spot=p;}
  if(!spot)continue;busy.push([...spot,size]);made.push(generatedObject('symbol',{symbol,x:spot[0],y:spot[1],size,color:t.ink,furniture:true,groupId:room.groupId,autoGenerated:false,displayName:name+' · '+SYMBOLS[symbol].name}));}
 const at=Math.max(...m.objects.map((o,i)=>o.groupId===room.groupId?i:0))+1;m.objects.splice(at,0,...made);return made.length;
}
const placesEnhanceBase=enhanceMapView;enhanceMapView=function(){placesEnhanceBase();if(view!=='maps'||mapInteractionMode!=='edit'||mapInspectorTab!=='arrange')return;const m=currentMap(),chosen=chosenObjects(m),host=$('#nObject,.carto-selection,#mapInspector section,#mapInspector h3');if(!host||!chosen.length)return;
 const rooms=chosen.filter(o=>o.room),place=m.kind!=='building'&&chosen.length===1&&['symbol','label','region'].includes(chosen[0].kind)?chosen[0]:null;
 if(rooms.length===1)host.insertAdjacentHTML('afterend','<button data-action="places-furnish" class="hands-join">Furnish this room again</button>');
 if(place)host.insertAdjacentHTML('afterend','<button data-action="places-battle" class="hands-join">Make a map of this place</button>');};
document.addEventListener('click',e=>{const a=e.target.closest('[data-action]')?.dataset.action;if(a!=='places-furnish'&&a!=='places-battle')return;const m=currentMap(),chosen=chosenObjects(m);try{if(a==='places-battle'){battleMapFrom(chosen[0]);return;}mutate(()=>furnishRoomAgain(m,chosen.find(o=>o.room)));refreshMap();}catch(error){toast(error.message);}});
Object.assign(window.JagoWorld,{furnishRoomAgain,battleMapFrom,stretchMapObjects,enhanceMapView,dungeonPlan,installGeneratedMap});
