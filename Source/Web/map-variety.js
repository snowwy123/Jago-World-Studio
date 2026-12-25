/* SPDX-License-Identifier: MIT */
'use strict';
// Another version of a building, ship, camp or dungeon is another plan, not the same plan with a new seed.
// Two tools do it: rooms are re-purposed and divided before a plan is drawn, and the finished plan is
// mirrored and stretched along each axis, which keeps every wall square and every passage joined.
const varietyPick=(r,list)=>list[Math.floor(r()*list.length)];
const varietyShuffle=(r,list)=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const varietyGround=m=>(m.floorIndex||0)>0?world.maps.find(x=>x.complexId===m.complexId&&x.floorIndex===0):null;
// The first room of each plan is the reason the building exists, so it always keeps its name.
const ROOM_POOLS={
 'great-hall':['Office','Map room','Training hall','Armoury','Library','Guest room','Treasure store','Alchemy room','Healing ward','Kitchen','Trophy hall'],
 tavern:['Pantry','Private dining','Guest room','Guest room 2','Store','Wash room','Office','Card room','Crew bedroom'],
 manor:['Library','Guest room','Private dining','Office','Kitchen','Bedroom','Wash room','Store','Map room','Music room'],
 chapel:['Vestry','Offering room','Archive','Ritual chamber','Bell room','Guest room','Library','Healing ward'],
 longhouse:['Kitchen','Pantry','Sleeping room','Store','Armoury','Guest room'],
 workshop:['Reception','Store','Armoury','Office','Guest room','Wash room','Kitchen','Map room'],
 gallery:['Archive','Office','Library','Store','Map room','Private viewing room'],
 courtyard:['Library','Office','Guest room','Kitchen','Store','Armoury','Map room','Wash room','Training hall']
};
const ROOMS_THAT_STAY=/^(reception|kitchen|forge|sanctuary|nave|entrance|common|gallery|great|courtyard)/i;
function variedTemplate(key,template,r){
 const pool=ROOM_POOLS[key];if(!pool)return template;const rooms=template.map(x=>[...x]),used=new Set(rooms.filter((x,i)=>!i||ROOMS_THAT_STAY.test(x[0])).map(x=>x[0])),names=varietyShuffle(r,pool.filter(n=>!used.has(n)));
 for(const [i,room] of rooms.entries())if(i&&!used.has(room[0])&&names.length)room[0]=names.pop();
 const out=[];for(const [i,room] of rooms.entries()){const [name,x,y,w,h]=room;
  if(i&&names.length&&r()<.42&&(w>.27&&h>.14||h>.30&&w>.15)){const gap=.035,at=.42+r()*.16;
   if(w>.27&&(w>=h*1.2||h<=.30))out.push([name,x,y,w*at-gap/2,h],[names.pop(),x+w*at+gap/2,y,w*(1-at)-gap/2,h]);
   else out.push([name,x,y,w,h*at-gap/2],[names.pop(),x,y+h*at+gap/2,w,h*(1-at)-gap/2]);
  }else out.push(room);}
 return out;
}
function planIsJoined(result){
 const rooms=result.objects.filter(o=>o.room).map(o=>o.label),at=new Map(rooms.map(n=>[n,n])),find=n=>at.get(n)===n?n:find(at.get(n));
 for(const o of result.objects){const pair=/^(.*) → (.*) passage$/.exec(o.displayName||'');if(pair&&at.has(pair[1])&&at.has(pair[2]))at.set(find(pair[1]),find(pair[2]));}
 return new Set(rooms.map(find)).size<=1;
}
const variedBlueprintBase=generateBlueprintInterior;generateBlueprintInterior=function(m,s){
 const key=s.interiorLayout,original=BLUEPRINT_LAYOUTS[key];if(!original||s.planVariety===false)return variedBlueprintBase(m,s);
 const groups=clone(m.groups||[]);
 try{for(let i=0;i<7;i++){m.groups=clone(groups);BLUEPRINT_LAYOUTS[key]=variedTemplate(key,original,rng(s.seed+'rooms'+i));const result=variedBlueprintBase(m,s);if(planIsJoined(result))return result;}}finally{BLUEPRINT_LAYOUTS[key]=original;}
 m.groups=groups;return variedBlueprintBase(m,s);
};
// Stretch along one axis: always increasing, so nothing can cross, and the two ends stay where they were.
function axisStretch(r,lo,hi,amount,centred){
 const part=(a,b,n)=>{const w=Array.from({length:n},()=>1-amount+r()*amount*2),sum=w.reduce((x,y)=>x+y,0),step=(b-a)/n;let at=a;const out=[a];for(const x of w)out.push(at+=x/sum*(b-a));return v=>{const u=clamp((v-a)/step,0,n-1e-9),i=Math.floor(u);return v<a||v>b?v:out[i]+(out[i+1]-out[i])*(u-i);};};
 if(!centred)return part(lo,hi,5);const mid=(lo+hi)/2,half=part(0,(hi-lo)/2,4);return v=>mid+Math.sign(v-mid)*half(Math.abs(v-mid));
}
function planTransform(m,s,v,box){
 const r=rng(v.seed+'plan-shape'),fx=v.stretch?axisStretch(r,box.x,box.x+box.w,v.stretch,v.centred):x=>x,fy=v.stretch?axisStretch(r,box.y,box.y+box.h,v.stretch):y=>y,cx=box.x+box.w/2,cy=box.y+box.h/2,kx=v.shrink?1-r()*v.shrink:1,ky=v.shrink?1-r()*v.shrink:1;
 return ([x,y])=>{const nx=cx+(fx(x)-cx)*kx;return [v.mirror?2*cx-nx:nx,cy+(fy(y)-cy)*ky];};
}
function reshapePlan(objects,map,mirror){
 for(const o of objects){if(o.points)o.points=o.points.map(map);if(o.roomCenter)o.roomCenter=map(o.roomCenter);if(o.labelPoint)o.labelPoint=map(o.labelPoint);if(o.kind==='symbol'||o.kind==='label')[o.x,o.y]=map([o.x,o.y]);if(mirror&&o.rotation)o.rotation=-o.rotation;}
}
const varietyPlanBase=generateInteriorPlan;generateInteriorPlan=function(m,s){
 const result=varietyPlanBase(m,s);if(s.planVariety===false||s.blankCanvas||['dungeon','ruins','encampment'].includes(s.sitePlan))return result;
 const ground=varietyGround(m)||(s.groundVariety?{planVariety:s.groundVariety}:null),ship=m.interiorPlan?.shape==='spacecraft',ring=m.interiorPlan?.blueprint==='ring',tower=s.interiorLayout==='tower',site=s.sitePlan==='fortified',shell=result.objects.find(o=>o.buildingShell);
 let v;
 if(ground)v=ground.planVariety;
 else if(s.buildingOutline!=='custom'&&!s.spaceHullOutline?.length)v={seed:s.seed,mirror:!ship&&rng(s.seed+'plan-side')()<.5,stretch:ring||tower?0:ship?.16:site?.12:.2,centred:ship||m.interiorPlan?.shape==='station',shrink:ring||tower||site?0:ship?.08:.13};
 if(!v){delete m.planVariety;return result;}
 v=clone(v);if(!ground){const pts=result.objects.filter(o=>o.points&&!o.waterRegion).flatMap(o=>o.points);if(!pts.length)return result;const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);v.box=site?{x:0,y:0,w:m.width,h:m.height}:{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};if(ship||v.centred){const half=Math.max(m.width/2-v.box.x,v.box.x+v.box.w-m.width/2);v.box.x=m.width/2-half;v.box.w=half*2;}}
 if(ring)for(const o of result.objects)if(o.room&&!/lift|hub/i.test(o.displayName)&&o.points.length>20)o.labelPoint=[o.roomCenter[0],o.roomCenter[1]-m.height*.022];
 // The stair to other floors belongs in a corner, not on top of the furniture in the middle of the main room.
 const stair=result.objects.find(o=>o.displayName==='Shared floor stair'),main=result.objects.find(o=>o.room);if(stair&&main){const b=objectBounds(main),r=stair.size*1.05,fits=p=>[[-1,-1],[1,1],[1,-1],[-1,1]].every(([x,y])=>pointInPolygon(p[0]+x*stair.size*.6,p[1]+y*stair.size*.6,main.points)),clash=p=>Math.max(0,...result.objects.filter(o=>o!==stair&&['symbol','image'].includes(o.kind)&&!o.points).map(o=>{const reach=(o.size+stair.size)*.8,dx=reach-Math.abs(o.x-p[0]),dy=reach-Math.abs(o.y-p[1]);return dx>0&&dy>0?Math.min(dx,dy):0;}));
  const spots=[];for(const f of [1,0,.88,.12,.5,.38,.62,.25,.75])for(const [x,y] of [[b.x+b.w-r,b.y+b.h-r-(b.h-2*r)*(1-f)],[b.x+r,b.y+b.h-r-(b.h-2*r)*(1-f)],[b.x+r+(b.w-2*r)*f,b.y+b.h-r],[b.x+r+(b.w-2*r)*f,b.y+r]])if(fits([x,y]))spots.push([x,y]);const door=p=>Math.abs(p[0]-b.x-b.w/2)<stair.size*2&&Math.min(p[1]-b.y,b.y+b.h-p[1])<stair.size*2.4?200:0,best=spots.map(p=>[clash(p)+door(p),p]).sort((a,b)=>a[0]-b[0])[0];if(best)[stair.x,stair.y]=best[1];}
 const map=planTransform(m,s,v,v.box);reshapePlan(ground?result.objects.filter(o=>o!==shell):result.objects,map,v.mirror);if(!ground&&m.buildingEnvelope)m.buildingEnvelope=m.buildingEnvelope.map(map);m.planVariety=v;return result;
};

