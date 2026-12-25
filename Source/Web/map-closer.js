/* SPDX-License-Identifier: MIT · Closer views that are the same place, seen from nearer */
'use strict';
// A closer view is cut from the wider map: the same shore, rivers, woods, roads, borders and names, drawn larger and
// with more detail. Towns face the water they stand on, and buildings keep the outline they have in the street.
let closerJob=null;
const closerHash=(x,y,seed)=>{const v=Math.sin(x*12.9898+y*78.233+seed*.137)*43758.5453;return v-Math.floor(v);};
// Every edge gains the same bends whichever side it is read from, so a shore and the border along it stay together.
function roughen(points,{closed=false,rounds=3,amount=.13,seed=1,shortest=1.2}={}){
 let p=points.map(q=>[...q]);for(let k=0;k<rounds;k++){const out=[];p.forEach((a,i)=>{out.push(a);const b=p[i+1]||(closed?p[0]:null);if(!b)return;const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<shortest)return;const [c,d]=a[0]<b[0]||a[0]===b[0]&&a[1]<b[1]?[a,b]:[b,a],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,j=(closerHash(Math.round(x*8),Math.round(y*8),seed)-.5)*2*amount*Math.min(L,40);out.push([x-(d[1]-c[1])/L*j,y+(d[0]-c[0])/L*j]);});p=out;}return p;
}
function clipPolygon(poly,x0,y0,x1,y1){
 let out=poly;for(const [axis,at,side] of [[0,x0,1],[0,x1,-1],[1,y0,1],[1,y1,-1]]){const list=out;out=[];const inside=p=>(p[axis]-at)*side>=0;list.forEach((a,i)=>{const b=list[(i+1)%list.length],cross=()=>{const t=(at-a[axis])/(b[axis]-a[axis]);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];};if(inside(a)){out.push(a);if(!inside(b))out.push(cross());}else if(inside(b))out.push(cross());});if(out.length<3)return[];}return out;
}
// The stretches of a line that cross the window, each cut exactly at its edge.
function clipLine(points,x0,y0,x1,y1){
 const runs=[];let run=null;const inside=p=>p[0]>=x0&&p[0]<=x1&&p[1]>=y0&&p[1]<=y1,edge=(a,b)=>{let lo=0,hi=1;for(let i=0;i<18;i++){const t=(lo+hi)/2;if(inside([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]))lo=t;else hi=t;}return[a[0]+(b[0]-a[0])*lo,a[1]+(b[1]-a[1])*lo];};
 points.forEach((p,i)=>{const prev=points[i-1];if(inside(p)){if(!run){run={points:[],head:!prev,tail:false};if(prev)run.points.push(edge(p,prev));runs.push(run);}run.points.push([...p]);if(i===points.length-1)run.tail=true;}else if(run){run.points.push(edge(prev,p));run=null;}});return runs.filter(r=>r.points.length>1);
}
function closerWindow(parent,at,m,span){const w=parent.width*span,h=w*m.height/m.width;return{x:clamp(at[0]-w/2,0,Math.max(0,parent.width-w)),y:clamp(at[1]-h/2,0,Math.max(0,parent.height-h)),w,h};}
const placePoint=o=>o.points?.length?(b=>[b.x+b.w/2,b.y+b.h/2])(objectBounds(o)):[o.x,o.y];
const gridAt=(g,list,u,v)=>{const x=clamp(u*g.cols-.5,0,g.cols-1.001),y=clamp(v*g.rows-.5,0,g.rows-1.001),i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,at=(p,q)=>Number(list[Math.min(q,g.rows-1)*g.cols+Math.min(p,g.cols-1)])||0;return(at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;};
const landInk=o=>o.kind==='symbol'&&['mountain','volcano','hills','hill','forest','pine','oak','jungle','swamp','dune'].includes(o.symbol)||['mountain','forest'].includes(o.actsAs);

function closerTerrain(job,m,s){
 const {parent,window:w}=job,k=m.width/w.w,to=p=>[(p[0]-w.x)*k,(p[1]-w.y)*k],pad=w.w*.1,box=[w.x-pad,w.y-pad,w.x+w.w+pad,w.y+w.h+pad],seed=seedNumber(parent.id+'shore')%997,pg=parent.grid||parent.terrain?.grid,r=rng(m.id+'closer'+(s.seed||''));
 const lands=cartoLands(parent).map(p=>clipPolygon(p,...box)).filter(p=>p.length>2).map(p=>roughen(p,{closed:true,seed,shortest:3/k}).map(to));
 const cols=120,rows=clamp(Math.round(cols*m.height/m.width),30,160),N=cols*rows,land=new Array(N).fill(0),height=new Array(N),moisture=new Array(N),temperature=new Array(N),biome=new Array(N),sn=seedNumber(m.id);
 for(const poly of lands)for(let y=0;y<rows;y++){const py=(y+.5)*m.height/rows,xs=[];poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length];if((a[1]>py)!==(b[1]>py))xs.push(a[0]+(py-a[1])/(b[1]-a[1])*(b[0]-a[0]));});xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)for(let x=Math.max(0,Math.ceil(xs[i]/m.width*cols-.5));x<cols&&(x+.5)*m.width/cols<xs[i+1];x++)land[y*cols+x]=1;}
 for(let i=0;i<N;i++){const u=(w.x+(i%cols+.5)/cols*w.w)/parent.width,v=(w.y+(Math.floor(i/cols)+.5)/rows*w.h)/parent.height,x=i%cols/cols,y=Math.floor(i/cols)/rows;height[i]=clamp((pg?gridAt(pg,pg.height,u,v):.35)+(fractalNoise(x*7,y*7,sn)-.5)*.2,.02,.98);moisture[i]=pg?.moisture?gridAt(pg,pg.moisture,u,v):.5;temperature[i]=pg?.temperature?gridAt(pg,pg.temperature,u,v):.6;const was=pg?.biome?.[Math.min(pg.rows-1,Math.floor(v*pg.rows))*pg.cols+Math.min(pg.cols-1,Math.floor(u*pg.cols))];biome[i]=!land[i]?'water':was&&was!=='water'?was:height[i]>.7?'alpine':moisture[i]>.5?'woodland':'grassland';}
 const flow=drainageGrid(height.map((h,i)=>land[i]?h:0),land,cols,rows),grid={cols,rows,land,height,parent:flow.parent,filled:flow.filled,moisture,temperature,biome,basins:new Array(N).fill(-1)};
 if(pg?.oceanDepth){grid.oceanDepth=height.map((_,i)=>land[i]?0:Math.max(.05,gridAt(pg,pg.oceanDepth,(w.x+(i%cols+.5)/cols*w.w)/parent.width,(w.y+(Math.floor(i/cols)+.5)/rows*w.h)/parent.height)));grid.elevation=height.map((h,i)=>land[i]?h:-grid.oceanDepth[i]);}
 const onGround=p=>{const x=Math.floor(p[0]/m.width*cols),y=Math.floor(p[1]/m.height*rows);return x<0||y<0||x>=cols||y>=rows||!!land[y*cols+x];},decor=[],near=(x,y,R)=>x>box[0]-R&&x<box[2]+R&&y>box[1]-R&&y<box[3]+R;
 const marks=[...(parent.terrain?.decor||[]),...parent.objects.filter(o=>landInk(o)&&o.kind==='symbol'&&!o.hidden).map(o=>({kind:/forest|pine|oak|jungle|swamp/.test(o.symbol)?'forest':'mountain',x:o.x,y:o.y,size:o.size/1.4}))].filter(d=>near(d.x,d.y,d.size));
 for(const d of marks){const size=d.size||16,wood=d.kind==='forest';if(!wood){const c=to([d.x,d.y]);decor.push({...d,x:c[0],y:c[1],size:size*Math.pow(k,.42)});if(r()<.55){const q=[c[0]+(r()-.5)*size*k*1.3,c[1]+size*k*(.25+r()*.4)];if(onGround(q))decor.push({kind:'mountain',x:q[0],y:q[1],size:size*(.8+r()*.5),variant:Math.floor(r()*4)});}continue;}
  const n=clamp(Math.round(k*k*.55),2,8);for(let i=0;i<n;i++){const a=r()*6.283,R=Math.sqrt(r())*size*.95,q=to([d.x+Math.cos(a)*R,d.y+Math.sin(a)*R*.8]);if(onGround(q))decor.push({...d,x:q[0],y:q[1],size:12+r()*9,variant:Math.floor(r()*4)});}}
 for(let i=decor.length-1;i>0&&decor.length>1500;i--)if(decor[i].kind==='forest'&&r()<.4)decor.splice(i,1);
 const streams=[...(parent.terrain?.riverNetwork||[]),...parent.objects.filter(o=>o.kind==='river'&&!o.hidden).map(o=>({id:o.id,points:o.points,width:o.sourceWidth||1,endWidth:o.endWidth||o.stroke||3,mouth:true}))],riverNetwork=[];
 for(const s0 of streams)for(const run of clipLine(sampleCurve(s0.points).filter((_,i,a)=>i%2===0||i===a.length-1),...box)){const line=roughen(run.points,{rounds:2,amount:.3,seed,shortest:4/k}).map(to),a=s0.width||1,b=s0.endWidth||a*1.5,g=Math.min(2.6,Math.pow(k,.62));riverNetwork.push({id:'closer-'+riverNetwork.length,points:line.filter((_,i,l)=>i%2===0||i===l.length-1),cells:[],widths:[],width:a*g+.6,endWidth:b*g+1,tributary:!!s0.tributary,mouth:!!s0.mouth});}
 const lakeMarks=(parent.terrain?.lakeMarks||[]).filter(l=>near(l.x,l.y,l.rx)).map(l=>{const c=to([l.x,l.y]);return{...l,x:c[0],y:c[1],rx:l.rx*k*.85,ry:l.ry*k*.85};});
 return{lands,decor,ranges:[],rivers:[],riverNetwork,riverPaths:[],riverCount:riverNetwork.length,oxbows:[],settlements:[],lakeMarks,settings:{...s},grid,closer:true};
}
// Everything standing or drawn on the wider map inside the window: towns, names, roads, lanes, painted ground and pictures.
function carryObjects(job,m){
 const {parent,window:w,place}=job,k=m.width/w.w,to=p=>[(p[0]-w.x)*k,(p[1]-w.y)*k],inView=(x,y,pad=0)=>x>w.x+pad&&x<w.x+w.w-pad&&y>w.y+pad&&y<w.y+w.h-pad,ids=new Map(),out=[],roads=[],seed=seedNumber(parent.id+'road')%991,fresh=o=>{const c=clone(o);for(const key of ['groupId','detailMapId','locked','linkFrom','linkTo','endFrom','endTo'])delete c[key];c.id=uid();c.sameAs=o.id;c.carried=true;c.autoGenerated=true;ids.set(o.id,c.id);return c;};
 for(const o of parent.objects){if(o.hidden||o.coastEditable||o.kind==='land'||o.atlasBorder||o.territory)continue;
  if(['symbol','image'].includes(o.kind)){if(!inView(o.x,o.y,2)||o.kind==='symbol'&&landInk(o)||o.wayside&&!o.label||o.travelBridge)continue;const c=fresh(o);[c.x,c.y]=to([o.x,o.y]);const held=o.kind==='image'||landInk(o);c.size=held?o.size*k*.8:clamp(o.size*1.5,16,o.id===place?.id?84:66);if(c.label){c.labelSize=clamp((o.labelSize||18)*1.25,17,o.id===place?.id?34:28);c.labelDx=0;c.labelDy=0;}out.push(c);}
  else if(o.kind==='label'){const p=to([o.x,o.y]),size=Math.min((o.size||24)*1.3,58),half=String(o.label||'').length*size*.36;if(p[0]<half*.8||p[0]>m.width-half*.8||p[1]<60||p[1]>m.height-60)continue;const c=fresh(o);[c.x,c.y]=p;c.size=size;out.push(c);}
  else if(o.kind==='region'&&o.points?.length>2&&!o.waterRegion){const poly=clipPolygon(o.points,w.x-20,w.y-20,w.x+w.w+20,w.y+w.h+20);if(poly.length<3)continue;const c=fresh(o);c.points=roughen(poly,{closed:true,rounds:2,seed,shortest:3/k}).map(to);if(Array.isArray(o.labelPoint))c.labelPoint=to(o.labelPoint);out.unshift(c);}
  else if(o.points?.length>1&&!o.interiorHub){const paint=o.paintStroke,road=o.kind==='route'&&!o.wall;for(const run of clipLine(paint?o.points:sampleCurve(o.points).filter((_,i,a)=>i%3===0||i===a.length-1),w.x-10,w.y-10,w.x+w.w+10,w.y+w.h+10)){const c=fresh(o);c.points=(paint||o.seaLane?run.points:roughen(run.points,{rounds:1,amount:.12,seed,shortest:5})).map(to);if(paint)c.stroke=(o.stroke||20)*k;else c.stroke=Math.round((o.stroke||3)*(o.seaLane?1.3:1.55)*10)/10;delete c.nameAlong;if(!road){out.push(c);continue;}
    c._ends=[run.head?o.endFrom||o.linkFrom||'':'',run.tail?o.endTo||o.linkTo||'':''];c._beyond=[run.head?'':o.linkFrom||'',run.tail?'':o.linkTo||''];if(road&&!paint)c.smooth=true;if(road)c.manualRoute=!o.travelRoad&&!o.maritime;roads.push(c);}}}
 for(const c of roads){c.endFrom=ids.get(c._ends[0])||'';c.endTo=ids.get(c._ends[1])||'';c.linkFrom=c.endFrom;c.linkTo=c.endTo;delete c._ends;}
 return{out,roads,ids,to};
}
// Where a road leaves the sheet, a small name says where it goes; opening it follows the road.
function edgeSigns(job,m,lines){
 const {parent}=job,done=new Set(),t=mapTheme(m),K=150,boxes=[...nameBoxes(m),[0,0,K,K],[m.width-K,0,m.width,K],[0,m.height-K,K,m.height],[m.width-K,m.height-K,m.width,m.height]],signs=[];for(const c of lines){const p=sampleCurve(c.points);for(const end of [0,1]){const id=c._beyond?.[end],far=id&&parent.objects.find(o=>o.id===id);if(!far?.label||done.has(id))continue;const list=end?[...p].reverse():p,size=17,text='To '+far.label,half=text.length*size*.27+6;
   for(let i=0;i<list.length;i+=3){const q=list[i];if(q[0]<54||q[1]<54||q[0]>m.width-54||q[1]>m.height-54)continue;const side=[[0,-15],[0,24],[0,-40],[0,50]].map(([dx,dy])=>[clamp(q[0]+dx,half+48,m.width-half-48),clamp(q[1]+dy,66,m.height-56)]).find(a=>![...boxes,...signs].some(b=>a[0]+half>b[0]&&a[0]-half<b[2]&&a[1]+4>b[1]&&a[1]-size<b[3]));if(!side)continue;done.add(id);signs.push([side[0]-half,side[1]-size,side[0]+half,side[1]+4]);m.objects.push(generatedObject('label',{label:text,x:side[0],y:side[1],size,italic:true,color:t.ink,wayTo:id,carried:true,labelBacking:'halo',displayName:'Way out · '+text}));break;}}delete c._beyond;}
}
// Realms keep their names and colours; their edges are redrawn to the closer shore.
function closerBorders(m,g,owner,old){
 const room=new Array(old.length).fill(0);for(const i of owner)if(i>=0)room[i]++;return borderShapes(g,owner,old.length,m.width,m.height).map((points,i)=>{if(points.length<4||room[i]<g.N*.004)return null;const o=clone(old[i]);for(const k of ['groupId','locked','detailMapId'])delete o[k];return{...o,id:uid(),sameAs:old[i].id,carried:true,autoGenerated:true,points,smooth:false,labelSize:clamp((o.labelSize||19)*1.3,20,34),labelPoint:interiorCentroid(points),_cells:i,_owner:owner};}).filter(Boolean);
}
function weaveCloser(m,s){
 const job=closerJob,{parent,window:w}=job;m.objects=m.objects.filter(o=>!o.autoGenerated||o.locked);const {out,roads}=carryObjects(job,m);
 // A place that has slipped into the water steps back onto the nearest shore.
 let g=travelGrid(m);for(const o of out)if(o.kind==='symbol'&&travelRank(o)){const c=g.cell(o.x,o.y);if(!g.land[c]){const near=travelNear(g,o.x,o.y,i=>g.land[i],14);if(near>=0)[o.x,o.y]=g.pos(near);}}
 for(const c of roads)for(const [key,i] of [['endFrom',0],['endTo',c.points.length-1]]){const o=c[key]&&out.find(q=>q.id===c[key]);if(o)c.points[i]=[o.x,o.y];}
 m.objects.push(...out,...roads);if(s.villages!==false){const made=settleCountry(m,g,{...s,seed:(s.seed||'')+m.id});m.objects.push(...made);}
 const old=parent.objects.filter(o=>o.atlasBorder&&o.points?.length>2&&!o.hidden);if(old.length){const owner=new Int32Array(g.N).fill(-1);for(let i=0;i<g.N;i++)if(g.land[i]){const p=g.pos(i),q=[w.x+p[0]/m.width*w.w,w.y+p[1]/m.height*w.h];let hit=old.findIndex(o=>pointInPolygon(...q,o.points));owner[i]=hit;}
  for(let pass=0;pass<30;pass++){let left=0;const next=owner.slice();for(let i=0;i<g.N;i++)if(g.land[i]&&owner[i]<0){const x=i%g.cols;for(const j of [x?i-1:-1,x+1<g.cols?i+1:-1,i-g.cols,i+g.cols])if(j>=0&&j<g.N&&owner[j]>=0){next[i]=owner[j];break;}if(next[i]<0)left++;}owner.set(next);if(!left)break;}
  const realms=closerBorders(m,g,owner,old);m.objects.unshift(...realms);}
 const lines=layRoads(m,g,null,roads);clearRoadside(m,[...roads,...lines]);m.objects.push(...lines);m.objects.push(...layBridges(m,[...roads.filter(o=>!o.maritime),...lines],g));openGroundAround(m);
 for(const o of roads)if(o.label){const spot=alongSpot(m,o,o.label,o.labelSize||13);if(spot){o.labelSize=16;o.nameAlong=spot;}else delete o.label;}
 const realms=m.objects.filter(o=>o.atlasBorder);if(realms.length)nameBorders(m,g,realms);edgeSigns(job,m,roads);clearNames(m);m.travelNet=true;
}
const closerWeaveBase=weaveTravel;weaveTravel=function(m,s){return closerJob?.m===m&&closerJob.kind==='land'?weaveCloser(m,s):closerWeaveBase(m,s);};
const closerLandBase=generateAdvanced;generateAdvanced=function(m,s){return closerJob?.m===m&&closerJob.kind==='land'?closerTerrain(closerJob,m,s):closerLandBase(m,s);};

