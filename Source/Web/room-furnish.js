// SPDX-License-Identifier: MIT
// Furnishes a floor plan the way a person would: large pieces against the walls, tables in the middle, doorways and names left clear.
// Footprints are the drawn size of each stamp in its own units (65 units = the stamp's size). 'up' pieces are drawn from the front and never turn.
const ROOM_PIECES={table:[80,80,46],'banquet-table':[94,74,56],bed:[54,86,44],bedroll:[40,82,38],bar:[94,48,52],'reception-desk':[90,50,46],desk:[78,62,42],'chart-table':[86,58,46],chair:[46,50,17],bench:[90,32,34],stove:[66,64,36],shelf:[90,36,44],books:[60,56,20],throne:[82,86,44],altar:[86,50,46],'offering-shrine':[82,82,34],fountain:[86,86,46,2],crate:[66,66,30],barrel:[66,66,24],chest:[74,54,32],rug:[92,58,70],firepit:[84,84,38,2],furnace:[78,80,46],workbench:[90,50,44],anvil:[80,64,30],cauldron:[86,68,32],'alchemy-bench':[90,50,44],loom:[78,78,42],bathtub:[50,88,42],washbasin:[70,54,30],sarcophagus:[56,90,44],'ritual-circle':[88,88,60],'potted-plant':[84,84,20],console:[90,50,44],engine:[86,90,52],reactor:[86,86,58],'medical-pod':[50,88,42],'solar-array':[90,64,30],'fuel-tank':[42,78,36],airlock:[90,50,40],
 'armour-stand':[66,82,30,1],'sword-rack':[86,70,36,1],'training-dummy':[80,78,32,1],noticeboard:[90,80,34,1],statue:[52,92,34,1],'candle-cluster':[64,64,17],lantern:[42,66,15,1],crystal:[76,84,28,1],'hanging-chain':[24,96,26,1],'prison-bars':[86,78,36,1]};