// ---- Adventure sites ---------------------------------------------------------------------------------------
// where: any depth unless given. props: [symbol, x, y, size] in room fractions.
const DUNGEON_ROOMS=[
 {name:'Entrance & descent',where:'start',props:[['stairs',.5,.6,.34],['lantern',.18,.3,.13],['lantern',.82,.3,.13]]},
 {name:'Guard chamber',props:[['table',.5,.6,.26],['chair',.36,.62,.13],['chair',.64,.62,.13],['sword-rack',.8,.32,.22],['barrel',.17,.8,.14]]},
 {name:'Supply store',props:[['crate',.22,.45,.2],['crate',.24,.74,.2],['barrel',.5,.78,.17],['barrel',.64,.76,.17],['shelf',.78,.42,.26]]},
 {name:'Barracks',props:[['bed',.22,.5,.24],['bed',.5,.5,.24],['bed',.78,.5,.24],['chest',.36,.8,.14],['chest',.64,.8,.14]]},
 {name:'Collapsed gallery',props:[['coastal-rocks',.32,.55,.3],['coastal-rocks',.62,.72,.24],['coastal-rocks',.76,.4,.18]]},
 {name:'Archive',props:[['shelf',.2,.45,.24],['shelf',.8,.45,.24],['books',.24,.78,.15],['desk',.52,.7,.24],['candle-cluster',.74,.78,.11]]},
 {name:'Old shrine',props:[['altar',.5,.45,.26],['candle-cluster',.26,.45,.13],['candle-cluster',.74,.45,.13],['bench',.5,.8,.26]],pillars:true},
 {name:'Prison cells',props:[['prison-bars',.24,.5,.24],['prison-bars',.5,.5,.24],['prison-bars',.76,.5,.24],['hanging-chain',.38,.8,.14],['bedroll',.64,.8,.15]]},
 {name:'Flooded chamber',pool:true,props:[['coastal-rocks',.16,.8,.16],['chest',.84,.36,.15]]},
 {name:'Workshop',props:[['anvil',.34,.6,.2],['workbench',.7,.45,.27],['firepit',.5,.8,.17],['crate',.16,.42,.15]]},
 {name:'Crypt',props:[['sarcophagus',.24,.6,.27],['sarcophagus',.5,.6,.27],['sarcophagus',.76,.6,.27]]},
 {name:'Hall of columns',big:true,pillars:true,props:[['statue',.5,.5,.2]]},
 {name:'Alchemy room',props:[['alchemy-bench',.32,.5,.27],['cauldron',.66,.62,.22],['shelf',.82,.36,.18]]},
 {name:'Well room',props:[['well',.5,.62,.3],['barrel',.2,.78,.14]]},
 {name:'Feasting hall',big:true,props:[['banquet-table',.5,.62,.36],['firepit',.84,.4,.17],['barrel',.14,.76,.15],['barrel',.22,.8,.15]]},
 {name:'Trapped passage',props:[['coastal-rocks',.2,.72,.14],['ritual-circle',.55,.6,.2]]},
 {name:'Lair',props:[['coastal-rocks',.24,.72,.23],['bedroll',.55,.66,.22],['chest',.8,.42,.16]]},
 {name:'Sealed vault',where:'end',props:[['chest',.32,.6,.2],['chest',.55,.68,.2],['crate',.78,.46,.17]]},
 {name:'Armoury',where:'end',props:[['armour-stand',.24,.52,.21],['armour-stand',.5,.52,.21],['sword-rack',.77,.52,.23]]},
 {name:'Hidden refuge',where:'secret',props:[['bedroll',.36,.62,.23],['chest',.66,.46,.18],['candle-cluster',.68,.76,.12]]},
 {name:'Deep sanctum',where:'last',big:true,pillars:true,props:[['ritual-circle',.5,.62,.38],['throne',.5,.32,.2]]}
];
function crossFootprint(b){const{x,y,w,h}=b,a=.24;return [[a,0],[1-a,0],[1-a,a],[1,a],[1,1-a],[1-a,1-a],[1-a,1],[a,1],[a,1-a],[0,1-a],[0,a],[a,a]].map(([u,v])=>[x+u*w,y+v*h]);}
function siteFootprint(r,b,kind){const{x,y,w,h}=b;
 if(kind==='cavern')return Array.from({length:22},(_,j)=>{const a=j/22*Math.PI*2,k=.84+r()*.16;return[x+w/2+Math.cos(a)*w/2*k,y+h/2+Math.sin(a)*h/2*k];});
 if(kind==='round'){const d=Math.min(w,h)*1.02;return Array.from({length:40},(_,j)=>[x+w/2+Math.cos(j*Math.PI/20)*Math.min(w,d*1.15)/2,y+h/2+Math.sin(j*Math.PI/20)*d/2]);}
 if(kind==='cross')return crossFootprint(b);if(kind==='l-shaped')return buildingFootprint(b,'l-shaped',r()<.5?1:0);return buildingFootprint(b,kind);}