// ---- Towns that sit where the wider map says they do ---------------------------------------------------------------
function townSituation(parent,o){
 const g=travelGrid(parent),c=g.cell(o.x,o.y),cx=c%g.cols,cy=Math.floor(c/g.cols),reach=Math.max(4,Math.round((o.size||30)*.95/g.cw)),pull=[0,0];let wet=0,high=0,wood=0;
 for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++){const x=cx+dx,y=cy+dy,d=Math.hypot(dx,dy);if(x<0||y<0||x>=g.cols||y>=g.rows||d>reach||!d)continue;const i=y*g.cols+x;if(!g.land[i]){wet++;pull[0]+=dx/d;pull[1]+=dy/d;}if(g.rough[i]>5)high++;else if(g.rough[i]>.3)wood++;}
 const out={sea:wet>3?Math.abs(pull[0])>Math.abs(pull[1])*1.15?pull[0]>0?'E':'W':pull[1]>0?'S':'N':'',high:high>reach*2,wood:wood>reach*3,river:null};
 let best=null;for(const r of [...(parent.terrain?.riverNetwork||[]),...parent.objects.filter(q=>q.kind==='river')]){const p=sampleCurve(r.points);for(let i=1;i<p.length;i++){const d=segmentDistance(o.x,o.y,p[i-1],p[i]);if(d<(o.size||30)*.8&&(!best||d<best.d))best={d,a:Math.atan2(p[i][1]-p[i-1][1],p[i][0]-p[i-1][0])};}}if(best)out.river=Math.abs(Math.cos(best.a))>.72?'across':'down';
 out.roads=parent.objects.filter(q=>q.kind==='route'&&!q.maritime&&q.points?.length>1&&(q.linkFrom===o.id||q.linkTo===o.id)).map(q=>{const p=sampleCurve(q.points),home=q.linkFrom===o.id,at=home?p:[...p].reverse(),n=at[Math.min(at.length-1,8)],far=parent.objects.find(x=>x.id===(home?q.linkTo:q.linkFrom));return{angle:Math.atan2(n[1]-o.y,n[0]-o.x),to:far,road:q};}).filter(x=>x.to);
 return out;
}
const TOWN_SCALES={capital:'city',port:'town',town:'town',settlement:'town',village:'village',castle:'town',fort:'village'};
function townSettings(parent,o){const at=townSituation(parent,o),s={cityScale:TOWN_SCALES[o.symbol]||(o.population>60000?'city':o.population<1500?'village':'town'),useScaleDensity:true,cityWalls:['capital','castle','port'].includes(o.symbol)||at.river==='down'&&o.symbol!=='village',closerTown:true};
 if(at.sea)Object.assign(s,{cityFootprint:'coastal',townLayout:'waterfront',seaSide:at.sea,quarter:at.sea==='W'?1:at.sea==='E'?-1:0});else if(at.river)Object.assign(s,{cityFootprint:'river',quarter:at.river==='across'?1:0});else Object.assign(s,{cityFootprint:at.high?'valley':'organic'});
 if(o.symbol==='capital')s.cityStructure='walls';if(at.high&&o.symbol!=='village')s.cityStructure='hill';s.gateRoads=at.roads.map(q=>({angle:q.angle-(s.quarter||0)*Math.PI/2,id:q.to.id,name:q.to.label||q.to.displayName||''}));return{settings:s,at};}
