/* SPDX-License-Identifier: MIT · Roads that meet, sea lanes that keep off the rocks, and borders that follow the land */
'use strict';
// How much each kind of place pulls roads towards it. A picture of your own counts once it is told to act as a place.
const TRAVEL_RANK={capital:5,port:4,town:4,settlement:3,castle:3,fort:2,village:2,camp:1,ruin:1,shrine:1,temple:1,tower:1};
const TRAVEL_NAMES={main:'Highway',side:'Road',track:'Track'};
const travelRank=o=>o.hidden?0:o.actsAs?o.actsAs==='place'?4:0:o.kind==='symbol'?TRAVEL_RANK[o.symbol]||(o.entryId&&world.entries.find(e=>e.id===o.entryId)?.type==='Place'?3:0):0;
const travelPlaces=m=>m.objects.filter(o=>Number.isFinite(o.x)&&['symbol','image'].includes(o.kind)&&!o.wayside&&travelRank(o)>0);
const travelName=o=>o.label||o.displayName||SYMBOLS[o.symbol]?.name||'Place';

// The ground as a grid of small squares: land or water, rivers, high ground, and how far the shore is.
function travelGrid(m){
 const cols=clamp(Math.round(m.width/8),60,260),rows=Math.max(30,Math.round(cols*m.height/m.width)),N=cols*rows,cw=m.width/cols,ch=m.height/rows,land=new Uint8Array(N),river=new Uint8Array(N),rough=new Float32Array(N),lands=cartoLands(m);
 const fill=(poly,value)=>{for(let y=0;y<rows;y++){const py=(y+.5)*ch,xs=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];if((a[1]>py)!==(b[1]>py))xs.push(a[0]+(py-a[1])/(b[1]-a[1])*(b[0]-a[0]));}xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)for(let x=Math.max(0,Math.ceil(xs[i]/cw-.5));x<cols&&(x+.5)*cw<xs[i+1];x++)land[y*cols+x]=value;}};
 if(lands.length)for(const p of lands)fill(p,1);else land.fill(1);
 for(const o of m.objects)if(o.waterRegion&&o.points?.length>2)fill(o.points,0);
 for(const l of m.terrain?.lakeMarks||[])fill(Array.from({length:18},(_,i)=>[l.x+Math.cos(i*Math.PI/9)*(l.rx+4),l.y+Math.sin(i*Math.PI/9)*(l.ry+4)]),0);
 const cell=(x,y)=>clamp(Math.floor(y/ch),0,rows-1)*cols+clamp(Math.floor(x/cw),0,cols-1),pos=i=>[(i%cols+.5)*cw,(Math.floor(i/cols)+.5)*ch];
 const rivers=[...(m.terrain?.riverNetwork||[]).map(r=>r.points),...m.objects.filter(o=>o.kind==='river').map(o=>o.points)].filter(p=>p?.length>1).map(p=>sampleCurve(p));
 for(const r of rivers)for(const p of r)if(p[0]>0&&p[1]>0&&p[0]<m.width&&p[1]<m.height)river[cell(...p)]=1;
 const lift=(x,y,R,k)=>{for(let yy=Math.max(0,Math.floor((y-R)/ch));yy<=Math.min(rows-1,Math.floor((y+R)/ch));yy++)for(let xx=Math.max(0,Math.floor((x-R)/cw));xx<=Math.min(cols-1,Math.floor((x+R)/cw));xx++){const d=Math.hypot((xx+.5)*cw-x,(yy+.5)*ch-y);if(d<R)rough[yy*cols+xx]=Math.max(rough[yy*cols+xx],k*(1-d/R*.6));}};
 for(const d of m.terrain?.decor||[])lift(d.x,d.y,(d.size||16)*(d.kind==='forest'?1.1:1.15),d.kind==='forest'?.7:9);
 for(const o of m.objects)if(['mountain','volcano','hills'].includes(o.symbol)||o.actsAs==='mountain')lift(o.x,o.y,o.size*.62,9);else if(o.symbol==='forest'||o.actsAs==='forest')lift(o.x,o.y,o.size*.55,1.4);
 // Distance to the shore, measured on both sides of it.
 const shore=new Float32Array(N).fill(1e9),q=[];for(let i=0;i<N;i++){const x=i%cols,y=Math.floor(i/cols);if(x+1<cols&&land[i]!==land[i+1]){shore[i]=shore[i+1]=.5;q.push(i,i+1);}if(y+1<rows&&land[i]!==land[i+cols]){shore[i]=shore[i+cols]=.5;q.push(i,i+cols);}}
 for(let k=0;k<q.length;k++){const i=q[k],x=i%cols;for(const j of [x?i-1:-1,x+1<cols?i+1:-1,i-cols,i+cols])if(j>=0&&j<N&&land[j]===land[i]&&shore[j]>shore[i]+1){shore[j]=shore[i]+1;q.push(j);}}
 const mass=new Int32Array(N).fill(-1);let count=0;for(let s=0;s<N;s++)if(land[s]&&mass[s]<0){const stack=[s];mass[s]=count;while(stack.length){const i=stack.pop(),x=i%cols;for(const j of [x?i-1:-1,x+1<cols?i+1:-1,i-cols,i+cols])if(j>=0&&j<N&&land[j]&&mass[j]<0){mass[j]=count;stack.push(j);}}count++;}
 return{cols,rows,N,cw,ch,land,river,rivers,rough,shore,mass,cell,pos,seed:seedNumber((m.generationSettings?.seed||m.name||'map')+'travel'),height:m.terrain?p=>mapHeightAt(m,p):()=>0};
}
// The nearest square of the wanted kind, for places that sit right on a shore.
function travelNear(g,x,y,want,reach=7){const c=g.cell(x,y);if(want(c))return c;const cx=c%g.cols,cy=Math.floor(c/g.cols);let best=-1,bd=1e9;for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++){const xx=cx+dx,yy=cy+dy;if(xx<0||yy<0||xx>=g.cols||yy>=g.rows)continue;const i=yy*g.cols+xx,d=dx*dx+dy*dy;if(d<bd&&want(i)){best=i;bd=d;}}return best;}
function travelPath(g,a,b,{sea=false,used=null,wander=.5}={}){
 const cost=new Float64Array(g.N).fill(Infinity),from=new Int32Array(g.N).fill(-1),done=new Uint8Array(g.N),heap=new FloodHeap(),bx=b%g.cols,by=Math.floor(b/g.cols),far=i=>Math.hypot(i%g.cols-bx,Math.floor(i/g.cols)-by)*(sea?.95:.45);
 cost[a]=0;heap.push({i:a,h:far(a)});
 while(heap.length){const i=heap.pop().i;if(done[i])continue;done[i]=1;if(i===b)break;const x=i%g.cols,y=Math.floor(i/g.cols);
  for(let k=0;k<8;k++){const dx=[1,-1,0,0,1,1,-1,-1][k],dy=[0,0,1,-1,1,-1,1,-1][k],xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=g.cols||yy>=g.rows)continue;const j=yy*g.cols+xx;if(done[j]||(sea?g.land[j]:!g.land[j])||dx&&dy&&(sea?g.land[y*g.cols+xx]||g.land[yy*g.cols+x]:!g.land[y*g.cols+xx]||!g.land[yy*g.cols+x]))continue;
   let w=1+(noiseValue(xx/10,yy/10,g.seed)-.5)*wander;if(sea)w+=(g.shore[j]<5?(5-g.shore[j])*.3:0)+Math.max(0,6-Math.min(xx,yy,g.cols-1-xx,g.rows-1-yy))*1.6;else{w+=g.rough[j]+(g.shore[j]<2.5?1.4:0);if(used?.[j])w*=.45;else if(g.river[j])w+=9;}
   const c=cost[i]+(dx&&dy?1.414:1)*w;if(c<cost[j]){cost[j]=c;from[j]=i;heap.push({i:j,h:c+far(j)});}}}
 if(!done[b])return null;const out=[];for(let i=b;i>=0;i=from[i])out.push(i);return out.reverse();
}
// Soft bends with both ends held still, never leaving the ground the path belongs to.
function travelCurve(g,points,{sea=false,rounds=sea?9:4,ok=null}={}){
 const good=ok||(p=>!!g.land[g.cell(...p)]!==sea);let p=points.map(q=>[...q]);for(let r=0;r<rounds;r++){const n=p.map(q=>[...q]);for(let i=1;i<p.length-1;i++){const q=[0,1].map(k=>p[i][k]*.4+(p[i-1][k]+p[i+1][k])*.3);if(good(q))n[i]=q;}p=n;}
 const out=[p[0]];let last=p[0];for(let i=1;i<p.length-1;i++)if(Math.hypot(p[i][0]-last[0],p[i][1]-last[1])>g.cw*2.6&&Math.hypot(p[i][0]-p.at(-1)[0],p[i][1]-p.at(-1)[1])>g.cw*1.6){out.push(p[i]);last=p[i];}out.push(p.at(-1));return out.map(q=>q.map(v=>Math.round(v*10)/10));
}
const nearestOnLine=(p,line)=>{let best=null;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1),q=[a[0]+dx*t,a[1]+dy*t],d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(!best||d<best.d)best={d,q,angle:Math.atan2(dy,dx)*180/Math.PI};}return best;};