// walls: placed in turn along the walls. fill: repeated until the walls are comfortably full. middle: [piece, grid or single]. corner: small extras.
const ROOM_RECIPES=[
 [/great hall|feast|banquet|dining|mess/i,{middle:['banquet-table','rows'],walls:['firepit','bench','chest'],fill:['bench','barrel'],corner:['potted-plant','barrel']}],
 [/common room|tavern|tap ?room|bar\b|booth|lounge|parlou?r|living/i,{middle:['table','rows'],walls:['bar','firepit','shelf'],fill:['barrel','bench'],corner:['barrel','potted-plant'],rug:1}],
 [/kitchen|galley|scullery|cook/i,{middle:['workbench','one'],walls:['stove','washbasin','workbench','cauldron','shelf'],fill:['crate','barrel','shelf'],corner:['barrel','crate']}],
 [/pantry|store|cargo|cellar|larder|supply|hold\b|warehouse/i,{middle:['crate','rows'],walls:['shelf','crate','barrel','barrel'],fill:['crate','barrel','shelf','barrel'],corner:['crate','barrel']}],
 [/treasur|vault|strong ?room/i,{middle:['chest','rows'],walls:['chest','shelf','chest','statue'],fill:['chest','crate'],corner:['candle-cluster','crate']}],
 [/heal|medic|infirm|sick|ward\b/i,{beds:'bed',walls:['alchemy-bench','washbasin','shelf'],fill:['shelf','chest'],corner:['potted-plant','candle-cluster'],tech:{beds:'medical-pod',walls:['console','washbasin'],fill:['shelf'],corner:['potted-plant']}}],
 [/dormi|barrack|crew|bunk|quarters/i,{beds:'bed',middle:['rug','one'],walls:['chest','shelf'],fill:['chest'],corner:['candle-cluster','barrel']}],
 [/guest|bed ?room|chamber|sleep|rest/i,{beds:'bed',most:2,walls:['desk','chest','shelf','washbasin'],fill:['chest'],corner:['potted-plant','candle-cluster'],rug:1}],
 [/bath|wash/i,{walls:['bathtub','washbasin','bathtub','bench'],fill:['bench'],corner:['potted-plant','barrel']}],
 [/map|chart|war room|council|meeting|bridge|control|command/i,{middle:['chart-table','one'],walls:['shelf','desk','noticeboard','shelf'],fill:['shelf','chest'],corner:['books','potted-plant'],rug:1,tech:{middle:['chart-table','one'],walls:['console','console','console'],fill:['console'],corner:['potted-plant']}}],
 [/librar|archive|reading|record|scriptor/i,{middle:['desk','rows'],walls:['shelf','shelf','shelf'],fill:['shelf'],corner:['books','potted-plant'],rug:1}],
 [/office|study|recept|lobby|foyer|entrance/i,{middle:['reception-desk','one'],walls:['shelf','noticeboard','chest','bench'],fill:['bench','shelf'],corner:['potted-plant','books'],rug:1}],
 [/armou?ry|weapon/i,{middle:['workbench','one'],walls:['sword-rack','armour-stand','armour-stand','sword-rack'],fill:['chest','crate','shelf'],corner:['barrel','crate']}],
 [/train|practice|spar/i,{middle:['training-dummy','rows'],walls:['sword-rack','armour-stand'],fill:['bench'],corner:['barrel','crate']}],
 [/guard|gate|watch/i,{middle:['table','one'],walls:['sword-rack','armour-stand','bed','chest'],fill:['bench','barrel'],corner:['barrel','candle-cluster']}],
 [/alchem|potion|labor|magic|arcan|wizard/i,{middle:['ritual-circle','one'],walls:['alchemy-bench','shelf','cauldron','alchemy-bench'],fill:['shelf','chest'],corner:['books','candle-cluster'],tech:{middle:['chart-table','one'],walls:['alchemy-bench','console'],fill:['shelf'],corner:['potted-plant']}}],
 [/forge|smith|foundry|furnace/i,{middle:['anvil','one'],walls:['furnace','workbench','furnace','shelf'],fill:['crate','barrel'],corner:['barrel','crate']}],
 [/workshop|craft|carpent|repair/i,{middle:['workbench','rows'],walls:['workbench','shelf','loom'],fill:['crate','shelf'],corner:['crate','barrel']}],
 [/weav|tailor|textile/i,{middle:['loom','rows'],walls:['shelf','chest'],fill:['shelf','crate'],corner:['barrel']}],
 [/altar|sanct|chapel|shrine|nave|temple|prayer/i,{pews:1,walls:['statue','candle-cluster','statue'],fill:['bench'],corner:['candle-cluster','candle-cluster']}],
 [/vestry|cloister|priest/i,{middle:['table','one'],walls:['shelf','chest','desk'],fill:['bench'],corner:['candle-cluster']}],
 [/crypt|tomb|burial/i,{middle:['sarcophagus','rows'],walls:['statue','candle-cluster'],fill:['statue'],corner:['candle-cluster','candle-cluster']}],
 [/prison|\bcells?\b|gaol|jail|captive/i,{beds:'bedroll',most:3,walls:['prison-bars','hanging-chain','prison-bars','bench'],fill:['barrel'],corner:['barrel']}],
 [/throne|audience/i,{pews:1,seat:'throne',walls:['statue','armour-stand'],fill:['bench'],corner:['candle-cluster','potted-plant'],rug:1}],
 [/engine|reactor|power|machine|nacelle/i,{middle:['reactor','one'],walls:['engine','engine','console'],fill:['fuel-tank','crate'],corner:['crate']}],
 [/garden|court|green|hydro/i,{middle:['fountain','one'],walls:['bench','potted-plant'],fill:['potted-plant','bench'],corner:['potted-plant','potted-plant']}],
 [/./,{middle:['table','one'],walls:['shelf','chest','desk'],fill:['bench','crate'],corner:['potted-plant','barrel']}]
];
const ROOM_KEEPS=new Set(['door','window','stairs','lantern']);
// Dungeon, mine and crypt chambers come with their own set pieces.
const SET_ROOMS=new WeakSet(),setRoomBase=siteRoom;siteRoom=function(...args){const room=setRoomBase(...args);SET_ROOMS.add(room);return room;};
function roomRecipe(name,m){const r=ROOM_RECIPES.find(([t])=>t.test(name))[1],tech=['scifi','cyberpunk'].includes(m.mapStyle)||!!m.spaceArchitecture||['spacecraft','station'].includes(m.interiorPlan?.shape);if(!tech)return r;
 const x=r.tech?{...r,beds:'',middle:null,...r.tech}:r,modern=k=>({firepit:'stove',barrel:'crate','candle-cluster':'potted-plant',chest:'crate',cauldron:'stove',statue:'console','hanging-chain':'crate',bedroll:'bed'})[k]||k;
 return{...x,beds:x.beds&&modern(x.beds),middle:x.middle&&[modern(x.middle[0]),x.middle[1]],walls:x.walls.map(modern),fill:x.fill.map(modern),corner:(x.corner||[]).map(modern)};}