// A quarter turn: the plan is drawn on an upright sheet and laid on its side, while names and trees stay upright.
const STAYS_UPRIGHT=/tree|oak|pine|palm|forest|ship|boat|flag|compass|label|flower|bush/;
function quarterTurn(m,W,H,result,way){
 const map=([x,y])=>way>0?[H-y,x]:[y,W-x],names=way>0?{North:'East',East:'South',South:'West',West:'North'}:{North:'West',West:'South',South:'East',East:'North'},swap=t=>t.replace(/\b(North|East|South|West)/g,v=>names[v]);
 for(const o of result.objects){if(o.points)o.points=o.points.map(map);for(const k of ['roomCenter','labelPoint','entrancePoint','entranceStreetPoint'])if(Array.isArray(o[k]))o[k]=map(o[k]);if(['symbol','label','image'].includes(o.kind)&&Number.isFinite(o.x)){[o.x,o.y]=map([o.x,o.y]);if(o.kind==='symbol'&&!STAYS_UPRIGHT.test(o.symbol||''))o.rotation=(o.rotation||0)+way*90;}if(typeof o.frontageAngle==='number')o.frontageAngle+=way*Math.PI/2;for(const k of ['label','displayName'])if(o[k])o[k]=swap(o[k]);}
 for(const g of m.groups||[])if(result.objects.some(o=>o.groupId===g.id))g.name=swap(g.name||'');
}
// Water in a town: the quay follows the shore, streets cross the river on bridges, and the wall lets it in by a water gate.
function settleTownWater(m,s,result){
 const objects=result.objects,W=m.width,H=m.height,t=mapTheme(m),ground=objects.find(o=>o.cityGround),r=rng((s.seed||'town')+'water'),water=objects.find(o=>o.waterway&&o.points?.length>2);
 const across=(poly,x)=>{const ys=[];poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length];if((a[0]<=x)!==(b[0]<=x))ys.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));});return ys.sort((a,b)=>a-b);};
 if(water&&ground){const north=interiorCentroid(water.points)[1]<H/2,shore=x=>{const ys=across(water.points,clamp(x,1,W-1));return ys.length?(north?ys.at(-1):ys[0]):null;},front=x=>{const ys=across(ground.points,x);return ys.length?(north?ys[0]:ys.at(-1)):null;},way=north?1:-1,b=objectBounds(ground);
  const near=[],far=[];for(let x=b.x+4;x<=b.x+b.w-4;x+=14){const y=shore(x),f=front(x);if(y===null||f===null)continue;const depth=clamp((f-y)*way,0,1e4);near.push([x,y-way*2]);far.push([x,y+way*(depth<70?Math.max(12,depth+3):17)]);}
  const quay=objects.find(o=>o.cityQuay);if(quay&&near.length>4){quay.points=[...near,...far.reverse()];quay.smooth=false;quay.color=t.route;quay.opacity=.4;}
  const walk=objects.find(o=>o.displayName==='Harbour promenade');if(walk&&near.length>4){walk.points=near.filter((_,i)=>i%4===0||i===near.length-1).map(p=>[p[0],p[1]+way*11]);walk.stroke=Math.min(walk.stroke||10,11);}
 }
 const river=objects.find(o=>o.displayName==='City river');if(!river)return result;
 let line=sampleCurve(river.points).filter((_,i)=>i%16===0);line.push(river.points.at(-1));const phase=r()*6;line=line.map((p,i)=>i&&i<line.length-1?[p[0]+Math.sin(i*.62+phase)*17+Math.sin(i*1.37+phase*2)*7,p[1]]:p);river.points=line;const p=sampleCurve(line),half=(river.stroke||36)/2,close=(q,R)=>p.some((a,i)=>i&&segmentDistance(q[0],q[1],p[i-1],a)<R);
 const bridges=[],posts=[],cross=o=>{const out=[],q=o.smooth===false?o.points:sampleCurve(o.points);for(let i=1;i<q.length;i++)for(let j=1;j<p.length;j++){const at=segmentIntersection(q[i-1],q[i],p[j-1],p[j]);if(at&&!out.some(x=>Math.hypot(x.at[0]-at[0],x.at[1]-at[1])<20))out.push({at,a:q[i-1],b:q[i],flow:Math.atan2(p[j][1]-p[j-1][1],p[j][0]-p[j-1][0])});}return out;};
 let list=objects.filter(o=>o!==river&&o.displayName!=='River bridge'&&!(o.building&&o.points?.some(q=>close(q,half+5)))&&!(o.kind==='symbol'&&/tree|oak|pine|bush/.test(o.symbol)&&close([o.x,o.y],half+6)));
 for(const o of list.filter(o=>o.kind==='route'&&o.road&&!o.wall&&o.points?.length>1&&!/alley|footpath|dashed/i.test(o.displayName||'')))for(const c of cross(o)){if(bridges.some(b=>Math.hypot(b.x-c.at[0],b.y-c.at[1])<70))continue;bridges.push(generatedObject('symbol',{symbol:'bridge',x:c.at[0],y:c.at[1],size:half*2.5,rotation:c.flow*180/Math.PI+90,color:t.ink,bridge:true,displayName:'River bridge'}));}
 for(const o of list.filter(o=>o.wall&&o.points?.length>2))for(const c of cross(o))for(const side of [-1,1]){const L=Math.hypot(c.b[0]-c.a[0],c.b[1]-c.a[1])||1,q=[c.at[0]+(c.b[0]-c.a[0])/L*side*(half+9),c.at[1]+(c.b[1]-c.a[1])/L*side*(half+9)];posts.push(generatedObject('region',{points:orbitRing(q[0],q[1],11,16),color:'#77706a',stroke:1.4,smooth:false,layer:'features',displayName:'Water gate tower'}));}
 const at=list.findIndex(o=>o.kind==='route'&&(o.road||o.wall));list.splice(Math.max(0,at),0,river);const firstHouse=list.findIndex(o=>o.building);list.splice(firstHouse<0?list.length:firstHouse,0,...bridges);list.push(...posts);result.objects=list;return result;
}
const closerWaterBase=generateCityMap;generateCityMap=function(m,s){const result=closerWaterBase(m,s);return m.kind==='city'&&!s.blankCanvas&&result?.objects?settleTownWater(m,s,result):result;};
const closerCityBase=generateCityMap;generateCityMap=function(m,s){
 if(!s.quarter||m.kind!=='city')return closerCityBase(m,s);const W=m.width,H=m.height;m.width=H;m.height=W;let result;try{result=closerCityBase(m,s);}finally{m.width=W;m.height=H;}quarterTurn(m,H,W,result,s.quarter);return result;
};
// Each road on the wider map leaves town by its own gate, on the right side, and a sign says where it goes.
function signTownRoads(m,parent,place,at){
 const t=mapTheme(m),W=m.width,H=m.height,ground=m.objects.find(o=>o.cityGround),wall=m.objects.find(o=>o.wall&&/^Town walls/.test(o.displayName||'')),water=m.objects.filter(o=>o.waterway&&o.points?.length>2),wet=p=>water.some(w=>pointInPolygon(...p,w.points)),ring=wall?sampleCurve(wall.points):ground?.points;if(!ring)return;
 const c=ground?interiorCentroid(ground.points):[W/2,H/2],streets=m.objects.filter(o=>o.kind==='route'&&o.road&&!o.wall&&!o.maritime&&!o.waterway&&o.points?.length>1&&!/approach|Pier|Dock|breakwater|promenade/i.test(o.displayName||'')&&o.points.some(p=>pointInPolygon(...p,ring))),gates=m.objects.filter(o=>o.symbol==='gate'&&/^(North|South|East|West) gate$/.test(o.displayName||'')),turn=(a,b)=>{let d=Math.abs(a-b)%(Math.PI*2);return d>Math.PI?Math.PI*2-d:d;},angleOf=p=>Math.atan2(p[1]-c[1],p[0]-c[0]);
 const signs=[],boxes=[],sample=m.objects.find(o=>/approach road$/.test(o.displayName||'')),made=[];
 for(const road of at.roads){if(signs.some(s=>s.id===road.to.id))continue;let line=null;const grown=m.objects.find(o=>o.leadsTo===road.to.id);
  if(grown){line=sampleCurve(grown.points);const off=p=>Math.min(p[0],p[1],W-p[0],H-p[1]);if(off(line[0])<off(line.at(-1)))line.reverse();signs.push({id:road.to.id});}
  else if(m.objects.some(o=>o.networkArtery&&/^Main street \d/.test(o.displayName||'')&&o.leadsTo))continue;else{
  const old=gates.find(g=>turn(angleOf([g.x,g.y]),road.angle)<.55&&!signs.some(s=>s.gate===g)),track=old&&m.objects.find(o=>/approach road$/.test(o.displayName||'')&&o.points.some(p=>Math.hypot(p[0]-old.x,p[1]-old.y)<16));
  if(track){line=track.points;const a=line[0],b=line.at(-1);if(Math.hypot(a[0]-old.x,a[1]-old.y)>Math.hypot(b[0]-old.x,b[1]-old.y))line=[...line].reverse();signs.push({id:road.to.id,gate:old});}
  else{const ray=[c[0]+Math.cos(road.angle)*3000,c[1]+Math.sin(road.angle)*3000];let hit=null;ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length],q=segmentIntersection(c,ray,a,b);if(q){const d=Math.hypot(q[0]-c[0],q[1]-c[1]);if(!hit||d>hit.d)hit={q,d,a,b};}});if(!hit||wet([hit.q[0]+Math.cos(road.angle)*50,hit.q[1]+Math.sin(road.angle)*50])||[...gates,...made].some(g=>Math.hypot(g.x-hit.q[0],g.y-hit.q[1])<70))continue;
   const q=hit.q,out=clipLine([q,ray],0,0,W,H)[0]?.points.at(-1);if(!out)continue;const n=Math.hypot(out[0]-q[0],out[1]-q[1]),nx=-(out[1]-q[1])/n,ny=(out[0]-q[0])/n,r=rng(m.id+road.to.id),bend=(r()-.5)*Math.min(70,n*.2);line=Array.from({length:7},(_,i)=>{const f=i/6,j=Math.sin(f*Math.PI)*bend;return[q[0]+(out[0]-q[0])*f+nx*j,q[1]+(out[1]-q[1])*f+ny*j];});
   const inner=streets.map(o=>nearestOnLine([q[0]-Math.cos(road.angle)*14,q[1]-Math.sin(road.angle)*14],sampleCurve(o.points))).sort((a,b)=>a.d-b.d)[0],stem=inner&&inner.d<260?[q,inner.q]:null,clear=[...line.map((p,i)=>i?[line[i-1],p]:null).filter(Boolean),...(stem?[stem]:[])],blocked=p=>clear.some(([a,b])=>segmentDistance(p[0],p[1],a,b)<13);
   m.objects=m.objects.filter(o=>!(o.building&&!o.landmark&&o.points?.some(blocked)||o.kind==='symbol'&&!o.label&&/tree|oak|pine|bush|forest/.test(o.symbol)&&blocked([o.x,o.y])||/ · strip \d/.test(o.displayName||'')&&o.points?.some(blocked)));
   const style={road:true,smooth:true,color:sample?.color||t.route,stroke:sample?.stroke||8,opacity:sample?.opacity??.8,autoGenerated:true},side=(p=>Math.abs(p[0]-c[0])/W>Math.abs(p[1]-c[1])/H?p[0]<c[0]?'West':'East':p[1]<c[1]?'North':'South')(q),name=road.to.label+' gate',place=Math.max(0,m.objects.findIndex(o=>o.building));
   m.objects.splice(place,0,generatedObject('route',{...style,points:line,displayName:name+' · approach road'}),...(stem?[generatedObject('route',{...style,smooth:false,points:stem,displayName:name+' · street'})]:[]));
   const gate=generatedObject('symbol',{symbol:'gate',x:q[0],y:q[1],size:gates[0]?.size||25,rotation:wall?Math.atan2(hit.b[1]-hit.a[1],hit.b[0]-hit.a[0])*180/Math.PI:0,color:t.ink,displayName:name,townSide:side});if(Math.abs(gate.rotation)>90)gate.rotation-=Math.sign(gate.rotation)*180;if(wall)m.objects.push(gate);made.push(gate);signs.push({id:road.to.id,gate});}}
  const text='To '+road.to.label,half=text.length*5.6,end=line.filter(p=>p[0]>48&&p[1]>58&&p[0]<W-48&&p[1]<H-52).at(-1)||line.at(-1);let x=clamp(end[0],half+60,W-half-60),y=clamp(end[1]-16,72,H-56);for(let k=0;k<4&&boxes.some(b=>Math.abs(b[0]-x)<b[2]+half&&Math.abs(b[1]-y)<24);k++)y+=y<H/2?26:-26;for(const [cx,cy] of [[0,0],[W,0],[0,H],[W,H]])if(Math.abs(x-cx)<half+120&&Math.abs(y-cy)<120)x=cx?W-half-140:half+140;boxes.push([x,y,half]);m.objects.push(generatedObject('label',{label:text,x,y,size:19,italic:true,color:t.ink,wayTo:road.to.id,carried:true,labelBacking:'halo',displayName:'Way out · '+text}));}
}
// Gates and wards are named for the side they are really on, however the plan was turned.
function nameSides(result,W,H){
 const c=[W/2,H/2],swap={},spots=[];for(const o of result.objects){const hit=/^(North|South|East|West) ?gate$/.exec(o.displayName||'');if(!hit||o.kind!=='symbol'&&!o.districtArea&&o.kind!=='region')continue;const p=o.points?interiorCentroid(o.points):[o.x,o.y];if(o.kind==='symbol'||!spots.some(s=>s.name===hit[1]))spots.push({name:hit[1],p});}
 for(const pair of [['North','South',1],['West','East',0]]){const a=spots.find(s=>s.name===pair[0]),b=spots.find(s=>s.name===pair[1]);if(a&&b&&a.p[pair[2]]>b.p[pair[2]]){swap[pair[0]]=pair[1];swap[pair[1]]=pair[0];}}
 if(!Object.keys(swap).length)return;const fix=t=>t.replace(/^(North|South|East|West)(?= ?gate)/,v=>swap[v]||v);for(const o of result.objects)for(const k of ['label','displayName'])if(o[k]&&/^(North|South|East|West) gate/.test(o[k]))o[k]=fix(o[k]);
}
const closerSidesBase=generateCityMap;generateCityMap=function(m,s){const result=closerSidesBase(m,s);if(m.kind==='city'&&result?.objects&&!result.grown)nameSides(result,m.width,m.height);return result;};