// Which places are joined: neighbours with nobody closer in between, so the net has loops as well as branches.
function neighbourPairs(list){const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),out=[];for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const a=list[i],b=list[j],L=d(a,b);if(!list.some(c=>c!==a&&c!==b&&Math.max(d(a,c),d(b,c))<L*.94))out.push({a,b,L});}return out;}
function travelPairs(m,g,places=travelPlaces(m)){
 const at=new Map(places.map(o=>[o,travelNear(g,o.x,o.y,i=>g.land[i])])),groups=new Map(),pairs=[];for(const o of places){const c=at.get(o);if(c<0)continue;const k=g.mass[c];(groups.get(k)||groups.set(k,[]).get(k)).push(o);}
 for(const list of groups.values()){const major=list.filter(o=>travelRank(o)>=3),done=new Set(),add=(a,b,L,kind)=>{const key=[a.id,b.id].sort().join();if(!done.has(key)){done.add(key);pairs.push({a,b,L,kind});}};
  const tree=minimumSpanningEdges(major.map(o=>[o.x,o.y]));for(const e of tree)add(major[e.a],major[e.b],e.d,'main');for(const e of neighbourPairs(major))add(e.a,e.b,e.L,'side');
  for(const e of neighbourPairs(list))if(travelRank(e.a)<3||travelRank(e.b)<3)add(e.a,e.b,e.L,Math.min(travelRank(e.a),travelRank(e.b))<2?'track':'side');}
 const order={main:0,side:1,track:2};return{at,pairs:pairs.sort((a,b)=>order[a.kind]-order[b.kind]||a.L-b.L)};
}
function layRoads(m,g=travelGrid(m),pairs=null,laid=[]){
 const plan=travelPairs(m,g),k=m.kind==='world'?.82:1,t=mapTheme(m),used=new Uint8Array(g.N),lines=[],roads=[];pairs??=plan.pairs;for(const o of laid)if(!o.maritime){const p=sampleCurve(o.points);lines.push(p);for(const q of p)if(q[0]>0&&q[1]>0&&q[0]<m.width&&q[1]<m.height)used[g.cell(...q)]=1;}
 for(const {a,b,kind,id} of pairs){const from=plan.at.get(a)??travelNear(g,a.x,a.y,i=>g.land[i]),to=plan.at.get(b)??travelNear(g,b.x,b.y,i=>g.land[i]);if(from<0||to<0)continue;const path=travelPath(g,from,to,{used,wander:Number(m.generationSettings?.routeWander??40)/70});if(!path)continue;
  // Only the stretch nobody has built yet becomes a new road; it starts and ends on the roads already there.
  const runs=[];let run=null;path.forEach((c,i)=>{if(used[c]&&i>0&&i<path.length-1||i===0&&used[c]&&used[path[1]]){if(run){run.push(c);runs.push(run);run=null;}run=[c];if(used[path[i+1]])run=null;}else(run??=[]).push(c);});if(run)runs.push(run);
  for(const cells of runs){if(cells.length<4||cells.filter(c=>!used[c]).length<3)continue;const pts=cells.map(g.pos),head=cells[0]===from,tail=cells.at(-1)===to;if(head)pts[0]=[a.x,a.y];if(tail)pts[pts.length-1]=[b.x,b.y];
   let line=travelCurve(g,pts);if(!head||!tail)for(const end of [0,1]){if(end?tail:head)continue;const p=end?line.at(-1):line[0],hit=lines.map(l=>nearestOnLine(p,l)).sort((x,y)=>x.d-y.d)[0];if(hit&&hit.d<g.cw*4)line[end?line.length-1:0]=hit.q.map(v=>Math.round(v*10)/10);}
   const smooth=sampleCurve(line);lines.push(smooth);
   roads.push(generatedObject('route',{...(id?{id}:{}),points:line,smooth:true,travelRoad:kind,routeType:'road',generatedRoad:true,stroke:Math.round({main:5,side:2.6,track:1.9}[kind]*k*10)/10,color:t.route,linkFrom:a.id,linkTo:b.id,endFrom:head?a.id:'',endTo:tail?b.id:'',displayName:TRAVEL_NAMES[kind]+' · '+travelName(a)+' to '+travelName(b)}));}
  path.forEach(c=>used[c]=1);}
 return roads;
}
// One bridge wherever a road meets a river, turned to carry the road across.
function layBridges(m,roads,g){
 const rivers=g?.rivers||[...(m.terrain?.riverNetwork||[]).map(r=>sampleCurve(r.points)),...m.objects.filter(o=>o.kind==='river').map(o=>sampleCurve(o.points))],out=[],t=mapTheme(m);
 for(const road of roads){const p=sampleCurve(road.points);for(const r of rivers)for(let i=1;i<p.length;i++)for(let j=1;j<r.length;j++){const at=segmentIntersection(p[i-1],p[i],r[j-1],r[j]);if(!at||[...out,...m.objects.filter(o=>o.symbol==='bridge'||o.actsAs==='bridge')].some(o=>Math.hypot(o.x-at[0],o.y-at[1])<34)||m.objects.some(o=>travelRank(o)&&Math.hypot(o.x-at[0],o.y-at[1])<o.size*.45))continue;const a=p[Math.max(0,i-3)],b=p[Math.min(p.length-1,i+2)];out.push(generatedObject('symbol',{symbol:'bridge',x:at[0],y:at[1],size:road.travelRoad==='main'?22:17,rotation:Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI,color:t.ink,bridge:true,travelBridge:true,wayside:true,displayName:'Bridge · '+(road.displayName||'crossing').replace(/^\w+ · /,'')}));}}
 return out;
}
// Boats work the wide rivers: from a town on the bank, down the channel and out of the mouth to the nearest harbour.
function layRiverBoats(m,g,docks){
 const list=(m.terrain?.riverNetwork||[]).map(r=>({p:sampleCurve(r.points),a:r.width||1,b:r.endWidth||r.width||2})),out=[],need=m.kind==='world'?1.5:2.3,t=mapTheme(m),widthAt=(r,i)=>r.a+(r.b-r.a)*Math.pow(i/Math.max(1,r.p.length-1),.8);for(const o of m.objects)if(o.kind==='river'&&o.points?.length>1&&!o.hidden)list.push({p:sampleCurve(o.points),a:o.sourceWidth||1,b:o.endWidth||o.stroke||3});
 const wet=q=>q[0]>0&&q[1]>0&&q[0]<m.width&&q[1]<m.height&&!g.land[g.cell(...q)],served=[];
 for(const o of travelPlaces(m)){if(out.length>5||docks.some(d=>d.o===o))continue;let from=null;list.forEach(r=>r.p.forEach((q,i)=>{const d=Math.hypot(q[0]-o.x,q[1]-o.y);if(d<o.size*.75+8&&widthAt(r,i)>=need&&(!from||d<from.d))from={r,i,d};}));if(!from)continue;
  const line=[];let {r,i}=from,open=false;const seen=new Set();while(r&&!seen.has(r)&&!open){seen.add(r);for(;i<r.p.length;i++){line.push(r.p[i]);if(wet(r.p[i])&&line.length>3){open=true;break;}}if(open)break;const end=r.p.at(-1);let next=null;for(const q of list)if(!seen.has(q))q.p.forEach((c,k)=>{const d=Math.hypot(c[0]-end[0],c[1]-end[1]);if(d<9&&k<q.p.length-2&&(!next||d<next.d))next={q,k,d};});if(next){r=next.q;i=next.k;}else{const near=travelNear(g,...end,c=>!g.land[c],3);if(near>=0){line.push(g.pos(near));open=true;}break;}}
  const run=line.reduce((n,p,k)=>k?n+Math.hypot(p[0]-line[k-1][0],p[1]-line[k-1][1]):0,0);if(!open&&!out.length&&run<60||run<34)continue;const mouth=line.at(-1);let to=null;if(open&&!served.some(p=>Math.hypot(p[0]-mouth[0],p[1]-mouth[1])<30)){const at=travelNear(g,...mouth,c=>!g.land[c],4),port=docks.map(d=>({d,L:Math.hypot(g.pos(d.dock)[0]-mouth[0],g.pos(d.dock)[1]-mouth[1])})).filter(x=>x.L<m.width*.4).sort((a,b)=>a.L-b.L)[0],path=port&&at>=0&&travelPath(g,at,port.d.dock,{sea:true,wander:.35});if(path){to=port.d.o;const lane=travelCurve(g,path.map(g.pos),{sea:true});if(lane.length>2)out.push(generatedObject('route',{points:[mouth,...lane],smooth:true,seaLane:'ferry',maritime:true,routeType:'sea',stroke:1.8,color:t.route,linkTo:to.id,displayName:'River trade · '+travelName(o)+' to '+travelName(to)}));}served.push(mouth);}
  out.push(generatedObject('route',{points:simplifyStroke(line,.8),smooth:true,seaLane:'river',maritime:true,riverBoat:true,routeType:'sea',stroke:m.kind==='world'?1.1:1.5,color:t.route,linkFrom:o.id,displayName:'River boats · '+travelName(o)+(to?' to '+travelName(to):'')}));}
 return out;
}
// Lanes join the nearest harbours of different shores, then stay out where the water is open.
function laySeaLanes(m,g=travelGrid(m),old=null){
 const t=mapTheme(m),wet=i=>!g.land[i],docks=travelPlaces(m).filter(o=>travelRank(o)>=3).map(o=>{const home=travelNear(g,o.x,o.y,i=>g.land[i]),dock=travelNear(g,o.x,o.y,wet,8);return{o,dock,mass:home<0?-1:g.mass[home],port:o.symbol==='port'?0:1};}).filter(d=>d.dock>=0&&d.mass>=0),out=[],byMass=new Map();for(const d of docks)(byMass.get(d.mass)||byMass.set(d.mass,[]).get(d.mass)).push(d);
 const masses=[...byMass.values()],links=[];for(let i=0;i<masses.length;i++)for(let j=i+1;j<masses.length;j++){let best=null;for(const a of masses[i])for(const b of masses[j]){const d=Math.hypot(a.o.x-b.o.x,a.o.y-b.o.y)*(1+(a.port+b.port)*.35);if(!best||d<best.d)best={a,b,d,i,j};}links.push(best);}
 links.sort((a,b)=>a.d-b.d);const set=masses.map((_,i)=>i),find=i=>set[i]===i?i:find(set[i]),chosen=[],spare=[];for(const l of links)if(find(l.i)!==find(l.j)){set[find(l.i)]=find(l.j);chosen.push(l);}else spare.push(l);
 if(spare.length&&spare[0].d<m.width*.6)chosen.push(spare[0]);
 // The two busiest harbours also trade directly.
 const seat=docks.find(d=>d.o.symbol==='capital')||docks.find(d=>!d.port),far=seat&&docks.filter(d=>d.mass!==seat.mass&&!chosen.some(l=>l.a===d&&l.b===seat||l.b===d&&l.a===seat)).sort((a,b)=>a.port-b.port||Math.hypot(b.o.x-seat.o.x,b.o.y-seat.o.y)-Math.hypot(a.o.x-seat.o.x,a.o.y-seat.o.y))[0];if(far&&masses.length>2)chosen.push({a:seat,b:far});
 for(const {a,b} of chosen){const path=travelPath(g,a.dock,b.dock,{sea:true,wander:.35});if(!path)continue;const line=travelCurve(g,path.map(g.pos),{sea:true}),length=line.reduce((n,p,i)=>i?n+Math.hypot(p[0]-line[i-1][0],p[1]-line[i-1][1]):0,0),ferry=length<m.width*.14;out.push(generatedObject('route',{points:line,smooth:true,seaLane:ferry?'ferry':'lane',maritime:true,routeType:'sea',stroke:ferry?1.8:2.2,color:t.route,linkFrom:a.o.id,linkTo:b.o.id,displayName:(ferry?'Ferry':'Sea lane')+' · '+travelName(a.o)+' to '+travelName(b.o)}));}
 out.push(...layRiverBoats(m,g,docks));return out;
}