// The highest place where a whole name fits between the walls.
function roomNamePoint(points,text,size){
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),top=Math.min(...ys),bottom=Math.max(...ys),need=text.length*size*.52+20,inside=(x,y)=>pointInPolygon(x,y,points);let widest=null;
 for(let y=top+size*1.25;y<bottom-size;y+=size*.5){const hits=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];if((a[1]>y)!==(b[1]>y))hits.push(a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]));}hits.sort((a,b)=>a-b);
  for(let i=0;i+1<hits.length;i+=2){const w=hits[i+1]-hits[i],x=(hits[i]+hits[i+1])/2;if(w>=need&&inside(x-need/2+4,y-size*.7)&&inside(x+need/2-4,y-size*.7))return[x,y];if(!widest||w>widest.w)widest={w,p:[x,y]};}}
 return widest?.p||[(Math.min(...xs)+Math.max(...xs))/2,(top+bottom)/2];
}
function siteRoom(m,s,r,out,{name,box,kind,props=[],pool,pillars,notes,smooth,number}){
 const t=mapTheme(m),points=siteFootprint(r,box,kind),centre=interiorCentroid(points),labelSize=clamp(Math.min(17,(box.w-22)/(name.length*.52)),12,17),floor=generatedObject('region',{points,room:true,smooth:!!smooth,color:t.land,stroke:7,floorMaterial:'stone',roomCenter:pointInPolygon(...centre,points)?centre:[box.x+box.w/2,box.y+box.h*.7],labelPoint:roomNamePoint(points,name,labelSize),label:name,labelSize,displayName:name,siteRole:name,siteNotes:notes}),members=[floor],small=Math.min(box.w,box.h),flip=r()<.5;
 if(pool)members.push(generatedObject('region',{points:Array.from({length:18},(_,j)=>{const a=j/18*Math.PI*2,k=.85+r()*.15;return[box.x+box.w*.5+Math.cos(a)*box.w*.29*k,box.y+box.h*.62+Math.sin(a)*box.h*.2*k];}),waterRegion:true,smooth:true,color:t.sea,stroke:1,opacity:.8,displayName:name+' · water'}));
 const busy=[];
 if(s.furniture!==false){
  if(pillars)for(const u of [.18,.82])for(const v of [.42,.62,.82]){const c=[box.x+box.w*u,box.y+box.h*v],q=small*.035+3;if([[-1,-1],[1,1],[1,-1],[-1,1]].every(([a,b])=>pointInPolygon(c[0]+a*q*2,c[1]+b*q*2,points))){busy.push([...c,q*2]);members.push(generatedObject('region',{points:Array.from({length:14},(_,j)=>[c[0]+Math.cos(j*Math.PI/7)*q,c[1]+Math.sin(j*Math.PI/7)*q]),color:t.mountain,stroke:1.4,smooth:false,displayName:name+' · column'}));}}
  for(const [symbol,u,v,k] of props){if(!SYMBOLS[symbol])continue;const size=clamp(small*k,14,66),p=[box.x+box.w*(flip?1-u:u)+(r()-.5)*small*.05,box.y+box.h*v+(r()-.5)*small*.04];if(![[-1,-1],[1,1],[1,-1],[-1,1]].every(([a,b])=>pointInPolygon(p[0]+a*size*.55,p[1]+b*size*.5,points))||busy.some(b=>Math.hypot(b[0]-p[0],b[1]-p[1])<(b[2]+size)*.46)||Math.abs(p[1]-floor.labelPoint[1])<size*.5+labelSize*.7&&Math.abs(p[0]-floor.labelPoint[0])<name.length*labelSize*.26+size*.5)continue;busy.push([...p,size]);members.push(generatedObject('symbol',{symbol,x:p[0],y:p[1],size,color:t.ink,furniture:true,displayName:name+' · '+SYMBOLS[symbol].name}));}
 }
 out.push(...members);makeMapGroup(m,name,members,'room');return floor;
}
dungeonPlan=function(m,s){
 const t=mapTheme(m),r=rng(s.seed+'dungeon-plan'),W=m.width,H=m.height,cave=s.dungeonCharacter==='cavern',count=clamp((+s.adventureRooms||8)+(s.adventureRooms&&s.adventureRooms!==8?0:Math.floor(r()*5)-1),4,16),width=clamp(s.corridorWidth||28,20,42),objects=[];
 // Divide the sheet unevenly until there is one plot for each room.
 const plots=[{x:58,y:62,w:W-116,h:H-124}];
 while(plots.length<count){plots.sort((a,b)=>b.w*b.h-a.w*a.h);const p=plots.shift(),wide=p.w*(.85+r()*.3)>p.h*1.15,k=.38+r()*.24;plots.push(wide?{...p,w:p.w*k}:{...p,h:p.h*k},wide?{...p,x:p.x+p.w*k,w:p.w*(1-k)}:{...p,y:p.y+p.h*k,h:p.h*(1-k)});}
 const boxes=plots.map(p=>{const w=Math.max(108,Math.min(p.w-46,p.w*(.62+r()*.22))),h=Math.max(92,Math.min(p.h-46,p.h*(.60+r()*.22)));const b={x:p.x+(p.w-w)*(.2+r()*.6),y:p.y+(p.h-h)*(.2+r()*.6),w,h};if(b.x+b.w>W-150&&b.y+b.h>H-165){if(b.w>b.h)b.w=Math.max(108,W-150-b.x);else b.h=Math.max(92,H-165-b.y);}return b;}),centres=boxes.map(b=>[b.x+b.w/2,b.y+b.h/2]);
 const near=(i,j)=>Math.hypot(centres[i][0]-centres[j][0],centres[i][1]-centres[j][1]),edges=minimumSpanningEdges(centres).map(e=>({a:e.a,b:e.b})),degree=i=>edges.filter(e=>e.a===i||e.b===i).length;
 // Enter at the edge of the sheet, and measure how deep every other room lies.
 const side=varietyPick(r,[p=>p[0],p=>W-p[0],p=>H-p[1],p=>p[1]]),start=centres.map((p,i)=>[side(p),i]).sort((a,b)=>a[0]-b[0])[0][1],depth=Array(count).fill(-1);depth[start]=0;const queue=[start];while(queue.length){const i=queue.shift();for(const e of edges){const j=e.a===i?e.b:e.b===i?e.a:-1;if(j>=0&&depth[j]<0){depth[j]=depth[i]+1;queue.push(j);}}}
 const last=depth.indexOf(Math.max(...depth)),ends=centres.map((_,i)=>i).filter(i=>i!==start&&i!==last&&degree(i)===1),secret=count>5&&ends.length&&r()<.75?varietyPick(r,ends):-1,role=Array(count),find=w=>varietyShuffle(r,siteRoomList().filter(x=>x.where===w));
 role[start]=find('start')[0];role[last]=find('last')[0];if(secret>=0)role[secret]=find('secret')[0];const treasure=find('end');for(const i of ends)if(!role[i]&&treasure.length&&r()<.7)role[i]=treasure.pop();
 const rest=varietyShuffle(r,siteRoomList().filter(x=>!x.where));for(let i=0;i<count;i++)if(!role[i]){const big=boxes[i].w*boxes[i].h>W*H*.055,k=rest.findIndex(x=>!x.big||big);role[i]=rest.splice(k<0?0:k,1)[0];}
 const kinds=['rectangular','rectangular','chamfered','chamfered','l-shaped','round','cross'],rooms=boxes.map((box,i)=>siteRoom(m,s,r,objects,{...role[i],box,kind:cave?'cavern':role[i].pillars||role[i].where==='start'?varietyPick(r,['rectangular','chamfered']):box.w<150&&r()<.6?'rectangular':varietyPick(r,kinds),smooth:cave,notes:i===start?'The way into the site. Decide who knows this entrance and what blocks the way.':i===last?'The deepest objective. Add its secret, reward or consequence.':i===secret?'Reached only by a narrow hidden way. Decide what gives it away.':'Give this chamber a purpose, a clue, an obstacle and a connection to your world.'}));
 if(s.dungeonLoops!==false){const pairs=[];for(let i=0;i<count;i++)for(let j=i+1;j<count;j++)if(i!==secret&&j!==secret&&!edges.some(e=>e.a===i&&e.b===j||e.a===j&&e.b===i))pairs.push([near(i,j),i,j]);pairs.sort((a,b)=>a[0]-b[0]);for(const [d,a,b] of pairs.slice(0,1+Math.round(count/5)))if(d<Math.max(W,H)*.42)edges.push({a,b,loop:true});}
 const sheet=[[20,20],[W-20,20],[W-20,H-20],[20,H-20]],doors=[],joined=[],drawn=[];
 for(const e of edges){const a=rooms[e.a],b=rooms[e.b],hidden=e.a===secret||e.b===secret,w=hidden?Math.max(14,width*.5):width,join=orthogonalRoomPassage(a,b,sheet,rooms,w),start0=join?.p||rayWallPoint(a.roomCenter,b.roomCenter,a.points),end0=join?.q||rayWallPoint(b.roomCenter,a.roomCenter,b.points);
  if(!join&&e.loop)continue;
  const path=join?.points||cityWalkPath(m,start0,end0,p=>p[0]>25&&p[1]>25&&p[0]<W-25&&p[1]<H-25&&!rooms.some(o=>o!==a&&o!==b&&pointInPolygon(...p,o.points)))||[start0,end0];
  if(e.loop&&drawn.some(d=>d.some((p,i)=>i&&path.some((q,j)=>j&&(segmentIntersection(d[i-1],p,path[j-1],q)||segmentDistance(...path[j-1],d[i-1],p)<width*1.4||segmentDistance(...q,d[i-1],p)<width*1.4)))))continue;
  drawn.push(path);const wander=cave&&path.length>1?path.flatMap((p,i)=>i?[[(path[i-1][0]+p[0])/2+(r()-.5)*width*.8,(path[i-1][1]+p[1])/2+(r()-.5)*width*.8],p]:[p]):path;
  joined.push(generatedObject('route',{points:wander,interiorPassage:true,interiorHub:true,road:true,layer:'terrain',floorMaterial:'stone',smooth:cave,stroke:w,color:t.land,displayName:(hidden?'Hidden way · ':'')+a.label+' → '+b.label,roomFrom:a.id,roomTo:b.id}));
  if(s.doors!==false&&!cave&&!hidden)for(const [o,p]of [[a,start0],[b,end0]])doors.push(generatedObject('symbol',{symbol:'door',x:p[0],y:p[1],size:23,rotation:interiorDoorAngle(o.points,p),color:t.ink,groupId:o.groupId,displayName:o.label+' · passage door'}));
 }
 objects.unshift(...joined);objects.push(...doors);
 m.interiorPlan={shape:cave?'cavern':'dungeon',rooms:count,corridorWidth:width};m.adventurePlan={kind:'dungeon',rooms:count,connections:joined.length};return {objects,blocks:count};
};