// ---- Buildings that keep their street outline --------------------------------------------------------------------
function streetOutline(o,m){
 if(!o?.points||o.points.length<5)return null;let best=null;o.points.forEach((a,i)=>{const b=o.points[(i+1)%o.points.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!best||L>best.L)best={L,a:Math.atan2(b[1]-a[1],b[0]-a[0])};});const turn=p=>[p[0]*Math.cos(-best.a)-p[1]*Math.sin(-best.a),p[0]*Math.sin(-best.a)+p[1]*Math.cos(-best.a)];let pts=o.points.map(turn),b=objectBounds({points:pts});if(b.h>b.w){pts=pts.map(p=>[p[1],p[0]]);b=objectBounds({points:pts});}const k=Math.min(m.width*.76/b.w,m.height*.76/b.h);return pts.map(p=>[m.width/2+(p[0]-b.x-b.w/2)*k,m.height/2+(p[1]-b.y-b.h/2)*k]);
}
// Settings for a ready-made kind, taken from the same form the Generate window uses, so both always agree.
function installPreset(m,key,seed,extra={}){
 const was=selectedMap;selectedMap=m.id;try{generationDialogSmart();const pick=$('#jagoGenerationPreset');pick.value=key;pick.dispatchEvent(new Event('change',{bubbles:true}));if($('#mhGenerateTarget'))$('#mhGenerateTarget').value='current';$('#xgenSeed').value=seed;const s={...readGenerationBaseSettings(),...extra};closerExtra=extra;installGeneratedMap(m,s);}finally{closerExtra=null;if($('#dialog').open)$('#dialog').close();selectedMap=was;}return m;
}
let closerExtra=null;const closerPlanBase=generateInteriorPlan;generateInteriorPlan=function(m,s){return closerPlanBase(m,closerExtra?{...s,...closerExtra}:s);};