// Borders grow outward from the towns until they meet, so they settle along rivers and ridges and are shared exactly.
function growBorders(m,g,seeds){
 const owner=new Int16Array(g.N).fill(-1),cost=new Float64Array(g.N).fill(Infinity),heap=new FloodHeap();seeds.forEach((s,i)=>{const c=travelNear(g,s[0],s[1],k=>g.land[k]);if(c<0)return;cost[c]=0;owner[c]=i;heap.push({i:c,h:0});});
 while(heap.length){const q=heap.pop();if(q.h>cost[q.i])continue;const i=q.i,x=i%g.cols;for(const j of [x?i-1:-1,x+1<g.cols?i+1:-1,i-g.cols,i+g.cols]){if(j<0||j>=g.N)continue;const w=!g.land[j]?3.2+(g.land[i]?26:0):1+Math.min(6,g.rough[j]*.7)+(g.river[j]&&!g.river[i]?16:0)+(noiseValue((j%g.cols)/7,Math.floor(j/g.cols)/7,g.seed+9)-.5)*.9,c=cost[i]+w;if(c<cost[j]){cost[j]=c;owner[j]=owner[i];heap.push({i:j,h:c});}}}
 return owner;
}
function borderShapes(g,owner,count,W,H){
 const C=g.cols+1,at=(x,y)=>x<0||y<0||x>=g.cols||y>=g.rows?-2:owner[y*g.cols+x],P=new Map(),links=new Map(),join=(a,b)=>{(links.get(a)||links.set(a,new Set()).get(a)).add(b);(links.get(b)||links.set(b,new Set()).get(b)).add(a);},edges=Array.from({length:count},()=>new Map());
 const edge=(k,a,b)=>{if(k<0)return;const e=edges[k];(e.get(a)||e.set(a,[]).get(a)).push(b);};
 for(let y=0;y<=g.rows;y++)for(let x=0;x<=g.cols;x++){const v=y*C+x;if(x<g.cols&&at(x,y)!==at(x,y-1)){join(v,v+1);edge(at(x,y),v,v+1);edge(at(x,y-1),v+1,v);}if(y<g.rows&&at(x,y)!==at(x-1,y)){join(v,v+C);edge(at(x,y),v+C,v);edge(at(x-1,y),v,v+C);}}
 for(const v of links.keys())P.set(v,[(v%C)*g.cw,Math.floor(v/C)*g.ch]);const rim=v=>{const x=v%C,y=Math.floor(v/C);return!x||!y||x===g.cols||y===g.rows;},held=v=>links.get(v).size!==2||rim(v);
 for(let r=0;r<7;r++){const next=[];for(const [v,n] of links)if(!held(v)){const [a,b]=n,p=P.get(v),q=P.get(a),s=P.get(b);next.push([v,[p[0]*.4+(q[0]+s[0])*.3,p[1]*.4+(q[1]+s[1])*.3]]);}for(const [v,p] of next)P.set(v,p);}
 return edges.map(e=>{let best=null;while(e.size){const start=e.keys().next().value,loop=[];let v=start,prev=null;do{const outs=e.get(v);if(!outs)break;let pick=0;if(outs.length>1&&prev!==null){const dx=v%C-prev%C,dy=Math.floor(v/C)-Math.floor(prev/C),turn=n=>{const ex=n%C-v%C,ey=Math.floor(n/C)-Math.floor(v/C);return dx*ey-dy*ex;};pick=outs.map((n,i)=>[turn(n),i]).sort((a,b)=>b[0]-a[0])[0][1];}const n=outs.splice(pick,1)[0];if(!outs.length)e.delete(v);loop.push(v);prev=v;v=n;}while(v!==start);const area=Math.abs(loop.reduce((s,a,i)=>{const p=P.get(a),q=P.get(loop[(i+1)%loop.length]);return s+p[0]*q[1]-q[0]*p[1];},0));if(!best||area>best.area)best={area,loop};}
  return best?best.loop.filter(v=>held(v)&&links.get(v).size!==2||(v%C+Math.floor(v/C))%2===0||rim(v)&&((v%C===0||v%C===g.cols)&&(Math.floor(v/C)===0||Math.floor(v/C)===g.rows))).map(v=>P.get(v).map(n=>Math.round(clamp(n,0,Math.max(W,H))*10)/10)):[];});
}
const BORDER_INKS=['#5f8a78','#b0714a','#6b82a6','#9c6a8c','#8f9a4c','#b4934a','#5c8f9a','#a25d5d'];
function layBorders(m,s={},g=travelGrid(m)){
 const count=clamp(Math.round(s.territoryCount||5),2,12),places=travelPlaces(m).filter(o=>travelRank(o)>=3).sort((a,b)=>travelRank(b)-travelRank(a)),seeds=[],r=rng((s.seed||m.id)+'borders'),gap=(p,k)=>seeds.every(q=>Math.hypot(p[0]-q[0],p[1]-q[1])>Math.min(m.width,m.height)*k);
 const area=new Map();for(let i=0;i<g.N;i++)if(g.land[i])area.set(g.mass[i],(area.get(g.mass[i])||0)+1);
 for(const o of places)if(seeds.length<count&&gap([o.x,o.y],.17))seeds.push(Object.assign([o.x,o.y],{seat:o}));
 for(let k=.3;k>.1&&seeds.length<count;k-=.04)for(let n=0;n<400&&seeds.length<count;n++){const c=Math.floor(r()*g.N);if(g.land[c]&&g.shore[c]>5&&area.get(g.mass[c])>g.N*.012&&gap(g.pos(c),k))seeds.push(g.pos(c));}
 if(seeds.length<2)return[];const owner=growBorders(m,g,seeds),shapes=borderShapes(g,owner,seeds.length,m.width,m.height),names=generateWorldNames({kind:'territory',seed:(s.seed||m.id)+'territory-names',count:40}).map(n=>n.name).filter(n=>n.length<23).reduce((list,n)=>{const head=n.split(' of ')[0];return list.filter(x=>x.split(' of ')[0]===head).length<Math.ceil(count/3)?[...list,n]:list;},[]),factions=world.entries.filter(e=>e.type==='Faction'&&!m.objects.some(o=>o.territory&&o.entryId===e.id));
 // Neighbours never share a colour.
 const near=seeds.map(()=>new Set());for(let i=0;i<g.N;i++)for(const j of [i+1,i+g.cols])if(j<g.N&&owner[i]!==owner[j]&&owner[i]>=0&&owner[j]>=0){near[owner[i]].add(owner[j]);near[owner[j]].add(owner[i]);}const ink=[];seeds.forEach((_,i)=>{const start=(g.seed+i*3)%BORDER_INKS.length;ink[i]=BORDER_INKS.map((_,k)=>(start+k)%BORDER_INKS.length).find(k=>![...near[i]].some(n=>ink[n]===k))??start;});
 return seeds.map((seat,i)=>{if(shapes[i].length<4)return null;const lord=factions[i],name=lord?.name||names[i]||'Region '+(i+1);return generatedObject('region',{points:shapes[i],territory:true,atlasBorder:true,clipToLand:true,smooth:false,zoneKind:'political',color:BORDER_INKS[ink[i]],opacity:.13,stroke:1.8,label:name,labelSize:m.kind==='world'?19:23,labelPoint:[seat[0],seat[1]],seatId:seat.seat?.id||'',entryId:lord?.id||'',displayName:name,_cells:i,_owner:owner});}).filter(Boolean);
}
// Names go where there is room: over open land, clear of towns, other names and the edge of the paper.
function nameBoxes(m,skip){const out=[];for(const o of m.objects){if(o===skip||o.hidden)continue;if(o.kind==='symbol'||o.kind==='image'){const q=(o.size||20)*.5;if(!o.wayside)out.push([o.x-q,o.y-q,o.x+q,o.y+q,2]);if(o.label){const ls=o.labelSize||18,w=o.label.length*ls*.29+4,x=o.x+(o.labelDx||0),y=o.y+o.size*.95+(o.labelDy||0);out.push([x-w,y-ls,x+w,y+ls*.35,3]);}}else if(o.kind==='label'&&o.label){const w=o.label.length*(o.size*.36+(o.letterSpacing||0)/2);out.push([o.x-w,o.y-o.size,o.x+w,o.y+o.size*.3,3]);}else if(o.maritime||o.travelRoad==='main'){if(o.points&&!skip){for(const [i,p] of sampleCurve(o.points).entries())if(i%4===0)out.push([p[0]-3,p[1]-3,p[0]+3,p[1]+3,.25]);}}else if(o.territory&&(o.placed||!o._owner)&&o.label&&o.labelPoint){const ls=o.labelSize,w=o.label.length*ls*.36;out.push([o.labelPoint[0]-w,o.labelPoint[1]-ls,o.labelPoint[0]+w,o.labelPoint[1]+ls*.4,3]);}}if(m.compass)out.push([m.width-150,m.height-165,m.width-30,m.height-30,3]);return out;}
function placeName(m,g,fits,text,size,from,spread=.36){const w=text.length*size*spread,h=size,boxes=nameBoxes(m);let best=null;for(let y=2;y<g.rows-1;y+=2)for(let x=2;x<g.cols-1;x+=2){if(!fits(y*g.cols+x))continue;const p=[(x+.5)*g.cw,(y+.5)*g.ch];if(p[0]-w<36||p[0]+w>m.width-36||p[1]-h<36||p[1]>m.height-36)continue;let miss=0,n=0,rough=0;for(let k=-1;k<=1.01;k+=.2){const c=g.cell(p[0]+w*k,p[1]-h*.35);n++;if(!fits(c))miss++;rough+=Math.min(3,g.rough[c]);}let hit=0;for(const b of boxes)if(p[0]-w<b[2]+4&&p[0]+w>b[0]-4&&p[1]-h<b[3]+3&&p[1]+h*.35>b[1]-3)hit+=b[4];const score=miss*3+hit*7+rough*.14+Math.hypot(p[0]-from[0],p[1]-from[1])/m.width*3;if(!best||score<best.score)best={score,p,miss,hit};}return best;}
function nameBorders(m,g,list){
 for(const o of list){const i=o._cells,own=o._owner,fits=c=>own[c]===i&&g.land[c];let sx=0,sy=0,n=0;for(let c=0;c<g.N;c++)if(fits(c)){const p=g.pos(c);sx+=p[0];sy+=p[1];n++;}const mid=n?[sx/n,sy/n]:o.labelPoint;let best=null;for(const k of [1.2,1,.86,.74,.64]){const size=Math.round(o.labelSize*k),b=placeName(m,g,fits,o.label,size,mid);if(b&&(!best||b.score<best.score-1.5))best={...b,size};if(best&&!best.miss&&!best.hit)break;}if(best&&best.hit<4&&best.miss<6){o.labelPoint=best.p;o.labelSize=best.size;}else{o.labelSize=Math.round(o.labelSize*.6);o.labelPoint=best?.p||mid;}o.placed=true;}
 for(const o of list){delete o._cells;delete o._owner;delete o.placed;}
}