// Ruined compounds: five broken plans around a court, each with its own approach.
const RUIN_PLANS=[
 [['hall',.20,.17,.36,.23],['a',.61,.17,.20,.23],['b',.63,.46,.18,.20],['c',.20,.57,.20,.22],['gate',.47,.70,.17,.13]],
 [['hall',.34,.15,.32,.21],['a',.15,.24,.15,.30],['b',.70,.24,.15,.30],['c',.18,.62,.20,.19],['d',.64,.62,.19,.19],['gate',.43,.71,.15,.13]],
 [['hall',.17,.22,.20,.40],['a',.41,.16,.24,.17],['b',.70,.18,.15,.25],['c',.68,.50,.18,.21],['gate',.42,.70,.18,.13]],
 [['hall',.40,.16,.40,.20],['a',.18,.18,.17,.26],['c',.18,.52,.20,.24],['b',.69,.44,.15,.18],['d',.66,.68,.17,.14],['gate',.43,.71,.17,.13]]
];
const RUIN_ROOMS=[['Lost archive',[['shelf',.25,.5,.26],['books',.6,.7,.18]]],['Old shrine',[['ritual-circle',.5,.62,.4]]],['Sealed crypt',[['sarcophagus',.34,.62,.3],['sarcophagus',.68,.62,.3]]],['Roofless kitchen',[['firepit',.4,.62,.26],['barrel',.74,.72,.2]]],['Bell chamber',[['well',.5,.62,.3]]],['Overgrown store',[['crate',.3,.6,.22],['barrel',.6,.7,.2]]],['Fallen chapel',[['altar',.5,.5,.27],['bench',.5,.78,.26]]],['Old armoury',[['armour-stand',.34,.6,.24],['sword-rack',.68,.6,.24]]]];
const RUIN_HALLS=[['Fallen hall',[['banquet-table',.42,.62,.3],['coastal-rocks',.78,.6,.24]]],['Broken throne room',[['throne',.5,.44,.26],['coastal-rocks',.22,.7,.22]]],['Great nave',[['altar',.8,.5,.24],['bench',.45,.6,.25]]]];
function ruinSite(m,s){
 const t=mapTheme(m),r=rng(s.seed+'ruin-plan'),W=m.width,H=m.height,objects=[],damage=clamp(s.ruinDamage??55,0,95)/100,growth=clamp(s.siteGrowth??55,0,100)/100,mirror=r()<.5,tx=axisStretch(r,.13,.87,.16),ty=axisStretch(r,.12,.86,.14),pool=varietyShuffle(r,RUIN_ROOMS),hall=varietyPick(r,RUIN_HALLS),add=(kind,data)=>{const o=generatedObject(kind,data);objects.push(o);return o;};
 const boxes=varietyPick(r,RUIN_PLANS).map(([k,x,y,w,h])=>{let a=tx(x),b=tx(x+w);if(mirror)[a,b]=[1-b,1-a];const c=ty(y),d=ty(y+h);return {k,x:a*W,y:c*H,w:(b-a)*W,h:(d-c)*H};}),gate=boxes.find(b=>b.k==='gate'),others=boxes.filter(b=>b!==gate),court=[others.reduce((n,b)=>n+b.x+b.w/2,0)/others.length,H*.52],clear=(p,pad)=>boxes.every(b=>p[0]<b.x-pad||p[0]>b.x+b.w+pad||p[1]<b.y-pad||p[1]>b.y+b.h+pad);
 for(let i=0;i<200&&!clear(court,40);i++){court[0]=W*(.35+r()*.3);court[1]=H*(.42+r()*.2);}
 // The court grows out until it meets the buildings.
 const yard=Array.from({length:26},(_,i)=>{const a=i/26*Math.PI*2;let d=40;while(d<Math.min(W,H)*.27&&clear([court[0]+Math.cos(a)*(d+8),court[1]+Math.sin(a)*(d+8)],10))d+=6;return[court[0]+Math.cos(a)*d,court[1]+Math.sin(a)*d*.96];});
 const yardName=varietyPick(r,['Overgrown court','Silent cloister','Weed-choked yard','Drowned garden']);
 add('region',{points:yard,ruinCourt:true,interiorHub:true,smooth:true,color:t.forest,opacity:.25,stroke:.1,label:yardName,labelPoint:[court[0],court[1]-34],labelSize:16,displayName:yardName,siteRole:yardName,siteNotes:'An open court joining the surviving wings. Who tends it, and what lies beneath the roots?'});
 const walk=(points,name,width)=>add('route',{points,road:true,smooth:true,stroke:width*1.9,color:mixInk(t.land,t.ink,.3),opacity:.5,displayName:name}),centrepiece=varietyPick(r,['well','fountain','coastal-rocks','oak']);
 const open=new Map();for(const b of boxes){const c=[b.x+b.w/2,b.y+b.h/2],dx=court[0]-c[0],dy=court[1]-c[1],flat=Math.abs(dx)/b.w>Math.abs(dy)/b.h,edge=flat?[dx>0?b.x+b.w:b.x,c[1]]:[c[0],dy>0?b.y+b.h:b.y],out=flat?[edge[0]+Math.sign(dx)*24,edge[1]]:[edge[0],edge[1]+Math.sign(dy)*24];open.set(b,edge);if(b!==gate)walk([[c[0]*.35+edge[0]*.65,c[1]*.35+edge[1]*.65],edge,out,court],'Court path',7);}
 const gx=gate.x+gate.w/2;walk([[gx+(r()-.5)*W*.12,H*.955],[gx,gate.y+gate.h+22],[gx,gate.y+gate.h/2],[gx,gate.y-14],court],'Old entrance approach',11);open.set(gate,[gx,gate.y+gate.h]);
 for(const b of boxes){const [name,props]=b===gate?['Broken gatehouse',[['coastal-rocks',.8,.7,.3]]]:b.k==='hall'?hall:pool.pop(),kind=b===gate||b.k==='hall'?'rectangular':varietyPick(r,['rectangular','rectangular','chamfered','l-shaped']),from=objects.length,floor=siteRoom(m,s,r,objects,{name,box:b,kind,props,notes:'Surviving masonry, an accessible opening and evidence of its former use.'}),p=floor.points,members=[];Object.assign(floor,{ruinFloor:true,stroke:.1,labelSize:15});
  const doorway=b===gate?[[gx,b.y],[gx,b.y+b.h]]:[open.get(b)];
  for(let j=0;j<p.length;j++){const a=p[j],c=p[(j+1)%p.length],length=Math.hypot(c[0]-a[0],c[1]-a[1]),n=Math.max(2,Math.ceil(length/30));let whole=null;const flush=()=>{if(whole)members.push(add('route',{points:whole,wall:true,smooth:false,stroke:7,color:t.mountain,displayName:name+' · surviving wall'}));whole=null;};
   const breach=r()<damage*1.1?r():-1,span=.12+r()*damage*.4;for(let k=0;k<n;k++){const at=q=>[a[0]+(c[0]-a[0])*q,a[1]+(c[1]-a[1])*q],mid=at((k+.5)/n);if(doorway.some(d=>Math.hypot(d[0]-mid[0],d[1]-mid[1])<24)||breach>=0&&Math.abs((k+.5)/n-breach)<span/2||r()<damage*.12){flush();continue;}whole??=[at(k/n)];whole[1]=at((k+1)/n);}flush();}
  for(const o of members)o.groupId=floor.groupId;
  if(r()<damage)for(let i=0;i<3;i++)add('symbol',{symbol:'coastal-rocks',x:b.x+b.w*(.15+r()*.7),y:b.y+b.h*(.6+r()*.32),size:8+r()*12,color:t.mountain,groupId:floor.groupId,displayName:'Fallen masonry',layer:'terrain'});
 }
 add('symbol',{symbol:centrepiece,x:court[0],y:court[1]+16,size:44,color:centrepiece==='oak'?t.forest:t.ink,displayName:yardName+' · centrepiece'});
 // Growth gathers in drifts against the walls rather than evenly over the sheet.
 const drifts=Array.from({length:9},()=>[W*(.08+r()*.84),H*(.08+r()*.84)]);for(let i=0;i<150*growth+20;i++){const d=varietyPick(r,drifts),p=[d[0]+(r()+r()-1)*W*.11,d[1]+(r()+r()-1)*H*.14];if(p[0]<45||p[1]<45||p[0]>W-45||p[1]>H-45||!clear(p,14)||Math.hypot(p[0]-court[0],p[1]-court[1])<95||p[1]>gate.y+gate.h&&Math.abs(p[0]-gx)<60||p[0]>W-170&&p[1]>H-170)continue;add('symbol',{symbol:varietyPick(r,['oak','oak','pine']),x:p[0],y:p[1],size:15+r()*20,color:t.forest,displayName:'Reclaimed vegetation',layer:'terrain'});}
 m.interiorPlan={shape:'ruined compound',rooms:boxes.length};m.adventurePlan={kind:'ruins',rooms:boxes.length,connections:boxes.length};return {objects,blocks:boxes.length};
}