// ---- The look comes along: style, colours, fonts, imported textures and stamps -----------------------------------------
const CLOSER_LOOK=['theme','mapStyle','cartographyStyle','palette','stylePreset','labelFont','labelBacking','labelBackingOpacity','textureStrength','border','kitSources','materialSources','materialTile','mapFinish','customSources'];
function carryLook(from,to){const spacey=m=>['space','system'].includes(m.kind)||!!m.spaceArchitecture,all=spacey(from)===spacey(to);for(const key of all?CLOSER_LOOK:['labelFont','kitSources','materialSources','materialTile','customSources'])if(from[key]!==undefined)to[key]=clone(from[key]);if(all&&to.mapFinish){to.mapFinish.overlays=(to.mapFinish.overlays||[]).filter(o=>!['graticule','creatures','rhumb'].includes(o)||to.kind==='region'&&o!=='graticule');if(['graticule','rhumb'].includes(to.mapFinish.overlay))to.mapFinish.overlay='none';}}

// One way in for every closer view. kind: region, city, or building with a ready-made type.
function makeCloserView(parent,place,{name,kind,preset='',span=0,follow=true,villages=true,seed=''}={}){
 const m=makeMap(name,parent.theme);m.parentId=parent.id;m.parentObjectId=place?.id||'';world.maps.push(m);carryLook(parent,m);seed||=name;const at=place?placePoint(place):[parent.width/2,parent.height/2],landed=['world','region'].includes(parent.kind)&&(parent.terrain||parent.coastMode==='edited');
 try{if(kind==='region'&&landed&&follow){m.kind='region';span||=parent.kind==='world'?.3:.36;closerJob={m,parent,place,kind:'land',window:closerWindow(parent,at,m,span)};m.closer={from:parent.id,window:closerJob.window};installGeneratedMap(m,{kind:'region',seed,settlements:0,villages,seaJourneys:false,seaLanes:false,landTerritories:false,climate:parent.generationSettings?.climate||'Temperate',spacing:80,roads:true});}
 else if(kind==='city'&&landed&&follow&&place){const {settings,at:where}=townSettings(parent,place);m.closer={from:parent.id};installGeneratedMap(m,{kind:'city',seed,blocks:16,streetWidth:25,buildings:true,...settings});signTownRoads(m,parent,place,where);}
 else if(kind==='building'){const outline=parent.kind==='city'&&follow?streetOutline(place,m):null;installPreset(m,preset||battleKind(place||{}),seed,outline?{buildingOutline:'custom',customBuildingOutline:outline,envelopePlan:true,roomFollowingExterior:false}:{});}
 else if(preset)installPreset(m,preset,seed);
 else installGeneratedMap(m,{kind,seed,stars:kind==='system'?8:40,spacing:80,blocks:16,streetWidth:25,routes:true});
 }finally{closerJob=null;}
 const compass=m.compass;carryLook(parent,m);m.compass=compass??parent.compass;if(place)place.detailMapId=m.id;return m;
}
Object.assign(window.JagoWorld,{makeCloserView,closerTerrain,installPreset,carryLook,townSituation});