// Smaller places fill the country between the towns, and give the roads somewhere to go.
function settleCountry(m,g,s){
 const r=rng((s.seed||m.id)+'villages'),towns=travelPlaces(m);if(towns.length<(m.closer?1:2))return[];let ground=0;for(let i=0;i<g.N;i++)ground+=g.land[i];const want=clamp(Math.round(ground/g.N*(m.kind==='world'?16:11)),1,14),out=[],names=[],taken=new Set(m.objects.map(o=>o.label).filter(Boolean)),voice=(MAP_STYLE_VOICES[m.mapStyle]||['common'])[0];
 for(const n of generateWorldNames({culture:voice,kind:'city',count:40,seed:s.seed+'|villages'}).map(n=>n.name))if(!taken.has(n)&&n.length<11)names.push(n);
 const words=m.objects.filter(o=>o.kind==='label'&&o.label).map(o=>{const w=o.label.length*(o.size*.36+(o.letterSpacing||0)/2)+18;return[o.x-w,o.y-o.size-22,o.x+w,o.y+34];}),apart=m.kind==='world'?105:150;
 const wide=m.kind==='world'?1.5:2.3,bigWater=(m.terrain?.riverNetwork||[]).filter(q=>(q.endWidth||0)>=wide).flatMap(q=>sampleCurve(q.points).filter((_,i,l)=>i>l.length*.3&&i%5===0));
 for(let n=0;n<want;n++){let best=null;for(let k=0;k<260;k++){const c=Math.floor(r()*g.N);if(!g.land[c]||g.rough[c]>1||g.shore[c]<3)continue;const p=g.pos(c);if(p[0]<60||p[1]<60||p[0]>m.width-60||p[1]>m.height-70||words.some(b=>p[0]>b[0]&&p[0]<b[2]&&p[1]>b[1]&&p[1]<b[3]))continue;const d=Math.min(...[...towns,...out].map(o=>Math.hypot(o.x-p[0],o.y-p[1])));if(d<apart)continue;let water=0;const x=c%g.cols;for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const q=c+dy*g.cols+dx;if(q>=0&&q<g.N&&x+dx>=0&&x+dx<g.cols&&(g.river[q]))water=1;}for(const q of bigWater){const d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<26)water=Math.max(water,2.1-d/40);}const score=-Math.abs(d-apart*1.35)/apart+water*.7+r()*.4;if(!best||score>best.score)best={score,p};}
  if(!best||!names[n])break;out.push(generatedObject('symbol',{symbol:'village',x:best.p[0],y:best.p[1],size:m.kind==='world'?25:31,label:names[n],displayName:names[n],labelSize:m.kind==='world'?13:15,labelBacking:'halo',color:mapTheme(m).ink,variant:Math.floor(r()*4),countryPlace:true}));}
 return out;
}
const ROAD_WORDS=['Amber','Salt','Old Kings\u2019','Wool','Silver','Pilgrims\u2019','Long','Copper','Tin','Spice','Queen\u2019s','Drovers\u2019'],LANE_WORDS=['Spice','Whalers\u2019','Silk','Salt','Merchants\u2019','Lantern','Timber','Pearl'];
function nameTravel(m,g,s){
 const r=rng((s.seed||m.id)+'road names'),length=o=>sampleCurve(o.points).reduce((n,p,i,a)=>i?n+Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1]):0,0),pick=(words,tail)=>'The '+words[Math.floor(r()*words.length)]+' '+tail[Math.floor(r()*tail.length)];
 for(const [list,words,tail,room] of [[m.objects.filter(o=>o.travelRoad==='main'),ROAD_WORDS,['Road','Way'],170],[m.objects.filter(o=>o.seaLane==='lane'),LANE_WORDS,['Run','Passage','Crossing'],210]])for(const o of list.map(o=>[length(o),o]).filter(x=>x[0]>room).sort((a,b)=>b[0]-a[0]).slice(0,m.kind==='world'?2:1).map(x=>x[1])){const name=pick(words,tail),spot=alongSpot(m,o,name,13);if(!spot)continue;o.label=name;o.labelSize=13;o.nameAlong=spot;o.displayName=name+' · '+o.displayName.replace(/^.*? · /,'');}
}
// The straightest clear stretch of a line that is long enough to carry its name.
function alongSpot(m,o,text,size){const p=sampleCurve(o.points),need=text.length*size*.6+16,boxes=nameBoxes(m,o),D=[0];for(let i=1;i<p.length;i++)D.push(D[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));const L=D.at(-1);let best=null;for(let from=L*.06;from+need<L*.94;from+=12){const pts=p.filter((_,i)=>D[i]>=from&&D[i]<=from+need);if(pts.length<3)continue;const chord=Math.hypot(pts.at(-1)[0]-pts[0][0],pts.at(-1)[1]-pts[0][1]),hit=pts.reduce((n,q)=>n+(boxes.some(b=>q[0]>b[0]-8&&q[0]<b[2]+8&&q[1]>b[1]-8&&q[1]<b[3]+10)?1:0),0),score=(1-chord/need)*30+hit*4;if(!best||score<best.score)best={score,at:(from+need/2)/L,hit};}return best&&best.hit<2&&best.score<9?Math.round(best.at*1000)/1000:0;}
// Woods and peaks are not drawn on top of a road; the road runs through a gap.
function clearRoadside(m,roads){if(!m.terrain?.decor)return;const lines=roads.filter(o=>o.travelRoad!=='track').map(o=>sampleCurve(o.points).filter((_,i)=>i%2===0));m.terrain.decor=m.terrain.decor.filter(d=>{const R=(d.size||16)*(d.kind==='forest'?.95:.7);return!lines.some(l=>l.some(p=>Math.abs(p[0]-d.x)<R&&p[1]>d.y-R*1.05&&p[1]<d.y+R*.75));});}