const CAMP_AREAS=[
 {name:'Command shelter',size:.105,pieces:[['camp',0,-.1,1.05],['flag',.62,-.25,.5],['chart-table',-.55,.45,.42]]},
 {name:'Sleeping camp',size:.15,tents:true,pieces:[]},
 {name:'Supplies & wagons',size:.10,pieces:[['crate',-.45,-.1,.42],['crate',-.05,-.2,.42],['barrel',.35,-.15,.36],['barrel',.6,.1,.36],['crate',.1,.38,.36]]},
 {name:'Cooking fires',size:.10,pieces:[['firepit',0,0,.6],['cauldron',.52,.05,.4],['bench',-.5,.32,.45]]},
 {name:'Captive pen',size:.085,pen:true,pieces:[['prison-bars',0,0,.65],['hanging-chain',.55,.35,.32]]},
 {name:'Beast pen',size:.095,pen:true,pieces:[['deer',-.25,0,.5],['deer',.3,.25,.45]]},
 {name:'Forge pit',size:.085,pieces:[['anvil',-.35,.05,.5],['firepit',.35,-.05,.5]]},
 {name:'Totem ring',size:.09,pieces:[['ritual-circle',0,.05,1]]},
 {name:'Training ground',size:.095,pieces:[['training-dummy',-.4,0,.5],['training-dummy',.15,.1,.5],['sword-rack',.62,-.2,.42]]}
];
campPlan=function(m,s){
 const t=mapTheme(m),r=rng(s.seed+'camp-plan'),W=m.width,H=m.height,U=Math.min(W,H),objects=[],c=[W*(.46+r()*.08),H*(.48+r()*.05)],add=(kind,data)=>{const o=generatedObject(kind,data);objects.push(o);return o;},blob=(p,w,h,n=18,rough=.14)=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2,k=1-rough+r()*rough;return[p[0]+Math.cos(a)*w*k,p[1]+Math.sin(a)*h*k];});
 const [command,sleep,supply,cook,...extra]=CAMP_AREAS,areas=varietyShuffle(r,[command,sleep,supply,cook,...varietyShuffle(r,extra).slice(0,2+Math.floor(r()*3)),...(r()<.4?[{...sleep,name:'Outer tents',size:.12}]:[])]),gateAngle=varietyPick(r,[Math.PI*.5,Math.PI*.42,Math.PI*.6,0,Math.PI]),RX=W*.30,RY=H*.29,placed=[];
 areas.forEach((area,i)=>{const a=gateAngle+(i+1)/(areas.length+1)*Math.PI*2+(r()-.5)*.16,k=.92+r()*.16,p=[c[0]+Math.cos(a)*RX*k,c[1]+Math.sin(a)*RY*k];placed.push({...area,p,rx:area.size*U*1.12,ry:area.size*U*.92});});
 for(let turn=0;turn<80;turn++)for(const a of placed){for(const b of placed)if(a!==b){const dx=(a.p[0]-b.p[0])/(a.rx+b.rx+26),dy=(a.p[1]-b.p[1])/(a.ry+b.ry+44),d=Math.hypot(dx,dy);if(d<1&&d>0){a.p[0]+=dx/d*6;a.p[1]+=dy/d*6;}}const dx=(a.p[0]-c[0])/(a.rx+U*.13),dy=(a.p[1]-c[1])/(a.ry+U*.13),d=Math.hypot(dx,dy)||1;if(d<1){a.p[0]+=dx/d*6;a.p[1]+=dy/d*6;}a.p[0]=clamp(a.p[0],W*.10+a.rx,W*.90-a.rx);a.p[1]=clamp(a.p[1],H*.10+a.ry,H*.86-a.ry);}
 add('region',{points:blob(c,W*.425,H*.415,40,.06),color:mixInk(t.land,t.ink,.07),opacity:.9,stroke:.1,smooth:true,layer:'terrain',displayName:'Trodden ground'});
 const trail=(points,name,stroke)=>add('route',{points,road:true,stroke,color:mixInk(t.land,t.ink,.24),opacity:.75,smooth:true,displayName:name}),far=[c[0]+Math.cos(gateAngle)*W*.62,c[1]+Math.sin(gateAngle)*H*.62],edge=[clamp(far[0],26,W-26),clamp(far[1],26,H-26)],gate=[c[0]+Math.cos(gateAngle)*W*.42,c[1]+Math.sin(gateAngle)*H*.41];
 trail([edge,gate,[(gate[0]+c[0])/2+(r()-.5)*24,(gate[1]+c[1])/2+(r()-.5)*24],c],'Camp approach',20);
 const rim=(a,to)=>{const dx=to[0]-a.p[0],dy=to[1]-a.p[1],d=Math.hypot(dx/a.rx,dy/a.ry)||1;return[a.p[0]+dx/d*.74,a.p[1]+dy/d*.74];},bend=(p,q,k)=>[(p[0]+q[0])/2+(q[1]-p[1])*k,(p[1]+q[1])/2-(q[0]-p[0])*k];
 // Every other area opens on the middle; the ones between are reached from their neighbours.
 placed.forEach((a,i)=>{const next=placed[i+1];if(i%2===0||i===placed.length-1){const p=rim(a,c);trail([[c[0]+(p[0]-c[0])*.12,c[1]+(p[1]-c[1])*.12],bend(c,p,(r()-.5)*.3),p],a.name+' footpath',11);}if(next){const p=rim(a,next.p),q=rim(next,a.p);trail([p,bend(p,q,-.12-r()*.1),q],a.name+' → '+next.name,8);}});
 const hubName=varietyPick(r,['Meeting clearing','Great fire','Moot ground','Trophy ground']),hub=add('region',{points:blob(c,U*.105,U*.09),color:mixInk(t.land,t.ink,.13),opacity:.9,stroke:.6,smooth:true,label:hubName,labelPoint:[c[0],c[1]-U*.055],labelSize:15,displayName:hubName,siteRole:hubName,siteNotes:'Who gathers here, and what happens if visitors arrive?'});
 makeMapGroup(m,hubName,[hub,add('symbol',{symbol:'firepit',x:c[0],y:c[1]+U*.015,size:U*.05,color:t.ink,displayName:hubName+' · fire'})],'collection');
 for(const a of placed){const {p,rx,ry,name}=a,members=[add('region',{points:blob(p,rx,ry),color:mixInk(t.land,t.ink,.17),opacity:.9,stroke:a.pen?3:.5,smooth:!a.pen,label:name,labelPoint:[p[0],p[1]+ry+15],labelSize:15,displayName:name,siteRole:name,siteNotes:'Add who uses this area, its supplies, risks and story connections.'})],put=(symbol,x,y,size,rotation=0)=>members.push(add('symbol',{symbol,x:p[0]+x*rx,y:p[1]+y*ry,size,rotation,color:t.ink,furniture:true,displayName:name+' · '+SYMBOLS[symbol].name}));
  if(a.tents){const n=5+Math.floor(r()*4),ring=r()<.5;for(let i=0;i<n;i++){const q=i/n*Math.PI*2+r()*.2;if(ring)put('camp',Math.cos(q)*.66,Math.sin(q)*.62,U*.047+r()*6,(r()-.5)*24);else put('camp',(i%4-1.5)*.42,(Math.floor(i/4)-.5)*.72,U*.047+r()*6,(r()-.5)*16);}if(ring)put('firepit',0,0,U*.028);}
  for(const [symbol,x,y,k] of a.pieces)if(SYMBOLS[symbol])put(symbol,x,y,U*.066*k,(r()-.5)*14);makeMapGroup(m,name,members,'site');}
 const ring=Array.from({length:40},(_,i)=>{const a=i/40*Math.PI*2,k=.97+.03*Math.sin(i*1.7+r());return[c[0]+Math.cos(a)*W*.43*k,c[1]+Math.sin(a)*H*.425*k];}).map(p=>[clamp(p[0],40,W-40),clamp(p[1],40,H-40)]),posts=[gateAngle-.16,gateAngle+.16,gateAngle+Math.PI*(.7+r()*.6)];
 if(s.campDefences==='palisade')for(let i=0;i<ring.length;i++)if(!segmentIntersection(ring[i],ring[(i+1)%ring.length],edge,c))add('route',{points:[ring[i],ring[(i+1)%ring.length]],wall:true,timberPalisade:true,stroke:5,color:t.ink,smooth:false,displayName:'Timber palisade'});
 for(const [i,a] of posts.entries()){const p=[clamp(c[0]+Math.cos(a)*W*.405,60,W-60),clamp(c[1]+Math.sin(a)*H*.385,60,H-70)];if(placed.some(q=>Math.hypot((p[0]-q.p[0])/(q.rx+30),(p[1]-q.p[1])/(q.ry+36))<1))continue;add('symbol',{symbol:'tower',x:p[0],y:p[1],size:34,color:t.ink,label:i===1?'Watch post':'',labelSize:13,siteRole:'Watch post',siteNotes:'Who keeps watch, and what do they miss?',displayName:'Watch post '+(i+1)});}
 const woods=Array.from({length:10},()=>{const a=r()*Math.PI*2;return[c[0]+Math.cos(a)*W*.47,c[1]+Math.sin(a)*H*.46];});for(let i=0;i<150;i++){const d=varietyPick(r,woods),p=[d[0]+(r()+r()-1)*W*.12,d[1]+(r()+r()-1)*H*.13],inside=Math.hypot((p[0]-c[0])/(W*.435),(p[1]-c[1])/(H*.43))<1.02;if(inside||p[0]<40||p[1]<40||p[0]>W-40||p[1]>H-40||segmentDistance(...p,edge,gate)<48||p[0]>W-165&&p[1]>H-165)continue;add('symbol',{symbol:r()<.65?'pine':'oak',x:p[0],y:p[1],size:20+r()*20,color:t.forest,layer:'terrain',displayName:'Sheltering trees'});}
 m.interiorPlan={shape:'encampment',rooms:placed.length};m.adventurePlan={kind:'encampment',areas:placed.length+1,rooms:placed.length,connections:placed.length+1};return {objects,blocks:placed.length};
};
refinedAdventureSite=function(m,s){return s.sitePlan==='ruins'?ruinSite(m,s):campPlan(m,s);};
Object.assign(window.JagoWorld,{generateInteriorPlan,generateBlueprintInterior,dungeonPlan,campPlan});

