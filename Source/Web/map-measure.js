/* SPDX-License-Identifier: MIT · Measure across a map, find a way over its land or water, and time the journey */
'use strict';
CARTO_TOOLS.push(['measure','Measure','D','M3 16L16 3l5 5L8 21ZM7 12l2 2M10 9l3 3M13 6l2 2']);
// Miles in a day of travel over open ground.
const MEASURE_WAYS={walk:['On foot',20],ride:['On horseback',35],cart:['Cart or wagon',15],ship:['Sailing ship',90],car:['Car',350],train:['Train',700]};
const MEASURE_UNITS={feet:1/5280,ft:1/5280,yards:1/1760,miles:1,mile:1,mi:1,leagues:3,league:3,m:1/1609.344,metres:1/1609.344,meters:1/1609.344,km:1/1.609344,kilometres:1/1.609344,kilometers:1/1.609344};
let measuring={map:'',points:[],way:'walk',find:false,path:[],note:''};
const measureScale=m=>m.gridSettings.unitsPerCell/m.gridSettings.size;
const pathLength=points=>points.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
// How much slower each part of the map is than open, level ground. Infinity cannot be crossed.
function measureGround(m,way){
 const g=m.grid||m.terrain?.grid;if(!g?.land)return null;
 const n=g.land.length,cost=new Float32Array(n).fill(1),cw=m.width/g.cols,ch=m.height/g.rows,cell=p=>clamp(Math.floor(p[1]/ch),0,g.rows-1)*g.cols+clamp(Math.floor(p[0]/cw),0,g.cols-1);
 const along=(points,fn)=>{for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],k=Math.max(1,Math.ceil(Math.hypot((b[0]-a[0])/cw,(b[1]-a[1])/ch)*2));for(let j=0;j<=k;j++)fn(cell([a[0]+(b[0]-a[0])*j/k,a[1]+(b[1]-a[1])*j/k]));}};
 const rivers=[...(m.terrain?.riverNetwork||[]),...m.objects.filter(o=>o.kind==='river')].filter(r=>r.points?.length>1);
 if(way==='ship'){for(let i=0;i<n;i++)cost[i]=g.land[i]?Infinity:1;for(const r of rivers)if((r.width||r.stroke||0)>=4)along(r.points,i=>{cost[i]=Math.min(cost[i],1.4);});return {g,cost,cell,cw,ch};}
 const slope=way==='cart'||way==='car'?26:14;
 for(let i=0;i<n;i++){if(!g.land[i]){cost[i]=Infinity;continue;}const h=g.height[i],right=i%g.cols<g.cols-1?g.height[i+1]:h,below=g.height[i+g.cols]??h;cost[i]=1+Math.hypot(right-h,below-h)*slope+Math.max(0,h-.6)*3;}
 for(const d of [...(m.terrain?.decor||[]),...m.objects]){const kind=['forest','mountain'].find(k=>k===d.kind||k===d.symbol);if(kind)cost[cell([d.x,d.y])]*=kind==='mountain'?1.5:1.25;}
 const wet=new Set();for(const r of rivers)along(r.points,i=>wet.add(i));for(const i of wet)cost[i]*=1.7;
 for(const r of m.objects)if(r.kind==='route'&&r.points?.length>1&&!r.wall&&!r.maritime&&!r.riverTravel&&!r.paintStroke&&!r.spaceRoute)along(r.points,i=>{if(Number.isFinite(cost[i]))cost[i]=Math.min(cost[i],way==='cart'||way==='car'?.6:.75);});
 return {g,cost,cell,cw,ch};
}
function findWay(m,a,b,way){
 const ground=measureGround(m,way);if(!ground)return null;
 const {g,cost,cell,cw,ch}=ground,start=cell(a),goal=cell(b),ship=way==='ship';
 if(!Number.isFinite(cost[start])||!Number.isFinite(cost[goal]))return {blocked:ship?'A ship needs water at both ends.':'One of these points is in the water.'};
 const n=cost.length,best=new Float64Array(n).fill(Infinity),from=new Int32Array(n).fill(-1),done=new Uint8Array(n),heap=new FloodHeap();best[start]=0;heap.push({i:start,h:0});
 while(heap.length){
  const {i}=heap.pop();if(done[i])continue;done[i]=1;if(i===goal)break;
  const x=i%g.cols,y=Math.floor(i/g.cols);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const xx=x+dx,yy=y+dy;if(!dx&&!dy||xx<0||yy<0||xx>=g.cols||yy>=g.rows)continue;
   const j=yy*g.cols+xx;if(!Number.isFinite(cost[j])||dx&&dy&&(!Number.isFinite(cost[y*g.cols+xx])||!Number.isFinite(cost[yy*g.cols+x])))continue;
   const c=best[i]+Math.hypot(dx*cw,dy*ch)*(cost[i]+cost[j])/2;if(c<best[j]){best[j]=c;from[j]=i;heap.push({i:j,h:c});}
  }
 }
 if(!Number.isFinite(best[goal]))return {blocked:ship?'No open water joins these points.':'No land joins these points.'};
 const cells=[];for(let i=goal;i>=0;i=from[i])cells.push(i);cells.reverse();
 const raw=cells.map(i=>[(i%g.cols+.5)*cw,(Math.floor(i/g.cols)+.5)*ch]);if(raw.length<2)return {points:[a,b]};raw[0]=a;raw[raw.length-1]=b;
 const eased=raw.map((p,i)=>i&&i<raw.length-1?[(raw[i-1][0]+p[0]*2+raw[i+1][0])/4,(raw[i-1][1]+p[1]*2+raw[i+1][1])/4]:p);
 return {points:eased.every(p=>Number.isFinite(cost[cell(p)]))?eased:raw};
}
function measureEffort(m,points,way){
 const ground=measureGround(m,way);if(!ground)return pathLength(points);let sum=0;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.max(1,Math.ceil(d/Math.min(ground.cw,ground.ch)*2));for(let j=0;j<k;j++){const c=ground.cost[ground.cell([a[0]+(b[0]-a[0])*(j+.5)/k,a[1]+(b[1]-a[1])*(j+.5)/k])];sum+=d/k*(Number.isFinite(c)?c:1);}}
 return sum;
}
// A travelling day is eight hours, so short journeys read as hours or minutes.
function journeyTime(days){
 const hours=days*8,minutes=Math.max(1,Math.round(hours*60));
 if(minutes<60)return 'about '+minutes+' min';
 if(hours<7.5){const h=hours<3?hours.toFixed(1).replace(/\.0$/,''):String(Math.round(hours));return 'about '+h+(h==='1'?' hour':' hours');}
 const d=days<10?days.toFixed(1).replace(/\.0$/,''):String(Math.round(days));return 'about '+d+(d==='1'?' day':' days');
}
const measureNumber=n=>n>=100?Math.round(n).toLocaleString('en'):n>=10?n.toFixed(1):n.toFixed(2);
function measureResult(m){
 const s=measuring;if(s.path.length<2)return null;const scale=measureScale(m),miles=MEASURE_UNITS[String(m.gridSettings.unit).trim().toLowerCase()];
 return {units:pathLength(s.path)*scale,days:miles?measureEffort(m,s.path,s.way)*scale*miles/MEASURE_WAYS[s.way][1]:NaN};
}
function updateMeasure(m){
 const s=measuring,route=s.route&&travelCandidates(m).find(c=>c.id===s.route);s.note='';
 if(route){s.path=sampleCurve((route.object||route.terrain).points);return;}
 s.route='';s.path=s.points.slice(0,1);
 for(let i=1;i<s.points.length;i++){
  let part=[s.points[i-1],s.points[i]];
  if(s.find){const w=findWay(m,part[0],part[1],s.way);if(w?.points)part=w.points;else s.note=w?.blocked||'This map has no terrain to follow, so the line is straight.';}
  s.path.push(...part.slice(1));
 }
}
function measureArt(m){
 const s=measuring;if(s.map!==m.id||!s.path.length)return '';
 const px=(mapViewport?.w||m.width)/($('#mapStage')?.clientWidth||m.width),d=linePath(cartoHover&&!s.route?[...s.path,cartoHover]:s.path);
 return `<g id="measureArt" pointer-events="none"><path d="${d}" fill="none" stroke="#14252b" stroke-width="${7*px}" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#f2b12c" stroke-width="${3.5*px}" stroke-linejoin="round" stroke-linecap="round"/>${s.points.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="${6*px}" fill="#fff" stroke="#14252b" stroke-width="${3*px}"/>`).join('')}</g>`;
}
const measureSVGBase=mapSVG;mapSVG=function(m,opts={}){const svg=measureSVGBase(m,opts);return opts.exporting||mapTool!=='measure'||mapInteractionMode!=='edit'?svg:svg.replace(/<\/svg>\s*$/,()=>measureArt(m)+'</svg>');};
const measureOptionsBase=cartoToolOptions;cartoToolOptions=function(m){
 if(mapTool!=='measure')return measureOptionsBase(m);
 if(measuring.map!==m.id)measuring={...measuring,map:m.id,points:[],path:[],note:''};
 const s=measuring,r=measureResult(m);
 return `<strong>Measure</strong><label>Map width<input id="measureAcross" type="number" min=".01" step="any" value="${+(m.width*measureScale(m)).toPrecision(6)}"></label><label>in<input id="measureUnit" list="measureUnits" value="${esc(m.gridSettings.unit)}"><datalist id="measureUnits"><option>miles<option>km<option>leagues<option>feet<option>metres</datalist></label><label>Travel<select id="measureWay">${Object.entries(MEASURE_WAYS).map(([k,[n]])=>`<option value="${k}" ${k===s.way?'selected':''}>${n}</option>`).join('')}</select></label><label class="check"><input id="measureFind" type="checkbox" ${s.find?'checked':''}>Find a way</label><output id="measureResult">${r?`<strong>${measureNumber(r.units)} ${esc(m.gridSettings.unit)}</strong>${Number.isFinite(r.days)?' · '+journeyTime(r.days):''}`:'Click two or more places.'}</output>${s.note?`<span>${esc(s.note)}</span>`:''}${travelCandidates(m).length?`<select id="measureRoute" aria-label="Measure a route on the map"><option value="">A route on the map…</option>${travelCandidates(m).map(c=>`<option value="${esc(c.id)}" ${c.id===s.route?'selected':''}>${esc(c.name)}</option>`).join('')}</select>`:''}${s.path.length>1&&!s.route?btn('Keep as a route','measure-keep'):''}${s.path.length?btn('Clear','measure-clear'):''}`;
};
const measureBindBase=bindMap;bindMap=function(){
 measureBindBase();const stage=$('#mapStage');if(!stage)return;const down=stage.onpointerdown,move=stage.onpointermove;
 stage.onpointerdown=e=>{
  if(mapTool!=='measure'||mapInteractionMode!=='edit'||e.button!==0||cartoSpace||e.altKey)return down(e);
  e.preventDefault();const m=currentMap();if(measuring.map!==m.id)measuring={...measuring,map:m.id,points:[],path:[]};
  if(measuring.points.length>=60){toast('A measured path can have up to 60 points.');return;}
  measuring.route='';measuring.points.push(snapMapPoint(mapPoint(e),m));cartoHover=null;updateMeasure(m);render();
 };
 stage.onpointermove=e=>{
  move?.(e);if(mapTool!=='measure'||cartoPointer||!measuring.points.length)return;cartoHover=mapPoint(e);
  const old=stage.querySelector('#measureArt');if(!old)return;const box=document.createElementNS('http://www.w3.org/2000/svg','g');box.innerHTML=measureArt(currentMap());old.replaceWith(box.firstChild);
 };
};
document.addEventListener('change',e=>{
 const id=e.target.id,m=currentMap();if(!['measureAcross','measureUnit','measureWay','measureFind','measureRoute'].includes(id)||!m)return;
 if(id==='measureAcross'){const v=+e.target.value;if(!(v>0&&v<1e9))return render();mutate(()=>{const g=currentMap().gridSettings;g.unitsPerCell=v*g.size/m.width;});}
 else if(id==='measureUnit'){const unit=e.target.value.trim().slice(0,100);if(unit)mutate(()=>{currentMap().gridSettings.unit=unit;});else render();}
 else{if(id==='measureRoute'){measuring.route=e.target.value;measuring.points=[];}else if(id==='measureWay')measuring.way=e.target.value;else measuring.find=e.target.checked;updateMeasure(m);render();}
});
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-action]')?.dataset.action;
 if(a==='measure-clear'){measuring.points=[];measuring.route='';updateMeasure(currentMap());render();}
 if(a==='measure-keep'){
  const sea=measuring.way==='ship',points=clone(measuring.path),r=measureResult(currentMap());
  mutate(()=>{const m=currentMap(),o=generatedObject('route',{points,stroke:2,color:mapTheme(m).route,autoGenerated:false,maritime:sea,displayName:(sea?'Sea way':'Way')+' · '+measureNumber(r.units)+' '+m.gridSettings.unit});if(sea)o.routeType='sea';m.objects.push(o);mapSelection=o.id;mapMulti=new Set([o.id]);mapTool='select';mapInspectorTab='arrange';});
  measuring.points=[];measuring.path=[];
 }
});
// The button under the map opens the tool while editing; reading a map keeps the simple window.
document.addEventListener('click',e=>{if(!e.target.closest('[data-action="next-measure"]')||mapInteractionMode!=='edit')return;e.preventDefault();e.stopImmediatePropagation();setCartoTool('measure');},true);
document.addEventListener('keydown',e=>{
 if(mapTool!=='measure'||view!=='maps'||!measuring.points.length||$('#dialog').open||e.target.closest('input,textarea,select'))return;
 if(e.key==='Escape')measuring.points=[];else if(e.key==='Backspace')measuring.points.pop();else return;
 e.preventDefault();e.stopImmediatePropagation();updateMeasure(currentMap());render();
},true);
Object.assign(window.JagoWorld,{findWay,measureGround,journeyTime,mapSVG,bindMap});