// Small seaside marks and bridges make room for a town's name instead of standing on it.
function clearNames(m){const towns=m.objects.filter(o=>o.kind==='symbol'&&o.label&&travelRank(o));for(const o of towns){const ls=o.labelSize||18,w=o.label.length*ls*.29+4,x=o.x+(o.labelDx||0),y=o.y+o.size*.95+(o.labelDy||0),on=q=>q!==o&&Math.abs(q.x-x)<w+q.size*.45&&q.y>y-ls-q.size*.4&&q.y<y+ls*.35+q.size*.45;if(m.objects.some(q=>q.travelBridge&&on(q))&&o.y-o.size*.75>50)o.labelDy=(o.labelDy||0)-o.size*1.72;m.objects=m.objects.filter(q=>!(q.autoGenerated&&!q.locked&&!q.label&&q.kind==='symbol'&&!q.travelBridge&&q.size<34&&on(q)));}}
function weaveTravel(m,s){
 const own=o=>o.autoGenerated&&!o.locked;m.objects=m.objects.filter(o=>!own(o)||!(o.generatedRoad||o.maritime&&/^(Sea journey|Sea lane|Ferry|River)/.test(o.displayName||'')||o.bridge||o.symbol==='bridge'||o.countryPlace||o.territory));
 let g=travelGrid(m);if(s.villages!==false&&Number(s.settlements??5)>0){m.objects.push(...settleCountry(m,g,s));openGroundAround(m);g=travelGrid(m);}
 const realmsNew=s.landTerritories?layBorders(m,s,g):[];m.objects.push(...realmsNew);
 if(s.roads!==false){const roads=layRoads(m,g);clearRoadside(m,roads);m.objects.push(...roads,...layBridges(m,roads,g));}
 if(s.seaJourneys!==false)m.objects.push(...laySeaLanes(m,g));
 if(realmsNew.length)nameBorders(m,g,realmsNew);clearNames(m);
 // A highway that leaves one realm for another passes a border post.
 const realms=m.objects.filter(o=>o.atlasBorder);let posts=0;for(const o of m.objects.filter(o=>o.travelRoad==='main')){const p=sampleCurve(o.points);let last=null;for(let i=0;i<p.length&&posts<5;i++){const now=realms.find(q=>pointInPolygon(...p[i],q.points))||last;if(last&&now!==last&&!m.objects.some(q=>['symbol','image'].includes(q.kind)&&Math.hypot(q.x-p[i][0],q.y-p[i][1])<q.size*.5+26)){posts++;m.objects.push(generatedObject('symbol',{symbol:'fort',x:p[i][0]+9,y:p[i][1]-9,size:m.kind==='world'?19:24,color:mapTheme(m).ink,wayside:true,displayName:'Border post · '+last.label+' and '+now.label}));}last=now;}}
 if(s.placeNames!==false)nameTravel(m,g,s);m.travelNet=true;
}
let travelInstalling=0;const loneTerritories=generateLandTerritories;generateLandTerritories=function(m,s){if(travelInstalling)return;const g=travelGrid(m),list=layBorders(m,s,g);nameBorders(m,g,list);m.objects.push(...list);};
const travelInstallBase=installGeneratedMap;installGeneratedMap=function(m,s){
 const dialog=$('#dialog')?.open;if(dialog&&$('#travelVillages'))s={...s,villages:$('#travelVillages').checked};if(dialog&&$('#workshopSeaJourneys'))s={...s,seaJourneys:$('#workshopSeaJourneys').checked,seaLanes:$('#workshopSeaJourneys').checked};if(dialog&&$('#landTerritories'))s={...s,landTerritories:$('#landTerritories').checked,territoryCount:+$('#landTerritoryCount').value||5};
 travelInstalling++;let out;try{out=travelInstallBase(m,s);}finally{travelInstalling--;}
 const target=dialog?currentMap():m;if(['world','region'].includes(target?.kind)&&!s.blankCanvas){const now={...s,...target.generationSettings,villages:s.villages,seaJourneys:s.seaLanes??s.seaJourneys,landTerritories:s.landTerritories,territoryCount:s.territoryCount};try{weaveTravel(target,now);}catch(e){console.error(e);}}
 return out;
};
const travelDialogBase=generationDialogSmart;generationDialogSmart=function(){travelDialogBase();const sea=$('#workshopSeaJourneys');if(!sea)return;const label=sea.closest('label');sea.checked=currentMap().generationSettings?.seaLanes!==false;label.lastChild.textContent='Sea lanes and ferries between shores';label.insertAdjacentHTML('beforebegin',`<label class="check"><input id="travelVillages" type="checkbox" ${currentMap().generationSettings?.villages===false?'':'checked'}>Villages between the towns</label>`);generationOpeningValues=generationFormValues();};