function furnishPlan(m,room,objects,seed){
 const name=room.label||room.displayName||'Room',recipe=roomRecipe(name,m),r=rng(seed+name),b=objectBounds(room),poly=room.points,t=mapTheme(m),made=[],used=[],small=Math.min(b.w,b.h),zoom=clamp(small/235,m.width>1100&&small>85?.7:.5,1.15);
 const label=room.labelPoint||[b.x+b.w/2,b.y+22],ls=room.labelSize||18,lw=name.length*ls*.29+10;used.push([label[0]-lw,label[1]-ls*1.05,label[0]+lw,label[1]+ls*.6]);
 for(const o of objects){if(o.symbol==='door'&&o.x>b.x-30&&o.x<b.x+b.w+30&&o.y>b.y-30&&o.y<b.y+b.h+30){const q=(o.size||30)*.95+4;used.push([o.x-q,o.y-q,o.x+q,o.y+q]);}else if(o.symbol==='stairs'&&pointInPolygon(o.x,o.y,poly))used.push([o.x-o.size*.5,o.y-o.size*.75,o.x+o.size*.5,o.y+o.size*.85]);else if(o.groupId===room.groupId&&/ · column$/.test(o.displayName||'')){const q=objectBounds(o);used.push([q.x,q.y,q.x+q.w,q.y+q.h]);}}
 for(const o of objects)if(o.kind==='route'&&o.interiorHub&&o.points)for(let i=1;i<o.points.length;i++){const p=o.points[i-1],q=o.points[i],w=(o.stroke||20)/2+2,n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/20));for(let k=0;k<n;k++){const x=p[0]+(q[0]-p[0])*(k+.5)/n,y=p[1]+(q[1]-p[1])*(k+.5)/n;if(pointInPolygon(x,y,poly))used.push([x-w,y-w,x+w,y+w]);}}
 const free=(q,gap=3)=>!used.some(u=>q[0]<u[2]+gap&&q[2]>u[0]-gap&&q[1]<u[3]+gap&&q[3]>u[1]-gap),inside=q=>[[q[0],q[1]],[q[2],q[1]],[q[2],q[3]],[q[0],q[3]],[(q[0]+q[2])/2,q[1]],[(q[0]+q[2])/2,q[3]]].every(p=>pointInPolygon(p[0],p[1],poly)&&roomWallGap(p,poly)>3);
 const box=(symbol,x,y,a,k=1)=>{const [w,h,size]=ROOM_PIECES[symbol],s=size*zoom*k/65,c=Math.abs(Math.cos(a)),n=Math.abs(Math.sin(a)),W=(w*c+h*n)*s/2,H=(w*n+h*c)*s/2;return[x-W,y-H,x+W,y+H];};
 const put=(symbol,x,y,a=0,k=1,gap=3)=>{if(!SYMBOLS[symbol]||!ROOM_PIECES[symbol])return false;const q=box(symbol,x,y,a,k);if(!inside(q)||!free(q,gap))return false;used.push(q);made.push(generatedObject('symbol',{symbol,x,y,size:Math.round(ROOM_PIECES[symbol][2]*zoom*k*10)/10,rotation:Math.round(a*180/Math.PI),variant:0,color:t.ink,furniture:true,groupId:room.groupId,displayName:name+' · '+SYMBOLS[symbol].name}));return true;};
 const edges=poly.map((p,i)=>{const q=poly[(i+1)%poly.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]);let n=[-(q[1]-p[1])/L,(q[0]-p[0])/L];const mid=[(p[0]+q[0])/2,(p[1]+q[1])/2];if(!pointInPolygon(mid[0]+n[0]*4,mid[1]+n[1]*4,poly))n=[-n[0],-n[1]];return{p,q,L,n,d:[(q[0]-p[0])/L,(q[1]-p[1])/L]};}).filter(e=>e.L>34);
 const wall=(symbol,k=1,from=r())=>{const piece=ROOM_PIECES[symbol];if(!piece)return false;const up=piece[3],list=up===1?edges.filter(e=>e.n[1]>.8):edges,order=list.map((e,i)=>[e,(i+Math.floor(from*list.length))%list.length]).sort((a,c)=>a[1]-c[1]).map(e=>e[0]),s=piece[2]*zoom*k/65;
  for(const e of order){const a=up?0:Math.atan2(-e.n[0],e.n[1]),depth=(up?piece[1]:piece[1])*s/2+7,half=piece[0]*s/2+7,steps=Math.max(1,Math.floor((e.L-half*2)/9));if(e.L<half*2)continue;const start=Math.floor(r()*steps);for(let i=0;i<=steps;i++){const u=half+((start+i)%(steps+1))*(e.L-half*2)/steps;if(put(symbol,e.p[0]+e.d[0]*u+e.n[0]*depth,e.p[1]+e.d[1]*u+e.n[1]*depth,a,k))return true;}}return false;};
 // Beds stand side by side with their heads to the longest free walls.
 if(recipe.beds){const s=ROOM_PIECES[recipe.beds],long=[...edges].sort((a,c)=>c.L-a.L).slice(0,2),pitch=s[0]*s[2]*zoom/65+18*zoom,most=recipe.most||12;let n=0;for(const e of long){const a=Math.atan2(-e.n[0],e.n[1]),depth=s[1]*s[2]*zoom/130+7,count=Math.floor((e.L-16)/pitch),lead=(e.L-(count-1)*pitch)/2;for(let i=0;i<count&&n<most;i++)if(put(recipe.beds,e.p[0]+e.d[0]*(lead+i*pitch)+e.n[0]*depth,e.p[1]+e.d[1]*(lead+i*pitch)+e.n[1]*depth,a))n++;}}
 if(recipe.pews){const c=room.roomCenter||[b.x+b.w/2,b.y+b.h/2],head=recipe.seat||'altar';for(const v of [.3,.36,.42,.24])if(put(head,c[0],b.y+b.h*v,0,1.1))break;const bw=90*34*zoom/65,rows=Math.floor(b.h*.42/(30*zoom));for(let i=0;i<rows;i++)for(const q of [-1,1])put('bench',c[0]+q*(bw/2+13*zoom),b.y+b.h*.56+i*30*zoom,0);}
 const mid=recipe.middle;if(mid){const [symbol,how]=mid,[w,h,size]=ROOM_PIECES[symbol],s=size*zoom/65,aisle=30*zoom,margin=how==='rows'?46*zoom:0,W=b.w-margin*2-16,H=b.h-margin*2-26,cols=how==='rows'?clamp(Math.floor((W+aisle)/(w*s+aisle)),1,symbol==='workbench'?3:5):1,rows=how==='rows'?clamp(Math.floor((H+aisle)/(h*s+aisle)),1,symbol==='workbench'?2:4):1,cx=b.x+b.w/2,cy=b.y+b.h/2+8,px=Math.min(w*s+aisle*2.4,cols>1?(W-w*s)/(cols-1):0),py=Math.min(h*s+aisle*2,rows>1?(H-h*s)/(rows-1):0);
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const x=cx+(i-(cols-1)/2)*px,y=cy+(j-(rows-1)/2)*py;if(how==='rows'&&['crate','chest'].includes(symbol)&&r()<.35)continue;if(!put(symbol,x,y)&&cols*rows===1)for(const [u,v] of [[.5,.62],[.35,.55],[.65,.55],[.3,.65],[.7,.65],[.5,.72]])if(put(symbol,b.x+b.w*u,b.y+b.h*v))break;}}
 if(mid?.[1]==='rows'){const got=()=>made.filter(o=>o.symbol===mid[0]).length,want=clamp(Math.round(b.w*b.h/(26000*zoom*zoom)),1,6);for(let i=0;i<60&&got()<want;i++)put(mid[0],b.x+b.w*(.14+r()*.72),b.y+b.h*(.2+r()*.66),0,1,20*zoom);}
 let start=r();for(const [i,symbol] of recipe.walls.entries()){wall(symbol,1,(start+i*.29)%1);}
 const target=clamp(Math.round(edges.reduce((n,e)=>n+e.L,0)/(120*zoom+20)),3,14);for(let i=0,miss=0;made.length<target+(mid?.[1]==='rows'?6:1)&&miss<4&&i<20;i++)if(!wall(recipe.fill[i%recipe.fill.length],1,r()))miss++;
 for(const symbol of recipe.corner||[]){const inset=ROOM_PIECES[symbol][2]*zoom*.72+6,spots=poly.map((p,i)=>{const c=[b.x+b.w/2,b.y+b.h/2];return[p[0]+Math.sign(c[0]-p[0])*inset,p[1]+Math.sign(c[1]-p[1])*inset];}).sort(()=>r()-.5);for(const p of spots)if(put(symbol,p[0],p[1]))break;}
 if(recipe.rug){const c=mid&&made.find(o=>o.symbol===mid[0]);const size=ROOM_PIECES.rug[2]*zoom*1.35,p=c?[c.x,c.y]:[b.x+b.w/2,b.y+b.h*.58],q=box('rug',p[0],p[1],0,1.35);if(inside(q)&&mid?.[1]!=='rows'&&!objects.some(o=>['stairs','door'].includes(o.symbol)&&o.x>q[0]-o.size*.5&&o.x<q[2]+o.size*.5&&o.y>q[1]-o.size*.8&&o.y<q[3]+o.size*.8))made.unshift(generatedObject('symbol',{symbol:'rug',x:p[0],y:p[1],size,variant:Math.floor(r()*4),color:t.ink,furniture:true,groupId:room.groupId,displayName:name+' · Rug'}));}
 return made;
}
function roomWallGap(p,poly){let best=Infinity;for(let i=0;i<poly.length;i++)best=Math.min(best,segmentDistance(p[0],p[1],poly[i],poly[(i+1)%poly.length]));return best;}
const furnishPlanBase=generateInteriorPlan;generateInteriorPlan=function(m,s){
 const result=furnishPlanBase(m,s);if(s.furniture===false||!result?.objects)return result;
 for(const room of result.objects.filter(o=>o.room&&o.groupId&&!SET_ROOMS.has(o))){
  const mine=o=>o.groupId===room.groupId&&o.furniture&&o.kind==='symbol'&&!ROOM_KEEPS.has(o.symbol);
  const pieces=furnishPlan(m,room,result.objects,s.seed||'room');if(!pieces.length)continue;
  result.objects=result.objects.filter(o=>!mine(o));result.objects.splice(result.objects.indexOf(room)+1,0,...pieces);
  for(const light of result.objects.filter(o=>o.groupId===room.groupId&&o.symbol==='lantern'))if(pieces.some(o=>Math.hypot(o.x-light.x,o.y-light.y)<(o.size+light.size)*.55)){const spot=[[.08,.12],[.92,.12],[.08,.9],[.92,.9],[.5,.92],[.3,.5],[.7,.5]].map(([u,v])=>{const b=objectBounds(room);return[b.x+b.w*u,b.y+b.h*v];}).find(p=>pointInPolygon(...p,room.points)&&roomWallGap(p,room.points)>11&&!pieces.some(o=>o.symbol!=='rug'&&Math.hypot(o.x-p[0],o.y-p[1])<(o.size+light.size)*.6));if(spot)[light.x,light.y]=spot;else light.hidden=true;}
  result.objects=result.objects.filter(o=>!(o.symbol==='lantern'&&o.hidden));
 }
 return result;
};
// Dungeons keep their own set pieces; ordinary working rooms in them are furnished like any other.
const furnishDungeonBase=dungeonPlan;dungeonPlan=function(m,s){
 const result=furnishDungeonBase(m,s);if(s.furniture===false||!result?.objects)return result;
 for(const room of result.objects.filter(o=>o.room&&o.groupId&&/armou?ry|barrack|prison|guard|store|librar|kitchen|supply|cells/i.test(o.label||''))){const pieces=furnishPlan(m,room,result.objects,s.seed||'dungeon');if(pieces.length<3)continue;result.objects=result.objects.filter(o=>!(o.groupId===room.groupId&&o.furniture&&o.kind==='symbol'&&!ROOM_KEEPS.has(o.symbol)));result.objects.splice(result.objects.indexOf(room)+1,0,...pieces);}
 return result;
};
const furnishAgainBase=furnishRoomAgain;furnishRoomAgain=function(m,room){
 const name=room?.label||room?.displayName||'';if(!room?.room||m.interiorPreset==='dungeon'||[...SITE_ROOMS.mine,...SITE_ROOMS.sewer,...SITE_ROOMS.crypt,...DUNGEON_ROOMS].some(r=>r.name===name))return furnishAgainBase(m,room);
 if(!room.groupId)makeMapGroup(m,name||'Room',[room],'room');m.objects=m.objects.filter(o=>!(o.groupId===room.groupId&&isFurnishing(o)&&!o.locked&&!ROOM_KEEPS.has(o.symbol)));
 const pieces=furnishPlan(m,room,m.objects,uid());m.objects.splice(m.objects.indexOf(room)+1,0,...pieces);return pieces.length;
};
Object.assign(window.JagoWorld,{generateInteriorPlan,dungeonPlan,furnishRoomAgain,furnishPlan});