// ---- Towns ----------------------------------------------------------------------------------------------------
// Streets are lined with houses that stand shoulder to shoulder, fields lie in strips beside the roads, and the
// sea is not always to the north.
function boxesTouch(a,b){for(const p of [a,b])for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length],nx=q[1]-p[i][1],ny=p[i][0]-q[0];let a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity;for(const v of a){const d=v[0]*nx+v[1]*ny;a0=Math.min(a0,d);a1=Math.max(a1,d);}for(const v of b){const d=v[0]*nx+v[1]*ny;b0=Math.min(b0,d);b1=Math.max(b1,d);}if(a1<=b0||b1<=a0)return false;}return true;}
function lineStreets(m,s,objects){
 const amount=clamp(+(s.streetFronts??(s.cityScale==='village'?30:75)),0,100)/100,ground=objects.find(o=>o.cityGround),houses=objects.filter(o=>o.building&&!o.landmark&&o.buildingUse&&o.districtId);if(!amount||!ground||houses.length<4)return;
 const r=rng(s.seed+'street-fronts'),areas=houses.map(o=>Math.abs(polygonAreaWorkshop(o.points))).sort((a,b)=>a-b),B=clamp(Math.sqrt(areas[areas.length>>1]),11,30),cell=48,taken=new Map(),ways=new Map(),put=(map,x0,y0,x1,y1,v)=>{for(let i=Math.floor(x0/cell);i<=Math.floor(x1/cell);i++)for(let j=Math.floor(y0/cell);j<=Math.floor(y1/cell);j++){const k=i+','+j;if(!map.has(k))map.set(k,[]);map.get(k).push(v);}},near=(map,x,y)=>map.get(Math.floor(x/cell)+','+Math.floor(y/cell))||[],claim=p=>{const x=p.map(v=>v[0]),y=p.map(v=>v[1]);put(taken,Math.min(...x)-B,Math.min(...y)-B,Math.max(...x)+B,Math.max(...y)+B,p);};
 for(const o of objects)if(o.points&&(o.building||o.kind==='region'&&/Citadel|Square|Garden|green|Wall watchtower|quay/i.test(o.displayName||'')&&!o.districtArea)&&!/Ward|Quarter$/.test(o.displayName||''))claim(o.points);
 for(const o of objects)if(o.kind==='symbol'&&['oak','pine','forest','gate','fountain'].includes(o.symbol)){const k=(o.size||20)*.34;claim([[o.x-k,o.y-k],[o.x+k,o.y-k],[o.x+k,o.y+k],[o.x-k,o.y+k]]);}
 for(const o of objects)if((o.kind==='route'||o.kind==='river')&&o.points?.length>1&&!/pier|breakwater|slope/i.test(o.displayName||'')){const line=o.smooth===false?o.points:sampleCurve(o.points),pad=(o.stroke||4)/2+(o.wall?6:o.kind==='river'?9:1.6);for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];put(ways,Math.min(a[0],b[0])-pad-B,Math.min(a[1],b[1])-pad-B,Math.max(a[0],b[0])+pad+B,Math.max(a[1],b[1])+pad+B,[a,b,pad]);}}
 const water=objects.filter(o=>o.waterway&&o.points),streets=objects.filter(o=>o.kind==='route'&&!o.wall&&/^Main street|side street$|^Connecting lane/.test(o.displayName||'')&&o.points?.length>1),made=[],limit=s.cityScale==='metropolis'?260:s.cityScale==='city'?340:s.cityScale==='village'?16:300;
 for(const street of varietyShuffle(r,streets)){const line=street.smooth===false?street.points:sampleCurve(street.points),lengths=[0];for(let i=1;i<line.length;i++)lengths.push(lengths[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));const total=lengths.at(-1);
  for(const side of [-1,1])for(let at=3;at<total-3;){if(made.length>=limit)break;const w=B*(.62+r()*.42),d=B*(.66+r()*.4);if(r()>amount){at+=w*.7;continue;}const mid=at+w/2;if(mid>total)break;let i=1;while(i<lengths.length-1&&lengths[i]<mid)i++;const a=line[i-1],b=line[i],l=lengths[i]-lengths[i-1]||1,u=(mid-lengths[i-1])/l,ux=(b[0]-a[0])/l,uy=(b[1]-a[1])/l,nx=-uy*side,ny=ux*side,off=(street.stroke||6)/2+2.4+r()*1.2,cx=a[0]+(b[0]-a[0])*u,cy=a[1]+(b[1]-a[1])*u,at4=(p,q)=>[cx+ux*p+nx*q,cy+uy*p+ny*q],poly=[at4(-w/2,off),at4(w/2,off),at4(w/2,off+d),at4(-w/2,off+d)],c=at4(0,off+d/2);
   const free=poly.every(p=>pointInPolygon(...p,ground.points)&&!water.some(o=>pointInPolygon(...p,o.points)))&&!near(taken,...c).some(p=>boxesTouch(p,poly))&&!near(ways,...c).some(([p,q,pad])=>[...poly,c,at4(0,off),at4(0,off+d)].some(v=>segmentDistance(...v,p,q)<pad));
   if(!free){at+=B*.28;continue;}
   let host=houses[0],best=Infinity;for(const h of houses){const e=Math.hypot(h.points[0][0]-c[0],h.points[0][1]-c[1]);if(e<best){best=e;host=h;}}
   const district=String(host.displayName||'').split(' · ')[0],use=varietyPick(r,['House','House','House','Shop','Workshop','Home above shop']);made.push(generatedObject('region',{points:poly,building:true,footprint:'rectangular',groupId:host.groupId,districtId:host.districtId,streetId:street.id,displayName:`${district} · ${use.toLowerCase()} on ${street.displayName.replace(/^.* · /,'').toLowerCase()} ${made.length+1}`,buildingUse:use,color:host.color,stroke:.8,streetFront:true,accessDistance:off,frontageAngle:Math.atan2(-ny,-nx),entrancePoint:at4(0,off),entranceStreetPoint:[cx,cy],roofForm:r()<.8?'gable':'hip',roofSeed:Math.floor(r()*2147483647)}));claim(poly);at+=w+(r()<.16?B*.45:.9);}
 }
 const last=objects.reduce((n,o,i)=>o.building&&o.districtId?i:n,0);objects.splice(last+1,0,...made);
}
function stripFields(m,s,objects){
 const ground=objects.find(o=>o.cityGround);if(!ground||s.cityFootprint==='fort'&&s.outskirts==='off')return;const r=rng(s.seed+'strip-fields'),W=m.width,H=m.height,blocked=objects.filter(o=>o.points&&(o.waterway||o.cultivated||o.building&&o.landscapeFarm)),roads=objects.filter(o=>o.points?.length>1&&(o.kind==='river'||o.kind==='route'&&(o.wall||/approach road|slope|breakwater|Valley river/.test(o.displayName||'')))),trees=objects.filter(o=>o.kind==='symbol'),made=[],b=objectBounds(ground),tones=['#b9b78b','#b9ad75','#9fa67a','#c3b27c','#a9ad7c'],wanted=4+Math.floor(r()*4);let fields=0;
 for(let n=0;n<240&&fields<wanted;n++){const a=(r()-.5)*1.5,ux=Math.cos(a),uy=Math.sin(a),strips=4+Math.floor(r()*5),w=11+r()*7,len=62+r()*70,c=[W*(.06+r()*.88),H*(.07+r()*.86)],at=(p,q)=>[c[0]+ux*p-uy*q,c[1]+uy*p+ux*q],half=strips*w/2,box=[at(-half,-len/2),at(half,-len/2),at(half,len/2),at(-half,len/2)],probe=[...box,c,at(0,-len/2),at(0,len/2),at(-half,0),at(half,0),at(-half/2,0),at(half/2,0)];
  if(probe.some(p=>p[0]<40||p[1]<40||p[0]>W-40||p[1]>H-40||p[0]>W-150&&p[1]>H-160||pointInPolygon(...p,ground.points)||ground.points.some((g,i)=>i%2===0&&Math.hypot(g[0]-p[0],g[1]-p[1])<26))||blocked.some(o=>boxesTouch(o.points.length>12?box:o.points,box)&&(o.points.length<=12||probe.some(p=>pointInPolygon(...p,o.points)))||o.points.length>12&&o.points.some(p=>pointInPolygon(...p,box)))||made.some(o=>boxesTouch(o.box,box))||roads.some(o=>{const line=o.smooth===false?o.points:sampleCurve(o.points),pad=(o.stroke||5)/2+7;return probe.some(p=>line.some((q,i)=>i&&segmentDistance(...p,line[i-1],q)<pad))||line.some(p=>pointInPolygon(...p,box));}))continue;
  if(trees.some(t=>pointInPolygon(t.x,t.y,box)))for(const t of trees)if(t.displayName==='Outskirts grove'&&pointInPolygon(t.x,t.y,box))t.drop=true;
  fields++;const g=[];for(let i=0;i<strips;i++){const x=-half+i*w,trim=r()*len*.16,cut=r()*len*.16;g.push(generatedObject('region',{points:[at(x+.8,-len/2+trim),at(x+w-.8,-len/2+trim),at(x+w-.8,len/2-cut),at(x+.8,len/2-cut)],color:tones[(i*2+fields)%tones.length],opacity:.62,stroke:.5,smooth:false,cultivated:true,layer:'terrain',displayName:`Open field ${fields} · strip ${i+1}`}));}
  if(r()<.7)for(let i=0;i<4;i++){const p=at(-half-8,-len/2+len*(i+.5)/4+(r()-.5)*8);if(!pointInPolygon(...p,ground.points))g.push(generatedObject('symbol',{symbol:'oak',x:p[0],y:p[1],size:12+r()*7,color:mapTheme(m).forest,layer:'terrain',displayName:'Hedgerow tree'}));}
  made.push({box,g});}
 for(let i=objects.length-1;i>=0;i--)if(objects[i].drop)objects.splice(i,1);
 const at=objects.indexOf(ground);objects.splice(at,0,...made.flatMap(x=>x.g));
}
const COMPASS_SWAPS={x:[['East','West']],y:[['North','South']]};
function turnTown(m,s,result){
 const r=rng(s.seed+'town-side'),coastal=s.cityFootprint==='coastal'||s.townLayout==='waterfront',mx=r()<.5,my=s.seaSide?s.seaSide!=='N':(coastal||s.cityFootprint==='valley')&&r()<.5;if(!mx&&!my)return;
 const map=([x,y])=>[mx?m.width-x:x,my?m.height-y:y],swap=text=>{let t=text;for(const [on,list] of [[mx,COMPASS_SWAPS.x],[my,COMPASS_SWAPS.y]])if(on)for(const [a,b] of list)t=t.replace(new RegExp(`\\b(${a}|${b})`,'g'),v=>v===a?b:a);return t;};
 for(const o of result.objects){if(o.points)o.points=o.points.map(map);for(const k of ['roomCenter','labelPoint','entrancePoint','entranceStreetPoint'])if(Array.isArray(o[k]))o[k]=map(o[k]);if(o.kind==='symbol'||o.kind==='label')[o.x,o.y]=map([o.x,o.y]);if(o.rotation)o.rotation=mx!==my?-o.rotation:o.rotation;if(typeof o.frontageAngle==='number'){if(mx)o.frontageAngle=Math.PI-o.frontageAngle;if(my)o.frontageAngle=-o.frontageAngle;}for(const k of ['label','displayName'])if(o[k])o[k]=swap(o[k]);}
 for(const g of m.groups||[])if(result.objects.some(o=>o.groupId===g.id))g.name=swap(g.name||'');
}
const varietyCityBase=generateCityMap;generateCityMap=function(m,s){
 const result=varietyCityBase(m,s);if(m.kind!=='city'||s.planVariety===false||s.blankCanvas)return result;
 const country=result.objects.find(o=>o.displayName==='Surrounding countryside');if(country)country.opacity=Math.max(country.opacity||0,.2);lineStreets(m,s,result.objects);if(s.stripFields!==false)stripFields(m,s,result.objects);turnTown(m,s,result);return result;
};
const varietyDialogBase=generationDialogSmart;generationDialogSmart=function(...args){varietyDialogBase(...args);const s=currentMap().generationSettings||{};
 $('.xgen-city .generation-options')?.insertAdjacentHTML('beforeend',`${field('Houses along the streets %',`<input id="mvFronts" type="range" min="0" max="100" value="${s.streetFronts??75}">`)}<label class="check"><input id="mvFields" type="checkbox" ${s.stripFields!==false?'checked':''}>Field strips outside the town</label>`);};