// Drawing: highways have edges, tracks are dotted, and where roads meet their edges open into each other.
const travelArtBase=objectSVG;objectSVG=function(o,m,exporting=false){
 if(!o.travelRoad&&!o.seaLane&&!o.atlasBorder)return travelArtBase(o,m,exporting);if(!objectVisible(o,m)||!activeAt(o,mapYear??worldYear)||!exporting&&!mapShow[o.layer])return '';
 const t=mapTheme(m),plan=cartoStyleKey(m)==='plan',labels=exporting||mapShow.labels,wrap=art=>exporting?art:`<g data-fast-object="${o.id}">${art}</g>`;
 if(o.atlasBorder){
  const show=o.regionPresentation||m.regionPresentation||(o.regionFill===false||m.regionFill===false?'borders':'filled');if(show==='hidden'||m.zoneVisibility?.[o.zoneKind]===false)return '';
  const fill=show==='filled'&&o.regionFill!==false&&m.regionFill!==false,line=show!=='labels'&&o.regionBorder!==false&&m.regionBorder!==false,named=o.regionLabels!==false&&m.regionLabels!==false,d=linePath(o.points,true),land='realm-land-'+m.id+'-'+o.id,own='realm-own-'+m.id+'-'+o.id,lands=o.clipToLand?cartoLands(m):[],coast=lands.map(p=>linePath(p,true)).join(''),k=o.stroke||1.8,b=objectBounds(o),dark=mixInk(o.color,t.ink,.45);
  let art=`<defs><clipPath id="${land}">${coast?`<path d="${coast}"/>`:`<rect width="${m.width}" height="${m.height}"/>`}</clipPath><clipPath id="${own}"><path d="${d}"/></clipPath></defs><g clip-path="url(#${land})"><path data-object="${o.id}" d="${d}" fill="${fill?o.color:'none'}" fill-opacity="${o.opacity??.13}"/><g clip-path="url(#${own})" fill="none" stroke="${o.color}" stroke-linejoin="round" pointer-events="none">${fill?[[30,.1],[17,.16],[8,.24]].map(([w,a])=>`<path d="${d}${coast}" stroke-width="${w*k/1.8}" opacity="${a}"/>`).join(''):''}</g>${line?`<path d="${d}" fill="none" stroke="${dark}" stroke-width="${k}" stroke-dasharray="${k*5} ${k*2} ${k*.9} ${k*2}" stroke-linejoin="round" pointer-events="none"/>`:''}</g>`;
  if(named&&labels)art+=cartoText({...o,customColor:true,color:dark,labelBacking:o.labelBacking||'halo',letterSpacing:o.letterSpacing??1.6},m,...(o.labelPoint||[b.x+b.w/2,b.y+b.h/2]),exporting);return wrap(art);
 }
 const smooth=o.smooth===false?o.points:sampleCurve(o.points),d=linePath(smooth),w=o.stroke||2.4,ink=o.color||t.route,line=(c,width,extra='',path=d)=>`<path d="${path}" fill="none" stroke="${c}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;let art=`<path data-object="${o.id}" d="${d}" fill="none" stroke="#000" stroke-opacity="0" stroke-width="${w+10}"/>`;
 // On land: a double line for roads, short dashes for tracks. On water: blue ink, dotted lanes, stitched ferries, pale boat routes on rivers.
 if(o.seaLane){const blue=o.customColor?ink:mixInk(t.sea,cartoStyleKey(m)==='monochrome'?t.ink:'#173f63',.72);if(o.seaLane==='river')art+=line(mixInk(t.sea,'#173f63',.55),w+.6,`stroke-dasharray=".1 ${w*3.4}"`);else if(o.seaLane==='ferry')art+=line(blue,w*.85,`stroke-dasharray="4.500 6" opacity=".9"`);else art+=line(blue,w*1.25,`stroke-dasharray=".1 ${w*3.3}" opacity=".95"`);}
 else if(o.travelRoad==='main'){const mains=m.objects.filter(q=>q.travelRoad==='main'&&objectVisible(q,m)&&q.points),first=mains[0]===o;if(first||!mains.length)art=mains.map(q=>line(q.color||ink,(q.stroke||5)+.2,'',linePath(sampleCurve(q.points)))).join('')+art;art+=line(m.materialSources?.path?`url(#material-path-${m.id})`:plan?t.land:mixInk(t.land,'#fff6dc',.45),Math.max(1.4,w-2.4));}
 else if(o.travelRoad==='side')art+=line(ink,w+1.3)+line(m.materialSources?.path?`url(#material-path-${m.id})`:plan?t.land:mixInk(t.land,'#fff6dc',.35),Math.max(1.1,w-.7));
 else art+=line(t.land,w+1.6,'opacity=".4"')+line(ink,w*.85,`stroke-dasharray="${w*2.2} ${w*2.1}"`);
 if(o.label&&labels&&o.nameAlong){const D=[0];for(let i=1;i<smooth.length;i++)D.push(D[i-1]+Math.hypot(smooth[i][0]-smooth[i-1][0],smooth[i][1]-smooth[i-1][1]));const L=D.at(-1),size=o.labelSize||13,half=o.label.length*size*.4+20,mid=o.nameAlong*L;let run=smooth.filter((_,i)=>D[i]>mid-half&&D[i]<mid+half);if(run.length>2){if(run.at(-1)[0]<run[0][0])run=run.reverse();for(let k=0;k<5;k++)run=run.map((p,i)=>i&&i<run.length-1?[(run[i-1][0]+p[0]*2+run[i+1][0])/4,(run[i-1][1]+p[1]*2+run[i+1][1])/4]:p);const font=MAP_FONTS[m.labelFont]||MAP_PACKS[m.mapStyle].font,id='along-'+o.id+(exporting?'-x':'');art+=`<defs><path id="${id}" d="${linePath(run)}"/></defs><text data-object="${o.id}" dy="${-w*.5-4}" fill="${o.seaLane?mixInk(t.sea,'#173044',.85):t.ink}" font-family="${font}" font-size="${size}" font-style="italic" letter-spacing=".8" paint-order="stroke" stroke="${o.seaLane?t.sea:t.land}" stroke-width="3.4" stroke-opacity=".9" stroke-linejoin="round"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(o.label)}</textPath></text>`;}}
 return wrap(art);
};

// Moving a town carries the ends of its roads; letting go lays the net again so every junction still meets.
const travelLinkedBase=updateLinkedRoutes;updateLinkedRoutes=function(m,reroute=false){
 const net=m.objects.filter(o=>(o.travelRoad||o.seaLane)&&o.points?.length>1),snapped=m.objects.filter(o=>(o.snapFrom||o.snapTo)&&o.points?.length>1);if(!net.length&&!snapped.length)return travelLinkedBase(m,reroute);const by=new Map(m.objects.map(o=>[o.id,o])),hold=net.map(o=>[o,o.linkTo]);
 for(const [o] of hold)o.linkTo='';try{travelLinkedBase(m,reroute);}finally{for(const [o,to] of hold)o.linkTo=to;}
 for(const o of snapped){const a=by.get(o.snapFrom),b=by.get(o.snapTo);if(a)o.points[0]=[a.x,a.y];if(b)o.points[o.points.length-1]=[b.x,b.y];}
 for(const o of net)if(o.travelRoad){const a=by.get(o.endFrom),b=by.get(o.endTo);if(a)o.points[0]=[a.x,a.y];if(b)o.points[o.points.length-1]=[b.x,b.y];}
 if(!reroute)return;const spots=JSON.stringify(net.flatMap(o=>[o.linkFrom,o.linkTo]).map(id=>by.get(id)).map(o=>o&&[Math.round(o.x),Math.round(o.y)]));if(m.travelSpots===spots)return;const first=!m.travelSpots;m.travelSpots=spots;if(first&&!chosenObjects(m).some(o=>net.some(r=>r.linkFrom===o.id||r.linkTo===o.id)))return;relayTravel(m);
};
function relayTravel(m){
 const free=o=>!o.locked&&!o.manualRoute,by=new Map(m.objects.map(o=>[o.id,o])),old=m.objects.filter(o=>o.travelRoad&&free(o)),lanes=m.objects.filter(o=>o.seaLane&&free(o)),g=travelGrid(m),pairs=[],seen=new Set();
 for(const o of old){const key=o.linkFrom+o.linkTo,a=by.get(o.linkFrom),b=by.get(o.linkTo);if(!a||!b||seen.has(key))continue;seen.add(key);pairs.push({a,b,kind:o.travelRoad,id:o.id});}
 if(pairs.length){const fresh=layRoads(m,g,pairs),was=new Map(old.map(o=>[o.linkFrom+o.linkTo,o])),given=new Set();for(const o of fresh){const p=was.get(o.linkFrom+o.linkTo),key=o.linkFrom+o.linkTo;if(given.has(key)){o.id=uid();continue;}given.add(key);if(p)for(const k of ['color','customColor','stroke','label','labelSize','nameAlong','displayName','entryId','autoGenerated','motion'])if(p[k]!==undefined)o[k]=p[k];}const at=Math.max(0,m.objects.findIndex(o=>o===old[0]));m.objects=m.objects.filter(o=>!old.includes(o)&&!o.travelBridge);m.objects.splice(Math.min(at,m.objects.length),0,...fresh);m.objects.push(...layBridges(m,fresh,g));}
 for(const o of lanes){const a=by.get(o.linkFrom),b=by.get(o.linkTo);if(!a||!b)continue;const wet=i=>!g.land[i],p=travelNear(g,a.x,a.y,wet,12),q=travelNear(g,b.x,b.y,wet,12),path=p>=0&&q>=0?travelPath(g,p,q,{sea:true,wander:.35}):null;o.routeInvalid=!path;if(path)o.points=travelCurve(g,path.map(g.pos),{sea:true});}
}
// A road drawn by hand takes hold of the town or road it ends beside, and gets its bridges.
const travelCommitBase=cartoCommitPath;cartoCommitPath=function(points,tool=mapTool){
 const m=currentMap(),others=tool==='route'?m.objects.filter(o=>o.kind==='route'&&!o.wall&&!o.maritime&&o.points?.length>1):[],o=travelCommitBase(points,tool);if(!o||tool!=='route'||!['world','region','city'].includes(m.kind))return o;
 for(const end of [0,1]){const p=end?o.points.at(-1):o.points[0],place=travelPlaces(m).map(q=>({q,d:Math.hypot(q.x-p[0],q.y-p[1])})).filter(x=>x.d<Math.max(18,x.q.size*.7)).sort((a,b)=>a.d-b.d)[0]?.q;if(place){o[end?'snapTo':'snapFrom']=place.id;o.points[end?o.points.length-1:0]=[place.x,place.y];continue;}const hit=others.map(q=>nearestOnLine(p,q.smooth===false?q.points:sampleCurve(q.points))).sort((a,b)=>a.d-b.d)[0];if(hit&&hit.d<14)o.points[end?o.points.length-1:0]=hit.q;}
 if(m.kind!=='city')m.objects.push(...layBridges(m,[o]));return o;
};
const ACTS_AS={'':'Decoration only',place:'A place · roads lead here',mountain:'High ground · roads go round',forest:'Woodland · roads thin out',bridge:'A bridge · carries roads over water'};
const travelEnhanceBase=enhanceMapView;enhanceMapView=function(){travelEnhanceBase();if(view!=='maps'||mapInteractionMode!=='edit'||mapInspectorTab!=='arrange')return;const m=currentMap(),box=$('#mapInspector'),o=m?.objects.find(o=>o.id===mapSelection);if(!box||!m||!['world','region'].includes(m.kind))return;
 if(o&&['image','symbol'].includes(o.kind)&&(o.kind==='image'||o.artAssetId||o.customAssetId||o.actsAs))box.insertAdjacentHTML('beforeend',`<section class="carto-detail"><h3>What it stands for</h3>${field('Treat this picture as',`<select id="travelActs">${Object.entries(ACTS_AS).map(([k,v])=>`<option value="${k}" ${(o.actsAs||'')===k?'selected':''}>${v}</option>`).join('')}</select>`)}<p class="map-tip">Roads, borders and sea lanes follow this, so your own artwork behaves like the built-in stamps.</p></section>`);
 box.insertAdjacentHTML('beforeend',`<details class="travel-desk" ${window.travelDeskOpen?'open':''}><summary>Roads, sea lanes and borders</summary><p class="map-tip">Laid between the places on this map. They follow the ground: round the peaks, over rivers by bridge, and clear of the rocks at sea. Lines you drew yourself stay.</p><div class="travel-buttons"><button data-action="travel-roads">Join places with roads</button><button data-action="travel-lanes">Add sea lanes</button><button data-action="travel-borders">Draw borders</button></div>${field('Realms',`<input id="travelRealms" type="number" min="2" max="12" value="${m.generationSettings?.territoryCount||5}">`)}</details>`);
 $('.travel-desk').ontoggle=e=>window.travelDeskOpen=e.target.open;};
document.addEventListener('change',e=>{if(e.target.id==='travelActs'){const value=e.target.value;mutate(()=>{const o=currentMap().objects.find(o=>o.id===mapSelection);if(o){if(value)o.actsAs=value;else delete o.actsAs;}});render();}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-action^="travel-"]');if(!b)return;const a=b.dataset.action,m=currentMap(),count=+($('#travelRealms')?.value||5);let made=0;
 mutate(()=>{const g=travelGrid(m);if(a==='travel-roads'){m.objects=m.objects.filter(o=>!(o.generatedRoad||o.travelBridge)||o.locked||o.manualRoute);const roads=layRoads(m,g);made=roads.length;m.objects.push(...roads,...layBridges(m,roads,g));}
  if(a==='travel-lanes'){m.objects=m.objects.filter(o=>!o.seaLane||o.locked||o.manualRoute);const lanes=laySeaLanes(m,g);made=lanes.length;m.objects.push(...lanes);}
  if(a==='travel-borders'){m.objects=m.objects.filter(o=>!o.atlasBorder||o.locked);const list=layBorders(m,{seed:m.generationSettings?.seed||m.id,territoryCount:count},g);nameBorders(m,g,list);made=list.length;m.objects.splice(Math.max(0,m.objects.findIndex(o=>o.layer!=='terrain')),0,...list);}});
 render();toast(made?{'travel-roads':`${made} roads laid.`,'travel-lanes':`${made} sea lanes added.`,'travel-borders':`${made} realms drawn. Double-click a name to change it.`}[a]:{'travel-roads':'Place at least two towns on the same land first.','travel-lanes':'Sea lanes need towns on two different shores.','travel-borders':'There is not enough land here to divide.'}[a]);});
Object.assign(window.JagoWorld,{objectSVG,installGeneratedMap,updateLinkedRoutes,cartoCommitPath,enhanceMapView,generationDialogSmart,generateLandTerritories,travelGrid,layRoads,laySeaLanes,layBorders,relayTravel});