// Names of territories move off the stars and places beneath them, and no name runs past the edge of the sheet.
// ---- Star systems: worlds with a character, spread around their star ------------------------------------------------
const PLANET_LOOKS={lava:['#c4603f','#7c3a35','#f0a55c'],rock:['#a8937c','#6f6257','#c7b79f'],desert:['#d5a86a','#99693f','#ecd09a'],ocean:['#5c93b4','#355f80','#8fc0a2'],garden:['#6fa07a','#3f6d72','#c9d6a4'],giant:['#d1a87c','#94694f','#ecd2ab'],storm:['#8495c4','#525f92','#b9c6e6'],ice:['#b4d3da','#7496a8','#eef7f8'],moon:['#a9adb0','#74797f','#cdd0d1']};
const varietySystemBase=generateSpaceMap;generateSpaceMap=function(m,s){
 const result=varietySystemBase(m,s);if(m.kind!=='system'||s.planVariety===false)return result;const r=rng(s.seed+'worlds'),worlds=result.objects.filter(o=>o.orbital),star=result.objects.find(o=>o.symbol==='star');if(!worlds.length||!star)return result;const n=worlds.length,span=Math.min(m.width,m.height),second=result.objects.find(o=>o.symbol==='star'&&o!==star),turn=r()*Math.PI*2,extra=[];
 star.labelDy=26;if(second){const a=(r()-.5)*.7,side=Math.cos(turn)<0?-1:1;second.x=star.x+side*Math.cos(a)*span*.095;second.y=star.y+Math.sin(a)*span*.06-10;second.labelDy=4;}
 worlds.forEach((o,i)=>{const f=n>1?i/(n-1):.5,zone=f<.2?['lava','rock','rock']:f<.45?['desert','ocean','garden','rock']:f<.75?['giant','storm','giant','desert']:['storm','ice','ice'],kind=zone[Math.floor(r()*zone.length)],big=kind==='giant'||kind==='storm',room=span*.3/Math.max(5,n);
  o.worldKind=kind;o.ringed=big&&r()<.5||r()<.05;o.symbol='planet';o.size=big?Math.min(50,room*1.15+18*r()):Math.min(30,14+r()*12);o.color=PLANET_LOOKS[kind][0];const a=turn+i*2.399+(r()-.5)*.5,d=span*(.155+f*.275);o.x=star.x+Math.cos(a)*d;o.y=star.y+Math.sin(a)*d;const was=o.orbitRadius;if(was){for(const g of result.objects)if(g.kind==='route'&&g.displayName===o.label+' orbit')g.points=g.points.map(q=>[star.x+(q[0]-star.x)*d/was,star.y+(q[1]-star.y)*d/was]);o.orbitRadius=d;}o.siteRole=({lava:'Molten world',rock:'Rocky world',desert:'Desert world',ocean:'Ocean world',garden:'Living world',giant:'Gas giant',storm:'Storm giant',ice:'Ice world'})[kind];
  const moons=big?1+Math.floor(r()*3):r()<.3?1:0;for(let k=0;k<moons;k++){const b=r()*Math.PI*2,q=o.size*(o.ringed?1.15:.85)+k*9+5;extra.push(generatedObject('symbol',{symbol:'moon',worldKind:'moon',x:o.x+Math.cos(b)*q,y:o.y+Math.sin(b)*q*.8,size:5+r()*4,color:PLANET_LOOKS.moon[0],displayName:(o.label||'World')+' · moon '+(k+1)}));}});
 for(const o of result.objects)if(['ore','ice','wreck','mining','jumpgate','station'].includes(o.symbol)&&!o.orbital&&worlds.some(w=>Math.hypot(w.x-o.x,w.y-o.y)<55))o.y=clamp(o.y+(o.y>star.y?70:-70),50,m.height-50);
 result.objects.push(...extra);return result;
};
const worldArt=(o,m)=>{const [c,dark,light]=PLANET_LOOKS[o.worldKind],r=o.size*.52,id='w'+String(o.id).replace(/[^\w-]/g,''),base=o.color||c,kind=o.worldKind,rr=rng(o.id+'face'),band=(y,h,col,op)=>`<rect x="${-r}" y="${y*r}" width="${r*2}" height="${h*r}" fill="${col}" opacity="${op}"/>`,blot=(col,n,op)=>Array.from({length:n},()=>`<ellipse cx="${((rr()-.5)*1.5*r).toFixed(1)}" cy="${((rr()-.5)*1.5*r).toFixed(1)}" rx="${(r*(.16+rr()*.34)).toFixed(1)}" ry="${(r*(.08+rr()*.18)).toFixed(1)}" fill="${col}" opacity="${op}"/>`).join('');
 const face=kind==='giant'||kind==='storm'?band(-.72,.2,light,.7)+band(-.3,.16,dark,.55)+band(-.02,.24,light,.6)+band(.42,.18,dark,.45)+`<ellipse cx="${.3*r}" cy="${.3*r}" rx="${.24*r}" ry="${.12*r}" fill="${dark}" opacity=".8"/>`:kind==='ocean'||kind==='garden'?blot(light,5,.85)+band(-1,.24,'#f3f7f4',.75)+band(.82,.2,'#f3f7f4',.65):kind==='ice'?band(-1,.5,light,.8)+blot(dark,4,.35):kind==='lava'?blot(light,6,.75):blot(dark,5,.4);
 const ring=front=>o.ringed?`<path d="M${-r*1.75} 0A${r*1.75} ${r*.48} 0 0 ${front?0:1} ${r*1.75} 0" fill="none" stroke="${light}" stroke-width="${Math.max(1.5,r*.17)}" opacity=".75"/>`:'';
 return `<g data-object="${o.id}" transform="translate(${o.x} ${o.y}) rotate(${(o.rotation||0)+(kind==='moon'?0:-14)})"><defs><clipPath id="${id}"><circle r="${r}"/></clipPath></defs>${ring(false)}<g clip-path="url(#${id})"><circle r="${r}" fill="${base}"/>${face}<path d="M${r*.1} ${-r}A${r} ${r} 0 0 1 ${r*.1} ${r}A${r*1.5} ${r*1.5} 0 0 0 ${r*.1} ${-r}Z" fill="#0b1220" opacity=".42"/></g><circle r="${r}" fill="none" stroke="#0b1220" stroke-width="1" opacity=".55"/>${ring(true)}<circle r="${Math.max(r,12)}" fill="transparent"/></g>${o.label?`<text data-object="${o.id}" x="${o.x+(o.labelDx||0)}" y="${o.y+o.size*.6+17+(o.labelDy||0)}" text-anchor="middle" font-size="${o.labelSize||18}" font-family="${MAP_PACKS[m.mapStyle].font}" fill="${mapTheme(m).ink}" paint-order="stroke" stroke="${mapTheme(m).land}" stroke-width="2">${esc(o.label)}</text>`:''}`;};
const varietySymbolBase=styleSymbol;styleSymbol=function(o,m){return PLANET_LOOKS[o.worldKind]&&['planet','moon'].includes(o.symbol)?worldArt(o,m):varietySymbolBase(o,m);};

function tidyMapNames(m){
 if(!m?.objects)return;const marks=m.objects.filter(o=>o.kind==='symbol'&&o.autoGenerated&&!o.hidden&&(o.label||o.size>22));
 if(['space','system'].includes(m.kind))for(const o of m.objects.filter(o=>o.autoGenerated&&o.kind==='region'&&o.label&&o.points?.length>2&&o.labelSize)){
  const w=o.label.length*o.labelSize*.31+30,h=o.labelSize*.8+10,b=objectBounds(o),from=o.labelPoint||[b.x+b.w/2,b.y+b.h/2],free=p=>p[0]>w+30&&p[0]<m.width-w-30&&p[1]>60&&p[1]<m.height-60&&pointInPolygon(...p,o.points)&&!marks.some(k=>Math.abs(k.x-p[0])<w+(k.label?k.label.length*4.6:10)&&k.y-p[1]<h+12&&p[1]-k.y<h+30);
  if(free(from))continue;search:for(let d=18;d<320;d+=16)for(let i=0;i<16;i++){const a=i*Math.PI/8,p=[from[0]+Math.cos(a)*d*1.3,from[1]+Math.sin(a)*d];if(free(p)){o.labelPoint=p;o.labelDx=0;o.labelDy=0;break search;}}}
 if(['world','region'].includes(m.kind))for(const o of marks)if(o.label){const w=o.label.length*(o.labelSize||17)*.29,x=o.x+(o.labelDx||0);if(x-w<34)o.labelDx=(o.labelDx||0)+34-(x-w);else if(x+w>m.width-34)o.labelDx=(o.labelDx||0)-(x+w-m.width+34);}
}
const varietyInstallBase=installGeneratedMap;installGeneratedMap=function(m,s){if($('#dialog')?.open&&$('#mvFronts')&&s.kind==='city')s={...s,streetFronts:s.cityScale==='village'&&$('#mvFronts').value==='75'?undefined:+$('#mvFronts').value,stripFields:$('#mvFields').checked};const out=varietyInstallBase(m,s);tidyMapNames($('#dialog')?.open?currentMap():m);return out;};
Object.assign(window.JagoWorld,{generateCityMap,installGeneratedMap,generationDialogSmart});
